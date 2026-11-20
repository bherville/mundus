export type CharacterRole = "" | "dps" | "healer" | "tank";
export type CharacterEnvironment = "" | "pve" | "pvp";

export const ROLE_OPTIONS: { value: CharacterRole; i18nKey: string; fallback: string }[] = [
  { value: "", i18nKey: "characters.roles.none", fallback: "None" },
  { value: "dps", i18nKey: "characters.roles.dps", fallback: "DPS" },
  { value: "healer", i18nKey: "characters.roles.healer", fallback: "Healer" },
  { value: "tank", i18nKey: "characters.roles.tank", fallback: "Tank" },
];

export const ENVIRONMENT_OPTIONS: {
  value: CharacterEnvironment;
  i18nKey: string;
  fallback: string;
}[] = [
  { value: "", i18nKey: "characters.environments.none", fallback: "None" },
  { value: "pve", i18nKey: "characters.environments.pve", fallback: "PvE" },
  { value: "pvp", i18nKey: "characters.environments.pvp", fallback: "PvP" },
];

export const ROLE_BADGE_STYLES: Record<string, string> = {
  dps: "bg-rose-500/15 text-rose-300 border-rose-500/35",
  healer: "bg-emerald-500/15 text-emerald-300 border-emerald-500/35",
  tank: "bg-sky-500/15 text-sky-300 border-sky-500/35",
};

export const ENVIRONMENT_BADGE_STYLES: Record<string, string> = {
  pve: "bg-amber-500/15 text-amber-300 border-amber-500/35",
  pvp: "bg-violet-500/15 text-violet-300 border-violet-500/35",
};

export const AUTO_SWITCH_COMBO_KEYS = [
  { key: "dps+pve", roleKey: "characters.roles.dps", roleFallback: "DPS", envKey: "characters.environments.pve", envFallback: "PvE" },
  { key: "dps+pvp", roleKey: "characters.roles.dps", roleFallback: "DPS", envKey: "characters.environments.pvp", envFallback: "PvP" },
  { key: "healer+pve", roleKey: "characters.roles.healer", roleFallback: "Healer", envKey: "characters.environments.pve", envFallback: "PvE" },
  { key: "healer+pvp", roleKey: "characters.roles.healer", roleFallback: "Healer", envKey: "characters.environments.pvp", envFallback: "PvP" },
  { key: "tank+pve", roleKey: "characters.roles.tank", roleFallback: "Tank", envKey: "characters.environments.pve", envFallback: "PvE" },
  { key: "tank+pvp", roleKey: "characters.roles.tank", roleFallback: "Tank", envKey: "characters.environments.pvp", envFallback: "PvP" },
] as const;

export const AUTO_SWITCH_ROLE_KEYS = [
  { key: "role:dps", labelKey: "characters.roles.dps", fallback: "DPS" },
  { key: "role:healer", labelKey: "characters.roles.healer", fallback: "Healer" },
  { key: "role:tank", labelKey: "characters.roles.tank", fallback: "Tank" },
] as const;

export const AUTO_SWITCH_ENV_KEYS = [
  { key: "env:pve", labelKey: "characters.environments.pve", fallback: "PvE" },
  { key: "env:pvp", labelKey: "characters.environments.pvp", fallback: "PvP" },
] as const;

export function getRoleLabel(role: string | undefined, t: (key: string, opts?: any) => string): string {
  const normalized = (role || "").toLowerCase();
  const match = ROLE_OPTIONS.find((opt) => opt.value === normalized && opt.value !== "");
  return match ? t(match.i18nKey, { defaultValue: match.fallback }) : "";
}

export function getEnvironmentLabel(env: string | undefined, t: (key: string, opts?: any) => string): string {
  const normalized = (env || "").toLowerCase();
  const match = ENVIRONMENT_OPTIONS.find((opt) => opt.value === normalized && opt.value !== "");
  return match ? t(match.i18nKey, { defaultValue: match.fallback }) : "";
}
