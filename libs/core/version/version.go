package version

import (
	"strings"

	"golang.org/x/mod/semver"
)

// Clean strips known prefixes, whitespace, and trailing ".0" segments so that
// equivalent versions such as "v1.0" and "1.0.0" compare identically.
func Clean(v string) string {
	v = strings.TrimSpace(v)

	// Strip residual "Version: " prefix that may leak from manifest parsing
	v = strings.TrimPrefix(v, "Version: ")
	v = strings.TrimPrefix(v, "version: ")
	v = strings.TrimSpace(v)

	// Strip leading 'v' for uniform handling (NormalizeSemver adds it back)
	v = strings.TrimPrefix(v, "v")
	v = strings.TrimPrefix(v, "V")

	// Strip trailing ".0" segments so "1.0" == "1.0.0" == "1.0.0.0"
	for strings.HasSuffix(v, ".0") {
		v = strings.TrimSuffix(v, ".0")
	}

	return v
}

// NormalizeSemver converts a version string into a 3-part v-prefixed semver string
// suitable for golang.org/x/mod/semver comparison, preserving any prerelease/build suffix.
func NormalizeSemver(v string) string {
	v = strings.TrimSpace(v)

	// Separate build/prerelease suffix from core numeric segments before padding
	suffix := ""
	if idx := strings.IndexAny(v, "-+"); idx != -1 {
		suffix = v[idx:]
		v = v[:idx]
	}

	if !strings.HasPrefix(v, "v") {
		v = "v" + v
	}

	parts := strings.Split(v, ".")
	if len(parts) > 3 {
		return v + suffix
	}
	for len(parts) < 3 {
		parts = append(parts, "0")
	}

	return strings.Join(parts, ".") + suffix
}

// IsNewer returns true if remote represents a strictly newer version than installed.
// Uses semver comparison when both normalize to valid semver strings, falling back to
// segment-by-segment numeric comparison for non-semver ESO version strings.
func IsNewer(remote, installed string) bool {
	remote = Clean(remote)
	installed = Clean(installed)

	if remote == installed {
		return false
	}

	vRemote := NormalizeSemver(remote)
	vInstalled := NormalizeSemver(installed)

	if semver.IsValid(vRemote) && semver.IsValid(vInstalled) {
		return semver.Compare(vRemote, vInstalled) > 0
	}

	return compareNumericParts(remote, installed) > 0
}

func getNumericParts(v string) []int {
	var parts []int
	var current int
	var hasNum bool
	for _, c := range v {
		if c >= '0' && c <= '9' {
			current = current*10 + int(c-'0')
			hasNum = true
		} else if hasNum {
			parts = append(parts, current)
			current = 0
			hasNum = false
		}
	}
	if hasNum {
		parts = append(parts, current)
	}
	return parts
}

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
		}
		if n1 > n2 {
			return 1
		}
	}

	return 0
}
