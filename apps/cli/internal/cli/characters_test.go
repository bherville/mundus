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

	if err := runCharactersList(mgr, ""); err != nil {
		t.Fatalf("runCharactersList failed: %v", err)
	}
	var listed []characters.Character
	if err := json.Unmarshal(buf.Bytes(), &listed); err != nil {
		t.Fatalf("invalid json output: %v\n%s", err, buf.String())
	}
	if len(listed) != 1 || listed[0].Name != "Lyra Storm" || listed[0].ChampionPoints != 810 || listed[0].Companions.ActiveName != "Bastian Hallix" {
		t.Fatalf("unexpected CLI list output: %+v", listed)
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
	if !strings.Contains(buf.String(), "Bastian Hallix") || !strings.Contains(buf.String(), "Active") || !strings.Contains(buf.String(), "Locked") {
		t.Fatalf("expected companions output to contain active and locked rows, got:\n%s", buf.String())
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
