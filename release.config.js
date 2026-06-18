/**
 * @type {import('semantic-release').GlobalConfig}
 */
module.exports = {
  branches: ['main'],
  plugins: [
    '@semantic-release/commit-analyzer',
    '@semantic-release/release-notes-generator',
    '@semantic-release/changelog',
    ['@semantic-release/npm', {
      npmPublish: false
    }],
    ['@semantic-release/exec', {
      prepareCmd: 'bash tools/build-linux.sh && bash tools/build-windows.sh'
    }],
    ['@semantic-release/git', {
      assets: ['CHANGELOG.md', 'package.json', 'pnpm-lock.yaml'],
      message: 'chore(release): ${nextRelease.version} [skip ci]\n\n${nextRelease.notes}'
    }],
    ['@semantic-release/gitlab', {
      assets: [
        { path: 'apps/desktop/build/bin/mundus-linux-amd64', label: 'Linux (AMD64) - UI Binary', type: 'package' },
        { path: 'apps/desktop/build/bin/mundus-linux-amd64.sha256', label: 'Linux (AMD64) - UI Checksum', type: 'package' },
        { path: 'apps/desktop/build/bin/mundus-cli-linux-amd64', label: 'Linux (AMD64) - CLI Binary', type: 'package' },
        { path: 'apps/desktop/build/bin/mundus-cli-linux-amd64.sha256', label: 'Linux (AMD64) - CLI Checksum', type: 'package' },
        { path: 'apps/desktop/build/bin/mundus-windows-amd64.exe', label: 'Windows (AMD64) - UI Binary', type: 'package' },
        { path: 'apps/desktop/build/bin/mundus-windows-amd64.exe.sha256', label: 'Windows (AMD64) - UI Checksum', type: 'package' },
        { path: 'apps/desktop/build/bin/mundus-cli-windows-amd64.exe', label: 'Windows (AMD64) - CLI Binary', type: 'package' },
        { path: 'apps/desktop/build/bin/mundus-cli-windows-amd64.exe.sha256', label: 'Windows (AMD64) - CLI Checksum', type: 'package' }
      ]
    }]
  ]
};
