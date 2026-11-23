package backup

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"

	"gitlab.com/bherville/mundus/libs/core/account"
	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/logger"
	"gitlab.com/bherville/mundus/libs/core/privacy"
	"gitlab.com/bherville/mundus/libs/core/store"
)

const (
	socialIdentityArchiveEntry = ".mundus_identity.json"
	addonsManifestArchiveEntry = ".mundus_addons.json"
	preferencesArchiveEntry    = ".mundus_preferences.json"
	addonSettingsArchiveEntry  = ".mundus_addon_settings.txt"
	profileLinksArchiveEntry   = ".mundus_profile_links.json"
	backupMetaArchiveEntry     = ".mundus_backup_meta.json"
	profilesArchivePrefix      = ".mundus_profiles/"
)

// SocialIdentityBackup stores the user's social profile identity inside backup archives.
type SocialIdentityBackup struct {
	UserID              string `json:"user_id"`
	Handle              string `json:"handle"`
	DisplayName         string `json:"display_name"`
	Email               string `json:"email,omitempty"`
	PrivacyMode         string `json:"privacy_mode"`
	DiscoverabilityMode string `json:"discoverability_mode,omitempty"`
	SharingMode         string `json:"sharing_mode,omitempty"`
	Token               string `json:"token"`
}

// AddonManifestEntry captures a managed addon entry for re-installation on restore.
type AddonManifestEntry struct {
	ID           string `json:"id"`
	Name         string `json:"name"`
	Author       string `json:"author,omitempty"`
	Version      string `json:"version,omitempty"`
	ProviderName string `json:"provider_name,omitempty"`
}

// PreferencesBackup captures user app preferences, watchlists, and scopes.
type PreferencesBackup struct {
	Theme                   string                           `json:"theme,omitempty"`
	Locale                  string                           `json:"locale,omitempty"`
	DefaultStartPage        string                           `json:"default_start_page,omitempty"`
	VendorWatchlist         []domain.VendorWatchItem         `json:"vendor_watchlist,omitempty"`
	ManualOwnedItems        []string                         `json:"manual_owned_items,omitempty"`
	FollowedAuthors         []domain.FollowedAuthor          `json:"followed_authors,omitempty"`
	AuthorLinks             []domain.AuthorLink              `json:"author_links,omitempty"`
	CustomAccounts          []domain.AccountScope            `json:"custom_accounts,omitempty"`
	HiddenScopes            []string                         `json:"hidden_scopes,omitempty"`
	CharacterTags           map[string]domain.CharacterTags  `json:"character_tags,omitempty"`
	AddonTags               map[string][]string              `json:"addon_tags,omitempty"`
	CharacterAutoSwitch     domain.CharacterAutoSwitchConfig `json:"character_auto_switch,omitempty"`
	WidgetLayouts           map[string]store.WidgetSurfaceLayout `json:"widget_layouts,omitempty"`
}

// BackupArchiveMeta records metadata inside the archive.
type BackupArchiveMeta struct {
	Version          int       `json:"version"`
	CreatedAt        time.Time `json:"created_at"`
	Context          string    `json:"context"`
	DeviceName       string    `json:"device_name,omitempty"`
	Revision         int64     `json:"revision,omitempty"`
	IncludedSections []string  `json:"included_sections"`
}

// RestoreResult summarizes what was restored from an archive and any missing addons to queue.
type RestoreResult struct {
	Filename        string   `json:"filename"`
	RestoredSections []string `json:"restored_sections"`
	MissingAddonIDs []string `json:"missing_addon_ids,omitempty"`
	IdentityRestored bool    `json:"identity_restored"`
}

// BackupDestinationResult captures the outcome of writing or deleting a backup on a single target.
type BackupDestinationResult struct {
	DestinationID   string `json:"destination_id"`
	DestinationName string `json:"destination_name"`
	Provider        string `json:"provider"`
	Success         bool   `json:"success"`
	Error           string `json:"error,omitempty"`
}

// BackupOperationResult summarizes a multi-destination backup, upload, or delete operation.
type BackupOperationResult struct {
	Filename string                    `json:"filename"`
	Size     int64                     `json:"size"`
	Results  []BackupDestinationResult `json:"results"`
}

// Manager coordinates backup and multi-machine sync operations.
type Manager struct {
	storer                store.LocalStorer
	accountClient         *account.Client
	profilesDirOverride   string
	cloudStorageOverride  Storage
	cloudStorageOverrides map[string]Storage
}

// NewManager creates a new backup Manager.
func NewManager(storer store.LocalStorer) *Manager {
	return &Manager{
		storer: storer,
	}
}

// SetAccountClient configures the shared Mundus Account client used to fetch cloud backup tokens.
func (m *Manager) SetAccountClient(client *account.Client) {
	m.accountClient = client
}

// SetProfilesDir overrides the profiles directory (useful for isolated tests).
func (m *Manager) SetProfilesDir(dir string) {
	m.profilesDirOverride = dir
}

// SetCloudStorageOverride sets a custom cloud Storage backend (useful for isolated tests).
func (m *Manager) SetCloudStorageOverride(s Storage) {
	m.cloudStorageOverride = s
}

// SetCloudStorageOverrides sets per-destination custom Storage backends (useful for multi-destination tests).
func (m *Manager) SetCloudStorageOverrides(overrides map[string]Storage) {
	m.cloudStorageOverrides = overrides
}

func (m *Manager) getProfilesDir() (string, error) {
	if m.profilesDirOverride != "" {
		return m.profilesDirOverride, nil
	}
	homeDir, err := os.UserHomeDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(homeDir, ".mundus", "profiles"), nil
}

// GetLocalBackupPath always resolves the local backup cache directory for the active context.
func (m *Manager) GetLocalBackupPath() (string, error) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return "", fmt.Errorf("failed to read config: %w", err)
	}

	activeContext := m.storer.GetActiveContext()
	if activeContext == "" {
		activeContext = "Default"
	}

	backupPath := cfg.BackupPath
	if backupPath == "" {
		homeDir, err := os.UserHomeDir()
		if err != nil {
			return "", fmt.Errorf("could not determine home directory: %w", err)
		}
		backupPath = filepath.Join(homeDir, ".mundus", "backups")
	}

	return filepath.Join(backupPath, activeContext), nil
}

