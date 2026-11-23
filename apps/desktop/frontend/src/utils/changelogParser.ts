export interface ChangelogEntry {
  version: string;
  originalHeader: string;
  content: string;
}

export type HighlightBadgeType =
  | "feature"
  | "improvement"
  | "fix"
  | "doc"
  | "other";

export interface HighlightItem {
  commit?: string;
  title: string;
  details: string;
  helpTopicId?: string;
  badge?: HighlightBadgeType;
}

export interface AppReleaseHighlight {
  version: string;
  features: HighlightItem[];
  improvements: HighlightItem[];
  fixes: HighlightItem[];
  docs: HighlightItem[];
  // Backwards compatibility properties
  major: HighlightItem[];
  minor: HighlightItem[];
  patch: HighlightItem[];
  other: HighlightItem[];
  rawContent: string;
}

/**
 * Checks whether an AppReleaseHighlight contains any parsed items.
 */
export function hasHighlights(highlight: AppReleaseHighlight): boolean {
  return (
    (highlight.features?.length ?? 0) > 0 ||
    (highlight.improvements?.length ?? 0) > 0 ||
    (highlight.fixes?.length ?? 0) > 0 ||
    (highlight.docs?.length ?? 0) > 0 ||
    (highlight.major?.length ?? 0) > 0 ||
    (highlight.minor?.length ?? 0) > 0 ||
    (highlight.patch?.length ?? 0) > 0 ||
    (highlight.other?.length ?? 0) > 0
  );
}

/**
 * Extracts optional `[Help: <topicId>]` tag from a string and returns the cleaned string and topicId.
 */
