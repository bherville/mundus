const fs = require('fs');
const path = require('path');

const version = process.env.FINAL_APP_VERSION;
if (!version) {
  console.error('FINAL_APP_VERSION is not set');
  process.exit(1);
}

const rootDir = process.cwd();
const excludedDirs = ['node_modules', '.git', '.nx', '.husky', 'build', 'dist', 'embed_addons'];

function findChangelogs(dir, fileList = []) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    if (excludedDirs.includes(file)) continue;
    const filePath = path.join(dir, file);
    if (fs.statSync(filePath).isDirectory()) {
      findChangelogs(filePath, fileList);
    } else if (file === 'CHANGELOG.md') {
      fileList.push(filePath);
    }
  }
  return fileList;
}

const changelogs = findChangelogs(rootDir);
const groupedNotes = new Map();

for (const cl of changelogs) {
  const dir = path.dirname(cl);
  let searchVersion = version;

  try {
    const pkgPath = path.join(dir, 'package.json');
    if (fs.existsSync(pkgPath)) {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      if (pkg.version) {
        searchVersion = pkg.version;
      }
    }
  } catch (e) {
    // ignore
  }

  const versionRegex = new RegExp(`## ${searchVersion.replace(/\./g, '\\.')}.*?\\n(.*?)(?=## \\d+\\.\\d+\\.\\d+|$)`, 's');
  
  const txt = fs.readFileSync(cl, 'utf8');
  const match = txt.match(versionRegex);
  
  if (match && match[1].trim()) {
    const notes = match[1].trim();
    
    // Parse sections
    const sectionRegex = /### (.*?)\n([\s\S]*?)(?=### |$)/g;
    let hasSections = false;
    let sectionMatch;
    
    while ((sectionMatch = sectionRegex.exec(notes)) !== null) {
      hasSections = true;
      const type = sectionMatch[1].trim();
      const content = sectionMatch[2].trim();
      
      if (!groupedNotes.has(type)) {
        groupedNotes.set(type, new Set());
      }
      
      const entries = content.split(/(?=^- )/m);
      for (const entry of entries) {
        if (entry.trim()) {
          groupedNotes.get(type).add(entry.trim());
        }
      }
    }
    
    // Fallback if there are no sections
    if (!hasSections && notes) {
      if (!groupedNotes.has('General')) {
        groupedNotes.set('General', new Set());
      }
      const entries = notes.split(/(?=^- )/m);
      for (const entry of entries) {
        if (entry.trim()) {
          groupedNotes.get('General').add(entry.trim());
        }
      }
    }
  }
}

let finalNotesArray = [];
for (const [type, entriesSet] of groupedNotes.entries()) {
  if (entriesSet.size > 0) {
    finalNotesArray.push(`### ${type}\n\n${Array.from(entriesSet).join('\n\n')}`);
  }
}

let finalNotes = finalNotesArray.join('\n\n');

// Fallback if no changes were found
if (!finalNotes) {
  finalNotes = `No detailed changelog available for version ${version}.`;
}

fs.writeFileSync('notes.md', finalNotes);
console.log(`Extracted and deduplicated release notes for version ${version} from ${changelogs.length} files.`);
