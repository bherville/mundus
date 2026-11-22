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

// DestinationSyncStatus summarizes synchronization state for a single remote destination.
type DestinationSyncStatus struct {
	DestinationID    string `json:"destination_id"`
	DestinationName  string `json:"destination_name"`
	Provider         string `json:"provider"`
	State            string `json:"state"` // "synced", "ahead", "behind", "conflict", "encrypted_locked", "error"
	LocalRevision    int64  `json:"local_revision"`
	RemoteRevision   int64  `json:"remote_revision"`
	LastSyncedAt     string `json:"last_synced_at,omitempty"`
	RemoteDeviceName string `json:"remote_device_name,omitempty"`
	RemoteUpdatedAt  string `json:"remote_updated_at,omitempty"`
	Error            string `json:"error,omitempty"`
}

// DestinationSyncResult summarizes a Sync push/pull/mirror outcome for a single destination.
type DestinationSyncResult struct {
	DestinationID   string `json:"destination_id"`
	DestinationName string `json:"destination_name"`
	Provider        string `json:"provider"`
	Action          string `json:"action"` // "pushed", "pulled", "mirrored", "noop", "error"
	Revision        int64  `json:"revision"`
	Error           string `json:"error,omitempty"`
}

// SyncStatus summarizes the synchronization state between this machine and cloud storage.
type SyncStatus struct {
	State            string                  `json:"state"` // "synced", "ahead", "behind", "conflict", "local_only", "encrypted_locked", "error"
	LocalRevision    int64                   `json:"local_revision"`
	RemoteRevision   int64                   `json:"remote_revision"`
	LastSyncedAt     string                  `json:"last_synced_at,omitempty"`
	RemoteDeviceName string                  `json:"remote_device_name,omitempty"`
	RemoteUpdatedAt  string                  `json:"remote_updated_at,omitempty"`
	CloudProvider    string                  `json:"cloud_provider"`
	Encrypted        bool                    `json:"encrypted"`
	VaultUnlocked    bool                    `json:"vault_unlocked"`
	IncludedSections []string                `json:"included_sections"`
	Destinations     []DestinationSyncStatus `json:"destinations,omitempty"`
}

