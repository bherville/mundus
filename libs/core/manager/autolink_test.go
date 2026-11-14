package manager

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/provider/esoui"
	"gitlab.com/bherville/mundus/libs/core/store"
)

func TestNormalizeTokens(t *testing.T) {
	tests := []struct {
		input    string
		expected []string
	}{
		{"Hello World", []string{"hello", "world"}},
		{"LibAddonMenu-2.0", []string{"libaddonmenu", "2", "0"}},
		{"CombatMetronome!", []string{"combatmetronome"}},
		{"Addons and Libraries", []string{"addon", "and", "librarie"}}, // naive plural stripping "s" -> ""
		{"", nil},
	}

	for _, tc := range tests {
		got := normalizeTokens(tc.input)
		if len(got) != len(tc.expected) {
			t.Errorf("normalizeTokens(%q) = %v, want %v", tc.input, got, tc.expected)
			continue
		}
		for i := range got {
			if got[i] != tc.expected[i] {
				t.Errorf("normalizeTokens(%q)[%d] = %q, want %q", tc.input, i, got[i], tc.expected[i])
			}
		}
	}
}

func TestGetFuzzyMatchRatio(t *testing.T) {
	tests := []struct {
		s1       string
		s2       string
		expected float64
	}{
		{"Combat Metronome", "Combat Metronome", 1.0},
		{"Combat Metronome", "Metronome Combat", 1.0},
		{"Combat Metronome", "Combat", 0.666}, // precision/recall harmonic mean
		{"Combat Metronome", "Action Durations", 0.0},
		{"", "Combat", 0.0},
	}

	for _, tc := range tests {
		got := getFuzzyMatchRatio(tc.s1, tc.s2)
		// check within 0.01 tolerance
		diff := got - tc.expected
		if diff < 0 {
			diff = -diff
		}
		if diff > 0.01 {
			t.Errorf("getFuzzyMatchRatio(%q, %q) = %f, want %f", tc.s1, tc.s2, got, tc.expected)
		}
	}
}

func TestSplitCamelCase(t *testing.T) {
	tests := []struct {
		input    string
		expected string
	}{
		{"CombatMetronome", "Combat Metronome"},
		{"LibAddonMenu", "Lib Addon Menu"},
		{"lowercase", "lowercase"},
		{"UPPERCASE", "UPPERCASE"},
		{"SplitMeNow", "Split Me Now"},
	}

	for _, tc := range tests {
		got := splitCamelCase(tc.input)
		if got != tc.expected {
			t.Errorf("splitCamelCase(%q) = %q, want %q", tc.input, got, tc.expected)
		}
	}
}

func TestCleanAndGenerateQueries(t *testing.T) {
	tests := []struct {
		title    string
		version  string
		expected []string
	}{
		{"Combat Metronome [v1.0]", "1.0", []string{"Combat Metronome [v1.0]", "Combat Metronome  v1.0 ", "Combat Metronome [v]"}},
		{"Simple Title", "", []string{"Simple Title"}},
		{"My Addon by Brad", "", []string{"My Addon by Brad", "My Addon   Brad"}},
	}

	for _, tc := range tests {
		got := cleanAndGenerateQueries(tc.title, tc.version)
		if len(got) == 0 {
			t.Errorf("cleanAndGenerateQueries(%q, %q) returned empty slice", tc.title, tc.version)
		}
		// Just verify the first generated query is always the original title
		if got[0] != tc.title {
			t.Errorf("cleanAndGenerateQueries(%q, %q)[0] = %q, want %q", tc.title, tc.version, got[0], tc.title)
		}
	}
}

type MockLocalStorerForAutolink struct {
	store.LocalStorer
	cfg           store.Config
	addons        []domain.Addon
	lastMeta      domain.AddonMetadata
	writeErr      error
	removedID     string
	installCalled bool
}

func (m *MockLocalStorerForAutolink) GetConfig() (store.Config, error) {
	return m.cfg, nil
}

func (m *MockLocalStorerForAutolink) ListInstalled() ([]domain.Addon, error) {
	return m.addons, nil
}

func (m *MockLocalStorerForAutolink) UpdateAddonMetadata(addon domain.Addon) error {
	m.lastMeta = addon.Metadata
	return m.writeErr
}

func (m *MockLocalStorerForAutolink) Remove(id string) error {
	m.removedID = id
	return nil
}

func (m *MockLocalStorerForAutolink) Install(metadata domain.AddonMetadata, archiveBytes []byte) error {
	m.installCalled = true
	return nil
}

type MockAddonProviderForAutolink struct {
	lastID        string
	meta          domain.AddonMetadata
	err           error
	downloadBytes []byte
	searchQuery   string
	searchResults []domain.AddonMetadata
	updates       []domain.AddonMetadata
	categories    []domain.Category
}

