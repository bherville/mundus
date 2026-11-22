package cli

import (
	"fmt"
	"strings"
	"time"

	"github.com/spf13/cobra"
	"gitlab.com/bherville/mundus/libs/core/backup"
	"gitlab.com/bherville/mundus/libs/core/social"
)

var (
	syncPushFlag bool
	syncPullFlag bool

	toggleSavedVarsFlag   bool
	toggleAddonsFlag      bool
	toggleProfilesFlag    bool
	togglePreferencesFlag bool
	toggleIdentityFlag    bool

	encryptPassphraseFlag string
)

var backupCmd = &cobra.Command{
	Use:   "backup",
	Short: "Manage SavedVariables backups and version history",
}

var backupListCmd = &cobra.Command{
	Use:   "list",
	Short: "List all available backups and sync revisions",
	Run:   runListSnapshots,
}

func runListSnapshots(cmd *cobra.Command, args []string) {
	ctx, err := InitContext()
	if err != nil {
		PrintError(err)
		return
	}

	backups, err := ctx.BackupManager.ListBackups()
	if err != nil {
		PrintError(err)
		return
	}

	if len(backups) == 0 {
		fmt.Fprintln(OutWriter, "No backups or sync revisions found.")
		return
	}

	headers := []string{"FILENAME", "LOCATION", "ENCRYPTED", "SIZE", "CREATED"}
	var rows [][]string
	for _, b := range backups {
		sizeStr := fmt.Sprintf("%.2f MB", float64(b.Size)/(1024*1024))
		loc := b.Location
		if loc == "" {
			loc = "local"
		}
		enc := "No"
		if b.Encrypted {
			enc = "Yes"
		}
		rows = append(rows, []string{
			b.Filename,
			loc,
			enc,
			sizeStr,
			b.CreatedAt.Format(time.RFC3339),
		})
	}

	if err = Print(backups, headers, rows); err != nil {
		PrintError(err)
	}
}

var backupCreateCmd = &cobra.Command{
	Use:   "create [name]",
	Short: "Create a new backup checkpoint",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		name := args[0]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		fmt.Fprintf(OutWriter, "Creating backup '%s'...\n", name)
		err = ctx.BackupManager.CreateBackup(name)
		if err != nil {
			PrintError(err)
			return
		}
		fmt.Fprintln(OutWriter, "Backup created successfully.")
	},
}

var backupRestoreCmd = &cobra.Command{
	Use:   "restore [filename]",
	Short: "Restore a backup or version history revision",
	Args:  cobra.ExactArgs(1),
	Run:   runRestoreSnapshot,
}

func runRestoreSnapshot(cmd *cobra.Command, args []string) {
	filename := args[0]
	ctx, err := InitContext()
	if err != nil {
		PrintError(err)
		return
	}

	fmt.Fprintf(OutWriter, "Restoring snapshot '%s'...\n", filename)
	res, err := ctx.BackupManager.RestoreBackupWithResult(filename)
	if err != nil {
		PrintError(err)
		return
	}
	if len(res.MissingAddonIDs) > 0 {
		fmt.Fprintf(OutWriter, "Restored successfully. Missing addons queued/available to install: %s\n", strings.Join(res.MissingAddonIDs, ", "))
		return
	}
	fmt.Fprintln(OutWriter, "Snapshot restored successfully.")
}

var backupDeleteCmd = &cobra.Command{
	Use:   "delete [filename]",
	Short: "Delete a backup or version history revision",
	Args:  cobra.ExactArgs(1),
	Run:   runDeleteSnapshot,
}

func runDeleteSnapshot(cmd *cobra.Command, args []string) {
	filename := args[0]
	ctx, err := InitContext()
	if err != nil {
		PrintError(err)
		return
	}
	if err := ctx.BackupManager.DeleteBackup(filename); err != nil {
		PrintError(err)
		return
	}
	fmt.Fprintf(OutWriter, "Deleted snapshot '%s'.\n", filename)
}

// --- Unified Cloud Sync Commands ---

var syncCmd = &cobra.Command{
	Use:   "sync",
	Short: "Synchronize ESO settings, addons, profiles, and SavedVariables across machines",
}

var syncStatusCmd = &cobra.Command{
	Use:   "status",
	Short: "Check current multi-machine cloud sync status",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		status, err := ctx.BackupManager.CheckSyncStatus()
		if err != nil {
			PrintError(err)
			return
		}
		headers := []string{"STATE", "PROVIDER", "LOCAL REV", "REMOTE REV", "ENCRYPTED", "VAULT UNLOCKED", "LAST SYNCED"}
		rows := [][]string{
			{
				status.State,
				status.CloudProvider,
				fmt.Sprintf("%d", status.LocalRevision),
				fmt.Sprintf("%d", status.RemoteRevision),
				fmt.Sprintf("%t", status.Encrypted),
				fmt.Sprintf("%t", status.VaultUnlocked),
				status.LastSyncedAt,
			},
		}
		if err := Print(status, headers, rows); err != nil {
			PrintError(err)
		}
	},
}