export function extractHelpTopic(text: string): {
  cleanedText: string;
  topicId?: string;
} {
  const helpRegex = /\[Help:\s*([a-zA-Z0-9_\-#]+)\]/i;
  const match = text.match(helpRegex);
  if (match) {
    const topicId = match[1].trim();
    const cleanedText = text.replace(helpRegex, "").trim();
    return { cleanedText, topicId };
  }
  return { cleanedText: text };
}

/**
 * Parses individual bullet items from a section body.
 */
export function parseSectionItems(
  body: string,
  defaultBadge: HighlightBadgeType = "other",
): HighlightItem[] {
  if (!body) return [];

  const items: HighlightItem[] = [];
  const lines = body.split(/\r?\n/);

  let currentItem: HighlightItem | null = null;
  let detailLines: string[] = [];
  let inCodeFence = false;

  const commitItemRegex = /^[-*]\s+(?:([0-9a-f]{7,8}):\s*)?(.*)$/;

  const finalizeItem = (
    item: HighlightItem,
    trailingLines: string[],
  ): HighlightItem => {
    const trailingDetails = trailingLines.join("\n").trim();
    if (item.details && trailingDetails) {
      item.details += "\n" + trailingDetails;
    } else if (trailingDetails) {
      item.details = trailingDetails;
    }

    if (!item.helpTopicId && item.details) {
      const helpCheck = extractHelpTopic(item.details);
      if (helpCheck.topicId) {
        item.helpTopicId = helpCheck.topicId;
        item.details = helpCheck.cleanedText;
      }
    }
    return item;
  };

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inCodeFence = !inCodeFence;
      if (currentItem) {
        detailLines.push(line);
      }
      continue;
    }

    if (inCodeFence) {
      if (currentItem) {
        detailLines.push(line);
      }
      continue;
    }

    // Check if this line starts a top-level list item (not indented)
    const topLevelMatch = line.match(/^[-*]\s+(.*)$/);
    const isIndented = /^\s+[-*]/.test(line) || /^\s{2,}/.test(line);

    if (topLevelMatch && !isIndented) {
      if (currentItem) {
        items.push(finalizeItem(currentItem, detailLines));
        detailLines = [];
      }

      const match = line.match(commitItemRegex);
      const commit = match && match[1] ? match[1] : undefined;
      let rawLineText =
        match && match[2] ? match[2].trim() : topLevelMatch[1].trim();

      // Check for [Help: <topicId>]
      const { cleanedText: textWithoutHelp, topicId } =
        extractHelpTopic(rawLineText);

      // Check for bold topic title: **Title**: Description
      const boldTopicMatch = textWithoutHelp.match(/^\*\*([^*]+)\*\*:\s*(.*)$/);
      let title: string;
      let initialDetail: string | undefined;

      if (boldTopicMatch) {
        title = boldTopicMatch[1].trim();
        initialDetail = boldTopicMatch[2].trim();
      } else {
        title = textWithoutHelp;
      }

      currentItem = {
        commit,
        title,
        details: initialDetail ? initialDetail : "",
        helpTopicId: topicId,
        badge: defaultBadge,
      };
    } else if (currentItem) {
      detailLines.push(line);
    }
  }

  if (currentItem) {
    items.push(finalizeItem(currentItem, detailLines));
  }

  return items;
}

/**
 * Parses markdown changelog sections into structured highlight items for a given release.
 */
export function parseReleaseSections(
  version: string,
  content: string,
): AppReleaseHighlight {
  const result: AppReleaseHighlight = {
    version,
    features: [],
    improvements: [],
    fixes: [],
    docs: [],
    major: [],
    minor: [],
    patch: [],
    other: [],
    rawContent: content,
  };

  if (!content || !content.trim()) {
    return result;
  }

  // Split into sections by H3 headers (### Features, ### Minor Changes, etc.)
  const sectionRegex = /^###\s+(.+)$/gm;
  const sections: { title: string; body: string }[] = [];
  let match: RegExpExecArray | null;

  const matches: { title: string; index: number }[] = [];
  while ((match = sectionRegex.exec(content)) !== null) {
    matches.push({ title: match[1].trim(), index: match.index });
  }

  if (matches.length === 0) {
    sections.push({ title: "Other", body: content });
  } else {
    if (matches[0].index > 0) {
      const pre = content.substring(0, matches[0].index).trim();
      if (pre) {
        sections.push({ title: "Other", body: pre });
      }
    }

    for (let i = 0; i < matches.length; i++) {
      const start = matches[i].index;
      const headerEnd = content.indexOf("\n", start);
      const bodyStart = headerEnd !== -1 ? headerEnd + 1 : start;
      const bodyEnd =
        i + 1 < matches.length ? matches[i + 1].index : content.length;
      sections.push({
        title: matches[i].title,
        body: content.substring(bodyStart, bodyEnd).trim(),
      });
    }
  }

  // Parse items from each section
  for (const sec of sections) {
    const lowerTitle = sec.title.toLowerCase();

    if (lowerTitle.startsWith("feature")) {
      const items = parseSectionItems(sec.body, "feature");
      result.features.push(...items);
      result.minor.push(...items);
    } else if (lowerTitle.startsWith("improvement")) {
      const items = parseSectionItems(sec.body, "improvement");
      result.improvements.push(...items);
      result.patch.push(...items);
    } else if (lowerTitle.includes("fix") || lowerTitle.includes("bug")) {
      const items = parseSectionItems(sec.body, "fix");
      result.fixes.push(...items);
      result.patch.push(...items);
    } else if (lowerTitle.includes("doc") || lowerTitle.includes("help")) {
      const items = parseSectionItems(sec.body, "doc");
      result.docs.push(...items);
      result.other.push(...items);
    } else if (lowerTitle.includes("major")) {
      const items = parseSectionItems(sec.body, "feature");
      result.major.push(...items);
      result.features.push(...items);
    } else if (lowerTitle.includes("minor")) {
      const items = parseSectionItems(sec.body, "feature");
      result.minor.push(...items);
      result.features.push(...items);
    } else if (lowerTitle.includes("patch")) {
      const items = parseSectionItems(sec.body, "fix");
      result.patch.push(...items);
      result.fixes.push(...items);
    } else {
      const items = parseSectionItems(sec.body, "other");
      result.other.push(...items);
    }
  }

  return result;
}

/**
 * Helper to compare two semver version strings (a vs b).
 * Returns > 0 if a > b, < 0 if a < b, 0 if equal.
 */
export function compareSemver(a: string, b: string): number {
  const clean = (v: string) => v.replace(/^v/i, "").trim();
  const parse = (v: string) => {
    const parts = clean(v)
      .split(/[-+]/)[0]
      .split(".")
      .map((n) => parseInt(n, 10) || 0);
    while (parts.length < 3) parts.push(0);
    return parts;
  };

  const pa = parse(a);
  const pb = parse(b);

  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) {
      return pa[i] - pb[i];
    }
  }
  return clean(a).localeCompare(clean(b));
}

