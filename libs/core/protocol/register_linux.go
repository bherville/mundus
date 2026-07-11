//go:build linux

package protocol

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
)

func registerPlatform(exePath string) error {
	homeDir, err := os.UserHomeDir()
	if err != nil {
		return err
	}

	desktopDir := filepath.Join(homeDir, ".local", "share", "applications")
	if err := os.MkdirAll(desktopDir, 0755); err != nil {
		return err
	}

	desktopPath := filepath.Join(desktopDir, "mundus.desktop")

	content := fmt.Sprintf(`[Desktop Entry]
Name=Mundus
Comment=Mundus Addon Manager
Exec="%s" %%u
Icon=mundus
Terminal=false
Type=Application
Categories=Utility;
MimeType=x-scheme-handler/%s;
`, exePath, Scheme)

	if err := os.WriteFile(desktopPath, []byte(content), 0644); err != nil {
		return err
	}

	if xdgMimePath, err := exec.LookPath("xdg-mime"); err == nil {
		_ = exec.Command(xdgMimePath, "default", "mundus.desktop", fmt.Sprintf("x-scheme-handler/%s", Scheme)).Run()
	}

	for _, confDir := range []string{filepath.Join(homeDir, ".config"), filepath.Join(homeDir, ".local", "share", "applications")} {
		mimeFile := filepath.Join(confDir, "mimeapps.list")
		_ = updateMimeappsList(mimeFile, fmt.Sprintf("x-scheme-handler/%s", Scheme), "mundus.desktop")
	}

	return nil
}

func unregisterPlatform() error {
	homeDir, err := os.UserHomeDir()
	if err != nil {
		return err
	}

	desktopPath := filepath.Join(homeDir, ".local", "share", "applications", "mundus.desktop")
	_ = os.Remove(desktopPath)

	for _, confDir := range []string{filepath.Join(homeDir, ".config"), filepath.Join(homeDir, ".local", "share", "applications")} {
		mimeFile := filepath.Join(confDir, "mimeapps.list")
		_ = removeMimeappsList(mimeFile, fmt.Sprintf("x-scheme-handler/%s", Scheme))
	}

	return nil
}

func updateMimeappsList(path, scheme, desktopFile string) error {
	content, err := os.ReadFile(path)
	if err != nil {
		if os.IsNotExist(err) {
			newContent := fmt.Sprintf("[Default Applications]\n%s=%s\n", scheme, desktopFile)
			return os.WriteFile(path, []byte(newContent), 0644)
		}
		return err
	}

	lines := strings.Split(string(content), "\n")
	defaultAppsIndex := -1
	schemeExists := false
	schemeLine := fmt.Sprintf("%s=%s", scheme, desktopFile)

	for i, line := range lines {
		trimmed := strings.TrimSpace(line)
		if trimmed == "[Default Applications]" {
			defaultAppsIndex = i
		}
		if strings.HasPrefix(trimmed, scheme+"=") {
			lines[i] = schemeLine
			schemeExists = true
			break
		}
	}

	if !schemeExists {
		if defaultAppsIndex != -1 {
			lines = append(lines[:defaultAppsIndex+1], append([]string{schemeLine}, lines[defaultAppsIndex+1:]...)...)
		} else {
			lines = append(lines, "[Default Applications]", schemeLine)
		}
	}

	return os.WriteFile(path, []byte(strings.Join(lines, "\n")), 0644)
}

func removeMimeappsList(path, scheme string) error {
	content, err := os.ReadFile(path)
	if err != nil {
		return nil
	}

	lines := strings.Split(string(content), "\n")
	modified := false
	var newLines []string

	for _, line := range lines {
		trimmed := strings.TrimSpace(line)
		if strings.HasPrefix(trimmed, scheme+"=") {
			modified = true
			continue
		}
		newLines = append(newLines, line)
	}

	if modified {
		return os.WriteFile(path, []byte(strings.Join(newLines, "\n")), 0644)
	}
	return nil
}