var syncNowCmd = &cobra.Command{
	Use:   "now",
	Short: "Run cloud synchronization now",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		resolution := "auto"
		if syncPushFlag {
			resolution = "push"
		} else if syncPullFlag {
			resolution = "pull"
		}
		res, err := ctx.BackupManager.Sync(resolution)
		if err != nil {
			PrintError(err)
			return
		}
		headers := []string{"ACTION", "REVISION", "SNAPSHOT"}
		rows := [][]string{
			{res.Action, fmt.Sprintf("%d", res.Revision), res.SnapshotName},
		}
		if err := Print(res, headers, rows); err != nil {
			PrintError(err)
		}
	},
}

var syncHistoryCmd = &cobra.Command{
	Use:   "history",
	Short: "List rolling version history snapshots",
	Run:   runListSnapshots,
}

var syncRestoreCmd = &cobra.Command{
	Use:   "restore [filename]",
	Short: "Roll back to a specific version history snapshot",
	Args:  cobra.ExactArgs(1),
	Run:   runRestoreSnapshot,
}

var syncDeleteCmd = &cobra.Command{
	Use:   "delete [filename]",
	Short: "Delete a version history snapshot",
	Args:  cobra.ExactArgs(1),
	Run:   runDeleteSnapshot,
}

var syncTogglesCmd = &cobra.Command{
	Use:   "toggles",
	Short: "View or configure which data categories are included in Cloud Sync",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		cfg, err := ctx.Store.GetConfig()
		if err != nil {
			PrintError(err)
			return
		}

		changed := false
		if cmd.Flags().Changed("saved-vars") {
			v := toggleSavedVarsFlag
			cfg.BackupIncludeSavedVariables = &v
			changed = true
		}
		if cmd.Flags().Changed("addons") {
			v := toggleAddonsFlag
			cfg.BackupIncludeAddonList = &v
			changed = true
		}
		if cmd.Flags().Changed("profiles") {
			v := toggleProfilesFlag
			cfg.BackupIncludeProfiles = &v
			changed = true
		}
		if cmd.Flags().Changed("preferences") {
			v := togglePreferencesFlag
			cfg.BackupIncludePreferences = &v
			changed = true
		}
		if cmd.Flags().Changed("identity") {
			cfg.BackupIncludeSocialIdentity = toggleIdentityFlag
			changed = true
		}
		if changed {
			if err := ctx.Store.SaveConfig(cfg); err != nil {
				PrintError(err)
				return
			}
		}

		summary := map[string]bool{
			"saved_variables": cfg.ShouldBackupSavedVariables(),
			"addon_list":      cfg.ShouldBackupAddonList(),
			"profiles":        cfg.ShouldBackupProfiles(),
			"preferences":     cfg.ShouldBackupPreferences(),
			"social_identity": cfg.ShouldBackupSocialIdentity(),
		}
		headers := []string{"CATEGORY", "ENABLED"}
		rows := [][]string{
			{"saved_variables", fmt.Sprintf("%t", summary["saved_variables"])},
			{"addon_list", fmt.Sprintf("%t", summary["addon_list"])},
			{"profiles", fmt.Sprintf("%t", summary["profiles"])},
			{"preferences", fmt.Sprintf("%t", summary["preferences"])},
			{"social_identity", fmt.Sprintf("%t", summary["social_identity"])},
		}
		if err := Print(summary, headers, rows); err != nil {
			PrintError(err)
		}
	},
}

var syncEncryptCmd = &cobra.Command{
	Use:   "encrypt",
	Short: "Manage zero-knowledge client-side encryption for Cloud Sync",
}

var syncEncryptEnableCmd = &cobra.Command{
	Use:   "enable",
	Short: "Enable AES-256-GCM encryption for future sync revisions",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		cfg, err := ctx.Store.GetConfig()
		if err != nil {
			PrintError(err)
			return
		}
		vaultKey, headerJSON, err := backup.SetupVaultEncryption(encryptPassphraseFlag, cfg.SocialToken)
		if err != nil {
			PrintError(err)
			return
		}
		cfg.BackupEncryptionEnabled = true
		cfg.BackupVaultKey = vaultKey
		cfg.BackupEnvelopeHeader = headerJSON
		if err := ctx.Store.SaveConfig(cfg); err != nil {
			PrintError(err)
			return
		}
		fmt.Fprintln(OutWriter, "Zero-knowledge encryption enabled for Cloud Sync.")
		if cfg.SocialHandle != "" && cfg.SocialToken != "" {
			fmt.Fprintf(OutWriter, "Portable Recovery Key (also unlocks vault): %s\n", social.FormatRecoveryKey(cfg.SocialHandle, cfg.SocialToken))
		}
	},
}

