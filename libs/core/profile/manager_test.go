package profile

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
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
	m.config = config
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

func TestManager_ProfileLinking(t *testing.T) {
	tempDir := t.TempDir()
	os.Setenv("HOME", tempDir)
	os.Setenv("USERPROFILE", tempDir)

	storer := &mockStorer{
		config: store.Config{
			AddonPath: filepath.Join(tempDir, "AddOns"),
		},
	}
	m := NewManager(storer)

	// Create a dummy profile
	profDir := filepath.Join(tempDir, ".mundus", "profiles")
	os.MkdirAll(profDir, 0755)
	manifest := []Profile{
		{
			ID:          "prof-healer",
			Name:        "Healer Loadout",
			SourceScope: "all",
		},
	}
	manifestData, _ := json.Marshal(manifest)
	os.WriteFile(filepath.Join(profDir, "profiles.json"), manifestData, 0644)
	os.WriteFile(filepath.Join(profDir, "prof-healer.txt"), []byte("SetAddonVersion LibCustomMenu 1\nSetAddonVersion BanditsUserInterface 1\n"), 0644)

	// Initially no links
	links, err := m.GetProfileLinks()
	if err != nil {
		t.Fatalf("GetProfileLinks failed: %v", err)
	}
	if len(links) != 0 {
		t.Fatalf("expected 0 links, got %d", len(links))
	}

	// Link a character
	err = m.LinkCharacterToProfile("char:NA-HealBot", "prof-healer")
	if err != nil {
		t.Fatalf("LinkCharacterToProfile failed: %v", err)
	}

	// Verify links
	links, err = m.GetProfileLinks()
	if err != nil {
		t.Fatalf("GetProfileLinks failed: %v", err)
	}
	if links["char:NA-HealBot"] != "prof-healer" {
		t.Errorf("expected link to prof-healer, got %s", links["char:NA-HealBot"])
	}

	// Verify ListProfiles returns LinkedCharacters
	profs, err := m.ListProfiles()
	if err != nil {
		t.Fatalf("ListProfiles failed: %v", err)
	}
	if len(profs) != 1 || len(profs[0].LinkedCharacters) != 1 || profs[0].LinkedCharacters[0] != "char:NA-HealBot" {
		t.Errorf("expected prof-healer to have char:NA-HealBot linked, got %+v", profs)
	}

	// Set multiple linked characters
	err = m.SetProfileLinkedCharacters("prof-healer", []string{"char:NA-HealBot", "char:EU-HolyPriest"})
	if err != nil {
		t.Fatalf("SetProfileLinkedCharacters failed: %v", err)
	}
	profs, err = m.ListProfiles()
	if err != nil {
		t.Fatalf("ListProfiles failed: %v", err)
	}
	if len(profs[0].LinkedCharacters) != 2 {
		t.Errorf("expected 2 linked characters, got %d", len(profs[0].LinkedCharacters))
	}

	// Unlink one
	err = m.UnlinkCharacter("char:NA-HealBot")
	if err != nil {
		t.Fatalf("UnlinkCharacter failed: %v", err)
	}
	links, _ = m.GetProfileLinks()
	if _, ok := links["char:NA-HealBot"]; ok {
		t.Errorf("char:NA-HealBot should be unlinked")
	}
	if links["char:EU-HolyPriest"] != "prof-healer" {
		t.Errorf("char:EU-HolyPriest should still be linked")
	}

	// Delete profile cascades unlinking
	err = m.DeleteProfile("prof-healer")
	if err != nil {
		t.Fatalf("DeleteProfile failed: %v", err)
	}
	links, _ = m.GetProfileLinks()
	if len(links) != 0 {
		t.Errorf("expected all links cleared on profile deletion, got %+v", links)
	}
}

