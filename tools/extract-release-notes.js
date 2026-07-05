const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const version = process.env.FINAL_APP_VERSION;
if (!version) {
  console.error("FINAL_APP_VERSION is not set");
  process.exit(1);
}

const rootDir = process.cwd();

// ---------------------------------------------------------------------------
// Step 1: Determine which projects were affected in this release window.
// We compare HEAD against the previous release tag so that only packages
// with real file changes contribute changelog entries.
// ---------------------------------------------------------------------------

function getAffectedProjects() {
  try {
    // Find the tag immediately before the current HEAD (the previous release).
    const prevTag = execSync("git describe --tags --abbrev=0 HEAD^", {
      cwd: rootDir,
      stdio: ["pipe", "pipe", "pipe"],
    })
      .toString()
      .trim();

    console.log(`Detecting affected projects since ${prevTag}...`);

    const output = execSync(
      `pnpm exec nx show projects --affected --base=${prevTag} --head=HEAD`,
      { cwd: rootDir, stdio: ["pipe", "pipe", "pipe"] },
    )
      .toString()
      .trim();

    const projects = output
      .split("\n")
      .map((p) => p.trim())
      .filter(Boolean);

    console.log(`Affected projects: ${projects.join(", ")}`);
    return projects;
  } catch (e) {
    console.warn(
      `Could not determine affected projects (${e.message}). Falling back to all known package roots.`,
    );
    return null; // signals fallback
  }
}

// ---------------------------------------------------------------------------
// Step 2: Resolve affected project roots via `nx show project <name> --json`.
// Falls back to a static list of all package roots when nx is unavailable.
// ---------------------------------------------------------------------------

function getProjectRoot(projectName) {
  try {
    const json = execSync(`pnpm exec nx show project ${projectName} --json`, {
      cwd: rootDir,
      stdio: ["pipe", "pipe", "pipe"],
    }).toString();
    const data = JSON.parse(json);
    return data.root ? path.join(rootDir, data.root) : null;
  } catch {
    return null;
  }
}

function fallbackPackageRoots() {
  // Walk workspace looking for package.json files (excluding noise dirs).
  const excludedDirs = [
    "node_modules",
    ".git",
    ".nx",
    ".husky",
    "build",
    "dist",
    "embed_addons",
    ".vite",
    "wailsjs",
  ];
  const roots = [];

  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory() || excludedDirs.includes(entry.name)) continue;
      const sub = path.join(dir, entry.name);
      if (fs.existsSync(path.join(sub, "package.json"))) roots.push(sub);
      walk(sub);
    }
  }

  roots.push(rootDir); // root workspace package
  walk(rootDir);
  return [...new Set(roots)];
}

// ---------------------------------------------------------------------------
// Step 3: For each affected project root, find and parse its CHANGELOG.md.
// ---------------------------------------------------------------------------

function extractNotesFromChangelog(clPath, searchVersion) {
  const txt = fs.readFileSync(clPath, "utf8");
  const versionRegex = new RegExp(
    `## ${searchVersion.replace(/\./g, "\\.")}.*?\\n(.*?)(?=## \\d+\\.\\d+\\.\\d+|$)`,
    "s",
  );
  const match = txt.match(versionRegex);
  if (!match || !match[1].trim()) return null;
  return match[1].trim();
}

function parseNotesIntoSections(notes, groupedNotes) {
  const sectionRegex = /### (.*?)\n([\s\S]*?)(?=### |$)/g;
  let hasSections = false;
  let sectionMatch;

  while ((sectionMatch = sectionRegex.exec(notes)) !== null) {
    hasSections = true;
    const type = sectionMatch[1].trim();
    const content = sectionMatch[2].trim();

    if (!groupedNotes.has(type)) groupedNotes.set(type, new Set());

    const entries = content.split(/(?=^- )/m);
    for (const entry of entries) {
      if (entry.trim()) groupedNotes.get(type).add(entry.trim());
    }
  }

  if (!hasSections && notes) {
    if (!groupedNotes.has("General")) groupedNotes.set("General", new Set());
    const entries = notes.split(/(?=^- )/m);
    for (const entry of entries) {
      if (entry.trim()) groupedNotes.get("General").add(entry.trim());
    }
  }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

const affectedProjects = getAffectedProjects();

let projectRoots;
if (affectedProjects !== null) {
  projectRoots = affectedProjects
    .map((name) => getProjectRoot(name))
    .filter(Boolean);

  if (projectRoots.length === 0) {
    console.warn(
      "No affected project roots resolved. Falling back to all roots.",
    );
    projectRoots = fallbackPackageRoots();
  }
} else {
  projectRoots = fallbackPackageRoots();
}

// Exclude the embed_addons copy of addon CHANGELOGs — the source of truth is
// always the package under apps/. embed_addons is a generated artifact.
projectRoots = projectRoots.filter((r) => !r.includes("embed_addons"));

console.log(
  `Scanning CHANGELOGs in: ${projectRoots.map((r) => path.relative(rootDir, r)).join(", ")}`,
);

const groupedNotes = new Map();
let scannedCount = 0;

for (const root of projectRoots) {
  const clPath = path.join(root, "CHANGELOG.md");
  if (!fs.existsSync(clPath)) continue;

  // Use the package's own version (may differ from app version for independent
  // packages, though with the fixed group they should all be the same).
  let searchVersion = version;
  try {
    const pkgPath = path.join(root, "package.json");
    if (fs.existsSync(pkgPath)) {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
      if (pkg.version) searchVersion = pkg.version;
    }
  } catch {
    // ignore
  }

  const notes = extractNotesFromChangelog(clPath, searchVersion);
  if (!notes) continue;

  scannedCount++;
  parseNotesIntoSections(notes, groupedNotes);
}

// ---------------------------------------------------------------------------
// Step 4: Render and write notes.md
// ---------------------------------------------------------------------------

let finalNotesArray = [];
for (const [type, entriesSet] of groupedNotes.entries()) {
  if (entriesSet.size > 0) {
    finalNotesArray.push(
      `### ${type}\n\n${Array.from(entriesSet).join("\n\n")}`,
    );
  }
}

let finalNotes = finalNotesArray.join("\n\n");

if (!finalNotes) {
  finalNotes = `No detailed changelog available for version ${version}.`;
}

fs.writeFileSync("notes.md", finalNotes);
console.log(
  `Extracted and deduplicated release notes for v${version} from ${scannedCount} CHANGELOG(s) across ${projectRoots.length} affected project(s).`,
);
