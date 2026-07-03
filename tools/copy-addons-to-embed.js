const fs = require('fs');
const path = require('path');

const appsDir = path.join(__dirname, '../apps');
const embedDir = path.join(__dirname, '../libs/core/provider/mundus/embed_addons');

if (!fs.existsSync(appsDir)) {
  console.log('No apps directory found.');
  process.exit(0);
}

// Clean the embed directory
if (fs.existsSync(embedDir)) {
  fs.rmSync(embedDir, { recursive: true, force: true });
}
fs.mkdirSync(embedDir, { recursive: true });

const apps = fs.readdirSync(appsDir, { withFileTypes: true })
  .filter(dirent => dirent.isDirectory())
  .map(dirent => dirent.name);

let copiedAny = false;

for (const appName of apps) {
  const appDir = path.join(appsDir, appName);
  const pkgPath = path.join(appDir, 'package.json');
  
  if (!fs.existsSync(pkgPath)) continue;
  
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  if (!pkg.mundusAddon) continue;
  
  const targetDir = path.join(embedDir, appName);
  
  // Copy the entire addon directory
  fs.cpSync(appDir, targetDir, { recursive: true });
  
  // Delete workspace configuration files to avoid Nx workspace graph collisions
  for (const file of ['package.json', 'project.json', 'tsconfig.json']) {
    const targetFilePath = path.join(targetDir, file);
    if (fs.existsSync(targetFilePath)) {
      fs.rmSync(targetFilePath, { force: true });
    }
  }
  
  console.log(`Copied internal addon ${appName} to embed_addons/`);
  copiedAny = true;
}

if (!copiedAny) {
  console.log('No internal addons found to copy.');
}