func TestManager_DuplicateAndRenameProfile(t *testing.T) {
	tempDir := t.TempDir()
	os.Setenv("HOME", tempDir)
	os.Setenv("USERPROFILE", tempDir)

	storer := &mockStorer{
		config: store.Config{
			AddonPath: filepath.Join(tempDir, "AddOns"),
		},
	}
	m := NewManager(storer)

	profDir := filepath.Join(tempDir, ".mundus", "profiles")
	os.MkdirAll(profDir, 0755)
	manifest := []Profile{
		{
			ID:          "prof-pvp",
			Name:        "PvP Loadout",
			SourceScope: "char:NA-Warrior",
		},
	}
	manifestData, _ := json.Marshal(manifest)
	os.WriteFile(filepath.Join(profDir, "profiles.json"), manifestData, 0644)
	os.WriteFile(filepath.Join(profDir, "prof-pvp.txt"), []byte("SetAddonVersion LibCustomMenu 1\n"), 0644)

	// Duplicate profile
	dup, err := m.DuplicateProfile("prof-pvp", "PvP Loadout (Copy)")
	if err != nil {
		t.Fatalf("DuplicateProfile failed: %v", err)
	}
	if dup.Name != "PvP Loadout (Copy)" {
		t.Errorf("expected name 'PvP Loadout (Copy)', got %q", dup.Name)
	}
	if dup.ID == "prof-pvp" {
		t.Errorf("expected new UUID for duplicate, got same ID")
	}

	// Verify duplicate file content
	dupContent, err := os.ReadFile(filepath.Join(profDir, dup.ID+".txt"))
	if err != nil {
		t.Fatalf("failed to read duplicated profile txt: %v", err)
	}
	if string(dupContent) != "SetAddonVersion LibCustomMenu 1\n" {
		t.Errorf("unexpected content in duplicate: %q", string(dupContent))
	}

	// Rename profile
	err = m.RenameProfile(dup.ID, "PvP Arcanist")
	if err != nil {
		t.Fatalf("RenameProfile failed: %v", err)
	}
	profs, _ := m.ListProfiles()
	var renamed *Profile
	for i := range profs {
		if profs[i].ID == dup.ID {
			renamed = &profs[i]
		}
	}
	if renamed == nil || renamed.Name != "PvP Arcanist" {
		t.Errorf("expected profile to be renamed to 'PvP Arcanist', got %+v", renamed)
	}

	// Save profile with profile: source
	err = m.SaveProfileWithScope("Captured From Prof", "profile:"+dup.ID)
	if err != nil {
		t.Fatalf("SaveProfileWithScope with profile source failed: %v", err)
	}
	profs, _ = m.ListProfiles()
	if len(profs) != 3 {
		t.Errorf("expected 3 profiles, got %d", len(profs))
	}
}

func TestManager_ProfileLinkingCaseInsensitive(t *testing.T) {
	tempDir := t.TempDir()
	os.Setenv("HOME", tempDir)
	os.Setenv("USERPROFILE", tempDir)

	storer := &mockStorer{
		config: store.Config{
			AddonPath: filepath.Join(tempDir, "AddOns"),
		},
	}
	m := NewManager(storer)

	profDir := filepath.Join(tempDir, ".mundus", "profiles")
	os.MkdirAll(profDir, 0755)
	manifest := []Profile{
		{
			ID:          "prof-tank",
			Name:        "Tank Loadout",
			SourceScope: "all",
		},
	}
	manifestData, _ := json.Marshal(manifest)
	os.WriteFile(filepath.Join(profDir, "profiles.json"), manifestData, 0644)
	os.WriteFile(filepath.Join(profDir, "prof-tank.txt"), []byte("SetAddonVersion TauntAddon 1\n"), 0644)

	// Link using uppercase server/name
	err := m.LinkCharacterToProfile("char:NA Megaserver-SuperTank", "prof-tank")
	if err != nil {
		t.Fatalf("LinkCharacterToProfile failed: %v", err)
	}

	// Re-link / update with mixed or lowercase key to test deduplication
	err = m.SetProfileLinkedCharacters("prof-tank", []string{"char:na megaserver-supertank"})
	if err != nil {
		t.Fatalf("SetProfileLinkedCharacters failed: %v", err)
	}
	links, _ := m.GetProfileLinks()
	if len(links) != 1 {
		t.Errorf("expected exactly 1 link after case-insensitive update, got %d: %+v", len(links), links)
	}

	// Unlink with different casing
	err = m.UnlinkCharacter("CHAR:NA MEGASERVER-SUPERTANK")
	if err != nil {
		t.Fatalf("UnlinkCharacter failed: %v", err)
	}
	links, _ = m.GetProfileLinks()
	if len(links) != 0 {
		t.Errorf("expected 0 links after case-insensitive unlink, got %+v", links)
	}
}

