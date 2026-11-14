package esovendors

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"
)

// DefaultFeedURL is the default public endpoint serving edge-cached weekly vendor inventory.
const (
	DefaultFeedURL = "https://apps.bherville.com/mundus/api/v1/vendors"
	LegacyFeedURL  = "https://apps.bherville.com/mundus/vendors"
)

// ClientConfig holds configuration for the esovendors Client.
type ClientConfig struct {
	BaseURL    string
	HTTPClient *http.Client
	Provider   Provider
}

// ClientOption configures a Client.
type ClientOption func(*ClientConfig)

// WithBaseURL overrides the API endpoint URL.
func WithBaseURL(url string) ClientOption {
	return func(c *ClientConfig) {
		c.BaseURL = strings.TrimRight(url, "/")
	}
}

// WithHTTPClient provides a custom HTTP client, enabling transport-level privacy guards.
func WithHTTPClient(client *http.Client) ClientOption {
	return func(c *ClientConfig) {
		c.HTTPClient = client
	}
}

// WithProvider sets a custom Provider implementation.
func WithProvider(p Provider) ClientOption {
	return func(c *ClientConfig) {
		c.Provider = p
	}
}

// Client provides access to ESO weekly reset and vendor data.
type Client struct {
	cfg ClientConfig
}

// NewClient initializes a new esovendors client with the given options.
func NewClient(opts ...ClientOption) *Client {
	cfg := ClientConfig{
		BaseURL: DefaultFeedURL,
		HTTPClient: &http.Client{
			Timeout: 15 * time.Second,
		},
	}
	for _, opt := range opts {
		opt(&cfg)
	}
	if cfg.Provider == nil {
		cfg.Provider = NewMundusFeedProvider(cfg.BaseURL, cfg.HTTPClient)
	}
	return &Client{cfg: cfg}
}

// GetCurrentRotations fetches current inventory rotations across all 5 vendors.
func (c *Client) GetCurrentRotations(ctx context.Context) ([]VendorRotation, error) {
	return c.cfg.Provider.FetchCurrent(ctx)
}

// GetVendorHistory fetches previous inventory cycles for a specific vendor.
func (c *Client) GetVendorHistory(ctx context.Context, id VendorID, page int) ([]VendorRotation, error) {
	return c.cfg.Provider.FetchVendorHistory(ctx, id, page)
}

// GetItemDetails fetches rich item tooltip details for a specific item URL.
func (c *Client) GetItemDetails(ctx context.Context, itemURL string) (*VendorItemDetails, error) {
	return c.cfg.Provider.FetchItemDetails(ctx, itemURL)
}

// GetVendorStatus returns the live schedule status for a vendor based on the current UTC time.
func (c *Client) GetVendorStatus(id VendorID) VendorScheduleStatus {
	return StatusAt(id, time.Now())
}

// GetAllVendorStatuses returns the live schedule status for all 5 vendors.
func (c *Client) GetAllVendorStatuses() []VendorScheduleStatus {
	res := make([]VendorScheduleStatus, len(AllVendorIDs))
	for i, id := range AllVendorIDs {
		res[i] = StatusAt(id, time.Now())
	}
	return res
}

// MundusFeedProvider implements Provider querying the public Mundus edge CDN endpoint.
type MundusFeedProvider struct {
	baseURL    string
	httpClient *http.Client
}

// NewMundusFeedProvider creates a new MundusFeedProvider.
func NewMundusFeedProvider(baseURL string, client *http.Client) *MundusFeedProvider {
	if client == nil {
		client = &http.Client{Timeout: 15 * time.Second}
	}
	return &MundusFeedProvider{
		baseURL:    strings.TrimRight(baseURL, "/"),
		httpClient: client,
	}
}

func (p *MundusFeedProvider) Name() string {
	return "mundus_feed"
}

