package cli

import (
	"bytes"
	"encoding/json"
	"image"
	"image/color"
	"image/png"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/spf13/viper"
	"gitlab.com/bherville/mundus/libs/core/characters"
	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/profile"
	"gitlab.com/bherville/mundus/libs/core/store"
)

type cliCharStubStore struct {
	cfg store.Config
}

func (s *cliCharStubStore) ListInstalled() ([]domain.Addon, error)     { return nil, nil }
func (s *cliCharStubStore) Install(domain.AddonMetadata, []byte) error { return nil }
func (s *cliCharStubStore) Remove(string) error                        { return nil }
func (s *cliCharStubStore) UpdateAddonMetadata(domain.Addon) error     { return nil }
func (s *cliCharStubStore) GetConfig() (store.Config, error)           { return s.cfg, nil }
func (s *cliCharStubStore) SaveConfig(cfg store.Config) error          { s.cfg = cfg; return nil }
func (s *cliCharStubStore) GetActiveContext() string                   { return "Live" }
func (s *cliCharStubStore) SetActiveContext(string) error              { return nil }

func TestCharactersCLI(t *testing.T) {
	tmp := t.TempDir()
	liveDir := filepath.Join(tmp, "live")
	addonsDir := filepath.Join(liveDir, "AddOns")
	svDir := filepath.Join(liveDir, "SavedVariables")
	ssDir := filepath.Join(liveDir, "Screenshots")
	portraitsDir := filepath.Join(tmp, "portraits")
	_ = os.MkdirAll(filepath.Join(addonsDir, "MundusAdvisor"), 0755)
	_ = os.MkdirAll(svDir, 0755)
	_ = os.MkdirAll(ssDir, 0755)

	svLua := `MundusAdvisor_SavedVars = {
	["modules"] = {
		["characters"] = {
			["enabled"] = true,
			["data"] = {
				["portraitCaptureMode"] = "hotkey",
				["accounts"] = {
					["@CliTester"] = {
						["characters"] = {
							["10101010"] = {
								["id"] = "10101010",
								["name"] = "Lyra Storm",
								["level"] = 50,
								["championPoints"] = { ["earned"] = 810, ["spent"] = 810 },
								["race"] = { ["id"] = 5, ["name"] = "Nord" },
								["gender"] = 1,
								["class"] = { ["id"] = 1, ["name"] = "Dragonknight" },
								["stats"] = { ["maxHealth"] = 32000 },
								["equipment"] = {
									["2"] = { ["slot"] = 2, ["name"] = "Cuirass of Yolnahkriin", ["quality"] = 5, ["setName"] = "Claw of Yolnahkriin" },
								},
								["activeMount"] = {
									["id"] = 4100,
									["name"] = "Frostbane Sabre Cat^Mx",
									["icon"] = "/esoui/art/icons/mount_frostbane_sabrecat.dds",
								},
								["activeNonCombatPet"] = {
									["id"] = 4200,
									["name"] = "Pocket Mammoth^n",
									["icon"] = "/esoui/art/icons/pet_pocket_mammoth.dds",
								},
								["companions"] = {
									["activeId"] = 1,
									["activeName"] = "Bastian Hallix",
									["roster"] = {
										["1"] = { ["defId"] = 1, ["name"] = "Bastian Hallix", ["unlocked"] = true, ["isActive"] = true, ["level"] = 20 },
										["5"] = { ["defId"] = 5, ["name"] = "Ember", ["unlocked"] = true, ["level"] = 11 },
									},
									["equipment"] = {
										["2"] = { ["slot"] = 2, ["name"] = "Companion's Cuirass", ["quality"] = 4, ["trait"] = "Bolstered", ["armorType"] = 3 },
										["4"] = { ["slot"] = 4, ["name"] = "Companion's Sword", ["quality"] = 3, ["trait"] = "Quickened", ["weaponType"] = 3 },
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
	if err := os.WriteFile(filepath.Join(svDir, "MundusAdvisor.lua"), []byte(svLua), 0644); err != nil {
		t.Fatal(err)
	}

	// Create a screenshot
	shotPath := filepath.Join(ssDir, "shot1.png")
	img := image.NewRGBA(image.Rect(0, 0, 64, 64))
	img.SetRGBA(0, 0, color.RGBA{R: 255, A: 255})
	f, _ := os.Create(shotPath)
	_ = png.Encode(f, img)
	f.Close()

	mgr, err := characters.NewManager(&cliCharStubStore{
		cfg: store.Config{
			AddonPath:          addonsDir,
			SavedVariablesPath: svDir,
			DefaultContext:     "Live",
			Contexts:           map[string]store.Context{"Live": {Name: "Live", AddonPath: addonsDir, SavedVariablesPath: svDir}},
		},
	}, portraitsDir)
	if err != nil {
		t.Fatal(err)
	}

	origOut := OutWriter
	origFmt := viper.GetString("output")
	defer func() {
		OutWriter = origOut
		viper.Set("output", origFmt)
	}()

	var buf bytes.Buffer
	OutWriter = &buf
	viper.Set("output", "json")

	if err := runCharactersList(mgr, "", "", "", nil, false, false); err != nil {
		t.Fatalf("runCharactersList failed: %v", err)
	}
	var listed []characters.Character
	if err := json.Unmarshal(buf.Bytes(), &listed); err != nil {
		t.Fatalf("invalid json output: %v\n%s", err, buf.String())
	}
	if len(listed) != 1 || listed[0].Name != "Lyra Storm" || listed[0].ChampionPoints != 810 || listed[0].Companions.ActiveName != "Bastian Hallix" {
		t.Fatalf("unexpected CLI list output: %+v", listed)
	}
	if listed[0].ActiveMount == nil || listed[0].ActiveMount.Name != "Frostbane Sabre Cat" || listed[0].ActiveMount.IconURL != "https://eso-hub.com/storage/icons/mount_frostbane_sabrecat.png" {
		t.Fatalf("unexpected CLI list ActiveMount: %+v", listed[0].ActiveMount)
	}
	if listed[0].ActiveNonCombatPet == nil || listed[0].ActiveNonCombatPet.Name != "Pocket Mammoth" || listed[0].ActiveNonCombatPet.IconURL != "https://eso-hub.com/storage/icons/pet_pocket_mammoth.png" {
		t.Fatalf("unexpected CLI list ActiveNonCombatPet: %+v", listed[0].ActiveNonCombatPet)
	}

	buf.Reset()
	viper.Set("output", "table")
	if err := runCharactersList(mgr, "", "", "", nil, false, true); err != nil {
		t.Fatalf("runCharactersList --show-mount-pet failed: %v", err)
	}
	if !strings.Contains(buf.String(), "MOUNT") || !strings.Contains(buf.String(), "Frostbane Sabre Cat") || !strings.Contains(buf.String(), "Pocket Mammoth") {
		t.Fatalf("expected list table with --show-mount-pet to include MOUNT/PET values, got:\n%s", buf.String())
	}

	buf.Reset()
	if err := runCharactersShow(mgr, "Lyra Storm", "all"); err != nil {
		t.Fatalf("runCharactersShow all failed: %v", err)
	}
	if !strings.Contains(buf.String(), "Active Mount") || !strings.Contains(buf.String(), "Frostbane Sabre Cat") || !strings.Contains(buf.String(), "Active Non-Combat Pet") || !strings.Contains(buf.String(), "Pocket Mammoth") {
		t.Fatalf("expected show all table output to include active mount & pet, got:\n%s", buf.String())
	}

	buf.Reset()
	viper.Set("output", "json")
	if err := runCharactersShow(mgr, "Lyra Storm", "all"); err != nil {
		t.Fatalf("runCharactersShow all json failed: %v", err)
	}
	var shown characters.Character
	if err := json.Unmarshal(buf.Bytes(), &shown); err != nil {
		t.Fatalf("invalid show json output: %v\n%s", err, buf.String())
	}
	if shown.ActiveMount == nil || shown.ActiveMount.Name != "Frostbane Sabre Cat" || shown.ActiveNonCombatPet == nil || shown.ActiveNonCombatPet.Name != "Pocket Mammoth" {
		t.Fatalf("expected show json to include active_mount and active_non_combat_pet, got %+v", shown)
	}

	buf.Reset()
	viper.Set("output", "table")
	if err := runCharactersShow(mgr, "Lyra Storm", "gear"); err != nil {
		t.Fatalf("runCharactersShow gear failed: %v", err)
	}
	if !strings.Contains(buf.String(), "Cuirass of Yolnahkriin") {
		t.Fatalf("expected gear output to contain item name, got:\n%s", buf.String())
	}

	buf.Reset()
	if err := runCharactersShow(mgr, "Lyra Storm", "companions"); err != nil {
		t.Fatalf("runCharactersShow companions failed: %v", err)
	}
	if !strings.Contains(buf.String(), "Bastian Hallix") || !strings.Contains(buf.String(), "Active") || !strings.Contains(buf.String(), "Owned") || !strings.Contains(buf.String(), "Not Owned") {
		t.Fatalf("expected companions output to contain Active, Owned, and Not Owned rows, got:\n%s", buf.String())
	}

	buf.Reset()
	if err := runCharactersShow(mgr, "Lyra Storm", "companion-gear"); err != nil {
		t.Fatalf("runCharactersShow companion-gear failed: %v", err)
	}
	if !strings.Contains(buf.String(), "Companion's Cuirass") || !strings.Contains(buf.String(), "Heavy") || !strings.Contains(buf.String(), "Bolstered") {
		t.Fatalf("expected companion-gear output to contain weight and trait, got:\n%s", buf.String())
	}

	buf.Reset()
	if err := runCharactersPortraitSet(mgr, "Lyra Storm", "shot1.png"); err != nil {
		t.Fatalf("runCharactersPortraitSet failed: %v", err)
	}
	if !strings.Contains(buf.String(), "manual") {
		t.Fatalf("expected manual portrait confirmation, got:\n%s", buf.String())
	}

	buf.Reset()
	if err := runCharactersCaptureStatus(mgr); err != nil {
		t.Fatalf("runCharactersCaptureStatus failed: %v", err)
	}
	if !strings.Contains(buf.String(), "hotkey") {
		t.Fatalf("expected capture status output to mention hotkey, got:\n%s", buf.String())
	}

	buf.Reset()
	if err := runCharactersPortraitClear(mgr, "Lyra Storm"); err != nil {
		t.Fatalf("runCharactersPortraitClear failed: %v", err)
	}
	if !strings.Contains(buf.String(), "cleared") {
		t.Fatalf("expected cleared status, got:\n%s", buf.String())
	}

	buf.Reset()
	if err := runCharactersPortraitSetEmblem(mgr, "Lyra Storm"); err != nil {
		t.Fatalf("runCharactersPortraitSetEmblem failed: %v", err)
	}
	if !strings.Contains(buf.String(), "emblem") {
		t.Fatalf("expected emblem status, got:\n%s", buf.String())
	}
}

func TestCharactersCLI_PerCharacterCompanionOwnership(t *testing.T) {
	tmp := t.TempDir()
	liveDir := filepath.Join(tmp, "live")
	addonsDir := filepath.Join(liveDir, "AddOns")
	svDir := filepath.Join(liveDir, "SavedVariables")
	portraitsDir := filepath.Join(tmp, "portraits")
	_ = os.MkdirAll(filepath.Join(addonsDir, "MundusAdvisor"), 0755)
	_ = os.MkdirAll(svDir, 0755)

	svLua := `MundusAdvisor_SavedVars = {
	["modules"] = {
		["inventory"] = {
			["enabled"] = true,
			["data"] = {
				["accounts"] = {
					["@CliTester"] = {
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
					["@CliTester"] = {
						["companions"] = {
							["5"] = { ["defId"] = 5, ["name"] = "Ember", ["level"] = 20, ["equipment"] = {
								["4"] = { ["slot"] = 4, ["name"] = "Ember Staff", ["quality"] = 4, ["weaponType"] = 15 },
							} },
						},
						["characters"] = {
							["20202020"] = {
								["id"] = "20202020",
								["name"] = "Kylia Stomaire",
								["level"] = 50,
								["companions"] = {
									["activeId"] = 6,
									["activeName"] = "Isobel Veloise",
									["roster"] = {
										["1"] = { ["defId"] = 1, ["name"] = "Bastian Hallix", ["unlocked"] = true, ["level"] = 18 },
										["2"] = { ["defId"] = 2, ["name"] = "Mirri Elendis", ["unlocked"] = true, ["level"] = 15 },
										["5"] = { ["defId"] = 5, ["name"] = "Ember", ["unlocked"] = false },
										["6"] = { ["defId"] = 6, ["name"] = "Isobel Veloise", ["unlocked"] = true, ["isActive"] = true, ["level"] = 20 },
										["8"] = { ["defId"] = 8, ["name"] = "Sharp-as-Night", ["unlocked"] = false },
										["9"] = { ["defId"] = 9, ["name"] = "Azandar al-Cybiades", ["unlocked"] = false },
										["12"] = { ["defId"] = 12, ["name"] = "Tanlorin", ["unlocked"] = false },
										["13"] = { ["defId"] = 13, ["name"] = "Zerith-var", ["unlocked"] = false },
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
	if err := os.WriteFile(filepath.Join(svDir, "MundusAdvisor.lua"), []byte(svLua), 0644); err != nil {
		t.Fatal(err)
	}

	mgr, err := characters.NewManager(&cliCharStubStore{
		cfg: store.Config{
			AddonPath:          addonsDir,
			SavedVariablesPath: svDir,
			DefaultContext:     "Live",
			Contexts:           map[string]store.Context{"Live": {Name: "Live", AddonPath: addonsDir, SavedVariablesPath: svDir}},
		},
	}, portraitsDir)
	if err != nil {
		t.Fatal(err)
	}

	origOut := OutWriter
	origFmt := viper.GetString("output")
	defer func() {
		OutWriter = origOut
		viper.Set("output", origFmt)
	}()

	var buf bytes.Buffer
	OutWriter = &buf
	viper.Set("output", "table")

	if err := runCharactersShow(mgr, "Kylia Stomaire", "all"); err != nil {
		t.Fatalf("runCharactersShow all failed: %v", err)
	}
	if !strings.Contains(buf.String(), "3 / 8 owned (5 not owned)") {
		t.Fatalf("expected 3 / 8 owned (5 not owned) summary, got:\n%s", buf.String())
	}

	buf.Reset()
	if err := runCharactersShow(mgr, "Kylia Stomaire", "companions"); err != nil {
		t.Fatalf("runCharactersShow companions failed: %v", err)
	}
	out := buf.String()
	if !strings.Contains(out, "Isobel Veloise") || !strings.Contains(out, "Active") || !strings.Contains(out, "Owned") || !strings.Contains(out, "Not Owned") {
		t.Fatalf("expected Active/Owned/Not Owned statuses, got:\n%s", out)
	}
	if strings.Contains(out, "Ember Staff") {
		t.Fatalf("did not expect unowned Ember gear in CLI output")
	}

	buf.Reset()
	viper.Set("output", "json")
	if err := runCharactersShow(mgr, "Kylia Stomaire", "companions"); err != nil {
		t.Fatalf("runCharactersShow companions json failed: %v", err)
	}
	var comps characters.CharacterCompanions
	if err := json.Unmarshal(buf.Bytes(), &comps); err != nil {
		t.Fatalf("invalid json companions output: %v", err)
	}
	if comps.UnlockedCount != 3 || comps.TotalCount != 8 {
		t.Fatalf("expected 3/8 owned in JSON output, got %d/%d", comps.UnlockedCount, comps.TotalCount)
	}
}

func TestCharactersCLI_TagsFilteringAndAutoSwitch(t *testing.T) {
	tmp := t.TempDir()
	t.Setenv("HOME", tmp)
	t.Setenv("USERPROFILE", tmp)

	liveDir := filepath.Join(tmp, "live")
	addonsDir := filepath.Join(liveDir, "AddOns")
	svDir := filepath.Join(liveDir, "SavedVariables")
	portraitsDir := filepath.Join(tmp, "portraits")
	_ = os.MkdirAll(addonsDir, 0755)
	_ = os.MkdirAll(svDir, 0755)

	settingsPath := filepath.Join(liveDir, "AddOnSettings.txt")
	_ = os.WriteFile(settingsPath, []byte(strings.Join([]string{
		"#Version 101038",
		"#AddOnsEnabled 1",
		"#Default",
		"CombatMetrics 0",
		"#NA Megaserver-Alpha",
		"CombatMetrics 0",
		"#NA Megaserver-Beta",
		"CombatMetrics 0",
		"",
	}, "\n")), 0644)

	st := &cliCharStubStore{
		cfg: store.Config{
			AddonPath:          addonsDir,
			SavedVariablesPath: svDir,
			DefaultContext:     "Live",
			Contexts: map[string]store.Context{
				"Live": {Name: "Live", AddonPath: addonsDir, SavedVariablesPath: svDir},
			},
		},
	}
	mgr, err := characters.NewManager(st, portraitsDir)
	if err != nil {
		t.Fatal(err)
	}
	pm := profile.NewManager(st)
	if err := pm.SaveProfile("DPS Raid"); err != nil {
		t.Fatal(err)
	}
	profs, _ := pm.ListProfiles()
	if err := pm.SetProfileAddonEnabled(profs[0].ID, "CombatMetrics", true); err != nil {
		t.Fatal(err)
	}

	origOut := OutWriter
	origFmt := viper.GetString("output")
	defer func() {
		OutWriter = origOut
		viper.Set("output", origFmt)
	}()

	var buf bytes.Buffer
	OutWriter = &buf
	viper.Set("output", "table")

	// Tag Alpha as DPS + PvE (via shorthand) + custom tag while auto-switch is off by default
	if err := runCharactersTag(mgr, "Alpha", []string{"trial-ready"}, nil, "", false, false, "dps", true, "pve", true); err != nil {
		t.Fatalf("runCharactersTag failed: %v", err)
	}
	if !strings.Contains(buf.String(), "role:dps") || !strings.Contains(buf.String(), "environment:pve") || !strings.Contains(buf.String(), "trial-ready") {
		t.Fatalf("expected role:dps, environment:pve, trial-ready in tag output, got:\n%s", buf.String())
	}

	// Filter list by --role dps, --tag trial-ready, and --untagged
	buf.Reset()
	viper.Set("output", "json")
	if err := runCharactersList(mgr, "", "dps", "", []string{"trial-ready"}, false, false); err != nil {
		t.Fatalf("runCharactersList --role dps --tag trial-ready failed: %v", err)
	}
	var dpsChars []characters.Character
	if err := json.Unmarshal(buf.Bytes(), &dpsChars); err != nil {
		t.Fatal(err)
	}
	if len(dpsChars) != 1 || dpsChars[0].Name != "Alpha" {
		t.Fatalf("expected only Alpha for --role dps --tag trial-ready, got %+v", dpsChars)
	}

	buf.Reset()
	if err := runCharactersList(mgr, "", "", "", nil, true, false); err != nil {
		t.Fatalf("runCharactersList --untagged failed: %v", err)
	}
	var unassigned []characters.Character
	if err := json.Unmarshal(buf.Bytes(), &unassigned); err != nil {
		t.Fatal(err)
	}
	if len(unassigned) != 1 || unassigned[0].Name != "Beta" {
		t.Fatalf("expected only Beta for --untagged, got %+v", unassigned)
	}

	// Configure auto-switch mapping by profile name, enable, and tag Alpha -> role:tank, environment:pvp
	buf.Reset()
	viper.Set("output", "table")
	if err := runCharactersAutoSwitchMap(mgr, pm, "tank+pvp", "DPS Raid"); err != nil {
		t.Fatalf("runCharactersAutoSwitchMap failed: %v", err)
	}
	if err := runCharactersAutoSwitchToggle(mgr, true); err != nil {
		t.Fatalf("runCharactersAutoSwitchToggle failed: %v", err)
	}
	buf.Reset()
	if err := runCharactersAutoSwitchStatus(mgr, pm); err != nil {
		t.Fatalf("runCharactersAutoSwitchStatus failed: %v", err)
	}
	if !strings.Contains(buf.String(), "role:tank") || !strings.Contains(buf.String(), "DPS Raid") {
		t.Fatalf("expected role:tank and DPS Raid in auto-switch status, got:\n%s", buf.String())
	}

	buf.Reset()
	if err := runCharactersTag(mgr, "Alpha", nil, nil, "role:tank,environment:pvp", true, false, "", false, "", false); err != nil {
		t.Fatalf("runCharactersTag with auto-switch failed: %v", err)
	}
	if !strings.Contains(buf.String(), "DPS Raid") {
		t.Fatalf("expected auto-switched profile DPS Raid in tag output, got:\n%s", buf.String())
	}

	// Verify clear removes profile auto-link tags and legacy mappings
	if err := runCharactersAutoSwitchClear(mgr, pm); err != nil {
		t.Fatalf("runCharactersAutoSwitchClear failed: %v", err)
	}
	profsAfter, _ := pm.ListProfiles()
	if len(profsAfter[0].AutoLinkTags) != 0 {
		t.Fatalf("expected AutoLinkTags cleared on profile, got %v", profsAfter[0].AutoLinkTags)
	}
}