func TestManager_CopyScopeSettings(t *testing.T) {
	tempDir := t.TempDir()
	os.Setenv("HOME", tempDir)
	os.Setenv("USERPROFILE", tempDir)

	addonDir := filepath.Join(tempDir, "Elder Scrolls Online", "live", "AddOns")
	os.MkdirAll(addonDir, 0755)
	settingsPath := filepath.Join(filepath.Dir(addonDir), "AddOnSettings.txt")

	initialSettings := `SetAddonVersion BanditsUserInterface 1
SetAddonVersion MapPins 0
#NA Megaserver-TankChar
SetAddonVersion BanditsUserInterface 0
SetAddonVersion MapPins 1
`
	os.WriteFile(settingsPath, []byte(initialSettings), 0644)

	storer := &mockStorer{
		config: store.Config{
			AddonPath: addonDir,
		},
	}
	m := NewManager(storer)

	// Create a profile
	profDir := filepath.Join(tempDir, ".mundus", "profiles")
	os.MkdirAll(profDir, 0755)
	manifest := []Profile{
		{
			ID:          "prof-tank",
			Name:        "Tank Profile",
			SourceScope: "char:NA Megaserver-TankChar",
		},
	}
	manifestData, _ := json.Marshal(manifest)
	os.WriteFile(filepath.Join(profDir, "profiles.json"), manifestData, 0644)
	os.WriteFile(filepath.Join(profDir, "prof-tank.txt"), []byte("SetAddonVersion BanditsUserInterface 0\nSetAddonVersion MapPins 1\n"), 0644)

	// Copy from profile to another character
	err := m.CopyScopeSettings("profile:prof-tank", "char:NA Megaserver-NewChar", false)
	if err != nil {
		t.Fatalf("CopyScopeSettings failed: %v", err)
	}

	content, err := os.ReadFile(settingsPath)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(content), "#NA Megaserver-NewChar") {
		t.Fatalf("expected #NA Megaserver-NewChar in settings file:\n%s", string(content))
	}

	// Copy from global to tank character
	err = m.CopyScopeSettings("global", "char:NA Megaserver-TankChar", false)
	if err != nil {
		t.Fatalf("CopyScopeSettings from global failed: %v", err)
	}

	content, _ = os.ReadFile(settingsPath)
	// TankChar should now match global: BanditsUserInterface 1, MapPins 0
	lines := strings.Split(string(content), "\n")
	inTank := false
	for _, l := range lines {
		if strings.TrimSpace(l) == "#NA Megaserver-TankChar" {
			inTank = true
			continue
		}
		if inTank && strings.HasPrefix(l, "#") {
			break
		}
		if inTank && strings.HasPrefix(l, "SetAddonVersion BanditsUserInterface") {
			if !strings.HasSuffix(strings.TrimSpace(l), "1") {
				t.Errorf("expected TankChar to have BanditsUserInterface enabled (1) after copy from global, got %s", l)
			}
		}
	}
}

