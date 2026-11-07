import Fuse from "fuse.js";
import searchQueryParser, { SearchParserResult } from "search-query-parser";
import { HelpArticle, HelpHeading, HelpSearchResult } from "./types";
import { getAllHelpArticles } from "./registry";

const KNOWN_HELP_TAGS = ["category", "cat", "tag", "view", "cli"];
const KNOWN_TAGS_SET = new Set(KNOWN_HELP_TAGS);

export interface ParsedHelpQuery {
  raw: string;
  text: string;
  tokens: string[];
  tags: { key: string; value: string; negated: boolean }[];
}

export function parseHelpQuery(query: string): ParsedHelpQuery {
  const raw = query.trim();
  if (!raw) {
    return { raw: "", text: "", tokens: [], tags: [] };
  }

  const parsed = searchQueryParser.parse(raw, {
    keywords: KNOWN_HELP_TAGS,
    tokenize: true,
    alwaysArray: true,
  });

  const tags: { key: string; value: string; negated: boolean }[] = [];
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
                ? (res.exclude[item.keyword] as string[]).includes(item.value || "")
                : res.exclude[item.keyword] === item.value)
          );

          const rawVal = item.value || "";
          const subValues = rawVal.split(",").map((v) => v.trim()).filter(Boolean);
          for (const val of subValues) {
            tags.push({
              key: item.keyword === "cat" ? "category" : item.keyword,
              value: val.toLowerCase(),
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

function matchesHelpTags(article: HelpArticle, tags: { key: string; value: string; negated: boolean }[]): boolean {
  for (const tag of tags) {
    let matched = false;
    switch (tag.key) {
      case "category":
        matched = article.category.toLowerCase().includes(tag.value);
        break;
      case "tag":
        matched = article.tags.some((t) => t.toLowerCase().includes(tag.value));
        break;
      case "view":
        matched = (article.relatedViews || []).some((v) => v.toLowerCase().includes(tag.value));
        break;
      case "cli":
        matched = Boolean(article.cliCommand && article.cliCommand.toLowerCase().includes(tag.value));
        break;
    }
    if (tag.negated ? matched : !matched) {
      return false;
    }
  }
  return true;
}

export function searchHelpArticles(
  query: string,
  articles: HelpArticle[] = getAllHelpArticles()
): HelpSearchResult[] {
  const parsed = parseHelpQuery(query);

  let filtered = articles;
  if (parsed.tags.length > 0) {
    filtered = filtered.filter((a) => matchesHelpTags(a, parsed.tags));
  }

  if (!parsed.text.trim()) {
    return filtered.map((article) => ({
      article,
      score: 1,
      matchedHeadings: [],
    }));
  }

  const fuse = new Fuse(filtered, {
    keys: [
      { name: "title", weight: 0.4 },
      { name: "summary", weight: 0.3 },
      { name: "tags", weight: 0.2 },
      { name: "headings.text", weight: 0.15 },
      { name: "content", weight: 0.05 },
    ],
    threshold: 0.4,
    includeScore: true,
    ignoreLocation: true,
  });

  const searchResults = fuse.search(parsed.text);

  return searchResults.map(({ item: article, score }) => {
    // Find any headings that specifically match the search text tokens
    const textLower = parsed.text.toLowerCase();
    const matchedHeadings: HelpHeading[] = article.headings.filter((h) =>
      h.text.toLowerCase().includes(textLower)
    );

    // Build a quick context snippet if text is found in content
    let snippet: string | undefined;
    const lowerContent = article.content.toLowerCase();
    const matchIdx = lowerContent.indexOf(textLower);
    if (matchIdx !== -1) {
      const start = Math.max(0, matchIdx - 40);
      const end = Math.min(article.content.length, matchIdx + textLower.length + 80);
      snippet = (start > 0 ? "..." : "") + article.content.substring(start, end).replace(/[#*`_]/g, "") + (end < article.content.length ? "..." : "");
    }

    return {
      article,
      score: score ?? 0,
      matchedHeadings,
      snippet,
    };
  });
}
