package inventory

import (
	"os"
	"path/filepath"
	"testing"
)

func TestOwnershipScanner_Manual(t *testing.T) {
	scanner := NewOwnershipScanner("", []string{"Ring of the Sun", "Zaan"})

	st := scanner.CheckOwnership("Ring of the Sun", "")
	if st.Status != "owned" || st.Source != "Manual" {
		t.Fatalf("expected manual owned status, got %+v", st)
	}

	stSet := scanner.CheckOwnership("Zaan's Helm", "Zaan")
	if stSet.Status != "owned" {
		t.Fatalf("expected set match to be owned, got %+v", stSet)
	}

	unowned := scanner.CheckOwnership("Unknown Monster Helm", "UnknownSet")
	if unowned.Status != "unowned" {
		t.Fatalf("expected unowned status, got %+v", unowned)
	}
}

func TestOwnershipScanner_InventoryInsight(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "sv_test_*")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	luaContent := `
II_SavedVars = {
    ["Default"] = {
        ["@PlayerAccount"] = {
            ["items"] = {
                ["|H1:item:12345:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0|h[Ring of the Sun]|h"] = 2,
                ["|H1:item:99999:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0|h[Iceheart's Epaulets]|h"] = 1,
            },
        },
    },
}
`
	if err := os.WriteFile(filepath.Join(tmpDir, "InventoryInsight.lua"), []byte(luaContent), 0644); err != nil {
		t.Fatal(err)
	}

	scanner := NewOwnershipScanner(tmpDir, nil)

	st := scanner.CheckOwnership("Ring of the Sun", "Sun")
	if st.Status != "in_inventory" || st.Source != "Inventory Insight" {
		t.Fatalf("expected in_inventory status from Inventory Insight, got %+v", st)
	}

	st2 := scanner.CheckOwnership("Iceheart's Epaulets", "Iceheart")
	if st2.Status != "in_inventory" {
		t.Fatalf("expected Iceheart in inventory, got %+v", st2)
	}

	stMissing := scanner.CheckOwnership("Unknown Item", "Unknown Set")
	if stMissing.Status != "unowned" {
		t.Fatalf("expected unowned, got %+v", stMissing)
	}
}

func TestOwnershipScanner_CharacterKnowledgeAndStickerbook(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "sv_test2_*")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	ckContent := `
CharacterKnowledge_SavedVars = {
    ["Default"] = {
        ["known"] = {
            ["|H1:item:54321:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0|h[Script: Damage Shield]|h"] = true,
        },
    },
}
`
	if err := os.WriteFile(filepath.Join(tmpDir, "CharacterKnowledge.lua"), []byte(ckContent), 0644); err != nil {
		t.Fatal(err)
	}

	isbContent := `
ItemSetBrowser_SavedVars = {
    ["Default"] = {
        ["sets"] = {
            ["Zaan"] = true,
        },
    },
}
`
	if err := os.WriteFile(filepath.Join(tmpDir, "ItemSetBrowser.lua"), []byte(isbContent), 0644); err != nil {
		t.Fatal(err)
	}

	scanner := NewOwnershipScanner(tmpDir, nil)

	stScript := scanner.CheckOwnership("Script: Damage Shield", "")
	if stScript.Status != "learned" || stScript.Source != "Character Knowledge" {
		t.Fatalf("expected learned status, got %+v", stScript)
	}

	stSet := scanner.CheckOwnership("Zaan's Helm", "Zaan")
	if stSet.Status != "collected" || stSet.Source != "Item Set Browser" {
		t.Fatalf("expected collected status, got %+v", stSet)
	}
}

func TestOwnershipScanner_InvalidDirectory(t *testing.T) {
	scanner := NewOwnershipScanner("/nonexistent/directory/for/testing", nil)
	st := scanner.CheckOwnership("Any Item", "")
	if st.Status != "unowned" {
		t.Fatalf("expected unowned on nonexistent path, got %+v", st)
	}
}

