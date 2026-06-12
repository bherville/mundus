const { execSync } = require('child_process');
const fs = require('fs');

try {
  // Check if we are pushing anything that differs from origin/main
  // In a real pre-push hook, we could read from stdin, but comparing to origin/main is common.
  const remoteBranch = 'origin/main';
  
  // See if origin/main exists, otherwise we are pushing for the first time
  try {
    execSync(`git rev-parse --verify ${remoteBranch}`, { stdio: 'ignore' });
  } catch (e) {
    console.log('No origin/main found, skipping changeset check.');
    process.exit(0);
  }

  const diffFiles = execSync(`git diff --name-only ${remoteBranch}...HEAD`).toString().trim().split('\n');
  
  // Filter for actual source changes that would require a bump
  const requiresChangeset = diffFiles.some(file => file.startsWith('apps/') || file === 'package.json');
  
  if (requiresChangeset) {
    const hasChangeset = diffFiles.some(file => file.startsWith('.changeset/') && file.endsWith('.md') && !file.endsWith('README.md'));
    
    if (!hasChangeset) {
      console.error('\n======================================================');
      console.error('❌ ERROR: Changeset missing!');
      console.error('You have modified source files but did not provide a changeset.');
      console.error('Please run `pnpm exec changeset` to create one before pushing.');
      console.error('======================================================\n');
      process.exit(1);
    }
  }
  
  console.log('✅ Changeset check passed.');
} catch (err) {
  console.error('Error during changeset check:', err.message);
  process.exit(1);
}