func (m *Manager) getLocalStorage() (*LocalStorage, error) {
	localPath, err := m.GetLocalBackupPath()
	if err != nil {
		return nil, err
	}
	return NewLocalStorage(localPath)
}

func (m *Manager) contextScopedPrefix(provider, rawPrefix string) string {
	activeContext := m.storer.GetActiveContext()
	if activeContext == "" {
		activeContext = "Default"
	}
	prefix := strings.TrimSpace(rawPrefix)
	if provider == "s3" {
		if prefix != "" {
			return strings.TrimRight(prefix, "/") + "/" + activeContext
		}
		return activeContext
	}
	if prefix == "" {
		prefix = "MundusBackups"
	}
	return strings.TrimRight(prefix, "/") + "/" + activeContext
}

func (m *Manager) storageForDestination(dest store.CloudDestination) (Storage, error) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return nil, fmt.Errorf("failed to read config: %w", err)
	}
	if !store.IsCloudProvider(dest.Provider) {
		return nil, nil
	}
	if err := privacy.RequireEnabled(cfg, privacy.ServiceCloudBackups); err != nil {
		return nil, fmt.Errorf("cloud backups are disabled in privacy settings: %w", err)
	}
	if m.cloudStorageOverrides != nil {
		if s, ok := m.cloudStorageOverrides[dest.ID]; ok && s != nil {
			return s, nil
		}
	}
	if m.cloudStorageOverride != nil {
		return m.cloudStorageOverride, nil
	}

	prefix := m.contextScopedPrefix(dest.Provider, dest.Prefix)
	ctx := context.Background()

	switch dest.Provider {
	case "gdrive":
		return NewGDriveStorageForDestination(ctx, m.storer, m.accountClient, dest, prefix)
	case "onedrive":
		return NewOneDriveStorage(ctx, m.storer, m.accountClient, dest, prefix)
	case "dropbox":
		return NewDropboxStorage(ctx, m.storer, dest, prefix)
	case "s3":
		s3Cfg := cfg.S3Config
		if dest.S3Config != nil {
			s3Cfg = *dest.S3Config
		}
		return NewS3StorageWithStorer(ctx, s3Cfg, prefix, m.storer)
	case "azure":
		azCfg := cfg.AzureConfig
		if dest.AzureConfig != nil {
			azCfg = *dest.AzureConfig
		}
		return NewAzureStorageWithStorer(ctx, azCfg, prefix, m.storer)
	default:
		return nil, nil
	}
}

func (m *Manager) getCloudStorage() (Storage, error) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return nil, fmt.Errorf("failed to read config: %w", err)
	}
	if !cfg.HasEnabledCloudDestinations() {
		return nil, nil
	}
	if err := privacy.RequireEnabled(cfg, privacy.ServiceCloudBackups); err != nil {
		return nil, fmt.Errorf("cloud backups are disabled in privacy settings: %w", err)
	}
	if m.cloudStorageOverride != nil {
		return m.cloudStorageOverride, nil
	}
	for _, dest := range cfg.EnabledCloudDestinations() {
		return m.storageForDestination(dest)
	}
	return nil, nil
}

// TestDestinationConnection validates connectivity and credentials for a cloud destination.
func (m *Manager) TestDestinationConnection(dest store.CloudDestination) error {
	if !store.IsCloudProvider(dest.Provider) {
		return fmt.Errorf("unsupported cloud provider %q", dest.Provider)
	}
	storage, err := m.storageForDestination(dest)
	if err != nil {
		return err
	}
	if storage == nil {
		return fmt.Errorf("storage backend could not be initialized for %s", dest.Provider)
	}
	_, err = storage.List()
	return err
}

// getStorage initializes and returns the primary configured Storage backend.
func (m *Manager) getStorage() (Storage, error) {
	cloudStorage, err := m.getCloudStorage()
	if err != nil {
		return nil, err
	}
	if cloudStorage != nil {
		return cloudStorage, nil
	}
	return m.getLocalStorage()
}

// GetBackupPath returns the resolved local backup directory path when local-only storage is selected.
func (m *Manager) GetBackupPath() (string, error) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return "", fmt.Errorf("failed to read config: %w", err)
	}

	if cfg.HasEnabledCloudDestinations() {
		return "", fmt.Errorf("cloud providers do not have a local backup directory")
	}

	return m.GetLocalBackupPath()
}

// GetStorageLocation returns the location URI and type ("local" or "url") for the primary backend.
func (m *Manager) GetStorageLocation() (string, string, error) {
	storage, err := m.getStorage()
	if err != nil {
		return "", "", err
	}
	loc, typ := storage.GetStorageLocation()
	return loc, typ, nil
}

// GetDestinationStorageLocation returns the location URI and type ("local" or "url") for a specific destination ID ("local" or remote ID).
func (m *Manager) GetDestinationStorageLocation(destID string) (string, string, error) {
	if destID == "" {
		return m.GetStorageLocation()
	}
	if destID == "local" {
		ls, err := m.getLocalStorage()
		if err != nil {
			return "", "", err
		}
		loc, typ := ls.GetStorageLocation()
		return loc, typ, nil
	}
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return "", "", err
	}
	dest, _, ok := cfg.FindCloudDestination(destID)
	if !ok {
		return "", "", fmt.Errorf("destination %q not found", destID)
	}
	storage, err := m.storageForDestination(dest)
	if err != nil {
		return "", "", err
	}
	if storage == nil {
		return "", "", fmt.Errorf("destination %q storage unavailable", destID)
	}
	loc, typ := storage.GetStorageLocation()
	return loc, typ, nil
}

// getSavedVariablesPath resolves the SavedVariables path.
func (m *Manager) getSavedVariablesPath() (string, error) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return "", err
	}

	activeContext := m.storer.GetActiveContext()
	ctx, ok := cfg.Contexts[activeContext]
	if !ok {
		return "", fmt.Errorf("active context not found: %s", activeContext)
	}

	svPath := ctx.SavedVariablesPath
	if svPath == "" && ctx.AddonPath != "" {
		svPath = filepath.Join(filepath.Dir(ctx.AddonPath), "SavedVariables")
	}

	if svPath == "" {
		return "", fmt.Errorf("SavedVariables path is not configured")
	}

	return svPath, nil
}

