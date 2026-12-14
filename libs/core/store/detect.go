package store

import (
	"fmt"
	"os"
	"path/filepath"
	"runtime"
)

// GetAvailableDrives returns a list of available system drives.
func GetAvailableDrives() []string {
	var drives []string
	if runtime.GOOS == "windows" {
		for _, drive := range "ABCDEFGHIJKLMNOPQRSTUVWXYZ" {
			path := string(drive) + ":\\"
			if _, err := os.Stat(path); err == nil {
				drives = append(drives, string(drive)+":")
			}
		}
	} else {
		drives = append(drives, "/")
	}
	return drives
}

// DetectContexts attempts to automatically find the ESO AddOn directories for known contexts.
func DetectContexts(drives []string) map[string]string {
	homeDir, err := os.UserHomeDir()
	if err != nil {
		return nil
	}

	contexts := make(map[string]string)

	checkCandidates := func(name, subfolder string) {
		var candidates []string

		if runtime.GOOS == "windows" {
			// Standard Windows path
			candidates = append(candidates, filepath.Join(homeDir, "Documents", "Elder Scrolls Online", subfolder, "AddOns"))
			candidates = append(candidates, filepath.Join(homeDir, "OneDrive", "Documents", "Elder Scrolls Online", subfolder, "AddOns"))
			
			// Also check alternate selected drives
			for _, drive := range drives {
				driveRoot := drive
				if len(driveRoot) > 0 && driveRoot[len(driveRoot)-1] != '\\' && driveRoot[len(driveRoot)-1] != '/' {
					driveRoot += "\\"
				}

				if len(homeDir) >= 2 && homeDir[1] == ':' {
					altHome := driveRoot + homeDir[2:]
					candidates = append(candidates, filepath.Join(altHome, "Documents", "Elder Scrolls Online", subfolder, "AddOns"))
					candidates = append(candidates, filepath.Join(altHome, "OneDrive", "Documents", "Elder Scrolls Online", subfolder, "AddOns"))
				}

				// Target specific likely usernames instead of scanning all users (less intrusive)
				possibleUsers := []string{
					os.Getenv("USERNAME"), // Windows/Wine default
					os.Getenv("USER"),     // Linux host passthrough
				}

				for _, u := range possibleUsers {
					if u != "" {
						userHome := filepath.Join(driveRoot, "Users", u)
						candidates = append(candidates, filepath.Join(userHome, "Documents", "Elder Scrolls Online", subfolder, "AddOns"))
						candidates = append(candidates, filepath.Join(userHome, "OneDrive", "Documents", "Elder Scrolls Online", subfolder, "AddOns"))
					}
				}

				candidates = append(candidates, filepath.Join(driveRoot, "Documents", "Elder Scrolls Online", subfolder, "AddOns"))
			}
		} else if runtime.GOOS == "linux" {
			// Steam Proton path
			candidates = append(candidates, filepath.Join(homeDir, ".steam", "steam", "steamapps", "compatdata", "306130", "pfx", "drive_c", "users", "steamuser", "Documents", "Elder Scrolls Online", subfolder, "AddOns"))
			candidates = append(candidates, filepath.Join(homeDir, ".local", "share", "Steam", "steamapps", "compatdata", "306130", "pfx", "drive_c", "users", "steamuser", "Documents", "Elder Scrolls Online", subfolder, "AddOns"))
			// Native/Lutris paths
			candidates = append(candidates, filepath.Join(homeDir, "Documents", "Elder Scrolls Online", subfolder, "AddOns"))
		} else if runtime.GOOS == "darwin" {
			// Standard macOS ESO AddOns path
			candidates = append(candidates, filepath.Join(homeDir, "Documents", "Elder Scrolls Online", subfolder, "AddOns"))
			// iCloud Drive Desktop & Documents sync fallback
			candidates = append(candidates, filepath.Join(homeDir, "Library", "Mobile Documents", "com~apple~CloudDocs", "Documents", "Elder Scrolls Online", subfolder, "AddOns"))
		}

		for _, path := range candidates {
			if stat, err := os.Stat(path); err == nil && stat.IsDir() {
				contexts[name] = path
				return // Found it for this context, break
			}
		}
	}

	checkCandidates("Live", "live")
	checkCandidates("PTS", "pts")

	return contexts
}

// DetectESOAddonPath attempts to automatically find the ESO AddOn directory for the Live environment.
// Kept for backward compatibility.
func DetectESOAddonPath() (string, error) {
	contexts := DetectContexts(nil)
	if path, ok := contexts["Live"]; ok {
		return path, nil
	}
	return "", fmt.Errorf("could not auto-detect ESO addon directory. Please configure manually")
}
