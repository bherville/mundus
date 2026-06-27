const fs = require('fs');
const path = require('path');

const version = process.env.FINAL_APP_VERSION;
if (!version) {
  console.error('FINAL_APP_VERSION is not set');
  process.exit(1);
}

const rootDir = process.cwd();
const excludedDirs = ['node_modules', '.git', '.nx', '.husky', 'build', 'dist'];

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
let combinedNotes = [];

// Match the specific version header and everything until the next version header or EOF
const versionRegex = new RegExp(`## ${version.replace(/\./g, '\\.')}.*?\\n(.*?)(?=## \\d+\\.\\d+\\.\\d+|$)`, 's');

for (const cl of changelogs) {
  const txt = fs.readFileSync(cl, 'utf8');
  const match = txt.match(versionRegex);
  
  if (match && match[1].trim()) {
    const notes = match[1].trim();
    if (notes) {
      // Try to get package name from the first H1 header in the changelog
      const pkgNameMatch = txt.match(/^# (.*?)\n/);
      const pkgName = pkgNameMatch ? pkgNameMatch[1].trim() : path.relative(rootDir, path.dirname(cl)) || 'mundus';
      
      combinedNotes.push(`### ${pkgName}\n\n${notes}`);
    }
  }
}

let finalNotes = combinedNotes.join('\n\n');

// Fallback if no changes were found
if (!finalNotes) {
  finalNotes = `No detailed changelog available for version ${version}.`;
}

fs.writeFileSync('notes.md', finalNotes);
console.log(`Extracted release notes for version ${version} from ${changelogs.length} files.`);
