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

// Manager coordinates backup and multi-machine sync operations.
type Manager struct {
	storer               store.LocalStorer
	accountClient        *account.Client
	profilesDirOverride  string
	cloudStorageOverride Storage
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

func (m *Manager) getCloudStorage() (Storage, error) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return nil, fmt.Errorf("failed to read config: %w", err)
	}
	if cfg.CloudProvider == "" || cfg.CloudProvider == "local" {
		return nil, nil
	}
	if err := privacy.RequireEnabled(cfg, privacy.ServiceCloudBackups); err != nil {
		return nil, fmt.Errorf("cloud backups are disabled in privacy settings: %w", err)
	}
	if m.cloudStorageOverride != nil {
		return m.cloudStorageOverride, nil
	}

	activeContext := m.storer.GetActiveContext()
	if activeContext == "" {
		activeContext = "Default"
	}

	switch cfg.CloudProvider {
	case "gdrive":
		prefix := cfg.CloudBackupPrefix
		if prefix == "" {
			prefix = "MundusBackups"
		}
		prefix += "/" + activeContext
		return NewGDriveStorageWithAccount(context.Background(), m.storer, m.accountClient, prefix)
	case "s3":
		prefix := cfg.CloudBackupPrefix
		if prefix != "" {
			prefix += "/" + activeContext
		} else {
			prefix = activeContext
		}
		return NewS3StorageWithStorer(context.Background(), cfg.S3Config, prefix, m.storer)
	default:
		return nil, nil
	}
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

	if cfg.CloudProvider == "s3" || cfg.CloudProvider == "gdrive" {
		return "", fmt.Errorf("cloud providers do not have a local backup directory")
	}

	return m.GetLocalBackupPath()
}

// GetStorageLocation returns the location URI and type ("local" or "url") for the current backend.
func (m *Manager) GetStorageLocation() (string, string, error) {
	storage, err := m.getStorage()
	if err != nil {
		return "", "", err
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

// CreateBackup creates a new checkpoint/backup archive containing all enabled sync/backup categories.
func (m *Manager) CreateBackup(name string) error {
	return m.createBackupWithRevision(name, 0)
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

	// Always persist to local cache first
	localStorage, err := m.getLocalStorage()
	if err != nil {
		return err
	}
	if err := localStorage.Write(name, bytes.NewReader(archiveBytes)); err != nil {
		return err
	}

	// Also upload to cloud storage if configured and permitted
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

// ListBackups returns all available snapshots across local cache and cloud storage, sorted newest first.
func (m *Manager) ListBackups() ([]BackupMeta, error) {
	byFilename := make(map[string]BackupMeta)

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
				byFilename[item.Filename] = item
			}
		}
	}

	cfg, cfgErr := m.storer.GetConfig()
	if cfgErr == nil && cfg.CloudProvider != "" && cfg.CloudProvider != "local" {
		cloudStorage, cErr := m.getCloudStorage()
		if cErr != nil {
			// If cloud backups are disabled in privacy settings, still surface local backups gracefully
			if !errors.Is(cErr, privacy.ErrServiceOptedOut) {
				return nil, cErr
			}
		} else if cloudStorage != nil {
			cloudList, listErr := cloudStorage.List()
			if listErr != nil {
				return nil, listErr
			}
			for _, item := range cloudList {
				if item.Filename == syncManifestFilename || !strings.HasSuffix(item.Filename, ".zip") {
					continue
				}
				if existing, exists := byFilename[item.Filename]; exists {
					existing.Location = "synced"
					if item.Size > 0 && existing.Size == 0 {
						existing.Size = item.Size
					}
					byFilename[item.Filename] = existing
				} else {
					item.Location = "cloud"
					byFilename[item.Filename] = item
				}
			}
		}
	}

	backups := make([]BackupMeta, 0, len(byFilename))
	for _, meta := range byFilename {
		backups = append(backups, meta)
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

func (m *Manager) readArchiveBytes(filename string) ([]byte, error) {
	localStorage, localErr := m.getLocalStorage()
	if localErr == nil && localStorage != nil {
		if rc, err := localStorage.Read(filename); err == nil {
			defer rc.Close()
			return io.ReadAll(rc)
		}
	}

	cloudStorage, cloudErr := m.getCloudStorage()
	if cloudErr != nil {
		return nil, cloudErr
	}
	if cloudStorage == nil {
		return nil, fmt.Errorf("backup not found: %s", filename)
	}

	rc, err := cloudStorage.Read(filename)
	if err != nil {
		return nil, err
	}
	defer rc.Close()
	data, err := io.ReadAll(rc)
	if err != nil {
		return nil, err
	}

	// Cache downloaded cloud archive locally
	if localErr == nil && localStorage != nil && len(data) > 0 {
		_ = localStorage.Write(filename, bytes.NewReader(data))
	}

	return data, nil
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

// DeleteBackup removes a backup file from local storage and cloud storage if configured.
func (m *Manager) DeleteBackup(filename string) error {
	var localErr, cloudErr error

	if localStorage, err := m.getLocalStorage(); err == nil && localStorage != nil {
		localErr = localStorage.Delete(filename)
		if errors.Is(localErr, os.ErrNotExist) {
			localErr = nil
		}
	}

	if cloudStorage, err := m.getCloudStorage(); err != nil {
		cloudErr = err
	} else if cloudStorage != nil {
		cloudErr = cloudStorage.Delete(filename)
	}

	if cloudErr != nil {
		return cloudErr
	}
	return localErr
}
