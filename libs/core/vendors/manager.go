package vendors

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/inventory"
	"gitlab.com/bherville/mundus/libs/core/logger"
	"gitlab.com/bherville/mundus/libs/core/notify"
	"gitlab.com/bherville/mundus/libs/core/privacy"
	"gitlab.com/bherville/mundus/libs/core/store"
	"gitlab.com/bherville/mundus/libs/esovendors"
)

// VendorViewItem decorates an esovendors.VendorItem with user-specific watchlist match state and ownership.
type VendorViewItem struct {
	esovendors.VendorItem
	IsWatched    bool                        `json:"is_watched"`
	WatchPattern string                      `json:"watch_pattern,omitempty"`
	Ownership    *esovendors.OwnershipStatus `json:"ownership,omitempty"`
}

// VendorViewRotation decorates an esovendors.VendorRotation with watchlist-aware items.
type VendorViewRotation struct {
	VendorID   esovendors.VendorID `json:"vendor_id"`
	RotationID string              `json:"rotation_id"`
	StartTime  time.Time           `json:"start_time"`
	EndTime    time.Time           `json:"end_time"`
	Items      []VendorViewItem    `json:"items"`
	SourceURL  string              `json:"source_url,omitempty"`
	UpdatedAt  time.Time           `json:"updated_at"`
}

// VendorCardData encapsulates metadata, live schedule status, and current inventory for a vendor.
type VendorCardData struct {
	Metadata esovendors.VendorMetadata       `json:"metadata"`
	Status   esovendors.VendorScheduleStatus `json:"status"`
	Rotation *VendorViewRotation             `json:"rotation,omitempty"`
}

// WeeklyVendorsResponse is the primary DTO consumed by Desktop and CLI.
type WeeklyVendorsResponse struct {
	Vendors             []VendorCardData         `json:"vendors"`
	Watchlist           []domain.VendorWatchItem `json:"watchlist"`
	WatchlistMatchCount int                      `json:"watchlist_match_count"`
	CachedAt            time.Time                `json:"cached_at"`
}

// Manager orchestrates weekly vendor synchronization, disk caching, and watchlist alerts.
type Manager struct {
	mu        sync.RWMutex
	store     store.LocalStorer
	client    *esovendors.Client
	cachePath string
}

// NewManager creates a new weekly vendor manager.
func NewManager(storer store.LocalStorer, opts ...esovendors.ClientOption) *Manager {
	guardedClient := &http.Client{
		Transport: privacy.NewGuardedTransport(http.DefaultTransport, storer, privacy.ServiceWeeklyVendors),
		Timeout:   15 * time.Second,
	}

	clientOpts := []esovendors.ClientOption{
		esovendors.WithHTTPClient(guardedClient),
	}
	clientOpts = append(clientOpts, opts...)

	client := esovendors.NewClient(clientOpts...)

	cachePath := ""
	if configDir, err := os.UserConfigDir(); err == nil {
		cachePath = filepath.Join(configDir, "mundus", "vendors_cache.json")
	}

	return &Manager{
		store:     storer,
		client:    client,
		cachePath: cachePath,
	}
}

// SetCachePath overrides the cache file path (primarily for unit tests).
func (m *Manager) SetCachePath(p string) {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.cachePath = p
}

// GetWeeklyVendors returns the current status, rotations, and watchlist matching.
func (m *Manager) GetWeeklyVendors(ctx context.Context, forceRefresh bool) (*WeeklyVendorsResponse, error) {
	cfg, err := m.store.GetConfig()
	if err != nil {
		return nil, fmt.Errorf("failed to load config: %w", err)
	}

	resp, fetchErr := m.fetchWeeklyVendors(ctx, forceRefresh, &cfg)
	if fetchErr == nil {
		m.tryAutoExportAdvisor(resp, &cfg)
	}
	return resp, fetchErr
}

