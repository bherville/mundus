package store

import (
	"os"
	"path/filepath"
	"runtime"
	"testing"
)

func TestDetectContexts_DarwinPaths(t *testing.T) {
	if runtime.GOOS != "darwin" {
		t.Skip("macOS-specific ESO AddOns path detection test")
	}

	tmpHome := t.TempDir()
	t.Setenv("HOME", tmpHome)

	liveDir := filepath.Join(tmpHome, "Documents", "Elder Scrolls Online", "live", "AddOns")
	ptsDir := filepath.Join(tmpHome, "Documents", "Elder Scrolls Online", "pts", "AddOns")

	if err := os.MkdirAll(liveDir, 0755); err != nil {
		t.Fatalf("failed to create live AddOns dir: %v", err)
	}
	if err := os.MkdirAll(ptsDir, 0755); err != nil {
		t.Fatalf("failed to create pts AddOns dir: %v", err)
	}

	contexts := DetectContexts(nil)
	if contexts["Live"] != liveDir {
		t.Errorf("expected Live context %q, got %q", liveDir, contexts["Live"])
	}
	if contexts["PTS"] != ptsDir {
		t.Errorf("expected PTS context %q, got %q", ptsDir, contexts["PTS"])
	}
}