func TestManager_SubProfilesAndInheritance(t *testing.T) {
	tempHome := t.TempDir()
	t.Setenv("HOME", tempHome)
	t.Setenv("USERPROFILE", tempHome)

	esoDir := filepath.Join(tempHome, "Documents", "Elder Scrolls Online", "live")
	os.MkdirAll(filepath.Join(esoDir, "AddOns"), 0755)
	settingsPath := filepath.Join(esoDir, "AddOnSettings.txt")
	os.WriteFile(settingsPath, []byte("#Version 101038\n#AddOnsEnabled 1\n#Default\n"), 0644)

	mockStorer := &mockStorer{
		config: store.Config{
			AddonPath:    filepath.Join(esoDir, "AddOns"),
			ProfileLinks: make(map[string]string),
		},
	}
	m := NewManager(mockStorer)

	// 1. Create base profile "Healer"
	err := m.SaveProfileWithScope("Healer", "")
	if err != nil {
		t.Fatalf("failed to create base profile: %v", err)
	}
	profiles, _ := m.ListProfiles()
	if len(profiles) != 1 {
		t.Fatalf("expected 1 profile, got %d", len(profiles))
	}
	baseID := profiles[0].ID

	_ = m.SetProfileAddonEnabled(baseID, "PurgeTracker", true)
	_ = m.SetProfileAddonEnabled(baseID, "HodorReflexes", true)
	_ = m.SetProfileAddonEnabled(baseID, "CruxTracker", false)

	// 2. Create sub-profile "Arcanist Healer" extending "Healer"
	sub, err := m.CreateSubProfile(baseID, "Arcanist Healer")
	if err != nil {
		t.Fatalf("failed to create sub-profile: %v", err)
	}
	if sub.ParentID != baseID {
		t.Errorf("expected parent ID %s, got %s", baseID, sub.ParentID)
	}

	// 3. Sub-profile initially inherits all base profile addons
	subMap, err := m.GetProfileAddonMap(sub.ID)
	if err != nil {
		t.Fatalf("GetProfileAddonMap failed: %v", err)
	}
	if !subMap["PurgeTracker"] || !subMap["HodorReflexes"] || subMap["CruxTracker"] {
		t.Errorf("sub-profile did not inherit base addons: %+v", subMap)
	}

	// 4. Override CruxTracker in sub-profile to true
	err = m.SetProfileAddonEnabled(sub.ID, "CruxTracker", true)
	if err != nil {
		t.Fatalf("SetProfileAddonEnabled on sub-profile failed: %v", err)
	}

	subMap, _ = m.GetProfileAddonMap(sub.ID)
	if !subMap["CruxTracker"] {
		t.Errorf("expected CruxTracker to be enabled in sub-profile")
	}

	baseMap, _ := m.GetProfileAddonMap(baseID)
	if baseMap["CruxTracker"] {
		t.Errorf("base profile CruxTracker should remain false, got true")
	}

	// 5. Test GetProfileAddonDetails
	details, err := m.GetProfileAddonDetails(sub.ID)
	if err != nil {
		t.Fatalf("GetProfileAddonDetails failed: %v", err)
	}
	var cruxDetail, purgeDetail *ProfileAddonDetail
	for i := range details {
		if details[i].AddonDir == "CruxTracker" {
			cruxDetail = &details[i]
		}
		if details[i].AddonDir == "PurgeTracker" {
			purgeDetail = &details[i]
		}
	}
	if cruxDetail == nil || !cruxDetail.Overridden {
		t.Errorf("expected CruxTracker to be marked Overridden: %+v", cruxDetail)
	}
	if purgeDetail == nil || !purgeDetail.Inherited || purgeDetail.Overridden {
		t.Errorf("expected PurgeTracker to be Inherited and not Overridden: %+v", purgeDetail)
	}

	// 6. Update base profile and verify automatic cascade to sub-profile
	_ = m.SetProfileAddonEnabled(baseID, "BuffTracker", true)
	subMap, _ = m.GetProfileAddonMap(sub.ID)
	if !subMap["BuffTracker"] {
		t.Errorf("sub-profile should automatically reflect newly added parent addon")
	}

	// 7. Reset CruxTracker override in sub-profile
	err = m.ResetProfileAddonOverride(sub.ID, "CruxTracker")
	if err != nil {
		t.Fatalf("ResetProfileAddonOverride failed: %v", err)
	}
	subMap, _ = m.GetProfileAddonMap(sub.ID)
	if subMap["CruxTracker"] {
		t.Errorf("expected CruxTracker to revert to parent (false) after reset")
	}

	// 8. Test cascading sync to character linked to sub-profile
	charKey := "char:NA Megaserver-ArcanistChar"
	_ = m.LinkCharacterToProfile(charKey, sub.ID)

	// Updating base profile should cascade and update settings for ArcanistChar
	_ = m.SetProfileAddonEnabled(baseID, "RaidNotifier", true)
	settingsContent, _ := os.ReadFile(settingsPath)
	if !strings.Contains(string(settingsContent), "RaidNotifier 1") {
		t.Errorf("expected cascading sync to update linked character settings in AddOnSettings.txt")
	}

	// 9. Safe deletion of base profile converts sub-profile to standalone
	err = m.DeleteProfile(baseID)
	if err != nil {
		t.Fatalf("DeleteProfile on base profile failed: %v", err)
	}

	remaining, _ := m.ListProfiles()
	if len(remaining) != 1 {
		t.Fatalf("expected 1 remaining profile, got %d", len(remaining))
	}
	if remaining[0].ID != sub.ID {
		t.Fatalf("expected remaining profile to be %s", sub.ID)
	}
	if remaining[0].ParentID != "" {
		t.Errorf("expected parent ID to be cleared on orphaned child, got %s", remaining[0].ParentID)
	}
	// Verify standalone loadout is preserved
	convertedMap, _ := m.GetProfileAddonMap(sub.ID)
	if !convertedMap["PurgeTracker"] || !convertedMap["BuffTracker"] || !convertedMap["RaidNotifier"] {
		t.Errorf("converted standalone profile lost loadout: %+v", convertedMap)
	}
}

