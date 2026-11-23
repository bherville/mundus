package cli

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"strings"
	"time"

	"github.com/spf13/cobra"
	"gitlab.com/bherville/mundus/libs/core/backup"
	"gitlab.com/bherville/mundus/libs/core/privacy"
	"gitlab.com/bherville/mundus/libs/core/social"
	"gitlab.com/bherville/mundus/libs/core/store"
)

var (
	syncPushFlag        bool
	syncPullFlag        bool
	syncDestinationFlag string

	toggleSavedVarsFlag   bool
	toggleAddonsFlag      bool
	toggleProfilesFlag    bool
	togglePreferencesFlag bool
	toggleIdentityFlag    bool

	encryptPassphraseFlag string

	backupDestinationsFlag []string
	backupLocalOnlyFlag    bool
	deleteDestinationsFlag []string

	destAddProviderFlag   string
	destAddNameFlag       string
	destAddIDFlag         string
	destAddPrefixFlag     string
	destAddEnabledFlag    bool
	destAddSyncFlag       bool
	destAddUseAccountFlag bool
	destAddClientIDFlag   string
	destAddS3Endpoint     string
	destAddS3Region       string
	destAddS3Bucket       string
	destAddS3AccessKey    string
	destAddS3SecretKey    string
	destAddAzAccount      string
	destAddAzContainer    string
	destAddAzAuthMode     string
	destAddAzConnStr      string
	destAddAzAccountKey   string
	destAddAzSASToken     string
	destAddAzEndpoint     string
	destToggleSyncFlag    bool
)

var backupCmd = &cobra.Command{
	Use:   "backup",
	Short: "Manage SavedVariables backups, cloud destinations, and version history",
}

var backupListCmd = &cobra.Command{
	Use:   "list",
	Short: "List all available backups and sync revisions across local and cloud destinations",
	Run:   runListSnapshots,
}

func formatBackupLocation(loc string) string {
	switch strings.ToLower(strings.TrimSpace(loc)) {
	case "synced", "both":
		return "Local & Cloud"
	case "cloud":
		return "Cloud"
	default:
		return "Local"
	}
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

	headers := []string{"FILENAME", "LOCATION", "DESTINATIONS", "ENCRYPTED", "SIZE", "CREATED"}
	var rows [][]string
	for _, b := range backups {
		sizeStr := fmt.Sprintf("%.2f MB", float64(b.Size)/(1024*1024))
		locLabel := formatBackupLocation(b.Location)
		destLabel := locLabel
		if len(b.Destinations) > 0 {
			destLabel = strings.Join(b.Destinations, ", ")
		}
		enc := "No"
		if b.Encrypted {
			enc = "Yes"
		}
		rows = append(rows, []string{
			b.Filename,
			locLabel,
			destLabel,
			enc,
			sizeStr,
			b.CreatedAt.Format(time.RFC3339),
		})
	}

	if err = Print(backups, headers, rows); err != nil {
		PrintError(err)
	}
}

func splitDestinationFlags(values []string) []string {
	var out []string
	for _, raw := range values {
		for _, part := range strings.Split(raw, ",") {
			trimmed := strings.TrimSpace(part)
			if trimmed != "" {
				out = append(out, trimmed)
			}
		}
	}
	return out
}

var backupCreateCmd = &cobra.Command{
	Use:   "create [name]",
	Short: "Create a new backup across local and/or selected cloud destinations",
	Args:  cobra.MaximumNArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		name := ""
		if len(args) > 0 {
			name = args[0]
		}
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		targets := splitDestinationFlags(backupDestinationsFlag)
		if backupLocalOnlyFlag {
			targets = []string{"local"}
		}

		res, err := ctx.BackupManager.CreateBackupToDestinations(name, targets)
		if err != nil {
			PrintError(err)
			return
		}
		headers := []string{"BACKUP", "DESTINATION", "PROVIDER", "STATUS", "ERROR"}
		rows := make([][]string, 0, len(res.Results))
		for _, r := range res.Results {
			st := "ok"
			if !r.Success {
				st = "failed"
			}
			rows = append(rows, []string{res.Filename, r.DestinationID, r.Provider, st, r.Error})
		}
		if err := Print(res, headers, rows); err != nil {
			PrintError(err)
		}
	},
}

