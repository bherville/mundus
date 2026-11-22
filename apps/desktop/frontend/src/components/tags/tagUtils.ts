export const MAX_TAG_LENGTH = 48;
export const MAX_TAGS_PER_ENTITY = 20;

export const CHARACTER_TAG_PRESETS = [
  "role:dps",
  "role:healer",
  "role:tank",
  "environment:pve",
  "environment:pvp",
  "main",
  "alt",
  "crafter",
  "trial-ready",
] as const;

export const ADDON_TAG_PRESETS = [
  "essential",
  "role:dps",
  "role:healer",
  "role:tank",
  "environment:pve",
  "environment:pvp",
  "combat",
  "crafting",
  "trading",
  "housing",
  "ui",
  "map",
  "heavy",
] as const;

const KEY_PATTERN = /^[a-z0-9][a-z0-9_-]*$/;
const VALUE_PATTERN = /^[a-z0-9][a-z0-9_.-]*$/;

export interface ParsedTag {
  namespace: string;
  value: string;
}

export function parseTag(tag: string): ParsedTag {
  const idx = tag.indexOf(":");
  if (idx !== -1) {
    return {
      namespace: tag.slice(0, idx),
      value: tag.slice(idx + 1),
    };
  }
  return { namespace: "", value: tag };
}

export function normalizeTagInput(raw: string): { tag: string; error?: string } {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) {
    return { tag: "", error: "Tag cannot be empty" };
  }

  const parts = trimmed.split(":");
  if (parts.length > 2) {
    return {
      tag: "",
      error: "At most one ':' separator is allowed (e.g. role:tank)",
    };
  }

  let canonical: string;
  if (parts.length === 2) {
    let key = parts[0].trim();
    const val = parts[1].trim();
    if (!key || !val) {
      return {
        tag: "",
        error: "Both namespace and value are required around ':'",
      };
    }
    if (key === "env") {
      key = "environment";
    }
    if (!KEY_PATTERN.test(key)) {
      return {
        tag: "",
        error: `Invalid namespace "${key}" (use letters, numbers, '-' or '_')`,
      };
    }
    if (!VALUE_PATTERN.test(val)) {
      return {
        tag: "",
        error: `Invalid value "${val}" (use letters, numbers, '.', '-' or '_')`,
      };
    }
    canonical = `${key}:${val}`;
  } else {
    if (!VALUE_PATTERN.test(trimmed)) {
      return {
        tag: "",
        error: "Use letters, numbers, '.', '-' or '_' (no spaces)",
      };
    }
    canonical = trimmed;
  }

  if (canonical.length > MAX_TAG_LENGTH) {
    return {
      tag: "",
      error: `Tag cannot exceed ${MAX_TAG_LENGTH} characters`,
    };
  }

  return { tag: canonical };
}

function getSortRank(tag: string): [number, string, string] {
  const { namespace, value } = parseTag(tag);
  if (namespace === "role") return [0, namespace, value];
  if (namespace === "environment") return [1, namespace, value];
  if (namespace !== "") return [2, namespace, value];
  return [3, "", value];
}

export function sortTags(list: string[]): string[] {
  return [...list].sort((a, b) => {
    const [ra, ka, va] = getSortRank(a);
    const [rb, kb, vb] = getSortRank(b);
    if (ra !== rb) return ra - rb;
    if (ka !== kb) return ka.localeCompare(kb);
    return va.localeCompare(vb);
  });
}

export function normalizeTagsList(rawList: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of rawList) {
    const { tag, error } = normalizeTagInput(raw);
    if (error || !tag || seen.has(tag)) continue;
    seen.add(tag);
    out.push(tag);
  }
  return sortTags(out);
}

export function matchesTagRule(
  entityTags: string[] | undefined,
  ruleTags: string[] | undefined,
  matchMode: string = "all",
): boolean {
  if (!entityTags?.length || !ruleTags?.length) return false;
  const entitySet = new Set(normalizeTagsList(entityTags));
  const normRules = normalizeTagsList(ruleTags);
  if (normRules.length === 0) return false;

  if (matchMode === "any") {
    return normRules.some((rt) => entitySet.has(rt));
  }
  return normRules.every((rt) => entitySet.has(rt));
}

export function mergeEffectiveTags(...groups: Array<string[] | undefined>): string[] {
  const merged: string[] = [];
  for (const g of groups) {
    if (Array.isArray(g) && g.length > 0) {
      merged.push(...g);
    }
  }
  return normalizeTagsList(merged);
}

export function slugifyTagValue(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^[-_.]+|[-_.]+$/g, "");
}

export function categoryTag(category: string | undefined): string {
  const trimmed = (category || "").trim();
  if (!trimmed || /^\d+$/.test(trimmed)) {
    return "";
  }
  let slug = slugifyTagValue(trimmed);
  if (!slug) return "";
  const prefix = "category:";
  const maxValLen = MAX_TAG_LENGTH - prefix.length;
  if (slug.length > maxValLen) {
    slug = slug.slice(0, maxValLen).replace(/[-_.]+$/g, "");
  }
  if (!slug) return "";
  const { tag, error } = normalizeTagInput(`${prefix}${slug}`);
  return error ? "" : tag;
}

export function computeAddonSourceTags(
  category?: string,
  isLibrary?: boolean,
  metadataTags?: string[],
): string[] {
  const derived: string[] = [];
  const catTag = categoryTag(category);
  if (catTag) derived.push(catTag);
  if (isLibrary || (category || "").toLowerCase().includes("librar")) {
    derived.push("type:library");
  }
  if (Array.isArray(metadataTags)) {
    derived.push(...metadataTags);
  }
  return normalizeTagsList(derived);
}

export function matchesSearchTagFilter(
  entityTags: string[],
  rawQueryValue: string,
): boolean {
  if (entityTags.length === 0) return false;
  const { tag: norm, error } = normalizeTagInput(rawQueryValue);
  if (error || !norm) return false;
  if (norm.includes(":")) {
    return matchesTagRule(entityTags, [norm], "all");
  }
  const normalizedEntityTags = normalizeTagsList(entityTags);
  return normalizedEntityTags.some((t) => {
    if (t === norm) return true;
    const { namespace } = parseTag(t);
    return namespace === norm;
  });
}

export function getTagBadgeStyle(
  tag: string,
  variant: "user" | "source" = "user",
): string {
  if (variant === "source") {
    return "bg-eso-navy/70 text-eso-stone border-eso-charcoal border-dashed";
  }

  const { namespace, value } = parseTag(tag);
  if (namespace === "role") {
    if (value === "dps") return "bg-rose-500/15 text-rose-300 border-rose-500/35";
    if (value === "healer")
      return "bg-emerald-500/15 text-emerald-300 border-emerald-500/35";
    if (value === "tank") return "bg-sky-500/15 text-sky-300 border-sky-500/35";
    return "bg-indigo-500/15 text-indigo-300 border-indigo-500/35";
  }

  if (namespace === "environment") {
    if (value === "pve")
      return "bg-amber-500/15 text-amber-300 border-amber-500/35";
    if (value === "pvp")
      return "bg-violet-500/15 text-violet-300 border-violet-500/35";
    return "bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/35";
  }

  if (tag === "essential") {
    return "bg-eso-gold/20 text-eso-gold border-eso-gold/45";
  }

  if (namespace !== "") {
    return "bg-teal-500/15 text-teal-300 border-teal-500/35";
  }

  return "bg-eso-charcoal/80 text-eso-light border-eso-stone/35";
}
