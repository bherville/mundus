import Fuse from "fuse.js";
import searchQueryParser, { SearchParserResult } from "search-query-parser";
import { domain } from "../../wailsjs/go/models";
import {
  computeAddonSourceTags,
  matchesSearchTagFilter,
  mergeEffectiveTags,
} from "../components/tags/tagUtils";

export interface TagFilter {
  key: string;
  value: string;
  negated: boolean;
}

export interface ParsedQuery {
  raw: string;
  text: string;
  tokens: string[];
  tags: TagFilter[];
}

export interface SearchContext {
  dependencyGraph?: domain.DependencyGraph;
  isFollowingAuthor?: (providerName: string, authorName: string) => boolean;
  selectedProvider?: string;
  installedKeys?: Set<string>;
}

const KNOWN_TAGS = [
  "author",
  "auth",
  "folder",
  "dir",
  "depends",
  "dep",
  "has",
  "is",
  "following",
  "category",
  "cat",
  "provider",
  "source",
  "src",
  "tag",
  "t",
];

const KNOWN_TAGS_SET = new Set(KNOWN_TAGS);

function canonicalTagKey(k: string): string {
  switch (k) {
    case "auth":
      return "author";
    case "dep":
      return "depends";
    case "cat":
      return "category";
    case "dir":
      return "folder";
    case "source":
    case "src":
      return "provider";
    case "t":
      return "tag";
    default:
      return k;
  }
}

/**
 * Tokenize a query string, preserving quoted strings.
 */
export function splitTokens(input: string): string[] {
  const tokens: string[] = [];
  let current = "";
  let inQuote = false;
  let quoteChar = "";

  for (let i = 0; i < input.length; i++) {
    const char = input[i];

    if (inQuote) {
      if (char === quoteChar) {
        inQuote = false;
      }
      current += char;
    } else if (char === '"' || char === "'") {
      inQuote = true;
      quoteChar = char;
      current += char;
    } else if (/\s/.test(char)) {
      if (current.trim().length > 0) {
        tokens.push(current.trim());
        current = "";
      }
    } else {
      current += char;
    }
  }

  if (current.trim().length > 0) {
    tokens.push(current.trim());
  }

  return tokens;
}

/**
 * Parse a search query string into structured tags and free text using search-query-parser.
 */
export function parseQuery(query: string): ParsedQuery {
  const raw = query.trim();
  if (!raw) {
    return { raw: "", text: "", tokens: [], tags: [] };
  }

  const parsed = searchQueryParser.parse(raw, {
    keywords: KNOWN_TAGS,
    tokenize: true,
    alwaysArray: true,
  });

  const tags: TagFilter[] = [];
  const textTokens: string[] = [];

  if (typeof parsed === "string") {
    textTokens.push(...parsed.trim().split(/\s+/).filter(Boolean));
  } else if (parsed && typeof parsed === "object") {
    const res = parsed as SearchParserResult;
    if (Array.isArray(res.text)) {
      textTokens.push(...res.text.map((t) => String(t).trim()).filter(Boolean));
    } else if (typeof res.text === "string" && res.text.trim()) {
      textTokens.push(...res.text.trim().split(/\s+/).filter(Boolean));
    }

    if (Array.isArray(res.offsets)) {
      for (const item of res.offsets) {
        if (item.keyword && KNOWN_TAGS_SET.has(item.keyword)) {
          const isNegated = Boolean(
            res.exclude &&
            res.exclude[item.keyword] &&
            (Array.isArray(res.exclude[item.keyword])
              ? (res.exclude[item.keyword] as string[]).includes(
                  item.value || "",
                )
              : res.exclude[item.keyword] === item.value),
          );

          const rawVal = item.value || "";
          const subValues = rawVal
            .split(",")
            .map((v) => v.trim())
            .filter(Boolean);

          for (const val of subValues) {
            tags.push({
              key: canonicalTagKey(item.keyword),
              value: val,
              negated: isNegated,
            });
          }
        }
      }
    }
  }

  return {
    raw,
    text: textTokens.join(" "),
    tokens: textTokens,
    tags,
  };
}

