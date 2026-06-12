const { execSync } = require('child_process');
const pkg = require('../package.json');

// Create the tag
execSync('pnpm exec changeset tag', { stdio: 'inherit' });

// Push the tags
execSync('git push --tags', { stdio: 'inherit' });

// Output the JSON format expected by changesets/action
console.log(JSON.stringify([{ name: pkg.name, version: pkg.version }]));
