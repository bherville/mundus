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
const DefaultFeedURL = "https://apps.bherville.com/mundus/vendors"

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
	url := fmt.Sprintf("%s/current.json", p.baseURL)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return nil, fmt.Errorf("failed to create request: %w", err)
	}
	req.Header.Set("User-Agent", "Mundus-ESO-Vendors/1.0")

	resp, err := p.httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("network request failed for %s: %w", url, err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("feed server returned status %d for %s", resp.StatusCode, url)
	}

	var rotations []VendorRotation
	if err := json.NewDecoder(resp.Body).Decode(&rotations); err != nil {
		return nil, fmt.Errorf("failed to parse vendor rotations JSON: %w", err)
	}

	return rotations, nil
}

func (p *MundusFeedProvider) FetchVendorHistory(ctx context.Context, vendor VendorID, page int) ([]VendorRotation, error) {
	if page < 1 {
		page = 1
	}
	url := fmt.Sprintf("%s/history/%s.json?page=%d", p.baseURL, vendor, page)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return nil, fmt.Errorf("failed to create request: %w", err)
	}
	req.Header.Set("User-Agent", "Mundus-ESO-Vendors/1.0")

	resp, err := p.httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("network request failed for %s: %w", url, err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("feed server returned status %d for %s", resp.StatusCode, url)
	}

	var rotations []VendorRotation
	if err := json.NewDecoder(resp.Body).Decode(&rotations); err != nil {
		return nil, fmt.Errorf("failed to parse vendor history JSON: %w", err)
	}

	return rotations, nil
}
