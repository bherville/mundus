package main

import (
	"os"
	"path/filepath"
	"testing"
)

func TestResolveDarwinAppBundlePath(t *testing.T) {
	tmpRoot := t.TempDir()
	appBundle := filepath.Join(tmpRoot, "Applications", "Mundus.app")
	execInside := filepath.Join(appBundle, "Contents", "MacOS", "mundus")
	if err := os.MkdirAll(filepath.Dir(execInside), 0755); err != nil {
		t.Fatalf("mkdir failed: %v", err)
	}
	if err := os.WriteFile(execInside, []byte("bin"), 0755); err != nil {
		t.Fatalf("write failed: %v", err)
	}

	got, ok := resolveDarwinAppBundlePath(execInside)
	expected, _ := filepath.EvalSymlinks(appBundle)
	if expected == "" {
		expected = appBundle
	}
	if !ok || got != expected {
		t.Fatalf("expected (%q, true), got (%q, %v)", expected, got, ok)
	}

	rawBin := filepath.Join(tmpRoot, "usr", "local", "bin", "mundus")
	if err := os.MkdirAll(filepath.Dir(rawBin), 0755); err != nil {
		t.Fatalf("mkdir failed: %v", err)
	}
	if err := os.WriteFile(rawBin, []byte("bin"), 0755); err != nil {
		t.Fatalf("write failed: %v", err)
	}
	if got, ok := resolveDarwinAppBundlePath(rawBin); ok {
		t.Fatalf("expected false for non-bundle binary, got %q", got)
	}

	fakeAppExec := filepath.Join(tmpRoot, "Fake.app", "Resources", "mundus")
	if err := os.MkdirAll(filepath.Dir(fakeAppExec), 0755); err != nil {
		t.Fatalf("mkdir failed: %v", err)
	}
	if err := os.WriteFile(fakeAppExec, []byte("bin"), 0755); err != nil {
		t.Fatalf("write failed: %v", err)
	}
	if got, ok := resolveDarwinAppBundlePath(fakeAppExec); ok {
		t.Fatalf("expected false outside Contents/MacOS, got %q", got)
	}
}

func TestSelectDarwinUpdatePlatform(t *testing.T) {
	platforms := map[string]PlatformUpdateInfo{
		"darwin-arm64":         {Filename: "mundus-darwin-arm64.dmg", Checksum: "dmg"},
		"darwin-arm64-zip":     {Filename: "mundus-darwin-arm64.zip", Checksum: "zip"},
		"darwin-universal-zip": {Filename: "mundus-darwin-universal.zip", Checksum: "uzip"},
		"darwin-amd64-zip":     {Filename: "mundus-darwin-amd64.zip", Checksum: "xzip"},
		"darwin-amd64":         {Filename: "mundus-darwin-amd64.dmg", Checksum: "xdmg"},
	}

	zipInfo, browserInfo := selectDarwinUpdatePlatform(platforms, "arm64")
	if zipInfo == nil || zipInfo.Filename != "mundus-darwin-arm64.zip" {
		t.Fatalf("expected darwin-arm64-zip, got %+v", zipInfo)
	}
	if browserInfo == nil || browserInfo.Filename != "mundus-darwin-arm64.dmg" {
		t.Fatalf("expected darwin-arm64 dmg fallback, got %+v", browserInfo)
	}

	delete(platforms, "darwin-arm64-zip")
	zipInfo, _ = selectDarwinUpdatePlatform(platforms, "arm64")
	if zipInfo == nil || zipInfo.Filename != "mundus-darwin-universal.zip" {
		t.Fatalf("expected universal zip fallback, got %+v", zipInfo)
	}

	zipInfo, browserInfo = selectDarwinUpdatePlatform(platforms, "amd64")
	if zipInfo == nil || zipInfo.Filename != "mundus-darwin-amd64.zip" {
		t.Fatalf("expected darwin-amd64-zip, got %+v", zipInfo)
	}
	if browserInfo == nil || browserInfo.Filename != "mundus-darwin-amd64.dmg" {
		t.Fatalf("expected darwin-amd64 dmg fallback, got %+v", browserInfo)
	}
}

func TestFindExtractedAppBundle(t *testing.T) {
	extractDir := t.TempDir()
	if _, err := findExtractedAppBundle(extractDir); err == nil {
		t.Fatalf("expected error for empty extract directory")
	}

	appDir := filepath.Join(extractDir, "Mundus.app")
	if err := os.MkdirAll(filepath.Join(appDir, "Contents", "MacOS"), 0755); err != nil {
		t.Fatalf("mkdir failed: %v", err)
	}
	got, err := findExtractedAppBundle(extractDir)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if got != appDir {
		t.Fatalf("expected %q, got %q", appDir, got)
	}
}

func TestGitHubReleaseHelpers(t *testing.T) {
	if got := githubReleaseTagURL("0.86.1"); got != "https://github.com/bherville/mundus/releases/tag/v0.86.1" {
		t.Fatalf("unexpected tag URL for unprefixed version: %q", got)
	}
	if got := githubReleaseTagURL("v0.86.1"); got != "https://github.com/bherville/mundus/releases/tag/v0.86.1" {
		t.Fatalf("unexpected tag URL for v-prefixed version: %q", got)
	}
	if got := githubReleaseDownloadURL("v0.86.1", "MundusSetup.exe"); got != "https://github.com/bherville/mundus/releases/download/v0.86.1/MundusSetup.exe" {
		t.Fatalf("unexpected download URL: %q", got)
	}
}

func TestParseGitHubRelease(t *testing.T) {
	payload := githubReleasePayload{
		TagName:     "v0.87.0",
		PublishedAt: "2026-12-14T21:00:00Z",
		Body:        "### Improvements\n\n- Migrated to GitHub.",
		Assets: []githubReleaseAsset{
			{Name: "MundusSetup.exe"},
			{Name: "MundusSetup.exe.sha256"},
			{Name: "mundus-linux-amd64.deb"},
			{Name: "mundus-darwin-arm64.zip"},
			{Name: "mundus-darwin-arm64.dmg"},
		},
	}

	info := parseGitHubRelease(payload)
	if info.Version != "0.87.0" {
		t.Fatalf("expected version 0.87.0, got %q", info.Version)
	}
	if info.Platforms["windows-amd64"].Filename != "MundusSetup.exe" {
		t.Fatalf("expected windows-amd64 asset, got %+v", info.Platforms["windows-amd64"])
	}
	if info.Platforms["linux-amd64-deb"].Filename != "mundus-linux-amd64.deb" {
		t.Fatalf("expected linux-amd64-deb asset, got %+v", info.Platforms["linux-amd64-deb"])
	}
	if info.Platforms["darwin-arm64-zip"].Filename != "mundus-darwin-arm64.zip" {
		t.Fatalf("expected darwin-arm64-zip asset, got %+v", info.Platforms["darwin-arm64-zip"])
	}
	if info.Platforms["darwin-arm64"].Filename != "mundus-darwin-arm64.dmg" {
		t.Fatalf("expected darwin-arm64 asset, got %+v", info.Platforms["darwin-arm64"])
	}
}
