package manager_test

import (
	"context"
	"os"
	"path/filepath"
	"reflect"
	"testing"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/manager"
	"gitlab.com/bherville/mundus/libs/core/profile"
	"gitlab.com/bherville/mundus/libs/core/store"
)

// MockProvider implements the AddonProvider interface for testing.
type MockProvider struct {
	addons  map[string]domain.AddonMetadata
	updates map[string]domain.AddonMetadata
}

func (m *MockProvider) Name() string { return "mock" }
func (m *MockProvider) GetProviders() []domain.ProviderInfo {
	return []domain.ProviderInfo{{ID: "mock", Name: "Mock Provider"}}
}
func (m *MockProvider) Search(q string, provider domain.ProviderInfo) ([]domain.AddonMetadata, error) { return nil, nil }
func (m *MockProvider) GetAddon(id string) (domain.AddonMetadata, error) { return m.addons[id], nil }
func (m *MockProvider) Download(id string) ([]byte, error) { return []byte("mock-zip"), nil }
func (m *MockProvider) GetUpdates(installed []domain.Addon, onProgress func(current, total int, name string)) ([]domain.AddonMetadata, error) {
	var result []domain.AddonMetadata
	for _, inst := range installed {
		if update, ok := m.updates[inst.Metadata.ID]; ok {
			result = append(result, update)
		}
	}
	return result, nil
}
func (m *MockProvider) CheckUpdate(addon domain.Addon) (*domain.AddonMetadata, error) { return nil, nil }
func (m *MockProvider) GetChangeLog(id string) (string, error) { return "", nil }
func (m *MockProvider) ClearCache() {}
func (m *MockProvider) GetCatalog(provider domain.ProviderInfo) ([]domain.AddonMetadata, error) {
	var result []domain.AddonMetadata
	for _, add := range m.addons {
		result = append(result, add)
	}
	return result, nil
}
func (m *MockProvider) GetCategories(provider domain.ProviderInfo) ([]domain.Category, error) {
	return nil, nil
}

// MockStore implements the LocalStorer interface for testing.
type MockStore struct {
	installed      []domain.Addon
	installedCount int
	updatedAddons  []domain.Addon
	cfg            store.Config
}

func (m *MockStore) ListInstalled() ([]domain.Addon, error) { return m.installed, nil }
func (m *MockStore) Install(meta domain.AddonMetadata, bytes []byte) error {
	m.installedCount++
	return nil
}
func (m *MockStore) Remove(id string) error           { return nil }
func (m *MockStore) GetConfig() (store.Config, error) { return m.cfg, nil }
func (m *MockStore) SaveConfig(cfg store.Config) error {
	m.cfg = cfg
	return nil
}
func (m *MockStore) UpdateAddonMetadata(addon domain.Addon) error {
	m.updatedAddons = append(m.updatedAddons, addon)
	return nil
}
func (m *MockStore) GetActiveContext() string { return "Default" }
func (m *MockStore) SetActiveContext(name string) error { return nil }

func TestManagerInstall(t *testing.T) {
	provider := &MockProvider{
		addons: map[string]domain.AddonMetadata{
			"1": {ID: "1", Name: "Mock Addon"},
		},
	}
	store := &MockStore{}

	mgr := manager.New(provider, store)

	_, err := mgr.Install("1")
	if err != nil {
		t.Fatalf("Failed to install: %v", err)
	}
	
	if store.installedCount != 1 {
		t.Errorf("Expected 1 addon installed, got %d", store.installedCount)
	}
}

func TestManagerGetDependents(t *testing.T) {
	provider := &MockProvider{}
	store := &MockStore{
		installed: []domain.Addon{
			{Metadata: domain.AddonMetadata{ID: "1", Name: "Addon A", Dependencies: []string{"LibAddonMenu-2.0"}}},
			{Metadata: domain.AddonMetadata{ID: "2", Name: "Addon B", Dependencies: []string{"LibCustomMenu", "LibAddonMenu-2.0"}}},
			{Metadata: domain.AddonMetadata{ID: "3", Name: "Addon C", Dependencies: []string{"LibGPS"}}},
		},
	}

	mgr := manager.New(provider, store)
	
	deps, err := mgr.GetDependents("libaddonmenu-2.0")
	if err != nil {
		t.Fatalf("Unexpected error: %v", err)
	}

	if len(deps) != 2 {
		t.Errorf("Expected 2 dependents, got %d", len(deps))
	}
}

