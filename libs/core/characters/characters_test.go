package characters

import (
	"context"
	"image"
	"image/color"
	"image/png"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/profile"
	"gitlab.com/bherville/mundus/libs/core/store"
)

type stubStore struct {
	cfg store.Config
}

func (s *stubStore) ListInstalled() ([]domain.Addon, error)          { return nil, nil }
func (s *stubStore) Install(domain.AddonMetadata, []byte) error      { return nil }
func (s *stubStore) Remove(string) error                             { return nil }
func (s *stubStore) UpdateAddonMetadata(domain.Addon) error          { return nil }
func (s *stubStore) GetConfig() (store.Config, error)                { return s.cfg, nil }
func (s *stubStore) SaveConfig(cfg store.Config) error               { s.cfg = cfg; return nil }
func (s *stubStore) GetActiveContext() string                        { return "Live" }
func (s *stubStore) SetActiveContext(string) error                   { return nil }

func createTempPNG(t *testing.T, path string, w, h int, c color.RGBA) {
	t.Helper()
	img := image.NewRGBA(image.Rect(0, 0, w, h))
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			img.SetRGBA(x, y, c)
		}
	}
	if err := os.MkdirAll(filepath.Dir(path), 0755); err != nil {
		t.Fatal(err)
	}
	f, err := os.Create(path)
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	if err := png.Encode(f, img); err != nil {
		t.Fatal(err)
	}
}

func TestLookupAndIconURL(t *testing.T) {
	cls := ResolveClass(117, "")
	if cls.Name != "Arcanist" || cls.Slug != "arcanist" {
		t.Fatalf("unexpected class resolution: %+v", cls)
	}
	race, defAlliance := ResolveRace(7, "")
	if race.Name != "High Elf" || race.Slug != "altmer" || defAlliance != 3 {
		t.Fatalf("unexpected race resolution: %+v, alliance=%d", race, defAlliance)
	}
	if got := ResolveGender(1, ""); got != "female" {
		t.Fatalf("expected female for gender 1, got %q", got)
	}
	if got := ResolveGender(2, ""); got != "male" {
		t.Fatalf("expected male for gender 2, got %q", got)
	}
	iconURL := ResolveIconURL(`/esoui/art/icons/Gear_Altmer_Heavy_Chest_A.dds`)
	wantURL := "https://eso-hub.com/storage/icons/gear_altmer_heavy_chest_a.png"
	if iconURL != wantURL {
		t.Fatalf("ResolveIconURL = %q, want %q", iconURL, wantURL)
	}
}

func TestParserFullAndFallback(t *testing.T) {
	tmp := t.TempDir()
	svPath := filepath.Join(tmp, "MundusAdvisor.lua")
	luaContent := `MundusAdvisor_SavedVars =
{
	["modules"] =
	{
		["inventory"] =
		{
			["enabled"] = true,
			["data"] =
			{
				["accounts"] =
				{
					["@TestAcct"] =
					{
						["knownCharacters"] =
						{
							[1] =
							{
								["id"] = "1001",
								["name"] = "Basic Alt^Fx",
								["className"] = 4,
								["level"] = 22,
								["scannedAt"] = 1794700000,
								["zone"] = "Auridon",
							},
						},
					},
				},
			},
		},
		["characters"] =
		{
			["enabled"] = true,
			["data"] =
			{
				["portraitCaptureMode"] = "hotkey",
				["portrait"] =
				{
					["charId"] = "99999999",
					["charName"] = "Valmorian^Mx",
					["accountName"] = "@TestAcct",
					["requestedAt"] = 1794750000,
					["mode"] = "hotkey",
					["seq"] = 42,
				},
				["accounts"] =
				{
					["@TestAcct"] =
					{
						["characters"] =
						{
							["99999999"] =
							{
								["id"] = "99999999",
								["name"] = "Valmorian^Mx",
								["scannedAt"] = 1794750000,
								["server"] = "NA Megaserver",
								["zone"] = "Summerset",
								["race"] = { ["id"] = 7, ["name"] = "High Elf" },
								["gender"] = 2,
								["alliance"] = { ["id"] = 3, ["name"] = "Aldmeri Dominion" },
								["class"] = { ["id"] = 2, ["name"] = "Sorcerer" },
								["level"] = 50,
								["championPoints"] = { ["earned"] = 1650, ["spent"] = 1650 },
								["attributes"] = { ["health"] = 0, ["magicka"] = 64, ["stamina"] = 0 },
								["stats"] = { ["maxMagicka"] = 34200, ["spellPower"] = 5100 },
								["equipment"] =
								{
									["0"] =
									{
										["slot"] = 0,
										["name"] = "Zaan's Visage",
										["itemId"] = 139398,
										["quality"] = 5,
										["trait"] = "Divines",
										["setName"] = "Zaan",
										["level"] = 50,
										["cp"] = 160,
										["enchant"] = "Maximum Magicka",
										["icon"] = "/esoui/art/icons/gear_monster_zaan_head_a.dds",
									},
								},
								["appearance"] =
								{
									["outfit"] = { ["index"] = 1, ["name"] = "Arcane Battlemage" },
									["active"] =
									{
										["costume"] = { ["id"] = 555, ["name"] = "High Collared Coin Ball Gown", ["icon"] = "/esoui/art/icons/collectible_costume.dds" },
									},
								},
							},
						},
					},
				},
			},
		},
	},
}`
	if err := os.WriteFile(svPath, []byte(luaContent), 0644); err != nil {
		t.Fatal(err)
	}

	parser := NewParser()
	parsed, err := parser.ParseFile(svPath)
	if err != nil {
		t.Fatalf("ParseFile failed: %v", err)
	}
	if !parsed.CharactersModuleDetected {
		t.Fatal("expected CharactersModuleDetected=true")
	}
	if parsed.AddonCaptureMode != "hotkey" {
		t.Fatalf("expected AddonCaptureMode=hotkey, got %q", parsed.AddonCaptureMode)
	}
	if parsed.LastMarker == nil || parsed.LastMarker.Seq != 42 || parsed.LastMarker.CharName != "Valmorian" {
		t.Fatalf("unexpected LastMarker: %+v", parsed.LastMarker)
	}
	if len(parsed.Characters) != 2 {
		t.Fatalf("expected 2 characters, got %d", len(parsed.Characters))
	}

	var basic, full *Character
	for i := range parsed.Characters {
		c := &parsed.Characters[i]
		switch c.Name {
		case "Basic Alt":
			basic = c
		case "Valmorian":
			full = c
		}
	}
	if basic == nil || basic.DataLevel != DataLevelBasic || basic.Class.Name != "Warden" || basic.Level != 22 {
		t.Fatalf("unexpected basic character: %+v", basic)
	}
	if full == nil || full.DataLevel != DataLevelFull {
		t.Fatalf("unexpected full character: %+v", full)
	}
	if full.Race.Slug != "altmer" || full.Gender != "male" || full.Alliance.Slug != "aldmeri-dominion" {
		t.Fatalf("unexpected full identity: race=%+v gender=%q alliance=%+v", full.Race, full.Gender, full.Alliance)
	}
	if full.ChampionPoints != 1650 || full.Attributes["magicka"] != 64 || full.Stats["maxMagicka"] != 34200 {
		t.Fatalf("unexpected full stats: cp=%d attrs=%v stats=%v", full.ChampionPoints, full.Attributes, full.Stats)
	}
	if len(full.Equipment) != 1 || full.Equipment[0].SlotKey != "head" || full.Equipment[0].QualityName != "Legendary" {
		t.Fatalf("unexpected full equipment: %+v", full.Equipment)
	}
	if full.Appearance.Outfit == nil || full.Appearance.Outfit.Name != "Arcane Battlemage" {
		t.Fatalf("unexpected appearance outfit: %+v", full.Appearance)
	}
	if full.Appearance.Active["costume"].Name != "High Collared Coin Ball Gown" {
		t.Fatalf("unexpected active costume: %+v", full.Appearance.Active)
	}
}