func (m *Manager) getAddOnSettingsPath() string {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return ""
	}
	activeContext := m.storer.GetActiveContext()
	ctx, ok := cfg.Contexts[activeContext]
	if !ok || ctx.AddonPath == "" {
		return ""
	}
	return filepath.Join(filepath.Dir(ctx.AddonPath), "AddOnSettings.txt")
}

func writeZipJSONEntry(zipWriter *zip.Writer, entryName string, payload interface{}) error {
	data, err := json.MarshalIndent(payload, "", "  ")
	if err != nil {
		return err
	}
	return writeZipBytesEntry(zipWriter, entryName, data)
}

func writeZipBytesEntry(zipWriter *zip.Writer, entryName string, data []byte) error {
	header := &zip.FileHeader{
		Name:   entryName,
		Method: zip.Deflate,
	}
	header.SetModTime(time.Now())
	w, err := zipWriter.CreateHeader(header)
	if err != nil {
		return err
	}
	_, err = w.Write(data)
	return err
}

func (m *Manager) buildArchiveBytes(revision int64) ([]byte, []string, error) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return nil, nil, fmt.Errorf("failed to read config: %w", err)
	}

	var buf bytes.Buffer
	zipWriter := zip.NewWriter(&buf)
	var includedSections []string

	// 1. SavedVariables (*.lua)
	if cfg.ShouldBackupSavedVariables() {
		svPath, svErr := m.getSavedVariablesPath()
		if svErr != nil {
			// If SavedVariables is the only requested section and isn't configured, fail explicitly
			if !cfg.ShouldBackupAddonList() && !cfg.ShouldBackupProfiles() && !cfg.ShouldBackupPreferences() && !cfg.ShouldBackupSocialIdentity() {
				return nil, nil, svErr
			}
		} else if _, statErr := os.Stat(svPath); statErr == nil {
			includedSections = append(includedSections, "saved_variables")
			err = filepath.Walk(svPath, func(path string, info os.FileInfo, walkErr error) error {
				if walkErr != nil {
					return walkErr
				}
				relPath, relErr := filepath.Rel(svPath, path)
				if relErr != nil || relPath == "." {
					return relErr
				}

				header, hdrErr := zip.FileInfoHeader(info)
				if hdrErr != nil {
					return hdrErr
				}
				header.Name = filepath.ToSlash(relPath)
				if info.IsDir() {
					header.Name += "/"
				} else {
					header.Method = zip.Deflate
				}

				writer, crErr := zipWriter.CreateHeader(header)
				if crErr != nil {
					return crErr
				}
				if !info.IsDir() {
					file, openErr := os.Open(path)
					if openErr != nil {
						return openErr
					}
					defer file.Close()
					if _, copyErr := io.Copy(writer, file); copyErr != nil {
						return copyErr
					}
				}
				return nil
			})
			if err != nil {
				return nil, nil, fmt.Errorf("failed to zip SavedVariables: %w", err)
			}
		}
	}

	// 2. Installed Addons Manifest (.mundus_addons.json)
	if cfg.ShouldBackupAddonList() {
		installed, listErr := m.storer.ListInstalled()
		if listErr == nil {
			var entries []AddonManifestEntry
			for _, a := range installed {
				if a.Metadata.ID != "" {
					entries = append(entries, AddonManifestEntry{
						ID:           a.Metadata.ID,
						Name:         a.Metadata.Name,
						Author:       a.Metadata.Author,
						Version:      a.Metadata.Version,
						ProviderName: a.Metadata.ProviderName,
					})
				}
			}
			sort.Slice(entries, func(i, j int) bool {
				return entries[i].ID < entries[j].ID
			})
			if err := writeZipJSONEntry(zipWriter, addonsManifestArchiveEntry, entries); err == nil {
				includedSections = append(includedSections, "addon_list")
			}
		}
	}

	// 3. Loadout Profiles & Character Assignments
	if cfg.ShouldBackupProfiles() {
		profilesIncluded := false
		if profDir, pErr := m.getProfilesDir(); pErr == nil {
			if entries, rdErr := os.ReadDir(profDir); rdErr == nil {
				for _, entry := range entries {
					if entry.IsDir() {
						continue
					}
					if raw, rErr := os.ReadFile(filepath.Join(profDir, entry.Name())); rErr == nil {
						if err := writeZipBytesEntry(zipWriter, profilesArchivePrefix+entry.Name(), raw); err == nil {
							profilesIncluded = true
						}
					}
				}
			}
		}
		if settingsPath := m.getAddOnSettingsPath(); settingsPath != "" {
			if raw, rErr := os.ReadFile(settingsPath); rErr == nil {
				if err := writeZipBytesEntry(zipWriter, addonSettingsArchiveEntry, raw); err == nil {
					profilesIncluded = true
				}
			}
		}
		if len(cfg.ProfileLinks) > 0 {
			if err := writeZipJSONEntry(zipWriter, profileLinksArchiveEntry, cfg.ProfileLinks); err == nil {
				profilesIncluded = true
			}
		}
		if profilesIncluded {
			includedSections = append(includedSections, "profiles")
		}
	}

	// 4. App Preferences, Vendor Watchlist & Followed Authors
	if cfg.ShouldBackupPreferences() {
		prefs := PreferencesBackup{
			Theme:               cfg.Theme,
			Locale:              cfg.Locale,
			DefaultStartPage:    cfg.DefaultStartPage,
			VendorWatchlist:     cfg.VendorWatchlist,
			ManualOwnedItems:    cfg.ManualOwnedItems,
			FollowedAuthors:     cfg.FollowedAuthors,
			AuthorLinks:         cfg.AuthorLinks,
			CustomAccounts:      cfg.CustomAccounts,
			HiddenScopes:        cfg.HiddenScopes,
			CharacterTags:       cfg.CharacterTags,
			AddonTags:           cfg.AddonTags,
			CharacterAutoSwitch: cfg.CharacterAutoSwitch,
			WidgetLayouts:       cfg.WidgetLayouts,
		}
		if err := writeZipJSONEntry(zipWriter, preferencesArchiveEntry, prefs); err == nil {
			includedSections = append(includedSections, "preferences")
		}
	}

	// 5. Mundus Social Identity (strictly opt-in via BackupIncludeSocialIdentity)
	if cfg.ShouldBackupSocialIdentity() && cfg.SocialToken != "" && cfg.SocialHandle != "" {
		idBackup := SocialIdentityBackup{
			UserID:              cfg.SocialUserID,
			Handle:              cfg.SocialHandle,
			DisplayName:         cfg.SocialDisplayName,
			Email:               cfg.SocialEmail,
			PrivacyMode:         cfg.SocialPrivacyMode,
			DiscoverabilityMode: cfg.SocialDiscoverability,
			SharingMode:         cfg.SocialSharingPrivacy,
			Token:               cfg.SocialToken,
		}
		if err := writeZipJSONEntry(zipWriter, socialIdentityArchiveEntry, idBackup); err == nil {
			includedSections = append(includedSections, "social_identity")
		}
	}

	// Write archive metadata manifest
	meta := BackupArchiveMeta{
		Version:          2,
		CreatedAt:        time.Now().UTC(),
		Context:          m.storer.GetActiveContext(),
		DeviceName:       cfg.SyncDeviceName,
		Revision:         revision,
		IncludedSections: includedSections,
	}
	_ = writeZipJSONEntry(zipWriter, backupMetaArchiveEntry, meta)

	if err := zipWriter.Close(); err != nil {
		return nil, nil, fmt.Errorf("failed to finalize zip: %w", err)
	}

	archiveBytes := buf.Bytes()
	if cfg.BackupEncryptionEnabled {
		if cfg.BackupVaultKey == "" || cfg.BackupEnvelopeHeader == "" {
			return nil, nil, ErrVaultLocked
		}
		encryptedBytes, encErr := EncryptArchive(archiveBytes, cfg.BackupVaultKey, cfg.BackupEnvelopeHeader)
		if encErr != nil {
			return nil, nil, fmt.Errorf("failed to encrypt backup archive: %w", encErr)
		}
		archiveBytes = encryptedBytes
	}

	return archiveBytes, includedSections, nil
}

