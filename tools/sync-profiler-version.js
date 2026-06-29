const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const pkgPath = path.join(__dirname, '../apps/mundus-profiler/package.json');
const manifestPath = path.join(__dirname, '../apps/mundus-profiler/!MundusProfiler.txt');

if (!fs.existsSync(pkgPath)) {
  console.error(`Error: package.json not found at ${pkgPath}`);
  process.exit(1);
}

if (!fs.existsSync(manifestPath)) {
  console.error(`Error: manifest not found at ${manifestPath}`);
  process.exit(1);
}

const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const version = pkg.version;

if (!version) {
  console.error('Error: Version not found in apps/mundus-profiler/package.json');
  process.exit(1);
}

console.log(`Syncing Mundus Profiler version ${version} to manifest...`);

let manifest = fs.readFileSync(manifestPath, 'utf8');
manifest = manifest.replace(/^## Version: .*$/m, `## Version: ${version}`);
fs.writeFileSync(manifestPath, manifest, 'utf8');

console.log('Running go generate to update embedded profiler files...');
execSync('go generate', {
  cwd: path.join(__dirname, '../libs/core/provider/mundus'),
  stdio: 'inherit'
});

console.log('Version sync complete.');
