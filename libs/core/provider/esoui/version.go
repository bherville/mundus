package esoui

import (
	"strings"
	"golang.org/x/mod/semver"
)

// IsNewerVersion compares two version strings.
// ESO addons don't strictly adhere to semver, so we try to normalize them first.
func IsNewerVersion(remote, installed string) bool {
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

	// Fallback to simple string inequality if not valid semver.
	// If they differ and we can't semver compare them, we assume remote is an update.
	return remote != installed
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
