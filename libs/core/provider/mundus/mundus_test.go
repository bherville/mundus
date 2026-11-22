package mundus

import (
	"archive/zip"
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync/atomic"
	"testing"

	"gitlab.com/bherville/mundus/libs/core/buildconfig"
	"gitlab.com/bherville/mundus/libs/core/domain"
)

func TestMundusProvider(t *testing.T) {
	// Create mock zip archive
	var zipBuf bytes.Buffer
	zw := zip.NewWriter(&zipBuf)
	f, err := zw.Create("MundusProfiler/MundusProfiler.lua")
	if err != nil {
		t.Fatal(err)
	}
	_, _ = f.Write([]byte("-- dummy lua"))
	zw.Close()
	mockZipBytes := zipBuf.Bytes()

	// Calculate SHA-256 of mock zip
	hash := sha256.Sum256(mockZipBytes)
	mockZipHash := hex.EncodeToString(hash[:])

	// Create test server to mock B2 registry endpoints
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		
		switch r.URL.Path {
		case "/index.json":
			idx := RegistryIndex{
				SchemaVersion: "1.0",
				Addons: []RegistryAddon{
					{
						ID:            "mundus-profiler",
						Name:          "Mundus Profiler",
						Author:        "Mundus Team",
						Description:   "Real-time performance profiler",
						Category:      "Utility",
						Tags:          []string{"diagnostics", "performance"},
						LatestVersion: "0.1.0",
						LastUpdated:   1783123456,
						ManifestURL:   "mundus-profiler/manifest.json",
					},
				},
			}
			json.NewEncoder(w).Encode(idx)
			
		case "/mundus-profiler/manifest.json":
			manifest := RegistryAddonManifest{
				SchemaVersion: "1.0",
				ID:            "mundus-profiler",
				Name:          "Mundus Profiler",
				Author:        "Mundus Team",
				Description:   "Real-time performance profiler",
				Category:      "Utility",
				Tags:          []string{"diagnostics", "performance"},
				LatestVersion: "0.1.0",
				UpdatedAt:     1783123456,
				Versions: []RegistryVersionInfo{
					{
						Version:     "0.1.0",
						ReleaseDate: 1783123456,
						ManifestURL: "mundus-profiler/versions/0.1.0/manifest.json",
						ArchiveURL:  "mundus-profiler/versions/0.1.0/archive.zip",
						SHA256:      mockZipHash,
					},
				},
			}
			json.NewEncoder(w).Encode(manifest)
			
		case "/mundus-profiler/versions/0.1.0/manifest.json":
			vm := RegistryVersionManifest{
				SchemaVersion: "1.0",
				AddonID:        "mundus-profiler",
				Version:        "0.1.0",
				ReleaseDate:    1783123456,
				ArchiveURL:     "mundus-profiler/versions/0.1.0/archive.zip",
				SHA256:         mockZipHash,
				Changelog:      "Initial release",
				Dependencies: []RegistryDependency{
					{
						Name:     "LibStub",
						Provider: "esoui",
						Optional: false,
					},
				},
			}
			json.NewEncoder(w).Encode(vm)
			
		case "/mundus-profiler/versions/0.1.0/archive.zip":
			w.Header().Set("Content-Type", "application/zip")
			w.Write(mockZipBytes)
			
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer ts.Close()

	// Direct client to local test server, and ensure no B2 credentials leak in
	os.Setenv("MUNDUS_REGISTRY_URL", ts.URL)
	defer os.Unsetenv("MUNDUS_REGISTRY_URL")
	os.Unsetenv("B2_READ_KEY_ID")
	os.Unsetenv("B2_READ_APP_KEY")

	p := NewMundusProvider("", "")

	if p.Name() != "mundus" {
		t.Errorf("Expected Name 'mundus', got %q", p.Name())
	}

	p.ClearCache() // No-op/cache clear check

	// 1. Search
	res, err := p.Search("profiler", domain.ProviderInfo{})
	if err != nil {
		t.Fatal(err)
	}
	if len(res) != 1 || res[0].ID != "mundus:mundus-profiler" {
		t.Errorf("Expected mundus:mundus-profiler search results, got %v", res)
	}
	if len(res[0].Tags) != 2 || res[0].Tags[0] != "diagnostics" || res[0].Tags[1] != "performance" {
		t.Errorf("Expected registry tags forwarded in search result, got %v", res[0].Tags)
	}

	resEmpty, _ := p.Search("other", domain.ProviderInfo{})
	if len(resEmpty) != 0 {
		t.Errorf("Expected empty search, got %v", resEmpty)
	}

	// 2. GetAddon
	meta, err := p.GetAddon("mundus:mundus-profiler")
	if err != nil {
		t.Fatalf("GetAddon failed: %v", err)
	}
	if meta.Name != "Mundus Profiler" {
		t.Errorf("Expected 'Mundus Profiler', got %q", meta.Name)
	}
	if len(meta.Tags) != 2 || meta.Tags[0] != "diagnostics" {
		t.Errorf("Expected registry tags forwarded in GetAddon, got %v", meta.Tags)
	}
	if len(meta.StructuredDeps) != 1 || meta.StructuredDeps[0].Name != "LibStub" {
		t.Errorf("Expected dependency 'LibStub', got %v", meta.StructuredDeps)
	}

	_, err = p.GetAddon("unknown")
	if err == nil {
		t.Error("Expected error for non-existent addon ID")
	}

	// 3. Download
	zipBytes, err := p.Download("mundus:mundus-profiler")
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
		{Metadata: domain.AddonMetadata{ID: "mundus:mundus-profiler", Version: "0.0.0"}}, // needs update
		{Metadata: domain.AddonMetadata{ID: "mundus:mundus-profiler", Version: meta.Version}}, // up to date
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
	cl, err := p.GetChangeLog("mundus:mundus-profiler")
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
	if len(catalog) != 1 || catalog[0].ID != "mundus:mundus-profiler" {
		t.Errorf("Expected catalog of 1 item, got %v", catalog)
	}

	// 8. GetCategories
	categories, err := p.GetCategories(domain.ProviderInfo{})
	if err != nil {
		t.Fatal(err)
	}
	if len(categories) != 1 || categories[0].ID != "Utility" {
		t.Errorf("Expected category 'Utility', got %v", categories)
	}
}

func TestMundusProvider_VersionCache(t *testing.T) {
	var versionRequests int32
	var manifestRequests int32

	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch r.URL.Path {
		case "/profiler/manifest.json":
			atomic.AddInt32(&manifestRequests, 1)
			manifest := RegistryAddonManifest{
				SchemaVersion: "1.0",
				ID:            "profiler",
				Name:          "Mundus Profiler",
				LatestVersion: "0.1.0",
				Versions: []RegistryVersionInfo{
					{
						Version:     "0.1.0",
						ManifestURL: "profiler/versions/0.1.0/manifest.json",
					},
				},
			}
			json.NewEncoder(w).Encode(manifest)
		case "/profiler/versions/0.1.0/manifest.json":
			atomic.AddInt32(&versionRequests, 1)
			vm := RegistryVersionManifest{
				SchemaVersion: "1.0",
				AddonID:        "profiler",
				Version:        "0.1.0",
				Changelog:      "Initial release",
			}
			json.NewEncoder(w).Encode(vm)
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer ts.Close()

	os.Setenv("MUNDUS_REGISTRY_URL", ts.URL)
	defer os.Unsetenv("MUNDUS_REGISTRY_URL")
	os.Unsetenv("B2_READ_KEY_ID")
	os.Unsetenv("B2_READ_APP_KEY")

	p := NewMundusProvider("", "")

	// Call GetAddon twice. The first should hit HTTP, the second should be cached.
	_, err := p.GetAddon("mundus:profiler")
	if err != nil {
		t.Fatal(err)
	}
	_, err = p.GetAddon("mundus:profiler")
	if err != nil {
		t.Fatal(err)
	}

	if atomic.LoadInt32(&manifestRequests) != 1 {
		t.Errorf("Expected manifest requests to be 1 (cached), got %d", manifestRequests)
	}
	if atomic.LoadInt32(&versionRequests) != 1 {
		t.Errorf("Expected version requests to be 1 (cached), got %d", versionRequests)
	}

	// Clear cache, then request again. It should make a new HTTP request.
	p.ClearCache()
	_, err = p.GetAddon("mundus:profiler")
	if err != nil {
		t.Fatal(err)
	}

	if atomic.LoadInt32(&manifestRequests) != 2 {
		t.Errorf("Expected manifest requests to be 2 after ClearCache, got %d", manifestRequests)
	}
	if atomic.LoadInt32(&versionRequests) != 2 {
		t.Errorf("Expected version requests to be 2 after ClearCache, got %d", versionRequests)
	}
}

func TestMundusProvider_CloudflareCDN(t *testing.T) {
	// Save existing update config
	oldUpdateMode := buildconfig.UpdateMode
	defer func() { buildconfig.UpdateMode = oldUpdateMode }()

	buildconfig.UpdateMode = "cloudflare"

	var authorizeCalled int32
	var indexCalled int32

	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		if r.URL.Path == "/b2api/v3/b2_authorize_account" || strings.Contains(r.URL.Path, "b2_authorize_account") {
			atomic.AddInt32(&authorizeCalled, 1)
			w.WriteHeader(http.StatusOK)
			json.NewEncoder(w).Encode(map[string]interface{}{
				"authorizationToken": "mock-token",
				"apiInfo": map[string]interface{}{
					"storageApi": map[string]interface{}{
						"downloadUrl": "https://mock.download.url",
					},
				},
			})
			return
		}

		if r.URL.Path == "/addons/index.json" {
			atomic.AddInt32(&indexCalled, 1)
			// Check that authorization header is NOT set when in cloudflare CDN mode
			if r.Header.Get("Authorization") != "" {
				t.Errorf("Expected no Authorization header, got %q", r.Header.Get("Authorization"))
			}
			idx := RegistryIndex{
				SchemaVersion: "1.0",
				Addons:        []RegistryAddon{},
			}
			json.NewEncoder(w).Encode(idx)
			return
		}

		w.WriteHeader(http.StatusNotFound)
	}))
	defer ts.Close()

	os.Setenv("MUNDUS_REGISTRY_URL", ts.URL+"/addons")
	defer os.Unsetenv("MUNDUS_REGISTRY_URL")

	// Even with keyID and appKey provided, it should not authorize B2 since we are in cloudflare cdn mode
	p := NewMundusProvider("mock-key-id", "mock-app-key")
	_, err := p.Search("", domain.ProviderInfo{})
	if err != nil {
		t.Fatal(err)
	}

	if atomic.LoadInt32(&indexCalled) != 1 {
		t.Errorf("Expected index requests to be 1, got %d", indexCalled)
	}
	if atomic.LoadInt32(&authorizeCalled) != 0 {
		t.Errorf("Expected B2 authorize to not be called in cloudflare CDN mode, got %d", authorizeCalled)
	}
}

