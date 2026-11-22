package social

import (
	"bytes"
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

// ErrUnauthorized indicates the user token is invalid, expired, or has been revoked.
var ErrUnauthorized = errors.New("unauthorized: social token invalid or revoked")

// Client is the HTTP client for communicating with the Mundus social backend.
type Client struct {
	httpClient     *http.Client
	baseURL        string
	token          string
	tokenProvider  func() string
	onUnauthorized func()
}

// NewClient creates a new social API client.
func NewClient(token string) *Client {
	baseURL := strings.TrimRight(buildconfig.GetSocialBaseURL(), "/")
	return &Client{
		httpClient: &http.Client{
			Timeout: 10 * time.Second,
		},
		baseURL: baseURL,
		token:   token,
	}
}

// SetOnUnauthorized registers a callback when an HTTP 401 Unauthorized response is encountered.
func (c *Client) SetOnUnauthorized(fn func()) {
	c.onUnauthorized = fn
}

// SetToken updates the client's bearer token.
func (c *Client) SetToken(token string) {
	c.token = token
}

// SetTokenProvider registers a dynamic token resolver (e.g., Mundus Account session token).
// When it returns a non-empty token, it takes precedence over the legacy static token.
func (c *Client) SetTokenProvider(fn func() string) {
	c.tokenProvider = fn
}

func (c *Client) activeToken() string {
	if c.tokenProvider != nil {
		if tok := c.tokenProvider(); tok != "" {
			return tok
		}
	}
	return c.token
}

// SetBaseURL overrides the base URL (useful for testing).
func (c *Client) SetBaseURL(baseURL string) {
	c.baseURL = strings.TrimRight(baseURL, "/")
}

// SetTransport sets the HTTP RoundTripper for the client's HTTP transport.
func (c *Client) SetTransport(rt http.RoundTripper) {
	if c.httpClient == nil {
		c.httpClient = &http.Client{
			Timeout: 10 * time.Second,
		}
	}
	c.httpClient.Transport = rt
}

// SetHTTPClient sets the client's underlying HTTP client.
func (c *Client) SetHTTPClient(client *http.Client) {
	c.httpClient = client
}

// RegisterProfileResponse represents the response returned when registering a new user profile.
type RegisterProfileResponse struct {
	User  UserProfile `json:"user"`
	Token string      `json:"token"`
}

func (c *Client) newRequest(method, endpoint string, body interface{}) (*http.Request, error) {
	var bodyReader io.Reader
	if body != nil {
		b, err := json.Marshal(body)
		if err != nil {
			return nil, err
		}
		bodyReader = bytes.NewReader(b)
	}

	relEndpoint := strings.TrimPrefix(endpoint, "/")
	// Canonical path uses /api/v1/... (or /v1/... if baseURL already includes /api)
	var fullURL string
	if strings.HasSuffix(c.baseURL, "/api") {
		if strings.HasPrefix(relEndpoint, "v1/") {
			fullURL = fmt.Sprintf("%s/%s", c.baseURL, relEndpoint)
		} else {
			fullURL = fmt.Sprintf("%s/v1/%s", c.baseURL, relEndpoint)
		}
	} else if strings.HasPrefix(relEndpoint, "api/") {
		fullURL = fmt.Sprintf("%s/%s", c.baseURL, relEndpoint)
	} else if strings.HasPrefix(relEndpoint, "v1/") {
		fullURL = fmt.Sprintf("%s/api/%s", c.baseURL, relEndpoint)
	} else {
		fullURL = fmt.Sprintf("%s/api/v1/%s", c.baseURL, relEndpoint)
	}

	req, err := http.NewRequest(method, fullURL, bodyReader)
	if err != nil {
		return nil, err
	}

	req.Header.Set("Accept", "application/json")
	req.Header.Set("X-Mundus-Client", "mundus-desktop")
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if tok := c.activeToken(); tok != "" {
		req.Header.Set("Authorization", "Bearer "+tok)
	}

	return req, nil
}

func (c *Client) doRequest(req *http.Request, out interface{}) error {
	resp, err := c.httpClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode == http.StatusTooManyRequests {
		return errors.New("rate limit exceeded, please try again in a moment")
	}

	if resp.StatusCode == http.StatusUnauthorized {
		if c.onUnauthorized != nil {
			c.onUnauthorized()
		}
		return ErrUnauthorized
	}

	if resp.StatusCode >= 400 {
		var errRes struct {
			Error string `json:"error"`
		}
		_ = json.NewDecoder(io.LimitReader(resp.Body, 8*1024)).Decode(&errRes)
		if errRes.Error != "" {
			return errors.New(errRes.Error)
		}
		return fmt.Errorf("request failed with status code %d", resp.StatusCode)
	}

	if out != nil && resp.StatusCode != http.StatusNoContent {
		return json.NewDecoder(io.LimitReader(resp.Body, 128*1024)).Decode(out)
	}

	return nil
}

// RegisterProfile registers a new user handle with optional email and privacy modes.
// extraModes optionally accepts discoverabilityMode (extraModes[0]) and sharingMode (extraModes[1]).
func (c *Client) RegisterProfile(handle, displayName, email, privacyMode string, extraModes ...string) (*RegisterProfileResponse, error) {
	discMode := privacyMode
	sharingMode := privacyMode
	if len(extraModes) > 0 && extraModes[0] != "" {
		discMode = extraModes[0]
	}
	if len(extraModes) > 1 && extraModes[1] != "" {
		sharingMode = extraModes[1]
	}
	if discMode == "" {
		discMode = "public"
	}
	if sharingMode == "" {
		sharingMode = "public"
	}
	if privacyMode == "" {
		privacyMode = sharingMode
	}

	reqBody := map[string]string{
		"handle":               handle,
		"display_name":         displayName,
		"email":                email,
		"privacy_mode":         privacyMode,
		"discoverability_mode": discMode,
		"sharing_mode":         sharingMode,
	}

	req, err := c.newRequest(http.MethodPost, "users/register", reqBody)
	if err != nil {
		return nil, err
	}

	var res RegisterProfileResponse
	if err := c.doRequest(req, &res); err != nil {
		return nil, err
	}

	c.token = res.Token
	return &res, nil
}

// GetMyProfile returns the authenticated user's profile.
func (c *Client) GetMyProfile() (*UserProfile, error) {
	req, err := c.newRequest(http.MethodGet, "users/me", nil)
	if err != nil {
		return nil, err
	}

	var profile UserProfile
	if err := c.doRequest(req, &profile); err != nil {
		return nil, err
	}

	return &profile, nil
}

// UpdateMyProfile updates the authenticated user's handle, display name, email, or privacy mode.
// extraModes optionally accepts discoverabilityMode (extraModes[0]) and sharingMode (extraModes[1]).
func (c *Client) UpdateMyProfile(handle, displayName, email, privacyMode string, extraModes ...string) (*UserProfile, error) {
	discMode := privacyMode
	sharingMode := privacyMode
	if len(extraModes) > 0 && extraModes[0] != "" {
		discMode = extraModes[0]
	}
	if len(extraModes) > 1 && extraModes[1] != "" {
		sharingMode = extraModes[1]
	}
	if discMode == "" {
		discMode = "public"
	}
	if sharingMode == "" {
		sharingMode = "public"
	}
	if privacyMode == "" {
		privacyMode = sharingMode
	}

	reqBody := map[string]string{
		"handle":               handle,
		"display_name":         displayName,
		"email":                email,
		"privacy_mode":         privacyMode,
		"discoverability_mode": discMode,
		"sharing_mode":         sharingMode,
	}

	req, err := c.newRequest(http.MethodPatch, "users/me", reqBody)
	if err != nil {
		return nil, err
	}

	var profile UserProfile
	if err := c.doRequest(req, &profile); err != nil {
		return nil, err
	}

	return &profile, nil
}

// SearchUsers discovers users by @handle, email, or user ID.
func (c *Client) SearchUsers(query string) ([]UserSearchResult, error) {
	cleanQuery := strings.TrimSpace(query)
	if cleanQuery == "" {
		return nil, nil
	}

	endpoint := fmt.Sprintf("users/search?q=%s", url.QueryEscape(cleanQuery))
	req, err := c.newRequest(http.MethodGet, endpoint, nil)
	if err != nil {
		return nil, err
	}

	var res struct {
		Users []UserSearchResult `json:"users"`
	}
	if err := c.doRequest(req, &res); err != nil {
		return nil, err
	}

	return res.Users, nil
}

// SendShare dispatches an addon or addon list to a recipient.
func (c *Client) SendShare(shareReq ShareRequest) (*SocialNotification, error) {
	req, err := c.newRequest(http.MethodPost, "social/share", shareReq)
	if err != nil {
		return nil, err
	}

	var notification SocialNotification
	if err := c.doRequest(req, &notification); err != nil {
		return nil, err
	}

	return &notification, nil
}

// GetNotifications returns all incoming shared items and notifications.
func (c *Client) GetNotifications() ([]SocialNotification, error) {
	req, err := c.newRequest(http.MethodGet, "social/notifications", nil)
	if err != nil {
		return nil, err
	}

	var res struct {
		Notifications []SocialNotification `json:"notifications"`
	}
	if err := c.doRequest(req, &res); err != nil {
		return nil, err
	}

	return res.Notifications, nil
}

// UpdateNotificationStatus updates the status of an inbox item ("read", "installed", "dismissed").
func (c *Client) UpdateNotificationStatus(id, status string) error {
	reqBody := map[string]string{"status": status}
	req, err := c.newRequest(http.MethodPatch, fmt.Sprintf("social/notifications/%s", url.PathEscape(id)), reqBody)
	if err != nil {
		return err
	}

	return c.doRequest(req, nil)
}

// DeleteNotification permanently removes a notification from the inbox.
func (c *Client) DeleteNotification(id string) error {
	req, err := c.newRequest(http.MethodDelete, fmt.Sprintf("social/notifications/%s", url.PathEscape(id)), nil)
	if err != nil {
		return err
	}

	return c.doRequest(req, nil)
}

// GetFriendsOverview returns friends, incoming/outgoing requests, and blocked users.
func (c *Client) GetFriendsOverview() (*FriendsOverview, error) {
	req, err := c.newRequest(http.MethodGet, "social/friends", nil)
	if err != nil {
		return nil, err
	}

	var overview FriendsOverview
	if err := c.doRequest(req, &overview); err != nil {
		return nil, err
	}

	return &overview, nil
}

// SendFriendRequest sends a friend request to a target user.
func (c *Client) SendFriendRequest(targetUserID string) error {
	reqBody := map[string]string{"user_id": targetUserID}
	req, err := c.newRequest(http.MethodPost, "social/friends/request", reqBody)
	if err != nil {
		return err
	}

	return c.doRequest(req, nil)
}

// RespondFriendRequest accepts or declines an incoming friend request.
func (c *Client) RespondFriendRequest(requesterID string, accept bool) error {
	reqBody := map[string]interface{}{
		"requester_id": requesterID,
		"accept":       accept,
	}
	req, err := c.newRequest(http.MethodPost, "social/friends/respond", reqBody)
	if err != nil {
		return err
	}

	return c.doRequest(req, nil)
}

// RemoveFriend unfriends an existing friend.
func (c *Client) RemoveFriend(friendID string) error {
	req, err := c.newRequest(http.MethodDelete, fmt.Sprintf("social/friends/%s", url.PathEscape(friendID)), nil)
	if err != nil {
		return err
	}

	return c.doRequest(req, nil)
}

// BlockUser blocks a user.
func (c *Client) BlockUser(targetUserID string) error {
	reqBody := map[string]string{"user_id": targetUserID}
	req, err := c.newRequest(http.MethodPost, "social/blocks", reqBody)
	if err != nil {
		return err
	}

	return c.doRequest(req, nil)
}

// UnblockUser removes a block on a user.
func (c *Client) UnblockUser(targetUserID string) error {
	req, err := c.newRequest(http.MethodDelete, fmt.Sprintf("social/blocks/%s", url.PathEscape(targetUserID)), nil)
	if err != nil {
		return err
	}

	return c.doRequest(req, nil)
}

// RequestAccountRecovery initiates account recovery by sending a 6-digit OTP code to the email address on file.
func (c *Client) RequestAccountRecovery(identifier string) error {
	reqBody := map[string]string{"identifier": identifier}
	req, err := c.newRequest(http.MethodPost, "users/recover/request", reqBody)
	if err != nil {
		return err
	}
	return c.doRequest(req, nil)
}

// VerifyAccountRecovery verifies the 6-digit OTP code and returns the recovered user profile along with a rotated bearer token.
func (c *Client) VerifyAccountRecovery(identifier, code string) (*RegisterProfileResponse, error) {
	reqBody := map[string]string{
		"identifier": identifier,
		"code":       code,
	}
	req, err := c.newRequest(http.MethodPost, "users/recover/verify", reqBody)
	if err != nil {
		return nil, err
	}
	var res RegisterProfileResponse
	if err := c.doRequest(req, &res); err != nil {
		return nil, err
	}
	return &res, nil
}

// RequestEmailVerification initiates email verification for the authenticated user by sending a 6-digit OTP code.
func (c *Client) RequestEmailVerification() error {
	req, err := c.newRequest(http.MethodPost, "users/verify-email/request", nil)
	if err != nil {
		return err
	}
	return c.doRequest(req, nil)
}

// ConfirmEmailVerification confirms email verification with the provided 6-digit code.
func (c *Client) ConfirmEmailVerification(code string) error {
	reqBody := map[string]string{"code": code}
	req, err := c.newRequest(http.MethodPost, "users/verify-email/confirm", reqBody)
	if err != nil {
		return err
	}
	return c.doRequest(req, nil)
}

// Logout revokes the current device session on the social backend.
func (c *Client) Logout() error {
	req, err := c.newRequest(http.MethodPost, "users/me/logout", map[string]interface{}{})
	if err != nil {
		return err
	}
	return c.doRequest(req, nil)
}

// RotateToken rotates the master bearer token for the authenticated user and invalidates all device sessions.
func (c *Client) RotateToken() (*RegisterProfileResponse, error) {
	req, err := c.newRequest(http.MethodPost, "users/me/rotate-token", map[string]interface{}{})
	if err != nil {
		return nil, err
	}
	var res RegisterProfileResponse
	if err := c.doRequest(req, &res); err != nil {
		return nil, err
	}
	if res.Token != "" {
		c.token = res.Token
	}
	return &res, nil
}
