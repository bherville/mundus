package account

import "context"

// LinkedProvider represents an external OAuth provider linked to a Mundus Account.
type LinkedProvider struct {
	Provider         string   `json:"provider"`
	AccountID        string   `json:"account_id"`
	Scopes           []string `json:"scopes"`
	LinkedAt         string   `json:"linked_at"`
	HasDriveScope    bool     `json:"has_drive_scope,omitempty"`
	HasOneDriveScope bool     `json:"has_onedrive_scope,omitempty"`
}

// GoogleDriveTokenResponse represents an OAuth access token for Google Drive scoped to the linked Google account.
type GoogleDriveTokenResponse struct {
	Provider      string `json:"provider"`
	AccessToken   string `json:"access_token"`
	ExpiresIn     int64  `json:"expires_in"`
	TokenType     string `json:"token_type"`
	Scope         string `json:"scope"`
	HasDriveScope bool   `json:"has_drive_scope"`
}

// OneDriveTokenResponse represents an OAuth access token for Microsoft OneDrive scoped to the linked Microsoft account.
type OneDriveTokenResponse struct {
	Provider         string `json:"provider"`
	AccessToken      string `json:"access_token"`
	ExpiresIn        int64  `json:"expires_in"`
	TokenType        string `json:"token_type"`
	Scope            string `json:"scope"`
	HasOneDriveScope bool   `json:"has_onedrive_scope"`
}

// AccountSession represents the authenticated Mundus Account profile and linked identities.
type AccountSession struct {
	UserID          string           `json:"user_id"`
	AuthUserID      string           `json:"auth_user_id"`
	Handle          string           `json:"handle"`
	DisplayName     string           `json:"display_name"`
	Email           string           `json:"email"`
	EmailVerified   bool             `json:"email_verified"`
	Image           string           `json:"image"`
	AuthMethod      string           `json:"auth_method"`
	LinkedProviders []LinkedProvider `json:"linked_providers"`
}

// DesktopExchangeResponse is returned when exchanging a loopback code for a Bearer token.
type DesktopExchangeResponse struct {
	Token   string         `json:"token"`
	Linked  bool           `json:"linked"`
	Account AccountSession `json:"account"`
}

// LinkLegacyResponse is returned after binding a legacy social @handle to a Mundus Account.
type LinkLegacyResponse struct {
	Success     bool   `json:"success"`
	UserID      string `json:"user_id"`
	Handle      string `json:"handle"`
	DisplayName string `json:"display_name"`
}

// DeviceCodeResponse mirrors the RFC 8628 response from Better Auth's device authorization endpoint.
type DeviceCodeResponse struct {
	DeviceCode              string `json:"device_code"`
	UserCode                string `json:"user_code"`
	VerificationURI         string `json:"verification_uri"`
	VerificationURIComplete string `json:"verification_uri_complete,omitempty"`
	ExpiresIn               int    `json:"expires_in"`
	Interval                int    `json:"interval"`
}

// DeviceTokenResponse is returned by /api/auth/device/token once the user approves the device.
type DeviceTokenResponse struct {
	AccessToken      string `json:"access_token"`
	TokenType        string `json:"token_type"`
	ExpiresIn        int    `json:"expires_in"`
	Error            string `json:"error,omitempty"`
	ErrorDescription string `json:"error_description,omitempty"`
}

// TokenProvider supplies a Bearer token for privacy-governed Mundus cloud APIs.
type TokenProvider interface {
	GetBearerToken(ctx context.Context) (string, error)
	IsSignedIn() bool
}

// VendorsPreferences holds synced Vendors Web timezone and clock format settings.
type VendorsPreferences struct {
	Timezone   string `json:"timezone,omitempty"`
	TimeFormat string `json:"timeFormat,omitempty"`
}

// AccountPreferencesMap holds namespaced cloud preferences for Mundus apps.
type AccountPreferencesMap struct {
	Vendors *VendorsPreferences    `json:"vendors,omitempty"`
	Desktop map[string]interface{} `json:"desktop,omitempty"`
}

// AccountPreferences represents the user's cloud-synced preferences from /api/v1/account/preferences.
type AccountPreferences struct {
	Timezone    string                `json:"timezone"`
	TimeFormat  string                `json:"time_format"`
	Preferences AccountPreferencesMap `json:"preferences"`
	UpdatedAt   int64                 `json:"updated_at,omitempty"`
}

// AccountPreferencesPatch represents partial updates sent to PATCH /api/v1/account/preferences.
type AccountPreferencesPatch struct {
	Timezone    string                 `json:"timezone,omitempty"`
	TimeFormat  string                 `json:"time_format,omitempty"`
	Preferences *AccountPreferencesMap `json:"preferences,omitempty"`
}