func (m *MockAddonProviderForAutolink) Name() string { return "mock" }
func (m *MockAddonProviderForAutolink) GetProviders() []domain.ProviderInfo {
	return []domain.ProviderInfo{{ID: "mock", Name: "Mock Provider"}}
}
func (m *MockAddonProviderForAutolink) Search(query string, provider domain.ProviderInfo) ([]domain.AddonMetadata, error) {
	m.searchQuery = query
	return m.searchResults, m.err
}
func (m *MockAddonProviderForAutolink) GetAddon(id string) (domain.AddonMetadata, error) {
	m.lastID = id
	return m.meta, m.err
}
func (m *MockAddonProviderForAutolink) Download(id string) ([]byte, error) {
	m.lastID = id
	return m.downloadBytes, m.err
}
func (m *MockAddonProviderForAutolink) GetUpdates(installed []domain.Addon, onProgress func(current, total int, name string)) ([]domain.AddonMetadata, error) {
	return m.updates, m.err
}
func (m *MockAddonProviderForAutolink) CheckUpdate(local domain.Addon) (*domain.AddonMetadata, error) {
	if len(m.updates) > 0 {
		return &m.updates[0], nil
	}
	return nil, nil
}
func (m *MockAddonProviderForAutolink) GetChangeLog(id string) (string, error) {
	return "Mock Changelog", m.err
}
func (m *MockAddonProviderForAutolink) ClearCache() {}
func (m *MockAddonProviderForAutolink) GetCatalog(provider domain.ProviderInfo) ([]domain.AddonMetadata, error) {
	return nil, nil
}
func (m *MockAddonProviderForAutolink) GetCategories(provider domain.ProviderInfo) ([]domain.Category, error) {
	if m.categories != nil {
		return m.categories, m.err
	}
	return nil, m.err
}

func TestLinkUnmanagedAddon(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "mundus_autolink_test")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	addonDir := filepath.Join(tmpDir, "AddOns")
	os.MkdirAll(filepath.Join(addonDir, "MyAddon"), 0755)

	st := &MockLocalStorerForAutolink{
		cfg: store.Config{
			AddonPath: addonDir,
		},
		addons: []domain.Addon{
			{
				InstalledPath: filepath.Join(addonDir, "MyAddon"),
				Status:        domain.StatusUnmanaged,
				Metadata: domain.AddonMetadata{
					Name: "MyAddon",
				},
			},
		},
	}

	prov := &MockAddonProviderForAutolink{
		meta: domain.AddonMetadata{
			ID:     "123",
			Name:   "My Addon Online",
			Author: "Brad",
		},
	}

	mgr := New(prov, st)

	err = mgr.LinkUnmanagedAddon("MyAddon", "info123")
	if err != nil {
		t.Fatalf("LinkUnmanagedAddon failed: %v", err)
	}

	if prov.lastID != "123" {
		t.Errorf("Expected provider to be queried for ID '123', got %q", prov.lastID)
	}

	// Verify mundus.json was written
	metaPath := filepath.Join(addonDir, "MyAddon", "mundus.json")
	if _, err := os.Stat(metaPath); os.IsNotExist(err) {
		t.Error("Expected mundus.json to be written, but it does not exist")
	}
}

func TestLinkUnmanagedWithConflict(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "mundus_conflict_test")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	addonDir := filepath.Join(tmpDir, "AddOns")
	os.MkdirAll(filepath.Join(addonDir, "MyAddon"), 0755)

	st := &MockLocalStorerForAutolink{
		cfg: store.Config{
			AddonPath: addonDir,
		},
	}
	mgr := New(nil, st)

	matches := []esoui.APIAddon{
		{UIID: "1", UIName: "Match A", UIAuthorName: "Author A", UICategory: "10"},
		{UIID: "2", UIName: "Match B", UIAuthorName: "Author B", UICategory: "20"},
	}

	err = mgr.LinkUnmanagedWithConflict("MyAddon", "MyAddon", matches)
	if err != nil {
		t.Fatalf("LinkUnmanagedWithConflict failed: %v", err)
	}

	// Verify mundus.json was written and has conflicts
	metaPath := filepath.Join(addonDir, "MyAddon", "mundus.json")
	data, err := os.ReadFile(metaPath)
	if err != nil {
		t.Fatalf("Failed to read mundus.json: %v", err)
	}

	var meta domain.AddonMetadata
	if err := json.Unmarshal(data, &meta); err != nil {
		t.Fatalf("Failed to unmarshal mundus.json: %v", err)
	}

	if !meta.HasConflict {
		t.Error("Expected HasConflict to be true")
	}
	if len(meta.Conflicts) != 2 {
		t.Errorf("Expected 2 conflicts, got %d", len(meta.Conflicts))
	}
}

func TestAutoLinkUnmanaged_Empty(t *testing.T) {
	st := &MockLocalStorerForAutolink{
		addons: []domain.Addon{}, // No unmanaged addons
	}
	mgr := New(nil, st)
	resolved, err := mgr.AutoLinkUnmanaged(context.Background(), 1, 10, func(string) {})
	if err != nil {
		t.Fatalf("AutoLinkUnmanaged failed: %v", err)
	}
	if resolved != 0 {
		t.Errorf("Expected 0 resolved addons, got %d", resolved)
	}
}

func TestManager_Remove(t *testing.T) {
	st := &MockLocalStorerForAutolink{}
	mgr := New(nil, st)

	err := mgr.Remove("123", false)
	if err != nil {
		t.Fatalf("Remove failed: %v", err)
	}
	if st.removedID != "123" {
		t.Errorf("Expected removed ID '123', got %q", st.removedID)
	}
}