// CreateBackup creates a new checkpoint/backup archive containing all enabled sync/backup categories
// and persists it locally plus to all enabled cloud destinations.
func (m *Manager) CreateBackup(name string) error {
	res, err := m.CreateBackupToDestinations(name, nil)
	if err != nil {
		return err
	}
	for _, r := range res.Results {
		if !r.Success {
			return fmt.Errorf("%s (%s): %s", r.DestinationName, r.Provider, r.Error)
		}
	}
	return nil
}

// CreateBackupToDestinations creates a snapshot and writes it to the specified destination IDs
// ("local" and/or configured cloud destination IDs). When destinationIDs is empty, it writes
// to local storage and all enabled cloud destinations.
func (m *Manager) CreateBackupToDestinations(name string, destinationIDs []string) (*BackupOperationResult, error) {
	if name == "" {
		name = fmt.Sprintf("savedvars_%s.zip", time.Now().Format("20060102_150405"))
	}
	if !strings.HasSuffix(name, ".zip") {
		name += ".zip"
	}

	logger.Infof("Starting creation of backup: %s", name)

	archiveBytes, _, err := m.buildArchiveBytes(0)
	if err != nil {
		return nil, err
	}

	cfg, err := m.storer.GetConfig()
	if err != nil {
		return nil, fmt.Errorf("failed to read config: %w", err)
	}

	includeLocal, remoteTargets, unknownIDs := resolveTargetDestinations(cfg, destinationIDs)
	opRes := &BackupOperationResult{
		Filename: name,
		Size:     int64(len(archiveBytes)),
	}

	for _, unk := range unknownIDs {
		opRes.Results = append(opRes.Results, BackupDestinationResult{
			DestinationID:   unk,
			DestinationName: unk,
			Provider:        "unknown",
			Success:         false,
			Error:           fmt.Sprintf("destination %q not found", unk),
		})
	}

	if includeLocal {
		localStorage, lErr := m.getLocalStorage()
		if lErr != nil {
			opRes.Results = append(opRes.Results, BackupDestinationResult{
				DestinationID:   "local",
				DestinationName: "Local Storage",
				Provider:        "local",
				Success:         false,
				Error:           lErr.Error(),
			})
		} else if wErr := localStorage.Write(name, bytes.NewReader(archiveBytes)); wErr != nil {
			opRes.Results = append(opRes.Results, BackupDestinationResult{
				DestinationID:   "local",
				DestinationName: "Local Storage",
				Provider:        "local",
				Success:         false,
				Error:           wErr.Error(),
			})
		} else {
			opRes.Results = append(opRes.Results, BackupDestinationResult{
				DestinationID:   "local",
				DestinationName: "Local Storage",
				Provider:        "local",
				Success:         true,
			})
		}
	}

	for _, dest := range remoteTargets {
		res := BackupDestinationResult{
			DestinationID:   dest.ID,
			DestinationName: dest.Name,
			Provider:        dest.Provider,
		}
		cloudStorage, sErr := m.storageForDestination(dest)
		if sErr != nil {
			res.Error = sErr.Error()
		} else if cloudStorage == nil {
			res.Error = fmt.Sprintf("storage backend unavailable for %s", dest.Provider)
		} else if wErr := cloudStorage.Write(name, bytes.NewReader(archiveBytes)); wErr != nil {
			res.Error = wErr.Error()
		} else {
			res.Success = true
		}
		opRes.Results = append(opRes.Results, res)
	}

	if len(opRes.Results) == 0 {
		return nil, fmt.Errorf("no backup destinations selected")
	}
	anySuccess := false
	for _, r := range opRes.Results {
		if r.Success {
			anySuccess = true
			break
		}
	}
	if !anySuccess && len(destinationIDs) > 0 {
		return opRes, fmt.Errorf("backup failed for all selected destinations: %s", opRes.Results[0].Error)
	}
	return opRes, nil
}

