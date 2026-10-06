package esoui

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/provider"
)

func TestToAddonMetadata(t *testing.T) {
	apiAddon := APIAddon{
		UIID:          "12345",
		UIName:        "|cFF0000Test Addon|r",
		UIAuthorName:  "AuthorName",
		UIVersion:     "1.0.0",
		UIDescription: "Test Description",
		UICategory:    "Utilities",
		UIDownload:    "https://cdn.example.com/file.zip",
		UIFileInfoURL: "https://www.esoui.com/downloads/info12345-TestAddon",
		UIChangeLog:   "None", // should become empty
		UIDate:        1617264000,
	}

	meta := apiAddon.ToAddonMetadata()

	if meta.ID != "12345" {
		t.Errorf("Expected ID '12345', got %q", meta.ID)
	}
	if meta.Name != "Test Addon" { // CleanString should strip ESO color codes
		t.Errorf("Expected Name 'Test Addon', got %q", meta.Name)
	}
	if meta.ChangeLog != "" {
		t.Errorf("Expected empty ChangeLog, got %q", meta.ChangeLog)
	}
	if meta.URL != "https://www.esoui.com/downloads/info12345-TestAddon.html" {
		t.Errorf("Expected URL ending in .html, got %q", meta.URL)
	}
	if meta.ChangeLogURL != "https://www.esoui.com/downloads/info12345-TestAddon.html#changelog" {
		t.Errorf("Expected ChangeLogURL, got %q", meta.ChangeLogURL)
	}
	if meta.LastUpdated != 1617264000 {
		t.Errorf("Expected LastUpdated 1617264000, got %d", meta.LastUpdated)
	}

	// Test fallback URL generation when UIFileInfoURL is empty
	apiAddon2 := APIAddon{
		UIID: "999",
	}
	meta2 := apiAddon2.ToAddonMetadata()
	if meta2.URL != "https://www.esoui.com/downloads/info999.html" {
		t.Errorf("Expected fallback URL, got %q", meta2.URL)
	}
}

func TestClient_GetFileList_And_Caching(t *testing.T) {
	// Setup custom home dir/config dir for cache path testing
	tmpDir, err := os.MkdirTemp("", "mundus_client_test")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	// Override config dir using environment variable or custom config
	t.Setenv("USERPROFILE", tmpDir) // Windows
	t.Setenv("HOME", tmpDir)        // Unix
	t.Setenv("AppData", tmpDir)     // Added for Windows os.UserConfigDir() compatibility

	addons := []APIAddon{
		{UIID: "1", UIName: "Addon One", UIVersion: "1.0"},
		{UIID: "2", UIName: "Addon Two", UIVersion: "2.0"},
	}
	responseBytes, _ := json.Marshal(addons)

	var requestCount int
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		requestCount++
		if r.URL.Path != APIFileListEndpoint {
			w.WriteHeader(http.StatusNotFound)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.Write(responseBytes)
	}))
	defer server.Close()

	// Override BaseAPIURL
	oldBaseURL := BaseAPIURL
	BaseAPIURL = server.URL
	defer func() { BaseAPIURL = oldBaseURL }()

	client := NewClient()
	client.ClearCache()

	// 1. First fetch (calls server, caches in memory/disk)
	list, err := client.GetFileList()
	if err != nil {
		t.Fatalf("GetFileList failed: %v", err)
	}
	if len(list) != 2 {
		t.Errorf("Expected 2 addons, got %d", len(list))
	}
	if requestCount != 1 {
		t.Errorf("Expected 1 request to server, got %d", requestCount)
	}

	// Verify it wrote to disk under the new path
	cachePath := getCachePath()
	if !strings.Contains(cachePath, filepath.Join("Mundus", "providers", "esoui", "cache")) {
		t.Errorf("Expected cache path to contain new directory structure, got %q", cachePath)
	}
	if _, err := os.Stat(cachePath); os.IsNotExist(err) {
		t.Errorf("Expected cache file %q to be created on disk, but it was not", cachePath)
	}

	// 2. Second fetch (should use memory cache, no server call)
	list2, err := client.GetFileList()
	if err != nil {
		t.Fatalf("GetFileList failed: %v", err)
	}
	if len(list2) != 2 {
		t.Errorf("Expected 2 addons, got %d", len(list2))
	}
	if requestCount != 1 {
		t.Errorf("Expected memory cache to be used (request count still 1), got %d", requestCount)
	}

	// 3. Clear memory cache, fetch again (should load from disk cache, no server call)
	globalFileList = nil
	list3, err := client.GetFileList()
	if err != nil {
		t.Fatalf("GetFileList failed: %v", err)
	}
	if len(list3) != 2 {
		t.Errorf("Expected 2 addons, got %d", len(list3))
	}
	if requestCount != 1 {
		t.Errorf("Expected disk cache to be used (request count still 1), got %d", requestCount)
	}

	// 4. Force clear memory + disk caches, verify it hits server
	client.ClearCache()
	cachePath = getCachePath()
	os.Remove(cachePath)

	list4, err := client.GetFileList()
	if err != nil {
		t.Fatalf("GetFileList failed: %v", err)
	}
	if len(list4) != 2 {
		t.Errorf("Expected 2 addons, got %d", len(list4))
	}
	if requestCount != 2 {
		t.Errorf("Expected new server request after clearing cache, request count = %d, want 2", requestCount)
	}
}