func TestManager_Search(t *testing.T) {
	prov := &MockAddonProviderForAutolink{
		searchResults: []domain.AddonMetadata{{ID: "1", Name: "Search Res"}},
	}
	mgr := New(prov, nil)

	res, err := mgr.Search("Query", domain.ProviderInfo{})
	if err != nil {
		t.Fatalf("Search failed: %v", err)
	}
	if len(res) != 1 || res[0].ID != "1" {
		t.Errorf("Expected result ID '1', got %v", res)
	}
	if prov.searchQuery != "Query" {
		t.Errorf("Expected search query 'Query', got %q", prov.searchQuery)
	}
}

func TestManager_GetDependencyGraph(t *testing.T) {
	st := &MockLocalStorerForAutolink{
		addons: []domain.Addon{
			{
				InstalledPath: "/AddOns/AddonA",
				Status:        domain.StatusInstalled,
				Metadata: domain.AddonMetadata{
					Name:         "AddonA",
					Dependencies: []string{"LibMenu-1.0"},
				},
			},
			{
				InstalledPath: "/AddOns/LibMenu",
				Status:        domain.StatusInstalled,
				Metadata: domain.AddonMetadata{
					Name: "LibMenu",
				},
			},
		},
	}
	mgr := New(nil, st)

	graph, err := mgr.GetDependencyGraph()
	if err != nil {
		t.Fatalf("GetDependencyGraph failed: %v", err)
	}

	nodeA, ok := graph.Nodes["AddonA"]
	if !ok {
		t.Fatal("Expected AddonA in graph nodes")
	}
	if len(nodeA.DependencyDirs) != 1 || nodeA.DependencyDirs[0] != "LibMenu-1.0" {
		t.Errorf("Expected dependency 'LibMenu-1.0', got %v", nodeA.DependencyDirs)
	}

	nodeL, ok := graph.Nodes["LibMenu"]
	if !ok {
		t.Fatal("Expected LibMenu in graph nodes")
	}
	if len(nodeL.DependentDirs) != 1 || nodeL.DependentDirs[0] != "AddonA" {
		t.Errorf("Expected dependent 'AddonA', got %v", nodeL.DependentDirs)
	}
}

func TestManager_CheckUpdates(t *testing.T) {
	prov := &MockAddonProviderForAutolink{
		updates: []domain.AddonMetadata{{ID: "1", Name: "AddonA Update"}},
	}
	st := &MockLocalStorerForAutolink{
		addons: []domain.Addon{{Metadata: domain.AddonMetadata{ID: "1", Name: "AddonA"}}},
	}
	mgr := New(prov, st)

	updates, err := mgr.CheckUpdates(nil)
	if err != nil {
		t.Fatalf("CheckUpdates failed: %v", err)
	}
	if len(updates) != 1 || updates[0].ID != "1" {
		t.Errorf("Expected 1 update for ID '1', got %v", updates)
	}
}

func TestManager_GetChangeLog(t *testing.T) {
	prov := &MockAddonProviderForAutolink{}
	mgr := New(prov, nil)

	cl, err := mgr.GetChangeLog("123")
	if err != nil {
		t.Fatalf("GetChangeLog failed: %v", err)
	}
	if cl != "Mock Changelog" {
		t.Errorf("Expected 'Mock Changelog', got %q", cl)
	}
}

func TestManager_GetAddonDependencies(t *testing.T) {
	// Construct a mock zip with manifest files inside it
	manifestContent := "## Title: MyAddon\n## DependsOn: LibAddonMenu-2.0 LibCInteraction\n"
	zipBytes := createMockZip(map[string]string{
		"MyAddon/MyAddon.txt": manifestContent,
		// Bundled directory (should be excluded as it is a top-level folder in the ZIP)
		"LibCInteraction/LibCInteraction.txt": "## Title: LibCInteraction\n",
	})

	prov := &MockAddonProviderForAutolink{
		downloadBytes: zipBytes,
	}
	mgr := New(prov, nil)

	deps, err := mgr.GetAddonDependencies("123")
	if err != nil {
		t.Fatalf("GetAddonDependencies failed: %v", err)
	}

	// LibCInteraction is bundled (inside MyAddon/LibCInteraction), so it must be filtered out.
	// Only LibAddonMenu-2.0 should survive.
	if len(deps) != 1 || deps[0] != "LibAddonMenu-2.0" {
		t.Errorf("Expected dependencies ['LibAddonMenu-2.0'], got %v", deps)
	}
}

func TestManager_GetAddonDetails(t *testing.T) {
	manifestContent := "## Title: MyAddon\n## DependsOn: LibAddonMenu-2.0\n"
	zipBytes := createMockZip(map[string]string{
		"MyAddon/MyAddon.txt": manifestContent,
	})

	prov := &MockAddonProviderForAutolink{
		meta: domain.AddonMetadata{
			ID:   "123",
			Name: "MyAddon Online",
		},
		downloadBytes: zipBytes,
	}
	mgr := New(prov, nil)

	details, err := mgr.GetAddonDetails("123")
	if err != nil {
		t.Fatalf("GetAddonDetails failed: %v", err)
	}

	if details.ID != "123" {
		t.Errorf("Expected ID '123', got %q", details.ID)
	}
	if len(details.Dependencies) != 1 || details.Dependencies[0] != "LibAddonMenu-2.0" {
		t.Errorf("Expected dependencies ['LibAddonMenu-2.0'], got %v", details.Dependencies)
	}
}