/**
 * Extracts and parses release highlights for Mundus desktop app.
 * If targetVersion is 'dev' or not found, it finds the latest version with release content.
 * If sinceVersion is provided, it aggregates highlights across the upgraded versions.
 */
export function parseAppReleaseHighlights(
  changelogMarkdown: string,
  targetVersion: string,
  sinceVersion?: string,
): AppReleaseHighlight[] {
  if (!changelogMarkdown) return [];

  const entries = parseChangelogVersions(changelogMarkdown);
  if (entries.length === 0) return [];

  const cleanVer = (v: string) => v.replace(/^v/i, "").trim();
  const targetClean = cleanVer(targetVersion);
  const sinceClean = sinceVersion ? cleanVer(sinceVersion) : null;

  // Find index of target entry
  let targetIndex = entries.findIndex(
    (e) => cleanVer(e.version) === targetClean,
  );

  // If sinceVersion is provided (post-upgrade modal flow)
  if (sinceClean && sinceClean !== targetClean && sinceClean !== "dev") {
    // If targetClean is not in changelog and not "dev", we don't have the target release notes
    if (targetIndex === -1) {
      return [];
    }

    // Collect all entries where entry.version > sinceClean and <= targetClean
    const upgradedEntries = entries.filter((e) => {
      const eVer = cleanVer(e.version);
      return (
        compareSemver(eVer, sinceClean) > 0 &&
        compareSemver(eVer, targetClean) <= 0
      );
    });

    if (upgradedEntries.length > 0) {
      return upgradedEntries.map((entry) =>
        parseReleaseSections(entry.version, entry.content),
      );
    }

    // If no entries are newer than sinceClean, the changelog does not yet contain
    // the targetVersion notes. Do NOT fall back to sinceClean or older entries.
    return [];
  }

  // Not an upgrade flow (e.g. opened manually from About view, or targetClean is dev)
  if (targetIndex === -1 || targetClean === "dev") {
    targetIndex = entries.findIndex((e) => e.content.trim().length > 0);
    if (targetIndex === -1) targetIndex = 0;
  }

  const selectedEntry = entries[targetIndex];
  const highlight = parseReleaseSections(
    selectedEntry.version,
    selectedEntry.content,
  );

  // If target entry has notes, return it
  if (hasHighlights(highlight)) {
    return [highlight];
  }

  // If target entry has no notes, check for fallback to closest previous release with notes
  if (targetIndex + 1 < entries.length) {
    for (let i = targetIndex + 1; i < entries.length; i++) {
      if (entries[i].content.trim().length > 0) {
        const fallback = parseReleaseSections(
          entries[i].version,
          entries[i].content,
        );
        if (hasHighlights(fallback)) {
          return [
            {
              ...fallback,
              version: `${highlight.version} (Notes from v${fallback.version})`,
            },
          ];
        }
      }
    }
  }

  return [highlight];
}

/**
 * Parses a raw changelog string from ESOUI and attempts to split it into discrete version entries
 * based on common formatting heuristics (e.g. [B]v1.2.3[/B], 1.2.3 - Date, 2021-07-24).
 *
 * If it cannot find any version headers, it returns a single entry with version "Full Changelog".
 * Supports inline descriptions/metadata on the same line as the version/date header.
 */