func (p *MundusFeedProvider) FetchCurrent(ctx context.Context) ([]VendorRotation, error) {
	urlsToTry := []string{
		fmt.Sprintf("%s/current", p.baseURL),
		fmt.Sprintf("%s/current.json", p.baseURL),
	}
	if p.baseURL == DefaultFeedURL {
		urlsToTry = append(urlsToTry, LegacyFeedURL+"/current.json", LegacyFeedURL+"/current")
	} else if p.baseURL == LegacyFeedURL {
		urlsToTry = append(urlsToTry, DefaultFeedURL+"/current", DefaultFeedURL+"/current.json")
	}

	var lastErr error
	for _, url := range urlsToTry {
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
		if err != nil {
			lastErr = err
			continue
		}
		req.Header.Set("User-Agent", "Mundus-ESO-Vendors/1.0")

		resp, err := p.httpClient.Do(req)
		if err != nil {
			lastErr = err
			continue
		}

		if resp.StatusCode != http.StatusOK {
			resp.Body.Close()
			lastErr = fmt.Errorf("feed server returned status %d for %s", resp.StatusCode, url)
			continue
		}

		var rotations []VendorRotation
		decodeErr := json.NewDecoder(resp.Body).Decode(&rotations)
		resp.Body.Close()
		if decodeErr != nil {
			lastErr = decodeErr
			continue
		}

		if len(rotations) > 0 {
			for i := range rotations {
				for j := range rotations[i].Items {
					if rotations[i].Items[j].Prices == nil {
						rotations[i].Items[j].Prices = []Price{}
					}
				}
			}
			return rotations, nil
		}
	}

	// If remote server returned empty or failed, gracefully fall back to baseline rotations
	baseline := GetBaselineRotations()
	if len(baseline) > 0 {
		return baseline, nil
	}

	if lastErr != nil {
		return nil, lastErr
	}
	return []VendorRotation{}, nil
}

func (p *MundusFeedProvider) FetchVendorHistory(ctx context.Context, vendor VendorID, page int) ([]VendorRotation, error) {
	if page < 1 {
		page = 1
	}

	urlsToTry := []string{
		fmt.Sprintf("%s/history/%s?page=%d", p.baseURL, vendor, page),
		fmt.Sprintf("%s/history/%s.json?page=%d", p.baseURL, vendor, page),
	}
	if p.baseURL == DefaultFeedURL {
		urlsToTry = append(urlsToTry,
			fmt.Sprintf("%s/history/%s.json?page=%d", LegacyFeedURL, vendor, page),
			fmt.Sprintf("%s/history/%s?page=%d", LegacyFeedURL, vendor, page),
		)
	} else if p.baseURL == LegacyFeedURL {
		urlsToTry = append(urlsToTry,
			fmt.Sprintf("%s/history/%s?page=%d", DefaultFeedURL, vendor, page),
			fmt.Sprintf("%s/history/%s.json?page=%d", DefaultFeedURL, vendor, page),
		)
	}

	for _, url := range urlsToTry {
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
		if err != nil {
			continue
		}
		req.Header.Set("User-Agent", "Mundus-ESO-Vendors/1.0")

		resp, err := p.httpClient.Do(req)
		if err != nil {
			continue
		}

		if resp.StatusCode == http.StatusNotFound {
			resp.Body.Close()
			continue
		}

		if resp.StatusCode != http.StatusOK {
			resp.Body.Close()
			continue
		}

		var rotations []VendorRotation
		decodeErr := json.NewDecoder(resp.Body).Decode(&rotations)
		resp.Body.Close()
		if decodeErr != nil {
			continue
		}

		if len(rotations) > 0 {
			for i := range rotations {
				for j := range rotations[i].Items {
					if rotations[i].Items[j].Prices == nil {
						rotations[i].Items[j].Prices = []Price{}
					}
				}
			}
			return rotations, nil
		}
	}

	// If no records in remote history or remote returned 404, provide baseline history
	return GetBaselineHistory(vendor), nil
}

func (p *MundusFeedProvider) FetchItemDetails(ctx context.Context, itemURL string) (*VendorItemDetails, error) {
	if itemURL == "" {
		return nil, fmt.Errorf("itemURL cannot be empty")
	}

	urlsToTry := []string{
		fmt.Sprintf("%s/item-details?url=%s", p.baseURL, itemURL),
	}
	if p.baseURL == DefaultFeedURL {
		urlsToTry = append(urlsToTry, fmt.Sprintf("%s/item-details?url=%s", LegacyFeedURL, itemURL))
	} else if p.baseURL == LegacyFeedURL {
		urlsToTry = append(urlsToTry, fmt.Sprintf("%s/item-details?url=%s", DefaultFeedURL, itemURL))
	}

	for _, u := range urlsToTry {
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, u, nil)
		if err != nil {
			continue
		}
		req.Header.Set("User-Agent", "Mundus-ESO-Vendors/1.0")

		resp, err := p.httpClient.Do(req)
		if err != nil {
			continue
		}

		if resp.StatusCode != http.StatusOK {
			resp.Body.Close()
			continue
		}

		var details VendorItemDetails
		decodeErr := json.NewDecoder(resp.Body).Decode(&details)
		resp.Body.Close()
		if decodeErr != nil {
			continue
		}

		return &details, nil
	}

	return nil, fmt.Errorf("unable to fetch item details for %s", itemURL)
}
