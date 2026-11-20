package main

import (
	"net"
	"net/http"
	"strings"
	"testing"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/manager"
	"gitlab.com/bherville/mundus/libs/core/privacy"
	"gitlab.com/bherville/mundus/libs/core/social"
	"gitlab.com/bherville/mundus/libs/core/store"
)

func TestApp_GetVersion(t *testing.T) {
	app := &App{}
	version := app.GetVersion()
	if version == "" {
		t.Error("Expected non-empty version")
	}
}

func TestApp_GetAppChangelog(t *testing.T) {
	app := &App{}
	changelog, err := app.GetAppChangelog()
	if err != nil {
		t.Fatalf("Unexpected error: %v", err)
	}
	if !strings.Contains(changelog, "desktop-backend") && !strings.Contains(changelog, "##") {
		t.Errorf("Expected desktop changelog content, got: %q", changelog[:min(len(changelog), 100)])
	}
}

func min(a, b int) int {
	if a < b {
		return a
	}
	return b
}

type mockStore struct {
	cfg       store.Config
	installed []domain.Addon
}

func (m *mockStore) ListInstalled() ([]domain.Addon, error) {
	return m.installed, nil
}
func (m *mockStore) Install(metadata domain.AddonMetadata, archiveBytes []byte) error {
	return nil
}
func (m *mockStore) Remove(id string) error {
	return nil
}
func (m *mockStore) UpdateAddonMetadata(addon domain.Addon) error {
	return nil
}
func (m *mockStore) GetConfig() (store.Config, error) {
	return m.cfg, nil
}
func (m *mockStore) SaveConfig(cfg store.Config) error {
	m.cfg = cfg
	return nil
}
func (m *mockStore) GetActiveContext() string {
	return "Live"
}
func (m *mockStore) SetActiveContext(name string) error {
	return nil
}
func (m *mockStore) IsServiceEnabled(id privacy.ServiceID) bool {
	return m.cfg.IsServiceEnabled(id)
}

type mockProvider struct{}

func (m *mockProvider) Name() string { return "mock" }
func (m *mockProvider) GetProviders() []domain.ProviderInfo { return nil }
func (m *mockProvider) Search(query string, provider domain.ProviderInfo) ([]domain.AddonMetadata, error) {
	return nil, nil
}
func (m *mockProvider) GetAddon(id string) (domain.AddonMetadata, error) {
	return domain.AddonMetadata{}, nil
}
func (m *mockProvider) Download(id string) ([]byte, error) {
	return nil, nil
}
func (m *mockProvider) GetUpdates(installed []domain.Addon, onProgress func(current, total int, name string)) ([]domain.AddonMetadata, error) {
	return nil, nil
}
func (m *mockProvider) CheckUpdate(local domain.Addon) (*domain.AddonMetadata, error) {
	return nil, nil
}
func (m *mockProvider) GetChangeLog(id string) (string, error) {
	return "", nil
}
func (m *mockProvider) ClearCache() {}
func (m *mockProvider) GetCatalog(provider domain.ProviderInfo) ([]domain.AddonMetadata, error) {
	return nil, nil
}
func (m *mockProvider) GetCategories(provider domain.ProviderInfo) ([]domain.Category, error) {
	return nil, nil
}

func TestGetAddonShareLinks_DirectWhenShortenerDisabled(t *testing.T) {
	mock := &mockStore{
		cfg: store.Config{
			ShareShortenerEnabled: false,
		},
	}

	app := &App{
		storer: mock,
	}

	links, err := app.GetAddonShareLinks("1234")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	expectedWeb := "https://apps.bherville.com/mundus/s/a/1234"
	if links.Web != expectedWeb {
		t.Errorf("expected direct web link %q, got %q", expectedWeb, links.Web)
	}

	expectedURI := "mundus://install/1234"
	if links.URI != expectedURI {
		t.Errorf("expected URI %q, got %q", expectedURI, links.URI)
	}
}

func TestGetInstalledShareLinks_DirectWhenShortenerDisabled(t *testing.T) {
	mock := &mockStore{
		cfg: store.Config{
			ShareShortenerEnabled: false,
		},
		installed: []domain.Addon{
			{
				Metadata: domain.AddonMetadata{
					ID:   "100",
					Name: "Addon A",
				},
			},
			{
				Metadata: domain.AddonMetadata{
					ID:   "200",
					Name: "Addon B",
				},
			},
		},
	}

	addonMgr := manager.New(&mockProvider{}, mock)
	app := &App{
		storer: mock,
		addonm: addonMgr,
	}

	links, err := app.GetInstalledShareLinks()
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	if !strings.HasPrefix(links.Web, "https://apps.bherville.com/mundus/s/l?") {
		t.Errorf("expected direct web link starting with https://apps.bherville.com/mundus/s/l?, got %q", links.Web)
	}
	if !strings.Contains(links.Web, "ids=100%2C200") && !strings.Contains(links.Web, "ids=100,200") {
		t.Errorf("expected addon ids in query param, got %q", links.Web)
	}
	if !strings.HasPrefix(links.URI, "mundus://import?") {
		t.Errorf("expected URI starting with mundus://import?, got %q", links.URI)
	}
	if links.Count != 2 {
		t.Errorf("expected Count = 2, got %d", links.Count)
	}
}