export function parseChangelogVersions(
  text: string,
  defaultVersion?: string,
): ChangelogEntry[] {
  if (!text) return [];

  const lines = text.split(/\r?\n/);
  const entries: ChangelogEntry[] = [];

  let currentVersion = "Overview";
  let currentHeader = "";
  let currentContent: string[] = [];

  const pushOrMergeEntry = (
    version: string,
    header: string,
    contentArray: string[],
  ) => {
    const contentStr = contentArray.join("\n").trim();

    // Ignore Overview if it contains only formatting characters (dashes, asterisks, equals, spaces)
    if (
      version === "Overview" &&
      contentStr.replace(/[-=_*\s]/g, "").length === 0
    ) {
      return;
    }

    if (contentStr.length > 0 || header !== "") {
      if (version !== "Overview" || contentStr.length > 0) {
        const existingEntry = entries.find((e) => e.version === version);
        if (existingEntry) {
          if (contentStr.length > 0) {
            existingEntry.content +=
              (existingEntry.content.length > 0 ? "\n\n" : "") + contentStr;
          }
        } else {
          entries.push({
            version: version,
            originalHeader: header,
            content: contentStr,
          });
        }
      }
    }
  };

  // Regex to match typical version strings with optional BBCode tags and optional following text
  // Matches: [B]v1.0.0[/B], 1.2.3 - Fixed bug, Version 2.0: Added feature, [b]2.0.0[/b], ## 2.0.0, v2
  // Capture group 1 is the actual version string/number, Capture group 2 is the optional description on the same line
  const versionRegex =
    /^(?:#+\s*)?[-–•*]?\s*(?:\[.*?\]\s*)*(?:[-–•*]\s*)?(?:(?:v(?:ersion)?|update|release|build|patch|revision)\s*|(?=\d+\.))(\d+(?:\.\d+)*(?:\s*[+&]\s*\d+(?:\.\d+)*)*(?:-[a-zA-Z0-9]+|[a-zA-Z0-9]+|(?:\s+|-)(?:alpha|beta|rc|preview|pre|b|a)\b\s*\d*)*)(?:[-–]+)?\s*(?:\s*\(\d+\))?(?:\s*\[\/.*?\])*\s*(?:(?:[-–:]\s*|\s+)(.*))?$/i;

  // Regex to match dates often used as version headers (e.g. 2021-07-24 - Fixed bug, ## 2021-07-24, 2026 07/03, 14 Oct 2026)
  const dateRegex =
    /^(?:#+\s*)?[-–•*]?\s*(?:\[.*?\]\s*)*(?:[-–•*]\s*)?(\d{4}[-/.\s]\d{1,2}[-/.\s]\d{1,2}|\d{1,2}[-/.\s]\d{1,2}[-/.\s]\d{4}|\d{1,2}(?:st|nd|rd|th)?[-/.\s]+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b[-/.\s,]*\d{4}|\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b[-/.\s,]*\d{1,2}(?:st|nd|rd|th)?[-/.\s,]*\d{4})[-–]?\s*(?:\s*\[\/.*?\])*\s*(?:(?:[-–:]\s*|\s+)(.*))?$/i;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimLine = line.trim();

    // Skip top-level package title headers like "# profiler" or "# mundus-profiler"
    if (i === 0 && /^#\s+[a-zA-Z0-9_-]+$/i.test(trimLine)) {
      continue;
    }

    if (trimLine.length > 0) {
      let match = trimLine.match(versionRegex);
      if (!match) {
        match = trimLine.match(dateRegex);
      }

      if (match) {
        // We found a new version header!
        pushOrMergeEntry(currentVersion, currentHeader, currentContent);

        currentVersion = match[1];
        currentHeader = trimLine;
        currentContent = [];

        // If there was extra description text on the same line, add it as the first line of content
        if (match[2] && match[2].trim()) {
          currentContent.push(match[2].trim());
        }
        continue;
      }
    }

    // Not a header, add to current content
    currentContent.push(line);
  }

  // Push the final entry
  pushOrMergeEntry(currentVersion, currentHeader, currentContent);

  // If we only found "Overview", it means the parser didn't identify any version headers.
  if (entries.length === 1 && entries[0].version === "Overview") {
    entries[0].version = defaultVersion || "Full Changelog";
  }

  return entries;
}
