package backup

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"

	"github.com/google/uuid"
	"gitlab.com/bherville/mundus/libs/core/logger"
	"gitlab.com/bherville/mundus/libs/core/privacy"
	"gitlab.com/bherville/mundus/libs/core/store"
)

const syncManifestFilename = "mundus_sync_manifest.json"

// ErrSyncConflict is returned when resolution=="auto" detects divergent local and cloud changes.
var ErrSyncConflict = errors.New("sync conflict detected between this machine and cloud storage")

// SyncManifest is stored as mundus_sync_manifest.json in cloud and local context folders.
type SyncManifest struct {
	Revision         int64             `json:"revision"`
	LatestFilename   string            `json:"latest_filename"`
	UpdatedAt        time.Time         `json:"updated_at"`
	DeviceID         string            `json:"device_id"`
	DeviceName       string            `json:"device_name"`
	Context          string            `json:"context"`
	Encrypted        bool              `json:"encrypted"`
	EnvelopeHeader   string            `json:"envelope_header,omitempty"`
	IncludedSections []string          `json:"included_sections"`
	SectionHashes    map[string]string `json:"section_hashes"`
	CompositeHash    string            `json:"composite_hash"`
}

// SyncStatus summarizes the synchronization state between this machine and cloud storage.
type SyncStatus struct {
	State            string   `json:"state"` // "synced", "ahead", "behind", "conflict", "local_only", "encrypted_locked"
	LocalRevision    int64    `json:"local_revision"`
	RemoteRevision   int64    `json:"remote_revision"`
	LastSyncedAt     string   `json:"last_synced_at,omitempty"`
	RemoteDeviceName string   `json:"remote_device_name,omitempty"`
	RemoteUpdatedAt  string   `json:"remote_updated_at,omitempty"`
	CloudProvider    string   `json:"cloud_provider"`
	Encrypted        bool     `json:"encrypted"`
	VaultUnlocked    bool     `json:"vault_unlocked"`
	IncludedSections []string `json:"included_sections"`
}

// SyncResult describes the outcome of a Sync operation.
type SyncResult struct {
	Action          string      `json:"action"` // "noop", "pushed", "pulled"
	Revision        int64       `json:"revision"`
	SnapshotName    string      `json:"snapshot_name,omitempty"`
	MissingAddonIDs []string    `json:"missing_addon_ids,omitempty"`
	Status          *SyncStatus `json:"status"`
}

func (m *Manager) activeContextKey() string {
	ctxName := m.storer.GetActiveContext()
	if ctxName == "" {
		return "Default"
	}
	return ctxName
}

func ensureDeviceMetadata(storer store.LocalStorer, cfg *store.Config) {
	changed := false
	if cfg.SyncDeviceID == "" {
		cfg.SyncDeviceID = uuid.NewString()
		changed = true
	}
	if cfg.SyncDeviceName == "" {
		if host, err := os.Hostname(); err == nil && host != "" {
			cfg.SyncDeviceName = host
		} else {
			cfg.SyncDeviceName = "Mundus Device"
		}
		changed = true
	}
	if changed {
		_ = storer.SaveConfig(*cfg)
	}
}