func TestManager_AnalyzeLoadImpact(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "mundus_load_impact")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	addonDir := filepath.Join(tmpDir, "AddOns")
	os.MkdirAll(filepath.Join(addonDir, "MyAddon"), 0755)
	os.WriteFile(filepath.Join(addonDir, "MyAddon", "MyAddon.lua"), []byte("local a = 1"), 0644)

	// Create profiler file
	svDir := filepath.Join(tmpDir, "SavedVariables")
	os.MkdirAll(svDir, 0755)
	os.WriteFile(filepath.Join(svDir, "!MundusProfiler.lua"), []byte(`["MyAddon"] = 120`), 0644)
	os.WriteFile(filepath.Join(svDir, "MyAddon.lua"), []byte(`some-saved-variables-content`), 0644)

	st := &MockLocalStorerForAutolink{
		cfg: store.Config{
			AddonPath:          addonDir,
			SavedVariablesPath: svDir,
		},
		addons: []domain.Addon{
			{
				InstalledPath: filepath.Join(addonDir, "MyAddon"),
				Metadata: domain.AddonMetadata{
					Name: "MyAddon",
				},
			},
		},
	}
	mgr := New(nil, st)

	results, err := mgr.AnalyzeLoadImpact()
	if err != nil {
		t.Fatalf("AnalyzeLoadImpact failed: %v", err)
	}

	metrics, ok := results["MyAddon"]
	if !ok {
		t.Fatal("Expected MyAddon metrics")
	}

	if metrics.LuaFileCount != 1 {
		t.Errorf("Expected 1 Lua file, got %d", metrics.LuaFileCount)
	}
	if metrics.MeasuredLoadMs == nil || *metrics.MeasuredLoadMs != 120 {
		t.Errorf("Expected measured load ms 120, got %v", metrics.MeasuredLoadMs)
	}
}

func TestManager_EventCallback(t *testing.T) {
	mgr := New(nil, nil)
	var eventReceived string
	mgr.SetEventCallback(func(name string, data interface{}) {
		eventReceived = name
	})
	mgr.emit("test-event", nil)
	if eventReceived != "test-event" {
		t.Errorf("Expected test-event, got %q", eventReceived)
	}
}

func TestManager_ClearCache(t *testing.T) {
	prov := &MockAddonProviderForAutolink{}
	mgr := New(prov, nil)
	mgr.ClearCache() // should verify no panic
}

func TestManager_CheckUpdateForAddon(t *testing.T) {
	prov := &MockAddonProviderForAutolink{
		updates: []domain.AddonMetadata{{ID: "123", Version: "2.0"}},
	}
	mgr := New(prov, nil)
	up, err := mgr.CheckUpdateForAddon(domain.Addon{Metadata: domain.AddonMetadata{ID: "123", Version: "1.0"}})
	if err != nil || up == nil || up.Version != "2.0" {
		t.Errorf("Expected update to 2.0, got %v, error: %v", up, err)
	}
}

func TestAutoLinkUnmanaged_Success_And_Fuzzy(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "autolink_success")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	t.Setenv("USERPROFILE", tmpDir)
	t.Setenv("HOME", tmpDir)

	addons := []esoui.APIAddon{
		{UIID: "1", UIName: "Combat Metronome", UIVersion: "1.0"},
	}
	responseBytes, _ := json.Marshal(addons)

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write(responseBytes)
	}))
	defer server.Close()

	oldBaseURL := esoui.BaseAPIURL
	esoui.BaseAPIURL = server.URL
	defer func() { esoui.BaseAPIURL = oldBaseURL }()

	addonDir := filepath.Join(tmpDir, "AddOns")
	os.MkdirAll(filepath.Join(addonDir, "CombatMetronome"), 0755)

	st := &MockLocalStorerForAutolink{
		cfg: store.Config{
			AddonPath: addonDir,
		},
		addons: []domain.Addon{
			{
				InstalledPath: filepath.Join(addonDir, "CombatMetronome"),
				Status:        domain.StatusUnmanaged,
				Metadata: domain.AddonMetadata{
					Name: "CombatMetronome",
				},
			},
		},
	}

	mgr := New(esoui.NewESOUIProvider(), st)
	esoui.NewClient().ClearCache()

	resolved, err := mgr.AutoLinkUnmanaged(context.Background(), 1, 10, func(string) {})
	if err != nil {
		t.Fatalf("AutoLinkUnmanaged failed: %v", err)
	}
	if resolved != 1 {
		t.Errorf("Expected 1 resolved addon, got %d", resolved)
	}
}

