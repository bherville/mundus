package main

import (
	"strings"
	"testing"
)

func TestApp_GetVersion(t *testing.T) {
	app := &App{}
	version := app.GetVersion()
	if version == "" {
		t.Error("Expected non-empty version")
	}
}

func TestApp_GetAppChangelog(t *testing.T) {
	app := &App{}
	changelog, err := app.GetAppChangelog()
	if err != nil {
		t.Fatalf("Unexpected error: %v", err)
	}
	if !strings.Contains(changelog, "desktop-backend") && !strings.Contains(changelog, "##") {
		t.Errorf("Expected desktop changelog content, got: %q", changelog[:min(len(changelog), 100)])
	}
}

func min(a, b int) int {
	if a < b {
		return a
	}
	return b
}

