const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const appsDir = path.join(__dirname, '../apps');
if (!fs.existsSync(appsDir)) {
  console.log('No apps directory found.');
  process.exit(0);
}

const apps = fs.readdirSync(appsDir, { withFileTypes: true })
  .filter(dirent => dirent.isDirectory())
  .map(dirent => dirent.name);

let updatedAny = false;

for (const appName of apps) {
  const appDir = path.join(appsDir, appName);
  const pkgPath = path.join(appDir, 'package.json');
  
  if (!fs.existsSync(pkgPath)) continue;
  
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  if (!pkg.mundusAddon) continue;
  
  const version = pkg.version;
  if (!version) {
    console.warn(`Warning: Addon ${appName} is missing a version in package.json`);
    continue;
  }
  
  // Find manifest file (*.txt that starts with ## Title: or is named !Something.txt)
  const files = fs.readdirSync(appDir);
  const manifestFile = files.find(f => f.endsWith('.txt') && (f.startsWith('!') || f.toLowerCase() === `${appName.toLowerCase()}.txt` || f.toLowerCase() === `${appName.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()}.txt`));
  
  if (!manifestFile) {
    console.warn(`Warning: Could not find manifest .txt file for addon ${appName}`);
    continue;
  }
  
  const manifestPath = path.join(appDir, manifestFile);
  let manifest = fs.readFileSync(manifestPath, 'utf8');
  
  // Update version
  const newManifest = manifest.replace(/^## Version: .*$/m, `## Version: ${version}`);
  if (manifest !== newManifest) {
    fs.writeFileSync(manifestPath, newManifest, 'utf8');
    console.log(`Synced addon ${appName} manifest to version ${version}`);
    updatedAny = true;
  }
}

if (updatedAny) {
  console.log('Running go generate to update embedded addon files...');
  execSync('go generate ./...', {
    cwd: path.join(__dirname, '../libs/core/provider/mundus'),
    stdio: 'inherit'
  });
  console.log('Version sync complete.');
} else {
  console.log('No addon versions needed syncing.');
}