func TestManager_SearchDependency(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "search_dependency")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	t.Setenv("USERPROFILE", tmpDir)
	t.Setenv("HOME", tmpDir)

	addons := []esoui.APIAddon{
		{UIID: "1", UIName: "LibAddonMenu-2.0", UIDir: []string{"LibAddonMenu-2.0"}, UICategory: "53"},
	}
	responseBytes, _ := json.Marshal(addons)

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write(responseBytes)
	}))
	defer server.Close()

	oldBaseURL := esoui.BaseAPIURL
	esoui.BaseAPIURL = server.URL
	defer func() { esoui.BaseAPIURL = oldBaseURL }()

	mgr := New(nil, nil)
	esoui.NewClient().ClearCache()

	res, err := mgr.SearchDependency("LibAddonMenu-2.0")
	if err != nil {
		t.Fatalf("SearchDependency failed: %v", err)
	}
	if res.BestMatchID != "1" {
		t.Errorf("Expected BestMatchID '1', got %q", res.BestMatchID)
	}
	if len(res.Results) != 1 || res.Results[0].UIID != "1" {
		t.Errorf("Expected Results to contain item '1', got %+v", res.Results)
	}
}

func TestManager_SearchDependency_ExactMatchWithPrecedingFuzzy(t *testing.T) {
	// Issue #97 regression test:
	// A fuzzy match earlier in the filelist ("Zolan's Chat Notifications") must not
	// shadow or displace the exact match ("LibNotification") from Results or BestMatchID.
	tmpDir, err := os.MkdirTemp("", "search_dependency_exact_fuzzy")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	t.Setenv("USERPROFILE", tmpDir)
	t.Setenv("HOME", tmpDir)

	addons := []esoui.APIAddon{
		{
			UIID:         "209",
			UIName:       "Zolan's Chat Notifications",
			UIAuthorName: "zolan",
			UICategory:   "55",
			UIDir:        []string{"Zolan_ChatNotifications"},
		},
		{
			UIID:         "1224",
			UIName:       "LibNotification",
			UIAuthorName: "sirinsidiator",
			UICategory:   "53",
			UIDir:        []string{"LibNotification"},
		},
	}
	responseBytes, _ := json.Marshal(addons)

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write(responseBytes)
	}))
	defer server.Close()

	oldBaseURL := esoui.BaseAPIURL
	esoui.BaseAPIURL = server.URL
	defer func() { esoui.BaseAPIURL = oldBaseURL }()

	mgr := New(nil, nil)
	esoui.NewClient().ClearCache()

	res, err := mgr.SearchDependency("LibNotification")
	if err != nil {
		t.Fatalf("SearchDependency failed: %v", err)
	}
	if res.BestMatchID != "1224" {
		t.Fatalf("Expected BestMatchID '1224' (LibNotification), got %q", res.BestMatchID)
	}
	if len(res.Results) == 0 {
		t.Fatalf("Expected non-empty Results, got 0")
	}
	if res.Results[0].UIID != "1224" {
		t.Errorf("Expected Results[0].UIID to be '1224', got %q (%s)", res.Results[0].UIID, res.Results[0].UIName)
	}
}

func TestManager_SearchDependency_UIDirMatch(t *testing.T) {
	// Tests matching when UIName has a lengthy title but UIDir matches the declared manifest dependency name
	tmpDir, err := os.MkdirTemp("", "search_dependency_uidir")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	t.Setenv("USERPROFILE", tmpDir)
	t.Setenv("HOME", tmpDir)

	addons := []esoui.APIAddon{
		{
			UIID:       "2241",
			UIName:     "LibSets (All set items ingame & preview. lua API + excel sheet)",
			UICategory: "53",
			UIDir:      []string{"LibSets"},
		},
	}
	responseBytes, _ := json.Marshal(addons)

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write(responseBytes)
	}))
	defer server.Close()

	oldBaseURL := esoui.BaseAPIURL
	esoui.BaseAPIURL = server.URL
	defer func() { esoui.BaseAPIURL = oldBaseURL }()

	mgr := New(nil, nil)
	esoui.NewClient().ClearCache()

	res, err := mgr.SearchDependency("LibSets")
	if err != nil {
		t.Fatalf("SearchDependency failed: %v", err)
	}
	if res.BestMatchID != "2241" {
		t.Fatalf("Expected BestMatchID '2241', got %q", res.BestMatchID)
	}
	if len(res.Results) == 0 || res.Results[0].UIID != "2241" {
		t.Errorf("Expected Results[0] to be '2241', got %+v", res.Results)
	}
}

func TestManager_AnalyzeUnmanaged(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "analyze_unmanaged")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	t.Setenv("USERPROFILE", tmpDir)
	t.Setenv("HOME", tmpDir)

	addons := []esoui.APIAddon{
		{UIID: "1", UIName: "Combat Metronome"},
	}
	responseBytes, _ := json.Marshal(addons)

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write(responseBytes)
	}))
	defer server.Close()

	oldBaseURL := esoui.BaseAPIURL
	esoui.BaseAPIURL = server.URL
	defer func() { esoui.BaseAPIURL = oldBaseURL }()

	addonDir := filepath.Join(tmpDir, "AddOns")
	os.MkdirAll(filepath.Join(addonDir, "CombatMetronome"), 0755)

	st := &MockLocalStorerForAutolink{
		cfg: store.Config{
			AddonPath: addonDir,
		},
		addons: []domain.Addon{
			{
				InstalledPath: filepath.Join(addonDir, "CombatMetronome"),
				Status:        domain.StatusUnmanaged,
				Metadata: domain.AddonMetadata{
					Name: "CombatMetronome",
				},
			},
		},
	}

	mgr := New(nil, st)
	esoui.NewClient().ClearCache()

	tasks, err := mgr.AnalyzeUnmanaged(context.Background(), 1, 10, func(string) {})
	if err != nil {
		t.Fatalf("AnalyzeUnmanaged failed: %v", err)
	}
	if len(tasks) != 1 || tasks[0].FolderName != "CombatMetronome" {
		t.Errorf("Expected task for CombatMetronome, got %v", tasks)
	}
}

