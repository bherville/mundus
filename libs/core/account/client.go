package account

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"gitlab.com/bherville/mundus/libs/core/buildconfig"
)

// ErrUnauthorized indicates the Mundus Account session token is invalid, expired, or revoked.
var ErrUnauthorized = errors.New("unauthorized: mundus account session invalid or expired")

// Client communicates with the Mundus Account & Better Auth endpoints on apps.bherville.com.
type Client struct {
	httpClient         *http.Client
	baseURL            string
	token              string
	onUnauthorized     func()
	devicePollInterval time.Duration
}

// NewClient constructs a new Mundus Account API client.
func NewClient(token string) *Client {
	baseURL := normalizeBaseURL(buildconfig.GetAccountBaseURL())
	return &Client{
		httpClient: &http.Client{
			Timeout: 15 * time.Second,
		},
		baseURL: baseURL,
		token:   token,
	}
}

func normalizeBaseURL(raw string) string {
	trimmed := strings.TrimRight(strings.TrimSpace(raw), "/")
	return trimmed
}

// SetToken updates the bearer token used on authenticated requests.
func (c *Client) SetToken(token string) {
	c.token = token
}

// GetToken returns the currently configured bearer token.
func (c *Client) GetToken() string {
	return c.token
}

// SetBaseURL overrides the base URL (e.g. for tests).
func (c *Client) SetBaseURL(baseURL string) {
	c.baseURL = normalizeBaseURL(baseURL)
}

// BaseURL returns the configured base URL.
func (c *Client) BaseURL() string {
	return c.baseURL
}

// SetTransport sets the HTTP RoundTripper (such as privacy.NewGuardedTransport).
func (c *Client) SetTransport(rt http.RoundTripper) {
	if c.httpClient == nil {
		c.httpClient = &http.Client{Timeout: 15 * time.Second}
	}
	c.httpClient.Transport = rt
}

// SetHTTPClient replaces the underlying HTTP client.
func (c *Client) SetHTTPClient(client *http.Client) {
	c.httpClient = client
}

// SetOnUnauthorized registers a callback invoked on HTTP 401 responses.
func (c *Client) SetOnUnauthorized(fn func()) {
	c.onUnauthorized = fn
}

// SetDevicePollInterval overrides the polling interval for device flow (primarily for tests).
func (c *Client) SetDevicePollInterval(d time.Duration) {
	c.devicePollInterval = d
}

// GetBearerToken implements TokenProvider.
func (c *Client) GetBearerToken(_ context.Context) (string, error) {
	if c.token == "" {
		return "", ErrUnauthorized
	}
	return c.token, nil
}

// IsSignedIn implements TokenProvider.
func (c *Client) IsSignedIn() bool {
	return c.token != ""
}

func (c *Client) buildURL(relPath string) string {
	rel := strings.TrimPrefix(relPath, "/")
	if strings.HasSuffix(c.baseURL, "/api") {
		if strings.HasPrefix(rel, "api/") {
			return c.baseURL + "/" + strings.TrimPrefix(rel, "api/")
		}
		return c.baseURL + "/" + rel
	}
	return c.baseURL + "/" + rel
}

func (c *Client) newRequest(ctx context.Context, method, relPath string, body interface{}) (*http.Request, error) {
	var bodyReader io.Reader
	if body != nil {
		raw, err := json.Marshal(body)
		if err != nil {
			return nil, err
		}
		bodyReader = bytes.NewReader(raw)
	}

	req, err := http.NewRequestWithContext(ctx, method, c.buildURL(relPath), bodyReader)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Accept", "application/json")
	req.Header.Set("X-Mundus-Client", "mundus-desktop")
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if c.token != "" {
		req.Header.Set("Authorization", "Bearer "+c.token)
	}
	return req, nil
}