// SyncResult describes the outcome of a Sync operation.
type SyncResult struct {
	Action             string                  `json:"action"` // "noop", "pushed", "pulled"
	Revision           int64                   `json:"revision"`
	SnapshotName       string                  `json:"snapshot_name,omitempty"`
	MissingAddonIDs    []string                `json:"missing_addon_ids,omitempty"`
	Status             *SyncStatus             `json:"status"`
	DestinationResults []DestinationSyncResult `json:"destination_results,omitempty"`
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

func syncStateKey(ctxKey, destID string) string {
	return ctxKey + "::" + destID
}

func getSyncStateForDest(cfg store.Config, ctxKey, destID string, allowLegacyFallback bool) (rev int64, hash string, at string) {
	k := syncStateKey(ctxKey, destID)
	if _, ok := cfg.LastSyncedHash[k]; ok || cfg.LastSyncedRevision[k] > 0 {
		return cfg.LastSyncedRevision[k], cfg.LastSyncedHash[k], cfg.LastSyncedAt[k]
	}
	if allowLegacyFallback || strings.HasPrefix(destID, "legacy-") {
		return cfg.LastSyncedRevision[ctxKey], cfg.LastSyncedHash[ctxKey], cfg.LastSyncedAt[ctxKey]
	}
	return 0, "", ""
}

func setSyncStateForDest(cfg *store.Config, ctxKey, destID string, rev int64, hash, at string, updateLegacyKey bool) {
	if cfg.LastSyncedRevision == nil {
		cfg.LastSyncedRevision = make(map[string]int64)
	}
	if cfg.LastSyncedHash == nil {
		cfg.LastSyncedHash = make(map[string]string)
	}
	if cfg.LastSyncedAt == nil {
		cfg.LastSyncedAt = make(map[string]string)
	}
	k := syncStateKey(ctxKey, destID)
	cfg.LastSyncedRevision[k] = rev
	cfg.LastSyncedHash[k] = hash
	cfg.LastSyncedAt[k] = at
	if updateLegacyKey || strings.HasPrefix(destID, "legacy-") {
		cfg.LastSyncedRevision[ctxKey] = rev
		cfg.LastSyncedHash[ctxKey] = hash
		cfg.LastSyncedAt[ctxKey] = at
	}
}

type evaluatedDestination struct {
	dest     store.CloudDestination
	storage  Storage
	manifest *SyncManifest
	status   DestinationSyncStatus
}

func (m *Manager) evaluateDestinationSync(cfg *store.Config, ctxKey, localHash string, dest store.CloudDestination, allowLegacyFallback bool) evaluatedDestination {
	localRev, lastHash, lastAt := getSyncStateForDest(*cfg, ctxKey, dest.ID, allowLegacyFallback)
	ds := DestinationSyncStatus{
		DestinationID:   dest.ID,
		DestinationName: dest.Name,
		Provider:        dest.Provider,
		LocalRevision:   localRev,
		LastSyncedAt:    lastAt,
	}

	cloud, err := m.storageForDestination(dest)
	if err != nil {
		ds.State = "error"
		ds.Error = err.Error()
		return evaluatedDestination{dest: dest, status: ds}
	}
	if cloud == nil {
		ds.State = "error"
		ds.Error = fmt.Sprintf("storage backend unavailable for %s", dest.Provider)
		return evaluatedDestination{dest: dest, status: ds}
	}

	remoteManifest, err := m.readRemoteManifest(cloud)
	if err != nil || remoteManifest == nil {
		ds.State = "ahead"
		return evaluatedDestination{dest: dest, storage: cloud, status: ds}
	}

	ds.RemoteRevision = remoteManifest.Revision
	ds.RemoteDeviceName = remoteManifest.DeviceName
	if !remoteManifest.UpdatedAt.IsZero() {
		ds.RemoteUpdatedAt = remoteManifest.UpdatedAt.UTC().Format(time.RFC3339)
	}

	if remoteManifest.Encrypted && cfg.BackupVaultKey == "" {
		if remoteManifest.EnvelopeHeader != "" && cfg.BackupEnvelopeHeader == "" {
			cfg.BackupEnvelopeHeader = remoteManifest.EnvelopeHeader
			_ = m.storer.SaveConfig(*cfg)
		}
		ds.State = "encrypted_locked"
		return evaluatedDestination{dest: dest, storage: cloud, manifest: remoteManifest, status: ds}
	}

	localModified := lastHash != "" && localHash != lastHash
	switch {
	case remoteManifest.Revision == localRev && !localModified:
		ds.State = "synced"
	case remoteManifest.Revision == localRev && localModified:
		ds.State = "ahead"
	case remoteManifest.Revision > localRev && (!localModified || localRev == 0):
		ds.State = "behind"
	case remoteManifest.Revision > localRev && localModified:
		if localHash == remoteManifest.CompositeHash {
			ds.State = "synced"
		} else {
			ds.State = "conflict"
		}
	default:
		ds.State = "ahead"
	}

	return evaluatedDestination{dest: dest, storage: cloud, manifest: remoteManifest, status: ds}
}

func (m *Manager) checkSyncStatusForDestinations(targetDestID string) (*SyncStatus, []evaluatedDestination, error) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return nil, nil, err
	}
	ensureDeviceMetadata(m.storer, &cfg)

	_, localHash, included, err := m.ComputeLocalSyncHashes()
	if err != nil {
		return nil, nil, err
	}

	ctxKey := m.activeContextKey()
	localRev := cfg.LastSyncedRevision[ctxKey]
	lastAt := cfg.LastSyncedAt[ctxKey]

	syncDests := cfg.SyncEnabledDestinations()
	if targetDestID != "" {
		if d, _, ok := cfg.FindCloudDestination(targetDestID); ok {
			syncDests = []store.CloudDestination{d}
		} else {
			return nil, nil, fmt.Errorf("destination %q not found", targetDestID)
		}
	}

	providerLabel := "local"
	if len(syncDests) == 1 {
		providerLabel = syncDests[0].Provider
	} else if len(syncDests) > 1 {
		providerLabel = "multi"
	}

	status := &SyncStatus{
		LocalRevision:    localRev,
		LastSyncedAt:     lastAt,
		CloudProvider:    providerLabel,
		Encrypted:        cfg.BackupEncryptionEnabled,
		VaultUnlocked:    cfg.BackupVaultKey != "",
		IncludedSections: included,
	}

	if len(syncDests) == 0 || !cfg.IsServiceEnabled(privacy.ServiceCloudBackups) {
		status.State = "local_only"
		return status, nil, nil
	}

	evals := make([]evaluatedDestination, 0, len(syncDests))
	allowLegacyFallback := len(syncDests) == 1
	hasConflict, hasBehind, hasAhead, hasLocked, hasSynced := false, false, false, false, false
	var highestRemoteRev int64
	var latestRemoteDevice, latestRemoteAt, bestLastSyncedAt string
	var maxLocalRev int64 = localRev
	var firstErr string

	for _, dest := range syncDests {
		ev := m.evaluateDestinationSync(&cfg, ctxKey, localHash, dest, allowLegacyFallback)
		evals = append(evals, ev)
		status.Destinations = append(status.Destinations, ev.status)

		if ev.status.LocalRevision > maxLocalRev {
			maxLocalRev = ev.status.LocalRevision
		}
		if ev.status.LastSyncedAt > bestLastSyncedAt {
			bestLastSyncedAt = ev.status.LastSyncedAt
		}
		if ev.manifest != nil && ev.manifest.Encrypted {
			status.Encrypted = true
		}
		if ev.status.RemoteRevision >= highestRemoteRev && ev.status.RemoteRevision > 0 {
			highestRemoteRev = ev.status.RemoteRevision
			latestRemoteDevice = ev.status.RemoteDeviceName
			latestRemoteAt = ev.status.RemoteUpdatedAt
		}

		switch ev.status.State {
		case "encrypted_locked":
			hasLocked = true
		case "conflict":
			hasConflict = true
		case "behind":
			hasBehind = true
		case "ahead":
			hasAhead = true
		case "synced":
			hasSynced = true
		case "error":
			if firstErr == "" {
				firstErr = ev.status.Error
			}
		}
	}

	status.LocalRevision = maxLocalRev
	status.RemoteRevision = highestRemoteRev
	status.RemoteDeviceName = latestRemoteDevice
	status.RemoteUpdatedAt = latestRemoteAt
	if bestLastSyncedAt != "" {
		status.LastSyncedAt = bestLastSyncedAt
	}

	switch {
	case hasLocked:
		status.State = "encrypted_locked"
	case hasConflict:
		status.State = "conflict"
	case hasBehind:
		status.State = "behind"
	case hasAhead:
		status.State = "ahead"
	case hasSynced:
		status.State = "synced"
	default:
		if len(evals) == 1 && firstErr != "" {
			return nil, evals, errors.New(firstErr)
		}
		status.State = "error"
	}

	return status, evals, nil
}