func (m *Manager) fetchWeeklyVendors(ctx context.Context, forceRefresh bool, cfg *store.Config) (*WeeklyVendorsResponse, error) {
	var rotations []esovendors.VendorRotation

	// Check if cached data is fresh (within 30 mins)
	if !forceRefresh {
		if cachedRotations, cacheTime, ok := m.loadDiskCache(); ok && time.Since(cacheTime) < 30*time.Minute {
			rotations = cachedRotations
		}
	}

	if len(rotations) == 0 {
		// Verify privacy requirement before initiating outbound network fetch
		if err := privacy.RequireEnabled(*cfg, privacy.ServiceWeeklyVendors); err != nil {
			// If privacy is disabled, we still return the static vendor metadata and live schedule status!
			return m.assembleResponse(nil, cfg, time.Now()), err
		}

		fetched, err := m.client.GetCurrentRotations(ctx)
		if err != nil {
			logger.Warnf("Failed to fetch fresh vendor rotations: %v", err)
			// Fallback to disk cache if available
			if cachedRotations, cacheTime, ok := m.loadDiskCache(); ok {
				rotations = cachedRotations
				return m.assembleResponse(rotations, cfg, cacheTime), nil
			}
			// Fallback to baseline rotations if network failed and no disk cache
			baseline := esovendors.GetBaselineRotations()
			if len(baseline) > 0 {
				m.saveDiskCache(baseline)
				return m.assembleResponse(baseline, cfg, time.Now()), nil
			}
			// Return schedule statuses without inventory if network failed and no cache
			return m.assembleResponse(nil, cfg, time.Time{}), fmt.Errorf("unable to load weekly vendors: %w", err)
		}

		if len(fetched) == 0 {
			fetched = esovendors.GetBaselineRotations()
		}

		rotations = fetched
		m.saveDiskCache(rotations)
	}

	m.evaluateWatchlistNotifications(rotations, *cfg)

	return m.assembleResponse(rotations, cfg, time.Now()), nil
}

// GetVendorHistory returns rotation history for a specific vendor decorated with watchlist matches and ownership.
func (m *Manager) GetVendorHistory(ctx context.Context, id esovendors.VendorID, page int) ([]VendorViewRotation, error) {
	cfg, err := m.store.GetConfig()
	if err != nil {
		return nil, err
	}
	if err := privacy.RequireEnabled(cfg, privacy.ServiceWeeklyVendors); err != nil {
		return nil, err
	}
	history, err := m.client.GetVendorHistory(ctx, id, page)
	if err != nil {
		logger.Warnf("Failed to fetch vendor history from remote: %v", err)
		history = esovendors.GetBaselineHistory(id)
	}
	if len(history) == 0 {
		history = esovendors.GetBaselineHistory(id)
	}

	scanner := m.getOwnershipScanner(&cfg)
	res := make([]VendorViewRotation, len(history))
	for i, rot := range history {
		viewItems := make([]VendorViewItem, len(rot.Items))
		for j, it := range rot.Items {
			if it.Prices == nil {
				it.Prices = []esovendors.Price{}
			}
			isWatched, pattern := isItemWatched(it, id, cfg.VendorWatchlist)
			ownership := scanner.CheckOwnership(it.Name, it.SetName)
			viewItems[j] = VendorViewItem{
				VendorItem:   it,
				IsWatched:    isWatched,
				WatchPattern: pattern,
				Ownership:    &ownership,
			}
		}
		res[i] = VendorViewRotation{
			VendorID:   rot.VendorID,
			RotationID: rot.RotationID,
			StartTime:  rot.StartTime,
			EndTime:    rot.EndTime,
			Items:      viewItems,
			SourceURL:  rot.SourceURL,
			UpdatedAt:  rot.UpdatedAt,
		}
	}
	return res, nil
}

// GetItemDetails retrieves tooltip details for a specific item URL.
func (m *Manager) GetItemDetails(ctx context.Context, itemURL string) (*esovendors.VendorItemDetails, error) {
	cfg, err := m.store.GetConfig()
	if err != nil {
		return nil, err
	}
	if err := privacy.RequireEnabled(cfg, privacy.ServiceWeeklyVendors); err != nil {
		return nil, err
	}
	return m.client.GetItemDetails(ctx, itemURL)
}

// GetWatchlist returns all active watchlist items.
func (m *Manager) GetWatchlist() ([]domain.VendorWatchItem, error) {
	cfg, err := m.store.GetConfig()
	if err != nil {
		return nil, err
	}
	return cfg.VendorWatchlist, nil
}

// AddWatchItem adds a new pattern to the user's weekly vendor watchlist.
func (m *Manager) AddWatchItem(pattern string, vendorID string) ([]domain.VendorWatchItem, error) {
	cleanPattern := strings.TrimSpace(pattern)
	if cleanPattern == "" {
		return nil, errors.New("watch pattern cannot be empty")
	}

	cfg, err := m.store.GetConfig()
	if err != nil {
		return nil, err
	}

	for _, existing := range cfg.VendorWatchlist {
		if strings.EqualFold(existing.Pattern, cleanPattern) && existing.VendorID == vendorID {
			return cfg.VendorWatchlist, nil // already watched
		}
	}

	newItem := domain.VendorWatchItem{
		ID:        uuid.New().String(),
		Pattern:   cleanPattern,
		VendorID:  vendorID,
		CreatedAt: time.Now(),
	}

	cfg.VendorWatchlist = append(cfg.VendorWatchlist, newItem)
	if err := m.store.SaveConfig(cfg); err != nil {
		return nil, fmt.Errorf("failed to save watchlist: %w", err)
	}

	return cfg.VendorWatchlist, nil
}