var backupUploadCmd = &cobra.Command{
	Use:   "upload [filename]",
	Short: "Upload an existing backup to one or more configured cloud destinations",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		filename := args[0]
		targets := splitDestinationFlags(backupDestinationsFlag)
		if len(targets) == 0 {
			PrintError(fmt.Errorf("specify at least one target with --destinations"))
			return
		}
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		res, err := ctx.BackupManager.UploadBackupToDestinations(filename, targets)
		if err != nil {
			PrintError(err)
			return
		}
		headers := []string{"BACKUP", "DESTINATION", "PROVIDER", "STATUS", "ERROR"}
		rows := make([][]string, 0, len(res.Results))
		for _, r := range res.Results {
			st := "ok"
			if !r.Success {
				st = "failed"
			}
			rows = append(rows, []string{res.Filename, r.DestinationID, r.Provider, st, r.Error})
		}
		if err := Print(res, headers, rows); err != nil {
			PrintError(err)
		}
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

	fmt.Fprintf(OutWriter, "Restoring backup '%s'...\n", filename)
	res, err := ctx.BackupManager.RestoreBackupWithResult(filename)
	if err != nil {
		PrintError(err)
		return
	}
	if len(res.MissingAddonIDs) > 0 {
		fmt.Fprintf(OutWriter, "Restored successfully. Missing addons queued/available to install: %s\n", strings.Join(res.MissingAddonIDs, ", "))
		return
	}
	fmt.Fprintln(OutWriter, "Backup restored successfully.")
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
	targets := splitDestinationFlags(deleteDestinationsFlag)
	res, err := ctx.BackupManager.DeleteBackupFromDestinations(filename, targets)
	if err != nil {
		PrintError(err)
		return
	}
	headers := []string{"BACKUP", "DESTINATION", "STATUS", "ERROR"}
	rows := make([][]string, 0, len(res.Results))
	for _, r := range res.Results {
		st := "deleted"
		if !r.Success {
			st = "failed"
		}
		rows = append(rows, []string{res.Filename, r.DestinationID, st, r.Error})
	}
	if err := Print(res, headers, rows); err != nil {
		PrintError(err)
	}
}

// --- Cloud Destinations Management Commands ---