// CheckSyncStatus evaluates the synchronization state between the local machine and configured cloud storage.
func (m *Manager) CheckSyncStatus() (*SyncStatus, error) {
	status, _, err := m.checkSyncStatusForDestinations("")
	return status, err
}

// Sync performs a multi-machine synchronization operation across all sync-enabled cloud destinations.
func (m *Manager) Sync(resolution string) (*SyncResult, error) {
	return m.SyncDestination("", resolution)
}

// SyncDestination performs synchronization for a specific destination ID, or all sync-enabled destinations if destID is empty.
func (m *Manager) SyncDestination(destID, resolution string) (*SyncResult, error) {
	if resolution == "" {
		resolution = "auto"
	}

	cfg, err := m.storer.GetConfig()
	if err != nil {
		return nil, err
	}
	ensureDeviceMetadata(m.storer, &cfg)

	status, evals, err := m.checkSyncStatusForDestinations(destID)
	if err != nil {
		return nil, err
	}

	if status.State == "local_only" || len(evals) == 0 {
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
		case "error":
			return nil, fmt.Errorf("cloud sync failed: %s", evals[0].status.Error)
		}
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
		archiveBytes, _, err := m.buildArchiveBytes(nextRev)
		if err != nil {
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
			if wErr := localStorage.Write(snapshotName, bytes.NewReader(archiveBytes)); wErr != nil {
				return nil, wErr
			}
			_ = localStorage.Write(syncManifestFilename, bytes.NewReader(manifestBytes))
		}

		latestCfg, err := m.storer.GetConfig()
		if err != nil {
			return nil, err
		}

		var destResults []DestinationSyncResult
		var succeededStorages []Storage
		successCount := 0
		var firstErr string

		for idx, ev := range evals {
			resItem := DestinationSyncResult{
				DestinationID:   ev.dest.ID,
				DestinationName: ev.dest.Name,
				Provider:        ev.dest.Provider,
				Revision:        nextRev,
			}
			if ev.storage == nil {
				resItem.Action = "error"
				resItem.Error = ev.status.Error
				if firstErr == "" {
					firstErr = resItem.Error
				}
				destResults = append(destResults, resItem)
				continue
			}
			if wErr := ev.storage.Write(snapshotName, bytes.NewReader(archiveBytes)); wErr != nil {
				resItem.Action = "error"
				resItem.Error = wErr.Error()
				if firstErr == "" {
					firstErr = resItem.Error
				}
				destResults = append(destResults, resItem)
				continue
			}
			if wErr := ev.storage.Write(syncManifestFilename, bytes.NewReader(manifestBytes)); wErr != nil {
				resItem.Action = "error"
				resItem.Error = wErr.Error()
				if firstErr == "" {
					firstErr = resItem.Error
				}
				destResults = append(destResults, resItem)
				continue
			}

			resItem.Action = "pushed"
			successCount++
			succeededStorages = append(succeededStorages, ev.storage)
			setSyncStateForDest(&latestCfg, ctxKey, ev.dest.ID, nextRev, compositeHash, now.Format(time.RFC3339), idx == 0)
			destResults = append(destResults, resItem)
		}

		if successCount == 0 {
			return nil, fmt.Errorf("cloud sync push failed: %s", firstErr)
		}

		if err := m.storer.SaveConfig(latestCfg); err != nil {
			return nil, err
		}

		m.pruneSyncRetentionMultiple(latestCfg.GetSyncRetentionCount(), succeededStorages)

		updatedStatus, _, _ := m.checkSyncStatusForDestinations(destID)
		return &SyncResult{
			Action:             "pushed",
			Revision:           nextRev,
			SnapshotName:       snapshotName,
			Status:             updatedStatus,
			DestinationResults: destResults,
		}, nil
	}

	// action == "pull": pick the evaluated destination with the highest valid RemoteRevision
	var sourceEval *evaluatedDestination
	for i := range evals {
		ev := &evals[i]
		if ev.storage == nil || ev.manifest == nil || ev.manifest.LatestFilename == "" {
			continue
		}
		if sourceEval == nil || ev.manifest.Revision > sourceEval.manifest.Revision {
			sourceEval = ev
		}
	}
	if sourceEval == nil {
		return nil, fmt.Errorf("failed to read remote sync manifest from any destination")
	}

	remoteManifest := sourceEval.manifest

	// Create local safety checkpoint before pulling if local state was modified
	_, preHash, _, hashErr := m.ComputeLocalSyncHashes()
	_, lastHash, _ := getSyncStateForDest(cfg, ctxKey, sourceEval.dest.ID, len(evals) == 1)
	if hashErr == nil && lastHash != "" && preHash != lastHash {
		safetyName := fmt.Sprintf("pre_sync_%s.zip", time.Now().UTC().Format("20060102_150405"))
		if archiveBytes, _, bErr := m.buildArchiveBytes(status.LocalRevision); bErr == nil {
			if localStorage, lErr := m.getLocalStorage(); lErr == nil && localStorage != nil {
				_ = localStorage.Write(safetyName, bytes.NewReader(archiveBytes))
			}
		}
	}

	// Ensure the exact snapshot from sourceEval is cached locally before restoring
	pulledBytes, err := m.readArchiveBytesFromStorage(remoteManifest.LatestFilename, sourceEval.storage)
	if err != nil {
		return nil, err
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

	nowStr := time.Now().UTC().Format(time.RFC3339)
	var destResults []DestinationSyncResult
	setSyncStateForDest(&latestCfg, ctxKey, sourceEval.dest.ID, remoteManifest.Revision, newLocalHash, nowStr, true)
	destResults = append(destResults, DestinationSyncResult{
		DestinationID:   sourceEval.dest.ID,
		DestinationName: sourceEval.dest.Name,
		Provider:        sourceEval.dest.Provider,
		Action:          "pulled",
		Revision:        remoteManifest.Revision,
	})

	// Mirror pulled snapshot to any lagging sync-enabled destinations
	if destID == "" && len(evals) > 1 && len(pulledBytes) > 0 {
		if manifestBytes, mErr := json.MarshalIndent(remoteManifest, "", "  "); mErr == nil {
			for _, ev := range evals {
				if ev.dest.ID == sourceEval.dest.ID {
					continue
				}
				if ev.storage == nil {
					destResults = append(destResults, DestinationSyncResult{
						DestinationID:   ev.dest.ID,
						DestinationName: ev.dest.Name,
						Provider:        ev.dest.Provider,
						Action:          "error",
						Error:           ev.status.Error,
					})
					continue
				}
				if ev.status.RemoteRevision >= remoteManifest.Revision {
					setSyncStateForDest(&latestCfg, ctxKey, ev.dest.ID, ev.status.RemoteRevision, newLocalHash, nowStr, false)
					destResults = append(destResults, DestinationSyncResult{
						DestinationID:   ev.dest.ID,
						DestinationName: ev.dest.Name,
						Provider:        ev.dest.Provider,
						Action:          "noop",
						Revision:        ev.status.RemoteRevision,
					})
					continue
				}
				if wErr := ev.storage.Write(remoteManifest.LatestFilename, bytes.NewReader(pulledBytes)); wErr != nil {
					destResults = append(destResults, DestinationSyncResult{
						DestinationID:   ev.dest.ID,
						DestinationName: ev.dest.Name,
						Provider:        ev.dest.Provider,
						Action:          "error",
						Error:           wErr.Error(),
					})
					continue
				}
				if wErr := ev.storage.Write(syncManifestFilename, bytes.NewReader(manifestBytes)); wErr != nil {
					destResults = append(destResults, DestinationSyncResult{
						DestinationID:   ev.dest.ID,
						DestinationName: ev.dest.Name,
						Provider:        ev.dest.Provider,
						Action:          "error",
						Error:           wErr.Error(),
					})
					continue
				}
				setSyncStateForDest(&latestCfg, ctxKey, ev.dest.ID, remoteManifest.Revision, newLocalHash, nowStr, false)
				destResults = append(destResults, DestinationSyncResult{
					DestinationID:   ev.dest.ID,
					DestinationName: ev.dest.Name,
					Provider:        ev.dest.Provider,
					Action:          "mirrored",
					Revision:        remoteManifest.Revision,
				})
			}
		}
	}

	if err := m.storer.SaveConfig(latestCfg); err != nil {
		return nil, err
	}

	updatedStatus, _, _ := m.checkSyncStatusForDestinations(destID)
	return &SyncResult{
		Action:             "pulled",
		Revision:           remoteManifest.Revision,
		SnapshotName:       remoteManifest.LatestFilename,
		MissingAddonIDs:    restoreRes.MissingAddonIDs,
		Status:             updatedStatus,
		DestinationResults: destResults,
	}, nil
}

func (m *Manager) pruneSyncRetentionMultiple(keepCount int, storages []Storage) {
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
		for _, cloud := range storages {
			if cloud != nil {
				_ = cloud.Delete(old.Filename)
			}
		}
	}
}
