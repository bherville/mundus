package cli

import (
	"bytes"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/spf13/viper"
	"gitlab.com/bherville/mundus/libs/core/store"
)

func TestCLI_SyncTogglesEncryptAndPrivacyOptOut(t *testing.T) {
	tmpHome := t.TempDir()
	t.Setenv("HOME", tmpHome)
	t.Setenv("XDG_CONFIG_HOME", filepath.Join(tmpHome, ".config"))
	viper.Reset()

	st, err := store.NewLocalStore()
	if err != nil {
		t.Fatalf("NewLocalStore failed: %v", err)
	}
	cfg, _ := st.GetConfig()
	cfg.CloudBackupsEnabled = true
	cfg.CloudProvider = "local"
	_ = st.SaveConfig(cfg)

	buf := new(bytes.Buffer)
	rootCmd.SetOut(buf)
	rootCmd.SetErr(buf)
	OutWriter = buf
	ErrWriter = buf
	defer func() {
		OutWriter = os.Stdout
		ErrWriter = os.Stderr
	}()

	// 1. Configure toggles via sync toggles
	buf.Reset()
	rootCmd.SetArgs([]string{"sync", "toggles", "--identity=true", "--addons=false"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("sync toggles failed: %v", err)
	}
	cfg, _ = st.GetConfig()
	if !cfg.ShouldBackupSocialIdentity() {
		t.Errorf("expected social_identity toggle true")
	}
	if cfg.ShouldBackupAddonList() {
		t.Errorf("expected addon_list toggle false")
	}

	// 2. Enable & unlock vault encryption
	buf.Reset()
	rootCmd.SetArgs([]string{"sync", "encrypt", "enable", "--passphrase", "test-vault-pass"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("sync encrypt enable failed: %v", err)
	}
	cfg, _ = st.GetConfig()
	if !cfg.BackupEncryptionEnabled || cfg.BackupVaultKey == "" {
		t.Fatalf("expected encryption enabled and vault key stored")
	}

	// Simulate locked key and unlock
	origKey := cfg.BackupVaultKey
	cfg.BackupVaultKey = ""
	_ = st.SaveConfig(cfg)
	buf.Reset()
	rootCmd.SetArgs([]string{"sync", "encrypt", "unlock", "test-vault-pass"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("sync encrypt unlock failed: %v", err)
	}
	cfg, _ = st.GetConfig()
	if cfg.BackupVaultKey != origKey {
		t.Errorf("expected unlocked key to match original vault key")
	}

	// 3. Disable cloud backups in privacy settings -> local_only status & auth-gdrive blocked
	cfg.CloudBackupsEnabled = false
	cfg.CloudProvider = "gdrive"
	_ = st.SaveConfig(cfg)

	buf.Reset()
	rootCmd.SetArgs([]string{"sync", "status"})
	_ = rootCmd.Execute()
	if !strings.Contains(buf.String(), "local_only") {
		t.Errorf("expected local_only when cloud_backups disabled, got: %s", buf.String())
	}

	buf.Reset()
	rootCmd.SetArgs([]string{"sync", "auth-gdrive"})
	_ = rootCmd.Execute()
	if !strings.Contains(buf.String(), "service is disabled in privacy settings") {
		t.Errorf("expected privacy opt-out error on auth-gdrive, got: %s", buf.String())
	}
}
