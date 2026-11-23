export const ROUTES = {
  ROOT: "/",
  DASHBOARD: "/dashboard",
  INSTALLED: "/installed",
  BROWSE: "/browse",
  PROFILES: "/profiles",
  CHARACTERS: "/characters",
  BACKUPS: "/backups",
  PERFORMANCE: "/performance",
  QUEUE: "/queue",
  SETTINGS: "/settings",
  SETTINGS_GENERAL: "/settings/general",
  SETTINGS_GENERAL_STARTUP: "/settings/general/startup",
  SETTINGS_GENERAL_AUTOMATION: "/settings/general/automation",
  SETTINGS_GENERAL_PROMPTS: "/settings/general/prompts",
  SETTINGS_APPEARANCE: "/settings/appearance",
  SETTINGS_DIRECTORIES: "/settings/directories",
  SETTINGS_ACCOUNT: "/settings/account",
  SETTINGS_ACCOUNT_PROFILE: "/settings/account/profile",
  SETTINGS_ACCOUNT_DESTINATIONS: "/settings/account/destinations",
  SETTINGS_ACCOUNT_CATEGORIES: "/settings/account/categories",
  SETTINGS_ACCOUNT_ENCRYPTION: "/settings/account/encryption",
  SETTINGS_PRIVACY: "/settings/privacy",
  SETTINGS_ADVANCED: "/settings/advanced",
  SETTINGS_ADVANCED_QUEUE: "/settings/advanced/queue",
  SETTINGS_ADVANCED_MCP: "/settings/advanced/mcp",
  SETTINGS_ADVANCED_TROUBLESHOOTING: "/settings/advanced/troubleshooting",
  HELP: "/help",
  FEEDBACK: "/feedback",
  ABOUT: "/about",
} as const;

const KNOWN_START_PAGES = new Set([
  "dashboard",
  "installed",
  "browse",
  "profiles",
  "characters",
  "backups",
  "performance",
  "queue",
  "settings",
  "help",
  "feedback",
  "about",
]);

/**
 * Normalizes a router pathname (e.g. "/settings/account") into top-level view
 * and nested subView identifiers used by HelpStore and view-scoped utilities.
 */
export function parseViewFromPathname(pathname: string): {
  view: string;
  subView: string;
} {
  const trimmed = pathname.replace(/^\/+/, "");
  if (!trimmed) {
    return { view: "", subView: "" };
  }
  const [view, ...rest] = trimmed.split("/");
  return { view: view || "", subView: rest.join("/") };
}

/**
 * Resolves the configured default_start_page into an absolute route path,
 * falling back to "/dashboard" when empty or unrecognized.
 */
export function resolveStartPageRoute(defaultStartPage?: string | null): string {
  const cleaned = (defaultStartPage || "").replace(/^#?\/+/, "").trim();
  if (!cleaned) {
    return ROUTES.DASHBOARD;
  }
  const [topView] = cleaned.split("/");
  if (!KNOWN_START_PAGES.has(topView)) {
    return ROUTES.DASHBOARD;
  }
  return `/${cleaned}`;
}