func TestManagerUpdateAllMetadata(t *testing.T) {
	provider := &MockProvider{
		addons: map[string]domain.AddonMetadata{
			"1": {ID: "1", Name: "Mock Addon Updated", Author: "New Author", Dependencies: []string{"Dep1"}},
		},
	}
	store := &MockStore{
		installed: []domain.Addon{
			{Metadata: domain.AddonMetadata{ID: "1", Name: "Mock Addon", Author: "Old Author", Dependencies: []string{"Dep1"}}},
			{Metadata: domain.AddonMetadata{ID: "", Name: "Unmanaged Addon"}}, // Should be skipped
		},
	}

	mgr := manager.New(provider, store)

	count, err := mgr.UpdateAllMetadata(context.Background(), func(string) {})
	if err != nil {
		t.Fatalf("Failed to update all metadata: %v", err)
	}

	if count != 1 {
		t.Errorf("Expected 1 addon metadata updated, got %d", count)
	}

	if len(store.updatedAddons) != 1 {
		t.Errorf("Expected MockStore to receive 1 update, got %d", len(store.updatedAddons))
	} else {
		updated := store.updatedAddons[0]
		if updated.Metadata.Name != "Mock Addon Updated" {
			t.Errorf("Expected name to be updated, got %s", updated.Metadata.Name)
		}
		if updated.Metadata.Author != "New Author" {
			t.Errorf("Expected author to be updated, got %s", updated.Metadata.Author)
		}
		// Dependencies should be preserved
		if len(updated.Metadata.Dependencies) != 1 || updated.Metadata.Dependencies[0] != "Dep1" {
			t.Errorf("Expected dependencies to be preserved, got %v", updated.Metadata.Dependencies)
		}
	}
}

func TestGetOrphanCandidates(t *testing.T) {
	provider := &MockProvider{}
	store := &MockStore{
		installed: []domain.Addon{
			{
				InstalledPath: "/addons/AddonA",
				Metadata:      domain.AddonMetadata{ID: "1", Name: "Addon A", Dependencies: []string{"LibFoo", "LibShared"}},
			},
			{
				InstalledPath: "/addons/AddonB",
				Metadata:      domain.AddonMetadata{ID: "2", Name: "Addon B", Dependencies: []string{"LibShared"}},
			},
			{
				InstalledPath: "/addons/LibFoo",
				Metadata:      domain.AddonMetadata{ID: "3", Name: "LibFoo", Dependencies: []string{"LibTransitive"}},
			},
			{
				InstalledPath: "/addons/LibTransitive",
				Metadata:      domain.AddonMetadata{ID: "4", Name: "LibTransitive"},
			},
			{
				InstalledPath: "/addons/LibShared",
				Metadata:      domain.AddonMetadata{ID: "5", Name: "LibShared"},
			},
			{
				InstalledPath: "/addons/LibUnrelated",
				Metadata:      domain.AddonMetadata{ID: "6", Name: "LibUnrelated"},
			},
		},
	}

	mgr := manager.New(provider, store)

	// Test 1: Uninstalling Addon A should orphan LibFoo and LibTransitive, but NOT LibShared (needed by Addon B) and NOT LibUnrelated
	orphans, err := mgr.GetOrphanCandidates([]string{"1"})
	if err != nil {
		t.Fatalf("Unexpected error: %v", err)
	}

	if len(orphans) != 2 {
		t.Fatalf("Expected 2 orphan candidates, got %d", len(orphans))
	}

	orphanNames := make(map[string]bool)
	for _, o := range orphans {
		orphanNames[o.Metadata.Name] = true
	}

	if !orphanNames["LibFoo"] || !orphanNames["LibTransitive"] {
		t.Errorf("Expected LibFoo and LibTransitive to be orphaned, got: %v", orphans)
	}
	if orphanNames["LibShared"] {
		t.Errorf("LibShared should NOT be orphaned because Addon B depends on it")
	}

	// Test 2: Uninstalling both Addon A and Addon B should orphan LibFoo, LibTransitive, AND LibShared
	bothOrphans, err := mgr.GetOrphanCandidates([]string{"1", "2"})
	if err != nil {
		t.Fatalf("Unexpected error: %v", err)
	}

	if len(bothOrphans) != 3 {
		t.Fatalf("Expected 3 orphan candidates when removing both, got %d", len(bothOrphans))
	}

	// Test 3: Uninstalling Addon B only (which only depends on LibShared, still needed by Addon A)
	bOrphans, err := mgr.GetOrphanCandidates([]string{"2"})
	if err != nil {
		t.Fatalf("Unexpected error: %v", err)
	}

	if len(bOrphans) != 0 {
		t.Fatalf("Expected 0 orphan candidates for Addon B, got %d: %v", len(bOrphans), bOrphans)
	}
}

