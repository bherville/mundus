package esoparse

import (
	"strings"
)

// isHex returns true if b is an ASCII hex character [0-9a-fA-F].
func isHex(b byte) bool {
	return (b >= '0' && b <= '9') ||
		(b >= 'a' && b <= 'f') ||
		(b >= 'A' && b <= 'F')
}

// StripColorCodes removes ESO color codes (|cRRGGBB...|r) from text.
// If no color code markers (|) exist, it returns the input string without allocations.
func StripColorCodes(s string) string {
	pipeIdx := strings.IndexByte(s, '|')
	if pipeIdx == -1 {
		return s
	}

	var sb strings.Builder
	sb.Grow(len(s))
	sb.WriteString(s[:pipeIdx])

	i := pipeIdx
	n := len(s)
	for i < n {
		if s[i] == '|' {
			if i+1 < n {
				next := s[i+1]
				// Color reset tag: |r or |R
				if next == 'r' || next == 'R' {
					i += 2
					continue
				}
				// Color start tag: |cRRGGBB or |CRRGGBB (8 characters total)
				if (next == 'c' || next == 'C') && i+7 < n {
					if isHex(s[i+2]) && isHex(s[i+3]) && isHex(s[i+4]) &&
						isHex(s[i+5]) && isHex(s[i+6]) && isHex(s[i+7]) {
						i += 8
						continue
					}
				}
			}
		}
		sb.WriteByte(s[i])
		i++
	}

	return sb.String()
}

// isAlphanumeric returns true if b is an ASCII letter or digit.
func isAlphanumeric(b byte) bool {
	return (b >= 'a' && b <= 'z') ||
		(b >= 'A' && b <= 'Z') ||
		(b >= '0' && b <= '9')
}

// StripGrammarTags removes ESO character and item grammar tags (e.g. ^Mx, ^Fx, ^M, ^F, ^N, ^P).
// These tags appear at the end of character names or item names following a '^' delimiter.
func StripGrammarTags(s string) string {
	caretIdx := strings.LastIndexByte(s, '^')
	if caretIdx == -1 || caretIdx == len(s)-1 {
		return s
	}

	// Verify all characters after '^' are alphanumeric
	for i := caretIdx + 1; i < len(s); i++ {
		if !isAlphanumeric(s[i]) {
			return s
		}
	}

	return s[:caretIdx]
}

// CleanString strips ESO color formatting codes from the string.
func CleanString(s string) string {
	return StripColorCodes(s)
}

// CleanCharacterName strips ESO grammar tags and color formatting codes from character names.
func CleanCharacterName(name string) string {
	return StripGrammarTags(CleanString(name))
}

// isDigit returns true if b is an ASCII digit '0'-'9'.
func isDigit(b byte) bool {
	return b >= '0' && b <= '9'
}

// NormalizeDependencyName returns the canonical form of an addon/dependency name
// by stripping a trailing ESO API version suffix (e.g. "-1.0", "-2.0", "-100").
func NormalizeDependencyName(name string) string {
	dashIdx := strings.LastIndexByte(name, '-')
	if dashIdx == -1 || dashIdx == len(name)-1 {
		return name
	}

	suffix := name[dashIdx+1:]
	// Suffix must match: [0-9]+(\.[0-9]+)*
	// That is: non-empty, alternating digits separated by '.' with no leading/trailing dot
	i := 0
	for i < len(suffix) {
		// Must have at least one digit
		if !isDigit(suffix[i]) {
			return name
		}
		for i < len(suffix) && isDigit(suffix[i]) {
			i++
		}
		if i == len(suffix) {
			break
		}
		if suffix[i] == '.' {
			i++
			if i == len(suffix) {
				return name // Trailing dot is invalid
			}
		} else {
			return name // Non-digit, non-dot character
		}
	}

	return name[:dashIdx]
}