// UploadBackupToDestinations pushes an existing backup snapshot to one or more destinations.
func (m *Manager) UploadBackupToDestinations(filename string, destinationIDs []string) (*BackupOperationResult, error) {
	if len(destinationIDs) == 0 {
		return nil, fmt.Errorf("at least one destination ID is required")
	}
	data, err := m.readArchiveBytes(filename)
	if err != nil {
		return nil, err
	}
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return nil, fmt.Errorf("failed to read config: %w", err)
	}

	includeLocal, remoteTargets, unknownIDs := resolveTargetDestinations(cfg, destinationIDs)
	opRes := &BackupOperationResult{
		Filename: filename,
		Size:     int64(len(data)),
	}
	for _, unk := range unknownIDs {
		opRes.Results = append(opRes.Results, BackupDestinationResult{
			DestinationID:   unk,
			DestinationName: unk,
			Provider:        "unknown",
			Success:         false,
			Error:           fmt.Sprintf("destination %q not found", unk),
		})
	}
	if includeLocal {
		localStorage, lErr := m.getLocalStorage()
		if lErr != nil {
			opRes.Results = append(opRes.Results, BackupDestinationResult{
				DestinationID:   "local",
				DestinationName: "Local Storage",
				Provider:        "local",
				Success:         false,
				Error:           lErr.Error(),
			})
		} else if wErr := localStorage.Write(filename, bytes.NewReader(data)); wErr != nil {
			opRes.Results = append(opRes.Results, BackupDestinationResult{
				DestinationID:   "local",
				DestinationName: "Local Storage",
				Provider:        "local",
				Success:         false,
				Error:           wErr.Error(),
			})
		} else {
			opRes.Results = append(opRes.Results, BackupDestinationResult{
				DestinationID:   "local",
				DestinationName: "Local Storage",
				Provider:        "local",
				Success:         true,
			})
		}
	}
	for _, dest := range remoteTargets {
		res := BackupDestinationResult{
			DestinationID:   dest.ID,
			DestinationName: dest.Name,
			Provider:        dest.Provider,
		}
		cloudStorage, sErr := m.storageForDestination(dest)
		if sErr != nil {
			res.Error = sErr.Error()
		} else if cloudStorage == nil {
			res.Error = fmt.Sprintf("storage backend unavailable for %s", dest.Provider)
		} else if wErr := cloudStorage.Write(filename, bytes.NewReader(data)); wErr != nil {
			res.Error = wErr.Error()
		} else {
			res.Success = true
		}
		opRes.Results = append(opRes.Results, res)
	}

	anySuccess := false
	for _, r := range opRes.Results {
		if r.Success {
			anySuccess = true
			break
		}
	}
	if !anySuccess && len(opRes.Results) > 0 {
		return opRes, fmt.Errorf("upload failed: %s", opRes.Results[0].Error)
	}
	return opRes, nil
}

func resolveTargetDestinations(cfg store.Config, destinationIDs []string) (includeLocal bool, remotes []store.CloudDestination, unknownIDs []string) {
	if len(destinationIDs) == 0 {
		return true, cfg.EnabledCloudDestinations(), nil
	}
	seen := make(map[string]bool)
	for _, rawID := range destinationIDs {
		id := strings.TrimSpace(rawID)
		if id == "" || seen[id] {
			continue
		}
		seen[id] = true
		if id == "local" {
			includeLocal = true
			continue
		}
		if dest, _, ok := cfg.FindCloudDestination(id); ok {
			remotes = append(remotes, dest)
		} else {
			unknownIDs = append(unknownIDs, id)
		}
	}
	return includeLocal, remotes, unknownIDs
}

func (m *Manager) createBackupWithRevision(name string, revision int64) error {
	if name == "" {
		name = fmt.Sprintf("savedvars_%s.zip", time.Now().Format("20060102_150405"))
	}
	if !strings.HasSuffix(name, ".zip") {
		name += ".zip"
	}

	logger.Infof("Starting creation of backup: %s", name)

	archiveBytes, _, err := m.buildArchiveBytes(revision)
	if err != nil {
		return err
	}

	localStorage, err := m.getLocalStorage()
	if err != nil {
		return err
	}
	if err := localStorage.Write(name, bytes.NewReader(archiveBytes)); err != nil {
		return err
	}

	cloudStorage, err := m.getCloudStorage()
	if err != nil {
		return err
	}
	if cloudStorage != nil {
		if err := cloudStorage.Write(name, bytes.NewReader(archiveBytes)); err != nil {
			return err
		}
	}

	return nil
}

