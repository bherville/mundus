export type HelpCategoryId =
  | "getting-started"
  | "addons"
  | "scopes-profiles"
  | "backups-cloud"
  | "social-sharing"
  | "privacy-security"
  | "settings-config"
  | "troubleshooting"
  | "cli-reference";

export interface HelpCategoryDefinition {
  id: HelpCategoryId;
  titleKey: string;
  defaultTitle: string;
  description: string;
  order: number;
}

export interface HelpArticleFrontmatter {
  id: string;
  title: string;
  category: HelpCategoryId;
  summary: string;
  tags: string[];
  relatedViews?: string[];
  cliCommand?: string;
  order: number;
}

export interface HelpHeading {
  id: string; // anchor slug (e.g., "copy-from-workflow")
  text: string;
  level: 2 | 3;
}

export interface HelpArticle extends HelpArticleFrontmatter {
  content: string; // Markdown body without frontmatter
  raw: string;     // Raw source file content
  headings: HelpHeading[];
}

export interface HelpSearchResult {
  article: HelpArticle;
  score: number;
  matchedHeadings: HelpHeading[];
  snippet?: string;
}