func TestOwnershipScanner_MundusAdvisor(t *testing.T) {
	tmpDir := t.TempDir()

	advisorContent := `
MundusAdvisor_SavedVars = {
    ["Default"] = {
        ["@PlayerAccount"] = {
            ["$AccountWide"] = {
                ["modules"] = {
                    ["inventory"] = {
                        ["data"] = {
                            ["accounts"] = {
                                ["@PlayerAccount"] = {
                                    ["characters"] = {
                                        ["1001"] = {
                                            ["name"] = "Valen^M",
                                            ["bags"] = {
                                                ["bag"] = {
                                                    ["items"] = {
                                                        ["0"] = {
                                                            ["itemId"] = 12345,
                                                            ["name"] = "Ring of the Sun",
                                                            ["link"] = "|H1:item:12345:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0|h[Ring of the Sun]|h",
                                                            ["count"] = 1,
                                                        },
                                                    },
                                                },
                                            },
                                        },
                                    },
                                    ["banks"] = {
                                        ["bank"] = {
                                            ["items"] = {
                                                ["3"] = {
                                                    ["itemId"] = 22222,
                                                    ["name"] = "Zaans Mask",
                                                    ["count"] = 1,
                                                },
                                            },
                                        },
                                    },
                                    ["collectibles"] = {
                                        ["900"] = {
                                            ["id"] = 900,
                                            ["name"] = "Clockwork Basin",
                                            ["unlocked"] = true,
                                        },
                                        ["901"] = {
                                            ["id"] = 901,
                                            ["name"] = "Locked Collectible",
                                            ["unlocked"] = false,
                                        },
                                    },
                                    ["scribing"] = {
                                        ["scripts"] = {
                                            ["55"] = {
                                                ["id"] = 55,
                                                ["name"] = "Script: Damage Shield",
                                                ["unlocked"] = true,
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
    },
}
`
	if err := os.WriteFile(filepath.Join(tmpDir, "MundusAdvisor.lua"), []byte(advisorContent), 0644); err != nil {
		t.Fatal(err)
	}

	scanner := NewOwnershipScanner(tmpDir, nil)

	stChar := scanner.CheckOwnership("Ring of the Sun", "")
	if stChar.Status != "in_inventory" || stChar.Source != "Mundus Advisor" || stChar.Detail != "Character: Valen" {
		t.Fatalf("expected character bag ownership from Mundus Advisor, got %+v", stChar)
	}

	stBank := scanner.CheckOwnership("Zaans Mask", "")
	if stBank.Status != "in_inventory" || stBank.Source != "Mundus Advisor" || stBank.Detail != "Bank" {
		t.Fatalf("expected bank ownership from Mundus Advisor, got %+v", stBank)
	}

	stColl := scanner.CheckOwnership("Clockwork Basin", "")
	if stColl.Status != "collected" || stColl.Source != "Mundus Advisor" {
		t.Fatalf("expected collectible ownership from Mundus Advisor, got %+v", stColl)
	}

	stLocked := scanner.CheckOwnership("Locked Collectible", "")
	if stLocked.Status != "unowned" {
		t.Fatalf("expected locked collectible to remain unowned, got %+v", stLocked)
	}

	stScript := scanner.CheckOwnership("Script: Damage Shield", "")
	if stScript.Status != "learned" || stScript.Source != "Mundus Advisor" || stScript.Detail != "Scribing Script" {
		t.Fatalf("expected learned script ownership from Mundus Advisor, got %+v", stScript)
	}
}