// ListBackups returns all available snapshots across local cache and all enabled cloud destinations, sorted newest first.
func (m *Manager) ListBackups() ([]BackupMeta, error) {
	byFilename := make(map[string]*BackupMeta)
	destSets := make(map[string]map[string]bool)
	providerSets := make(map[string]map[string]bool)

	addPresence := func(filename, destID, provider string) {
		if destSets[filename] == nil {
			destSets[filename] = make(map[string]bool)
		}
		if providerSets[filename] == nil {
			providerSets[filename] = make(map[string]bool)
		}
		destSets[filename][destID] = true
		providerSets[filename][provider] = true
	}

	localStorage, err := m.getLocalStorage()
	if err == nil && localStorage != nil {
		localList, lErr := localStorage.List()
		if lErr == nil {
			for _, item := range localList {
				if item.Filename == syncManifestFilename || !strings.HasSuffix(item.Filename, ".zip") {
					continue
				}
				item.Location = "local"
				m.enrichLocalMeta(&item, localStorage.GetPath(item.Filename))
				copyItem := item
				byFilename[item.Filename] = &copyItem
				addPresence(item.Filename, "local", "local")
			}
		}
	}

	cfg, cfgErr := m.storer.GetConfig()
	if cfgErr == nil && cfg.HasEnabledCloudDestinations() && privacy.IsEnabled(cfg, privacy.ServiceCloudBackups) {
		enabledDests := cfg.EnabledCloudDestinations()
		var lastRemoteErr error
		successCount := 0
		for _, dest := range enabledDests {
			cloudStorage, cErr := m.storageForDestination(dest)
			if cErr != nil {
				if !errors.Is(cErr, privacy.ErrServiceOptedOut) {
					lastRemoteErr = cErr
					logger.Warnf("Failed to initialize cloud destination %s (%s) while listing backups: %v", dest.Name, dest.Provider, cErr)
				}
				continue
			}
			if cloudStorage == nil {
				continue
			}
			cloudList, listErr := cloudStorage.List()
			if listErr != nil {
				lastRemoteErr = listErr
				logger.Warnf("Failed to list backups from %s (%s): %v", dest.Name, dest.Provider, listErr)
				continue
			}
			successCount++
			for _, item := range cloudList {
				if item.Filename == syncManifestFilename || !strings.HasSuffix(item.Filename, ".zip") {
					continue
				}
				if existing, exists := byFilename[item.Filename]; exists {
					if destSets[item.Filename]["local"] {
						existing.Location = "synced"
					}
					if item.Size > 0 && existing.Size == 0 {
						existing.Size = item.Size
					}
				} else {
					item.Location = "cloud"
					copyItem := item
					byFilename[item.Filename] = &copyItem
				}
				addPresence(item.Filename, dest.ID, dest.Provider)
			}
		}
		// Preserve single-remote error surfacing if all remotes failed and nothing was listed
		if successCount == 0 && lastRemoteErr != nil && len(byFilename) == 0 && len(enabledDests) == 1 {
			return nil, lastRemoteErr
		}
	}

	backups := make([]BackupMeta, 0, len(byFilename))
	for fname, meta := range byFilename {
		for destID := range destSets[fname] {
			meta.Destinations = append(meta.Destinations, destID)
		}
		sort.Strings(meta.Destinations)
		for prov := range providerSets[fname] {
			meta.Providers = append(meta.Providers, prov)
		}
		sort.Strings(meta.Providers)
		backups = append(backups, *meta)
	}

	sort.Slice(backups, func(i, j int) bool {
		return backups[i].CreatedAt.After(backups[j].CreatedAt)
	})

	return backups, nil
}

func (m *Manager) enrichLocalMeta(meta *BackupMeta, localPath string) {
	if localPath == "" {
		return
	}
	f, err := os.Open(localPath)
	if err != nil {
		return
	}
	defer f.Close()

	var headerBuf [16]byte
	n, _ := f.Read(headerBuf[:])
	if bytes.HasPrefix(headerBuf[:n], []byte(encryptedArchiveMagic)) {
		meta.Encrypted = true
		return
	}

	zr, err := zip.OpenReader(localPath)
	if err != nil {
		return
	}
	defer zr.Close()

	for _, zf := range zr.File {
		if zf.Name == backupMetaArchiveEntry {
			if rc, err := zf.Open(); err == nil {
				var archiveMeta BackupArchiveMeta
				if json.NewDecoder(rc).Decode(&archiveMeta) == nil {
					meta.IncludedSections = archiveMeta.IncludedSections
					meta.DeviceName = archiveMeta.DeviceName
					meta.Revision = archiveMeta.Revision
				}
				_ = rc.Close()
			}
			return
		}
	}
}

func (m *Manager) readArchiveBytesFromStorage(filename string, preferredStorage Storage) ([]byte, error) {
	if preferredStorage != nil {
		rc, err := preferredStorage.Read(filename)
		if err == nil {
			defer rc.Close()
			data, rErr := io.ReadAll(rc)
			if rErr == nil && len(data) > 0 {
				if localStorage, lErr := m.getLocalStorage(); lErr == nil && localStorage != nil {
					_ = localStorage.Write(filename, bytes.NewReader(data))
				}
				return data, nil
			}
		}
	}
	return m.readArchiveBytes(filename)
}

func (m *Manager) readArchiveBytes(filename string) ([]byte, error) {
	localStorage, localErr := m.getLocalStorage()
	if localErr == nil && localStorage != nil {
		if rc, err := localStorage.Read(filename); err == nil {
			defer rc.Close()
			return io.ReadAll(rc)
		}
	}

	cfg, cfgErr := m.storer.GetConfig()
	if cfgErr != nil {
		return nil, cfgErr
	}
	if !cfg.HasEnabledCloudDestinations() {
		return nil, fmt.Errorf("backup not found: %s", filename)
	}
	if err := privacy.RequireEnabled(cfg, privacy.ServiceCloudBackups); err != nil {
		return nil, fmt.Errorf("cloud backups are disabled in privacy settings: %w", err)
	}

	var lastErr error
	for _, dest := range cfg.EnabledCloudDestinations() {
		cloudStorage, sErr := m.storageForDestination(dest)
		if sErr != nil {
			lastErr = sErr
			continue
		}
		if cloudStorage == nil {
			continue
		}
		rc, err := cloudStorage.Read(filename)
		if err != nil {
			lastErr = err
			continue
		}
		data, rErr := io.ReadAll(rc)
		_ = rc.Close()
		if rErr != nil {
			lastErr = rErr
			continue
		}
		// Cache downloaded cloud archive locally
		if localErr == nil && localStorage != nil && len(data) > 0 {
			_ = localStorage.Write(filename, bytes.NewReader(data))
		}
		return data, nil
	}

	if lastErr != nil {
		return nil, lastErr
	}
	return nil, fmt.Errorf("backup not found: %s", filename)
}

// RestoreBackup restores a backup archive, overwriting enabled sections.
func (m *Manager) RestoreBackup(filename string) error {
	_, err := m.RestoreBackupWithResult(filename)
	return err
}