func TestMergeScopes_UnassignedHiddenAndCaseInsensitive(t *testing.T) {
	discovered := domain.AddonScopes{
		Accounts: []domain.AccountScope{
			{
				Key:  "account:@MainAccount",
				Name: "@MainAccount",
				Characters: []domain.CharacterScope{
					{
						Key:         "char:NA Megaserver-ActiveChar",
						Server:      "NA Megaserver",
						Name:        "ActiveChar",
						AccountName: "@MainAccount",
					},
					{
						Key:         "char:NA Megaserver-RetiredChar",
						Server:      "NA Megaserver",
						Name:        "RetiredChar",
						AccountName: "@MainAccount",
					},
				},
			},
		},
		Characters: []domain.CharacterScope{
			{
				Key:         "char:NA Megaserver-ActiveChar",
				Server:      "NA Megaserver",
				Name:        "ActiveChar",
				AccountName: "@MainAccount",
			},
			{
				Key:         "char:NA Megaserver-RetiredChar",
				Server:      "NA Megaserver",
				Name:        "RetiredChar",
				AccountName: "@MainAccount",
			},
			{
				Key:         "char:NA Megaserver-UnassignedChar",
				Server:      "NA Megaserver",
				Name:        "UnassignedChar",
				AccountName: "",
			},
		},
	}

	hiddenScopes := []string{
		"  char:na megaserver-retiredchar ",
		"CHAR:NA MEGASERVER-UNASSIGNEDCHAR",
	}

	merged := MergeScopes(discovered, nil, hiddenScopes)

	hiddenByKey := make(map[string]bool)
	for _, c := range merged.Characters {
		hiddenByKey[c.Key] = c.IsHidden
	}

	if hiddenByKey["char:NA Megaserver-ActiveChar"] {
		t.Errorf("expected ActiveChar to remain visible")
	}
	if !hiddenByKey["char:NA Megaserver-RetiredChar"] {
		t.Errorf("expected RetiredChar to be hidden across casing/whitespace")
	}
	if !hiddenByKey["char:NA Megaserver-UnassignedChar"] {
		t.Errorf("expected UnassignedChar to be hidden across casing")
	}
}

