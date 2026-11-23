const companionBustModules = import.meta.glob<string>(
  "../../assets/characters/companions/*.webp",
  { eager: true, import: "default" },
);

const COMPANION_PORTRAIT_MAP: Record<string, string> = {};
for (const [path, url] of Object.entries(companionBustModules)) {
  const file = path.split("/").pop() || "";
  const key = file.replace(/\.webp$/i, "").toLowerCase();
  if (key && url) {
    COMPANION_PORTRAIT_MAP[key] = url;
  }
}

export function getCompanionPortraitUrl(slug?: string): string | undefined {
  if (!slug) return undefined;
  const key = slug.toLowerCase().trim();
  return COMPANION_PORTRAIT_MAP[key];
}

export function listAvailableCompanionPortraitKeys(): string[] {
  return Object.keys(COMPANION_PORTRAIT_MAP).sort();
}
