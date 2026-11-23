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

	// 3. Disable cloud backups in privacy settings -> local_only status & destinations auth blocked
	cfg.CloudBackupsEnabled = false
	cfg.CloudDestinations = []store.CloudDestination{
		{ID: "gd-1", Name: "Google Drive", Provider: "gdrive", Enabled: true, SyncEnabled: true},
	}
	_ = st.SaveConfig(cfg)

	buf.Reset()
	rootCmd.SetArgs([]string{"sync", "status"})
	_ = rootCmd.Execute()
	if !strings.Contains(buf.String(), "local_only") {
		t.Errorf("expected local_only when cloud_backups disabled, got: %s", buf.String())
	}

	buf.Reset()
	rootCmd.SetArgs([]string{"backup", "destinations", "auth", "gd-1"})
	_ = rootCmd.Execute()
	if !strings.Contains(buf.String(), "service is disabled in privacy settings") {
		t.Errorf("expected privacy opt-out error on backup destinations auth, got: %s", buf.String())
	}
}

func TestCLI_MultiDestinationManagementAndBackupTargeting(t *testing.T) {
	tmpHome := t.TempDir()
	t.Setenv("HOME", tmpHome)
	t.Setenv("USERPROFILE", tmpHome)
	t.Setenv("XDG_CONFIG_HOME", filepath.Join(tmpHome, ".config"))
	viper.Reset()

	svDir := filepath.Join(tmpHome, "SavedVariables")
	addonDir := filepath.Join(tmpHome, "AddOns")
	bakDir := filepath.Join(tmpHome, "Backups")
	_ = os.MkdirAll(svDir, 0755)
	_ = os.MkdirAll(addonDir, 0755)
	_ = os.MkdirAll(bakDir, 0755)
	_ = os.WriteFile(filepath.Join(svDir, "CliTest.lua"), []byte("cli-sv-data"), 0644)

	st, err := store.NewLocalStore()
	if err != nil {
		t.Fatalf("NewLocalStore failed: %v", err)
	}
	_ = st.SaveConfig(store.Config{
		CloudBackupsEnabled: false,
		BackupPath:          bakDir,
		DefaultContext:      "Live",
		Contexts: map[string]store.Context{
			"Live": {Name: "Live", AddonPath: addonDir, SavedVariablesPath: svDir},
		},
	})

	buf := new(bytes.Buffer)
	rootCmd.SetOut(buf)
	rootCmd.SetErr(buf)
	OutWriter = buf
	ErrWriter = buf
	defer func() {
		OutWriter = os.Stdout
		ErrWriter = os.Stderr
	}()

	// 1. Add OneDrive, Dropbox, and Azure Storage destinations
	rootCmd.SetArgs([]string{"backup", "destinations", "add", "--id", "od-1", "--provider", "onedrive", "--name", "Work OneDrive", "--sync=true"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("destinations add onedrive failed: %v", err)
	}
	buf.Reset()
	rootCmd.SetArgs([]string{"backup", "destinations", "add", "--id", "dbx-1", "--provider", "dropbox", "--name", "Personal Dropbox", "--sync=false"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("destinations add dropbox failed: %v", err)
	}
	buf.Reset()
	rootCmd.SetArgs([]string{
		"backup", "destinations", "add",
		"--id", "az-1",
		"--provider", "azure",
		"--name", "Azure Archive",
		"--azure-account", "myacct",
		"--azure-container", "mundus",
		"--azure-auth-mode", "sas_token",
		"--azure-sas-token", "sv=2023",
		"--sync=true",
	})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("destinations add azure failed: %v", err)
	}

	// 2. List destinations
	buf.Reset()
	rootCmd.SetArgs([]string{"backup", "destinations", "list"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("destinations list failed: %v", err)
	}
	out := buf.String()
	if !strings.Contains(out, "od-1") || !strings.Contains(out, "dbx-1") || !strings.Contains(out, "az-1") {
		t.Fatalf("expected all 3 destinations in list output, got:\n%s", out)
	}

	// 3. Privacy opt-out blocks destinations test
	buf.Reset()
	rootCmd.SetArgs([]string{"backup", "destinations", "test", "az-1"})
	_ = rootCmd.Execute()
	if !strings.Contains(buf.String(), "service is disabled in privacy settings") {
		t.Fatalf("expected privacy opt-out error on destinations test, got:\n%s", buf.String())
	}

	// 4. Disable & remove a destination
	buf.Reset()
	rootCmd.SetArgs([]string{"backup", "destinations", "disable", "dbx-1"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("destinations disable failed: %v", err)
	}
	cfg, _ := st.GetConfig()
	d, _, ok := cfg.FindCloudDestination("dbx-1")
	if !ok || d.Enabled {
		t.Fatalf("expected dbx-1 disabled, got %+v", d)
	}

	// 5. Create local-only manual backup while remotes exist
	buf.Reset()
	rootCmd.SetArgs([]string{"backup", "create", "cli_local_only.zip", "--local-only"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("backup create --local-only failed: %v", err)
	}
	if !strings.Contains(buf.String(), "BACKUP") || !strings.Contains(buf.String(), "local") {
		t.Fatalf("expected BACKUP header and local result in backup create output, got:\n%s", buf.String())
	}

	// 6. Verify backup list renders Local location label
	buf.Reset()
	rootCmd.SetArgs([]string{"backup", "list"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("backup list failed: %v", err)
	}
	if !strings.Contains(buf.String(), "Local") {
		t.Fatalf("expected Local location in backup list output, got:\n%s", buf.String())
	}

	// 7. Verify formatBackupLocation covers Local, Cloud, and Local & Cloud
	if got := formatBackupLocation("local"); got != "Local" {
		t.Errorf("formatBackupLocation(local) = %q, want Local", got)
	}
	if got := formatBackupLocation("cloud"); got != "Cloud" {
		t.Errorf("formatBackupLocation(cloud) = %q, want Cloud", got)
	}
	if got := formatBackupLocation("synced"); got != "Local & Cloud" {
		t.Errorf("formatBackupLocation(synced) = %q, want Local & Cloud", got)
	}
	if got := formatBackupLocation("both"); got != "Local & Cloud" {
		t.Errorf("formatBackupLocation(both) = %q, want Local & Cloud", got)
	}

	buf.Reset()
	rootCmd.SetArgs([]string{"backup", "destinations", "remove", "dbx-1"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("destinations remove failed: %v", err)
	}
	cfg, _ = st.GetConfig()
	if _, _, ok := cfg.FindCloudDestination("dbx-1"); ok {
		t.Fatalf("expected dbx-1 removed")
	}
}