func TestManager_HideAndDisableScopes(t *testing.T) {
	tempHome := t.TempDir()
	t.Setenv("HOME", tempHome)
	t.Setenv("USERPROFILE", tempHome)

	esoDir := filepath.Join(tempHome, "Documents", "Elder Scrolls Online", "live")
	addonDir := filepath.Join(esoDir, "AddOns")
	savedVarsDir := filepath.Join(esoDir, "SavedVariables")
	os.MkdirAll(addonDir, 0755)
	os.MkdirAll(savedVarsDir, 0755)

	settingsPath := filepath.Join(esoDir, "AddOnSettings.txt")
	os.WriteFile(settingsPath, []byte(`#Version 101038
#AddOnsEnabled 1
#Default
LibAddonMenu 1

#NA Megaserver-ActiveChar
LibAddonMenu 1

#NA Megaserver-DeletedChar
LibAddonMenu 1

#EU Megaserver-OrphanChar
LibAddonMenu 1
`), 0644)

	zoContent := `ZO_Ingame_SavedVariables =
{
    ["Default"] =
    {
        ["@AccountOne"] =
        {
            ["$LastCharacterName"] = "ActiveChar",
            ["ActiveChar"] = { ["$lastPlayed"] = 1723250630 },
            ["DeletedChar"] = { ["$lastPlayed"] = 1600000000 },
        },
        ["@AccountTwo"] =
        {
            ["$LastCharacterName"] = "OtherChar",
            ["OtherChar"] = { ["$lastPlayed"] = 1723250630 },
        },
    },
}
`
	os.WriteFile(filepath.Join(savedVarsDir, "ZO_Ingame.lua"), []byte(zoContent), 0644)

	storer := &mockStorer{
		config: store.Config{
			AddonPath:          addonDir,
			SavedVariablesPath: savedVarsDir,
			ProfileLinks:       make(map[string]string),
		},
	}
	m := NewManager(storer)

	// Create a profile and link ActiveChar, DeletedChar, and OrphanChar
	if err := m.SaveProfileWithScope("Main Profile", ""); err != nil {
		t.Fatalf("SaveProfileWithScope failed: %v", err)
	}
	profs, _ := m.ListProfiles()
	pID := profs[0].ID

	if err := m.SetProfileLinkedCharacters(pID, []string{
		"char:NA Megaserver-ActiveChar",
		"char:NA Megaserver-DeletedChar",
		"char:EU Megaserver-OrphanChar",
	}); err != nil {
		t.Fatalf("SetProfileLinkedCharacters failed: %v", err)
	}

	profs, _ = m.ListProfiles()
	if len(profs[0].LinkedCharacters) != 3 {
		t.Fatalf("expected 3 linked characters before hiding, got %d", len(profs[0].LinkedCharacters))
	}

	// Hide DeletedChar and OrphanChar (case-insensitively)
	if err := m.SetScopeHidden("char:na megaserver-deletedchar", true); err != nil {
		t.Fatalf("SetScopeHidden failed: %v", err)
	}
	if err := m.SetScopeHidden("char:EU Megaserver-OrphanChar", true); err != nil {
		t.Fatalf("SetScopeHidden failed: %v", err)
	}

	// Verify ListProfiles excludes hidden characters from LinkedCharacters
	profs, _ = m.ListProfiles()
	if len(profs[0].LinkedCharacters) != 1 || profs[0].LinkedCharacters[0] != "char:NA Megaserver-ActiveChar" {
		t.Errorf("expected only ActiveChar in LinkedCharacters after hiding, got %+v", profs[0].LinkedCharacters)
	}

	// Verify GetMergedScopes marks both account-bound and unassigned characters as hidden
	scopes, err := m.GetMergedScopes()
	if err != nil {
		t.Fatalf("GetMergedScopes failed: %v", err)
	}
	hiddenFound := map[string]bool{}
	for _, c := range scopes.Characters {
		if c.IsHidden {
			hiddenFound[c.Key] = true
		}
	}
	if !hiddenFound["char:NA Megaserver-DeletedChar"] || !hiddenFound["char:EU Megaserver-OrphanChar"] {
		t.Errorf("expected DeletedChar and OrphanChar to be marked IsHidden, got %+v", hiddenFound)
	}
	if hiddenFound["char:NA Megaserver-ActiveChar"] {
		t.Errorf("ActiveChar should not be hidden")
	}

	// Verify active account character keys excludes hidden character
	activeKeys := GetActiveAccountCharacterKeys(scopes, "account:@AccountOne")
	if len(activeKeys) != 1 || activeKeys[0] != "char:NA Megaserver-ActiveChar" {
		t.Errorf("expected only ActiveChar in active account keys, got %+v", activeKeys)
	}

	// Unhide DeletedChar and verify it reappears
	if err := m.SetScopeHidden("char:NA Megaserver-DeletedChar", false); err != nil {
		t.Fatalf("SetScopeHidden(false) failed: %v", err)
	}
	profs, _ = m.ListProfiles()
	if len(profs[0].LinkedCharacters) != 2 {
		t.Errorf("expected 2 linked characters after unhiding DeletedChar, got %+v", profs[0].LinkedCharacters)
	}
}

