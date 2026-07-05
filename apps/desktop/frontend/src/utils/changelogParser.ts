export interface ChangelogEntry {
  version: string;
  originalHeader: string;
  content: string;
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
