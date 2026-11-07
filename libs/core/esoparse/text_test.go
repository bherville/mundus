package esoparse

import (
	"testing"
)

func TestStripColorCodes(t *testing.T) {
	tests := []struct {
		name     string
		input    string
		expected string
	}{
		{
			name:     "no colors",
			input:    "Hello World",
			expected: "Hello World",
		},
		{
			name:     "single color",
			input:    "|cFF0000Red Text|r",
			expected: "Red Text",
		},
		{
			name:     "multiple colors",
			input:    "|cFF0000Red|r and |c00FF00Green|r",
			expected: "Red and Green",
		},
		{
			name:     "missing reset",
			input:    "|cFF0000Red",
			expected: "Red",
		},
		{
			name:     "lower case c and hex",
			input:    "|cff0000red text|r",
			expected: "red text",
		},
		{
			name:     "capital R reset",
			input:    "|c00aaffBlue|R Normal",
			expected: "Blue Normal",
		},
		{
			name:     "invalid hex ignored",
			input:    "|cGG0000NotHex|r",
			expected: "|cGG0000NotHex",
		},
		{
			name:     "short color tag ignored",
			input:    "|c123|r",
			expected: "|c123",
		},
		{
			name:     "pipe in plain text",
			input:    "Option A | Option B",
			expected: "Option A | Option B",
		},
		{
			name:     "empty string",
			input:    "",
			expected: "",
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			actual := StripColorCodes(tc.input)
			if actual != tc.expected {
				t.Errorf("StripColorCodes(%q) = %q, expected %q", tc.input, actual, tc.expected)
			}
		})
	}
}

func TestStripGrammarTags(t *testing.T) {
	tests := []struct {
		name     string
		input    string
		expected string
	}{
		{
			name:     "male tag",
			input:    "Valmorian^Mx",
			expected: "Valmorian",
		},
		{
			name:     "female tag",
			input:    "Ayrenn^Fx",
			expected: "Ayrenn",
		},
		{
			name:     "single letter tag",
			input:    "Hero^M",
			expected: "Hero",
		},
		{
			name:     "no tag",
			input:    "Valmorian",
			expected: "Valmorian",
		},
		{
			name:     "caret with space not a tag",
			input:    "Something ^ With Space",
			expected: "Something ^ With Space",
		},
		{
			name:     "trailing caret only",
			input:    "Invalid^",
			expected: "Invalid^",
		},
		{
			name:     "empty string",
			input:    "",
			expected: "",
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			actual := StripGrammarTags(tc.input)
			if actual != tc.expected {
				t.Errorf("StripGrammarTags(%q) = %q, expected %q", tc.input, actual, tc.expected)
			}
		})
	}
}

func TestCleanCharacterName(t *testing.T) {
	input := "|cFFD700High Elf^Fx|r"
	expected := "High Elf"
	actual := CleanCharacterName(input)
	if actual != expected {
		t.Errorf("CleanCharacterName(%q) = %q, want %q", input, actual, expected)
	}
}

func TestNormalizeDependencyName(t *testing.T) {
	tests := []struct {
		name     string
		input    string
		expected string
	}{
		{
			name:     "strips single api version suffix",
			input:    "LibMediaProvider-1.0",
			expected: "LibMediaProvider",
		},
		{
			name:     "strips two-component version",
			input:    "LibAddonMenu-2.0",
			expected: "LibAddonMenu",
		},
		{
			name:     "strips integer version",
			input:    "LibCustom-100",
			expected: "LibCustom",
		},
		{
			name:     "strips multi-dot version",
			input:    "LibFoo-1.2.3.4",
			expected: "LibFoo",
		},
		{
			name:     "preserves hyphenated names without numeric version suffix",
			input:    "my-addon",
			expected: "my-addon",
		},
		{
			name:     "preserves name ending with letters after hyphen",
			input:    "Lib-Core",
			expected: "Lib-Core",
		},
		{
			name:     "preserves trailing dot after hyphen",
			input:    "Lib-1.",
			expected: "Lib-1.",
		},
		{
			name:     "no hyphen",
			input:    "LibAddonMenu",
			expected: "LibAddonMenu",
		},
		{
			name:     "empty string",
			input:    "",
			expected: "",
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			actual := NormalizeDependencyName(tc.input)
			if actual != tc.expected {
				t.Errorf("NormalizeDependencyName(%q) = %q, expected %q", tc.input, actual, tc.expected)
			}
		})
	}
}
