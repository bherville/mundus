package esoui

import "gitlab.com/bherville/mundus/libs/core/version"

// cleanVersionString delegates to version.Clean.
func cleanVersionString(v string) string {
	return version.Clean(v)
}

// IsNewerVersion compares two version strings via version.IsNewer.
func IsNewerVersion(remote, installed string) bool {
	return version.IsNewer(remote, installed)
}

// normalizeVersion delegates to version.NormalizeSemver.
func normalizeVersion(v string) string {
	return version.NormalizeSemver(v)
}
