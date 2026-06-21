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
 */
export function parseChangelogVersions(text: string): ChangelogEntry[] {
  if (!text) return [];

  const lines = text.split(/\r?\n/);
  const entries: ChangelogEntry[] = [];
  
  let currentVersion = 'Overview';
  let currentHeader = '';
  let currentContent: string[] = [];
  
  // Regex to match typical version strings with optional BBCode tags
  // Matches: [B]v1.0.0[/B], 1.2.3, Version 2.0, [b]2.0.0[/b]
  // Capture group 1 is the actual version string/number
  const versionRegex = /^(?:\[.*?\]\s*)*(?:v|version\s+)?(\d+\.\d+(?:\.\d+)*[a-zA-Z0-9-]*)(?:\s*(?:-|–).*?)?(?:\[\/.*?\])*\s*$/i;
  
  // Regex to match dates often used as version headers (e.g. 2021-07-24)
  const dateRegex = /^(?:\[.*?\]\s*)*(\d{4}-\d{2}-\d{2})(?:\s*(?:-|–).*?)?(?:\[\/.*?\])*\s*$/i;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimLine = line.trim();
    
    // Only attempt to match if the line is relatively short (prevent matching middle of sentences)
    if (trimLine.length > 0 && trimLine.length < 100) {
      let match = trimLine.match(versionRegex);
      if (!match) {
        match = trimLine.match(dateRegex);
      }

      if (match) {
        // We found a new version header!
        // Push the previous entry if it has content or was a real version
        if (currentContent.length > 0 || currentHeader !== '') {
          // Ignore completely empty Overview
          if (currentVersion !== 'Overview' || currentContent.join('').trim().length > 0) {
            entries.push({
              version: currentVersion,
              originalHeader: currentHeader,
              content: currentContent.join('\n').trim()
            });
          }
        }
        
        currentVersion = match[1];
        currentHeader = trimLine;
        currentContent = [];
        continue;
      }
    }
    
    // Not a header, add to current content
    currentContent.push(line);
  }
  
  // Push the final entry
  if (currentContent.length > 0 || currentHeader !== '') {
    if (currentVersion !== 'Overview' || currentContent.join('').trim().length > 0) {
      entries.push({
        version: currentVersion,
        originalHeader: currentHeader,
        content: currentContent.join('\n').trim()
      });
    }
  }
  
  // If we only found "Overview", it means the parser didn't identify any version headers.
  // Rename it to "Full Changelog" for better UX.
  if (entries.length === 1 && entries[0].version === 'Overview') {
    entries[0].version = 'Full Changelog';
  }
  
  return entries;
}