func TestOwnershipScanner_MundusAdvisor_ScribingPrefixesAndCharacters(t *testing.T) {
	tmpDir := t.TempDir()

	advisorContent := `
MundusAdvisor_SavedVars = {
    ["modules"] = {
        ["inventory"] = {
            ["data"] = {
                ["accounts"] = {
                    ["@PlayerAccount"] = {
                        ["scribing"] = {
                            ["grimoires"] = {
                                ["1"] = {
                                    ["id"] = 1,
                                    ["name"] = "Ulfsild's Contingency",
                                    ["kind"] = "Grimoire",
                                    ["unlocked"] = true,
                                    ["characters"] = {
                                        ["c1"] = "Char 1",
                                        ["c2"] = "Char 2",
                                    },
                                },
                                ["2"] = {
                                    ["id"] = 2,
                                    ["name"] = "Banner Bearer",
                                    ["kind"] = "Grimoire",
                                    ["unlocked"] = true,
                                },
                            },
                            ["scripts"] = {
                                ["10"] = {
                                    ["id"] = 10,
                                    ["name"] = "Expedition",
                                    ["kind"] = "Affix Script",
                                    ["unlocked"] = true,
                                    ["characters"] = {
                                        ["c1"] = true, ["c2"] = true, ["c3"] = true, ["c4"] = true,
                                        ["c5"] = true, ["c6"] = true, ["c7"] = true, ["c8"] = true,
                                        ["c9"] = true, ["c10"] = true, ["c11"] = true, ["c12"] = true,
                                        ["c13"] = true,
                                    },
                                },
                                ["11"] = {
                                    ["id"] = 11,
                                    ["name"] = "Bleed Damage",
                                    ["kind"] = "Focus Script",
                                    ["unlocked"] = true,
                                },
                                ["12"] = {
                                    ["id"] = 12,
                                    ["name"] = "Class Mastery",
                                    ["kind"] = "Signature Script",
                                    ["unlocked"] = true,
                                },
                            },
                        },
                        ["characters"] = {
                            ["c1"] = {
                                ["name"] = "Char 1",
                                ["scribing"] = {
                                    ["scripts"] = {
                                        ["13"] = {
                                            ["id"] = 13,
                                            ["name"] = "Immobilizing Strike",
                                            ["kind"] = "Signature Script",
                                            ["unlocked"] = true,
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
}
`
	if err := os.WriteFile(filepath.Join(tmpDir, "MundusAdvisor.lua"), []byte(advisorContent), 0644); err != nil {
		t.Fatal(err)
	}

	scanner := NewOwnershipScanner(tmpDir, nil)

	cases := []struct {
		vendorItem string
		wantStatus string
		wantDetail string
	}{
		{"Grimoire: Ulfsild's Contingency", "learned", "Scribing Grimoire (2 characters)"},
		{"Grimoire: Banner Bearer", "learned", "Scribing Grimoire"},
		{"Bound Affix Script: Expedition", "learned", "Scribing Script (13 characters)"},
		{"Bound Focus Script: Bleed Damage", "learned", "Scribing Script"},
		{"Bound Signature Script: Class Mastery", "learned", "Scribing Script"},
		{"Bound Signature Script: Immobilizing Strike", "learned", "Scribing Script"},
	}

	for _, tc := range cases {
		st := scanner.CheckOwnership(tc.vendorItem, "")
		if st.Status != tc.wantStatus || st.Source != "Mundus Advisor" || st.Detail != tc.wantDetail {
			t.Errorf("%s: got %+v, want status=%s source=Mundus Advisor detail=%q", tc.vendorItem, st, tc.wantStatus, tc.wantDetail)
		}
	}

	unowned := scanner.CheckOwnership("Grimoire: Vault", "")
	if unowned.Status != "unowned" {
		t.Fatalf("expected unlearned Grimoire: Vault to be unowned, got %+v", unowned)
	}
}

