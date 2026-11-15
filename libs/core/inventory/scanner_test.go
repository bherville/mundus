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