// RestoreBackupWithResult validates decryption and ZIP integrity before modifying local state,
// applies all enabled categories present in the archive, and returns missing addon IDs to install.
func (m *Manager) RestoreBackupWithResult(filename string) (*RestoreResult, error) {
	logger.Infof("Starting restore of backup: %s", filename)

	cfg, err := m.storer.GetConfig()
	if err != nil {
		return nil, err
	}

	rawBytes, err := m.readArchiveBytes(filename)
	if err != nil {
		return nil, err
	}

	// Decrypt BEFORE validating ZIP or touching local state
	plainZipBytes := rawBytes
	if hdr, rawHdr, isEnc := IsEncryptedArchive(rawBytes); isEnc {
		if rawHdr != "" && cfg.BackupEnvelopeHeader == "" {
			cfg.BackupEnvelopeHeader = rawHdr
			_ = m.storer.SaveConfig(cfg)
		}
		if cfg.BackupVaultKey == "" {
			return nil, ErrVaultLocked
		}
		decrypted, decErr := DecryptArchive(rawBytes, cfg.BackupVaultKey)
		if decErr != nil {
			return nil, decErr
		}
		_ = hdr
		plainZipBytes = decrypted
	}

	// Validate ZIP structure completely in memory before modifying disk
	zr, err := zip.NewReader(bytes.NewReader(plainZipBytes), int64(len(plainZipBytes)))
	if err != nil {
		return nil, fmt.Errorf("failed to open zip reader: %w", err)
	}

	hasSavedVarsEntries := false
	var archiveMeta *BackupArchiveMeta
	for _, f := range zr.File {
		switch {
		case f.Name == backupMetaArchiveEntry:
			if rc, openErr := f.Open(); openErr == nil {
				var parsed BackupArchiveMeta
				if json.NewDecoder(rc).Decode(&parsed) == nil {
					archiveMeta = &parsed
				}
				_ = rc.Close()
			}
		case f.Name == socialIdentityArchiveEntry || f.Name == addonsManifestArchiveEntry ||
			f.Name == preferencesArchiveEntry || f.Name == addonSettingsArchiveEntry ||
			f.Name == profileLinksArchiveEntry || strings.HasPrefix(f.Name, profilesArchivePrefix):
			// metadata/config entry
		default:
			hasSavedVarsEntries = true
		}
	}

	archiveIncludedSV := hasSavedVarsEntries
	if archiveMeta != nil {
		for _, sec := range archiveMeta.IncludedSections {
			if sec == "saved_variables" {
				archiveIncludedSV = true
				break
			}
		}
	}

	result := &RestoreResult{
		Filename: filename,
	}

	var svPath string
	if cfg.ShouldBackupSavedVariables() && archiveIncludedSV {
		svPath, err = m.getSavedVariablesPath()
		if err != nil {
			return nil, err
		}
		if entries, readErr := os.ReadDir(svPath); readErr == nil {
			for _, entry := range entries {
				os.RemoveAll(filepath.Join(svPath, entry.Name()))
			}
		}
		result.RestoredSections = append(result.RestoredSections, "saved_variables")
	}

	profilesRestored := false
	for _, file := range zr.File {
		switch {
		case file.Name == backupMetaArchiveEntry:
			continue

		case file.Name == socialIdentityArchiveEntry:
			if rc, openErr := file.Open(); openErr == nil {
				var idBackup SocialIdentityBackup
				if json.NewDecoder(rc).Decode(&idBackup) == nil && idBackup.Token != "" {
					latestCfg, cfgErr := m.storer.GetConfig()
					if cfgErr == nil && latestCfg.SocialToken == "" {
						latestCfg.SocialUserID = idBackup.UserID
						latestCfg.SocialHandle = idBackup.Handle
						latestCfg.SocialDisplayName = idBackup.DisplayName
						latestCfg.SocialEmail = idBackup.Email
						latestCfg.SocialPrivacyMode = idBackup.PrivacyMode
						latestCfg.SocialDiscoverability = idBackup.DiscoverabilityMode
						latestCfg.SocialSharingPrivacy = idBackup.SharingMode
						latestCfg.SocialToken = idBackup.Token
						latestCfg.SocialEnabled = true
						latestCfg.SocialProfileResetNotice = false
						if m.storer.SaveConfig(latestCfg) == nil {
							logger.Infof("Restored social identity for @%s from backup archive", idBackup.Handle)
							result.IdentityRestored = true
							result.RestoredSections = append(result.RestoredSections, "social_identity")
						}
					}
				}
				_ = rc.Close()
			}
			continue

		case file.Name == addonsManifestArchiveEntry:
			if cfg.ShouldBackupAddonList() {
				if rc, openErr := file.Open(); openErr == nil {
					var entries []AddonManifestEntry
					if json.NewDecoder(rc).Decode(&entries) == nil {
						installed, _ := m.storer.ListInstalled()
						installedSet := make(map[string]bool)
						for _, inst := range installed {
							if inst.Metadata.ID != "" {
								installedSet[inst.Metadata.ID] = true
							}
						}
						for _, entry := range entries {
							if entry.ID != "" && !installedSet[entry.ID] {
								result.MissingAddonIDs = append(result.MissingAddonIDs, entry.ID)
							}
						}
						result.RestoredSections = append(result.RestoredSections, "addon_list")
					}
					_ = rc.Close()
				}
			}
			continue

		case file.Name == preferencesArchiveEntry:
			if cfg.ShouldBackupPreferences() {
				if rc, openErr := file.Open(); openErr == nil {
					var prefs PreferencesBackup
					if json.NewDecoder(rc).Decode(&prefs) == nil {
						if latestCfg, cfgErr := m.storer.GetConfig(); cfgErr == nil {
							if prefs.Theme != "" {
								latestCfg.Theme = prefs.Theme
							}
							if prefs.Locale != "" {
								latestCfg.Locale = prefs.Locale
							}
							if prefs.DefaultStartPage != "" {
								latestCfg.DefaultStartPage = prefs.DefaultStartPage
							}
							latestCfg.VendorWatchlist = prefs.VendorWatchlist
							latestCfg.ManualOwnedItems = prefs.ManualOwnedItems
							latestCfg.FollowedAuthors = prefs.FollowedAuthors
							latestCfg.AuthorLinks = prefs.AuthorLinks
							latestCfg.CustomAccounts = prefs.CustomAccounts
							latestCfg.HiddenScopes = prefs.HiddenScopes
							if prefs.CharacterTags != nil {
								latestCfg.CharacterTags = prefs.CharacterTags
							}
							if prefs.AddonTags != nil {
								latestCfg.AddonTags = prefs.AddonTags
							}
							if prefs.CharacterAutoSwitch.Enabled || prefs.CharacterAutoSwitch.MigratedToProfileTags || prefs.CharacterAutoSwitch.Mappings != nil {
								latestCfg.CharacterAutoSwitch = prefs.CharacterAutoSwitch
							}
							if prefs.WidgetLayouts != nil {
								latestCfg.WidgetLayouts = prefs.WidgetLayouts
							}
							if m.storer.SaveConfig(latestCfg) == nil {
								result.RestoredSections = append(result.RestoredSections, "preferences")
							}
						}
					}
					_ = rc.Close()
				}
			}
			continue

		case file.Name == addonSettingsArchiveEntry:
			if cfg.ShouldBackupProfiles() {
				if settingsPath := m.getAddOnSettingsPath(); settingsPath != "" {
					if rc, openErr := file.Open(); openErr == nil {
						if data, rErr := io.ReadAll(rc); rErr == nil {
							_ = os.MkdirAll(filepath.Dir(settingsPath), 0755)
							if os.WriteFile(settingsPath, data, 0644) == nil {
								profilesRestored = true
							}
						}
						_ = rc.Close()
					}
				}
			}
			continue

		case file.Name == profileLinksArchiveEntry:
			if cfg.ShouldBackupProfiles() {
				if rc, openErr := file.Open(); openErr == nil {
					var links map[string]string
					if json.NewDecoder(rc).Decode(&links) == nil {
						if latestCfg, cfgErr := m.storer.GetConfig(); cfgErr == nil {
							latestCfg.ProfileLinks = links
							if m.storer.SaveConfig(latestCfg) == nil {
								profilesRestored = true
							}
						}
					}
					_ = rc.Close()
				}
			}
			continue

		case strings.HasPrefix(file.Name, profilesArchivePrefix):
			if cfg.ShouldBackupProfiles() {
				relName := strings.TrimPrefix(file.Name, profilesArchivePrefix)
				if relName != "" && !strings.Contains(relName, "..") && !strings.HasSuffix(relName, "/") {
					if profDir, pErr := m.getProfilesDir(); pErr == nil {
						target := filepath.Join(profDir, filepath.Base(relName))
						_ = os.MkdirAll(profDir, 0755)
						if rc, openErr := file.Open(); openErr == nil {
							if data, rErr := io.ReadAll(rc); rErr == nil {
								if os.WriteFile(target, data, 0644) == nil {
									profilesRestored = true
								}
							}
							_ = rc.Close()
						}
					}
				}
			}
			continue
		}

		if svPath == "" {
			continue
		}

		fpath := filepath.Join(svPath, file.Name)

		// ZipSlip protection
		relPath, err := filepath.Rel(svPath, fpath)
		if err != nil || strings.HasPrefix(relPath, "..") {
			continue
		}

		if file.FileInfo().IsDir() {
			os.MkdirAll(fpath, file.Mode())
			continue
		}

		if err := os.MkdirAll(filepath.Dir(fpath), 0755); err != nil {
			return nil, err
		}

		logger.Debugf("Restoring file: %s", file.Name)

		outFile, err := os.OpenFile(fpath, os.O_WRONLY|os.O_CREATE|os.O_TRUNC, file.Mode())
		if err != nil {
			return nil, err
		}

		rc, err := file.Open()
		if err != nil {
			outFile.Close()
			return nil, err
		}

		_, err = io.Copy(outFile, rc)
		outFile.Close()
		rc.Close()

		if err != nil {
			return nil, err
		}
	}

	if profilesRestored {
		result.RestoredSections = append(result.RestoredSections, "profiles")
	}

	logger.Infof("Successfully restored backup: %s", filename)
	return result, nil
}