func TestClient_GetDetails(t *testing.T) {
	addon := APIAddon{UIID: "123", UIName: "Details Addon", UIChangeLog: "Changelog text"}
	responseBytes, _ := json.Marshal([]APIAddon{addon})

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		expectedPath := fmt.Sprintf("%s/123.json", APIFileDetailsEndpoint)
		if r.URL.Path != expectedPath {
			w.WriteHeader(http.StatusNotFound)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.Write(responseBytes)
	}))
	defer server.Close()

	oldBaseURL := BaseAPIURL
	BaseAPIURL = server.URL
	defer func() { BaseAPIURL = oldBaseURL }()

	client := NewClient()
	client.ClearCache()

	// Test found
	details, err := client.GetDetails("123")
	if err != nil {
		t.Fatalf("GetDetails failed: %v", err)
	}
	if details.UIName != "Details Addon" {
		t.Errorf("Expected 'Details Addon', got %q", details.UIName)
	}

	// Test 404
	_, err = client.GetDetails("456")
	if err == nil {
		t.Errorf("Expected error for non-existent addon Details")
	}
}

func TestClient_Download(t *testing.T) {
	client := NewClient()
	client.ClearCache()

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == fmt.Sprintf("%s/123.json", APIFileDetailsEndpoint) {
			addon := APIAddon{UIID: "123", UIDownload: fmt.Sprintf("http://%s/download/123.zip", r.Host)}
			responseBytes, _ := json.Marshal([]APIAddon{addon})
			w.Write(responseBytes)
			return
		}
		if r.URL.Path == "/download/123.zip" {
			w.Write([]byte("mock-zip-bytes"))
			return
		}
		w.WriteHeader(http.StatusNotFound)
	}))
	defer server.Close()

	oldBaseURL := BaseAPIURL
	BaseAPIURL = server.URL
	defer func() { BaseAPIURL = oldBaseURL }()

	// client is initialized at top

	zipBytes, err := client.Download("123")
	if err != nil {
		t.Fatalf("Download failed: %v", err)
	}
	if string(zipBytes) != "mock-zip-bytes" {
		t.Errorf("Expected 'mock-zip-bytes', got %q", string(zipBytes))
	}
}

func TestClient_Search(t *testing.T) {
	// Initialize memory cache
	globalFileList = []APIAddon{
		{UIID: "1", UIName: "Combat Metronome"},
		{UIID: "2", UIName: "Action Durations"},
	}
	lastFetch = time.Now()

	client := NewClient()
	results, err := client.Search("Combat")
	if err != nil {
		t.Fatalf("Search failed: %v", err)
	}

	if len(results) != 1 || results[0].UIID != "1" {
		t.Errorf("Expected only 'Combat Metronome', got %v", results)
	}
}