func TestManagerMergePortraitsAndAutoCapture(t *testing.T) {
	tmp := t.TempDir()
	liveDir := filepath.Join(tmp, "live")
	addonsDir := filepath.Join(liveDir, "AddOns")
	svDir := filepath.Join(liveDir, "SavedVariables")
	ssDir := filepath.Join(liveDir, "Screenshots")
	portraitsDir := filepath.Join(tmp, "portraits")

	if err := os.MkdirAll(filepath.Join(addonsDir, "MundusAdvisor"), 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(svDir, 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(ssDir, 0755); err != nil {
		t.Fatal(err)
	}

	// AddOnSettings.txt defines two characters, one of which will be hidden.
	addonSettings := "#NA Megaserver-Valmorian\n#NA Megaserver-Hidden Mule\n"
	if err := os.WriteFile(filepath.Join(liveDir, "AddOnSettings.txt"), []byte(addonSettings), 0644); err != nil {
		t.Fatal(err)
	}

	now := time.Now().UTC()
	svLua := `MundusAdvisor_SavedVars = {
	["modules"] = {
		["characters"] = {
			["enabled"] = true,
			["data"] = {
				["portraitCaptureMode"] = "hotkey",
				["portrait"] = {
					["charId"] = "99999999",
					["charName"] = "Valmorian",
					["accountName"] = "@TestAcct",
					["requestedAt"] = ` + itoa(int(now.Unix())) + `,
					["mode"] = "hotkey",
					["seq"] = 7,
				},
				["accounts"] = {
					["@TestAcct"] = {
						["characters"] = {
							["99999999"] = {
								["id"] = "99999999",
								["name"] = "Valmorian",
								["level"] = 50,
								["race"] = { ["id"] = 1, ["name"] = "Breton" },
								["gender"] = 2,
								["class"] = { ["id"] = 6, ["name"] = "Templar" },
							},
						},
					},
				},
			},
		},
	},
}`
	if err := os.WriteFile(filepath.Join(svDir, "MundusAdvisor.lua"), []byte(svLua), 0644); err != nil {
		t.Fatal(err)
	}

	// Create a screenshot inside Screenshots dir and a symlink (which must be rejected).
	shotPath := filepath.Join(ssDir, "Screenshot_20261115.png")
	createTempPNG(t, shotPath, 1000, 800, color.RGBA{R: 120, G: 80, B: 40, A: 255})
	symlinkPath := filepath.Join(ssDir, "evil_link.png")
	_ = os.Symlink(shotPath, symlinkPath)

	st := &stubStore{
		cfg: store.Config{
			AddonPath:              addonsDir,
			SavedVariablesPath:     svDir,
			DefaultContext:         "Live",
			Contexts:               map[string]store.Context{"Live": {Name: "Live", AddonPath: addonsDir, SavedVariablesPath: svDir}},
			HiddenScopes:           []string{"char:NA Megaserver-Hidden Mule"},
			CharactersAutoPortrait: true,
		},
	}

	mgr, err := NewManager(st, portraitsDir)
	if err != nil {
		t.Fatalf("NewManager failed: %v", err)
	}

	status, err := mgr.GetShowcaseStatus()
	if err != nil {
		t.Fatal(err)
	}
	if !status.AdvisorInstalled || !status.CharactersModuleDetected || !status.SavedVariablesFound {
		t.Fatalf("unexpected showcase status: %+v", status)
	}

	chars, err := mgr.List()
	if err != nil {
		t.Fatal(err)
	}
	if len(chars) != 1 || chars[0].Name != "Valmorian" || chars[0].Key != "char:NA Megaserver-Valmorian" {
		t.Fatalf("unexpected merged chars: %+v", chars)
	}
	if chars[0].Portrait.Source != PortraitSourceGenerated {
		t.Fatalf("expected default generated portrait, got %q", chars[0].Portrait.Source)
	}

	// Symlink listing must skip evil_link.png
	shots, err := mgr.ListScreenshots()
	if err != nil || len(shots) != 1 || shots[0].Name != "Screenshot_20261115.png" {
		t.Fatalf("unexpected screenshot list: %+v (err=%v)", shots, err)
	}

	// Direct SetPortrait must reject symlinks
	if _, err := mgr.SetPortrait(chars[0].Key, symlinkPath); err == nil {
		t.Fatal("expected symlink portrait to be rejected")
	}

	// Auto capture should match seq=7 and store portrait as source="auto"
	matchedKey, err := mgr.MatchAutoCapture(now.Add(2 * time.Second))
	if err != nil || matchedKey != chars[0].Key {
		t.Fatalf("MatchAutoCapture = (%q, %v), want %q", matchedKey, err, chars[0].Key)
	}
	chars, _ = mgr.List()
	if chars[0].Portrait.Source != PortraitSourceAuto || !strings.HasPrefix(chars[0].Portrait.DataURL, "data:image/jpeg;base64,") {
		t.Fatalf("expected auto portrait with jpeg data URL, got source=%q len=%d", chars[0].Portrait.Source, len(chars[0].Portrait.DataURL))
	}

	// Manual portrait overrides auto and locks against subsequent auto captures
	manualShot := filepath.Join(tmp, "manual.png")
	createTempPNG(t, manualShot, 900, 900, color.RGBA{R: 10, G: 20, B: 200, A: 255})
	if _, err := mgr.SetPortrait(chars[0].Key, manualShot); err != nil {
		t.Fatal(err)
	}
	if _, err := mgr.portraits.SetPortrait(chars[0].Key, shotPath, PortraitSourceAuto); err != ErrManualPortraitLocked {
		t.Fatalf("expected ErrManualPortraitLocked, got %v", err)
	}

	// Clearing manual portrait returns to generated
	if err := mgr.ClearPortrait(chars[0].Key); err != nil {
		t.Fatal(err)
	}
	chars, _ = mgr.List()
	if chars[0].Portrait.Source != PortraitSourceGenerated {
		t.Fatalf("expected generated after clear, got %q", chars[0].Portrait.Source)
	}

	// Switching to emblem sets source="emblem" and blocks auto overwrite
	if ref, err := mgr.SetEmblemPortrait(chars[0].Key); err != nil || ref.Source != PortraitSourceEmblem {
		t.Fatalf("SetEmblemPortrait = (%+v, %v), want source=emblem", ref, err)
	}
	if _, err := mgr.portraits.SetPortrait(chars[0].Key, shotPath, PortraitSourceAuto); err != ErrManualPortraitLocked {
		t.Fatalf("expected ErrManualPortraitLocked on emblem mode, got %v", err)
	}
	chars, _ = mgr.List()
	if chars[0].Portrait.Source != PortraitSourceEmblem {
		t.Fatalf("expected emblem portrait source, got %q", chars[0].Portrait.Source)
	}
}

func TestParser_KnownCharactersDemographics(t *testing.T) {
	tmp := t.TempDir()
	svPath := filepath.Join(tmp, "MundusAdvisor.lua")
	lua := `MundusAdvisor_SavedVars = {
	["Default"] = {
		["@Tester"] = {
			["$AccountWide"] = {
				["modules"] = {
					["characters"] = {
						["enabled"] = true,
						["data"] = {
							["accounts"] = {
								["@Tester"] = {
									["knownCharacters"] = {
										["888888888888"] = {
											["id"] = "888888888888",
											["name"] = "Unvisited Alt^f",
											["server"] = "NA Megaserver",
											["raceId"] = 7,
											["gender"] = 2,
											["allianceId"] = 1,
											["classId"] = 117,
											["level"] = 50,
										},
									},
								},
							},
						},
					},
				},
			},
		},
	},
}`
	if err := os.WriteFile(svPath, []byte(lua), 0644); err != nil {
		t.Fatal(err)
	}

	p := NewParser()
	parsed, err := p.ParseFile(svPath)
	if err != nil {
		t.Fatalf("ParseFile failed: %v", err)
	}
	if len(parsed.Characters) != 1 {
		t.Fatalf("expected 1 character, got %d", len(parsed.Characters))
	}
	alt := parsed.Characters[0]
	if alt.Name != "Unvisited Alt" || alt.Race.Slug != "altmer" || alt.Gender != "male" || alt.Class.Slug != "arcanist" || alt.Alliance.Slug != "daggerfall-covenant" {
		t.Fatalf("unexpected alt demographics: %+v", alt)
	}
}

func TestResolveGearTypeAndWeight(t *testing.T) {
	w, it, st := ResolveGearTypeAndWeight("chest", 3, "", 2, "", 0, "", "Companion's Cuirass", "")
	if w != "Heavy" || it != "Armor" || st != "Heavy Armor" {
		t.Fatalf("explicit heavy armor = (%q, %q, %q)", w, it, st)
	}

	w, it, st = ResolveGearTypeAndWeight("hands", 0, "", 0, "", 0, "", "Companion's Bracers", "/esoui/art/icons/gear_companion_medium_hands_a.dds")
	if w != "Medium" || it != "Armor" || st != "Medium Armor" {
		t.Fatalf("inferred medium armor = (%q, %q, %q)", w, it, st)
	}

	w, it, st = ResolveGearTypeAndWeight("feet", 0, "", 0, "", 0, "", "Companion's Shoes", "")
	if w != "Light" || it != "Armor" || st != "Light Armor" {
		t.Fatalf("inferred light armor = (%q, %q, %q)", w, it, st)
	}

	w, it, st = ResolveGearTypeAndWeight("ring1", 0, "", 2, "", 0, "", "Companion's Ring", "")
	if w != "" || it != "Jewelry" || st != "Ring" {
		t.Fatalf("jewelry slot = (%q, %q, %q)", w, it, st)
	}

	w, it, st = ResolveGearTypeAndWeight("off_hand", 0, "", 1, "", 14, "", "Companion's Shield", "")
	if w != "" || it != "Shield" || st != "Shield" {
		t.Fatalf("shield slot = (%q, %q, %q)", w, it, st)
	}

	w, it, st = ResolveGearTypeAndWeight("main_hand", 0, "", 1, "", 9, "", "Companion's Restoration Staff", "")
	if w != "" || it != "Weapon" || st != "Restoration Staff" {
		t.Fatalf("weapon slot = (%q, %q, %q)", w, it, st)
	}
}

func TestParserCompanionsAndEquipment(t *testing.T) {
	tmp := t.TempDir()
	svPath := filepath.Join(tmp, "MundusAdvisor.lua")
	lua := `MundusAdvisor_SavedVars = {
	["modules"] = {
		["inventory"] = {
			["enabled"] = true,
			["data"] = {
				["accounts"] = {
					["@CompanionTester"] = {
						["collectibles"] = {
							["9353"] = { ["id"] = 9353, ["name"] = "Mirri Elendis", ["category"] = "Allies / Companions", ["unlocked"] = true },
						},
					},
				},
			},
		},
		["characters"] = {
			["enabled"] = true,
			["data"] = {
				["accounts"] = {
					["@CompanionTester"] = {
						["characters"] = {
							["77777777"] = {
								["id"] = "77777777",
								["name"] = "Serana Vane^Fx",
								["level"] = 50,
								["race"] = { ["id"] = 1, ["name"] = "Breton" },
								["gender"] = 1,
								["class"] = { ["id"] = 6, ["name"] = "Templar" },
								["companions"] = {
									["activeId"] = 6,
									["activeName"] = "Isobel Veloise^Fx",
									["roster"] = {
										["1"] = { ["defId"] = 1, ["name"] = "Bastian Hallix", ["unlocked"] = true, ["level"] = 14, ["rapport"] = 1800 },
										["6"] = { ["defId"] = 6, ["name"] = "Isobel Veloise", ["unlocked"] = true, ["isActive"] = true, ["level"] = 20, ["rapport"] = 5500 },
										["5"] = { ["defId"] = 5, ["name"] = "Ember", ["unlocked"] = true, ["level"] = 12, ["rapport"] = 950 },
										["2"] = { ["defId"] = 2, ["name"] = "Mirri Elendis", ["unlocked"] = false },
									},
									["equipment"] = {
										["0"] = { ["slot"] = 0, ["name"] = "Companion's Helm", ["quality"] = 4, ["trait"] = "Quickened", ["armorType"] = 3 },
										["2"] = { ["slot"] = 2, ["name"] = "Companion's Jack", ["quality"] = 3, ["trait"] = "Vigorous", ["armorType"] = 2 },
										["9"] = { ["slot"] = 9, ["name"] = "Companion's Shoes", ["quality"] = 2, ["trait"] = "Soothing", ["armorType"] = 1 },
										["1"] = { ["slot"] = 1, ["name"] = "Companion's Necklace", ["quality"] = 4, ["trait"] = "Quickened" },
										["4"] = { ["slot"] = 4, ["name"] = "Companion's Sword", ["quality"] = 4, ["trait"] = "Bolstered", ["weaponType"] = 3 },
										["5"] = { ["slot"] = 5, ["name"] = "Companion's Shield", ["quality"] = 3, ["trait"] = "Bolstered", ["weaponType"] = 14 },
									},
								},
							},
							["77777778"] = {
								["id"] = "77777778",
								["name"] = "Alt Fallback^Mx",
								["level"] = 12,
								["appearance"] = {
									["active"] = {
										["companion"] = { ["id"] = 9245, ["name"] = "Bastian Hallix" },
									},
								},
							},
						},
					},
				},
			},
		},
	},
}`
	if err := os.WriteFile(svPath, []byte(lua), 0644); err != nil {
		t.Fatal(err)
	}

	p := NewParser()
	parsed, err := p.ParseFile(svPath)
	if err != nil {
		t.Fatalf("ParseFile failed: %v", err)
	}
	if len(parsed.Characters) != 2 {
		t.Fatalf("expected 2 characters, got %d", len(parsed.Characters))
	}

	var mainChar, altChar *Character
	for i := range parsed.Characters {
		switch parsed.Characters[i].Name {
		case "Serana Vane":
			mainChar = &parsed.Characters[i]
		case "Alt Fallback":
			altChar = &parsed.Characters[i]
		}
	}
	if mainChar == nil || altChar == nil {
		t.Fatalf("missing expected characters in %+v", parsed.Characters)
	}

	if !mainChar.Companions.Scanned || mainChar.Companions.ActiveName != "Isobel Veloise" || mainChar.Companions.ActiveSlug != "isobel-veloise" {
		t.Fatalf("unexpected active companion: %+v", mainChar.Companions)
	}
	if mainChar.Companions.UnlockedCount != 3 || mainChar.Companions.TotalCount != 8 {
		t.Fatalf("unexpected companion counts: unlocked=%d total=%d", mainChar.Companions.UnlockedCount, mainChar.Companions.TotalCount)
	}
	if len(mainChar.Companions.ActiveEquipment) != 6 {
		t.Fatalf("expected 6 companion gear slots, got %d", len(mainChar.Companions.ActiveEquipment))
	}

	var mirri, isobel *CompanionStatus
	for i := range mainChar.Companions.Roster {
		r := &mainChar.Companions.Roster[i]
		if r.Slug == "mirri-elendis" {
			mirri = r
		}
		if r.Slug == "isobel-veloise" {
			isobel = r
		}
	}
	if mirri == nil || mirri.Unlocked || !mirri.AccountUnlocked {
		t.Fatalf("expected Mirri locked on char but account_unlocked=true, got %+v", mirri)
	}
	if isobel == nil || !isobel.IsActive || !isobel.Unlocked || isobel.Level != 20 || isobel.Rapport != 5500 || len(isobel.Equipment) != 6 {
		t.Fatalf("expected active Isobel with 6 items, got %+v", isobel)
	}

	if mainChar.Companions.ActiveEquipment[0].Weight != "Heavy" || mainChar.Companions.ActiveEquipment[0].Trait != "Quickened" {
		t.Fatalf("unexpected head gear metadata: %+v", mainChar.Companions.ActiveEquipment[0])
	}
	if mainChar.Companions.ActiveEquipment[1].ItemType != "Jewelry" || mainChar.Companions.ActiveEquipment[1].SubType != "Necklace" {
		t.Fatalf("unexpected neck gear metadata: %+v", mainChar.Companions.ActiveEquipment[1])
	}
	if mainChar.Companions.ActiveEquipment[3].ItemType != "Weapon" || mainChar.Companions.ActiveEquipment[3].SubType != "Sword" {
		t.Fatalf("unexpected weapon gear metadata: %+v", mainChar.Companions.ActiveEquipment[3])
	}
	if mainChar.Companions.ActiveEquipment[4].ItemType != "Shield" {
		t.Fatalf("unexpected shield gear metadata: %+v", mainChar.Companions.ActiveEquipment[4])
	}

	// Verify appearance.active.companion fallback on altChar
	if altChar.Companions.ActiveName != "Bastian Hallix" || altChar.Companions.UnlockedCount != 1 {
		t.Fatalf("unexpected appearance fallback companion: %+v", altChar.Companions)
	}
}

func TestParseSavedVars_AccountCompanionGearSync(t *testing.T) {
	tmp := t.TempDir()
	svPath := filepath.Join(tmp, "MundusAdvisor.lua")
	lua := `MundusAdvisor_SavedVars = {
	["modules"] = {
		["characters"] = {
			["enabled"] = true,
			["data"] = {
				["accounts"] = {
					["@TestAcct"] = {
						["companions"] = {
							["6"] = {
								["defId"] = 6,
								["collectibleId"] = 9912,
								["name"] = "Isobel Veloise",
								["level"] = 20,
								["equipment"] = {
									["0"] = { ["slot"] = 0, ["name"] = "Companion's Helm", ["quality"] = 4, ["trait"] = "Quickened", ["armorType"] = 3, ["itemType"] = 2, ["weaponType"] = 0 },
									["4"] = { ["slot"] = 4, ["name"] = "Companion's Sword", ["quality"] = 4, ["trait"] = "Bolstered", ["armorType"] = 0, ["itemType"] = 1, ["weaponType"] = 3 },
								},
							},
						},
						["characters"] = {
							["1001"] = {
								["id"] = "1001",
								["name"] = "MainHero",
								["level"] = 50,
								["companions"] = {
									["activeId"] = 0,
									["activeName"] = "",
									["roster"] = {
										["1"] = { ["defId"] = 1, ["collectibleId"] = 9245, ["name"] = "Bastian Hallix", ["unlocked"] = true, ["level"] = 15, ["equipment"] = {
											["2"] = { ["slot"] = 2, ["name"] = "Companion's Cuirass", ["quality"] = 3, ["trait"] = "Vigorous", ["armorType"] = 3, ["itemType"] = 2, ["weaponType"] = 0 },
										} },
										["6"] = { ["defId"] = 6, ["collectibleId"] = 9912, ["name"] = "Isobel Veloise", ["unlocked"] = true },
										["9"] = { ["defId"] = 9, ["collectibleId"] = 11114, ["name"] = "Azandar al-Cybiades", ["unlocked"] = false },
									},
								},
							},
							["1002"] = {
								["id"] = "1002",
								["name"] = "AltHero",
								["level"] = 50,
								["companions"] = {
									["activeId"] = 1,
									["activeName"] = "Bastian Hallix",
									["roster"] = {
										["1"] = { ["defId"] = 1, ["collectibleId"] = 9245, ["name"] = "Bastian Hallix", ["unlocked"] = true, ["isActive"] = true },
										["6"] = { ["defId"] = 6, ["collectibleId"] = 9912, ["name"] = "Isobel Veloise", ["unlocked"] = false },
									},
								},
							},
						},
					},
				},
			},
		},
	},
}`
	if err := os.WriteFile(svPath, []byte(lua), 0644); err != nil {
		t.Fatal(err)
	}

	p := NewParser()
	parsed, err := p.ParseFile(svPath)
	if err != nil {
		t.Fatalf("ParseFile failed: %v", err)
	}
	if len(parsed.Characters) != 2 {
		t.Fatalf("expected 2 characters, got %d", len(parsed.Characters))
	}

	var mainHero, altHero *Character
	for i := range parsed.Characters {
		switch parsed.Characters[i].Name {
		case "MainHero":
			mainHero = &parsed.Characters[i]
		case "AltHero":
			altHero = &parsed.Characters[i]
		}
	}
	if mainHero == nil || altHero == nil {
		t.Fatalf("missing expected characters: %+v", parsed.Characters)
	}

	findComp := func(c *Character, slug string) *CompanionStatus {
		for i := range c.Companions.Roster {
			if c.Companions.Roster[i].Slug == slug {
				return &c.Companions.Roster[i]
			}
		}
		return nil
	}

	// MainHero has Isobel unlocked and inherits Isobel's gear + level from acct.companions
	mainIsobel := findComp(mainHero, "isobel-veloise")
	if mainIsobel == nil || !mainIsobel.Unlocked || mainIsobel.Level != 20 || len(mainIsobel.Equipment) != 2 {
		t.Fatalf("expected MainHero Isobel hydrated with level=20 and 2 items, got %+v", mainIsobel)
	}
	// AltHero has Bastian active and inherits Bastian's gear + level from MainHero's scan
	altBastian := findComp(altHero, "bastian-hallix")
	if altBastian == nil || !altBastian.IsActive || altBastian.Level != 15 || len(altBastian.Equipment) != 1 {
		t.Fatalf("expected AltHero Bastian hydrated with level=15 and 1 item, got %+v", altBastian)
	}
	if len(altHero.Companions.ActiveEquipment) != 1 || altHero.Companions.ActiveEquipment[0].Weight != "Heavy" {
		t.Fatalf("expected AltHero ActiveEquipment hydrated, got %+v", altHero.Companions.ActiveEquipment)
	}
	// AltHero has Isobel LOCKED -> must remain locked with empty equipment
	altIsobel := findComp(altHero, "isobel-veloise")
	if altIsobel == nil || altIsobel.Unlocked || len(altIsobel.Equipment) != 0 || altIsobel.Level != 0 {
		t.Fatalf("expected locked Isobel on AltHero to stay empty, got %+v", altIsobel)
	}
}

func TestParseSavedVars_AccountCompanionLevelAndNewerGearSync(t *testing.T) {
	tmp := t.TempDir()
	svPath := filepath.Join(tmp, "MundusAdvisor.lua")
	lua := `MundusAdvisor_SavedVars = {
	["modules"] = {
		["inventory"] = {
			["enabled"] = true,
			["data"] = {
				["accounts"] = {
					["@TestAcct"] = {
						["collectibles"] = {
							["9353"] = { ["id"] = 9353, ["name"] = "Mirri Elendis", ["category"] = "Allies / Companions", ["unlocked"] = true },
						},
					},
				},
			},
		},
		["characters"] = {
			["enabled"] = true,
			["data"] = {
				["accounts"] = {
					["@TestAcct"] = {
						["companions"] = {
							["1"] = {
								["defId"] = 1,
								["collectibleId"] = 9245,
								["name"] = "Bastian Hallix",
								["level"] = 20,
								["scannedAt"] = 2000,
								["equipment"] = {
									["0"] = { ["slot"] = 0, ["name"] = "Companion's Helm", ["quality"] = 3, ["trait"] = "Quickened", ["armorType"] = 2, ["itemType"] = 2, ["weaponType"] = 0 },
									["2"] = { ["slot"] = 2, ["name"] = "Companion's Jack", ["quality"] = 3, ["trait"] = "Quickened", ["armorType"] = 2, ["itemType"] = 2, ["weaponType"] = 0 },
								},
							},
						},
						["characters"] = {
							["1001"] = {
								["id"] = "1001",
								["name"] = "Layla Motierre",
								["level"] = 50,
								["scannedAt"] = 2000,
								["companions"] = {
									["activeId"] = 1,
									["activeName"] = "Bastian Hallix",
									["roster"] = {
										["1"] = { ["defId"] = 1, ["collectibleId"] = 9245, ["name"] = "Bastian Hallix", ["unlocked"] = true, ["isActive"] = true, ["level"] = 20, ["equipment"] = {
											["0"] = { ["slot"] = 0, ["name"] = "Companion's Helm", ["quality"] = 3, ["trait"] = "Quickened", ["armorType"] = 2, ["itemType"] = 2, ["weaponType"] = 0 },
											["2"] = { ["slot"] = 2, ["name"] = "Companion's Jack", ["quality"] = 3, ["trait"] = "Quickened", ["armorType"] = 2, ["itemType"] = 2, ["weaponType"] = 0 },
										} },
										["2"] = { ["defId"] = 2, ["collectibleId"] = 9353, ["name"] = "Mirri Elendis", ["unlocked"] = true, ["level"] = 18, ["equipment"] = {
											["4"] = { ["slot"] = 4, ["name"] = "Companion's Bow", ["quality"] = 4, ["trait"] = "Aggressive", ["itemType"] = 1, ["weaponType"] = 8 },
										} },
									},
								},
							},
							["1002"] = {
								["id"] = "1002",
								["name"] = "AltHero",
								["level"] = 50,
								["scannedAt"] = 1000,
								["companions"] = {
									["activeId"] = 1,
									["activeName"] = "Bastian Hallix",
									["roster"] = {
										["1"] = { ["defId"] = 1, ["collectibleId"] = 9245, ["name"] = "Bastian Hallix", ["unlocked"] = true, ["isActive"] = true, ["level"] = 15, ["equipment"] = {
											["0"] = { ["slot"] = 0, ["name"] = "Companion's Helm", ["quality"] = 2, ["trait"] = "Bolstered", ["armorType"] = 2, ["itemType"] = 2, ["weaponType"] = 0 },
											["2"] = { ["slot"] = 2, ["name"] = "Companion's Jack", ["quality"] = 2, ["trait"] = "Bolstered", ["armorType"] = 2, ["itemType"] = 2, ["weaponType"] = 0 },
										} },
										["2"] = { ["defId"] = 2, ["collectibleId"] = 9353, ["name"] = "Mirri Elendis", ["unlocked"] = false },
									},
								},
							},
						},
					},
				},
			},
		},
	},
}`
	if err := os.WriteFile(svPath, []byte(lua), 0644); err != nil {
		t.Fatal(err)
	}

	p := NewParser()
	parsed, err := p.ParseFile(svPath)
	if err != nil {
		t.Fatalf("ParseFile failed: %v", err)
	}

	var altHero *Character
	for i := range parsed.Characters {
		if parsed.Characters[i].Name == "AltHero" {
			altHero = &parsed.Characters[i]
		}
	}
	if altHero == nil {
		t.Fatalf("expected AltHero")
	}

	findComp := func(c *Character, slug string) *CompanionStatus {
		for i := range c.Companions.Roster {
			if c.Companions.Roster[i].Slug == slug {
				return &c.Companions.Roster[i]
			}
		}
		return nil
	}

	// Bastian leveled up to 20 and upgraded from Green (2) to Blue (3) on Layla at t=2000 -> AltHero at t=1000 must reflect both!
	altBastian := findComp(altHero, "bastian-hallix")
	if altBastian == nil || altBastian.Level != 20 {
		t.Fatalf("expected AltHero Bastian leveled to 20, got %+v", altBastian)
	}
	if len(altBastian.Equipment) != 2 || altBastian.Equipment[0].Quality != 3 {
		t.Fatalf("expected AltHero Bastian upgraded to Superior (quality 3) gear, got %+v", altBastian.Equipment)
	}
	if len(altHero.Companions.ActiveEquipment) != 2 || altHero.Companions.ActiveEquipment[0].Quality != 3 {
		t.Fatalf("expected AltHero ActiveEquipment synced to quality 3, got %+v", altHero.Companions.ActiveEquipment)
	}

	// Account-unlocked Mirri (quest pending on AltHero) must remain Unlocked=false without inheriting another character's level or gear.
	altMirri := findComp(altHero, "mirri-elendis")
	if altMirri == nil || altMirri.Unlocked || !altMirri.AccountUnlocked || altMirri.Level != 0 || len(altMirri.Equipment) != 0 {
		t.Fatalf("expected unowned Mirri on AltHero to stay Unlocked=false with no inherited level/gear, got %+v", altMirri)
	}
}

func TestParseSavedVars_PerCharacterCompanionOwnershipIsolation(t *testing.T) {
	tmp := t.TempDir()
	svPath := filepath.Join(tmp, "MundusAdvisor.lua")
	lua := `MundusAdvisor_SavedVars = {
	["modules"] = {
		["inventory"] = {
			["enabled"] = true,
			["data"] = {
				["accounts"] = {
					["@TestAcct"] = {
						["collectibles"] = {
							["9245"] = { ["id"] = 9245, ["name"] = "Bastian Hallix", ["category"] = "Allies / Companions", ["unlocked"] = true },
							["9353"] = { ["id"] = 9353, ["name"] = "Mirri Elendis", ["category"] = "Allies / Companions", ["unlocked"] = true },
							["9911"] = { ["id"] = 9911, ["name"] = "Ember", ["category"] = "Allies / Companions", ["unlocked"] = true },
							["9912"] = { ["id"] = 9912, ["name"] = "Isobel Veloise", ["category"] = "Allies / Companions", ["unlocked"] = true },
							["11113"] = { ["id"] = 11113, ["name"] = "Sharp-as-Night", ["category"] = "Allies / Companions", ["unlocked"] = true },
							["11114"] = { ["id"] = 11114, ["name"] = "Azandar al-Cybiades", ["category"] = "Allies / Companions", ["unlocked"] = true },
							["12172"] = { ["id"] = 12172, ["name"] = "Tanlorin", ["category"] = "Allies / Companions", ["unlocked"] = true },
							["12173"] = { ["id"] = 12173, ["name"] = "Zerith-var", ["category"] = "Allies / Companions", ["unlocked"] = true },
						},
					},
				},
			},
		},
		["characters"] = {
			["enabled"] = true,
			["data"] = {
				["accounts"] = {
					["@TestAcct"] = {
						["companions"] = {
							["1"] = { ["defId"] = 1, ["collectibleId"] = 9245, ["name"] = "Bastian Hallix", ["level"] = 20, ["scannedAt"] = 2000, ["equipment"] = {
								["2"] = { ["slot"] = 2, ["name"] = "Bastian Cuirass", ["quality"] = 4, ["armorType"] = 3 },
							} },
							["2"] = { ["defId"] = 2, ["collectibleId"] = 9353, ["name"] = "Mirri Elendis", ["level"] = 20, ["scannedAt"] = 2000, ["equipment"] = {
								["4"] = { ["slot"] = 4, ["name"] = "Mirri Bow", ["quality"] = 3, ["weaponType"] = 8 },
							} },
							["5"] = { ["defId"] = 5, ["collectibleId"] = 9911, ["name"] = "Ember", ["level"] = 20, ["scannedAt"] = 2000, ["equipment"] = {
								["4"] = { ["slot"] = 4, ["name"] = "Ember Staff", ["quality"] = 4, ["weaponType"] = 15 },
							} },
							["6"] = { ["defId"] = 6, ["collectibleId"] = 9912, ["name"] = "Isobel Veloise", ["level"] = 20, ["scannedAt"] = 2000, ["equipment"] = {
								["0"] = { ["slot"] = 0, ["name"] = "Isobel Helm", ["quality"] = 4, ["armorType"] = 3 },
							} },
							["8"] = { ["defId"] = 8, ["collectibleId"] = 11113, ["name"] = "Sharp-as-Night", ["level"] = 20, ["scannedAt"] = 2000, ["equipment"] = {
								["2"] = { ["slot"] = 2, ["name"] = "Sharp Jack", ["quality"] = 3, ["armorType"] = 2 },
							} },
							["9"] = { ["defId"] = 9, ["collectibleId"] = 11114, ["name"] = "Azandar al-Cybiades", ["level"] = 20, ["scannedAt"] = 2000, ["equipment"] = {
								["2"] = { ["slot"] = 2, ["name"] = "Azandar Robe", ["quality"] = 2, ["armorType"] = 1 },
							} },
							["12"] = { ["defId"] = 12, ["collectibleId"] = 12172, ["name"] = "Tanlorin", ["level"] = 18, ["scannedAt"] = 2000, ["equipment"] = {
								["2"] = { ["slot"] = 2, ["name"] = "Tanlorin Jerkin", ["quality"] = 3, ["armorType"] = 2 },
							} },
							["13"] = { ["defId"] = 13, ["collectibleId"] = 12173, ["name"] = "Zerith-var", ["level"] = 17, ["scannedAt"] = 2000, ["equipment"] = {
								["2"] = { ["slot"] = 2, ["name"] = "Zerith Cuirass", ["quality"] = 4, ["armorType"] = 3 },
							} },
						},
						["knownCharacters"] = {
							["3003"] = { ["id"] = "3003", ["name"] = "UnscannedAlt", ["level"] = 10 },
						},
						["characters"] = {
							["3001"] = {
								["id"] = "3001",
								["name"] = "Kylia Stomaire",
								["level"] = 50,
								["scannedAt"] = 1500,
								["companions"] = {
									["activeId"] = 6,
									["activeName"] = "Isobel Veloise",
									["roster"] = {
										["1"] = { ["defId"] = 1, ["name"] = "Bastian Hallix", ["unlocked"] = true },
										["2"] = { ["defId"] = 2, ["name"] = "Mirri Elendis", ["unlocked"] = true },
										["5"] = { ["defId"] = 5, ["name"] = "Ember", ["unlocked"] = false },
										["6"] = { ["defId"] = 6, ["name"] = "Isobel Veloise", ["unlocked"] = true, ["isActive"] = true },
										["8"] = { ["defId"] = 8, ["name"] = "Sharp-as-Night", ["unlocked"] = false },
										["9"] = { ["defId"] = 9, ["name"] = "Azandar al-Cybiades", ["unlocked"] = false },
										["12"] = { ["defId"] = 12, ["name"] = "Tanlorin", ["unlocked"] = false },
										["13"] = { ["defId"] = 13, ["name"] = "Zerith-var", ["unlocked"] = false },
									},
								},
							},
							["3002"] = {
								["id"] = "3002",
								["name"] = "LegacyChar",
								["level"] = 50,
								["scannedAt"] = 1600,
								["companions"] = {
									["unlocked"] = {
										["1"] = true,
										["2"] = true,
									},
								},
							},
						},
					},
				},
			},
		},
	},
}`
	if err := os.WriteFile(svPath, []byte(lua), 0644); err != nil {
		t.Fatal(err)
	}

	p := NewParser()
	parsed, err := p.ParseFile(svPath)
	if err != nil {
		t.Fatalf("ParseFile failed: %v", err)
	}

	var kylia, legacy, unscanned *Character
	for i := range parsed.Characters {
		switch parsed.Characters[i].Name {
		case "Kylia Stomaire":
			kylia = &parsed.Characters[i]
		case "LegacyChar":
			legacy = &parsed.Characters[i]
		case "UnscannedAlt":
			unscanned = &parsed.Characters[i]
		}
	}
	if kylia == nil || legacy == nil || unscanned == nil {
		t.Fatalf("missing expected characters in %+v", parsed.Characters)
	}

	if !kylia.Companions.Scanned {
		t.Fatalf("expected Kylia Stomaire companions to be Scanned=true")
	}
	if kylia.Companions.UnlockedCount != 3 || kylia.Companions.TotalCount != 8 {
		t.Fatalf("expected Kylia Stomaire to have 3/8 companions owned, got %d/%d", kylia.Companions.UnlockedCount, kylia.Companions.TotalCount)
	}
	if kylia.Companions.ActiveName != "Isobel Veloise" {
		t.Fatalf("expected Kylia active companion Isobel Veloise, got %q", kylia.Companions.ActiveName)
	}

	ownedExpected := map[string]bool{
		"bastian-hallix": true,
		"mirri-elendis":  true,
		"isobel-veloise": true,
	}
	for _, comp := range kylia.Companions.Roster {
		if ownedExpected[comp.Slug] {
			if !comp.Unlocked {
				t.Fatalf("expected %s to be Unlocked=true on Kylia, got %+v", comp.Name, comp)
			}
			if comp.Level != 20 || len(comp.Equipment) == 0 {
				t.Fatalf("expected owned %s on Kylia to hydrate cached level & gear, got %+v", comp.Name, comp)
			}
			if comp.Slug == "isobel-veloise" && !comp.IsActive {
				t.Fatalf("expected Isobel Veloise to be IsActive=true on Kylia")
			}
		} else {
			if comp.Unlocked || comp.IsActive {
				t.Fatalf("expected %s to be Unlocked=false and IsActive=false on Kylia, got %+v", comp.Name, comp)
			}
			if !comp.AccountUnlocked {
				t.Fatalf("expected %s to retain AccountUnlocked=true informational flag, got %+v", comp.Name, comp)
			}
			if comp.Level != 0 || len(comp.Equipment) != 0 {
				t.Fatalf("expected unowned %s on Kylia to have no inherited level/gear, got %+v", comp.Name, comp)
			}
		}
	}

	if !legacy.Companions.Scanned || legacy.Companions.UnlockedCount != 2 || legacy.Companions.TotalCount != 8 {
		t.Fatalf("expected LegacyChar 2/8 unlocked, got scanned=%v %d/%d", legacy.Companions.Scanned, legacy.Companions.UnlockedCount, legacy.Companions.TotalCount)
	}

	if unscanned.Companions.Scanned || unscanned.Companions.UnlockedCount != 0 || unscanned.Companions.TotalCount != 8 {
		t.Fatalf("expected UnscannedAlt Scanned=false and 0/8 unlocked, got scanned=%v %d/%d", unscanned.Companions.Scanned, unscanned.Companions.UnlockedCount, unscanned.Companions.TotalCount)
	}
	for _, comp := range unscanned.Companions.Roster {
		if comp.Unlocked || comp.Level != 0 || len(comp.Equipment) != 0 {
			t.Fatalf("expected UnscannedAlt companion %s to remain empty/unowned, got %+v", comp.Name, comp)
		}
	}
}

func TestSavedVarsWatcher_EmitsOnUpdate(t *testing.T) {
	tmp := t.TempDir()
	svDir := filepath.Join(tmp, "SavedVariables")
	if err := os.MkdirAll(svDir, 0755); err != nil {
		t.Fatal(err)
	}
	svPath := filepath.Join(svDir, "MundusAdvisor.lua")
	if err := os.WriteFile(svPath, []byte(`MundusAdvisor_SavedVars = {}`), 0644); err != nil {
		t.Fatal(err)
	}

	st := &stubStore{
		cfg: store.Config{SavedVariablesPath: svDir},
	}

	mgr, err := NewManager(st, filepath.Join(tmp, "portraits"))
	if err != nil {
		t.Fatal(err)
	}

	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	updated := make(chan struct{}, 4)
	mgr.StartSavedVarsWatcher(ctx, func() {
		select {
		case updated <- struct{}{}:
		default:
		}
	})

	// Allow watcher goroutine to register fsnotify watch.
	time.Sleep(100 * time.Millisecond)

	if err := os.WriteFile(svPath, []byte(`MundusAdvisor_SavedVars = { ["version"] = 2 }`), 0644); err != nil {
		t.Fatal(err)
	}

	select {
	case <-updated:
	case <-time.After(3 * time.Second):
		t.Fatal("expected StartSavedVarsWatcher to notify when MundusAdvisor.lua changes")
	}
}

func setupTagTestEnv(t *testing.T) (string, string, *stubStore, *Manager) {
	t.Helper()
	tmp := t.TempDir()
	t.Setenv("HOME", tmp)
	t.Setenv("USERPROFILE", tmp)

	liveDir := filepath.Join(tmp, "live")
	addonsDir := filepath.Join(liveDir, "AddOns")
	svDir := filepath.Join(liveDir, "SavedVariables")
	if err := os.MkdirAll(addonsDir, 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(svDir, 0755); err != nil {
		t.Fatal(err)
	}

	settingsPath := filepath.Join(liveDir, "AddOnSettings.txt")
	initialSettings := strings.Join([]string{
		"#Version 101038",
		"#AddOnsEnabled 1",
		"#Default",
		"LibAddonMenu 1",
		"CombatMetrics 0",
		"PvPMeter 0",
		"#NA Megaserver-Valmorian",
		"CombatMetrics 0",
		"PvPMeter 0",
		"#NA Megaserver-OtherChar",
		"CombatMetrics 1",
		"PvPMeter 0",
		"",
	}, "\n")
	if err := os.WriteFile(settingsPath, []byte(initialSettings), 0644); err != nil {
		t.Fatal(err)
	}

	st := &stubStore{
		cfg: store.Config{
			AddonPath:          addonsDir,
			SavedVariablesPath: svDir,
			DefaultContext:     "Live",
			Contexts: map[string]store.Context{
				"Live": {Name: "Live", AddonPath: addonsDir, SavedVariablesPath: svDir},
			},
		},
	}

	mgr, err := NewManager(st, filepath.Join(tmp, "portraits"))
	if err != nil {
		t.Fatal(err)
	}
	return tmp, settingsPath, st, mgr
}

func createSavedTestProfile(t *testing.T, st store.LocalStorer, name string, addons map[string]bool) profile.Profile {
	t.Helper()
	pm := profile.NewManager(st)
	if err := pm.SaveProfile(name); err != nil {
		t.Fatalf("SaveProfile(%s) failed: %v", name, err)
	}
	profiles, err := pm.ListProfiles()
	if err != nil {
		t.Fatalf("ListProfiles failed: %v", err)
	}
	var created profile.Profile
	for _, p := range profiles {
		if p.Name == name {
			created = p
		}
	}
	if created.ID == "" {
		t.Fatalf("expected created profile %q to have an ID", name)
	}
	for addonDir, enabled := range addons {
		if err := pm.SetProfileAddonEnabled(created.ID, addonDir, enabled); err != nil {
			t.Fatalf("SetProfileAddonEnabled(%s, %s) failed: %v", created.ID, addonDir, err)
		}
	}
	return created
}

func TestNormalizeCharacterTagsAndMappingKeys(t *testing.T) {
	if r, err := NormalizeRole(" DPS "); err != nil || r != RoleDPS {
		t.Fatalf("expected dps, got %q err=%v", r, err)
	}
	if r, err := NormalizeRole("None"); err != nil || r != RoleNone {
		t.Fatalf("expected empty role for None, got %q err=%v", r, err)
	}
	if _, err := NormalizeRole("bard"); err == nil {
		t.Fatalf("expected error for invalid role")
	}

	if e, err := NormalizeEnvironment("PvP"); err != nil || e != EnvironmentPvP {
		t.Fatalf("expected pve/pvp normalized, got %q err=%v", e, err)
	}
	if e, err := NormalizeEnvironment("unset"); err != nil || e != EnvironmentNone {
		t.Fatalf("expected empty env for unset, got %q err=%v", e, err)
	}
	if _, err := NormalizeEnvironment("arena"); err == nil {
		t.Fatalf("expected error for invalid environment")
	}

	if k, err := NormalizeAutoSwitchMappingKey("DPS|PvE"); err != nil || k != "dps+pve" {
		t.Fatalf("expected dps+pve, got %q err=%v", k, err)
	}
	if k, err := NormalizeAutoSwitchMappingKey("ROLE:Healer"); err != nil || k != "role:healer" {
		t.Fatalf("expected role:healer, got %q err=%v", k, err)
	}
	if k, err := NormalizeAutoSwitchMappingKey("env:pvp"); err != nil || k != "env:pvp" {
		t.Fatalf("expected env:pvp, got %q err=%v", k, err)
	}
	if _, err := NormalizeAutoSwitchMappingKey("invalid+key"); err == nil {
		t.Fatalf("expected error for invalid mapping key")
	}
}

func TestCharacterTags_PersistenceAndOffByDefaultSafety(t *testing.T) {
	_, settingsPath, st, mgr := setupTagTestEnv(t)
	pDps := createSavedTestProfile(t, st, "DPS PvE", map[string]bool{
		"CombatMetrics": true,
		"PvPMeter":      false,
	})

	// Configure a mapping while Enabled remains false (off by default)
	cfg, err := mgr.SetAutoSwitchConfig(domain.CharacterAutoSwitchConfig{
		Enabled: false,
		Mappings: map[string]string{
			"dps+pve": pDps.ID,
		},
	})
	if err != nil {
		t.Fatalf("SetAutoSwitchConfig failed: %v", err)
	}
	if cfg.Enabled {
		t.Fatalf("expected Enabled=false")
	}

	beforeBytes, err := os.ReadFile(settingsPath)
	if err != nil {
		t.Fatal(err)
	}

	res, err := mgr.SetCharacterTags("char:NA Megaserver-Valmorian", []string{"role: DPS", "env:PvE", "trial-ready"})
	if err != nil {
		t.Fatalf("SetCharacterTags failed: %v", err)
	}
	if res.Character.Role != RoleDPS || res.Character.Environment != EnvironmentPvE {
		t.Fatalf("unexpected updated character derived role/env: %+v", res.Character)
	}
	if !reflect.DeepEqual(res.Character.Tags, []string{"role:dps", "environment:pve", "trial-ready"}) {
		t.Fatalf("unexpected updated character tags: %v", res.Character.Tags)
	}
	if res.SwitchedProfileID != "" {
		t.Fatalf("expected no profile switch when auto-switch is disabled, got %q", res.SwitchedProfileID)
	}

	afterBytes, err := os.ReadFile(settingsPath)
	if err != nil {
		t.Fatal(err)
	}
	if string(beforeBytes) != string(afterBytes) {
		t.Fatalf("expected AddOnSettings.txt to remain untouched when auto-switch is disabled")
	}

	// Verify List() hydrates persisted tags
	chars, err := mgr.List()
	if err != nil {
		t.Fatalf("List failed: %v", err)
	}
	var valmorian *Character
	for i := range chars {
		if chars[i].Key == "char:NA Megaserver-Valmorian" {
			valmorian = &chars[i]
		}
	}
	if valmorian == nil || valmorian.Role != RoleDPS || valmorian.Environment != EnvironmentPvE ||
		!reflect.DeepEqual(valmorian.Tags, []string{"role:dps", "environment:pve", "trial-ready"}) {
		t.Fatalf("expected List() to hydrate Tags + Role=dps, Environment=pve, got %+v", valmorian)
	}

	// Clearing tags removes entry from config
	res, err = mgr.SetCharacterTags("Valmorian", nil)
	if err != nil {
		t.Fatalf("clearing tags failed: %v", err)
	}
	if res.Character.Role != "" || res.Character.Environment != "" || len(res.Character.Tags) != 0 {
		t.Fatalf("expected cleared tags, got tags=%v role=%q env=%q", res.Character.Tags, res.Character.Role, res.Character.Environment)
	}
	if _, exists := st.cfg.CharacterTags["char:NA Megaserver-Valmorian"]; exists {
		t.Fatalf("expected CharacterTags entry to be deleted when tags are cleared")
	}
}

func TestCharacterTags_LegacyMigrationWithoutResurrection(t *testing.T) {
	_, _, st, mgr := setupTagTestEnv(t)
	st.cfg.CharacterTags = map[string]domain.CharacterTags{
		"char:NA Megaserver-Valmorian": {
			Role:        "tank",
			Environment: "pve",
		},
	}

	chars, err := mgr.List()
	if err != nil {
		t.Fatalf("List failed: %v", err)
	}
	var valmorian *Character
	for i := range chars {
		if chars[i].Key == "char:NA Megaserver-Valmorian" {
			valmorian = &chars[i]
		}
	}
	if valmorian == nil || !reflect.DeepEqual(valmorian.Tags, []string{"role:tank", "environment:pve"}) {
		t.Fatalf("expected legacy role/env migrated on load, got %+v", valmorian)
	}

	// Remove role:tank, keeping only environment:pve
	if _, err := mgr.SetCharacterTags(valmorian.Key, []string{"environment:pve"}); err != nil {
		t.Fatalf("SetCharacterTags failed: %v", err)
	}

	// Reloading must NOT resurrect role:tank
	reloaded, err := mgr.Get(valmorian.Key)
	if err != nil {
		t.Fatalf("Get after update failed: %v", err)
	}
	if !reflect.DeepEqual(reloaded.Tags, []string{"environment:pve"}) || reloaded.Role != "" || reloaded.Environment != EnvironmentPvE {
		t.Fatalf("expected role:tank to stay removed, got tags=%v role=%q env=%q", reloaded.Tags, reloaded.Role, reloaded.Environment)
	}
}

func TestCharacterTags_AutoSwitchPrecedenceScopedAndMissingProfile(t *testing.T) {
	_, settingsPath, st, mgr := setupTagTestEnv(t)

	pCombo := createSavedTestProfile(t, st, "Healer PvP", map[string]bool{
		"CombatMetrics": false,
		"PvPMeter":      true,
	})
	pRole := createSavedTestProfile(t, st, "Healer Fallback", map[string]bool{
		"CombatMetrics": true,
		"PvPMeter":      false,
	})
	pEnv := createSavedTestProfile(t, st, "PvP Fallback", map[string]bool{
		"CombatMetrics": false,
		"PvPMeter":      true,
	})

	_, err := mgr.SetAutoSwitchConfig(domain.CharacterAutoSwitchConfig{
		Enabled: true,
		Mappings: map[string]string{
			"healer+pvp":  pCombo.ID,
			"role:healer": pRole.ID,
			"env:pvp":     pEnv.ID,
			"tank+pve":    "missing-profile-id",
		},
	})
	if err != nil {
		t.Fatalf("SetAutoSwitchConfig failed: %v", err)
	}

	// 1. Specificity precedence (role:healer + environment:pvp beats single-tag rules) and strictly scoped to Valmorian
	res, err := mgr.SetCharacterTags("Valmorian", []string{"role:healer", "environment:pvp"})
	if err != nil {
		t.Fatalf("SetCharacterTags healer+pvp failed: %v", err)
	}
	if res.SwitchedProfileID != pCombo.ID || res.SwitchedProfileName != "Healer PvP" {
		t.Fatalf("expected combo profile %s, got %+v", pCombo.ID, res)
	}

	valScope, err := profile.ParseAddOnSettingsScoped(settingsPath, "char:NA Megaserver-Valmorian", nil)
	if err != nil {
		t.Fatal(err)
	}
	if valScope["PvPMeter"] != true || valScope["CombatMetrics"] != false {
		t.Fatalf("expected Valmorian scoped settings to reflect Healer PvP profile, got %+v", valScope)
	}

	otherScope, err := profile.ParseAddOnSettingsScoped(settingsPath, "char:NA Megaserver-OtherChar", nil)
	if err != nil {
		t.Fatal(err)
	}
	if otherScope["CombatMetrics"] != true || otherScope["PvPMeter"] != false {
		t.Fatalf("expected OtherChar to remain untouched, got %+v", otherScope)
	}

	// 2. Role fallback (healer + pve -> role:healer)
	res, err = mgr.SetCharacterTags("Valmorian", []string{"role:healer", "environment:pve"})
	if err != nil {
		t.Fatalf("SetCharacterTags healer+pve failed: %v", err)
	}
	if res.SwitchedProfileID != pRole.ID {
		t.Fatalf("expected role fallback profile %s, got %+v", pRole.ID, res)
	}

	// 3. Environment fallback (dps + pvp -> env:pvp)
	res, err = mgr.SetCharacterTags("Valmorian", []string{"role:dps", "environment:pvp"})
	if err != nil {
		t.Fatalf("SetCharacterTags dps+pvp failed: %v", err)
	}
	if res.SwitchedProfileID != pEnv.ID {
		t.Fatalf("expected env fallback profile %s, got %+v", pEnv.ID, res)
	}

	// 4. Manual link precedence prevents auto-switch from overriding manually pinned profile
	pManual := createSavedTestProfile(t, st, "Manual Pin", map[string]bool{
		"CombatMetrics": true,
		"PvPMeter":      true,
	})
	st.cfg.ProfileLinks = map[string]string{
		"char:NA Megaserver-Valmorian": pManual.ID,
	}
	res, err = mgr.SetCharacterTags("Valmorian", []string{"role:healer", "environment:pvp"})
	if err != nil {
		t.Fatalf("SetCharacterTags with manual link failed: %v", err)
	}
	if res.LinkSource != "manual" || res.MatchedProfileID != pManual.ID || res.AutoSwitchSkipped != "manual_link" {
		t.Fatalf("expected manual link to take precedence and skip auto-switch, got %+v", res)
	}
	st.cfg.ProfileLinks = nil

	// 5. Clearing tags never triggers profile switching
	res, err = mgr.SetCharacterTags("Valmorian", nil)
	if err != nil {
		t.Fatalf("SetCharacterTags clear failed: %v", err)
	}
	if res.SwitchedProfileID != "" || res.AutoSwitchError != "" {
		t.Fatalf("expected no switch when tags cleared, got %+v", res)
	}
}

func TestParser_ActiveMountAndNonCombatPet(t *testing.T) {
	tmp := t.TempDir()
	svPath := filepath.Join(tmp, "MundusAdvisor.lua")
	luaContent := `MundusAdvisor_SavedVars =
{
	["modules"] =
	{
		["characters"] =
		{
			["enabled"] = true,
			["data"] =
			{
				["accounts"] =
				{
					["@TestAcct"] =
					{
						["characters"] =
						{
							["10000001"] =
							{
								["id"] = "10000001",
								["name"] = "TopLevelHero",
								["level"] = 50,
								["activeMount"] = {
									["id"] = 1234,
									["name"] = "Senche-Raht^Mx",
									["icon"] = "/esoui/art/icons/mount_senche_raht.dds",
								},
								["activeNonCombatPet"] = {
									["id"] = 5678,
									["name"] = "Bantam Guar^n",
									["icon"] = "/esoui/art/icons/pet_bantam_guar.dds",
								},
								["appearance"] = {
									["active"] = {
										["costume"] = { ["id"] = 555, ["name"] = "Noble Suit" },
										["mount"] = { ["id"] = 9999, ["name"] = "Fallback Horse" },
										["non_combat_pet"] = { ["id"] = 8888, ["name"] = "Fallback Cat" },
									},
								},
							},
							["10000002"] =
							{
								["id"] = "10000002",
								["name"] = "AppearanceAliasHero",
								["level"] = 45,
								["appearance"] = {
									["active"] = {
										["mount"] = {
											["id"] = 2222,
											["name"] = "White Mane Horse^M",
											["icon"] = "/esoui/art/icons/mount_horse_white.dds",
										},
										["pet"] = {
											["id"] = 3333,
											["name"] = "Alfiq Banker^F",
											["icon"] = "/esoui/art/icons/pet_alfiq.dds",
										},
									},
								},
							},
							["10000003"] =
							{
								["id"] = "10000003",
								["name"] = "NoMountPetHero",
								["level"] = 10,
								["activeMount"] = { ["id"] = 0, ["name"] = "" },
							},
						},
					},
				},
			},
		},
	},
}`
	if err := os.WriteFile(svPath, []byte(luaContent), 0644); err != nil {
		t.Fatal(err)
	}

	parser := NewParser()
	parsed, err := parser.ParseFile(svPath)
	if err != nil {
		t.Fatalf("ParseFile failed: %v", err)
	}
	if len(parsed.Characters) != 3 {
		t.Fatalf("expected 3 characters, got %d", len(parsed.Characters))
	}

	byName := make(map[string]*Character, len(parsed.Characters))
	for i := range parsed.Characters {
		c := &parsed.Characters[i]
		byName[c.Name] = c
	}

	top := byName["TopLevelHero"]
	if top == nil || top.ActiveMount == nil || top.ActiveNonCombatPet == nil {
		t.Fatalf("expected TopLevelHero active mount & pet, got %+v", top)
	}
	if top.ActiveMount.ID != 1234 || top.ActiveMount.Name != "Senche-Raht" || top.ActiveMount.Category != "mount" {
		t.Fatalf("unexpected ActiveMount: %+v", top.ActiveMount)
	}
	if top.ActiveMount.IconURL != "https://eso-hub.com/storage/icons/mount_senche_raht.png" {
		t.Fatalf("unexpected ActiveMount.IconURL: %q", top.ActiveMount.IconURL)
	}
	if top.ActiveNonCombatPet.ID != 5678 || top.ActiveNonCombatPet.Name != "Bantam Guar" || top.ActiveNonCombatPet.Category != "non_combat_pet" {
		t.Fatalf("unexpected ActiveNonCombatPet: %+v", top.ActiveNonCombatPet)
	}
	if top.ActiveNonCombatPet.IconURL != "https://eso-hub.com/storage/icons/pet_bantam_guar.png" {
		t.Fatalf("unexpected ActiveNonCombatPet.IconURL: %q", top.ActiveNonCombatPet.IconURL)
	}
	// Promoted mount/pet keys must be removed from Appearance.Active to avoid duplicates
	if _, exists := top.Appearance.Active["mount"]; exists {
		t.Fatalf("expected mount to be removed from Appearance.Active, got %+v", top.Appearance.Active)
	}
	if _, exists := top.Appearance.Active["non_combat_pet"]; exists {
		t.Fatalf("expected non_combat_pet to be removed from Appearance.Active, got %+v", top.Appearance.Active)
	}
	if top.Appearance.Active["costume"].Name != "Noble Suit" {
		t.Fatalf("expected costume to remain in Appearance.Active, got %+v", top.Appearance.Active)
	}

	alias := byName["AppearanceAliasHero"]
	if alias == nil || alias.ActiveMount == nil || alias.ActiveNonCombatPet == nil {
		t.Fatalf("expected AppearanceAliasHero mount & pet promoted from appearance.active, got %+v", alias)
	}
	if alias.ActiveMount.Name != "White Mane Horse" || alias.ActiveMount.Category != "mount" {
		t.Fatalf("unexpected alias ActiveMount: %+v", alias.ActiveMount)
	}
	if alias.ActiveNonCombatPet.Name != "Alfiq Banker" || alias.ActiveNonCombatPet.Category != "non_combat_pet" {
		t.Fatalf("unexpected alias ActiveNonCombatPet: %+v", alias.ActiveNonCombatPet)
	}
	if len(alias.Appearance.Active) != 0 {
		t.Fatalf("expected Appearance.Active to be empty after promoting mount & pet, got %+v", alias.Appearance.Active)
	}

	empty := byName["NoMountPetHero"]
	if empty == nil || empty.ActiveMount != nil || empty.ActiveNonCombatPet != nil {
		t.Fatalf("expected nil ActiveMount and ActiveNonCombatPet for inactive/missing entries, got mount=%+v pet=%+v", empty.ActiveMount, empty.ActiveNonCombatPet)
	}

	// Verify Parser cache deep-clone isolation
	top.ActiveMount.Name = "Mutated Mount"
	top.ActiveNonCombatPet.Name = "Mutated Pet"
	reparsed, err := parser.ParseFile(svPath)
	if err != nil {
		t.Fatalf("cached ParseFile failed: %v", err)
	}
	for _, c := range reparsed.Characters {
		if c.Name == "TopLevelHero" {
			if c.ActiveMount.Name != "Senche-Raht" || c.ActiveNonCombatPet.Name != "Bantam Guar" {
				t.Fatalf("cache mutation leaked across ParseFile calls: mount=%+v pet=%+v", c.ActiveMount, c.ActiveNonCombatPet)
			}
		}
	}
}