func (c *Client) doRequest(req *http.Request, out interface{}) error {
	resp, err := c.httpClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode == http.StatusUnauthorized {
		if c.onUnauthorized != nil {
			c.onUnauthorized()
		}
		return ErrUnauthorized
	}

	if resp.StatusCode >= 400 {
		raw, _ := io.ReadAll(io.LimitReader(resp.Body, 16*1024))
		var errPayload struct {
			Error            string `json:"error"`
			ErrorDescription string `json:"error_description"`
			Message          string `json:"message"`
		}
		if json.Unmarshal(raw, &errPayload) == nil {
			if errPayload.ErrorDescription != "" {
				return errors.New(errPayload.ErrorDescription)
			}
			if errPayload.Error != "" {
				return errors.New(errPayload.Error)
			}
			if errPayload.Message != "" {
				return errors.New(errPayload.Message)
			}
		}
		return fmt.Errorf("request failed with status code %d", resp.StatusCode)
	}

	if out != nil && resp.StatusCode != http.StatusNoContent {
		return json.NewDecoder(io.LimitReader(resp.Body, 256*1024)).Decode(out)
	}
	return nil
}

// GetSession fetches the authenticated Mundus Account session and linked providers.
func (c *Client) GetSession(ctx context.Context) (*AccountSession, error) {
	req, err := c.newRequest(ctx, http.MethodGet, "/api/v1/account/session", nil)
	if err != nil {
		return nil, err
	}
	var out AccountSession
	if err := c.doRequest(req, &out); err != nil {
		return nil, err
	}
	return &out, nil
}

// LinkLegacyHandle binds an existing legacy social @handle token onto the signed-in Mundus Account.
func (c *Client) LinkLegacyHandle(ctx context.Context, legacyToken string) (*LinkLegacyResponse, error) {
	req, err := c.newRequest(ctx, http.MethodPost, "/api/v1/account/link-legacy", map[string]string{
		"legacy_token": legacyToken,
	})
	if err != nil {
		return nil, err
	}
	var out LinkLegacyResponse
	if err := c.doRequest(req, &out); err != nil {
		return nil, err
	}
	return &out, nil
}

// ListIdentities returns all third-party OAuth identities linked to the current Mundus Account.
func (c *Client) ListIdentities(ctx context.Context) ([]LinkedProvider, error) {
	req, err := c.newRequest(ctx, http.MethodGet, "/api/v1/account/identities", nil)
	if err != nil {
		return nil, err
	}
	var out struct {
		Identities []LinkedProvider `json:"identities"`
	}
	if err := c.doRequest(req, &out); err != nil {
		return nil, err
	}
	return out.Identities, nil
}

// UnlinkIdentity removes a linked secondary OAuth provider from the Mundus Account.
func (c *Client) UnlinkIdentity(ctx context.Context, provider string) error {
	req, err := c.newRequest(ctx, http.MethodDelete, "/api/v1/account/identities/"+url.PathEscape(provider), nil)
	if err != nil {
		return err
	}
	return c.doRequest(req, nil)
}

// GetPreferences fetches the authenticated user's cloud-synced preferences.
func (c *Client) GetPreferences(ctx context.Context) (*AccountPreferences, error) {
	req, err := c.newRequest(ctx, http.MethodGet, "/api/v1/account/preferences", nil)
	if err != nil {
		return nil, err
	}
	var out AccountPreferences
	if err := c.doRequest(req, &out); err != nil {
		return nil, err
	}
	return &out, nil
}

// UpdatePreferences updates the authenticated user's cloud-synced preferences.
func (c *Client) UpdatePreferences(ctx context.Context, patch AccountPreferencesPatch) (*AccountPreferences, error) {
	req, err := c.newRequest(ctx, http.MethodPatch, "/api/v1/account/preferences", patch)
	if err != nil {
		return nil, err
	}
	var out AccountPreferences
	if err := c.doRequest(req, &out); err != nil {
		return nil, err
	}
	return &out, nil
}