// ComputeLocalSyncHashes computes deterministic SHA-256 hashes per enabled section and an overall composite hash.
func (m *Manager) ComputeLocalSyncHashes() (map[string]string, string, []string, error) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return nil, "", nil, err
	}

	sectionHashes := make(map[string]string)
	var included []string

	// 1. SavedVariables
	if cfg.ShouldBackupSavedVariables() {
		included = append(included, "saved_variables")
		h := sha256.New()
		if svPath, svErr := m.getSavedVariablesPath(); svErr == nil {
			var relFiles []string
			_ = filepath.Walk(svPath, func(path string, info os.FileInfo, walkErr error) error {
				if walkErr != nil || info == nil || info.IsDir() {
					return nil
				}
				if rel, rErr := filepath.Rel(svPath, path); rErr == nil {
					relFiles = append(relFiles, filepath.ToSlash(rel))
				}
				return nil
			})
			sort.Strings(relFiles)
			for _, rel := range relFiles {
				h.Write([]byte(rel))
				h.Write([]byte{0})
				if raw, rErr := os.ReadFile(filepath.Join(svPath, filepath.FromSlash(rel))); rErr == nil {
					h.Write(raw)
				}
				h.Write([]byte{0})
			}
		}
		sectionHashes["saved_variables"] = hex.EncodeToString(h.Sum(nil))
	}

	// 2. Addon List
	if cfg.ShouldBackupAddonList() {
		included = append(included, "addon_list")
		installed, _ := m.storer.ListInstalled()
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
		sort.Slice(entries, func(i, j int) bool { return entries[i].ID < entries[j].ID })
		raw, _ := json.Marshal(entries)
		sum := sha256.Sum256(raw)
		sectionHashes["addon_list"] = hex.EncodeToString(sum[:])
	}

	// 3. Profiles
	if cfg.ShouldBackupProfiles() {
		included = append(included, "profiles")
		h := sha256.New()
		if profDir, pErr := m.getProfilesDir(); pErr == nil {
			if entries, rdErr := os.ReadDir(profDir); rdErr == nil {
				var names []string
				for _, e := range entries {
					if !e.IsDir() {
						names = append(names, e.Name())
					}
				}
				sort.Strings(names)
				for _, name := range names {
					h.Write([]byte(name))
					h.Write([]byte{0})
					if raw, rErr := os.ReadFile(filepath.Join(profDir, name)); rErr == nil {
						h.Write(raw)
					}
					h.Write([]byte{0})
				}
			}
		}
		if settingsPath := m.getAddOnSettingsPath(); settingsPath != "" {
			if raw, rErr := os.ReadFile(settingsPath); rErr == nil {
				h.Write([]byte("AddOnSettings.txt"))
				h.Write(raw)
			}
		}
		if len(cfg.ProfileLinks) > 0 {
			linksRaw, _ := json.Marshal(cfg.ProfileLinks)
			h.Write(linksRaw)
		}
		sectionHashes["profiles"] = hex.EncodeToString(h.Sum(nil))
	}

	// 4. Preferences
	if cfg.ShouldBackupPreferences() {
		included = append(included, "preferences")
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
		raw, _ := json.Marshal(prefs)
		sum := sha256.Sum256(raw)
		sectionHashes["preferences"] = hex.EncodeToString(sum[:])
	}

	// 5. Social Identity
	if cfg.ShouldBackupSocialIdentity() {
		included = append(included, "social_identity")
		idPayload := fmt.Sprintf("%s:%s:%s:%s", cfg.SocialUserID, cfg.SocialHandle, cfg.SocialDisplayName, cfg.SocialToken)
		sum := sha256.Sum256([]byte(idPayload))
		sectionHashes["social_identity"] = hex.EncodeToString(sum[:])
	}

	sort.Strings(included)
	compHasher := sha256.New()
	for _, sec := range included {
		compHasher.Write([]byte(sec))
		compHasher.Write([]byte("="))
		compHasher.Write([]byte(sectionHashes[sec]))
		compHasher.Write([]byte("\n"))
	}
	compositeHash := hex.EncodeToString(compHasher.Sum(nil))
	return sectionHashes, compositeHash, included, nil
}

func (m *Manager) readRemoteManifest(cloud Storage) (*SyncManifest, error) {
	rc, err := cloud.Read(syncManifestFilename)
	if err != nil {
		return nil, err
	}
	defer rc.Close()
	var manifest SyncManifest
	if err := json.NewDecoder(rc).Decode(&manifest); err != nil {
		return nil, err
	}
	return &manifest, nil
}

// CheckSyncStatus evaluates the synchronization state between the local machine and configured cloud storage.
func (m *Manager) CheckSyncStatus() (*SyncStatus, error) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return nil, err
	}
	ensureDeviceMetadata(m.storer, &cfg)

	_, localHash, included, err := m.ComputeLocalSyncHashes()
	if err != nil {
		return nil, err
	}

	ctxKey := m.activeContextKey()
	localRev := cfg.LastSyncedRevision[ctxKey]
	lastHash := cfg.LastSyncedHash[ctxKey]
	lastAt := cfg.LastSyncedAt[ctxKey]

	provider := cfg.CloudProvider
	if provider == "" {
		provider = "local"
	}

	status := &SyncStatus{
		LocalRevision:    localRev,
		LastSyncedAt:     lastAt,
		CloudProvider:    provider,
		Encrypted:        cfg.BackupEncryptionEnabled,
		VaultUnlocked:    cfg.BackupVaultKey != "",
		IncludedSections: included,
	}

	if provider == "local" || !cfg.IsServiceEnabled(privacy.ServiceCloudBackups) {
		status.State = "local_only"
		return status, nil
	}

	cloud, err := m.getCloudStorage()
	if err != nil {
		return nil, err
	}
	if cloud == nil {
		status.State = "local_only"
		return status, nil
	}

	remoteManifest, err := m.readRemoteManifest(cloud)
	if err != nil || remoteManifest == nil {
		// No remote manifest yet -> ready to push initial revision if any data exists
		status.State = "ahead"
		return status, nil
	}

	status.RemoteRevision = remoteManifest.Revision
	status.RemoteDeviceName = remoteManifest.DeviceName
	if !remoteManifest.UpdatedAt.IsZero() {
		status.RemoteUpdatedAt = remoteManifest.UpdatedAt.UTC().Format(time.RFC3339)
	}
	status.Encrypted = remoteManifest.Encrypted || cfg.BackupEncryptionEnabled

	if remoteManifest.Encrypted && cfg.BackupVaultKey == "" {
		if remoteManifest.EnvelopeHeader != "" && cfg.BackupEnvelopeHeader == "" {
			cfg.BackupEnvelopeHeader = remoteManifest.EnvelopeHeader
			_ = m.storer.SaveConfig(cfg)
		}
		status.State = "encrypted_locked"
		return status, nil
	}

	localModified := lastHash != "" && localHash != lastHash

	switch {
	case remoteManifest.Revision == localRev && !localModified:
		status.State = "synced"
	case remoteManifest.Revision == localRev && localModified:
		status.State = "ahead"
	case remoteManifest.Revision > localRev && (!localModified || localRev == 0):
		status.State = "behind"
	case remoteManifest.Revision > localRev && localModified:
		if localHash == remoteManifest.CompositeHash {
			status.State = "synced"
		} else {
			status.State = "conflict"
		}
	default:
		status.State = "ahead"
	}

	return status, nil
}

