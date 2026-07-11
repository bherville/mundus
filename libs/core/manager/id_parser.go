package manager

import (
	"net/url"
	"regexp"
	"strings"
)

// ParseAddonID extracts the global addon ID from a URL, raw ID string, or provider-prefixed ID.
func ParseAddonID(input string) string {
	input = strings.TrimSpace(input)
	input = strings.TrimRight(input, "/")

	// Unescape URL encoding if present
	for i := 0; i < 2; i++ {
		if decoded, err := url.QueryUnescape(input); err == nil && decoded != input {
			input = strings.TrimSpace(decoded)
			input = strings.TrimRight(input, "/")
		} else {
			break
		}
	}

	// Strip protocol prefix if someone passed full "mundus://install/ID" or "install/ID"
	if idx := strings.Index(strings.ToLower(input), "install/"); idx != -1 {
		input = strings.TrimSpace(input[idx+len("install/"):])
		input = strings.TrimRight(input, "/")
	}

	// Extract from URL (e.g. "info477")
	if match := regexp.MustCompile(`info(\d+)`).FindStringSubmatch(input); len(match) > 1 {
		return match[1]
	}

	// Extract from generic file link (e.g. "fileid=123")
	if match := regexp.MustCompile(`fileid=(\d+)`).FindStringSubmatch(input); len(match) > 1 {
		return match[1]
	}

	// If it has a provider prefix, return it as-is (e.g. "mundus:profiler" or "esoui:123")
	if match := regexp.MustCompile(`^[a-zA-Z0-9_-]+:[a-zA-Z0-9_.-]+$`).FindString(input); match != "" {
		return match
	}

	// If it's a known mundus addon slug (e.g. "mundus-profiler"), normalize with provider prefix
	if strings.HasPrefix(strings.ToLower(input), "mundus-") {
		return "mundus:" + input
	}

	// If it's just numbers, return it (e.g. "123")
	if match := regexp.MustCompile(`^\d+$`).FindString(input); match != "" {
		return match
	}

	return ""
}

