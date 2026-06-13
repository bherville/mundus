package store

import (
	"fmt"
	"os"
	"path/filepath"
	"runtime"
)

// DetectESOAddonPath attempts to automatically find the ESO AddOn directory.
func DetectESOAddonPath() (string, error) {
	homeDir, err := os.UserHomeDir()
	if err != nil {
		return "", fmt.Errorf("failed to get home directory: %w", err)
	}

	var candidates []string

	if runtime.GOOS == "windows" {
		// Standard Windows path
		candidates = append(candidates, filepath.Join(homeDir, "Documents", "Elder Scrolls Online", "live", "AddOns"))
		candidates = append(candidates, filepath.Join(homeDir, "OneDrive", "Documents", "Elder Scrolls Online", "live", "AddOns"))
	} else if runtime.GOOS == "linux" {
		// Steam Proton path
		candidates = append(candidates, filepath.Join(homeDir, ".steam", "steam", "steamapps", "compatdata", "306130", "pfx", "drive_c", "users", "steamuser", "Documents", "Elder Scrolls Online", "live", "AddOns"))
		candidates = append(candidates, filepath.Join(homeDir, ".local", "share", "Steam", "steamapps", "compatdata", "306130", "pfx", "drive_c", "users", "steamuser", "Documents", "Elder Scrolls Online", "live", "AddOns"))
		// Native/Lutris paths
		candidates = append(candidates, filepath.Join(homeDir, "Documents", "Elder Scrolls Online", "live", "AddOns"))
	}

	for _, path := range candidates {
		if stat, err := os.Stat(path); err == nil && stat.IsDir() {
			return path, nil
		}
	}

	return "", fmt.Errorf("could not auto-detect ESO addon directory. Please configure manually")
}