// Sync performs a multi-machine synchronization operation using resolution ("auto", "push", or "pull").
func (m *Manager) Sync(resolution string) (*SyncResult, error) {
	if resolution == "" {
		resolution = "auto"
	}

	cfg, err := m.storer.GetConfig()
	if err != nil {
		return nil, err
	}
	ensureDeviceMetadata(m.storer, &cfg)

	status, err := m.CheckSyncStatus()
	if err != nil {
		return nil, err
	}

	if status.State == "local_only" {
		return &SyncResult{
			Action:   "noop",
			Revision: status.LocalRevision,
			Status:   status,
		}, nil
	}

	if status.State == "encrypted_locked" && resolution != "push" {
		return nil, ErrVaultLocked
	}

	if status.State == "conflict" && resolution == "auto" {
		return &SyncResult{
			Action:   "noop",
			Revision: status.LocalRevision,
			Status:   status,
		}, ErrSyncConflict
	}

	action := ""
	switch resolution {
	case "push":
		action = "push"
	case "pull":
		action = "pull"
	default: // "auto"
		switch status.State {
		case "ahead":
			action = "push"
		case "behind":
			action = "pull"
		case "synced":
			return &SyncResult{
				Action:   "noop",
				Revision: status.LocalRevision,
				Status:   status,
			}, nil
		}
	}

	cloud, err := m.getCloudStorage()
	if err != nil {
		return nil, err
	}
	if cloud == nil {
		return &SyncResult{
			Action:   "noop",
			Revision: status.LocalRevision,
			Status:   status,
		}, nil
	}

	ctxKey := m.activeContextKey()
	if action == "push" {
		sectionHashes, compositeHash, included, err := m.ComputeLocalSyncHashes()
		if err != nil {
			return nil, err
		}
		nextRev := status.LocalRevision
		if status.RemoteRevision > nextRev {
			nextRev = status.RemoteRevision
		}
		nextRev++

		snapshotName := fmt.Sprintf("sync_rev%04d_%s.zip", nextRev, time.Now().UTC().Format("20060102_150405"))
		if err := m.createBackupWithRevision(snapshotName, nextRev); err != nil {
			return nil, err
		}

		now := time.Now().UTC()
		manifest := SyncManifest{
			Revision:         nextRev,
			LatestFilename:   snapshotName,
			UpdatedAt:        now,
			DeviceID:         cfg.SyncDeviceID,
			DeviceName:       cfg.SyncDeviceName,
			Context:          ctxKey,
			Encrypted:        cfg.BackupEncryptionEnabled,
			EnvelopeHeader:   cfg.BackupEnvelopeHeader,
			IncludedSections: included,
			SectionHashes:    sectionHashes,
			CompositeHash:    compositeHash,
		}
		manifestBytes, err := json.MarshalIndent(manifest, "", "  ")
		if err != nil {
			return nil, err
		}

		if localStorage, lErr := m.getLocalStorage(); lErr == nil && localStorage != nil {
			_ = localStorage.Write(syncManifestFilename, bytes.NewReader(manifestBytes))
		}
		if err := cloud.Write(syncManifestFilename, bytes.NewReader(manifestBytes)); err != nil {
			return nil, err
		}

		latestCfg, err := m.storer.GetConfig()
		if err != nil {
			return nil, err
		}
		if latestCfg.LastSyncedRevision == nil {
			latestCfg.LastSyncedRevision = make(map[string]int64)
		}
		if latestCfg.LastSyncedHash == nil {
			latestCfg.LastSyncedHash = make(map[string]string)
		}
		if latestCfg.LastSyncedAt == nil {
			latestCfg.LastSyncedAt = make(map[string]string)
		}
		latestCfg.LastSyncedRevision[ctxKey] = nextRev
		latestCfg.LastSyncedHash[ctxKey] = compositeHash
		latestCfg.LastSyncedAt[ctxKey] = now.Format(time.RFC3339)
		if err := m.storer.SaveConfig(latestCfg); err != nil {
			return nil, err
		}

		m.pruneSyncRetention(latestCfg.GetSyncRetentionCount(), cloud)

		updatedStatus, _ := m.CheckSyncStatus()
		return &SyncResult{
			Action:       "pushed",
			Revision:     nextRev,
			SnapshotName: snapshotName,
			Status:       updatedStatus,
		}, nil
	}

	// action == "pull"
	remoteManifest, err := m.readRemoteManifest(cloud)
	if err != nil {
		return nil, fmt.Errorf("failed to read remote sync manifest: %w", err)
	}
	if remoteManifest.LatestFilename == "" {
		return nil, errors.New("remote sync manifest has no snapshot filename")
	}

	// Create local safety checkpoint before pulling if local state was modified
	_, preHash, _, hashErr := m.ComputeLocalSyncHashes()
	if hashErr == nil && cfg.LastSyncedHash[ctxKey] != "" && preHash != cfg.LastSyncedHash[ctxKey] {
		safetyName := fmt.Sprintf("pre_sync_%s.zip", time.Now().UTC().Format("20060102_150405"))
		if archiveBytes, _, bErr := m.buildArchiveBytes(status.LocalRevision); bErr == nil {
			if localStorage, lErr := m.getLocalStorage(); lErr == nil && localStorage != nil {
				_ = localStorage.Write(safetyName, bytes.NewReader(archiveBytes))
			}
		}
	}

	restoreRes, err := m.RestoreBackupWithResult(remoteManifest.LatestFilename)
	if err != nil {
		return nil, err
	}

	_, newLocalHash, _, err := m.ComputeLocalSyncHashes()
	if err != nil {
		newLocalHash = remoteManifest.CompositeHash
	}

	latestCfg, err := m.storer.GetConfig()
	if err != nil {
		return nil, err
	}
	if latestCfg.LastSyncedRevision == nil {
		latestCfg.LastSyncedRevision = make(map[string]int64)
	}
	if latestCfg.LastSyncedHash == nil {
		latestCfg.LastSyncedHash = make(map[string]string)
	}
	if latestCfg.LastSyncedAt == nil {
		latestCfg.LastSyncedAt = make(map[string]string)
	}
	latestCfg.LastSyncedRevision[ctxKey] = remoteManifest.Revision
	latestCfg.LastSyncedHash[ctxKey] = newLocalHash
	latestCfg.LastSyncedAt[ctxKey] = time.Now().UTC().Format(time.RFC3339)
	if err := m.storer.SaveConfig(latestCfg); err != nil {
		return nil, err
	}

	updatedStatus, _ := m.CheckSyncStatus()
	return &SyncResult{
		Action:          "pulled",
		Revision:        remoteManifest.Revision,
		SnapshotName:    remoteManifest.LatestFilename,
		MissingAddonIDs: restoreRes.MissingAddonIDs,
		Status:          updatedStatus,
	}, nil
}

func (m *Manager) pruneSyncRetention(keepCount int, cloud Storage) {
	if keepCount <= 0 {
		keepCount = 15
	}
	snapshots, err := m.ListBackups()
	if err != nil {
		return
	}

	var syncRevs []BackupMeta
	for _, b := range snapshots {
		if strings.HasPrefix(b.Filename, "sync_rev") {
			syncRevs = append(syncRevs, b)
		}
	}

	if len(syncRevs) <= keepCount {
		return
	}

	for _, old := range syncRevs[keepCount:] {
		logger.Debugf("Pruning old sync revision beyond retention limit (%d): %s", keepCount, old.Filename)
		if localStorage, lErr := m.getLocalStorage(); lErr == nil && localStorage != nil {
			_ = localStorage.Delete(old.Filename)
		}
		if cloud != nil {
			_ = cloud.Delete(old.Filename)
		}
	}
}