func TestSocial_OptOutHonoredWhenDisabledOrNoToken(t *testing.T) {
	// Case 1: SocialEnabled is false
	mockDisabled := &mockStore{
		cfg: store.Config{
			SocialEnabled: false,
			SocialToken:   "some-token",
		},
	}
	appDisabled := &App{storer: mockDisabled}

	notifs, err := appDisabled.GetSocialNotifications()
	if err != nil || len(notifs) != 0 {
		t.Fatalf("expected empty notifications when SocialEnabled is false, got %v, err=%v", notifs, err)
	}

	friends, err := appDisabled.GetSocialFriends()
	if err != nil || len(friends.Friends) != 0 {
		t.Fatalf("expected empty friends when SocialEnabled is false, got %v, err=%v", friends, err)
	}

	results, err := appDisabled.SearchSocialUsers("alice")
	if err != nil || len(results) != 0 {
		t.Fatalf("expected empty search results when SocialEnabled is false, got %v, err=%v", results, err)
	}

	_, err = appDisabled.SendSocialShare("user1", "addon", "123", nil, "hello")
	if err == nil || !strings.Contains(err.Error(), "disabled in privacy settings") {
		t.Fatalf("expected error indicating social sharing is disabled, got %v", err)
	}

	// Case 2: SocialToken is empty
	mockNoToken := &mockStore{
		cfg: store.Config{
			SocialEnabled: true,
			SocialToken:   "",
		},
	}
	appNoToken := &App{storer: mockNoToken}

	notifs2, err := appNoToken.GetSocialNotifications()
	if err != nil || len(notifs2) != 0 {
		t.Fatalf("expected empty notifications when SocialToken is empty, got %v, err=%v", notifs2, err)
	}

	friends2, err := appNoToken.GetSocialFriends()
	if err != nil || len(friends2.Friends) != 0 {
		t.Fatalf("expected empty friends when SocialToken is empty, got %v, err=%v", friends2, err)
	}
}

func TestPrivacy_SaveSettingsLifecycleCleanup(t *testing.T) {
	mock := &mockStore{
		cfg: store.Config{
			SocialEnabled: true,
			SocialToken:   "dummy-token",
		},
	}
	app := &App{storer: mock}

	// Manually set a mock socials stream manager
	app.socials = social.NewStreamManager("dummy-token", func(e social.StreamEvent) {})

	// Save settings disabling social_sharing
	newCfg := mock.cfg
	newCfg.SocialEnabled = false
	if err := app.SaveSettings(newCfg); err != nil {
		t.Fatalf("SaveSettings failed: %v", err)
	}

	app.mu.Lock()
	socials := app.socials
	app.mu.Unlock()

	if socials != nil {
		t.Errorf("expected socials stream to be stopped and nil when social_sharing is disabled, got %v", socials)
	}
}

func TestPrivacy_GetPrivacyDefinitionsAndCheckService(t *testing.T) {
	mock := &mockStore{
		cfg: store.Config{
			ShareShortenerEnabled: true,
			AutoCheckUpdates:      false,
			SocialEnabled:         true,
		},
	}
	app := &App{storer: mock}

	defs := app.GetPrivacyDefinitions()
	if len(defs) != 6 {
		t.Fatalf("expected 6 definitions, got %d", len(defs))
	}

	if !app.CheckPrivacyService("share_shortener") {
		t.Errorf("expected share_shortener to be enabled")
	}
	if app.CheckPrivacyService("app_updates") {
		t.Errorf("expected app_updates to be disabled")
	}
	if !app.CheckService("social_sharing") {
		t.Errorf("expected CheckService alias to return true for social_sharing")
	}
}

func reserveEphemeralPort(t *testing.T) int {
	t.Helper()
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatalf("failed to reserve ephemeral port: %v", err)
	}
	port := ln.Addr().(*net.TCPAddr).Port
	_ = ln.Close()
	return port
}