var syncEncryptDisableCmd = &cobra.Command{
	Use:   "disable",
	Short: "Disable client-side encryption for future sync revisions",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		cfg, err := ctx.Store.GetConfig()
		if err != nil {
			PrintError(err)
			return
		}
		cfg.BackupEncryptionEnabled = false
		if err := ctx.Store.SaveConfig(cfg); err != nil {
			PrintError(err)
			return
		}
		fmt.Fprintln(OutWriter, "Client-side encryption disabled for future sync revisions.")
	},
}

var syncEncryptUnlockCmd = &cobra.Command{
	Use:   "unlock [passphrase-or-recovery-key]",
	Short: "Unlock encrypted sync archives on this machine",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		_, _ = ctx.BackupManager.CheckSyncStatus()
		cfg, err := ctx.Store.GetConfig()
		if err != nil {
			PrintError(err)
			return
		}
		if cfg.BackupEnvelopeHeader == "" {
			PrintError(fmt.Errorf("no encrypted vault header found"))
			return
		}
		vaultKey, err := backup.UnlockVaultKey(cfg.BackupEnvelopeHeader, args[0])
		if err != nil {
			PrintError(err)
			return
		}
		cfg.BackupVaultKey = vaultKey
		cfg.BackupEncryptionEnabled = true
		if err := ctx.Store.SaveConfig(cfg); err != nil {
			PrintError(err)
			return
		}
		fmt.Fprintln(OutWriter, "Cloud Sync vault unlocked on this machine.")
	},
}

var syncAuthGDriveCmd = &cobra.Command{
	Use:   "auth-gdrive",
	Short: "Authenticate Google Drive for Cloud Sync",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		if err := backup.AuthenticateGDrive(ctx.Store); err != nil {
			PrintError(err)
			return
		}
		fmt.Fprintln(OutWriter, "Google Drive authenticated successfully.")
	},
}

var syncDisconnectGDriveCmd = &cobra.Command{
	Use:   "disconnect-gdrive",
	Short: "Disconnect local Google Drive credentials",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		if err := backup.DisconnectGDrive(ctx.Store); err != nil {
			PrintError(err)
			return
		}
		fmt.Fprintln(OutWriter, "Google Drive disconnected.")
	},
}

func init() {
	rootCmd.AddCommand(backupCmd)
	backupCmd.AddCommand(backupListCmd)
	backupCmd.AddCommand(backupCreateCmd)
	backupCmd.AddCommand(backupRestoreCmd)
	backupCmd.AddCommand(backupDeleteCmd)

	syncNowCmd.Flags().BoolVar(&syncPushFlag, "push", false, "Force push local state on conflict")
	syncNowCmd.Flags().BoolVar(&syncPullFlag, "pull", false, "Force pull cloud state on conflict")

	syncTogglesCmd.Flags().BoolVar(&toggleSavedVarsFlag, "saved-vars", true, "Include SavedVariables (.lua)")
	syncTogglesCmd.Flags().BoolVar(&toggleAddonsFlag, "addons", true, "Include Installed Addons manifest")
	syncTogglesCmd.Flags().BoolVar(&toggleProfilesFlag, "profiles", true, "Include Loadout Profiles & character assignments")
	syncTogglesCmd.Flags().BoolVar(&togglePreferencesFlag, "preferences", true, "Include Preferences, Watchlist & Followed Authors")
	syncTogglesCmd.Flags().BoolVar(&toggleIdentityFlag, "identity", false, "Include Mundus Social identity token")

	syncEncryptEnableCmd.Flags().StringVar(&encryptPassphraseFlag, "passphrase", "", "Sync encryption passphrase")

	syncEncryptCmd.AddCommand(syncEncryptEnableCmd)
	syncEncryptCmd.AddCommand(syncEncryptDisableCmd)
	syncEncryptCmd.AddCommand(syncEncryptUnlockCmd)

	syncCmd.AddCommand(syncStatusCmd)
	syncCmd.AddCommand(syncNowCmd)
	syncCmd.AddCommand(syncHistoryCmd)
	syncCmd.AddCommand(syncRestoreCmd)
	syncCmd.AddCommand(syncDeleteCmd)
	syncCmd.AddCommand(syncTogglesCmd)
	syncCmd.AddCommand(syncEncryptCmd)
	syncCmd.AddCommand(syncAuthGDriveCmd)
	syncCmd.AddCommand(syncDisconnectGDriveCmd)

	rootCmd.AddCommand(syncCmd)
}