func TestMundusProvider_UpdateChecksAndCacheBypass(t *testing.T) {
	var cacheBypassIndex int32
	var cacheBypassManifest int32
	var cacheBypassArchive int32

	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		noCache := r.Header.Get("Cache-Control") == "no-cache" && r.Header.Get("Pragma") == "no-cache"
		switch r.URL.Path {
		case "/index.json":
			if noCache {
				atomic.AddInt32(&cacheBypassIndex, 1)
			}
			w.Header().Set("Content-Type", "application/json")
			json.NewEncoder(w).Encode(RegistryIndex{
				SchemaVersion: "1.0",
				Addons: []RegistryAddon{
					{
						ID:            "mundus-advisor",
						Name:          "Mundus Advisor",
						LatestVersion: "0.0.2",
						ManifestURL:   "mundus-advisor/manifest.json",
					},
					{
						ID:            "mundus-profiler",
						Name:          "Mundus Profiler",
						LatestVersion: "0.30.6",
						ManifestURL:   "mundus-profiler/manifest.json",
					},
				},
			})
		case "/mundus-advisor/manifest.json":
			if noCache {
				atomic.AddInt32(&cacheBypassManifest, 1)
			}
			w.Header().Set("Content-Type", "application/json")
			json.NewEncoder(w).Encode(RegistryAddonManifest{
				SchemaVersion: "1.0",
				ID:            "mundus-advisor",
				Name:          "Mundus Advisor",
				LatestVersion: "0.0.2",
				Versions: []RegistryVersionInfo{
					{
						Version:     "0.0.2",
						ReleaseDate: 1794800000,
						ManifestURL: "mundus-advisor/versions/0.0.2/manifest.json",
						ArchiveURL:  "mundus-advisor/versions/0.0.2/archive.zip",
					},
				},
			})
		case "/mundus-advisor/versions/0.0.2/manifest.json":
			w.Header().Set("Content-Type", "application/json")
			json.NewEncoder(w).Encode(RegistryVersionManifest{
				SchemaVersion: "1.0",
				AddonID:       "mundus-advisor",
				Version:       "0.0.2",
				ReleaseDate:   1794800000,
				ArchiveURL:    "mundus-advisor/versions/0.0.2/archive.zip",
			})
		case "/mundus-profiler/manifest.json":
			w.Header().Set("Content-Type", "application/json")
			json.NewEncoder(w).Encode(RegistryAddonManifest{
				SchemaVersion: "1.0",
				ID:            "mundus-profiler",
				Name:          "Mundus Profiler",
				LatestVersion: "0.30.6",
				Versions: []RegistryVersionInfo{
					{
						Version:     "0.30.6",
						ReleaseDate: 1794800000,
						ManifestURL: "mundus-profiler/versions/0.30.6/manifest.json",
						ArchiveURL:  "mundus-profiler/versions/0.30.6/archive.zip",
					},
				},
			})
		case "/mundus-advisor/versions/0.0.2/archive.zip":
			if noCache {
				atomic.AddInt32(&cacheBypassArchive, 1)
			}
			w.WriteHeader(http.StatusOK)
			_, _ = w.Write([]byte("zip-bytes"))
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer ts.Close()

	t.Setenv("MUNDUS_REGISTRY_URL", ts.URL)

	p := NewMundusProvider("", "")

	// Before ClearCache: edge-cache bypass headers must NOT be sent
	if _, err := p.client.FetchIndex(); err != nil {
		t.Fatalf("FetchIndex failed: %v", err)
	}
	if atomic.LoadInt32(&cacheBypassIndex) != 0 {
		t.Errorf("Expected 0 cache-bypass headers before ClearCache, got %d", cacheBypassIndex)
	}

	// After ClearCache: metadata fetches send no-cache headers once per endpoint, archives never do
	p.ClearCache()

	// Unprefixed slug and prefixed ID both resolve; duplicate is deduplicated; 0.30.6 vs v0.30.6 does not trigger update
	updates, err := p.GetUpdates([]domain.Addon{
		{Metadata: domain.AddonMetadata{ID: "mundus-advisor", Version: "0.0.1"}},
		{Metadata: domain.AddonMetadata{ID: "mundus:mundus-advisor", Version: "0.0.1"}},
		{Metadata: domain.AddonMetadata{ID: "mundus:mundus-profiler", Version: "v0.30.6"}},
	}, nil)
	if err != nil {
		t.Fatalf("GetUpdates failed: %v", err)
	}
	if len(updates) != 1 || updates[0].ID != "mundus:mundus-advisor" || updates[0].Version != "0.0.2" {
		t.Fatalf("Expected single update to mundus:mundus-advisor@0.0.2, got %+v", updates)
	}
	if atomic.LoadInt32(&cacheBypassIndex) != 1 {
		t.Errorf("Expected 1 cache-bypass index request after ClearCache, got %d", cacheBypassIndex)
	}
	if atomic.LoadInt32(&cacheBypassManifest) != 1 {
		t.Errorf("Expected 1 cache-bypass manifest request after ClearCache, got %d", cacheBypassManifest)
	}

	// Downloading an archive never sends no-cache
	if _, err := p.client.get("mundus-advisor/versions/0.0.2/archive.zip"); err != nil {
		t.Fatalf("archive fetch failed: %v", err)
	}
	if atomic.LoadInt32(&cacheBypassArchive) != 0 {
		t.Errorf("Expected no cache-bypass header on archive download, got %d", cacheBypassArchive)
	}

	// Downgrade check: local 0.1.0 must NOT report an update when remote is 0.0.2
	upDowngrade, err := p.CheckUpdate(domain.Addon{
		Metadata: domain.AddonMetadata{ID: "mundus:mundus-advisor", Version: "0.1.0"},
	})
	if err != nil {
		t.Fatalf("CheckUpdate failed: %v", err)
	}
	if upDowngrade != nil {
		t.Errorf("Expected nil update when installed (0.1.0) > remote (0.0.2), got %+v", upDowngrade)
	}

	// Normal upgrade check: local 0.0.1 reports update to 0.0.2
	p.ClearCache()
	upUpgrade, err := p.CheckUpdate(domain.Addon{
		Metadata: domain.AddonMetadata{ID: "mundus:mundus-advisor", Version: "0.0.1"},
	})
	if err != nil || upUpgrade == nil || upUpgrade.Version != "0.0.2" {
		t.Fatalf("Expected update to 0.0.2, got %+v, err=%v", upUpgrade, err)
	}
	if atomic.LoadInt32(&cacheBypassManifest) != 2 {
		t.Errorf("Expected second cache-bypass manifest request after second ClearCache, got %d", cacheBypassManifest)
	}
}
