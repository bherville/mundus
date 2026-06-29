package manager

import (
	"regexp"
	"strings"
)

// ParseAddonID extracts the global addon ID from a URL, raw ID string, or provider-prefixed ID.
func ParseAddonID(input string) string {
	input = strings.TrimSpace(input)

	// If it has a provider prefix, return it as-is (e.g. "mundus:profiler" or "esoui:123")
	if match := regexp.MustCompile(`^[a-zA-Z0-9]+:[a-zA-Z0-9\-_]+$`).FindString(input); match != "" {
		return match
	}

	// If it's just numbers, return it (e.g. "123")
	if match := regexp.MustCompile(`^\d+$`).FindString(input); match != "" {
		return match
	}

	// Extract from URL (e.g. "info477")
	if match := regexp.MustCompile(`info(\d+)`).FindStringSubmatch(input); len(match) > 1 {
		return match[1]
	}

	// Extract from generic file link (e.g. "fileid=123")
	if match := regexp.MustCompile(`fileid=(\d+)`).FindStringSubmatch(input); len(match) > 1 {
		return match[1]
	}

	return ""
}
