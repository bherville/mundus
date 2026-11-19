package cli

import (
	"bytes"
	"os"
	"path/filepath"
	"testing"

	"github.com/spf13/viper"
	"gitlab.com/bherville/mundus/libs/core/store"
	"gitlab.com/bherville/mundus/libs/esovendors"
)

func TestCLI_VendorsStatus(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "cli_vendors_test")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	t.Setenv("USERPROFILE", tmpDir)
	t.Setenv("HOME", tmpDir)
	liveAddonDir := filepath.Join(tmpDir, "Documents", "Elder Scrolls Online", "live", "AddOns")
	_ = os.MkdirAll(liveAddonDir, 0755)

	viper.Reset()

	buf := new(bytes.Buffer)
	OutWriter = buf
	ErrWriter = buf
	rootCmd.SetOut(buf)
	rootCmd.SetErr(buf)

	rootCmd.SetArgs([]string{"vendors", "status", "--output", "json"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("failed to execute 'vendors status': %v", err)
	}

	out := buf.String()
	if len(out) == 0 {
		t.Errorf("expected json output from 'vendors status'")
	}
}

func TestCLI_VendorsWatch(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "cli_vendors_watch_test")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	t.Setenv("USERPROFILE", tmpDir)
	t.Setenv("HOME", tmpDir)
	liveAddonDir := filepath.Join(tmpDir, "Documents", "Elder Scrolls Online", "live", "AddOns")
	_ = os.MkdirAll(liveAddonDir, 0755)

	viper.Reset()

	buf := new(bytes.Buffer)
	OutWriter = buf
	ErrWriter = buf
	rootCmd.SetOut(buf)
	rootCmd.SetErr(buf)

	// 1. Add watch item
	rootCmd.SetArgs([]string{"vendors", "watch", "add", "Zaan", "-V", string(esovendors.VendorGolden)})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("failed to add watch item: %v", err)
	}

	// 2. List watch items
	buf.Reset()
	rootCmd.SetArgs([]string{"vendors", "watch", "list", "--output", "json"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("failed to list watch items: %v", err)
	}

	out := buf.String()
	if !bytes.Contains(buf.Bytes(), []byte("Zaan")) {
		t.Errorf("expected watch list to contain 'Zaan', got %s", out)
	}

	// 3. Remove watch item
	buf.Reset()
	rootCmd.SetArgs([]string{"vendors", "watch", "remove", "Zaan"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("failed to remove watch item: %v", err)
	}

	// 4. Test vendors own & unown
	buf.Reset()
	rootCmd.SetArgs([]string{"vendors", "own", "Zaan's Helm"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("failed to own item: %v", err)
	}
	if !bytes.Contains(buf.Bytes(), []byte("marked \"Zaan's Helm\" as owned")) {
		t.Errorf("expected marked as owned confirmation, got: %s", buf.String())
	}

	buf.Reset()
	rootCmd.SetArgs([]string{"vendors", "unown", "Zaan's Helm"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("failed to unown item: %v", err)
	}
	if !bytes.Contains(buf.Bytes(), []byte("marked \"Zaan's Helm\" as unowned")) {
		t.Errorf("expected marked as unowned confirmation, got: %s", buf.String())
	}
}

func TestCLI_VendorsExportAdvisor(t *testing.T) {
	tmpDir := t.TempDir()
	t.Setenv("USERPROFILE", tmpDir)
	t.Setenv("HOME", tmpDir)
	t.Setenv("XDG_CONFIG_HOME", filepath.Join(tmpDir, ".config"))

	liveAddonDir := filepath.Join(tmpDir, "Documents", "Elder Scrolls Online", "live", "AddOns")
	modDir := filepath.Join(liveAddonDir, "MundusAdvisor", "modules", "weekly-reset")
	if err := os.MkdirAll(modDir, 0755); err != nil {
		t.Fatal(err)
	}

	// Pre-seed vendor cache so the test does not rely on network access
	cfgDir := filepath.Join(tmpDir, ".config", "mundus")
	if err := os.MkdirAll(cfgDir, 0755); err != nil {
		t.Fatal(err)
	}
	cachePayload := `{"cached_at":"2099-01-01T00:00:00Z","rotations":[{"vendor_id":"golden_vendor","rotation_id":"2026-W46","start_time":"2026-11-14T00:00:00Z","end_time":"2026-11-16T12:00:00Z","items":[{"id":"zaan-helm","name":"Zaan's Helm","category":"Monster Set","prices":[{"amount":100000,"currency":"gold"}]}]}]}`
	if err := os.WriteFile(filepath.Join(cfgDir, "vendors_cache.json"), []byte(cachePayload), 0644); err != nil {
		t.Fatal(err)
	}

	viper.Reset()
	buf := new(bytes.Buffer)
	OutWriter = buf
	ErrWriter = buf
	rootCmd.SetOut(buf)
	rootCmd.SetErr(buf)

	// 1. Export succeeds when advisor_data_export defaults to true
	rootCmd.SetArgs([]string{"vendors", "export-advisor", "--path", liveAddonDir, "--output", "json"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("failed to execute 'vendors export-advisor': %v (output: %s)", err, buf.String())
	}

	overridePath := filepath.Join(modDir, "Data", "WeeklyResetOverride.lua")
	data, err := os.ReadFile(overridePath)
	if err != nil {
		t.Fatalf("expected override file at %s: %v", overridePath, err)
	}
	if !bytes.Contains(data, []byte("Zaan's Helm")) {
		t.Errorf("expected exported Lua file to contain Zaan's Helm, got:\n%s", string(data))
	}

	// 2. Opt-out enforcement: setting advisor_data_export = false blocks export
	st, err := store.NewLocalStore()
	if err != nil {
		t.Fatal(err)
	}
	cfg, err := st.GetConfig()
	if err != nil {
		t.Fatal(err)
	}
	cfg.AdvisorDataExport = false
	if err := st.SaveConfig(cfg); err != nil {
		t.Fatal(err)
	}
	viper.Reset()
	buf.Reset()
	rootCmd.SetArgs([]string{"vendors", "export-advisor", "--path", liveAddonDir})
	if err := rootCmd.Execute(); err == nil {
		t.Fatalf("expected error when advisor_data_export is false, got nil (output: %s)", buf.String())
	}
}