type multiProviderMock struct {
	providers []domain.ProviderInfo
	catalogs  map[domain.ProviderID][]domain.AddonMetadata
}

func (m *multiProviderMock) Name() string { return "composite" }
func (m *multiProviderMock) GetProviders() []domain.ProviderInfo { return m.providers }
func (m *multiProviderMock) Search(q string, p domain.ProviderInfo) ([]domain.AddonMetadata, error) {
	return nil, nil
}
func (m *multiProviderMock) GetAddon(id string) (domain.AddonMetadata, error) {
	return domain.AddonMetadata{}, nil
}
func (m *multiProviderMock) Download(id string) ([]byte, error) { return nil, nil }
func (m *multiProviderMock) GetUpdates(installed []domain.Addon, onProgress func(current, total int, name string)) ([]domain.AddonMetadata, error) {
	return nil, nil
}
func (m *multiProviderMock) CheckUpdate(addon domain.Addon) (*domain.AddonMetadata, error) {
	return nil, nil
}
func (m *multiProviderMock) GetChangeLog(id string) (string, error) { return "", nil }
func (m *multiProviderMock) ClearCache()                            {}
func (m *multiProviderMock) GetCatalog(provider domain.ProviderInfo) ([]domain.AddonMetadata, error) {
	return m.catalogs[provider.ID], nil
}
func (m *multiProviderMock) GetCategories(provider domain.ProviderInfo) ([]domain.Category, error) {
	return nil, nil
}

func TestGetAuthorAddons_FallbackCrossProvider(t *testing.T) {
	prov := &multiProviderMock{
		providers: []domain.ProviderInfo{
			{ID: "esoui", Name: "ESOUI"},
			{ID: "mundus", Name: "Mundus"},
		},
		catalogs: map[domain.ProviderID][]domain.AddonMetadata{
			"esoui": {
				{ID: "100", Name: "ESOUI Addon", Author: "SomeAuthor"},
			},
			"mundus": {
				{ID: "mundus:mundus-profiler", Name: "Mundus Profiler", Author: "Bherville"},
				{ID: "mundus:mundus-inspector", Name: "Mundus Inspector", Author: "Bherville"},
			},
		},
	}

	st := &MockStore{}
	mgr := manager.New(prov, st)

	// User requests author "Bherville" with provider "esoui" (where Bherville is not registered)
	addons, err := mgr.GetAuthorAddons("esoui", "Bherville")
	if err != nil {
		t.Fatalf("GetAuthorAddons failed: %v", err)
	}

	if len(addons) != 2 {
		t.Fatalf("Expected 2 addons for Bherville via fallback, got %d", len(addons))
	}
	if addons[0].Author != "Bherville" {
		t.Errorf("Expected author Bherville, got %s", addons[0].Author)
	}
}

func TestSaveAccountScopes_NormalizesAndPersistsHiddenScopes(t *testing.T) {
	st := &MockStore{
		cfg: store.Config{
			Theme: "dark",
		},
	}
	mgr := manager.New(&MockProvider{}, st)

	custom := []domain.AccountScope{
		{Key: "account:@Custom", Name: "@Custom", IsCustom: true},
	}
	hidden := []string{
		"  char:NA Megaserver-Char1 ",
		"",
		"CHAR:NA MEGASERVER-CHAR1",
		"char:NA Megaserver-Char2",
	}

	if err := mgr.SaveAccountScopes(custom, hidden); err != nil {
		t.Fatalf("SaveAccountScopes failed: %v", err)
	}

	gotCustom, gotHidden, err := mgr.GetAccountScopesConfig()
	if err != nil {
		t.Fatalf("GetAccountScopesConfig failed: %v", err)
	}
	if len(gotCustom) != 1 || gotCustom[0].Name != "@Custom" {
		t.Fatalf("unexpected custom accounts: %+v", gotCustom)
	}
	if len(gotHidden) != 2 || gotHidden[0] != "char:NA Megaserver-Char1" || gotHidden[1] != "char:NA Megaserver-Char2" {
		t.Fatalf("expected trimmed & deduplicated hidden scopes, got %v", gotHidden)
	}
	if st.cfg.Theme != "dark" {
		t.Errorf("expected unrelated config fields to be preserved, got theme %q", st.cfg.Theme)
	}
}

