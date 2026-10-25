export interface ChangelogEntry {
  version: string;
  originalHeader: string;
  content: string;
}

export interface HighlightItem {
  commit?: string;
  title: string;
  details: string;
}

export interface AppReleaseHighlight {
  version: string;
  major: HighlightItem[];
  minor: HighlightItem[]; // Features
  patch: HighlightItem[]; // Improvements & Fixes
  other: HighlightItem[];
  rawContent: string;
}

/**
 * Checks whether an AppReleaseHighlight contains any parsed items.
 */
export function hasHighlights(highlight: AppReleaseHighlight): boolean {
  return (
    highlight.major.length > 0 ||
    highlight.minor.length > 0 ||
    highlight.patch.length > 0 ||
    highlight.other.length > 0
  );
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
    major: [],
    minor: [],
    patch: [],
    other: [],
    rawContent: content,
  };

  if (!content || !content.trim()) {
    return result;
  }

  // Split into sections by H3 headers (### Major Changes, ### Minor Changes, etc.)
  const sectionRegex = /^###\s+(.+)$/gm;
  const sections: { title: string; body: string }[] = [];
  let match: RegExpExecArray | null;
  let lastIndex = 0;
  let currentSectionTitle = "Other";

  const matches: { title: string; index: number }[] = [];
  while ((match = sectionRegex.exec(content)) !== null) {
    matches.push({ title: match[1].trim(), index: match.index });
  }

  if (matches.length === 0) {
    // No H3 sections, put everything in other or parse as list items directly
    sections.push({ title: "Other", body: content });
  } else {
    // If there is content before the first H3
    if (matches[0].index > 0) {
      const pre = content.substring(0, matches[0].index).trim();
      if (pre) {
        sections.push({ title: "Other", body: pre });
      }
    }

    for (let i = 0; i < matches.length; i++) {
      const start = matches[i].index;
      // skip past the header line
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
    const items = parseSectionItems(sec.body);
    const lowerTitle = sec.title.toLowerCase();

    if (lowerTitle.includes("major")) {
      result.major.push(...items);
    } else if (lowerTitle.includes("minor")) {
      result.minor.push(...items);
    } else if (lowerTitle.includes("patch")) {
      result.patch.push(...items);
    } else {
      result.other.push(...items);
    }
  }

  return result;
}

/**
 * Parses individual bullet items from a section body.
 */
function parseSectionItems(body: string): HighlightItem[] {
  if (!body) return [];

  const items: HighlightItem[] = [];
  const lines = body.split(/\r?\n/);

  let currentItem: HighlightItem | null = null;
  let detailLines: string[] = [];

  const commitItemRegex = /^[-*]\s+(?:([0-9a-f]{7,8}):\s*)?(.*)$/;

  for (const line of lines) {
    // Check if this line starts a top-level list item (not indented)
    const topLevelMatch = line.match(/^[-*]\s+(.*)$/);
    const isIndented = /^\s+[-*]/.test(line) || /^\s{2,}/.test(line);

    if (topLevelMatch && !isIndented) {
      if (currentItem) {
        currentItem.details = detailLines.join("\n").trim();
        items.push(currentItem);
        detailLines = [];
      }

      const match = line.match(commitItemRegex);
      const commit = match && match[1] ? match[1] : undefined;
      const title = match && match[2] ? match[2].trim() : topLevelMatch[1].trim();

      currentItem = {
        commit,
        title,
        details: "",
      };
    } else if (currentItem) {
      detailLines.push(line);
    }
  }

  if (currentItem) {
    currentItem.details = detailLines.join("\n").trim();
    items.push(currentItem);
  }

  return items;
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

  // If running in dev mode or version not found in changelog, default to the latest version entry with notes
  if (targetIndex === -1 || targetClean === "dev") {
    targetIndex = entries.findIndex((e) => e.content.trim().length > 0);
    if (targetIndex === -1) targetIndex = 0;
  }

  // Find since index if provided
  let sinceIndex = -1;
  if (sinceClean && sinceClean !== targetClean && sinceClean !== "dev") {
    sinceIndex = entries.findIndex((e) => cleanVer(e.version) === sinceClean);
  }

  // Determine which entries to include
  const selectedEntries: ChangelogEntry[] = [];
  if (sinceIndex !== -1 && sinceIndex > targetIndex) {
    // Include all releases between target and since (exclusive of since)
    for (let i = targetIndex; i < sinceIndex; i++) {
      selectedEntries.push(entries[i]);
    }
  } else {
    selectedEntries.push(entries[targetIndex]);
  }

  // Parse each selected entry
  const highlights: AppReleaseHighlight[] = [];
  for (const entry of selectedEntries) {
    const highlight = parseReleaseSections(entry.version, entry.content);
    highlights.push(highlight);
  }

  // If the target version has no notes, but older versions do, and only 1 was selected,
  // check if we can fall back to the closest previous release with notes so the user isn't shown an empty modal.
  if (
    highlights.length === 1 &&
    !hasHighlights(highlights[0]) &&
    targetIndex + 1 < entries.length
  ) {
    for (let i = targetIndex + 1; i < entries.length; i++) {
      if (entries[i].content.trim().length > 0) {
        const fallback = parseReleaseSections(
          entries[i].version,
          entries[i].content,
        );
        if (hasHighlights(fallback)) {
          // Keep the target version header so user sees their version, but include the latest notes
          highlights[0] = {
            ...fallback,
            version: `${highlights[0].version} (Notes from v${fallback.version})`,
          };
          break;
        }
      }
    }
  }

  return highlights;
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
        // Push the previous entry if it has content or was a real version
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
  // Rename it to defaultVersion or "Full Changelog" for better UX.
  if (entries.length === 1 && entries[0].version === "Overview") {
    entries[0].version = defaultVersion || "Full Changelog";
  }

  return entries;
}