// CreateLinkIntent creates a single-use browser redirect URL to link an additional OAuth provider.
func (c *Client) CreateLinkIntent(ctx context.Context, provider, redirectURI, state string) (string, error) {
	req, err := c.newRequest(ctx, http.MethodPost, "/api/v1/account/link-intent", map[string]string{
		"provider":     provider,
		"redirect_uri": redirectURI,
		"state":        state,
	})
	if err != nil {
		return "", err
	}
	var out struct {
		URL string `json:"url"`
	}
	if err := c.doRequest(req, &out); err != nil {
		return "", err
	}
	return out.URL, nil
}

// ExchangeDesktopCode exchanges a single-use loopback code for a Mundus Account Bearer token.
func (c *Client) ExchangeDesktopCode(ctx context.Context, code, redirectURI string) (*DesktopExchangeResponse, error) {
	req, err := c.newRequest(ctx, http.MethodPost, "/api/v1/account/desktop-exchange", map[string]string{
		"code":         code,
		"redirect_uri": redirectURI,
	})
	if err != nil {
		return nil, err
	}
	var out DesktopExchangeResponse
	if err := c.doRequest(req, &out); err != nil {
		return nil, err
	}
	return &out, nil
}

// SignOut revokes the current Better Auth session on the server.
func (c *Client) SignOut(ctx context.Context) error {
	req, err := c.newRequest(ctx, http.MethodPost, "/api/auth/sign-out", map[string]interface{}{})
	if err != nil {
		return err
	}
	return c.doRequest(req, nil)
}

// GetGoogleDriveToken fetches (and automatically refreshes server-side) an OAuth access token for Google Drive.
func (c *Client) GetGoogleDriveToken(ctx context.Context) (*GoogleDriveTokenResponse, error) {
	req, err := c.newRequest(ctx, http.MethodGet, "/api/v1/account/providers/google/token", nil)
	if err != nil {
		return nil, err
	}
	var out GoogleDriveTokenResponse
	if err := c.doRequest(req, &out); err != nil {
		return nil, err
	}
	return &out, nil
}

// GetOneDriveToken fetches (and automatically refreshes server-side) an OAuth access token for Microsoft OneDrive.
func (c *Client) GetOneDriveToken(ctx context.Context) (*OneDriveTokenResponse, error) {
	req, err := c.newRequest(ctx, http.MethodGet, "/api/v1/account/providers/microsoft/token", nil)
	if err != nil {
		return nil, err
	}
	var out OneDriveTokenResponse
	if err := c.doRequest(req, &out); err != nil {
		return nil, err
	}
	return &out, nil
}

// RequestDeviceCode starts an RFC 8628 device authorization flow for headless CLI login.
func (c *Client) RequestDeviceCode(ctx context.Context, clientID string) (*DeviceCodeResponse, error) {
	req, err := c.newRequest(ctx, http.MethodPost, "/api/auth/device/code", map[string]string{
		"client_id": clientID,
	})
	if err != nil {
		return nil, err
	}
	var out DeviceCodeResponse
	if err := c.doRequest(req, &out); err != nil {
		return nil, err
	}
	return &out, nil
}

// PollDeviceToken polls Better Auth's /api/auth/device/token endpoint once.
func (c *Client) PollDeviceToken(ctx context.Context, deviceCode, clientID string) (*DeviceTokenResponse, int, error) {
	req, err := c.newRequest(ctx, http.MethodPost, "/api/auth/device/token", map[string]string{
		"grant_type":  "urn:ietf:params:oauth:grant-type:device_code",
		"device_code": deviceCode,
		"client_id":   clientID,
	})
	if err != nil {
		return nil, 0, err
	}

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, 0, err
	}
	defer resp.Body.Close()

	raw, err := io.ReadAll(io.LimitReader(resp.Body, 64*1024))
	if err != nil {
		return nil, resp.StatusCode, err
	}

	var out DeviceTokenResponse
	if err := json.Unmarshal(raw, &out); err != nil {
		return nil, resp.StatusCode, fmt.Errorf("invalid device token response (status %d)", resp.StatusCode)
	}
	return &out, resp.StatusCode, nil
}
