package mundus

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"

	"gitlab.com/bherville/mundus/libs/core/logger"
)

const (
	DefaultRegistryURL = "https://f004.backblazeb2.com/file/mundus-addons"
)

type RegistryAddon struct {
	ID            string `json:"id"`
	Name          string `json:"name"`
	Author        string `json:"author"`
	Description   string `json:"description"`
	Category      string `json:"category"`
	LatestVersion string `json:"latest_version"`
	LastUpdated   int64  `json:"last_updated"`
	ManifestURL   string `json:"manifest_url"`
}

type RegistryIndex struct {
	SchemaVersion string          `json:"schema_version"`
	UpdatedAt     string          `json:"updated_at"`
	Addons        []RegistryAddon `json:"addons"`
}

type RegistryVersionInfo struct {
	Version     string `json:"version"`
	ReleaseDate int64  `json:"release_date"`
	ManifestURL string `json:"manifest_url"`
	ArchiveURL  string `json:"archive_url"`
	SHA256      string `json:"sha256"`
}

type RegistryAddonManifest struct {
	SchemaVersion string                `json:"schema_version"`
	ID            string                `json:"id"`
	Name          string                `json:"name"`
	Author        string                `json:"author"`
	Description   string                `json:"description"`
	Category      string                `json:"category"`
	LatestVersion string                `json:"latest_version"`
	UpdatedAt     int64                 `json:"updated_at"`
	Versions      []RegistryVersionInfo `json:"versions"`
}

type RegistryDependency struct {
	Name               string `json:"name"`
	Provider           string `json:"provider,omitempty"`
	ID                 string `json:"id,omitempty"`
	URL                string `json:"url,omitempty"`
	VersionRequirement string `json:"version_requirement,omitempty"`
	Optional           bool   `json:"optional,omitempty"`
}

type RegistryVersionManifest struct {
	SchemaVersion    string               `json:"schema_version"`
	AddonID          string               `json:"addon_id"`
	Version          string               `json:"version"`
	ReleaseDate      int64                `json:"release_date"`
	GameAPIVersions  []string             `json:"game_api_versions"`
	ArchiveURL       string               `json:"archive_url"`
	SHA256           string               `json:"sha256"`
	ArchiveSizeBytes int64                `json:"archive_size_bytes"`
	Changelog        string               `json:"changelog"`
	Dependencies     []RegistryDependency `json:"dependencies"`
}

type Client struct {
	http       *http.Client
	baseURL    string
	index      *RegistryIndex
	indexTime  time.Time
	indexMutex sync.Mutex
	cache      map[string]*RegistryAddonManifest
	cacheTime  map[string]time.Time
	cacheMutex sync.Mutex
	ttl        time.Duration
}

func NewClient() *Client {
	baseURL := os.Getenv("MUNDUS_REGISTRY_URL")
	if baseURL == "" {
		baseURL = DefaultRegistryURL
	}
	baseURL = strings.TrimSuffix(baseURL, "/")

	return &Client{
		http: &http.Client{
			Timeout: 15 * time.Second,
		},
		baseURL:   baseURL,
		cache:     make(map[string]*RegistryAddonManifest),
		cacheTime: make(map[string]time.Time),
		ttl:       5 * time.Minute,
	}
}

func (c *Client) ClearCache() {
	c.indexMutex.Lock()
	c.index = nil
	c.indexTime = time.Time{}
	c.indexMutex.Unlock()

	c.cacheMutex.Lock()
	c.cache = make(map[string]*RegistryAddonManifest)
	c.cacheTime = make(map[string]time.Time)
	c.cacheMutex.Unlock()
}

func (c *Client) getURL(relativePath string) string {
	return fmt.Sprintf("%s/%s", c.baseURL, strings.TrimPrefix(relativePath, "/"))
}

func (c *Client) FetchIndex() (*RegistryIndex, error) {
	c.indexMutex.Lock()
	defer c.indexMutex.Unlock()

	if c.index != nil && time.Since(c.indexTime) < c.ttl {
		return c.index, nil
	}

	url := c.getURL("addons/index.json")
	logger.Infof("Fetching Mundus registry index from %s", url)

	resp, err := c.http.Get(url)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch registry index: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("registry index returned status: %d", resp.StatusCode)
	}

	var idx RegistryIndex
	if err := json.NewDecoder(resp.Body).Decode(&idx); err != nil {
		return nil, fmt.Errorf("failed to decode registry index: %w", err)
	}

	c.index = &idx
	c.indexTime = time.Now()
	return c.index, nil
}

func (c *Client) FetchAddonManifest(addonID string) (*RegistryAddonManifest, error) {
	c.cacheMutex.Lock()
	if manifest, ok := c.cache[addonID]; ok && time.Since(c.cacheTime[addonID]) < c.ttl {
		c.cacheMutex.Unlock()
		return manifest, nil
	}
	c.cacheMutex.Unlock()

	url := c.getURL(fmt.Sprintf("addons/%s/manifest.json", addonID))
	logger.Infof("Fetching addon manifest from %s", url)

	resp, err := c.http.Get(url)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch addon manifest for %s: %w", addonID, err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("addon manifest for %s returned status: %d", addonID, resp.StatusCode)
	}

	var manifest RegistryAddonManifest
	if err := json.NewDecoder(resp.Body).Decode(&manifest); err != nil {
		return nil, fmt.Errorf("failed to decode addon manifest for %s: %w", addonID, err)
	}

	c.cacheMutex.Lock()
	c.cache[addonID] = &manifest
	c.cacheTime[addonID] = time.Now()
	c.cacheMutex.Unlock()

	return &manifest, nil
}

func (c *Client) FetchVersionManifest(manifestURL string) (*RegistryVersionManifest, error) {
	url := c.getURL(manifestURL)
	logger.Infof("Fetching version manifest from %s", url)

	resp, err := c.http.Get(url)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch version manifest: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("version manifest returned status: %d", resp.StatusCode)
	}

	var vm RegistryVersionManifest
	if err := json.NewDecoder(resp.Body).Decode(&vm); err != nil {
		return nil, fmt.Errorf("failed to decode version manifest: %w", err)
	}

	return &vm, nil
}

func (c *Client) Download(archiveURL string) ([]byte, error) {
	url := c.getURL(archiveURL)
	logger.Infof("Downloading archive from %s", url)

	resp, err := c.http.Get(url)
	if err != nil {
		return nil, fmt.Errorf("failed to download archive: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("download archive returned status: %d", resp.StatusCode)
	}

	data, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, fmt.Errorf("failed to read archive response body: %w", err)
	}

	return data, nil
}