/**
 * Evaluate tag against an installed Addon.
 */
function evaluateInstalledTag(
  addon: domain.Addon,
  tag: TagFilter,
  ctx: SearchContext = {},
): boolean {
  const val = tag.value.toLowerCase();
  const folderName = addon.installed_path
    ? addon.installed_path.split(/[\\/]/).pop() || ""
    : "";

  switch (tag.key) {
    case "author":
      return String(addon.metadata?.author || "")
        .toLowerCase()
        .includes(val);

    case "category":
      return (
        String(addon.metadata?.category || "").toLowerCase() === val ||
        String(addon.metadata?.category || "")
          .toLowerCase()
          .includes(val)
      );

    case "provider": {
      const prov = (addon.metadata?.provider_name || "").toLowerCase();
      const id = (addon.metadata?.id || "").toLowerCase();
      const author = (addon.metadata?.author || "").toLowerCase();

      if (val === "bherville") {
        return prov === "mundus" || id.startsWith("mundus:") || author.includes("bherville");
      }
      if (val === "mundus") {
        return prov === "mundus" || id.startsWith("mundus:");
      }
      if (val === "esoui") {
        return prov === "esoui" || (id !== "" && !id.startsWith("mundus:"));
      }
      return prov === val;
    }

    case "following": {
      const author = addon.metadata?.author || "";
      const isFollowing = ctx.isFollowingAuthor
        ? ctx.isFollowingAuthor(
            addon.metadata?.provider_name || ctx.selectedProvider || "",
            author,
          )
        : false;
      const expected = val === "true" || val === "1" || val === "yes";
      return isFollowing === expected;
    }

    case "depends": {
      const deps = addon.metadata?.dependencies;
      if (!Array.isArray(deps) || deps.length === 0) return false;
      if (val === "*" || val === "any" || val === "") return true;
      return deps.some(
        (dep) => typeof dep === "string" && dep.toLowerCase().includes(val),
      );
    }

    case "folder":
      return folderName.toLowerCase().includes(val);

    case "has":
      if (val === "deps" || val === "dependencies") {
        return (
          Array.isArray(addon.metadata?.dependencies) &&
          addon.metadata.dependencies.length > 0
        );
      }
      if (val === "tag" || val === "tags") {
        return Array.isArray(addon.tags) && addon.tags.length > 0;
      }
      return true;

    case "tag": {
      if (val === "none" || val === "untagged") {
        return !addon.tags || addon.tags.length === 0;
      }
      const effectiveTags = mergeEffectiveTags(
        addon.source_tags,
        addon.tags,
        computeAddonSourceTags(
          addon.metadata?.category,
          addon.is_library,
          addon.metadata?.tags,
        ),
      );
      return matchesSearchTagFilter(effectiveTags, tag.value);
    }

    case "is":
      if (val === "lib" || val === "library" || val === "dependency") {
        if (ctx.dependencyGraph?.nodes?.[folderName]) {
          const node = ctx.dependencyGraph.nodes[folderName];
          if (node.dependent_dirs && node.dependent_dirs.length > 0) {
            return true;
          }
        }
        const cat = String(addon.metadata?.category || "").toLowerCase();
        return (
          cat.includes("librar") || folderName.toLowerCase().startsWith("lib")
        );
      }
      return true;

    default:
      return true;
  }
}

/**
 * Filter and rank installed addons using tag parsing and Fuse.js fuzzy scoring.
 */
