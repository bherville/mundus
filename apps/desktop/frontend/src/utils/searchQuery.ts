import Fuse from "fuse.js";
import { domain } from "../../wailsjs/go/models";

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

const KNOWN_TAGS = new Set([
  "author",
  "auth",
  "depends",
  "dep",
  "has",
  "is",
  "following",
  "category",
  "cat",
  "provider",
]);

function canonicalTagKey(k: string): string {
  switch (k) {
    case "auth":
      return "author";
    case "dep":
      return "depends";
    case "cat":
      return "category";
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
 * Parse a search query string into structured tags and free text.
 */
export function parseQuery(query: string): ParsedQuery {
  const raw = query.trim();
  if (!raw) {
    return { raw: "", text: "", tokens: [], tags: [] };
  }

  const tokens = splitTokens(raw);
  const tags: TagFilter[] = [];
  const textTokens: string[] = [];

  for (const token of tokens) {
    let negated = false;
    let trimmed = token;

    if (trimmed.startsWith("-") && trimmed.length > 1) {
      negated = true;
      trimmed = trimmed.substring(1);
    }

    const colonIdx = trimmed.indexOf(":");
    if (colonIdx > 0) {
      const key = trimmed.substring(0, colonIdx).toLowerCase();
      let val = trimmed.substring(colonIdx + 1);
      val = val.replace(/^["']|["']$/g, "");

      if (KNOWN_TAGS.has(key)) {
        tags.push({
          key: canonicalTagKey(key),
          value: val,
          negated,
        });
        continue;
      }
    }

    const cleanText = token.replace(/^["']|["']$/g, "");
    if (cleanText) {
      textTokens.push(cleanText);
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
  ctx: SearchContext = {}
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
        String(addon.metadata?.category || "").toLowerCase().includes(val)
      );

    case "provider":
      return (
        String(addon.metadata?.provider_name || "").toLowerCase() === val
      );

    case "following": {
      const author = addon.metadata?.author || "";
      const isFollowing = ctx.isFollowingAuthor
        ? ctx.isFollowingAuthor(
            addon.metadata?.provider_name || ctx.selectedProvider || "",
            author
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
        (dep) => typeof dep === "string" && dep.toLowerCase().includes(val)
      );
    }

    case "has":
      if (val === "deps" || val === "dependencies") {
        return (
          Array.isArray(addon.metadata?.dependencies) &&
          addon.metadata.dependencies.length > 0
        );
      }
      return true;

    case "is":
      if (val === "lib" || val === "library" || val === "dependency") {
        if (ctx.dependencyGraph?.nodes?.[folderName]) {
          const node = ctx.dependencyGraph.nodes[folderName];
          if (node.dependent_dirs && node.dependent_dirs.length > 0) {
            return true;
          }
        }
        const cat = String(addon.metadata?.category || "").toLowerCase();
        return cat.includes("librar") || folderName.toLowerCase().startsWith("lib");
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
  ctx: SearchContext = {}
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
      { name: "metadata.name", weight: 0.5 },
      {
        name: "installed_path",
        getFn: (a) =>
          a.installed_path ? a.installed_path.split(/[\\/]/).pop() || "" : "",
        weight: 0.3,
      },
      { name: "metadata.author", weight: 0.15 },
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
  ctx: SearchContext = {}
): boolean {
  const val = tag.value.toLowerCase();

  switch (tag.key) {
    case "author":
      return String(addon.author || "").toLowerCase().includes(val);

    case "category":
      return (
        String(addon.category || "").toLowerCase() === val ||
        String(addon.category || "").toLowerCase().includes(val)
      );

    case "provider":
      return String(addon.provider_name || "").toLowerCase() === val;

    case "following": {
      const author = addon.author || "";
      const isFollowing = ctx.isFollowingAuthor
        ? ctx.isFollowingAuthor(
            addon.provider_name || ctx.selectedProvider || "",
            author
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
        (dep) => typeof dep === "string" && dep.toLowerCase().includes(val)
      );
    }

    case "has":
      if (val === "deps" || val === "dependencies") {
        return Array.isArray(addon.dependencies) && addon.dependencies.length > 0;
      }
      return true;

    case "is":
      if (val === "lib" || val === "library" || val === "dependency") {
        const cat = String(addon.category || "").toLowerCase();
        return cat.includes("librar") || String(addon.name || "").toLowerCase().startsWith("lib");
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
  ctx: SearchContext = {}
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
      { name: "name", weight: 0.5 },
      { name: "id", weight: 0.2 },
      { name: "author", weight: 0.2 },
      { name: "description", weight: 0.1 },
    ],
    threshold: 0.35,
    ignoreLocation: true,
  });

  return fuse.search(pq.text).map((r) => r.item);
}