func newDestinationsCmd() *cobra.Command {
	cmd := &cobra.Command{
		Use:   "destinations",
		Short: "Configure and manage multiple remote cloud storage destinations (Google Drive, OneDrive, Dropbox, S3, Azure)",
	}

	listCmd := &cobra.Command{
		Use:   "list",
		Short: "List all configured cloud destinations",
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
			dests := cfg.EffectiveCloudDestinations()
			headers := []string{"ID", "NAME", "PROVIDER", "ENABLED", "SYNC", "PREFIX", "AUTH"}
			rows := make([][]string, 0, len(dests))
			for _, d := range dests {
				authState := "configured"
				if d.Provider == "gdrive" || d.Provider == "onedrive" || d.Provider == "dropbox" {
					if d.UseAccount && (d.Provider == "gdrive" || d.Provider == "onedrive") {
						authState = "mundus-account"
					} else if d.OAuthToken != "" {
						authState = "oauth-token"
					} else {
						authState = "not-authenticated"
					}
				}
				rows = append(rows, []string{
					d.ID,
					d.Name,
					d.Provider,
					fmt.Sprintf("%t", d.Enabled),
					fmt.Sprintf("%t", d.SyncEnabled),
					d.Prefix,
					authState,
				})
			}
			if err := Print(dests, headers, rows); err != nil {
				PrintError(err)
			}
		},
	}

	addCmd := &cobra.Command{
		Use:   "add",
		Short: "Add or update a cloud storage destination",
		Run: func(cmd *cobra.Command, args []string) {
			provider := strings.ToLower(strings.TrimSpace(destAddProviderFlag))
			if !store.IsCloudProvider(provider) {
				PrintError(fmt.Errorf("unsupported provider %q (choose gdrive, onedrive, dropbox, s3, or azure)", provider))
				return
			}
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

			destID := strings.TrimSpace(destAddIDFlag)
			if destID == "" {
				b := make([]byte, 4)
				_, _ = rand.Read(b)
				destID = fmt.Sprintf("%s-%s", provider, hex.EncodeToString(b))
			}
			name := strings.TrimSpace(destAddNameFlag)
			if name == "" {
				name = store.DefaultCloudDestinationName(provider)
			}

			dest := store.CloudDestination{
				ID:          destID,
				Name:        name,
				Provider:    provider,
				Enabled:     destAddEnabledFlag,
				SyncEnabled: destAddSyncFlag,
				Prefix:      strings.TrimSpace(destAddPrefixFlag),
				ClientID:    strings.TrimSpace(destAddClientIDFlag),
				UseAccount:  destAddUseAccountFlag,
			}
			if provider == "s3" {
				dest.S3Config = &store.S3Config{
					Endpoint:  strings.TrimSpace(destAddS3Endpoint),
					Region:    strings.TrimSpace(destAddS3Region),
					Bucket:    strings.TrimSpace(destAddS3Bucket),
					AccessKey: strings.TrimSpace(destAddS3AccessKey),
					SecretKey: strings.TrimSpace(destAddS3SecretKey),
				}
			}
			if provider == "azure" {
				dest.AzureConfig = &store.AzureStorageConfig{
					AccountName:      strings.TrimSpace(destAddAzAccount),
					Container:        strings.TrimSpace(destAddAzContainer),
					AuthMode:         strings.TrimSpace(destAddAzAuthMode),
					ConnectionString: strings.TrimSpace(destAddAzConnStr),
					AccountKey:       strings.TrimSpace(destAddAzAccountKey),
					SASToken:         strings.TrimSpace(destAddAzSASToken),
					Endpoint:         strings.TrimSpace(destAddAzEndpoint),
				}
			}

			dests := cfg.EffectiveCloudDestinations()
			replaced := false
			for i := range dests {
				if dests[i].ID == dest.ID {
					if dest.OAuthToken == "" {
						dest.OAuthToken = dests[i].OAuthToken
					}
					dests[i] = dest
					replaced = true
					break
				}
			}
			if !replaced {
				dests = append(dests, dest)
			}
			cfg.CloudDestinations = dests
			cfg.SyncLegacyProviderField()
			if err := ctx.Store.SaveConfig(cfg); err != nil {
				PrintError(err)
				return
			}
			_ = Print(dest, []string{"ID", "NAME", "PROVIDER", "ENABLED", "SYNC"}, [][]string{
				{dest.ID, dest.Name, dest.Provider, fmt.Sprintf("%t", dest.Enabled), fmt.Sprintf("%t", dest.SyncEnabled)},
			})
		},
	}

	removeCmd := &cobra.Command{
		Use:   "remove [id]",
		Short: "Remove a configured cloud destination",
		Args:  cobra.ExactArgs(1),
		Run: func(cmd *cobra.Command, args []string) {
			destID := strings.TrimSpace(args[0])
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
			dests := cfg.EffectiveCloudDestinations()
			var next []store.CloudDestination
			found := false
			for _, d := range dests {
				if d.ID == destID {
					found = true
					continue
				}
				next = append(next, d)
			}
			if !found {
				PrintError(fmt.Errorf("destination %q not found", destID))
				return
			}
			cfg.CloudDestinations = next
			if len(next) == 0 {
				cfg.CloudProvider = "local"
			} else {
				cfg.SyncLegacyProviderField()
			}
			if err := ctx.Store.SaveConfig(cfg); err != nil {
				PrintError(err)
				return
			}
			_ = Print(map[string]string{"removed": destID}, []string{"REMOVED"}, [][]string{{destID}})
		},
	}

	setEnabled := func(enable bool) func(*cobra.Command, []string) {
		return func(cmd *cobra.Command, args []string) {
			destID := strings.TrimSpace(args[0])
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
			dests := cfg.EffectiveCloudDestinations()
			found := false
			for i := range dests {
				if dests[i].ID == destID {
					dests[i].Enabled = enable
					if cmd.Flags().Changed("sync") {
						dests[i].SyncEnabled = destToggleSyncFlag
					}
					found = true
					break
				}
			}
			if !found {
				PrintError(fmt.Errorf("destination %q not found", destID))
				return
			}
			cfg.CloudDestinations = dests
			cfg.SyncLegacyProviderField()
			if err := ctx.Store.SaveConfig(cfg); err != nil {
				PrintError(err)
				return
			}
			_ = Print(map[string]interface{}{"id": destID, "enabled": enable}, []string{"ID", "ENABLED"}, [][]string{{destID, fmt.Sprintf("%t", enable)}})
		}
	}

	enableCmd := &cobra.Command{
		Use:   "enable [id]",
		Short: "Enable a cloud destination",
		Args:  cobra.ExactArgs(1),
		Run:   setEnabled(true),
	}
	enableCmd.Flags().BoolVar(&destToggleSyncFlag, "sync", true, "Also enable automatic sync for this destination")

	disableCmd := &cobra.Command{
		Use:   "disable [id]",
		Short: "Disable a cloud destination",
		Args:  cobra.ExactArgs(1),
		Run:   setEnabled(false),
	}
	disableCmd.Flags().BoolVar(&destToggleSyncFlag, "sync", false, "Update automatic sync flag")

	authCmd := &cobra.Command{
		Use:   "auth [id]",
		Short: "Authenticate an OAuth cloud destination (Google Drive, OneDrive, or Dropbox)",
		Args:  cobra.ExactArgs(1),
		Run: func(cmd *cobra.Command, args []string) {
			destID := strings.TrimSpace(args[0])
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
			if err := privacy.RequireEnabled(cfg, privacy.ServiceCloudBackups); err != nil {
				PrintError(err)
				return
			}
			dest, _, ok := cfg.FindCloudDestination(destID)
			if !ok {
				PrintError(fmt.Errorf("destination %q not found", destID))
				return
			}
			if len(cfg.CloudDestinations) == 0 {
				cfg.CloudDestinations = cfg.EffectiveCloudDestinations()
				_ = ctx.Store.SaveConfig(cfg)
			}
			switch dest.Provider {
			case "gdrive":
				err = backup.AuthenticateGDriveDestination(ctx.Store, dest.ID)
			case "onedrive":
				err = backup.AuthenticateOneDriveDestination(ctx.Store, dest.ID, dest.ClientID)
			case "dropbox":
				err = backup.AuthenticateDropboxDestination(ctx.Store, dest.ID, dest.ClientID)
			default:
				err = fmt.Errorf("provider %q uses static credentials instead of OAuth", dest.Provider)
			}
			if err != nil {
				PrintError(err)
				return
			}
			fmt.Fprintf(OutWriter, "Authenticated destination '%s' (%s) successfully.\n", dest.Name, dest.Provider)
		},
	}

	disconnectCmd := &cobra.Command{
		Use:   "disconnect [id]",
		Short: "Clear stored OAuth credentials for a cloud destination",
		Args:  cobra.ExactArgs(1),
		Run: func(cmd *cobra.Command, args []string) {
			destID := strings.TrimSpace(args[0])
			ctx, err := InitContext()
			if err != nil {
				PrintError(err)
				return
			}
			if err := backup.DisconnectCloudDestination(ctx.Store, destID); err != nil {
				PrintError(err)
				return
			}
			fmt.Fprintf(OutWriter, "Disconnected destination '%s'.\n", destID)
		},
	}

	testCmd := &cobra.Command{
		Use:   "test [id]",
		Short: "Test connectivity and credentials for a cloud destination",
		Args:  cobra.ExactArgs(1),
		Run: func(cmd *cobra.Command, args []string) {
			destID := strings.TrimSpace(args[0])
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
			if err := privacy.RequireEnabled(cfg, privacy.ServiceCloudBackups); err != nil {
				PrintError(err)
				return
			}
			dest, _, ok := cfg.FindCloudDestination(destID)
			if !ok {
				PrintError(fmt.Errorf("destination %q not found", destID))
				return
			}
			if err := ctx.BackupManager.TestDestinationConnection(dest); err != nil {
				PrintError(err)
				return
			}
			_ = Print(map[string]interface{}{"id": dest.ID, "provider": dest.Provider, "ok": true}, []string{"ID", "PROVIDER", "STATUS"}, [][]string{{dest.ID, dest.Provider, "connected"}})
		},
	}

	addCmd.Flags().StringVar(&destAddProviderFlag, "provider", "", "Cloud provider (gdrive, onedrive, dropbox, s3, azure)")
	addCmd.Flags().StringVar(&destAddNameFlag, "name", "", "Display name for this destination")
	addCmd.Flags().StringVar(&destAddIDFlag, "id", "", "Optional custom destination ID")
	addCmd.Flags().StringVar(&destAddPrefixFlag, "prefix", "MundusBackups", "Remote folder / key prefix")
	addCmd.Flags().BoolVar(&destAddEnabledFlag, "enabled", true, "Enable this destination")
	addCmd.Flags().BoolVar(&destAddSyncFlag, "sync", true, "Include this destination in automatic Cloud Sync")
	addCmd.Flags().BoolVar(&destAddUseAccountFlag, "use-account", true, "Use linked Mundus Account OAuth token (gdrive/onedrive)")
	addCmd.Flags().StringVar(&destAddClientIDFlag, "client-id", "", "Optional standalone OAuth Client ID / Dropbox App Key")
	addCmd.Flags().StringVar(&destAddS3Endpoint, "s3-endpoint", "", "S3-compatible endpoint URL")
	addCmd.Flags().StringVar(&destAddS3Region, "s3-region", "us-east-1", "S3 region")
	addCmd.Flags().StringVar(&destAddS3Bucket, "s3-bucket", "", "S3 bucket name")
	addCmd.Flags().StringVar(&destAddS3AccessKey, "s3-access-key", "", "S3 access key ID")
	addCmd.Flags().StringVar(&destAddS3SecretKey, "s3-secret-key", "", "S3 secret access key")
	addCmd.Flags().StringVar(&destAddAzAccount, "azure-account", "", "Azure Storage Account name")
	addCmd.Flags().StringVar(&destAddAzContainer, "azure-container", "mundus-backups", "Azure Blob container name")
	addCmd.Flags().StringVar(&destAddAzAuthMode, "azure-auth-mode", "connection_string", "Azure auth mode (connection_string, account_key, sas_token)")
	addCmd.Flags().StringVar(&destAddAzConnStr, "azure-connection-string", "", "Azure Storage connection string")
	addCmd.Flags().StringVar(&destAddAzAccountKey, "azure-account-key", "", "Azure Storage account key")
	addCmd.Flags().StringVar(&destAddAzSASToken, "azure-sas-token", "", "Azure Storage SAS token")
	addCmd.Flags().StringVar(&destAddAzEndpoint, "azure-endpoint", "", "Optional custom Azure Blob endpoint (e.g. Azurite)")

	cmd.AddCommand(listCmd, addCmd, removeCmd, enableCmd, disableCmd, authCmd, disconnectCmd, testCmd)
	return cmd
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
		if len(status.Destinations) > 0 {
			headers := []string{"DESTINATION", "PROVIDER", "STATE", "LOCAL REV", "REMOTE REV", "LAST SYNCED", "ERROR"}
			rows := make([][]string, 0, len(status.Destinations))
			for _, d := range status.Destinations {
				rows = append(rows, []string{
					d.DestinationID,
					d.Provider,
					d.State,
					fmt.Sprintf("%d", d.LocalRevision),
					fmt.Sprintf("%d", d.RemoteRevision),
					d.LastSyncedAt,
					d.Error,
				})
			}
			if err := Print(status, headers, rows); err != nil {
				PrintError(err)
			}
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
		res, err := ctx.BackupManager.SyncDestination(syncDestinationFlag, resolution)
		if err != nil {
			PrintError(err)
			return
		}
		headers := []string{"ACTION", "REVISION", "BACKUP"}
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
	Short: "List rolling version history backups",
	Run:   runListSnapshots,
}

