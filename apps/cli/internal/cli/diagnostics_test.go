package cli

import (
	"bytes"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/spf13/viper"
)

func TestCLI_DiagnosticsCommands(t *testing.T) {
	tmpDir := t.TempDir()
	t.Setenv("USERPROFILE", tmpDir)
	t.Setenv("HOME", tmpDir)

	liveDir := filepath.Join(tmpDir, "Documents", "Elder Scrolls Online", "live")
	addonDir := filepath.Join(liveDir, "AddOns")
	svDir := filepath.Join(liveDir, "SavedVariables")
	os.MkdirAll(filepath.Join(addonDir, "TestAddon"), 0755)
	os.MkdirAll(svDir, 0755)

	os.WriteFile(filepath.Join(addonDir, "TestAddon", "TestAddon.lua"), []byte("local x = 1"), 0644)
	os.WriteFile(filepath.Join(addonDir, "TestAddon", "TestAddon.txt"), []byte("## Title: TestAddon\n## Version: 1.0.0\n"), 0644)

	// Save installed addon into store
	configDir := filepath.Join(tmpDir, ".config", "Mundus", "live")
	os.MkdirAll(configDir, 0755)
	installedJSON := `[
		{
			"installed_path": "` + filepath.Join(addonDir, "TestAddon") + `",
			"is_enabled": true,
			"metadata": {
				"id": "test-addon",
				"name": "TestAddon"
			}
		}
	]`
	os.WriteFile(filepath.Join(configDir, "installed.json"), []byte(installedJSON), 0644)

	// Mock Reporter
	mockReporter := `
MundusReporter_SavedVars =
{
    ["Errors"] = 
    {
        ["addons/TestAddon/TestAddon.lua:10: nil error"] = 
        {
            ["timestamp"] = 171234567,
            ["message"] = "addons/TestAddon/TestAddon.lua:10: nil error",
            ["count"] = 5,
        },
    },
}
`
	os.WriteFile(filepath.Join(svDir, "!MundusReporter.lua"), []byte(mockReporter), 0644)

	// Mock Inspector
	mockInspector := `
MundusInspector_SavedVars =
{
    ["Hooks"] = 
    {
        ["PreHook:ZO_Compass_Update"] = 
        {
            ["target"] = "ZO_Compass_Update",
            ["type"] = "PreHook",
            ["callers"] = 
            {
                [1] = 
                {
                    ["addon"] = "TestAddon",
                    ["line"] = "user:/AddOns/TestAddon/main.lua:20",
                    ["count"] = 2,
                    ["timestamp"] = 171234568,
                },
            },
        },
    },
}
`
	os.WriteFile(filepath.Join(svDir, "!MundusInspector.lua"), []byte(mockInspector), 0644)

	viper.Reset()

	buf := new(bytes.Buffer)
	OutWriter = buf
	ErrWriter = buf
	rootCmd.SetOut(buf)
	rootCmd.SetErr(buf)

	// 1. diagnostics load
	buf.Reset()
	rootCmd.SetArgs([]string{"diagnostics", "load"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("diagnostics load failed: %v", err)
	}
	if !strings.Contains(buf.String(), "TestAddon") {
		t.Errorf("expected TestAddon in diagnostics load output, got: %s", buf.String())
	}

	// 2. diagnostics errors
	buf.Reset()
	rootCmd.SetArgs([]string{"diagnostics", "errors"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("diagnostics errors failed: %v", err)
	}
	if !strings.Contains(buf.String(), "TestAddon") {
		t.Errorf("expected TestAddon in diagnostics errors output, got: %s", buf.String())
	}

	// 3. diagnostics hooks
	buf.Reset()
	rootCmd.SetArgs([]string{"diagnostics", "hooks"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("diagnostics hooks failed: %v", err)
	}
	if !strings.Contains(buf.String(), "ZO_Compass_Update") {
		t.Errorf("expected ZO_Compass_Update in diagnostics hooks output, got: %s", buf.String())
	}

	// 4. diagnostics export
	buf.Reset()
	rootCmd.SetArgs([]string{"diagnostics", "export", "--format", "markdown"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("diagnostics export failed: %v", err)
	}
	if !strings.Contains(buf.String(), "# Mundus Performance & Diagnostics Report") {
		t.Errorf("expected markdown report header, got: %s", buf.String())
	}

	// 5. diagnostics clear
	buf.Reset()
	rootCmd.SetArgs([]string{"diagnostics", "clear", "--type", "all"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("diagnostics clear failed: %v", err)
	}
	if !strings.Contains(buf.String(), "cleared") {
		t.Errorf("expected cleared confirmation, got: %s", buf.String())
	}

	// Verify errors are gone
	buf.Reset()
	rootCmd.SetArgs([]string{"diagnostics", "errors"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("diagnostics errors after clear failed: %v", err)
	}
	if !strings.Contains(buf.String(), "No runtime errors recorded") {
		t.Errorf("expected no errors message, got: %s", buf.String())
	}
}
