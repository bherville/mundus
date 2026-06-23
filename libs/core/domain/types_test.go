package domain

import "testing"

func TestCleanString(t *testing.T) {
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
			name:     "lower case c",
			input:    "|cff0000red text|r",
			expected: "red text",
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			actual := CleanString(tc.input)
			if actual != tc.expected {
				t.Errorf("CleanString(%q) = %q, expected %q", tc.input, actual, tc.expected)
			}
		})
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
			name:     "strips integer-only suffix",
			input:    "SomeLib-100",
			expected: "SomeLib",
		},
		{
			name:     "no suffix is unchanged",
			input:    "LibMediaProvider",
			expected: "LibMediaProvider",
		},
		{
			name:     "internal hyphen without trailing version is unchanged",
			input:    "Lib-Stub",
			expected: "Lib-Stub",
		},
		{
			name:     "only strips the trailing suffix",
			input:    "Lib-1.0-2.0",
			expected: "Lib-1.0",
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
