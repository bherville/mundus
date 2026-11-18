const fs = require("fs");
const path = require("path");

const rootDir = path.resolve(__dirname, "..");
const desktopChangelogPath = path.join(rootDir, "apps/desktop/CHANGELOG.md");
const rootChangelogPath = path.join(rootDir, "CHANGELOG.md");

const packageChangelogs = [
  path.join(rootDir, "apps/desktop/CHANGELOG.md"),
  path.join(rootDir, "apps/desktop/frontend/CHANGELOG.md"),
  path.join(rootDir, "libs/core/CHANGELOG.md"),
  path.join(rootDir, "apps/cli/CHANGELOG.md"),
  path.join(rootDir, "tools/CHANGELOG.md"),
  path.join(rootDir, "CHANGELOG.md"),
];

// Semver comparator (descending)
function compareVersions(a, b) {
  const cleanA = a.replace(/^v/i, "").trim();
  const cleanB = b.replace(/^v/i, "").trim();

  const parse = (v) => {
    const parts = v
      .split(/[-+]/)[0]
      .split(".")
      .map((n) => parseInt(n, 10) || 0);
    while (parts.length < 3) parts.push(0);
    return parts;
  };

  const pa = parse(cleanA);
  const pb = parse(cleanB);

  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) {
      return pb[i] - pa[i];
    }
  }

  // Fallback to string comparison if numeric parts match (e.g. prereleases)
  return cleanB.localeCompare(cleanA);
}

// Section ordering priority
const SECTION_ORDER = [
  "Features",
  "Improvements",
  "Minor Changes",
  "Fixes",
  "Patch Changes",
  "Documentation & Help",
  "Major Changes",
];

function getSectionPriority(sectionName) {
  const idx = SECTION_ORDER.findIndex(
    (s) => s.toLowerCase() === sectionName.toLowerCase(),
  );
  return idx === -1 ? 99 : idx;
}

// Clean bullet point: remove raw commit hashes
function cleanBullet(bullet) {
  return bullet.replace(/^([-*]\s+)[a-f0-9]{7,8}:\s*/i, "$1");
}

