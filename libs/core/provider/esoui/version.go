package esoui

import (
	"strings"

	"golang.org/x/mod/semver"
)

// cleanVersionString strips known prefixes, whitespace, and trailing
// ".0" segments so that "1.0" and "1.0.0" are treated as equal before
// any numeric comparison begins.
func cleanVersionString(v string) string {
	v = strings.TrimSpace(v)

	// Strip residual "Version: " prefix that may leak from manifest parsing
	v = strings.TrimPrefix(v, "Version: ")
	v = strings.TrimPrefix(v, "version: ")
	v = strings.TrimSpace(v)

	// Strip leading 'v' for uniform handling (we add it back in normalizeVersion)
	v = strings.TrimPrefix(v, "v")
	v = strings.TrimPrefix(v, "V")

	// Strip trailing ".0" segments so "1.0" == "1.0.0" == "1.0.0.0"
	for strings.HasSuffix(v, ".0") {
		v = strings.TrimSuffix(v, ".0")
	}

	return v
}

// IsNewerVersion compares two version strings.
// ESO addons don't strictly adhere to semver, so we normalize first
// and fall back to segment-by-segment numeric comparison.
func IsNewerVersion(remote, installed string) bool {
	remote = cleanVersionString(remote)
	installed = cleanVersionString(installed)

	// Fast path: after normalisation the strings are identical
	if remote == installed {
		return false
	}

	// Count dot-separated parts to decide strategy
	remoteParts := strings.Split(remote, ".")
	installedParts := strings.Split(installed, ".")

	// Only attempt semver when both sides have ≤3 parts (semver is
	// strictly major.minor.patch).
	if len(remoteParts) <= 3 && len(installedParts) <= 3 {
		vRemote := normalizeVersion(remote)
		vInstalled := normalizeVersion(installed)

		if semver.IsValid(vRemote) && semver.IsValid(vInstalled) {
			return semver.Compare(vRemote, vInstalled) > 0
		}
	}

	// Fallback for 4+ part versions (e.g. 4.0.5.7.7) or anything
	// that doesn't parse as semver.
	return compareNumericParts(remote, installed) > 0
}

// getNumericParts extracts all numeric sequences from a string.
// This properly handles non-standard separators like spaces, 'r', or hyphens.
func getNumericParts(v string) []int {
	var parts []int
	var current int
	var hasNum bool
	for _, c := range v {
		if c >= '0' && c <= '9' {
			current = current*10 + int(c-'0')
			hasNum = true
		} else {
			if hasNum {
				parts = append(parts, current)
				current = 0
				hasNum = false
			}
		}
	}
	if hasNum {
		parts = append(parts, current)
	}
	return parts
}

// compareNumericParts compares two strings as numeric sequences.
// Returns 1 if v1 > v2, -1 if v1 < v2, and 0 if all numeric parts
// are equal (regardless of string representation differences).
func compareNumericParts(v1, v2 string) int {
	p1 := getNumericParts(v1)
	p2 := getNumericParts(v2)

	maxLen := len(p1)
	if len(p2) > maxLen {
		maxLen = len(p2)
	}

	for i := 0; i < maxLen; i++ {
		var n1, n2 int
		if i < len(p1) {
			n1 = p1[i]
		}
		if i < len(p2) {
			n2 = p2[i]
		}
		if n1 < n2 {
			return -1
		} else if n1 > n2 {
			return 1
		}
	}

	// All numeric segments are equal — versions are the same.
	return 0
}

// normalizeVersion converts a cleaned version string to valid semver
// for use with golang.org/x/mod/semver.
func normalizeVersion(v string) string {
	v = strings.TrimSpace(v)

	// Semver requires a 'v' prefix in Go's module
	if !strings.HasPrefix(v, "v") {
		v = "v" + v
	}

	// Pad "v1" → "v1.0.0" and "v1.5" → "v1.5.0"
	parts := strings.Split(v, ".")
	for len(parts) < 3 {
		parts = append(parts, "0")
	}

	return strings.Join(parts[:3], ".")
}
