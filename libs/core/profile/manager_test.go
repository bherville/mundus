package profile

import (
	"os"
	"path/filepath"
	"testing"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/store"
)

type mockStorer struct {
	config  store.Config
	context string
	err     error
}

func (m *mockStorer) GetConfig() (store.Config, error) {
	return m.config, m.err
}

func (m *mockStorer) SaveConfig(config store.Config) error {
	return nil
}

func (m *mockStorer) GetActiveContext() string {
	return m.context
}

func (m *mockStorer) SetActiveContext(name string) error {
	return nil
}

func (m *mockStorer) ListInstalled() ([]domain.Addon, error) {
	return nil, nil
}

func (m *mockStorer) Install(metadata domain.AddonMetadata, archiveBytes []byte) error {
	return nil
}

func (m *mockStorer) Remove(id string) error {
	return nil
}

func (m *mockStorer) UpdateAddonMetadata(addon domain.Addon) error {
	return nil
}

func TestManager_ListProfiles(t *testing.T) {
	tempDir := t.TempDir()
	os.Setenv("HOME", tempDir)
	// We might need to handle Windows USERPROFILE
	os.Setenv("USERPROFILE", tempDir)

	m := NewManager(&mockStorer{})

	// List without profiles
	profiles, err := m.ListProfiles()
	if err != nil {
		t.Fatalf("Expected no error, got %v", err)
	}
	if len(profiles) != 0 {
		t.Fatalf("Expected empty profiles, got %d", len(profiles))
	}

	// Create a dummy manifest
	err = os.MkdirAll(filepath.Join(tempDir, ".mundus", "profiles"), 0755)
	if err != nil {
		t.Fatal(err)
	}
	err = os.WriteFile(filepath.Join(tempDir, ".mundus", "profiles", "profiles.json"), []byte(`[{"id":"1","name":"Test","created_at":"2023-10-10T00:00:00Z"}]`), 0644)
	if err != nil {
		t.Fatal(err)
	}

	profiles, err = m.ListProfiles()
	if err != nil {
		t.Fatalf("Expected no error, got %v", err)
	}
	if len(profiles) != 1 {
		t.Fatalf("Expected 1 profile, got %d", len(profiles))
	}
	if profiles[0].ID != "1" {
		t.Errorf("Expected ID '1', got %s", profiles[0].ID)
	}
}

func TestManager_DeleteProfile(t *testing.T) {
	tempDir := t.TempDir()
	os.Setenv("HOME", tempDir)
	os.Setenv("USERPROFILE", tempDir)

	m := NewManager(&mockStorer{})

	// Setup manifest with 1 profile
	err := os.MkdirAll(filepath.Join(tempDir, ".mundus", "profiles"), 0755)
	if err != nil {
		t.Fatal(err)
	}
	err = os.WriteFile(filepath.Join(tempDir, ".mundus", "profiles", "profiles.json"), []byte(`[{"id":"1","name":"Test","created_at":"2023-10-10T00:00:00Z"}]`), 0644)
	if err != nil {
		t.Fatal(err)
	}
	// Setup profile file
	os.WriteFile(filepath.Join(tempDir, ".mundus", "profiles", "1.txt"), []byte("data"), 0644)

	err = m.DeleteProfile("1")
	if err != nil {
		t.Fatalf("Expected no error, got %v", err)
	}

	profiles, _ := m.ListProfiles()
	if len(profiles) != 0 {
		t.Fatalf("Expected profile to be deleted")
	}

	if _, err := os.Stat(filepath.Join(tempDir, ".mundus", "profiles", "1.txt")); !os.IsNotExist(err) {
		t.Fatalf("Expected file to be deleted")
	}
}

func TestManager_SaveAndApplyProfile(t *testing.T) {
	tempDir := t.TempDir()
	t.Setenv("HOME", tempDir)
	t.Setenv("USERPROFILE", tempDir)

	addonDir := filepath.Join(tempDir, "AddOns")
	os.MkdirAll(addonDir, 0755)

	// Create a dummy AddOnSettings.txt
	settingsFile := filepath.Join(tempDir, "AddOnSettings.txt")
	originalContent := "SET AddonEnabled.2.1 \"AddonA\" \"1\"\n"
	err := os.WriteFile(settingsFile, []byte(originalContent), 0644)
	if err != nil {
		t.Fatal(err)
	}

	st := &mockStorer{
		config: store.Config{
			AddonPath: addonDir,
		},
	}

	m := NewManager(st)

	// 1. Save profile
	err = m.SaveProfile("MyProfile")
	if err != nil {
		t.Fatalf("SaveProfile failed: %v", err)
	}

	// Verify profile is listed
	profiles, err := m.ListProfiles()
	if err != nil || len(profiles) != 1 {
		t.Fatalf("Expected 1 profile, got %d, err: %v", len(profiles), err)
	}

	// Change AddOnSettings.txt content
	err = os.WriteFile(settingsFile, []byte("SET AddonEnabled.2.1 \"AddonA\" \"0\"\n"), 0644)
	if err != nil {
		t.Fatal(err)
	}

	// 2. Apply profile
	err = m.ApplyProfile(profiles[0].ID)
	if err != nil {
		t.Fatalf("ApplyProfile failed: %v", err)
	}

	// Verify AddOnSettings.txt was restored to original content
	restoredContent, err := os.ReadFile(settingsFile)
	if err != nil {
		t.Fatal(err)
	}
	if string(restoredContent) != originalContent {
		t.Errorf("Expected restored content %q, got %q", originalContent, string(restoredContent))
	}
}