// Normalize key for deduplication across packages
function normalizeDedupKey(bullet) {
  return cleanBullet(bullet)
    .replace(/^[-*]\s+/, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function extractBullets(text) {
  const lines = text.split("\n");
  const bullets = [];
  let current = null;

  for (const line of lines) {
    // Only unindented bullet points start a new top-level list item
    if (/^[-*]\s+/.test(line)) {
      if (current) bullets.push(current.trim());
      current = line.trim();
    } else if (current) {
      if (line.trim().length === 0) {
        current += "\n" + line;
      } else if (!/^[#]/.test(line)) {
        current += "\n" + line;
      } else {
        bullets.push(current.trim());
        current = null;
      }
    }
  }
  if (current) bullets.push(current.trim());
  return bullets;
}

function parseChangelogFile(filePath) {
  if (!fs.existsSync(filePath)) return {};

  const content = fs.readFileSync(filePath, "utf8");
  const versionRegex = /^## (\d+\.\d+\.\d+.*?)$/gm;
  const versions = [];
  let match;

  while ((match = versionRegex.exec(content)) !== null) {
    versions.push({ version: match[1].trim(), index: match.index });
  }

  const result = {};
  for (let i = 0; i < versions.length; i++) {
    const v = versions[i].version;
    const start = versions[i].index;
    const end =
      i + 1 < versions.length ? versions[i + 1].index : content.length;
    const block = content.slice(start, end);

    const lines = block.split("\n");
    const body = lines.slice(1).join("\n");

    const sectionRegex = /^### (.*?)$/gm;
    const sections = [];
    let sMatch;
    while ((sMatch = sectionRegex.exec(body)) !== null) {
      sections.push({
        title: sMatch[1].trim(),
        index: sMatch.index,
        headerEnd: sectionRegex.lastIndex,
      });
    }

    const secMap = {};
    if (sections.length === 0) {
      const bullets = extractBullets(body);
      if (bullets.length > 0) secMap["General"] = bullets;
    } else {
      for (let sIdx = 0; sIdx < sections.length; sIdx++) {
        const s = sections[sIdx];
        const sStart = s.headerEnd;
        const sEnd =
          sIdx + 1 < sections.length ? sections[sIdx + 1].index : body.length;
        const sContent = body.slice(sStart, sEnd);
        const bullets = extractBullets(sContent);
        if (bullets.length > 0) {
          if (!secMap[s.title]) secMap[s.title] = [];
          secMap[s.title].push(...bullets);
        }
      }
    }
    result[v] = secMap;
  }
  return result;
}

function aggregateChangelogs() {
  const allParsed = packageChangelogs
    .filter((f) => fs.existsSync(f))
    .map((f) => ({ file: f, data: parseChangelogFile(f) }));

  const allVersionsSet = new Set();
  allParsed.forEach(({ data }) => {
    Object.keys(data).forEach((v) => allVersionsSet.add(v));
  });

  const sortedVersions = Array.from(allVersionsSet).sort(compareVersions);
  const aggregatedByVersion = {};

  for (const v of sortedVersions) {
    const seenBulletKeys = new Set();
    const sectionMap = {};

    for (const { data } of allParsed) {
      const vData = data[v];
      if (!vData) continue;

      for (const rawSec of Object.keys(vData)) {
        let canonicalSec = rawSec.trim();
        if (canonicalSec.toLowerCase() === "bug fixes") {
          canonicalSec = "Fixes";
        }

        if (!sectionMap[canonicalSec]) {
          sectionMap[canonicalSec] = [];
        }

        for (const rawBullet of vData[rawSec]) {
          const cleaned = cleanBullet(rawBullet);
          const key = normalizeDedupKey(cleaned);
          if (!seenBulletKeys.has(key)) {
            seenBulletKeys.add(key);
            sectionMap[canonicalSec].push(cleaned);
          }
        }
      }
    }

    // Clean empty sections
    const nonEmptySections = {};
    for (const sec of Object.keys(sectionMap)) {
      if (sectionMap[sec].length > 0) {
        nonEmptySections[sec] = sectionMap[sec];
      }
    }

    aggregatedByVersion[v] = nonEmptySections;
  }

  return { sortedVersions, aggregatedByVersion };
}

function renderChangelog(
  sortedVersions,
  aggregatedByVersion,
  title = "# desktop-backend",
) {
  const parts = [title, ""];

  for (const v of sortedVersions) {
    parts.push(`## ${v}`);
    parts.push("");

    const sections = aggregatedByVersion[v] || {};
    const sortedSectionKeys = Object.keys(sections).sort((a, b) => {
      const prioA = getSectionPriority(a);
      const prioB = getSectionPriority(b);
      if (prioA !== prioB) return prioA - prioB;
      return a.localeCompare(b);
    });

    if (sortedSectionKeys.length === 0) {
      // Empty version line kept consistent with Changeset format
    } else {
      for (const sec of sortedSectionKeys) {
        parts.push(`### ${sec}`);
        parts.push("");
        parts.push(sections[sec].join("\n\n"));
        parts.push("");
      }
    }
  }

  return parts.join("\n").trim() + "\n";
}

function main() {
  const args = process.argv.slice(2);
  const isCheckMode = args.includes("--check");

  let targetVersion = null;
  const targetVerIdx = args.indexOf("--target-version");
  if (targetVerIdx !== -1 && args[targetVerIdx + 1]) {
    targetVersion = args[targetVerIdx + 1].replace(/^v/i, "").trim();
  }

  console.log("Aggregating changelogs across workspace packages...");
  const { sortedVersions, aggregatedByVersion } = aggregateChangelogs();

  // If a target version is requested (e.g. from build scripts) and pending changesets exist,
  // synthesize pending changesets into the target version notes if not already present.
  if (targetVersion && !aggregatedByVersion[targetVersion]) {
    const pendingChangesetsDir = path.join(rootDir, ".changeset");
    if (fs.existsSync(pendingChangesetsDir)) {
      const csFiles = fs
        .readdirSync(pendingChangesetsDir)
        .filter((f) => f.endsWith(".md") && f.toLowerCase() !== "readme.md");

      if (csFiles.length > 0) {
        const desktopPackages = new Set([
          "mundus",
          "desktop-frontend",
          "desktop-backend",
          "cli",
          "core",
          "tools",
          "esovendors",
        ]);
        const synthSections = {};
        let desktopCsCount = 0;
        for (const file of csFiles) {
          const content = fs.readFileSync(
            path.join(pendingChangesetsDir, file),
            "utf8",
          );
          const fmMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
          if (fmMatch) {
            const targets = fmMatch[1]
              .split(/\r?\n/)
              .map((line) => line.split(":")[0].trim().replace(/['"]/g, ""))
              .filter(Boolean);
            if (
              targets.length > 0 &&
              !targets.some((pkg) => desktopPackages.has(pkg))
            ) {
              continue;
            }
          }
          desktopCsCount++;
          // Strip YAML frontmatter
          const body = content.replace(/^---[\s\S]*?---\s*/, "").trim();
          if (!body) continue;

          const sectionRegex = /^### (.*?)$/gm;
          const matches = [];
          let m;
          while ((m = sectionRegex.exec(body)) !== null) {
            matches.push({
              title: m[1].trim(),
              index: m.index,
              headerEnd: sectionRegex.lastIndex,
            });
          }

          if (matches.length === 0) {
            const bullets = extractBullets(body);
            if (!synthSections["Features"]) synthSections["Features"] = [];
            synthSections["Features"].push(...bullets);
          } else {
            for (let i = 0; i < matches.length; i++) {
              const sec = matches[i];
              const start = sec.headerEnd;
              const end =
                i + 1 < matches.length ? matches[i + 1].index : body.length;
              const secContent = body.slice(start, end);
              const bullets = extractBullets(secContent);
              let canonical = sec.title;
              if (canonical.toLowerCase() === "bug fixes") canonical = "Fixes";
              if (!synthSections[canonical]) synthSections[canonical] = [];
              synthSections[canonical].push(...bullets);
            }
          }
        }

        if (Object.keys(synthSections).length > 0) {
          aggregatedByVersion[targetVersion] = synthSections;
          if (!sortedVersions.includes(targetVersion)) {
            sortedVersions.unshift(targetVersion);
            sortedVersions.sort(compareVersions);
          }
        }
      }
    }
  }

  const renderedDesktop = renderChangelog(
    sortedVersions,
    aggregatedByVersion,
    "# desktop-backend",
  );
  const renderedRoot = renderChangelog(
    sortedVersions,
    aggregatedByVersion,
    "# mundus",
  );

  let totalEntries = 0;
  for (const v of sortedVersions) {
    const sec = aggregatedByVersion[v];
    for (const k of Object.keys(sec)) {
      totalEntries += sec[k].length;
    }
  }

  if (isCheckMode) {
    const existingDesktop = fs.existsSync(desktopChangelogPath)
      ? fs.readFileSync(desktopChangelogPath, "utf8")
      : "";

    if (existingDesktop.trim() !== renderedDesktop.trim()) {
      console.error(
        "❌ Check failed: apps/desktop/CHANGELOG.md is out of sync with package changelogs.",
      );
      console.error('Run "pnpm sync:changelog" to regenerate.');
      process.exit(1);
    }

    console.log(
      `✓ Changelogs are synchronized (${sortedVersions.length} versions, ${totalEntries} release notes).`,
    );
    process.exit(0);
  }

  fs.writeFileSync(desktopChangelogPath, renderedDesktop);
  fs.writeFileSync(rootChangelogPath, renderedRoot);

  console.log(
    `✓ Successfully synchronized ${sortedVersions.length} versions (${totalEntries} release notes) into apps/desktop/CHANGELOG.md and root CHANGELOG.md`,
  );
}

if (require.main === module) {
  main();
}

module.exports = {
  aggregateChangelogs,
  renderChangelog,
  compareVersions,
  cleanBullet,
};
