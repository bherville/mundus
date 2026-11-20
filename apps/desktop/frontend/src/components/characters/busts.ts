const bustModules = import.meta.glob<string>(
  "../../assets/characters/busts/*.webp",
  { eager: true, import: "default" },
);

const BUST_MAP: Record<string, string> = {};
for (const [path, url] of Object.entries(bustModules)) {
  const file = path.split("/").pop() || "";
  const key = file.replace(/\.webp$/i, "").toLowerCase();
  if (key && url) {
    BUST_MAP[key] = url;
  }
}

export function getGeneratedBustUrl(
  raceSlug?: string,
  gender?: string,
): string | undefined {
  if (!raceSlug) return undefined;
  const r = raceSlug.toLowerCase().trim();
  const g = (gender || "").toLowerCase().trim();
  if (g && BUST_MAP[`${r}-${g}`]) {
    return BUST_MAP[`${r}-${g}`];
  }
  return undefined;
}

export function listAvailableBustKeys(): string[] {
  return Object.keys(BUST_MAP).sort();
}
