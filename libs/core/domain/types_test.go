package domain

import (
	"encoding/json"
	"reflect"
	"testing"
)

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

func TestCharacterAndAddonTagsJSONRoundTrip(t *testing.T) {
	// Legacy format backward compatibility
	legacyRaw := `{"role":"dps","environment":"pve"}`
	var legacy CharacterTags
	if err := json.Unmarshal([]byte(legacyRaw), &legacy); err != nil {
		t.Fatalf("unmarshal legacy CharacterTags: %v", err)
	}
	if legacy.Role != "dps" || legacy.Environment != "pve" || legacy.TagsMigrated {
		t.Fatalf("unexpected legacy decode: %+v", legacy)
	}

	// Modern format round-trip
	modern := CharacterTags{
		Tags:         []string{"role:tank", "environment:pve", "trial-ready"},
		TagsMigrated: true,
	}
	b, err := json.Marshal(modern)
	if err != nil {
		t.Fatalf("marshal modern CharacterTags: %v", err)
	}
	var decoded CharacterTags
	if err := json.Unmarshal(b, &decoded); err != nil {
		t.Fatalf("unmarshal modern CharacterTags: %v", err)
	}
	if !decoded.TagsMigrated || !reflect.DeepEqual(decoded.Tags, modern.Tags) {
		t.Fatalf("modern round-trip mismatch: got %+v, want %+v", decoded, modern)
	}

	addon := Addon{
		Metadata: AddonMetadata{
			ID:   "mundus:profiler",
			Name: "Mundus Profiler",
			Tags: []string{"diagnostics", "performance"},
		},
		IsLibrary:  true,
		Tags:       []string{"essential"},
		SourceTags: []string{"category:utility", "type:library"},
	}
	ab, err := json.Marshal(addon)
	if err != nil {
		t.Fatalf("marshal Addon: %v", err)
	}
	var decodedAddon Addon
	if err := json.Unmarshal(ab, &decodedAddon); err != nil {
		t.Fatalf("unmarshal Addon: %v", err)
	}
	if !decodedAddon.IsLibrary ||
		!reflect.DeepEqual(decodedAddon.Tags, addon.Tags) ||
		!reflect.DeepEqual(decodedAddon.SourceTags, addon.SourceTags) ||
		!reflect.DeepEqual(decodedAddon.Metadata.Tags, addon.Metadata.Tags) {
		t.Fatalf("addon round-trip mismatch: got %+v, want %+v", decodedAddon, addon)
	}
}
