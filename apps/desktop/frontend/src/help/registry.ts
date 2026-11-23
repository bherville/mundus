import {
  HelpArticle,
  HelpArticleFrontmatter,
  HelpCategoryDefinition,
  HelpCategoryId,
  HelpHeading,
} from "./types";

export const HELP_CATEGORIES: HelpCategoryDefinition[] = [
  {
    id: "getting-started",
    titleKey: "help.categories.gettingStarted",
    defaultTitle: "Getting Started",
    description: "Installation, environment setup, auto-detection, and Minion migration.",
    order: 1,
  },
  {
    id: "addons",
    titleKey: "help.categories.addons",
    defaultTitle: "Managing Addons",
    description: "Browsing catalogs, dependencies, updates, conflicts, and linking.",
    order: 2,
  },
  {
    id: "scopes-profiles",
    titleKey: "help.categories.scopesProfiles",
    defaultTitle: "Scopes & Role Profiles",
    description: "Per-character and per-account scopes, Copy-From, and role loadouts.",
    order: 3,
  },
  {
    id: "backups-cloud",
    titleKey: "help.categories.backupsCloud",
    defaultTitle: "Backups & Cloud Sync",
    description: "SavedVariables snapshots, Google Drive, and S3-compatible cloud storage.",
    order: 4,
  },
  {
    id: "social-sharing",
    titleKey: "help.categories.socialSharing",
    defaultTitle: "Social Sharing & Safety",
    description: "Direct addon sharing, friend lists, Social Inbox, and user blocking.",
    order: 5,
  },
  {
    id: "privacy-security",
    titleKey: "help.categories.privacySecurity",
    defaultTitle: "Privacy & Security",
    description: "Guarded transport, opt-outs, upgrade consent, and endpoints.",
    order: 6,
  },
  {
    id: "settings-config",
    titleKey: "help.categories.settingsConfig",
    defaultTitle: "Settings & Configuration",
    description: "Appearance, game directories, rate limits, and suppressed prompts.",
    order: 7,
  },
  {
    id: "troubleshooting",
    titleKey: "help.categories.troubleshooting",
    defaultTitle: "Troubleshooting & Performance",
    description: "Load impact analysis, Lua error logs, hook collisions, and diagnostics.",
    order: 8,
  },
  {
    id: "cli-reference",
    titleKey: "help.categories.cliReference",
    defaultTitle: "CLI Reference",
    description: "Command line reference, subcommands, and flags for mundus-cli.",
    order: 9,
  },
];

function stripInlineMarkdown(text: string): string {
  return text
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .trim();
}

export function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

