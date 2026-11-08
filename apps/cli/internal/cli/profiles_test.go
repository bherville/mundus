package cli

import (
	"bytes"
	"os"
	"path/filepath"
	"testing"

	"github.com/spf13/viper"
)

func TestCLI_ProfilesAndScopeCommands(t *testing.T) {
	tmpDir := t.TempDir()
	t.Setenv("USERPROFILE", tmpDir)
	t.Setenv("HOME", tmpDir)

	liveDir := filepath.Join(tmpDir, "Documents", "Elder Scrolls Online", "live")
	addonDir := filepath.Join(liveDir, "AddOns")
	os.MkdirAll(addonDir, 0755)

	// Create AddOnSettings.txt
	settingsPath := filepath.Join(liveDir, "AddOnSettings.txt")
	initialSettings := `SetAddonVersion BanditsUserInterface 1
SetAddonVersion MapPins 0
#NA Megaserver-TankChar
SetAddonVersion BanditsUserInterface 0
SetAddonVersion MapPins 1
`
	os.WriteFile(settingsPath, []byte(initialSettings), 0644)

	viper.Reset()

	buf := new(bytes.Buffer)
	rootCmd.SetOut(buf)
	rootCmd.SetErr(buf)

	// 1. Test 'profiles list' (initially empty)
	buf.Reset()
	rootCmd.SetArgs([]string{"profiles", "list"})
	err := rootCmd.Execute()
	if err != nil {
		t.Fatalf("profiles list failed: %v", err)
	}

	// 2. Test 'profiles save'
	buf.Reset()
	rootCmd.SetArgs([]string{"profiles", "save", "TankLoadout", "--scope", "char:NA Megaserver-TankChar"})
	err = rootCmd.Execute()
	if err != nil {
		t.Fatalf("profiles save failed: %v", err)
	}

	// 3. Test 'profiles list' (should now show TankLoadout)
	buf.Reset()
	rootCmd.SetArgs([]string{"profiles", "list"})
	err = rootCmd.Execute()
	if err != nil {
		t.Fatalf("profiles list failed: %v", err)
	}

	// 4. Test 'profiles link'
	buf.Reset()
	rootCmd.SetArgs([]string{"profiles", "link", "--character", "char:NA Megaserver-AltTank", "--profile", "TankLoadout"})
	err = rootCmd.Execute()
	if err != nil {
		t.Fatalf("profiles link failed: %v", err)
	}

	// 5. Test 'profiles links'
	buf.Reset()
	rootCmd.SetArgs([]string{"profiles", "links"})
	err = rootCmd.Execute()
	if err != nil {
		t.Fatalf("profiles links failed: %v", err)
	}

	// 6. Test 'profiles unlink'
	buf.Reset()
	rootCmd.SetArgs([]string{"profiles", "unlink", "--character", "char:NA Megaserver-AltTank"})
	err = rootCmd.Execute()
	if err != nil {
		t.Fatalf("profiles unlink failed: %v", err)
	}

	// 6a. Test 'profiles duplicate'
	ctx, _ := InitContext()
	profs, _ := ctx.ProfileManager.ListProfiles()
	if len(profs) == 0 {
		t.Fatalf("expected at least 1 profile to duplicate")
	}
	targetID := profs[0].ID
	buf.Reset()
	rootCmd.SetArgs([]string{"profiles", "duplicate", targetID, "TankLoadout Copy"})
	err = rootCmd.Execute()
	if err != nil {
		t.Fatalf("profiles duplicate failed: %v", err)
	}

	// 6b. Test 'profiles rename'
	buf.Reset()
	rootCmd.SetArgs([]string{"profiles", "rename", targetID, "MainTank Loadout"})
	err = rootCmd.Execute()
	if err != nil {
		t.Fatalf("profiles rename failed: %v", err)
	}

	// 6c. Test 'profiles create-sub'
	buf.Reset()
	rootCmd.SetArgs([]string{"profiles", "create-sub", targetID, "Arcanist Tank"})
	err = rootCmd.Execute()
	if err != nil {
		t.Fatalf("profiles create-sub failed: %v", err)
	}

	profs, _ = ctx.ProfileManager.ListProfiles()
	var subID string
	for _, p := range profs {
		if p.Name == "Arcanist Tank" {
			subID = p.ID
			break
		}
	}
	if subID == "" {
		t.Fatalf("failed to find created sub-profile")
	}

	// 6d. Test 'profiles reset-override'
	buf.Reset()
	rootCmd.SetArgs([]string{"profiles", "reset-override", subID, "BanditsUserInterface"})
	err = rootCmd.Execute()
	if err != nil {
		t.Fatalf("profiles reset-override failed: %v", err)
	}

	// 7. Test 'copy-scope'
	buf.Reset()
	rootCmd.SetArgs([]string{"copy-scope", "--from", "global", "--to", "char:NA Megaserver-TankChar"})
	err = rootCmd.Execute()
	if err != nil {
		t.Fatalf("copy-scope failed: %v", err)
	}

	// 8. Test 'enable' and 'disable'
	buf.Reset()
	rootCmd.SetArgs([]string{"disable", "BanditsUserInterface", "--scope", "char:NA Megaserver-TankChar"})
	err = rootCmd.Execute()
	if err != nil {
		t.Fatalf("disable failed: %v", err)
	}

	buf.Reset()
	rootCmd.SetArgs([]string{"enable", "BanditsUserInterface", "--scope", "char:NA Megaserver-TankChar"})
	err = rootCmd.Execute()
	if err != nil {
		t.Fatalf("enable failed: %v", err)
	}
}