func TestParser_AddOnSettings(t *testing.T) {
	tempDir := t.TempDir()
	settingsPath := filepath.Join(tempDir, "AddOnSettings.txt")

	// 1. Test Parse on non-existent file
	m, err := ParseAddOnSettings(settingsPath)
	if err != nil {
		t.Fatal(err)
	}
	if len(m) != 0 {
		t.Errorf("Expected empty map for non-existent file, got %v", m)
	}

	// 2. Test SetAddonEnabledInSettings on non-existent file (should now succeed and auto-create)
	err = SetAddonEnabledInSettings(settingsPath, "AddonA", true)
	if err != nil {
		t.Fatalf("Expected auto-creation when file does not exist, got: %v", err)
	}

	mCreated, err := ParseAddOnSettings(settingsPath)
	if err != nil {
		t.Fatal(err)
	}
	if mCreated["AddonA"] != true {
		t.Errorf("Expected AddonA to be enabled (true), got %v", mCreated["AddonA"])
	}

	// 3. Test SetAddonEnabledInSettings (modify existing)
	err = SetAddonEnabledInSettings(settingsPath, "AddonA", false)
	if err != nil {
		t.Fatalf("SetAddonEnabledInSettings failed: %v", err)
	}

	m2, err := ParseAddOnSettings(settingsPath)
	if err != nil {
		t.Fatal(err)
	}
	if m2["AddonA"] != false {
		t.Errorf("Expected AddonA to be disabled (false), got %v", m2["AddonA"])
	}

	// 4. Test SetAddonEnabledInSettings (add new in native ESO format)
	err = SetAddonEnabledInSettings(settingsPath, "AddonB", true)
	if err != nil {
		t.Fatalf("SetAddonEnabledInSettings failed: %v", err)
	}

	m3, err := ParseAddOnSettings(settingsPath)
	if err != nil {
		t.Fatal(err)
	}
	if m3["AddonB"] != true {
		t.Errorf("Expected AddonB to be enabled (true), got %v", m3["AddonB"])
	}

	// 5. Test Scoped parsing & modification (Character & Account)
	// Add character section
	err = SetAddonEnabledInSettingsScoped(settingsPath, "AddonC", false, ScopeOptions{
		Scope: "char:NA Megaserver-Valmorian",
	})
	if err != nil {
		t.Fatalf("Scoped set failed: %v", err)
	}

	charMap, err := ParseAddOnSettingsScoped(settingsPath, "char:NA Megaserver-Valmorian", nil)
	if err != nil {
		t.Fatal(err)
	}
	if charMap["AddonC"] != false {
		t.Errorf("Expected AddonC to be false for character, got %v", charMap["AddonC"])
	}
	// Inherits AddonB as true from Default
	if charMap["AddonB"] != true {
		t.Errorf("Expected AddonB to be true from Default, got %v", charMap["AddonB"])
	}
}

func TestCopyFile_Errors(t *testing.T) {
	tempDir := t.TempDir()

	// 1. Source does not exist
	err := copyFile(filepath.Join(tempDir, "non-existent"), filepath.Join(tempDir, "dest"))
	if err == nil {
		t.Error("Expected error copying non-existent file")
	}

	// 2. Source is directory
	srcDir := filepath.Join(tempDir, "src-dir")
	os.MkdirAll(srcDir, 0755)
	err = copyFile(srcDir, filepath.Join(tempDir, "dest"))
	if err == nil {
		t.Error("Expected error copying directory")
	}
}