var syncRestoreCmd = &cobra.Command{
	Use:   "restore [filename]",
	Short: "Roll back to a specific version history backup",
	Args:  cobra.ExactArgs(1),
	Run:   runRestoreSnapshot,
}

var syncDeleteCmd = &cobra.Command{
	Use:   "delete [filename]",
	Short: "Delete a version history backup",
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
	backupCreateCmd.Flags().StringSliceVar(&backupDestinationsFlag, "destinations", nil, "Target destination IDs (e.g. local,dest-1,dest-2)")
	backupCreateCmd.Flags().BoolVar(&backupLocalOnlyFlag, "local-only", false, "Save backup only to local storage")
	backupUploadCmd.Flags().StringSliceVar(&backupDestinationsFlag, "destinations", nil, "Target cloud destination IDs to upload this backup to")
	backupDeleteCmd.Flags().StringSliceVar(&deleteDestinationsFlag, "destinations", nil, "Delete only from the specified destination IDs (defaults to all)")
	syncDeleteCmd.Flags().StringSliceVar(&deleteDestinationsFlag, "destinations", nil, "Delete only from the specified destination IDs (defaults to all)")

	rootCmd.AddCommand(backupCmd)
	backupCmd.AddCommand(backupListCmd)
	backupCmd.AddCommand(backupCreateCmd)
	backupCmd.AddCommand(backupUploadCmd)
	backupCmd.AddCommand(backupRestoreCmd)
	backupCmd.AddCommand(backupDeleteCmd)
	backupCmd.AddCommand(newDestinationsCmd())

	syncNowCmd.Flags().BoolVar(&syncPushFlag, "push", false, "Force push local state on conflict")
	syncNowCmd.Flags().BoolVar(&syncPullFlag, "pull", false, "Force pull cloud state on conflict")
	syncNowCmd.Flags().StringVar(&syncDestinationFlag, "destination", "", "Sync only a specific cloud destination ID")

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
	syncCmd.AddCommand(newDestinationsCmd())

	rootCmd.AddCommand(syncCmd)
}
