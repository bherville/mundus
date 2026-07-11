//go:build linux

package protocol

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestLinuxMimeappsList(t *testing.T) {
	tempDir, err := os.MkdirTemp("", "mundus-protocol-test")
	if err != nil {
		t.Fatalf("failed to create temp dir: %v", err)
	}
	defer os.RemoveAll(tempDir)

	mimeFile := filepath.Join(tempDir, "mimeapps.list")

	err = updateMimeappsList(mimeFile, "x-scheme-handler/mundus", "mundus.desktop")
	if err != nil {
		t.Fatalf("failed to update mimeapps.list: %v", err)
	}

	content, err := os.ReadFile(mimeFile)
	if err != nil {
		t.Fatalf("failed to read mimeapps.list: %v", err)
	}

	if !strings.Contains(string(content), "[Default Applications]") || !strings.Contains(string(content), "x-scheme-handler/mundus=mundus.desktop") {
		t.Fatalf("mimeapps.list content incorrect: %s", string(content))
	}

	err = updateMimeappsList(mimeFile, "x-scheme-handler/mundus", "mundus.desktop")
	if err != nil {
		t.Fatalf("failed to update mimeapps.list: %v", err)
	}

	err = removeMimeappsList(mimeFile, "x-scheme-handler/mundus")
	if err != nil {
		t.Fatalf("failed to remove from mimeapps.list: %v", err)
	}

	content, err = os.ReadFile(mimeFile)
	if err != nil {
		t.Fatalf("failed to read mimeapps.list after removal: %v", err)
	}

	if strings.Contains(string(content), "x-scheme-handler/mundus") {
		t.Fatalf("scheme should be removed, got: %s", string(content))
	}
}