func TestMergeScopes(t *testing.T) {
	discovered := domain.AddonScopes{
		Accounts: []domain.AccountScope{
			{
				Key:  "account:@MainAccount",
				Name: "@MainAccount",
				Characters: []domain.CharacterScope{
					{
						Key:         "char:NA Megaserver-CharA",
						Server:      "NA Megaserver",
						Name:        "CharA",
						AccountName: "@MainAccount",
					},
				},
			},
		},
		Characters: []domain.CharacterScope{
			{
				Key:         "char:NA Megaserver-CharA",
				Server:      "NA Megaserver",
				Name:        "CharA",
				AccountName: "@MainAccount",
			},
		},
	}

	customAccounts := []domain.AccountScope{
		{
			Name: "@MainAccount",
			Characters: []domain.CharacterScope{
				{
					Server: "EU Megaserver",
					Name:   "CharB",
				},
			},
		},
		{
			Name: "@AltAccount",
			Characters: []domain.CharacterScope{
				{
					Server: "NA Megaserver",
					Name:   "AltChar1",
				},
			},
		},
	}

	hiddenScopes := []string{"char:NA Megaserver-CharA"}

	merged := MergeScopes(discovered, customAccounts, hiddenScopes)

	// We expect 2 accounts (@MainAccount, @AltAccount)
	if len(merged.Accounts) != 2 {
		t.Fatalf("Expected 2 accounts, got %d", len(merged.Accounts))
	}

	// Find @MainAccount
	var mainAcc *domain.AccountScope
	for i := range merged.Accounts {
		if merged.Accounts[i].Name == "@MainAccount" {
			mainAcc = &merged.Accounts[i]
			break
		}
	}
	if mainAcc == nil {
		t.Fatal("@MainAccount not found")
	}

	// Should have CharA (hidden) and CharB (custom, not hidden)
	if len(mainAcc.Characters) != 2 {
		t.Fatalf("Expected 2 characters in @MainAccount, got %d", len(mainAcc.Characters))
	}

	for _, c := range mainAcc.Characters {
		if c.Name == "CharA" {
			if !c.IsHidden {
				t.Errorf("Expected CharA to be marked hidden")
			}
			if c.IsCustom {
				t.Errorf("Expected CharA to be discovered, not custom")
			}
		}
		if c.Name == "CharB" {
			if c.IsHidden {
				t.Errorf("Expected CharB not to be marked hidden")
			}
			if !c.IsCustom {
				t.Errorf("Expected CharB to be custom")
			}
		}
	}
}

func TestDiscoverScopes_FiltersMarketAddonAccounts(t *testing.T) {
	tempDir := t.TempDir()
	addonDir := filepath.Join(tempDir, "AddOns")
	savedVarsDir := filepath.Join(tempDir, "SavedVariables")
	os.MkdirAll(addonDir, 0755)
	os.MkdirAll(savedVarsDir, 0755)

	// Create AddOnSettings.txt with a character
	settingsContent := `#Version 1
#Default
AddonA 1
#NA Megaserver-MyMainChar
AddonA 1
`
	os.WriteFile(filepath.Join(tempDir, "AddOnSettings.txt"), []byte(settingsContent), 0644)

	// Create ZO_Ingame.lua with @MyActualAccount and MyMainChar, plus deep nested timestamp for @nab999
	zoContent := `ZO_Ingame_SavedVariables =
{
    ["Default"] = 
    {
        ["@MyActualAccount"] = 
        {
            ["MyMainChar"] = 
            {
                ["Setting"] = 1,
            },
            ["RecentSocial"] = 
            {
                ["@nab999"] = 1723250630,
            },
        },
    },
}
`
	os.WriteFile(filepath.Join(savedVarsDir, "ZO_Ingame.lua"), []byte(zoContent), 0644)

	// Create TamrielTradeCentre.lua with other players (@nab999, @joessan, @zedocinho)
	ttcContent := `TamrielTradeCentre_SavedVariables =
{
    ["@nab999"] = { ["Price"] = 100 },
    ["@joessan"] = { ["Price"] = 200 },
    ["@zedocinho"] = { ["Price"] = 300 },
}
`
	os.WriteFile(filepath.Join(savedVarsDir, "TamrielTradeCentre.lua"), []byte(ttcContent), 0644)

	// Create random trade cache file with another account that has NO character
	randomTradeContent := `RandomTrade_SavedVariables =
{
    ["@OtherRandomTrader"] = { ["data"] = 1 },
}
`
	os.WriteFile(filepath.Join(savedVarsDir, "RandomTrade.lua"), []byte(randomTradeContent), 0644)

	scopes, err := DiscoverScopes(addonDir, savedVarsDir)
	if err != nil {
		t.Fatalf("DiscoverScopes failed: %v", err)
	}

	// Should only discover @MyActualAccount, not @nab999, @joessan, @zedocinho, or @OtherRandomTrader
	if len(scopes.Accounts) != 1 {
		t.Fatalf("Expected exactly 1 account, got %d: %v", len(scopes.Accounts), scopes.Accounts)
	}

	if scopes.Accounts[0].Name != "@MyActualAccount" {
		t.Errorf("Expected @MyActualAccount, got %s", scopes.Accounts[0].Name)
	}
}