func TestESOUIProvider(t *testing.T) {
	// We will use the memory cache to test the Provider's wrapper functions without actual HTTP requests
	globalFileList = []APIAddon{
		{UIID: "1", UIName: "Addon A", UIVersion: "1.0.0", UIDownload: "http://example.com/a.zip"},
		{UIID: "2", UIName: "Addon B", UIVersion: "2.1.0", UIDownload: "http://example.com/b.zip"},
	}
	lastFetch = time.Now()

	provider := NewESOUIProvider()

	if provider.Name() != "esoui" {
		t.Errorf("Expected Name 'esoui', got %q", provider.Name())
	}

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == fmt.Sprintf("%s/1.json", APIFileDetailsEndpoint) {
			w.Write([]byte(`[{"UIID":"1", "UIName":"Addon A", "UIVersion":"1.0.0"}]`))
			return
		}
		w.WriteHeader(http.StatusNotFound)
	}))
	defer server.Close()
	oldBaseURL := BaseAPIURL
	BaseAPIURL = server.URL
	defer func() { BaseAPIURL = oldBaseURL }()

	// 1. Search
	searchRes, err := provider.Search("Addon", domain.ProviderInfo{})
	if err != nil {
		t.Fatalf("Provider Search failed: %v", err)
	}
	if len(searchRes) != 2 {
		t.Errorf("Expected 2 search results, got %d", len(searchRes))
	}

	// 2. GetAddon (hits filedetails API)
	addonMeta, err := provider.GetAddon("1")
	if err != nil {
		t.Fatalf("Provider GetAddon failed: %v", err)
	}
	if addonMeta.Name != "Addon A" {
		t.Errorf("Expected 'Addon A', got %q", addonMeta.Name)
	}

	// 3. GetCatalog
	catalog, err := provider.GetCatalog(domain.ProviderInfo{})
	if err != nil {
		t.Fatalf("GetCatalog failed: %v", err)
	}
	if len(catalog) != 2 {
		t.Errorf("Expected 2 catalog entries, got %d", len(catalog))
	}

	// 4. CheckUpdate & GetUpdates
	installed := []domain.Addon{
		{Metadata: domain.AddonMetadata{ID: "1", Version: "0.9.0", Name: "Addon A"}}, // needs update
		{Metadata: domain.AddonMetadata{ID: "2", Version: "2.1.0", Name: "Addon B"}}, // up to date
		{Metadata: domain.AddonMetadata{ID: "", Name: "Unmanaged"}},                  // unmanaged
	}

	// CheckUpdate
	up, err := provider.CheckUpdate(installed[0])
	if err != nil || up == nil {
		t.Errorf("Expected update for Addon A, got %v, error: %v", up, err)
	} else if up.Version != "1.0.0" {
		t.Errorf("Expected remote version '1.0.0', got %q", up.Version)
	}

	up2, err := provider.CheckUpdate(installed[1])
	if err != nil || up2 != nil {
		t.Errorf("Expected no update for Addon B, got %v, error: %v", up2, err)
	}

	// GetUpdates (bulk)
	updates, err := provider.GetUpdates(installed, nil)
	if err != nil {
		t.Fatalf("GetUpdates failed: %v", err)
	}
	if len(updates) != 1 || updates[0].ID != "1" {
		t.Errorf("Expected updates list with ID '1', got %v", updates)
	}
}

func TestESOUIProvider_GetChangeLog_And_Fallback_GetAddon(t *testing.T) {
	// Provider functions that trigger GetDetails
	provider := NewESOUIProvider()
	provider.ClearCache()

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/filelist.json" {
			// Fail filelist fetch to force fallback to GetDetails in GetAddon
			w.WriteHeader(http.StatusInternalServerError)
			return
		}
		if r.URL.Path == fmt.Sprintf("%s/123.json", APIFileDetailsEndpoint) {
			addon := APIAddon{UIID: "123", UIName: "Details Addon", UIChangeLog: "Changelog content"}
			responseBytes, _ := json.Marshal([]APIAddon{addon})
			w.Write(responseBytes)
			return
		}
		w.WriteHeader(http.StatusNotFound)
	}))
	defer server.Close()

	oldBaseURL := BaseAPIURL
	BaseAPIURL = server.URL
	defer func() { BaseAPIURL = oldBaseURL }()

	// provider is initialized at top

	// 1. GetChangeLog
	cl, err := provider.GetChangeLog("123")
	if err != nil {
		t.Fatalf("GetChangeLog failed: %v", err)
	}
	if cl != "Changelog content" {
		t.Errorf("Expected 'Changelog content', got %q", cl)
	}

	// 2. GetAddon fallback (filelist fails, details API succeeds)
	meta, err := provider.GetAddon("123")
	if err != nil {
		t.Fatalf("GetAddon fallback failed: %v", err)
	}
	if meta.Name != "Details Addon" {
		t.Errorf("Expected 'Details Addon', got %q", meta.Name)
	}
}

func TestClient_GetFileList_JsonError(t *testing.T) {
	tmpDir := t.TempDir()
	t.Setenv("HOME", tmpDir)
	t.Setenv("USERPROFILE", tmpDir)
	t.Setenv("AppData", tmpDir) // Added for Windows os.UserConfigDir() compatibility

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte("invalid-json"))
	}))
	defer server.Close()

	oldBaseURL := BaseAPIURL
	BaseAPIURL = server.URL
	defer func() { BaseAPIURL = oldBaseURL }()

	client := NewClient()
	client.ClearCache()

	_, err := client.GetFileList()
	if err == nil {
		t.Error("Expected error parsing invalid filelist JSON, got nil")
	}
}