export function filterInstalledAddons(
  addons: domain.Addon[],
  query: string,
  ctx: SearchContext = {},
): domain.Addon[] {
  const pq = parseQuery(query);

  let filtered = addons.filter((addon) => {
    for (const tag of pq.tags) {
      const match = evaluateInstalledTag(addon, tag, ctx);
      if (tag.negated && match) return false;
      if (!tag.negated && !match) return false;
    }
    return true;
  });

  if (!pq.text.trim()) {
    return filtered;
  }

  const fuse = new Fuse(filtered, {
    keys: [
      { name: "metadata.name", weight: 0.6 },
      { name: "tags", weight: 0.15 },
      { name: "source_tags", weight: 0.1 },
      { name: "metadata.author", weight: 0.1 },
      { name: "metadata.description", weight: 0.05 },
    ],
    threshold: 0.35,
    ignoreLocation: true,
  });

  return fuse.search(pq.text).map((r) => r.item);
}

/**
 * Evaluate tag against an AddonMetadata.
 */
function evaluateCatalogTag(
  addon: domain.AddonMetadata,
  tag: TagFilter,
  ctx: SearchContext = {},
): boolean {
  const val = tag.value.toLowerCase();

  switch (tag.key) {
    case "author":
      return String(addon.author || "")
        .toLowerCase()
        .includes(val);

    case "category":
      return (
        String(addon.category || "").toLowerCase() === val ||
        String(addon.category || "")
          .toLowerCase()
          .includes(val)
      );

    case "provider":
      if (val === "bherville") {
        return (
          String(addon.provider_name || "").toLowerCase() === "mundus" ||
          String(addon.author || "").toLowerCase().includes("bherville")
        );
      }
      return String(addon.provider_name || "").toLowerCase() === val;

    case "following": {
      const author = addon.author || "";
      const isFollowing = ctx.isFollowingAuthor
        ? ctx.isFollowingAuthor(
            addon.provider_name || ctx.selectedProvider || "",
            author,
          )
        : false;
      const expected = val === "true" || val === "1" || val === "yes";
      return isFollowing === expected;
    }

    case "depends": {
      const deps = addon.dependencies;
      if (!Array.isArray(deps) || deps.length === 0) return false;
      if (val === "*" || val === "any" || val === "") return true;
      return deps.some(
        (dep) => typeof dep === "string" && dep.toLowerCase().includes(val),
      );
    }

    case "folder":
      return false;

    case "has":
      if (val === "deps" || val === "dependencies") {
        return (
          Array.isArray(addon.dependencies) && addon.dependencies.length > 0
        );
      }
      if (val === "tag" || val === "tags") {
        return (
          computeAddonSourceTags(addon.category, false, addon.tags).length > 0
        );
      }
      return true;

    case "tag": {
      const effectiveTags = computeAddonSourceTags(
        addon.category,
        false,
        addon.tags,
      );
      if (val === "none" || val === "untagged") {
        return effectiveTags.length === 0;
      }
      return matchesSearchTagFilter(effectiveTags, tag.value);
    }

    case "is":
      if (val === "lib" || val === "library" || val === "dependency") {
        const cat = String(addon.category || "").toLowerCase();
        return (
          cat.includes("librar") ||
          String(addon.name || "")
            .toLowerCase()
            .startsWith("lib")
        );
      }
      return true;

    default:
      return true;
  }
}

/**
 * Filter and rank catalog addons using tag parsing and Fuse.js fuzzy scoring.
 */
export function filterCatalogAddons(
  addons: domain.AddonMetadata[],
  query: string,
  ctx: SearchContext = {},
): domain.AddonMetadata[] {
  const pq = parseQuery(query);

  let filtered = addons.filter((addon) => {
    for (const tag of pq.tags) {
      const match = evaluateCatalogTag(addon, tag, ctx);
      if (tag.negated && match) return false;
      if (!tag.negated && !match) return false;
    }
    return true;
  });

  if (!pq.text.trim()) {
    return filtered;
  }

  const fuse = new Fuse(filtered, {
    keys: [
      { name: "name", weight: 0.45 },
      { name: "tags", weight: 0.15 },
      { name: "id", weight: 0.15 },
      { name: "author", weight: 0.15 },
      { name: "description", weight: 0.1 },
    ],
    threshold: 0.35,
    ignoreLocation: true,
  });

  return fuse.search(pq.text).map((r) => r.item);
}