func TestDeleteProfile_PrunesCharacterAutoSwitchMappings(t *testing.T) {
	tempDir := t.TempDir()
	t.Setenv("HOME", tempDir)
	t.Setenv("USERPROFILE", tempDir)

	addonsDir := filepath.Join(tempDir, "live", "AddOns")
	_ = os.MkdirAll(addonsDir, 0755)
	_ = os.WriteFile(filepath.Join(tempDir, "live", "AddOnSettings.txt"), []byte("#Version 101038\n#AddOnsEnabled 1\n#Default\n"), 0644)

	st := &mockStorer{
		config: store.Config{
			AddonPath: addonsDir,
		},
	}
	m := NewManager(st)
	if err := m.SaveProfile("PvE Profile"); err != nil {
		t.Fatal(err)
	}
	if err := m.SaveProfile("PvP Profile"); err != nil {
		t.Fatal(err)
	}
	profs, err := m.ListProfiles()
	if err != nil || len(profs) != 2 {
		t.Fatalf("expected 2 profiles, got %d err=%v", len(profs), err)
	}
	p1, p2 := profs[0].ID, profs[1].ID

	st.config.CharacterAutoSwitch = domain.CharacterAutoSwitchConfig{
		Enabled: true,
		Mappings: map[string]string{
			"dps+pve":  p1,
			"role:dps": p1,
			"env:pvp":  p2,
		},
	}

	if err := m.DeleteProfile(p1); err != nil {
		t.Fatalf("DeleteProfile failed: %v", err)
	}

	if _, exists := st.config.CharacterAutoSwitch.Mappings["dps+pve"]; exists {
		t.Errorf("expected dps+pve mapping to be pruned")
	}
	if _, exists := st.config.CharacterAutoSwitch.Mappings["role:dps"]; exists {
		t.Errorf("expected role:dps mapping to be pruned")
	}
	if st.config.CharacterAutoSwitch.Mappings["env:pvp"] != p2 {
		t.Errorf("expected env:pvp mapping to remain %s, got %+v", p2, st.config.CharacterAutoSwitch.Mappings)
	}
}