func TestClient_GetDetails_Errors(t *testing.T) {
	client := NewClient()
	client.ClearCache()

	// 1. Server returns invalid JSON
	server1 := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte("invalid-json"))
	}))
	defer server1.Close()

	oldBaseURL := BaseAPIURL
	BaseAPIURL = server1.URL
	_, err := client.GetDetails("123")
	if err == nil {
		t.Error("Expected JSON unmarshal error, got nil")
	}

	// 2. Server returns empty array
	server2 := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte("[]"))
	}))
	defer server2.Close()

	BaseAPIURL = server2.URL
	_, err = client.GetDetails("123")
	if err == nil {
		t.Error("Expected error for empty details array, got nil")
	}

	// Restore base URL
	BaseAPIURL = oldBaseURL
}

func TestClient_Download_Errors(t *testing.T) {
	client := NewClient()
	client.ClearCache()

	// 1. Details endpoint returns addon with no download URL
	server1 := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		addon := APIAddon{UIID: "123", UIDownload: ""}
		responseBytes, _ := json.Marshal([]APIAddon{addon})
		w.Write(responseBytes)
	}))
	defer server1.Close()

	oldBaseURL := BaseAPIURL
	BaseAPIURL = server1.URL
	_, err := client.Download("123")
	if err == nil || !reflect.ValueOf(err).IsValid() {
		t.Error("Expected error for empty download URL, got nil")
	}

	// 2. Download CDN request fails with non-200 status
	server2 := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == fmt.Sprintf("%s/123.json", APIFileDetailsEndpoint) {
			addon := APIAddon{UIID: "123", UIDownload: fmt.Sprintf("http://%s/fail.zip", r.Host)}
			responseBytes, _ := json.Marshal([]APIAddon{addon})
			w.Write(responseBytes)
			return
		}
		w.WriteHeader(http.StatusInternalServerError)
	}))
	defer server2.Close()

	BaseAPIURL = server2.URL
	_, err = client.Download("123")
	if err == nil {
		t.Error("Expected error when CDN returns 500, got nil")
	}

	// Restore BaseAPIURL
	BaseAPIURL = oldBaseURL
}

func TestClient_IsDetailsStale(t *testing.T) {
	client := NewClient()
	client.ClearCache()

	// Mock file list with version 1.100.09 for addon 1881
	globalFileList = []APIAddon{
		{UIID: "1881", UIVersion: "1.100.09"},
	}
	lastFetch = time.Now()

	// 1. Cached version is 1.100.08 (stale)
	cachedStale := &APIAddon{UIID: "1881", UIVersion: "1.100.08"}
	if !client.isDetailsStale(cachedStale) {
		t.Error("Expected isDetailsStale to return true for older version 1.100.08")
	}

	// 2. Cached version is 1.100.09 (not stale)
	cachedCurrent := &APIAddon{UIID: "1881", UIVersion: "1.100.09"}
	if client.isDetailsStale(cachedCurrent) {
		t.Error("Expected isDetailsStale to return false for identical version 1.100.09")
	}

	// Clean up global state
	client.ClearCache()
}

func TestClient_LegacyCacheCleanup(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "mundus_legacy_cleanup_test")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	t.Setenv("USERPROFILE", tmpDir)
	t.Setenv("HOME", tmpDir)
	t.Setenv("XDG_CONFIG_HOME", tmpDir)
	t.Setenv("AppData", tmpDir) // Added for Windows os.UserConfigDir() compatibility

	// Pre-create the legacy cache directory and files
	configDir, err := os.UserConfigDir()
	if err != nil {
		t.Fatal(err)
	}
	legacyDir := filepath.Join(configDir, "mundus")
	err = os.MkdirAll(filepath.Join(legacyDir, "details"), 0755)
	if err != nil {
		t.Fatal(err)
	}

	err = os.WriteFile(filepath.Join(legacyDir, "filelist.json"), []byte("[]"), 0644)
	if err != nil {
		t.Fatal(err)
	}
	err = os.WriteFile(filepath.Join(legacyDir, "categorylist.json"), []byte("[]"), 0644)
	if err != nil {
		t.Fatal(err)
	}
	err = os.WriteFile(filepath.Join(legacyDir, "details", "123.json"), []byte("{}"), 0644)
	if err != nil {
		t.Fatal(err)
	}

	// Verify legacy files exist
	if _, err := os.Stat(filepath.Join(legacyDir, "filelist.json")); os.IsNotExist(err) {
		t.Fatal("Expected legacy cache file to exist before cleanup")
	}

	// Initialize new client (should trigger cleanup)
	_ = NewClient()

	// Verify legacy files and directory are deleted
	if _, err := os.Stat(filepath.Join(legacyDir, "filelist.json")); !os.IsNotExist(err) {
		t.Error("Expected legacy filelist.json to be deleted")
	}
	if _, err := os.Stat(legacyDir); !os.IsNotExist(err) {
		t.Error("Expected legacy directory to be deleted")
	}
}