func TestAddonTags_PersistSourceTagsAndBulkToggle(t *testing.T) {
	tempDir := t.TempDir()
	t.Setenv("HOME", tempDir)
	t.Setenv("USERPROFILE", tempDir)

	addonsDir := filepath.Join(tempDir, "live", "AddOns")
	_ = os.MkdirAll(addonsDir, 0755)
	settingsPath := filepath.Join(tempDir, "live", "AddOnSettings.txt")
	_ = os.WriteFile(settingsPath, []byte("#Version 101038\n#AddOnsEnabled 1\n#Default\nBanditsUI 1\nPvPMeter 1\nLibStub 1\n"), 0644)

	st := &MockStore{
		cfg: store.Config{
			AddonPath: addonsDir,
		},
		installed: []domain.Addon{
			{
				InstalledPath: filepath.Join(addonsDir, "BanditsUI"),
				Metadata: domain.AddonMetadata{
					ID:       "101",
					Name:     "Bandits User Interface",
					Category: "Combat",
					Tags:     []string{"hud"},
				},
			},
			{
				InstalledPath: filepath.Join(addonsDir, "PvPMeter"),
				Metadata: domain.AddonMetadata{
					ID:       "102",
					Name:     "PvP Meter",
					Category: "PvP",
				},
			},
			{
				InstalledPath: filepath.Join(addonsDir, "LibStub"),
				IsLibrary:     true,
				Metadata: domain.AddonMetadata{
					ID:       "103",
					Name:     "LibStub",
					Category: "Libraries",
				},
			},
		},
	}

	pm := profile.NewManager(st)
	if err := pm.SaveProfile("PvP Profile"); err != nil {
		t.Fatal(err)
	}
	profs, _ := pm.ListProfiles()
	pID := profs[0].ID
	if _, err := pm.SetProfileAddonTagRules(pID, []profile.AddonTagRule{
		{Tags: []string{"environment:pvp"}, MatchMode: "all", Action: "enable"},
	}, false); err != nil {
		t.Fatal(err)
	}

	mgr := manager.New(&MockProvider{}, st)

	// 1. SetAddonTags by metadata ID (with spaces and alias normalization)
	res, err := mgr.SetAddonTags("101", []string{"env: pvp", "Essential"}, false)
	if err != nil {
		t.Fatalf("SetAddonTags failed: %v", err)
	}
	if res.AddonFolder != "BanditsUI" || !reflect.DeepEqual(res.Tags, []string{"environment:pvp", "essential"}) {
		t.Fatalf("unexpected AddonTagUpdateResult: %+v", res)
	}
	if len(res.AffectedProfiles) != 1 || res.AffectedProfiles[0] != pID {
		t.Fatalf("expected AffectedProfiles to include %s, got %v", pID, res.AffectedProfiles)
	}

	// 2. ListInstalledForScope attaches both SourceTags and User Tags
	list, err := mgr.ListInstalled()
	if err != nil {
		t.Fatalf("ListInstalled failed: %v", err)
	}
	if !reflect.DeepEqual(list[0].Tags, []string{"environment:pvp", "essential"}) {
		t.Fatalf("expected BanditsUI user tags, got %v", list[0].Tags)
	}
	if !reflect.DeepEqual(list[0].SourceTags, []string{"category:combat", "hud"}) {
		t.Fatalf("expected BanditsUI source tags [category:combat hud], got %v", list[0].SourceTags)
	}
	if !reflect.DeepEqual(list[2].SourceTags, []string{"category:libraries", "type:library"}) {
		t.Fatalf("expected LibStub source tags [category:libraries type:library], got %v", list[2].SourceTags)
	}

	// 3. ListAllAddonTags aggregates user + source tags
	allTags, err := mgr.ListAllAddonTags()
	if err != nil {
		t.Fatalf("ListAllAddonTags failed: %v", err)
	}
	if len(allTags) < 5 {
		t.Fatalf("expected merged user+source tags, got %v", allTags)
	}

	// 4. Bulk disable by source tag category:pvp
	affected, err := mgr.SetAddonsEnabledByTagForScope("category:pvp", false, "", true)
	if err != nil {
		t.Fatalf("SetAddonsEnabledByTagForScope failed: %v", err)
	}
	if !reflect.DeepEqual(affected, []string{"PvPMeter"}) {
		t.Fatalf("expected PvPMeter affected, got %v", affected)
	}
	parsed, err := profile.ParseAddOnSettings(settingsPath)
	if err != nil {
		t.Fatal(err)
	}
	if parsed["PvPMeter"] {
		t.Errorf("expected PvPMeter to be disabled in AddOnSettings.txt")
	}
	if !parsed["BanditsUI"] {
		t.Errorf("expected BanditsUI to remain enabled")
	}
}