export function parseFrontmatterAndHeadings(raw: string): {
  frontmatter: HelpArticleFrontmatter;
  content: string;
  headings: HelpHeading[];
} {
  const normalized = raw.replace(/\r\n/g, "\n");
  const fmMatch = normalized.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);

  let fmBlock = "";
  let content = normalized;

  if (fmMatch) {
    fmBlock = fmMatch[1];
    content = fmMatch[2].trim();
  }

  // Strip build-time HTML comments from content to keep search index and snippets clean
  content = content.replace(/<!--[\s\S]*?-->/g, "").trim();

  const parseString = (key: string, def = ""): string => {
    const m = fmBlock.match(new RegExp(`^${key}:\\s*(?:"([^"]*)"|'([^']*)'|([^\\n]*))$`, "m"));
    if (!m) return def;
    return (m[1] ?? m[2] ?? m[3] ?? def).trim();
  };

  const parseNumber = (key: string, def = 0): number => {
    const val = parseString(key);
    const n = Number(val);
    return isNaN(n) ? def : n;
  };

  const parseStringList = (key: string): string[] => {
    const inlineMatch = fmBlock.match(new RegExp(`^${key}:\\s*\\[(.*)\\]$`, "m"));
    if (inlineMatch) {
      return inlineMatch[1]
        .split(",")
        .map((s) => s.trim().replace(/^["']|["']$/g, ""))
        .filter(Boolean);
    }
    const listLines: string[] = [];
    const lines = fmBlock.split("\n");
    let inList = false;
    for (const line of lines) {
      if (new RegExp(`^${key}:\\s*$`).test(line)) {
        inList = true;
        continue;
      }
      if (inList) {
        if (/^\s+-\s+/.test(line)) {
          listLines.push(line.replace(/^\s+-\s+/, "").trim().replace(/^["']|["']$/g, ""));
        } else if (/^[a-zA-Z0-9_-]+:/.test(line)) {
          break;
        }
      }
    }
    return listLines;
  };

  const frontmatter: HelpArticleFrontmatter = {
    id: parseString("id"),
    title: parseString("title"),
    category: parseString("category", "getting-started") as HelpCategoryId,
    summary: parseString("summary"),
    tags: parseStringList("tags"),
    relatedViews: parseStringList("relatedViews"),
    cliCommand: parseString("cliCommand") || undefined,
    order: parseNumber("order", 100),
  };

  const headings: HelpHeading[] = [];
  let inCodeFence = false;
  for (const line of content.split("\n")) {
    if (/^\s*```/.test(line)) {
      inCodeFence = !inCodeFence;
      continue;
    }
    if (inCodeFence) continue;

    const match = line.match(/^(#{2,3})\s+(.+)$/);
    if (!match) continue;

    const level = match[1].length === 2 ? 2 : 3;
    const rawHeading = match[2].trim().replace(/\s*\{#([^}]+)\}\s*$/, "");
    const text = stripInlineMarkdown(rawHeading);
    const explicitAnchor = match[2].match(/\{#([^}]+)\}\s*$/);
    const id = explicitAnchor ? explicitAnchor[1] : slugifyHeading(text);
    headings.push({ id, text, level });
  }

  return { frontmatter, content, headings };
}

// Automatically import all markdown files in ./content/*.md via Vite import.meta.glob
const rawFiles = import.meta.glob("./content/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

let cachedArticles: HelpArticle[] | null = null;

export function getAllHelpArticles(): HelpArticle[] {
  if (cachedArticles) return cachedArticles;

  const articles: HelpArticle[] = [];
  for (const [path, raw] of Object.entries(rawFiles)) {
    if (typeof raw !== "string") continue;
    const { frontmatter, content, headings } = parseFrontmatterAndHeadings(raw);
    if (!frontmatter.id) {
      // Derive fallback ID from filename
      const fallbackId = path.split("/").pop()?.replace(/\.md$/, "") || "unknown";
      frontmatter.id = fallbackId;
    }
    if (!frontmatter.title) {
      frontmatter.title = frontmatter.id;
    }
    articles.push({
      ...frontmatter,
      content,
      raw,
      headings,
    });
  }

  articles.sort((a, b) => a.order - b.order);
  cachedArticles = articles;
  return articles;
}

export function getHelpArticleById(id: string): HelpArticle | undefined {
  return getAllHelpArticles().find((a) => a.id === id);
}

export function getArticlesByCategory(categoryId: HelpCategoryId): HelpArticle[] {
  return getAllHelpArticles().filter((a) => a.category === categoryId);
}

export function resolveHelpTopic(topicId: string): {
  article: HelpArticle;
  anchor: string | null;
} | null {
  if (!topicId) return null;
  const [articleId, anchor] = topicId.split("#");
  const article = getHelpArticleById(articleId);
  if (!article) return null;
  return { article, anchor: anchor || null };
}

export function getDefaultTopicForView(view?: string, subView?: string): string {
  if (!view) return "getting-started#overview";
  if (view === "settings") {
    switch (subView) {
      case "appearance":
        return "settings-and-configuration#appearance";
      case "general":
      case "general/startup":
      case "general/automation":
      case "general/prompts":
        return "settings-and-configuration#automation-and-prompts";
      case "directories":
        return "settings-and-configuration#directories-and-contexts";
      case "account":
      case "account/profile":
        return "mundus-account#overview";
      case "backups":
      case "sync":
      case "account/destinations":
        return "backups-and-cloud#cloud-destinations";
      case "account/categories":
        return "backups-and-cloud#what-to-sync";
      case "account/encryption":
        return "backups-and-cloud#zero-knowledge-encryption";
      case "privacy":
        return "privacy-and-security#service-registry";
      case "advanced":
      case "advanced/queue":
        return "settings-and-configuration#queue-and-rate-limits";
      case "advanced/mcp":
        return "ai-mcp-integration";
      case "advanced/troubleshooting":
        return "settings-and-configuration#orphaned-libraries";
      default:
        return "settings-and-configuration#appearance";
    }
  }

  switch (view) {
    case "installed":
      return "managing-addons#installed-addons";
    case "browse":
      return "managing-addons#browsing-catalogs";
    case "impact":
    case "performance":
      return "troubleshooting-and-performance#load-impact";
    case "backups":
      return "backups-and-cloud#creating-and-restoring";
    case "profiles":
      return "scopes-and-profiles#role-profiles";
    case "characters":
      return "characters#overview";
    case "queue":
      return "troubleshooting-and-performance#task-queue";
    case "feedback":
      return "troubleshooting-and-performance#submitting-feedback";
    case "setup":
      return "getting-started#first-run-setup";
    case "about":
      return "getting-started#overview";
    default:
      return "getting-started#overview";
  }
}
