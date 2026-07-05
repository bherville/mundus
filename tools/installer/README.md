# Mundus Installer

This directory contains the NSIS script and assets required to build the `MundusSetup.exe` Windows installer.

## Building Locally

The installer compiles natively on both Windows and Linux using `makensis`.

### Prerequisites

- **Linux:** `sudo apt-get install nsis`
- **Windows:** Download and install NSIS from [SourceForge](https://nsis.sourceforge.io/).

### Compilation

Before compiling, ensure the Windows binaries are built using:

```bash
pnpm nx run desktop:build -c windows-amd64
pnpm nx run cli:build -c windows-amd64
```

Then run `makensis` from this directory:

```bash
makensis mundus.nsi
```

This will output `MundusSetup.exe` in the `tools/installer` directory.

## Continuous Integration (CI)

In our GitLab CI pipeline, `makensis` is executed within `tools/build-windows.sh` when `semantic-release` triggers a release.
The generated `MundusSetup.exe` is uploaded directly to GitLab as a release asset alongside the standalone binaries.
