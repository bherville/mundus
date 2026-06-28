package catalog

import (
	"strings"
	"sync"
	"time"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/logger"
	"gitlab.com/bherville/mundus/libs/core/provider"
)

// CatalogCache wraps an AddonProvider and caches its catalog to avoid redundant remote requests.
type CatalogCache struct {
	underlying provider.AddonProvider
	ttl        time.Duration

	mu        sync.RWMutex
	catalog   []domain.AddonMetadata
	lastFetch time.Time
}

// New creates a new CatalogCache wrapping the given provider.
func New(underlying provider.AddonProvider, ttl time.Duration) *CatalogCache {
	return &CatalogCache{
		underlying: underlying,
		ttl:        ttl,
	}
}

// Name returns the identifier for this provider.
func (c *CatalogCache) Name() string {
	return "catalog-cache"
}

// ensureCatalog loads the catalog if it is not already loaded or is stale.
func (c *CatalogCache) ensureCatalog() error {
	c.mu.RLock()
	stale := c.catalog == nil || time.Since(c.lastFetch) > c.ttl
	c.mu.RUnlock()

	if !stale {
		return nil
	}

	c.mu.Lock()
	defer c.mu.Unlock()

	// Check again in case someone fetched it while we were waiting for the lock
	if c.catalog != nil && time.Since(c.lastFetch) <= c.ttl {
		return nil
	}

	logger.Info("CatalogCache: fetching fresh catalog from underlying provider")
	newCatalog, err := c.underlying.GetCatalog()
	if err != nil {
		return err
	}

	c.catalog = newCatalog
	c.lastFetch = time.Now()
	logger.Infof("CatalogCache: successfully cached %d addons", len(c.catalog))
	return nil
}

// Search returns addons matching the query string by searching the cached catalog.
func (c *CatalogCache) Search(query string) ([]domain.AddonMetadata, error) {
	if err := c.ensureCatalog(); err != nil {
		logger.Warnf("CatalogCache: failed to ensure catalog during search: %v. Falling back to underlying provider.", err)
		return c.underlying.Search(query)
	}

	c.mu.RLock()
	defer c.mu.RUnlock()

	tokens := strings.Fields(strings.ToLower(query))
	if len(tokens) == 0 {
		return []domain.AddonMetadata{}, nil
	}

	var results []domain.AddonMetadata
	for _, addon := range c.catalog {
		nameLower := strings.ToLower(addon.Name)
		authorLower := strings.ToLower(addon.Author)
		
		match := true
		for _, token := range tokens {
			if !strings.Contains(nameLower, token) && !strings.Contains(authorLower, token) {
				match = false
				break
			}
		}
		if match {
			results = append(results, addon)
		}
	}
	return results, nil
}

// GetAddon retrieves full metadata for a specific addon by checking the cached catalog.
func (c *CatalogCache) GetAddon(id string) (domain.AddonMetadata, error) {
	if err := c.ensureCatalog(); err == nil {
		c.mu.RLock()
		for _, addon := range c.catalog {
			if addon.ID == id {
				c.mu.RUnlock()
				return addon, nil
			}
		}
		c.mu.RUnlock()
	} else {
		logger.Warnf("CatalogCache: failed to ensure catalog during GetAddon: %v. Falling back to underlying provider.", err)
	}

	// Fall back to querying the details directly from underlying if not found in catalog
	return c.underlying.GetAddon(id)
}

// Download fetches the raw addon archive bytes.
func (c *CatalogCache) Download(id string) ([]byte, error) {
	return c.underlying.Download(id)
}

// GetUpdates checks an installed list against remote versions.
func (c *CatalogCache) GetUpdates(installed []domain.Addon, onProgress func(current, total int, name string)) ([]domain.AddonMetadata, error) {
	// Let the underlying provider handle version updates, as it may use optimized APIs or processes.
	// Since ESOUIProvider's GetUpdates fetches its own cached client filelist, it is already efficient.
	return c.underlying.GetUpdates(installed, onProgress)
}

// CheckUpdate checks a single installed addon against remote version.
func (c *CatalogCache) CheckUpdate(local domain.Addon) (*domain.AddonMetadata, error) {
	return c.underlying.CheckUpdate(local)
}

// GetChangeLog fetches the changelog text for a specific addon by ID.
func (c *CatalogCache) GetChangeLog(id string) (string, error) {
	return c.underlying.GetChangeLog(id)
}

// ClearCache clears the cached catalog and forwards the clear request to the underlying provider.
func (c *CatalogCache) ClearCache() {
	c.mu.Lock()
	c.catalog = nil
	c.lastFetch = time.Time{}
	c.mu.Unlock()
	c.underlying.ClearCache()
}

// GetCatalog returns the cached catalog or fetches it if not present.
func (c *CatalogCache) GetCatalog() ([]domain.AddonMetadata, error) {
	if err := c.ensureCatalog(); err != nil {
		return nil, err
	}
	c.mu.RLock()
	defer c.mu.RUnlock()
	// Return a copy to avoid mutation issues
	res := make([]domain.AddonMetadata, len(c.catalog))
	copy(res, c.catalog)
	return res, nil
}

// GetCategories returns the categories supported by the underlying provider.
func (c *CatalogCache) GetCategories() ([]domain.Category, error) {
	return c.underlying.GetCategories()
}
