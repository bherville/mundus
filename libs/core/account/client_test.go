package account

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"net/url"
	"sync/atomic"
	"testing"

	"gitlab.com/bherville/mundus/libs/core/privacy"
)

type mockPrivacyChecker struct {
	enabled bool
}

func (m mockPrivacyChecker) IsServiceEnabled(_ privacy.ServiceID) bool {
	return m.enabled
}

func TestClient_SessionAndLegacyLink(t *testing.T) {
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == http.MethodGet && r.URL.Path == "/api/v1/account/session":
			if r.Header.Get("Authorization") != "Bearer sess-123" {
				w.WriteHeader(http.StatusUnauthorized)
				return
			}
			_ = json.NewEncoder(w).Encode(AccountSession{
				UserID:      "u-1",
				AuthUserID:  "ba-1",
				Handle:      "tamriel_healer",
				DisplayName: "Tamriel Healer",
				Email:       "healer@example.com",
				AuthMethod:  "better_auth",
				LinkedProviders: []LinkedProvider{
					{Provider: "google", AccountID: "g-1", Scopes: []string{"email"}},
				},
			})
		case r.Method == http.MethodPost && r.URL.Path == "/api/v1/account/link-legacy":
			var body map[string]string
			_ = json.NewDecoder(r.Body).Decode(&body)
			if body["legacy_token"] != "legacy-tok" {
				w.WriteHeader(http.StatusNotFound)
				_ = json.NewEncoder(w).Encode(map[string]string{"error": "Invalid legacy social token"})
				return
			}
			_ = json.NewEncoder(w).Encode(LinkLegacyResponse{
				Success:     true,
				UserID:      "legacy-1",
				Handle:      "old_handle",
				DisplayName: "Old Hero",
			})
		case r.Method == http.MethodDelete && r.URL.Path == "/api/v1/account/identities/google":
			w.WriteHeader(http.StatusBadRequest)
			_ = json.NewEncoder(w).Encode(map[string]string{"error": "Cannot unlink your only remaining sign-in provider."})
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer ts.Close()

	c := NewClient("sess-123")
	c.SetBaseURL(ts.URL)

	sess, err := c.GetSession(context.Background())
	if err != nil {
		t.Fatalf("GetSession failed: %v", err)
	}
	if sess.Handle != "tamriel_healer" || len(sess.LinkedProviders) != 1 {
		t.Fatalf("unexpected session: %+v", sess)
	}

	linkResp, err := c.LinkLegacyHandle(context.Background(), "legacy-tok")
	if err != nil {
		t.Fatalf("LinkLegacyHandle failed: %v", err)
	}
	if linkResp.Handle != "old_handle" {
		t.Fatalf("expected old_handle, got %q", linkResp.Handle)
	}

	if err := c.UnlinkIdentity(context.Background(), "google"); err == nil {
		t.Fatal("expected error unlinking last remaining provider")
	}
}

func TestClient_PrivacyOptOutBlocksRequests(t *testing.T) {
	serverHit := false
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		serverHit = true
		w.WriteHeader(http.StatusOK)
	}))
	defer ts.Close()

	c := NewClient("tok")
	c.SetBaseURL(ts.URL)
	c.SetTransport(privacy.NewGuardedTransport(http.DefaultTransport, mockPrivacyChecker{enabled: false}, privacy.ServiceMundusAccount))

	_, err := c.GetSession(context.Background())
	if !errors.Is(err, privacy.ErrServiceOptedOut) {
		t.Fatalf("expected ErrServiceOptedOut, got %v", err)
	}
	if serverHit {
		t.Fatal("expected guarded transport to block request before hitting server")
	}
}

func TestLoginWithBrowser_LoopbackExchange(t *testing.T) {
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/api/v1/account/desktop-exchange" {
			w.WriteHeader(http.StatusNotFound)
			return
		}
		var body map[string]string
		_ = json.NewDecoder(r.Body).Decode(&body)
		if body["code"] != "code-xyz" {
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		_ = json.NewEncoder(w).Encode(DesktopExchangeResponse{
			Token: "new-bearer-tok",
			Account: AccountSession{
				UserID: "u-99",
				Handle: "loopback_user",
			},
		})
	}))
	defer ts.Close()

	c := NewClient("")
	c.SetBaseURL(ts.URL)
	c.SetDevicePollInterval(10)

	res, err := LoginWithBrowser(context.Background(), c, "google", func(startURL string) error {
		parsed, err := url.Parse(startURL)
		if err != nil {
			return err
		}
		redirectURI := parsed.Query().Get("redirect_uri")
		state := parsed.Query().Get("state")

		go func() {
			cb := redirectURI + "?code=code-xyz&state=" + url.QueryEscape(state)
			resp, err := (&http.Client{}).Get(cb)
			if err == nil {
				_ = resp.Body.Close()
			}
		}()
		return nil
	})
	if err != nil {
		t.Fatalf("LoginWithBrowser failed: %v", err)
	}
	if res.Token != "new-bearer-tok" || res.Account.Handle != "loopback_user" {
		t.Fatalf("unexpected exchange response: %+v", res)
	}
}

