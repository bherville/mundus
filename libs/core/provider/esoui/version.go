package esoui

import (
	"fmt"
	"strings"
	"golang.org/x/mod/semver"
)

// IsNewerVersion compares two version strings.
// ESO addons don't strictly adhere to semver, so we try to normalize them first.
func IsNewerVersion(remote, installed string) bool {
	remote = strings.TrimSpace(remote)
	installed = strings.TrimSpace(installed)

	// Fast path for exact matches
	if remote == installed {
		return false
	}

	// Try strict semver comparison
	vRemote := normalizeVersion(remote)
	vInstalled := normalizeVersion(installed)

	if semver.IsValid(vRemote) && semver.IsValid(vInstalled) {
		return semver.Compare(vRemote, vInstalled) > 0
	}

	// Fallback for 4-part versions (e.g. 2.0.1.9) or other non-semver numbers
	return compareNumericFallback(remote, installed) > 0
}

// compareNumericFallback compares two strings as dot-separated numbers.
// Returns 1 if v1 > v2, -1 if v1 < v2, and 0 if equal.
func compareNumericFallback(v1, v2 string) int {
	p1 := strings.Split(v1, ".")
	p2 := strings.Split(v2, ".")
	
	maxLen := len(p1)
	if len(p2) > maxLen {
		maxLen = len(p2)
	}
	
	for i := 0; i < maxLen; i++ {
		var n1, n2 int
		if i < len(p1) {
			fmt.Sscanf(p1[i], "%d", &n1)
		}
		if i < len(p2) {
			fmt.Sscanf(p2[i], "%d", &n2)
		}
		if n1 < n2 {
			return -1
		} else if n1 > n2 {
			return 1
		}
	}
	
	// If numeric values are identical but string representations differ (e.g., "1.0a" vs "1.0b")
	// we fallback to basic string comparison, but prioritize the remote string if they aren't identical.
	if v1 != v2 {
		return 1 // Assume remote is newer if we can't mathematically prove otherwise but they differ
	}
	return 0
}

// normalizeVersion attempts to convert an ESO addon version to valid semver
func normalizeVersion(v string) string {
	v = strings.TrimSpace(v)
	
	// Semver requires a 'v' prefix in Go's module
	if !strings.HasPrefix(v, "v") {
		v = "v" + v
	}
	
	// Many ESO addons use just "1.5" instead of "1.5.0", which invalidates semver
	parts := strings.Split(v, ".")
	if len(parts) == 2 {
		v = v + ".0"
	}
	
	return v
}