func TestManager_SetAddonEnabled(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "set_addon_enabled")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	addonDir := filepath.Join(tmpDir, "AddOns")
	os.MkdirAll(addonDir, 0755)

	// Create a dummy AddOnSettings.txt in the parent directory
	settingsPath := filepath.Join(tmpDir, "AddOnSettings.txt")
	err = os.WriteFile(settingsPath, []byte("Addon1: enabled\n"), 0644)
	if err != nil {
		t.Fatal(err)
	}

	st := &MockLocalStorerForAutolink{
		cfg: store.Config{
			AddonPath: addonDir,
		},
	}
	mgr := New(nil, st)

	err = mgr.SetAddonEnabled("Addon1", false)
	if err != nil {
		t.Fatalf("SetAddonEnabled failed: %v", err)
	}
}

func TestManager_Install_Errors(t *testing.T) {
	// 1. provider.GetAddon fails
	prov := &MockAddonProviderForAutolink{
		err: fmt.Errorf("provider error"),
	}
	mgr := New(prov, nil)
	_, err := mgr.Install("123")
	if err == nil {
		t.Error("Expected error from Install when provider fails, got nil")
	}
}

func TestManager_ListInstalled_WithSettings(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "list_installed_settings")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	addonDir := filepath.Join(tmpDir, "AddOns")
	os.MkdirAll(filepath.Join(addonDir, "MyAddon"), 0755)

	// Create AddOnSettings.txt
	settingsPath := filepath.Join(tmpDir, "AddOnSettings.txt")
	os.WriteFile(settingsPath, []byte(`SET AddonEnabled.2.1 "MyAddon" "0"`+"\n"), 0644)

	st := &MockLocalStorerForAutolink{
		cfg: store.Config{
			AddonPath: addonDir,
		},
		addons: []domain.Addon{
			{
				InstalledPath: filepath.Join(addonDir, "MyAddon"),
				Metadata: domain.AddonMetadata{
					Name: "MyAddon",
				},
			},
		},
	}

	mgr := New(nil, st)
	installed, err := mgr.ListInstalled()
	if err != nil {
		t.Fatalf("ListInstalled failed: %v", err)
	}
	if len(installed) != 1 {
		t.Fatalf("Expected 1 addon, got %d", len(installed))
	}
	if installed[0].IsEnabled {
		t.Error("Expected IsEnabled to be false (disabled in settings)")
	}
}

func TestManager_ListInstalled_CategoryMapping(t *testing.T) {
	st := &MockLocalStorerForAutolink{
		addons: []domain.Addon{
			{
				InstalledPath: "/path/to/MyAddon",
				Metadata: domain.AddonMetadata{
					Name:     "MyAddon",
					Category: "17",
				},
			},
		},
	}
	prov := &MockAddonProviderForAutolink{
		categories: []domain.Category{
			{ID: "17", Name: "Graphic UI Mods"},
		},
	}
	mgr := New(prov, st)
	installed, err := mgr.ListInstalled()
	if err != nil {
		t.Fatalf("ListInstalled failed: %v", err)
	}
	if len(installed) != 1 {
		t.Fatalf("Expected 1 addon, got %d", len(installed))
	}
	if installed[0].Metadata.Category != "Graphic UI Mods" {
		t.Errorf("Expected Category to be mapped to 'Graphic UI Mods', got %q", installed[0].Metadata.Category)
	}
}

func TestManager_Remove_SavedVariables(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "remove_savedvars")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	addonDir := filepath.Join(tmpDir, "AddOns")
	os.MkdirAll(addonDir, 0755)

	svDir := filepath.Join(tmpDir, "SavedVariables")
	os.MkdirAll(svDir, 0755)

	luaFile := filepath.Join(svDir, "123.lua")
	bakFile := filepath.Join(svDir, "123.bak")
	os.WriteFile(luaFile, []byte(""), 0644)
	os.WriteFile(bakFile, []byte(""), 0644)

	st := &MockLocalStorerForAutolink{
		cfg: store.Config{
			AddonPath:          addonDir,
			SavedVariablesPath: svDir,
		},
	}
	mgr := New(nil, st)

	err = mgr.Remove("123", true)
	if err != nil {
		t.Fatalf("Remove failed: %v", err)
	}

	if _, err := os.Stat(luaFile); !os.IsNotExist(err) {
		t.Error("Expected 123.lua to be removed")
	}
	if _, err := os.Stat(bakFile); !os.IsNotExist(err) {
		t.Error("Expected 123.bak to be removed")
	}
}