func TestOwnershipScanner_MundusAdvisor_ScribingAchievementFallback(t *testing.T) {
	tmpDir := t.TempDir()

	// Simulates real MundusAdvisor.lua where scribing.grimoires and scribing.scripts are empty {},
	// while ESO achievements and bank items reflect learned Grimoires and Script Mastery.
	advisorContent := `
MundusAdvisor_SavedVars = {
    ["modules"] = {
        ["inventory"] = {
            ["data"] = {
                ["accounts"] = {
                    ["@NullZero88"] = {
                        ["scribing"] = {
                            ["grimoires"] = {},
                            ["scripts"] = {},
                        },
                        ["banks"] = {
                            ["subscriber_bank"] = {
                                ["items"] = {
                                    ["201"] = {
                                        ["name"] = "Bound Signature Script: Immobilizing Strike",
                                        ["itemId"] = 204623,
                                    },
                                },
                            },
                        },
                        ["achievements"] = {
                            ["3996"] = { ["id"] = 3996, ["name"] = "Focus Script Mastery", ["completed"] = true },
                            ["3997"] = { ["id"] = 3997, ["name"] = "Signature Script Mastery", ["completed"] = true },
                            ["3998"] = { ["id"] = 3998, ["name"] = "Affix Script Mastery", ["completed"] = true },
                            ["4087"] = { ["id"] = 4087, ["name"] = "Vault", ["completed"] = true },
                            ["4088"] = { ["id"] = 4088, ["name"] = "Traveling Knife", ["completed"] = true },
                            ["4089"] = { ["id"] = 4089, ["name"] = "Shield Throw", ["completed"] = true },
                            ["4090"] = { ["id"] = 4090, ["name"] = "Smash", ["completed"] = true },
                            ["4091"] = { ["id"] = 4091, ["name"] = "Elemental Explosion", ["completed"] = true },
                            ["4092"] = { ["id"] = 4092, ["name"] = "Mender's Bond", ["completed"] = true },
                            ["4093"] = { ["id"] = 4093, ["name"] = "Ulfsild's Contingency", ["completed"] = true },
                            ["4094"] = { ["id"] = 4094, ["name"] = "Torchbearer", ["completed"] = true },
                            ["4095"] = { ["id"] = 4095, ["name"] = "Soul Burst", ["completed"] = true },
                            ["4096"] = { ["id"] = 4096, ["name"] = "Trample", ["completed"] = true },
                            ["4230"] = { ["id"] = 4230, ["name"] = "Grimoire: Banner Bearer", ["completed"] = true },
                            ["4353"] = { ["id"] = 4353, ["name"] = "Dragonknight Class Mastery", ["completed"] = true },
                        },
                    },
                },
            },
        },
    },
}
`
	if err := os.WriteFile(filepath.Join(tmpDir, "MundusAdvisor.lua"), []byte(advisorContent), 0644); err != nil {
		t.Fatal(err)
	}

	scanner := NewOwnershipScanner(tmpDir, nil)

	firandilItems := []string{
		"Bound Affix Script: Expedition",
		"Bound Focus Script: Bleed Damage",
		"Bound Signature Script: Class Mastery",
		"Bound Signature Script: Immobilizing Strike",
		"Grimoire: Banner Bearer",
		"Grimoire: Elemental Explosion",
		"Grimoire: Mender's Bond",
		"Grimoire: Shield Throw",
		"Grimoire: Smash",
		"Grimoire: Soul Burst",
		"Grimoire: Torchbearer",
		"Grimoire: Trample",
		"Grimoire: Traveling Knife",
		"Grimoire: Ulfsild's Contingency",
		"Grimoire: Vault",
	}

	for _, name := range firandilItems {
		st := scanner.CheckOwnership(name, "")
		if st.Status == "unowned" {
			t.Errorf("expected %q to be owned/learned, got unowned", name)
		}
	}
}

func TestOwnershipScanner_NoFalsePositivesFromAchievementsOrShortBagItems(t *testing.T) {
	tmpDir := t.TempDir()

	advisorContent := `
MundusAdvisor_SavedVars = {
    ["modules"] = {
        ["inventory"] = {
            ["data"] = {
                ["accounts"] = {
                    ["@PlayerAccount"] = {
                        ["characters"] = {
                            ["1"] = {
                                ["name"] = "Tester",
                                ["bags"] = {
                                    ["craft"] = {
                                        ["items"] = {
                                            ["1"] = { ["name"] = "Ash" },
                                            ["2"] = { ["name"] = "Bone" },
                                        },
                                    },
                                },
                            },
                        },
                        ["collectibles"] = {
                            ["13554"] = { ["id"] = 13554, ["name"] = "Furnishing Vault", ["unlocked"] = true },
                        },
                        ["achievements"] = {
                            ["100"] = { ["id"] = 100, ["name"] = "Into the Vault", ["completed"] = true },
                            ["101"] = { ["id"] = 101, ["name"] = "Spy Smasher", ["completed"] = true },
                            ["102"] = { ["id"] = 102, ["name"] = "Mural Mender", ["completed"] = true },
                            ["103"] = { ["id"] = 103, ["name"] = "Frostvault Conqueror", ["completed"] = true },
                        },
                    },
                },
            },
        },
    },
}
`
	if err := os.WriteFile(filepath.Join(tmpDir, "MundusAdvisor.lua"), []byte(advisorContent), 0644); err != nil {
		t.Fatal(err)
	}

	scanner := NewOwnershipScanner(tmpDir, nil)

	shouldBeUnowned := []string{
		"Grimoire: Vault",
		"Grimoire: Smash",
		"Grimoire: Mender's Bond",
		"Bound Affix Script: Expedition",
		"Bound Focus Script: Bleed Damage",
		"Lead: Sacrificial Bone",
	}

	for _, name := range shouldBeUnowned {
		st := scanner.CheckOwnership(name, "")
		if st.Status != "unowned" {
			t.Errorf("expected %q to remain unowned, got %+v", name, st)
		}
	}
}
