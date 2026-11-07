package esoparse

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestParseDependsOnField(t *testing.T) {
	tests := []struct {
		name     string
		input    string
		expected []string
	}{
		{
			name:     "bare names separated by spaces",
			input:    "LibCustomMenu LibAddonMenu-2.0 LibFeedback",
			expected: []string{"LibCustomMenu", "LibAddonMenu-2.0", "LibFeedback"},
		},
		{
			name:     "version bound >=",
			input:    "LibAddonMenu-2.0>=36 LibMediaProvider-1.0",
			expected: []string{"LibAddonMenu-2.0", "LibMediaProvider-1.0"},
		},
		{
			name:     "various operators",
			input:    "LibA<=10 LibB==20 LibC>5 LibD<100 LibE~=1",
			expected: []string{"LibA", "LibB", "LibC", "LibD", "LibE"},
		},
		{
			name:     "empty input",
			input:    "",
			expected: []string{},
		},
		{
			name:     "whitespace only",
			input:    "   \t  \n ",
			expected: []string{},
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got := ParseDependsOnField(tc.input)
			if len(got) != len(tc.expected) {
				t.Fatalf("ParseDependsOnField(%q) = %v, want %v", tc.input, got, tc.expected)
			}
			for i := range got {
				if got[i] != tc.expected[i] {
					t.Errorf("got[%d] = %q, want %q", i, got[i], tc.expected[i])
				}
			}
		})
	}
}

func TestParseDependsOnRequirements(t *testing.T) {
	input := "LibAddonMenu-2.0>=36 LibMediaProvider-1.0 LibCustom==42 LibFoo<5"
	reqs := ParseDependsOnRequirements(input)

	if len(reqs) != 4 {
		t.Fatalf("expected 4 requirements, got %d", len(reqs))
	}

	if reqs[0].Name != "LibAddonMenu-2.0" || reqs[0].Constraint != ">=" || reqs[0].Version != "36" {
		t.Errorf("req[0] mismatch: %+v", reqs[0])
	}
	if reqs[1].Name != "LibMediaProvider-1.0" || reqs[1].Constraint != "" || reqs[1].Version != "" {
		t.Errorf("req[1] mismatch: %+v", reqs[1])
	}
	if reqs[2].Name != "LibCustom" || reqs[2].Constraint != "==" || reqs[2].Version != "42" {
		t.Errorf("req[2] mismatch: %+v", reqs[2])
	}
	if reqs[3].Name != "LibFoo" || reqs[3].Constraint != "<" || reqs[3].Version != "5" {
		t.Errorf("req[3] mismatch: %+v", reqs[3])
	}
}

func TestParseManifest(t *testing.T) {
	raw := `
; This is an ESO addon comment
## Title: |cFF0000My Cool|r Addon
## Author: Brad |c00FF00Herring|r
## Version: 1.2.3
## APIVersion: 101038 101039
## DependsOn: LibAddonMenu-2.0>=36 LibCustom
## OptionalDependsOn: LibDebugLogger
## SavedVariables: CoolAddon_SavedVars
## Description: An incredible ESO addon.
## AddOnVersion: 102
## IsLibrary: false
## CustomDirective: SomeValue

# Ignored single hash comment
libs/LibStub.lua
src/main.lua
src/ui.xml
`
	manifest, err := ParseManifestFromReader(strings.NewReader(raw))
	if err != nil {
		t.Fatalf("ParseManifestFromReader failed: %v", err)
	}

	if manifest.Title != "My Cool Addon" {
		t.Errorf("Title = %q, want %q", manifest.Title, "My Cool Addon")
	}
	if manifest.Author != "Brad Herring" {
		t.Errorf("Author = %q, want %q", manifest.Author, "Brad Herring")
	}
	if manifest.Version != "1.2.3" {
		t.Errorf("Version = %q, want %q", manifest.Version, "1.2.3")
	}
	if manifest.APIVersion != "101038 101039" {
		t.Errorf("APIVersion = %q, want %q", manifest.APIVersion, "101038 101039")
	}
	if manifest.DependsOn != "LibAddonMenu-2.0>=36 LibCustom" {
		t.Errorf("DependsOn = %q", manifest.DependsOn)
	}
	if manifest.OptionalDependsOn != "LibDebugLogger" {
		t.Errorf("OptionalDependsOn = %q", manifest.OptionalDependsOn)
	}
	if manifest.SavedVariables != "CoolAddon_SavedVars" {
		t.Errorf("SavedVariables = %q", manifest.SavedVariables)
	}
	if manifest.Description != "An incredible ESO addon." {
		t.Errorf("Description = %q", manifest.Description)
	}
	if manifest.AddOnVersion != "102" {
		t.Errorf("AddOnVersion = %q", manifest.AddOnVersion)
	}
	if manifest.IsLibrary {
		t.Errorf("IsLibrary = true, want false")
	}
	if manifest.Directives["customdirective"] != "SomeValue" {
		t.Errorf("Directives[customdirective] = %q", manifest.Directives["customdirective"])
	}
	if len(manifest.Files) != 3 {
		t.Fatalf("expected 3 files, got %d: %v", len(manifest.Files), manifest.Files)
	}
	if manifest.Files[0] != "libs/LibStub.lua" || manifest.Files[1] != "src/main.lua" || manifest.Files[2] != "src/ui.xml" {
		t.Errorf("unexpected files: %v", manifest.Files)
	}
}

func TestParseManifest_UTF8BOM(t *testing.T) {
	bomContent := "\xef\xbb\xbf## Title: BOM Addon\n## Version: 2.0.0\nmain.lua\n"
	manifest, err := ParseManifestFromReader(strings.NewReader(bomContent))
	if err != nil {
		t.Fatalf("failed to parse manifest with BOM: %v", err)
	}
	if manifest.Title != "BOM Addon" {
		t.Errorf("Title = %q, want 'BOM Addon'", manifest.Title)
	}
	if manifest.Version != "2.0.0" {
		t.Errorf("Version = %q, want '2.0.0'", manifest.Version)
	}
}

func TestParseManifestFile(t *testing.T) {
	tmpDir := t.TempDir()
	filePath := filepath.Join(tmpDir, "TestAddon.txt")
	content := "## Title: File Test\n## Version: 3.1\n"
	if err := os.WriteFile(filePath, []byte(content), 0644); err != nil {
		t.Fatal(err)
	}

	manifest, err := ParseManifest(filePath)
	if err != nil {
		t.Fatalf("ParseManifest failed: %v", err)
	}
	if manifest.Title != "File Test" || manifest.Version != "3.1" {
		t.Errorf("unexpected manifest content: %+v", manifest)
	}
}
