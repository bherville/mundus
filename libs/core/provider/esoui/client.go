package esoui

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"sync"
	"time"

	"gitlab.com/bherville/mundus/libs/core/logger"
)

var (
	globalFileList []APIAddon
	globalFileLock sync.Mutex
	lastFetch      time.Time
)

// Client is an HTTP client wrapper for ESOUI Minion API.
type Client struct {
	http *http.Client
}

// NewClient creates a new API client configured for ESOUI.
func NewClient() *Client {
	return &Client{
		http: &http.Client{
			Timeout: 15 * time.Second,
		},
	}
}

// ClearCache invalidates the global filelist cache.
func (c *Client) ClearCache() {
	globalFileLock.Lock()
	defer globalFileLock.Unlock()
	globalFileList = nil
	lastFetch = time.Time{}
}

// GetFileList fetches the global filelist.json and caches it in memory.
func (c *Client) GetFileList() ([]APIAddon, error) {
	globalFileLock.Lock()
	defer globalFileLock.Unlock()

	// Cache for 1 hour
	if globalFileList != nil && time.Since(lastFetch) < time.Hour {
		logger.Debugf("Returning global filelist from memory cache (cached %v ago)", time.Since(lastFetch).Round(time.Second))
		return globalFileList, nil
	}

	logger.Infof("Fetching global addon filelist from ESOUI API...")
	req, err := http.NewRequest(http.MethodGet, "https://api.mmoui.com/v3/game/ESO/filelist.json", nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "Mundus/1.0.0")

	resp, err := c.http.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to fetch filelist: %d", resp.StatusCode)
	}

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}

	var list []APIAddon
	if err := json.Unmarshal(body, &list); err != nil {
		return nil, err
	}

	logger.Debugf("Fetched global filelist with %d entries", len(list))

	globalFileList = list
	lastFetch = time.Now()

	return globalFileList, nil
}

// GetDetails gets full metadata for a single addon by ID.
func (c *Client) GetDetails(id string) (*APIAddon, error) {
	logger.Debugf("Fetching details for addon ID %s from ESOUI API", id)
	req, err := http.NewRequest(http.MethodGet, fmt.Sprintf("https://api.mmoui.com/v3/game/ESO/filedetails/%s.json", id), nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "Mundus/1.0.0")

	resp, err := c.http.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode == http.StatusNotFound {
		return nil, fmt.Errorf("404 Not Found: addon not found")
	}

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("unexpected status code: %d", resp.StatusCode)
	}

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}

	var addons []APIAddon
	if err := json.Unmarshal(body, &addons); err != nil {
		return nil, err
	}

	if len(addons) == 0 {
		return nil, fmt.Errorf("addon not found in response")
	}

	return &addons[0], nil
}

// Download fetches the raw ZIP archive for an addon by getting the CDN link from filedetails.
func (c *Client) Download(id string) ([]byte, error) {
	details, err := c.GetDetails(id)
	if err != nil {
		return nil, err
	}

	if details.UIDownload == "" {
		return nil, fmt.Errorf("no download URL found for addon %s", id)
	}

	logger.Infof("Downloading addon ID %s from ESOUI CDN: %s", id, details.UIDownload)

	dlReq, err := http.NewRequest(http.MethodGet, details.UIDownload, nil)
	if err != nil {
		return nil, err
	}
	dlReq.Header.Set("User-Agent", "Mundus/1.0.0")

	dlResp, err := c.http.Do(dlReq)
	if err != nil {
		return nil, err
	}
	defer dlResp.Body.Close()

	if dlResp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("CDN download failed with status: %d", dlResp.StatusCode)
	}

	data, err := io.ReadAll(dlResp.Body)
	if err == nil {
		logger.Debugf("Successfully downloaded %d bytes for addon %s", len(data), id)
	}
	return data, err
}

// Search queries the cached filelist and returns a list of potential matches.
func (c *Client) Search(query string) ([]APIAddon, error) {
	list, err := c.GetFileList()
	if err != nil {
		return nil, err
	}

	var results []APIAddon
	lowerQuery := strings.ToLower(query)

	for _, addon := range list {
		if strings.Contains(strings.ToLower(addon.UIName), lowerQuery) {
			results = append(results, addon)
		}
	}

	return results, nil
}
