package mundus

import (
	"archive/zip"
	"bytes"
	"testing"

	"gitlab.com/bherville/mundus/libs/core/domain"
)

func TestMundusProvider(t *testing.T) {
	p := NewMundusProvider()

	if p.Name() != "mundus" {
		t.Errorf("Expected Name 'mundus', got %q", p.Name())
	}

	p.ClearCache() // No-op, just check no panic

	// 1. Search
	res, err := p.Search("profiler", domain.ProviderInfo{})
	if err != nil {
		t.Fatal(err)
	}
	if len(res) != 1 || res[0].ID != "mundus:profiler" {
		t.Errorf("Expected mundus:profiler search results, got %v", res)
	}

	resEmpty, _ := p.Search("other", domain.ProviderInfo{})
	if len(resEmpty) != 0 {
		t.Errorf("Expected empty search, got %v", resEmpty)
	}

	// 2. GetAddon
	meta, err := p.GetAddon("mundus:profiler")
	if err != nil {
		t.Fatalf("GetAddon failed: %v", err)
	}
	if meta.Name != "Mundus Profiler" {
		t.Errorf("Expected 'Mundus Profiler', got %q", meta.Name)
	}

	_, err = p.GetAddon("unknown")
	if err == nil {
		t.Error("Expected error for non-existent addon ID")
	}

	// 3. Download
	zipBytes, err := p.Download("mundus:profiler")
	if err != nil {
		t.Fatalf("Download failed: %v", err)
	}
	// Verify zip is valid
	zr, err := zip.NewReader(bytes.NewReader(zipBytes), int64(len(zipBytes)))
	if err != nil {
		t.Fatalf("Downloaded zip is invalid: %v", err)
	}
	if len(zr.File) == 0 {
		t.Error("Expected files in downloaded zip, got 0")
	}

	_, err = p.Download("unknown")
	if err == nil {
		t.Error("Expected error downloading non-existent addon ID")
	}

	// 4. GetUpdates
	installed := []domain.Addon{
		{Metadata: domain.AddonMetadata{ID: "mundus:profiler", Version: "0.0.0"}}, // needs update
		{Metadata: domain.AddonMetadata{ID: "mundus:profiler", Version: meta.Version}}, // up to date
	}
	updates, err := p.GetUpdates(installed, nil)
	if err != nil {
		t.Fatal(err)
	}
	if len(updates) != 1 || updates[0].Version != meta.Version {
		t.Errorf("Expected 1 update to version %s, got %v", meta.Version, updates)
	}

	// 5. CheckUpdate
	up, err := p.CheckUpdate(installed[0])
	if err != nil || up == nil || up.Version != meta.Version {
		t.Errorf("Expected update for 0.0.0, got %v, err: %v", up, err)
	}
	up2, err := p.CheckUpdate(installed[1])
	if err != nil || up2 != nil {
		t.Errorf("Expected no update for %s, got %v, err: %v", meta.Version, up2, err)
	}

	// 6. GetChangeLog
	cl, err := p.GetChangeLog("mundus:profiler")
	if err != nil || cl == "" {
		t.Errorf("Expected changelog, got %q, err: %v", cl, err)
	}
	cl2, _ := p.GetChangeLog("unknown")
	if cl2 != "" {
		t.Errorf("Expected empty changelog, got %q", cl2)
	}

	// 7. GetCatalog
	catalog, err := p.GetCatalog(domain.ProviderInfo{})
	if err != nil {
		t.Fatal(err)
	}
	if len(catalog) != 1 || catalog[0].ID != "mundus:profiler" {
		t.Errorf("Expected catalog with mundus:profiler, got %v", catalog)
	}
}
