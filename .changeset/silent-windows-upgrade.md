---
"desktop-backend": patch
"tools": patch
---

Eliminated visible console window popups during the Windows automatic update and NSIS installer setup process while preserving required application shutdown behavior:
- Updated the NSIS installer script (`tools/installer/mundus.nsi`) to use the `nsExec::Exec` plugin instead of `ExecWait` when running `taskkill` to terminate running instances of `mundus.exe` and `mundus-cli.exe`. This ensures existing application processes are closed silently without popping up a visible DOS/command prompt window prior to overwriting or removing files during installation, upgrade, or uninstallation.
- Added silent pre-termination of `mundus.exe` and `mundus-cli.exe` to `.onInit` and `un.onInit` installer/uninstaller initialization hooks so processes are cleanly stopped before previous installations are removed or files are replaced.
- Updated `apps/desktop/updater.go` on Windows to set `CREATE_NO_WINDOW` (`SysProcAttr.HideWindow = true`) when spawning `cmd.exe /c start` to launch `MundusSetup.exe`. This prevents `cmd.exe` from flashing a command prompt window while still ensuring `ShellExecute` correctly triggers the UAC elevation prompt for `MundusSetup.exe`.
