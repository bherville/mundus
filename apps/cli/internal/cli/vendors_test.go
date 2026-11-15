package cli

import (
	"bytes"
	"os"
	"path/filepath"
	"testing"

	"github.com/spf13/viper"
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