func TestMCP_SaveSettingsLifecycleAndTokenPreservation(t *testing.T) {
	port := reserveEphemeralPort(t)
	mock := &mockStore{
		cfg: store.Config{
			MCPHTTPEnabled: false,
			MCPHTTPPort:    port,
		},
	}
	app := &App{storer: mock}
	app.setAddonManager(manager.New(&mockProvider{}, mock))
	t.Cleanup(app.stopMCPServer)

	// 1. Enable MCP HTTP server -> auto-generates token & starts loopback HTTP server
	cfg := mock.cfg
	cfg.MCPHTTPEnabled = true
	if err := app.SaveSettings(cfg); err != nil {
		t.Fatalf("SaveSettings failed: %v", err)
	}

	status := app.GetMCPStatus()
	if !status.Running {
		t.Fatalf("expected MCP server to be running, lastError=%q", status.LastError)
	}
	if status.Port != port {
		t.Errorf("expected port %d, got %d", port, status.Port)
	}
	firstToken := mock.cfg.MCPAuthToken
	if len(firstToken) < 32 {
		t.Fatalf("expected generated 32-byte hex token, got %q", firstToken)
	}

	// Verify /health responds 200 OK
	resp, err := http.Get("http://127.0.0.1:" + strings.TrimPrefix(strings.TrimSuffix(status.Endpoint, "/mcp"), "http://127.0.0.1:") + "/health")
	if err != nil {
		t.Fatalf("GET /health failed: %v", err)
	}
	_ = resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		t.Errorf("expected /health 200, got %d", resp.StatusCode)
	}

	// 2. Stale frontend SaveSettings with empty MCPAuthToken must NOT wipe backend token
	staleCfg := cfg
	staleCfg.MCPAuthToken = ""
	staleCfg.MCPAllowWrites = true
	if err := app.SaveSettings(staleCfg); err != nil {
		t.Fatalf("SaveSettings with stale empty token failed: %v", err)
	}
	if mock.cfg.MCPAuthToken != firstToken {
		t.Errorf("expected backend token %q to be preserved, got %q", firstToken, mock.cfg.MCPAuthToken)
	}
	if !app.GetMCPStatus().AllowWrites {
		t.Errorf("expected AllowWrites to update to true")
	}

	// 3. Disabling MCPHTTPEnabled shuts down the listener immediately
	disabledCfg := mock.cfg
	disabledCfg.MCPHTTPEnabled = false
	if err := app.SaveSettings(disabledCfg); err != nil {
		t.Fatalf("SaveSettings disable failed: %v", err)
	}
	if app.GetMCPStatus().Running {
		t.Errorf("expected MCP HTTP server to be stopped after disabling")
	}
}

func TestMCP_RegenerateTokenAndClientConfig(t *testing.T) {
	port := reserveEphemeralPort(t)
	mock := &mockStore{
		cfg: store.Config{
			MCPHTTPEnabled: true,
			MCPHTTPPort:    port,
			MCPAuthToken:   "initial-token",
			MCPAllowWrites: true,
		},
	}
	app := &App{storer: mock}
	app.setAddonManager(manager.New(&mockProvider{}, mock))
	t.Cleanup(app.stopMCPServer)

	newTok, err := app.RegenerateMCPToken()
	if err != nil {
		t.Fatalf("RegenerateMCPToken failed: %v", err)
	}
	if newTok == "" || newTok == "initial-token" {
		t.Errorf("expected rotated token, got %q", newTok)
	}
	if !app.GetMCPStatus().Running {
		t.Errorf("expected server to be running after RegenerateMCPToken")
	}

	httpCfg, err := app.GetMCPClientConfig("http")
	if err != nil {
		t.Fatalf("GetMCPClientConfig(http) failed: %v", err)
	}
	if !strings.Contains(httpCfg, newTok) {
		t.Errorf("expected http client config to contain rotated token:\n%s", httpCfg)
	}

	claudeCfg, err := app.GetMCPClientConfig("claude")
	if err != nil {
		t.Fatalf("GetMCPClientConfig(claude) failed: %v", err)
	}
	if !strings.Contains(claudeCfg, `"--allow-writes"`) || !strings.Contains(claudeCfg, `"Live"`) {
		t.Errorf("unexpected claude client config:\n%s", claudeCfg)
	}
}

func TestMCP_PortConflictIsNonTrapping(t *testing.T) {
	// Occupy a port to force a bind conflict
	occupant, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatalf("failed to open occupant listener: %v", err)
	}
	defer occupant.Close()
	busyPort := occupant.Addr().(*net.TCPAddr).Port

	mock := &mockStore{
		cfg: store.Config{
			MCPHTTPEnabled: false,
			MCPHTTPPort:    busyPort,
		},
	}
	app := &App{storer: mock}
	app.setAddonManager(manager.New(&mockProvider{}, mock))
	t.Cleanup(app.stopMCPServer)

	cfg := mock.cfg
	cfg.MCPHTTPEnabled = true
	cfg.Theme = "dark"
	if err := app.SaveSettings(cfg); err != nil {
		t.Fatalf("SaveSettings should not fail on MCP port conflict: %v", err)
	}
	if mock.cfg.Theme != "dark" {
		t.Errorf("expected other settings to persist even on MCP port conflict")
	}

	status := app.GetMCPStatus()
	if status.Running {
		t.Errorf("expected Running=false on port conflict")
	}
	if status.LastError == "" {
		t.Errorf("expected non-empty LastError on port conflict")
	}
}
