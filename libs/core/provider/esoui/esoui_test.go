package esoui

import (
	"testing"
)

func TestNormalizeVersion(t *testing.T) {
	tests := []struct {
		input    string
		expected string
	}{
		{"1.0.0", "v1.0.0"},
		{"v2.1", "v2.1.0"},
		{" 3.0 ", "v3.0.0"},
		{"v1.5.0", "v1.5.0"},
	}

	for _, tt := range tests {
		result := normalizeVersion(tt.input)
		if result != tt.expected {
			t.Errorf("normalizeVersion(%q) = %q; want %q", tt.input, result, tt.expected)
		}
	}
}

func TestIsNewerVersion(t *testing.T) {
	tests := []struct {
		remote    string
		installed string
		expected  bool
	}{
		{"1.0.1", "1.0.0", true},
		{"1.0.0", "1.0.1", false},
		{"1.0.0", "1.0.0", false},
		{"2.0", "1.9", true},
		{"v2.1", "v2.0", true},
		{"invalid", "also-invalid", true}, // string inequality fallback
	}

	for _, tt := range tests {
		result := IsNewerVersion(tt.remote, tt.installed)
		if result != tt.expected {
			t.Errorf("IsNewerVersion(%q, %q) = %v; want %v", tt.remote, tt.installed, result, tt.expected)
		}
	}
}