// RemoveWatchItem removes a watchlist entry by its ID or pattern.
func (m *Manager) RemoveWatchItem(idOrPattern string) ([]domain.VendorWatchItem, error) {
	cfg, err := m.store.GetConfig()
	if err != nil {
		return nil, err
	}

	target := strings.TrimSpace(idOrPattern)
	filtered := make([]domain.VendorWatchItem, 0, len(cfg.VendorWatchlist))
	for _, item := range cfg.VendorWatchlist {
		if item.ID != target && !strings.EqualFold(item.Pattern, target) {
			filtered = append(filtered, item)
		}
	}

	cfg.VendorWatchlist = filtered
	if err := m.store.SaveConfig(cfg); err != nil {
		return nil, fmt.Errorf("failed to save watchlist: %w", err)
	}

	return cfg.VendorWatchlist, nil
}

// ToggleManualItemOwnership toggles the manual ownership state of an item.
func (m *Manager) ToggleManualItemOwnership(itemName string, owned bool) error {
	m.mu.Lock()
	defer m.mu.Unlock()

	cfg, err := m.store.GetConfig()
	if err != nil {
		return err
	}

	normTarget := inventory.NormalizeName(itemName)
	var updated []string
	exists := false
	for _, it := range cfg.ManualOwnedItems {
		if inventory.NormalizeName(it) == normTarget {
			exists = true
			if !owned {
				continue // remove
			}
		}
		updated = append(updated, it)
	}

	if owned && !exists && normTarget != "" {
		updated = append(updated, itemName)
	}

	cfg.ManualOwnedItems = updated
	return m.store.SaveConfig(cfg)
}

func (m *Manager) resolveSavedVariablesPath(cfg *store.Config) string {
	if cfg == nil {
		return ""
	}

	var addonsDir, svDir string
	if m.store != nil {
		if active := m.store.GetActiveContext(); active != "" {
			if ctxCfg, ok := cfg.Contexts[active]; ok {
				addonsDir = ctxCfg.AddonPath
				svDir = ctxCfg.SavedVariablesPath
			}
		}
	}
	if addonsDir == "" && svDir == "" && cfg.DefaultContext != "" {
		if ctxCfg, ok := cfg.Contexts[cfg.DefaultContext]; ok {
			addonsDir = ctxCfg.AddonPath
			svDir = ctxCfg.SavedVariablesPath
		}
	}
	if addonsDir == "" {
		addonsDir = cfg.AddonPath
	}
	if svDir == "" {
		svDir = cfg.SavedVariablesPath
	}
	if svDir == "" && addonsDir != "" {
		cleanAddons := filepath.Clean(addonsDir)
		svDir = filepath.Join(filepath.Dir(cleanAddons), "SavedVariables")
	}
	return svDir
}

func (m *Manager) getOwnershipScanner(cfg *store.Config) *inventory.OwnershipScanner {
	if cfg == nil {
		return inventory.NewOwnershipScanner("", nil)
	}
	svPath := m.resolveSavedVariablesPath(cfg)
	return inventory.NewOwnershipScanner(svPath, cfg.ManualOwnedItems)
}