func TestLoginWithDeviceFlow(t *testing.T) {
	var polls int32
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/api/auth/device/code":
			_ = json.NewEncoder(w).Encode(DeviceCodeResponse{
				DeviceCode:      "dev-1",
				UserCode:        "ABCD-1234",
				VerificationURI: "https://apps.bherville.com/mundus/api/v1/account/device",
				ExpiresIn:       300,
				Interval:        0,
			})
		case "/api/auth/device/token":
			n := atomic.AddInt32(&polls, 1)
			if n == 1 {
				w.WriteHeader(http.StatusBadRequest)
				_ = json.NewEncoder(w).Encode(DeviceTokenResponse{Error: "authorization_pending"})
				return
			}
			_ = json.NewEncoder(w).Encode(DeviceTokenResponse{
				AccessToken: "cli-bearer-token",
				TokenType:   "Bearer",
				ExpiresIn:   3600,
			})
		case "/api/v1/account/session":
			_ = json.NewEncoder(w).Encode(AccountSession{
				UserID: "u-cli",
				Handle: "cli_adventurer",
			})
		}
	}))
	defer ts.Close()

	c := NewClient("")
	c.SetBaseURL(ts.URL)
	c.SetDevicePollInterval(10)

	prompted := false
	tok, sess, err := LoginWithDeviceFlow(context.Background(), c, "mundus-cli", func(dc DeviceCodeResponse) {
		if dc.UserCode == "ABCD-1234" {
			prompted = true
		}
	})
	if err != nil {
		t.Fatalf("LoginWithDeviceFlow failed: %v", err)
	}
	if !prompted || tok != "cli-bearer-token" || sess == nil || sess.Handle != "cli_adventurer" {
		t.Fatalf("unexpected device login result: prompted=%v tok=%q sess=%+v", prompted, tok, sess)
	}
}

func TestClient_GetGoogleDriveToken(t *testing.T) {
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/api/v1/account/providers/google/token" {
			w.WriteHeader(http.StatusNotFound)
			return
		}
		if r.Header.Get("Authorization") != "Bearer acc-tok" {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		_ = json.NewEncoder(w).Encode(GoogleDriveTokenResponse{
			Provider:      "google",
			AccessToken:   "ya29.drive-access",
			ExpiresIn:     3600,
			TokenType:     "Bearer",
			Scope:         "openid email profile https://www.googleapis.com/auth/drive.file",
			HasDriveScope: true,
		})
	}))
	defer ts.Close()

	c := NewClient("acc-tok")
	c.SetBaseURL(ts.URL)

	res, err := c.GetGoogleDriveToken(context.Background())
	if err != nil {
		t.Fatalf("GetGoogleDriveToken failed: %v", err)
	}
	if !res.HasDriveScope || res.AccessToken != "ya29.drive-access" {
		t.Fatalf("unexpected token response: %+v", res)
	}
}

func TestClient_GetOneDriveToken(t *testing.T) {
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/api/v1/account/providers/microsoft/token" {
			w.WriteHeader(http.StatusNotFound)
			return
		}
		if r.Header.Get("Authorization") != "Bearer acc-tok" {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		_ = json.NewEncoder(w).Encode(OneDriveTokenResponse{
			Provider:         "microsoft",
			AccessToken:      "ms-onedrive-access",
			ExpiresIn:        3600,
			TokenType:        "Bearer",
			Scope:            "openid profile email offline_access User.Read Files.ReadWrite",
			HasOneDriveScope: true,
		})
	}))
	defer ts.Close()

	c := NewClient("acc-tok")
	c.SetBaseURL(ts.URL)

	res, err := c.GetOneDriveToken(context.Background())
	if err != nil {
		t.Fatalf("GetOneDriveToken failed: %v", err)
	}
	if !res.HasOneDriveScope || res.AccessToken != "ms-onedrive-access" || res.Provider != "microsoft" {
		t.Fatalf("unexpected OneDrive token response: %+v", res)
	}
}

func TestClient_PreferencesGetAndUpdate(t *testing.T) {
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer acc-tok" {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		if r.URL.Path != "/api/v1/account/preferences" {
			w.WriteHeader(http.StatusNotFound)
			return
		}
		switch r.Method {
		case http.MethodGet:
			w.Header().Set("Content-Type", "application/json")
			_, _ = w.Write([]byte(`{"timezone":"UTC","time_format":"12h","preferences":{"vendors":{"timezone":"UTC","timeFormat":"12h"}},"updated_at":0}`))
		case http.MethodPatch:
			var patch AccountPreferencesPatch
			if err := json.NewDecoder(r.Body).Decode(&patch); err != nil {
				w.WriteHeader(http.StatusBadRequest)
				return
			}
			_ = json.NewEncoder(w).Encode(AccountPreferences{
				Timezone:   patch.Timezone,
				TimeFormat: patch.TimeFormat,
				Preferences: AccountPreferencesMap{
					Vendors: &VendorsPreferences{Timezone: patch.Timezone, TimeFormat: patch.TimeFormat},
				},
				UpdatedAt: 1763900000123,
			})
		default:
			w.WriteHeader(http.StatusMethodNotAllowed)
		}
	}))
	defer ts.Close()

	c := NewClient("acc-tok")
	c.SetBaseURL(ts.URL)

	prefs, err := c.GetPreferences(context.Background())
	if err != nil {
		t.Fatalf("GetPreferences failed: %v", err)
	}
	if prefs.Timezone != "UTC" || prefs.TimeFormat != "12h" || prefs.UpdatedAt != 0 {
		t.Fatalf("unexpected preferences: %+v", prefs)
	}

	updated, err := c.UpdatePreferences(context.Background(), AccountPreferencesPatch{
		Timezone:   "America/Chicago",
		TimeFormat: "24h",
	})
	if err != nil {
		t.Fatalf("UpdatePreferences failed: %v", err)
	}
	if updated.Timezone != "America/Chicago" || updated.TimeFormat != "24h" || updated.UpdatedAt != 1763900000123 {
		t.Fatalf("unexpected updated preferences: %+v", updated)
	}
}