func TestManager_UpdateAllMetadata_ProviderError(t *testing.T) {
	prov := &MockAddonProviderForAutolink{
		err: fmt.Errorf("network error"),
	}
	st := &MockLocalStorerForAutolink{
		addons: []domain.Addon{
			{Metadata: domain.AddonMetadata{ID: "123", Name: "MyAddon"}},
		},
	}
	mgr := New(prov, st)

	count, err := mgr.UpdateAllMetadata(context.Background(), func(string) {})
	if err != nil {
		t.Fatalf("UpdateAllMetadata failed: %v", err)
	}
	if count != 0 {
		t.Errorf("Expected 0 updated addons, got %d", count)
	}
}

func TestManager_UpdateAllMetadata_StoreError(t *testing.T) {
	prov := &MockAddonProviderForAutolink{
		meta: domain.AddonMetadata{ID: "123", Name: "MyAddon Online"},
	}
	st := &MockLocalStorerForAutolink{
		addons: []domain.Addon{
			{Metadata: domain.AddonMetadata{ID: "123", Name: "MyAddon"}},
		},
		writeErr: fmt.Errorf("write error"),
	}
	mgr := New(prov, st)

	count, err := mgr.UpdateAllMetadata(context.Background(), func(string) {})
	if err != nil {
		t.Fatalf("UpdateAllMetadata failed: %v", err)
	}
	if count != 0 {
		t.Errorf("Expected 0 updated addons because write failed, got %d", count)
	}
}

func TestManager_SearchDependency_Fuzzy(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "search_dep_fuzzy")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	t.Setenv("USERPROFILE", tmpDir)
	t.Setenv("HOME", tmpDir)

	// Return 12 addons to trigger the > 10 capping logic
	var addons []esoui.APIAddon
	for i := 1; i <= 12; i++ {
		addons = append(addons, esoui.APIAddon{
			UIID:   fmt.Sprintf("%d", i),
			UIName: fmt.Sprintf("LibAddonMenu - %d", i),
		})
	}
	responseBytes, _ := json.Marshal(addons)

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write(responseBytes)
	}))
	defer server.Close()

	oldBaseURL := esoui.BaseAPIURL
	esoui.BaseAPIURL = server.URL
	defer func() { esoui.BaseAPIURL = oldBaseURL }()

	mgr := New(nil, nil)
	esoui.NewClient().ClearCache()

	res, err := mgr.SearchDependency("LibAddonMenu")
	if err != nil {
		t.Fatalf("SearchDependency failed: %v", err)
	}
	if len(res.Results) != 10 {
		t.Errorf("Expected exactly 10 capped results, got %d", len(res.Results))
	}
}

func TestAutoLinkUnmanaged_Conflict(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "autolink_conflict")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	t.Setenv("USERPROFILE", tmpDir)
	t.Setenv("HOME", tmpDir)

	// Return 2 fuzzy matches for "CombatMetronome"
	addons := []esoui.APIAddon{
		{UIID: "10", UIName: "Combat Metronome - A"},
		{UIID: "20", UIName: "Combat Metronome - B"},
	}
	responseBytes, _ := json.Marshal(addons)

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write(responseBytes)
	}))
	defer server.Close()

	oldBaseURL := esoui.BaseAPIURL
	esoui.BaseAPIURL = server.URL
	defer func() { esoui.BaseAPIURL = oldBaseURL }()

	addonDir := filepath.Join(tmpDir, "AddOns")
	os.MkdirAll(filepath.Join(addonDir, "CombatMetronome"), 0755)

	st := &MockLocalStorerForAutolink{
		cfg: store.Config{
			AddonPath: addonDir,
		},
		addons: []domain.Addon{
			{
				InstalledPath: filepath.Join(addonDir, "CombatMetronome"),
				Status:        domain.StatusUnmanaged,
				Metadata: domain.AddonMetadata{
					Name: "CombatMetronome",
				},
			},
		},
	}

	mgr := New(esoui.NewESOUIProvider(), st)
	esoui.NewClient().ClearCache()

	resolved, err := mgr.AutoLinkUnmanaged(context.Background(), 1, 10, func(string) {})
	if err != nil {
		t.Fatalf("AutoLinkUnmanaged failed: %v", err)
	}
	// resolved should be 0 because it's a conflict, not a clean link
	if resolved != 0 {
		t.Errorf("Expected 0 resolved addons due to conflict, got %d", resolved)
	}

	// Verify it wrote mundus.json with conflicts
	metaPath := filepath.Join(addonDir, "CombatMetronome", "mundus.json")
	data, _ := os.ReadFile(metaPath)
	var meta domain.AddonMetadata
	json.Unmarshal(data, &meta)
	if !meta.HasConflict {
		t.Error("Expected mundus.json to have conflict marked")
	}
}