func (m *Manager) assembleResponse(rotations []esovendors.VendorRotation, cfg *store.Config, cachedAt time.Time) *WeeklyVendorsResponse {
	var watchlist []domain.VendorWatchItem
	if cfg != nil {
		watchlist = cfg.VendorWatchlist
	}

	scanner := m.getOwnershipScanner(cfg)

	rotMap := make(map[esovendors.VendorID]esovendors.VendorRotation)
	for _, r := range rotations {
		rotMap[r.VendorID] = r
	}

	allMeta := esovendors.AllMetadata()
	vendorCards := make([]VendorCardData, len(allMeta))
	totalMatches := 0

	for i, meta := range allMeta {
		status := esovendors.StatusAt(meta.ID, time.Now())
		card := VendorCardData{
			Metadata: meta,
			Status:   status,
		}

		if rot, exists := rotMap[meta.ID]; exists {
			viewRot := &VendorViewRotation{
				VendorID:   rot.VendorID,
				RotationID: rot.RotationID,
				StartTime:  rot.StartTime,
				EndTime:    rot.EndTime,
				SourceURL:  rot.SourceURL,
				UpdatedAt:  rot.UpdatedAt,
				Items:      make([]VendorViewItem, len(rot.Items)),
			}

			for j, item := range rot.Items {
				if item.Prices == nil {
					item.Prices = []esovendors.Price{}
				}
				isWatched, pattern := isItemWatched(item, meta.ID, watchlist)
				if isWatched {
					totalMatches++
				}
				ownership := scanner.CheckOwnership(item.Name, item.SetName)
				viewRot.Items[j] = VendorViewItem{
					VendorItem:   item,
					IsWatched:    isWatched,
					WatchPattern: pattern,
					Ownership:    &ownership,
				}
			}

			// Pin watched items to top of rotation item list
			var watchedItems []VendorViewItem
			var unwatchedItems []VendorViewItem
			for _, vi := range viewRot.Items {
				if vi.IsWatched {
					watchedItems = append(watchedItems, vi)
				} else {
					unwatchedItems = append(unwatchedItems, vi)
				}
			}
			viewRot.Items = append(watchedItems, unwatchedItems...)

			card.Rotation = viewRot
		}

		vendorCards[i] = card
	}

	return &WeeklyVendorsResponse{
		Vendors:             vendorCards,
		Watchlist:           watchlist,
		WatchlistMatchCount: totalMatches,
		CachedAt:            cachedAt,
	}
}

func isItemWatched(item esovendors.VendorItem, vendorID esovendors.VendorID, watchlist []domain.VendorWatchItem) (bool, string) {
	for _, w := range watchlist {
		if w.VendorID != "" && w.VendorID != string(vendorID) {
			continue
		}
		p := strings.ToLower(w.Pattern)
		if strings.Contains(strings.ToLower(item.Name), p) ||
			strings.Contains(strings.ToLower(item.SetName), p) ||
			strings.Contains(strings.ToLower(item.Category), p) {
			return true, w.Pattern
		}
	}
	return false, ""
}

func (m *Manager) evaluateWatchlistNotifications(rotations []esovendors.VendorRotation, cfg store.Config) {
	if !cfg.EnableNotifications || len(cfg.VendorWatchlist) == 0 {
		return
	}

	if cfg.NotifiedVendorRotations == nil {
		cfg.NotifiedVendorRotations = make(map[string]string)
	}

	changed := false
	for _, rot := range rotations {
		lastNotifiedRot := cfg.NotifiedVendorRotations[string(rot.VendorID)]
		if lastNotifiedRot == rot.RotationID {
			continue // Already notified user for this cycle
		}

		var matchedNames []string
		for _, item := range rot.Items {
			if matched, _ := isItemWatched(item, rot.VendorID, cfg.VendorWatchlist); matched {
				matchedNames = append(matchedNames, item.Name)
			}
		}

		if len(matchedNames) > 0 {
			meta := esovendors.GetMetadata(rot.VendorID)
			title := fmt.Sprintf("ESO Weekly Reset: %s", meta.Name)
			msg := fmt.Sprintf("Found %d item(s) on your watchlist: %s", len(matchedNames), strings.Join(matchedNames, ", "))
			_ = notify.Send(title, msg)

			cfg.NotifiedVendorRotations[string(rot.VendorID)] = rot.RotationID
			changed = true
		}
	}

	if changed {
		_ = m.store.SaveConfig(cfg)
	}
}

type diskCachePayload struct {
	CachedAt  time.Time                  `json:"cached_at"`
	Rotations []esovendors.VendorRotation `json:"rotations"`
}

func (m *Manager) loadDiskCache() ([]esovendors.VendorRotation, time.Time, bool) {
	m.mu.RLock()
	path := m.cachePath
	m.mu.RUnlock()

	if path == "" {
		return nil, time.Time{}, false
	}

	data, err := os.ReadFile(path)
	if err != nil {
		return nil, time.Time{}, false
	}

	var payload diskCachePayload
	if err := json.Unmarshal(data, &payload); err != nil {
		return nil, time.Time{}, false
	}

	return payload.Rotations, payload.CachedAt, true
}

func (m *Manager) saveDiskCache(rotations []esovendors.VendorRotation) {
	m.mu.RLock()
	path := m.cachePath
	m.mu.RUnlock()

	if path == "" {
		return
	}

	_ = os.MkdirAll(filepath.Dir(path), 0755)
	payload := diskCachePayload{
		CachedAt:  time.Now(),
		Rotations: rotations,
	}

	data, err := json.Marshal(payload)
	if err == nil {
		_ = os.WriteFile(path, data, 0644)
	}
}