// DeleteBackup removes a backup file from local storage and all enabled cloud destinations.
func (m *Manager) DeleteBackup(filename string) error {
	res, err := m.DeleteBackupFromDestinations(filename, nil)
	if err != nil {
		return err
	}
	for _, r := range res.Results {
		if !r.Success && r.DestinationID != "local" {
			return fmt.Errorf("%s (%s): %s", r.DestinationName, r.Provider, r.Error)
		}
	}
	for _, r := range res.Results {
		if !r.Success {
			return fmt.Errorf("%s: %s", r.DestinationName, r.Error)
		}
	}
	return nil
}

// DeleteBackupFromDestinations removes a backup file from the specified destinations
// ("local" and/or configured cloud destination IDs). Empty destinationIDs deletes from local + all enabled remotes.
func (m *Manager) DeleteBackupFromDestinations(filename string, destinationIDs []string) (*BackupOperationResult, error) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return nil, fmt.Errorf("failed to read config: %w", err)
	}

	includeLocal, remoteTargets, unknownIDs := resolveTargetDestinations(cfg, destinationIDs)
	opRes := &BackupOperationResult{
		Filename: filename,
	}
	for _, unk := range unknownIDs {
		opRes.Results = append(opRes.Results, BackupDestinationResult{
			DestinationID:   unk,
			DestinationName: unk,
			Provider:        "unknown",
			Success:         false,
			Error:           fmt.Sprintf("destination %q not found", unk),
		})
	}

	if includeLocal {
		res := BackupDestinationResult{
			DestinationID:   "local",
			DestinationName: "Local Storage",
			Provider:        "local",
			Success:         true,
		}
		if localStorage, lErr := m.getLocalStorage(); lErr == nil && localStorage != nil {
			if dErr := localStorage.Delete(filename); dErr != nil && !errors.Is(dErr, os.ErrNotExist) {
				res.Success = false
				res.Error = dErr.Error()
			}
		}
		opRes.Results = append(opRes.Results, res)
	}

	for _, dest := range remoteTargets {
		res := BackupDestinationResult{
			DestinationID:   dest.ID,
			DestinationName: dest.Name,
			Provider:        dest.Provider,
		}
		cloudStorage, sErr := m.storageForDestination(dest)
		if sErr != nil {
			res.Error = sErr.Error()
		} else if cloudStorage == nil {
			res.Success = true
		} else if dErr := cloudStorage.Delete(filename); dErr != nil {
			res.Error = dErr.Error()
		} else {
			res.Success = true
		}
		opRes.Results = append(opRes.Results, res)
	}

	return opRes, nil
}
