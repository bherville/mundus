/**
 * @type {import('semantic-release').GlobalConfig}
 */
module.exports = {
  branches: ['main'],
  plugins: [
    '@semantic-release/commit-analyzer',
    ['@semantic-release/release-notes-generator', {
      preset: 'conventionalcommits',
      presetConfig: {
        types: [
          { type: 'feat', section: 'Features' },
          { type: 'fix', section: 'Bug Fixes' },
          { type: 'perf', section: 'Performance Improvements' },
          { type: 'revert', section: 'Reverts' },
          { type: 'chore', scope: 'changeset', section: 'Changesets', hidden: false },
          { type: 'changeset', section: 'Changesets', hidden: false },
          { type: 'docs', hidden: true },
          { type: 'style', hidden: true },
          { type: 'refactor', hidden: true },
          { type: 'test', hidden: true },
          { type: 'build', hidden: true },
          { type: 'ci', hidden: true },
          { type: 'chore', hidden: true }
        ]
      }
    }],
    '@semantic-release/changelog',
    ['@semantic-release/npm', {
      npmPublish: false
    }],
    ['@semantic-release/exec', {
      prepareCmd: 'bash tools/build-linux.sh && bash tools/build-windows.sh'
    }],
    ['@semantic-release/git', {
      assets: [
        'CHANGELOG.md', 
        'package.json', 
        'pnpm-lock.yaml',
        'apps/desktop/wails.json',
        'apps/cli/versioninfo.json'
      ],
      message: 'chore(release): ${nextRelease.version} [skip ci]\n\n${nextRelease.notes}'
    }],
    './tools/semantic-release-b2-upload.js',
    ['@semantic-release/gitlab', {
      assets: [
        { path: 'apps/desktop/build/bin/mundus-linux-amd64', label: 'Linux (AMD64) - UI Binary', type: 'package' },
        { path: 'apps/desktop/build/bin/mundus-linux-amd64.sha256', label: 'Linux (AMD64) - UI Checksum', type: 'other' },
        { path: 'apps/desktop/build/bin/mundus-linux-amd64.deb', label: 'Linux (AMD64) - Debian Package', type: 'package' },
        { path: 'apps/desktop/build/bin/mundus-linux-amd64.deb.sha256', label: 'Linux (AMD64) - Debian Checksum', type: 'other' },
        { path: 'apps/desktop/build/bin/mundus-linux-amd64.rpm', label: 'Linux (AMD64) - RPM Package', type: 'package' },
        { path: 'apps/desktop/build/bin/mundus-linux-amd64.rpm.sha256', label: 'Linux (AMD64) - RPM Checksum', type: 'other' },
        { path: 'apps/desktop/build/bin/mundus-cli-linux-amd64', label: 'Linux (AMD64) - CLI Binary', type: 'package' },
        { path: 'apps/desktop/build/bin/mundus-cli-linux-amd64.sha256', label: 'Linux (AMD64) - CLI Checksum', type: 'other' },
        { path: 'apps/desktop/build/bin/mundus-windows-amd64.exe', label: 'Windows (AMD64) - UI Binary', type: 'package' },
        { path: 'apps/desktop/build/bin/mundus-windows-amd64.exe.sha256', label: 'Windows (AMD64) - UI Checksum', type: 'other' },
        { path: 'apps/desktop/build/bin/mundus-cli-windows-amd64.exe', label: 'Windows (AMD64) - CLI Binary', type: 'package' },
        { path: 'apps/desktop/build/bin/mundus-cli-windows-amd64.exe.sha256', label: 'Windows (AMD64) - CLI Checksum', type: 'other' },
        { path: 'apps/desktop/build/bin/MundusSetup.exe', label: 'Windows (AMD64) - Setup Installer', type: 'package' },
        { path: 'apps/desktop/build/bin/MundusSetup.exe.sha256', label: 'Windows (AMD64) - Setup Checksum', type: 'other' }
      ]
    }]
  ]
};
