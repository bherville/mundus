// @vitest-environment node
import { describe, it, expect } from "vitest";
import {
  parseChangelogVersions,
  parseReleaseSections,
  parseAppReleaseHighlights,
  hasHighlights,
} from "./changelogParser";

describe("changelogParser", () => {
  it("should handle empty or null input", () => {
    expect(parseChangelogVersions("")).toEqual([]);
    expect(parseChangelogVersions(null as any)).toEqual([]);
  });

  it("should fallback to Full Changelog if no headers found", () => {
    const text = "Just some text\nwith no versions\nanywhere.";
    const result = parseChangelogVersions(text);

    expect(result).toHaveLength(1);
    expect(result[0].version).toBe("Full Changelog");
    expect(result[0].content).toBe(text);
  });

  it("should parse simple version headers", () => {
    const text = `
v1.0.0
Initial release
v1.1.0
Added features
`;
    const result = parseChangelogVersions(text);

    expect(result).toHaveLength(2);
    expect(result[0].version).toBe("1.0.0");
    expect(result[0].content).toBe("Initial release");
    expect(result[1].version).toBe("1.1.0");
    expect(result[1].content).toBe("Added features");
  });

  it("should parse BBCode formatted headers", () => {
    const text = `
[B]v2.0.0[/B]
[LIST]
[*][NEW] Something
[/LIST]

[B]v1.13.6[/B]
[LIST]
[*][FIX] Something else
[/LIST]
`;
    const result = parseChangelogVersions(text);

    expect(result).toHaveLength(2);
    expect(result[0].version).toBe("2.0.0");
    expect(result[0].originalHeader).toBe("[B]v2.0.0[/B]");
    expect(result[0].content).toBe("[LIST]\n[*][NEW] Something\n[/LIST]");
    expect(result[1].version).toBe("1.13.6");
  });

  it("should handle prefix text as Overview", () => {
    const text = `
[b]Important[/b]
Update from 0.9 to 1.0!

0.9.6.3 - Baertram - 2026-01-14
-Updated version

0.9.6.2 - Baertram - 2025-08-03
-Updated versions
`;
    const result = parseChangelogVersions(text);

    expect(result).toHaveLength(3);
    expect(result[0].version).toBe("Overview");
    expect(result[0].content.includes("[b]Important[/b]")).toBe(true);

    expect(result[1].version).toBe("0.9.6.3");
    expect(result[1].originalHeader).toBe("0.9.6.3 - Baertram - 2026-01-14");
    expect(result[1].content).toBe("Baertram - 2026-01-14\n-Updated version");

    expect(result[2].version).toBe("0.9.6.2");
  });

  it("should parse date-only headers", () => {
    const text = `
[list]
  [*]2021-07-24
[/list]
Added zip stuff
`;
    const result = parseChangelogVersions(text);

    // In this weird case, the list item is a date, but [list] acts as the overview
    expect(result).toHaveLength(2);
    expect(result[0].version).toBe("Overview");
    expect(result[1].version).toBe("2021-07-24");
    expect(result[1].originalHeader).toBe("[*]2021-07-24");
    expect(result[1].content).toBe("[/list]\nAdded zip stuff");
  });

  it("should parse version headers with long inline descriptions on the same line", () => {
    const text = `
v1.3.0 - Fixed world boss detection in zones where bosses are not reported as the current subzone, Fixed Account Bound Settings so each character can choose account wide or character specific settings independently
- Some other minor fix
v1.2.9 - Added a new setting for Dragons and disabled announcements on cities / towns
`;
    const result = parseChangelogVersions(text);
    expect(result).toHaveLength(2);
    expect(result[0].version).toBe("1.3.0");
    expect(result[0].content).toBe(
      "Fixed world boss detection in zones where bosses are not reported as the current subzone, Fixed Account Bound Settings so each character can choose account wide or character specific settings independently\n- Some other minor fix",
    );
    expect(result[1].version).toBe("1.2.9");
    expect(result[1].content).toBe(
      "Added a new setting for Dragons and disabled announcements on cities / towns",
    );
  });

  it("should parse dash-prefixed version headers", () => {
    const text = `
-1.5.6 Added 2h scribing stun lol
- 1.5.5 Fixed leftover testing icons
-v1.5.4 Added fix
`;
    const result = parseChangelogVersions(text);
    expect(result).toHaveLength(3);
    expect(result[0].version).toBe("1.5.6");
    expect(result[0].content).toBe("Added 2h scribing stun lol");
    expect(result[1].version).toBe("1.5.5");
    expect(result[1].content).toBe("Fixed leftover testing icons");
    expect(result[2].version).toBe("1.5.4");
    expect(result[2].content).toBe("Added fix");
  });

  it("should parse dash-wrapped and compound version ranges", () => {
    const text = `
-5.0 + 6.0-  2023-07-17
Changed keys of texts to be unique!

-4.0-
-Updated APIversion
`;
    const result = parseChangelogVersions(text);
    expect(result).toHaveLength(2);
    expect(result[0].version).toBe("5.0 + 6.0");
    expect(result[0].content).toBe(
      "2023-07-17\nChanged keys of texts to be unique!",
    );
    expect(result[1].version).toBe("4.0");
    expect(result[1].content).toBe("-Updated APIversion");
  });

  it("should parse keyword-prefixed versions (UPDATE, Release)", () => {
    const text = `
UPDATE 1.1
Updated the API version to the summerset current API version.

Release 2.3
Some release note
`;
    const result = parseChangelogVersions(text);
    expect(result).toHaveLength(2);
    expect(result[0].version).toBe("1.1");
    expect(result[0].content).toBe(
      "Updated the API version to the summerset current API version.",
    );
    expect(result[1].version).toBe("2.3");
    expect(result[1].content).toBe("Some release note");
  });

  it("should parse parenthesized build numbers and color tags", () => {
    const text = `
[COLOR="DeepSkyBlue"]4.6.10 (150)[/COLOR]
[LIST]
[*] API bump.
[/LIST]
`;
    const result = parseChangelogVersions(text);
    expect(result).toHaveLength(1);
    expect(result[0].version).toBe("4.6.10");
  });

  it("should parse mundus-profiler changelog correctly", () => {
    const text = `mundus-profiler
0.1.0
Minor Changes
16a7f49: ### Minor Changes

Added an in-game UI to the !MundusProfiler addon to view addon load times without needing to exit the game.
Can be opened using /mundus, /profiler, or /mp chat commands.
Displays a clean table of all loaded addons with their load times.
Sortable by name or load time.
Filterable by addon name using a search box.
Includes visual horizontal bar charts for load times.
Added a "Reload UI" button for quick testing.
Added optional LibAddonMenu-2.0 integration for a settings toggle.
0.0.1
Patch Changes
Initial tracking via changesets.`;

    const result = parseChangelogVersions(text);
    expect(result).toHaveLength(3);
    expect(result[0].version).toBe("Overview");
    expect(result[1].version).toBe("0.1.0");
    expect(result[1].content).toContain("Minor Changes");
    expect(result[2].version).toBe("0.0.1");
    expect(result[2].content).toContain("Initial tracking");
  });

  it("should parse markdown changelog correctly", () => {
    const text = `# mundus-profiler

## 0.1.0

### Minor Changes

- 16a7f49: ### Minor Changes

  - Added an in-game UI to the \`!MundusProfiler\` addon to view addon load times without needing to exit the game.
    - Can be opened using \`/mundus\`, \`/profiler\`, or \`/mp\` chat commands.
    - Displays a clean table of all loaded addons with their load times.
    - Sortable by name or load time.
    - Filterable by addon name using a search box.
    - Includes visual horizontal bar charts for load times.
    - Added a "Reload UI" button for quick testing.
    - Added optional \`LibAddonMenu-2.0\` integration for a settings toggle.

## 0.0.1

### Patch Changes

- Initial tracking via changesets.`;

    const result = parseChangelogVersions(text);
    // Since # mundus-profiler at the start is skipped, we expect 2 entries (no Overview entry)
    expect(result).toHaveLength(2);
    expect(result[0].version).toBe("0.1.0");
    expect(result[0].content).toContain("### Minor Changes");
    expect(result[1].version).toBe("0.0.1");
    expect(result[1].content).toContain("### Patch Changes");
  });

  it("should parse YYYY MM/DD date headers (e.g. LarvalTear / info4485)", () => {
    const text = `
2026 07/03
  - Fixed a potential error when restoring a different Crafted Skill.

2026 06/29
  - Passive Skills can now be saved.
`;
    const result = parseChangelogVersions(text);
    expect(result).toHaveLength(2);
    expect(result[0].version).toBe("2026 07/03");
    expect(result[0].content).toBe(
      "- Fixed a potential error when restoring a different Crafted Skill.",
    );
    expect(result[1].version).toBe("2026 06/29");
    expect(result[1].content).toBe("- Passive Skills can now be saved.");
  });

  it("should parse various date format separators and layouts", () => {
    const text = `
2026/07/03
Slash separator
2026.07.03
Dot separator
03/07/2026
DD/MM/YYYY format
03-07-2026
DD-MM-YYYY format
2026-7-3
Single digit parts
`;
    const result = parseChangelogVersions(text);
    expect(result).toHaveLength(5);
    expect(result[0].version).toBe("2026/07/03");
    expect(result[1].version).toBe("2026.07.03");
    expect(result[2].version).toBe("03/07/2026");
    expect(result[3].version).toBe("03-07-2026");
    expect(result[4].version).toBe("2026-7-3");
  });

  it("should parse whole number versions with prefixes and new keywords", () => {
    const text = `
v2
Major update
Update 4
Another update
Build 12
Build version
Patch 3
Patch info
Revision 1
First revision
`;
    const result = parseChangelogVersions(text);
    expect(result).toHaveLength(5);
    expect(result[0].version).toBe("2");
    expect(result[0].content).toBe("Major update");
    expect(result[1].version).toBe("4");
    expect(result[1].content).toBe("Another update");
    expect(result[2].version).toBe("12");
    expect(result[3].version).toBe("3");
    expect(result[4].version).toBe("1");
  });

  it("should parse versions with complex unhyphenated suffixes", () => {
    const text = `
v1.0.0 Alpha 2
First test version
v1.0.0 RC 1
Release candidate
`;
    const result = parseChangelogVersions(text);
    expect(result).toHaveLength(2);
    expect(result[0].version).toBe("1.0.0 Alpha 2");
    expect(result[1].version).toBe("1.0.0 RC 1");
  });

  it("should parse named English month dates", () => {
    const text = `
14 Oct 2026
Autumn update
October 14, 2026
Late autumn update
Oct 14th 2026
Another test
`;
    const result = parseChangelogVersions(text);
    expect(result).toHaveLength(3);
    expect(result[0].version).toBe("14 Oct 2026");
    expect(result[1].version).toBe("October 14, 2026");
    expect(result[2].version).toBe("Oct 14th 2026");
  });

  it("should ignore standard numbered list items as version headers", () => {
    const text = `
v1.0.0
1. This is a list item
2. This is another list item
`;
    const result = parseChangelogVersions(text);
    expect(result).toHaveLength(1);
    expect(result[0].version).toBe("1.0.0");
    expect(result[0].content).toBe(
      "1. This is a list item\n2. This is another list item",
    );
  });

  it("should fallback to defaultVersion if no headers found", () => {
    const text = `### Patch Changes
- Some change without headers`;
    const result = parseChangelogVersions(text, "0.30.4");
    expect(result).toHaveLength(1);
    expect(result[0].version).toBe("0.30.4");
    expect(result[0].content).toBe(text);
  });

  describe("parseReleaseSections & parseAppReleaseHighlights", () => {
    const sampleChangelog = `# desktop-backend

## 0.39.2

## 0.39.1

### Patch Changes

- b5aaa8c: fix(share): support browser normalized URIs
  - Details line 1
  - Details line 2

## 0.39.0

### Minor Changes

- e2112d5: feat(share): integrate URL shortener service (#62)
  - Added shortener endpoint

### Patch Changes

- 1234567: fix(sync): fixed sync issue

## 0.38.0

### Minor Changes

- 7654321: feat(ui): added new UI features
`;

    it("should parse release sections into major, minor, patch categories", () => {
      const parsed = parseReleaseSections(
        "0.39.0",
        `### Minor Changes\n\n- e2112d5: feat(share): integrate URL shortener service (#62)\n  - Added shortener endpoint\n\n### Patch Changes\n\n- 1234567: fix(sync): fixed sync issue`,
      );

      expect(parsed.version).toBe("0.39.0");
      expect(parsed.minor).toHaveLength(1);
      expect(parsed.minor[0].commit).toBe("e2112d5");
      expect(parsed.minor[0].title).toBe(
        "feat(share): integrate URL shortener service (#62)",
      );
      expect(parsed.minor[0].details).toBe("- Added shortener endpoint");

      expect(parsed.patch).toHaveLength(1);
      expect(parsed.patch[0].commit).toBe("1234567");
      expect(parsed.patch[0].title).toBe("fix(sync): fixed sync issue");

      expect(hasHighlights(parsed)).toBe(true);
    });

    it("should extract highlights for target version with fallback when empty", () => {
      // 0.39.2 has no notes, so it should fall back to 0.39.1 notes
      const highlights = parseAppReleaseHighlights(sampleChangelog, "0.39.2");
      expect(highlights).toHaveLength(1);
      expect(highlights[0].version).toContain("0.39.2");
      expect(highlights[0].patch).toHaveLength(1);
      expect(highlights[0].patch[0].commit).toBe("b5aaa8c");
    });

    it("should aggregate multiple versions when user jumped multiple releases", () => {
      // User updated from 0.38.0 to 0.39.1
      const highlights = parseAppReleaseHighlights(
        sampleChangelog,
        "0.39.1",
        "0.38.0",
      );
      expect(highlights).toHaveLength(2); // 0.39.1 and 0.39.0
      expect(highlights[0].version).toBe("0.39.1");
      expect(highlights[1].version).toBe("0.39.0");
    });

    it("should handle dev version gracefully", () => {
      const highlights = parseAppReleaseHighlights(sampleChangelog, "dev");
      expect(highlights.length).toBeGreaterThanOrEqual(1);
      expect(hasHighlights(highlights[0])).toBe(true);
    });

    it("should parse semantic categories: features, improvements, fixes, docs", () => {
      const markdown = `
### Features
- **Social Sharing**: Share addon profiles with friends. [Help: social-sharing#overview]

### Improvements
- **Addon Search**: Instant results with fuzzy search filtering.

### Fixes
- **Backup Restoration**: Resolved character encoding error in saved settings.

### Documentation & Help
- **CLI Reference**: Updated guide for new sharing commands. [Help: cli-reference]
`;
      const parsed = parseReleaseSections("0.54.0", markdown);

      expect(parsed.features).toHaveLength(1);
      expect(parsed.features[0].title).toBe("Social Sharing");
      expect(parsed.features[0].details).toBe(
        "Share addon profiles with friends.",
      );
      expect(parsed.features[0].helpTopicId).toBe("social-sharing#overview");
      expect(parsed.features[0].badge).toBe("feature");

      expect(parsed.improvements).toHaveLength(1);
      expect(parsed.improvements[0].title).toBe("Addon Search");
      expect(parsed.improvements[0].details).toBe(
        "Instant results with fuzzy search filtering.",
      );
      expect(parsed.improvements[0].badge).toBe("improvement");

      expect(parsed.fixes).toHaveLength(1);
      expect(parsed.fixes[0].title).toBe("Backup Restoration");
      expect(parsed.fixes[0].details).toBe(
        "Resolved character encoding error in saved settings.",
      );
      expect(parsed.fixes[0].badge).toBe("fix");

      expect(parsed.docs).toHaveLength(1);
      expect(parsed.docs[0].title).toBe("CLI Reference");
      expect(parsed.docs[0].helpTopicId).toBe("cli-reference");
      expect(parsed.docs[0].badge).toBe("doc");
    });

    it("should never return older/sinceVersion notes when targetVersion is not yet in changelog", () => {
      // User upgraded from 0.39.0 to 0.40.0, but 0.40.0 is not in sampleChangelog
      const highlights = parseAppReleaseHighlights(
        sampleChangelog,
        "0.40.0",
        "0.39.0",
      );
      // It should NOT return 0.39.0 or older versions!
      expect(highlights).toHaveLength(0);
    });

    it("should only return releases strictly newer than sinceVersion in an upgrade flow", () => {
      // User upgraded from 0.38.0 to 0.39.0
      const highlights = parseAppReleaseHighlights(
        sampleChangelog,
        "0.39.0",
        "0.38.0",
      );
      expect(highlights).toHaveLength(1);
      expect(highlights[0].version).toBe("0.39.0");
      expect(highlights.some((h) => h.version === "0.38.0")).toBe(false);
    });

    it("should preserve details across multiple Title: Description items in the same section", () => {
      const markdown = `
### Features
- **First Feature**: Supports \`mundus-cli sync now\` for instant cloud sync.
- **Second Feature**: Adds \`--destinations\` flag to \`mundus-cli backup create\`.
- **Third Feature**: Final item details preserved.
`;
      const parsed = parseReleaseSections("0.76.0", markdown);

      expect(parsed.features).toHaveLength(3);
      expect(parsed.features[0].title).toBe("First Feature");
      expect(parsed.features[0].details).toBe(
        "Supports `mundus-cli sync now` for instant cloud sync.",
      );
      expect(parsed.features[1].title).toBe("Second Feature");
      expect(parsed.features[1].details).toBe(
        "Adds `--destinations` flag to `mundus-cli backup create`.",
      );
      expect(parsed.features[2].title).toBe("Third Feature");
      expect(parsed.features[2].details).toBe("Final item details preserved.");
    });

    it("should keep '- ' lines inside fenced code blocks within the same item details", () => {
      const markdown = `
### Improvements
- **CLI Examples**: Run the following commands:
  \`\`\`bash
  mundus-cli backup create \\
  - --local-only
  \`\`\`
- **Next Improvement**: Separate item after code fence.
`;
      const parsed = parseReleaseSections("0.76.0", markdown);

      expect(parsed.improvements).toHaveLength(2);
      expect(parsed.improvements[0].title).toBe("CLI Examples");
      expect(parsed.improvements[0].details).toContain("- --local-only");
      expect(parsed.improvements[1].title).toBe("Next Improvement");
      expect(parsed.improvements[1].details).toBe(
        "Separate item after code fence.",
      );
    });
  });
});
