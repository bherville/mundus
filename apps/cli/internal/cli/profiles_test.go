package cli

import (
	"bytes"
	"os"
	"path/filepath"
	"strings"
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

	// 9. Test 'profiles scopes', 'hide-scope', and 'unhide-scope'
	origOut := OutWriter
	defer func() { OutWriter = origOut }()
	OutWriter = buf

	// Link TankChar so we can verify ListProfiles filters hidden characters
	buf.Reset()
	rootCmd.SetArgs([]string{"profiles", "link", "--character", "char:NA Megaserver-TankChar", "--profile", targetID})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("profiles link failed: %v", err)
	}

	buf.Reset()
	rootCmd.SetArgs([]string{"profiles", "scopes"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("profiles scopes failed: %v", err)
	}
	if !strings.Contains(buf.String(), "char:NA Megaserver-TankChar") || !strings.Contains(buf.String(), "Active") {
		t.Errorf("expected TankChar Active in scopes output, got:\n%s", buf.String())
	}

	buf.Reset()
	rootCmd.SetArgs([]string{"profiles", "hide-scope", "char:NA Megaserver-TankChar"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("profiles hide-scope failed: %v", err)
	}

	profs, _ = ctx.ProfileManager.ListProfiles()
	for _, p := range profs {
		if p.ID == targetID && len(p.LinkedCharacters) != 0 {
			t.Errorf("expected hidden character to be excluded from LinkedCharacters, got %+v", p.LinkedCharacters)
		}
	}

	buf.Reset()
	rootCmd.SetArgs([]string{"profiles", "scopes", "--active-only"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("profiles scopes --active-only failed: %v", err)
	}
	if strings.Contains(buf.String(), "char:NA Megaserver-TankChar") {
		t.Errorf("expected hidden TankChar to be excluded with --active-only, got:\n%s", buf.String())
	}

	buf.Reset()
	rootCmd.SetArgs([]string{"profiles", "unhide-scope", "char:NA Megaserver-TankChar"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("profiles unhide-scope failed: %v", err)
	}

	profs, _ = ctx.ProfileManager.ListProfiles()
	for _, p := range profs {
		if p.ID == targetID && len(p.LinkedCharacters) != 1 {
			t.Errorf("expected unhidden character to reappear in LinkedCharacters, got %+v", p.LinkedCharacters)
		}
	}

	// 10. Test 'profiles link-tags' and 'profiles addon-rules'
	defer func() {
		profileLinkTags = nil
		profileLinkMatch = "all"
		profileLinkClear = false
		profileLinkApply = false
		profileRuleEnable = nil
		profileRuleDisable = nil
		profileRuleMatch = "all"
		profileRuleClear = false
		profileRuleSync = false
	}()

	buf.Reset()
	rootCmd.SetArgs([]string{"profiles", "link-tags", targetID, "--tag", "role:tank", "--tag", "environment:pve", "--match", "all"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("profiles link-tags failed: %v", err)
	}
	if !strings.Contains(buf.String(), "role:tank") {
		t.Errorf("expected role:tank in link-tags output, got:\n%s", buf.String())
	}

	buf.Reset()
	rootCmd.SetArgs([]string{"profiles", "addon-rules", targetID, "--enable-tag", "essential", "--disable-tag", "heavy", "--match", "any"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("profiles addon-rules failed: %v", err)
	}
	if !strings.Contains(buf.String(), "essential") || !strings.Contains(buf.String(), "heavy") {
		t.Errorf("expected essential and heavy in addon-rules output, got:\n%s", buf.String())
	}
}