func TestClient_GetScreenshots(t *testing.T) {
	mockHTML := `
<html>
<body>
  <div class="TabTab" id="tabB0">
    <div class="fileinfo-pics">
      <div style="padding-top:5px">
        <div><a href="//cdn-eso.mmoui.com/preview/pvw11408.png" class="lightbox" rel="filepics" title="Main Screenshot"><img src="//cdn-eso.mmoui.com/preview/pvw11408_thumb.png" alt="" /></a></div>
        <div><a href="//cdn-eso.mmoui.com/preview/pvw11409.png" class="lightbox" rel="filepics" title="Boss Helper" style="display:none"><img src="//cdn-eso.mmoui.com/preview/pvw11409_thumb.png" alt="" /></a></div>
        <a href="//cdn-eso.mmoui.com/preview/pvw11408.png" class="lightbox" rel="filepics">View 2 Screenshots</a>
      </div>
    </div>
  </div>
</body>
</html>
`

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		expectedPath := fmt.Sprintf("/downloads/info123.html")
		if r.URL.Path != expectedPath {
			w.WriteHeader(http.StatusNotFound)
			return
		}
		w.Header().Set("Content-Type", "text/html")
		w.Write([]byte(mockHTML))
	}))
	defer server.Close()

	oldBaseURL := BaseURL
	BaseURL = server.URL
	defer func() { BaseURL = oldBaseURL }()

	client := NewClient()
	client.ClearCache()

	// Ensure screenshots cache directory is clean
	os.RemoveAll(filepath.Join(provider.GetProviderCacheDir("esoui"), "screenshots"))

	screenshots, err := client.GetScreenshots("123")
	if err != nil {
		t.Fatalf("GetScreenshots failed: %v", err)
	}

	if len(screenshots) != 2 {
		t.Fatalf("Expected 2 screenshots, got %d", len(screenshots))
	}

	if screenshots[0].URL != "https://cdn-eso.mmoui.com/preview/pvw11408.png" {
		t.Errorf("Expected URL 'https://cdn-eso.mmoui.com/preview/pvw11408.png', got %q", screenshots[0].URL)
	}

	if screenshots[0].ThumbnailURL != "https://cdn-eso.mmoui.com/preview/pvw11408_thumb.png" {
		t.Errorf("Expected ThumbnailURL 'https://cdn-eso.mmoui.com/preview/pvw11408_thumb.png', got %q", screenshots[0].ThumbnailURL)
	}

	if screenshots[0].Title != "Main Screenshot" {
		t.Errorf("Expected Title 'Main Screenshot', got %q", screenshots[0].Title)
	}

	if screenshots[1].Title != "Boss Helper" {
		t.Errorf("Expected Title 'Boss Helper', got %q", screenshots[1].Title)
	}

	// Verify caching on disk
	cachedFile := getScreenshotsCachePath("123")
	if _, err := os.Stat(cachedFile); os.IsNotExist(err) {
		t.Error("Expected screenshots cache file to exist on disk")
	}

	// Verify cached read
	cachedScreenshots, err := client.GetScreenshots("123")
	if err != nil {
		t.Fatalf("GetScreenshots from cache failed: %v", err)
	}
	if len(cachedScreenshots) != 2 {
		t.Errorf("Expected 2 cached screenshots, got %d", len(cachedScreenshots))
	}
}

func TestIntegration_GetScreenshotsReal(t *testing.T) {
	client := NewClient()
	// Clear the cache for 3354 to force real fetch
	os.Remove(getScreenshotsCachePath("3354"))

	screenshots, err := client.GetScreenshots("3354")
	if err != nil {
		t.Fatalf("Real GetScreenshots failed: %v", err)
	}
	t.Logf("Found %d screenshots", len(screenshots))
	for i, s := range screenshots {
		t.Logf("Screenshot %d: URL=%s, Thumb=%s, Title=%s", i, s.URL, s.ThumbnailURL, s.Title)
	}
	if len(screenshots) == 0 {
		t.Error("Expected to find screenshots for addon 3354, but got 0")
	}
}