func TestAutoLinkUnmanaged_UIDirRespectsArchiveStructure(t *testing.T) {
	tmpDir := t.TempDir()

	// Remote ESOUI candidate #4095: "ESO-Hub Trading" with UIDir: ["LibEsoHubPrices"]
	addons := []esoui.APIAddon{
		{
			UIID:         "4095",
			UIName:       "ESO-Hub Trading",
			UIAuthorName: "Woeler",
			UIDir:        []string{"LibEsoHubPrices"},
		},
	}
	responseBytes, _ := json.Marshal(addons)

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write(responseBytes)
	}))
	defer server.Close()

	oldBaseURL := esoui.BaseAPIURL
	esoui.BaseAPIURL = server.URL
	defer func() { esoui.BaseAPIURL = oldBaseURL }()

	addonDir := filepath.Join(tmpDir, "AddOns")
	os.MkdirAll(filepath.Join(addonDir, "EsoTradingHub"), 0755)
	os.MkdirAll(filepath.Join(addonDir, "EsoHubScanner"), 0755)
	os.MkdirAll(filepath.Join(addonDir, "LibEsoHubPrices"), 0755)
	os.MkdirAll(filepath.Join(addonDir, "!MundusInspector"), 0755)

	st := &MockLocalStorerForAutolink{
		cfg: store.Config{
			AddonPath: addonDir,
		},
		addons: []domain.Addon{
			{
				InstalledPath: filepath.Join(addonDir, "EsoTradingHub"),
				Status:        domain.StatusUnmanaged,
				Metadata: domain.AddonMetadata{
					Name: "ESO-Hub.com Trading Hub",
				},
			},
			{
				InstalledPath: filepath.Join(addonDir, "EsoHubScanner"),
				Status:        domain.StatusUnmanaged,
				Metadata: domain.AddonMetadata{
					Name: "ESO-Hub Scanner",
				},
			},
			{
				InstalledPath: filepath.Join(addonDir, "LibEsoHubPrices"),
				Status:        domain.StatusUnmanaged,
				Metadata: domain.AddonMetadata{
					Name: "LibEsoHubPrices",
				},
			},
			{
				InstalledPath: filepath.Join(addonDir, "!MundusInspector"),
				Status:        domain.StatusUnmanaged,
				Metadata: domain.AddonMetadata{
					Name: "!MundusInspector",
				},
			},
		},
	}

	mgr := New(esoui.NewESOUIProvider(), st)
	esoui.NewClient().ClearCache()

	resolved, err := mgr.AutoLinkUnmanaged(context.Background(), 1, 10, func(string) {})
	if err != nil {
		t.Fatalf("AutoLinkUnmanaged failed: %v", err)
	}

	// Only LibEsoHubPrices should be resolved
	if resolved != 1 {
		t.Errorf("Expected 1 resolved addon (LibEsoHubPrices), got %d", resolved)
	}

	// Verify EsoTradingHub and EsoHubScanner were NOT linked to 4095
	if _, err := os.Stat(filepath.Join(addonDir, "EsoTradingHub", "mundus.json")); !os.IsNotExist(err) {
		t.Errorf("Expected EsoTradingHub to not have mundus.json")
	}
	if _, err := os.Stat(filepath.Join(addonDir, "EsoHubScanner", "mundus.json")); !os.IsNotExist(err) {
		data, _ := os.ReadFile(filepath.Join(addonDir, "EsoHubScanner", "mundus.json"))
		t.Errorf("Expected EsoHubScanner to not have mundus.json, but found: %s", string(data))
	}
	// Verify !MundusInspector was ignored
	if _, err := os.Stat(filepath.Join(addonDir, "!MundusInspector", "mundus.json")); !os.IsNotExist(err) {
		t.Errorf("Expected !MundusInspector to be completely skipped")
	}
	// Verify LibEsoHubPrices was linked to 4095
	libData, err := os.ReadFile(filepath.Join(addonDir, "LibEsoHubPrices", "mundus.json"))
	if err != nil {
		t.Fatalf("Expected LibEsoHubPrices to have mundus.json: %v", err)
	}
	var libMeta domain.AddonMetadata
	json.Unmarshal(libData, &libMeta)
	if libMeta.ID != "4095" {
		t.Errorf("Expected LibEsoHubPrices to be linked to 4095, got %s", libMeta.ID)
	}
}

func TestUnlinkAddon(t *testing.T) {
	tmpDir := t.TempDir()
	addonDir := filepath.Join(tmpDir, "AddOns")
	testFolder := filepath.Join(addonDir, "TestFolder")
	os.MkdirAll(testFolder, 0755)
	os.WriteFile(filepath.Join(testFolder, "TestFolder.txt"), []byte("## Title: Test Folder\n"), 0644)
	os.WriteFile(filepath.Join(testFolder, "mundus.json"), []byte(`{"id":"1234","name":"Test Folder"}`), 0644)

	st := &MockLocalStorerForAutolink{
		cfg: store.Config{
			AddonPath: addonDir,
		},
		addons: []domain.Addon{
			{
				InstalledPath: testFolder,
				Status:        domain.StatusInstalled,
				Metadata: domain.AddonMetadata{
					ID:   "1234",
					Name: "Test Folder",
				},
			},
		},
	}

	mgr := New(esoui.NewESOUIProvider(), st)
	err := mgr.UnlinkAddon("TestFolder")
	if err != nil {
		t.Fatalf("UnlinkAddon failed: %v", err)
	}

	if _, err := os.Stat(filepath.Join(testFolder, "mundus.json")); !os.IsNotExist(err) {
		t.Errorf("Expected mundus.json to be deleted after UnlinkAddon")
	}
}

// Helper to create zip archives in memory
func createMockZip(files map[string]string) []byte {
	var buf bytes.Buffer
	w := zip.NewWriter(&buf)
	for name, content := range files {
		f, _ := w.Create(name)
		f.Write([]byte(content))
	}
	w.Close()
	return buf.Bytes()
}
