package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"gitlab.com/bherville/mundus/libs/core/account"
	"gitlab.com/bherville/mundus/libs/core/backup"
	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/export"
	"gitlab.com/bherville/mundus/libs/core/feedback"
	"gitlab.com/bherville/mundus/libs/core/manager"
	"gitlab.com/bherville/mundus/libs/core/privacy"
	"gitlab.com/bherville/mundus/libs/core/profile"
	"gitlab.com/bherville/mundus/libs/core/queue"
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
	if len(defs) != 9 {
		t.Fatalf("expected 9 definitions, got %d", len(defs))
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

func TestSaveSettings_PreservesBackendManagedScopeAndProfileFields(t *testing.T) {
	mock := &mockStore{
		cfg: store.Config{
			Theme:              "dark",
			LastSeenAppVersion: "0.60.0",
			HiddenScopes: []string{
				"char:NA Megaserver-OldChar1",
				"char:NA Megaserver-OldChar2",
			},
			CustomAccounts: []domain.AccountScope{
				{Key: "account:@Custom", Name: "@Custom", IsCustom: true},
			},
			ProfileLinks: map[string]string{
				"char:NA Megaserver-Main": "profile-1",
			},
			CharacterTags: map[string]domain.CharacterTags{
				"char:NA Megaserver-Main": {Tags: []string{"role:dps", "environment:pve"}, TagsMigrated: true},
			},
			AddonTags: map[string][]string{
				"BanditsUserInterface": {"essential", "environment:pvp"},
			},
			CharacterAutoSwitch: domain.CharacterAutoSwitchConfig{
				Enabled:               true,
				MigratedToProfileTags: true,
			},
		},
	}
	app := &App{storer: mock}

	// Simulate frontend SaveSettings (e.g., updating LastSeenAppVersion after an app update)
	// sending empty/stale HiddenScopes, CustomAccounts, ProfileLinks, CharacterTags, and CharacterAutoSwitch.
	staleFrontendCfg := store.Config{
		Theme:              "dark",
		LastSeenAppVersion: "0.60.1",
	}
	if err := app.SaveSettings(staleFrontendCfg); err != nil {
		t.Fatalf("SaveSettings failed: %v", err)
	}

	got, err := app.GetSettings()
	if err != nil {
		t.Fatalf("GetSettings failed: %v", err)
	}
	if got.LastSeenAppVersion != "0.60.1" {
		t.Errorf("expected LastSeenAppVersion to update to 0.60.1, got %q", got.LastSeenAppVersion)
	}
	if len(got.HiddenScopes) != 2 || got.HiddenScopes[0] != "char:NA Megaserver-OldChar1" || got.HiddenScopes[1] != "char:NA Megaserver-OldChar2" {
		t.Errorf("expected HiddenScopes to be preserved across SaveSettings, got %v", got.HiddenScopes)
	}
	if len(got.CustomAccounts) != 1 || got.CustomAccounts[0].Key != "account:@Custom" {
		t.Errorf("expected CustomAccounts to be preserved across SaveSettings, got %+v", got.CustomAccounts)
	}
	if got.ProfileLinks["char:NA Megaserver-Main"] != "profile-1" {
		t.Errorf("expected ProfileLinks to be preserved across SaveSettings, got %+v", got.ProfileLinks)
	}
	if len(got.CharacterTags["char:NA Megaserver-Main"].Tags) != 2 || !got.CharacterTags["char:NA Megaserver-Main"].TagsMigrated {
		t.Errorf("expected CharacterTags to be preserved across SaveSettings, got %+v", got.CharacterTags)
	}
	if len(got.AddonTags["BanditsUserInterface"]) != 2 {
		t.Errorf("expected AddonTags to be preserved across SaveSettings, got %+v", got.AddonTags)
	}
	if !got.CharacterAutoSwitch.Enabled || !got.CharacterAutoSwitch.MigratedToProfileTags {
		t.Errorf("expected CharacterAutoSwitch to be preserved across SaveSettings, got %+v", got.CharacterAutoSwitch)
	}
}

func TestCharacters_AppMethods(t *testing.T) {
	tmp := t.TempDir()
	liveDir := filepath.Join(tmp, "live")
	addonsDir := filepath.Join(liveDir, "AddOns")
	svDir := filepath.Join(liveDir, "SavedVariables")
	if err := os.MkdirAll(filepath.Join(addonsDir, "MundusAdvisor"), 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(svDir, 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(liveDir, "AddOnSettings.txt"), []byte("#NA Megaserver-TestHero\n"), 0644); err != nil {
		t.Fatal(err)
	}
	svLua := `MundusAdvisor_SavedVars = {
	["modules"] = {
		["characters"] = {
			["enabled"] = true,
			["data"] = {
				["portraitCaptureMode"] = "login",
				["accounts"] = {
					["@Tester"] = {
						["characters"] = {
							["12345678"] = {
								["id"] = "12345678",
								["name"] = "TestHero",
								["level"] = 50,
								["race"] = { ["id"] = 4, ["name"] = "Dark Elf" },
								["gender"] = 1,
								["class"] = { ["id"] = 3, ["name"] = "Nightblade" },
							},
						},
					},
				},
			},
		},
	},
}`
	if err := os.WriteFile(filepath.Join(svDir, "MundusAdvisor.lua"), []byte(svLua), 0644); err != nil {
		t.Fatal(err)
	}

	mock := &mockStore{
		cfg: store.Config{
			AddonPath:          addonsDir,
			SavedVariablesPath: svDir,
			DefaultContext:     "Live",
			Contexts:           map[string]store.Context{"Live": {Name: "Live", AddonPath: addonsDir, SavedVariablesPath: svDir}},
		},
	}
	app := &App{
		storer: mock,
		addonm: manager.New(&mockProvider{}, mock),
	}

	chars, err := app.GetCharacters()
	if err != nil {
		t.Fatalf("GetCharacters failed: %v", err)
	}
	if len(chars) != 1 || chars[0].Name != "TestHero" || chars[0].Race.Slug != "dunmer" {
		t.Fatalf("unexpected GetCharacters result: %+v", chars)
	}

	got, err := app.GetCharacter(chars[0].Key)
	if err != nil || got.Class.Name != "Nightblade" {
		t.Fatalf("GetCharacter failed: %+v err=%v", got, err)
	}

	status, err := app.GetCharacterShowcaseStatus()
	if err != nil || !status.AdvisorInstalled || !status.CharactersModuleDetected || status.Capture.AddonCaptureMode != "login" {
		t.Fatalf("unexpected GetCharacterShowcaseStatus: %+v err=%v", status, err)
	}

	autoCfg, err := app.GetCharacterAutoSwitchConfig()
	if err != nil || autoCfg.Enabled {
		t.Fatalf("expected auto-switch disabled by default, got %+v err=%v", autoCfg, err)
	}

	savedAutoCfg, err := app.SetCharacterAutoSwitchConfig(domain.CharacterAutoSwitchConfig{
		Enabled: true,
	})
	if err != nil || !savedAutoCfg.Enabled {
		t.Fatalf("SetCharacterAutoSwitchConfig failed: %+v err=%v", savedAutoCfg, err)
	}

	tagRes, err := app.SetCharacterTags(chars[0].Key, []string{"role: DPS", "env:PvE", "trial-ready"})
	if err != nil || tagRes.Character.Role != "dps" || tagRes.Character.Environment != "pve" || len(tagRes.Character.Tags) != 3 {
		t.Fatalf("SetCharacterTags failed: %+v err=%v", tagRes, err)
	}
}

func TestProfileAndAddonTagging_AppRPCs(t *testing.T) {
	tmp := t.TempDir()
	t.Setenv("HOME", tmp)
	t.Setenv("USERPROFILE", tmp)

	liveDir := filepath.Join(tmp, "live")
	addonsDir := filepath.Join(liveDir, "AddOns")
	if err := os.MkdirAll(addonsDir, 0755); err != nil {
		t.Fatal(err)
	}
	_ = os.WriteFile(filepath.Join(liveDir, "AddOnSettings.txt"), []byte("#Version 101038\n#AddOnsEnabled 1\n#Default\nBanditsUI 1\n"), 0644)

	mock := &mockStore{
		cfg: store.Config{
			AddonPath: addonsDir,
			CharacterTags: map[string]domain.CharacterTags{
				"char:NA Megaserver-TankMain": {Tags: []string{"role:tank", "environment:pve"}, TagsMigrated: true},
			},
		},
		installed: []domain.Addon{
			{
				InstalledPath: filepath.Join(addonsDir, "BanditsUI"),
				Metadata:      domain.AddonMetadata{ID: "1", Name: "BanditsUI", Category: "Combat"},
			},
		},
	}

	pm := profile.NewManager(mock)
	if err := pm.SaveProfile("Tank Raid"); err != nil {
		t.Fatal(err)
	}
	profs, _ := pm.ListProfiles()
	pID := profs[0].ID

	app := &App{
		storer:   mock,
		profilem: pm,
		addonm:   manager.New(&mockProvider{}, mock),
	}

	updatedProf, err := app.SetProfileAutoLinkTags(pID, []string{"role:tank", "environment:pve"}, "all", false)
	if err != nil || len(updatedProf.AutoLinkedChars) != 1 {
		t.Fatalf("SetProfileAutoLinkTags failed: %+v err=%v", updatedProf, err)
	}

	links, err := app.GetEffectiveProfileLinks()
	if err != nil || links["char:NA Megaserver-TankMain"].ProfileID != pID {
		t.Fatalf("GetEffectiveProfileLinks failed: %+v err=%v", links, err)
	}

	rulesProf, err := app.SetProfileAddonTagRules(pID, []profile.AddonTagRule{
		{Tags: []string{"essential"}, MatchMode: "all", Action: "enable"},
	}, false)
	if err != nil || len(rulesProf.AddonTagRules) != 1 {
		t.Fatalf("SetProfileAddonTagRules failed: %+v err=%v", rulesProf, err)
	}

	addonTagRes, err := app.SetAddonTags("BanditsUI", []string{"essential"}, false)
	if err != nil || len(addonTagRes.AffectedProfiles) != 1 {
		t.Fatalf("SetAddonTags failed: %+v err=%v", addonTagRes, err)
	}

	toggled, err := app.SetAddonsEnabledByTagForScope("essential", false, "", true)
	if err != nil || len(toggled) != 1 || toggled[0] != "BanditsUI" {
		t.Fatalf("SetAddonsEnabledByTagForScope failed: %+v err=%v", toggled, err)
	}
}

func TestFeedback_DefaultsPreviewAndSubmit(t *testing.T) {
	mock := &mockStore{
		cfg: store.Config{
			FeedbackEnabled:      true,
			FeedbackMetadataMode: "version_only",
			SocialHandle:         "vestige",
		},
	}

	var received feedback.TicketRequest
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if err := json.NewDecoder(r.Body).Decode(&received); err != nil {
			t.Fatalf("decode failed: %v", err)
		}
		w.WriteHeader(http.StatusCreated)
		_ = json.NewEncoder(w).Encode(feedback.SubmitResponse{
			IssueIID: 201,
			IssueURL: "https://gitlab.com/bherville/apps/mundus/-/issues/201",
			Title:    "[Bug Report] Update button frozen",
		})
	}))
	defer server.Close()

	fc := feedback.NewClient()
	fc.SetBaseURL(server.URL)
	fc.SetTransport(privacy.NewGuardedTransport(http.DefaultTransport, mock, privacy.ServiceFeedback))

	app := &App{
		storer:    mock,
		feedbackc: fc,
	}

	defaults, err := app.GetFeedbackDefaults()
	if err != nil {
		t.Fatalf("GetFeedbackDefaults failed: %v", err)
	}
	if defaults.AppVersion == "" || defaults.SubmittedAtISO == "" || defaults.SubmittedAtLocal == "" {
		t.Fatalf("expected non-empty version and timestamps, got %+v", defaults)
	}
	if !defaults.IncludeVersionInfo || defaults.IncludeSystemInfo || defaults.IncludeDiagnostics {
		t.Errorf("expected version_only defaults (true, false, false), got (%v, %v, %v)",
			defaults.IncludeVersionInfo, defaults.IncludeSystemInfo, defaults.IncludeDiagnostics)
	}
	if defaults.ContactHandle != "vestige" {
		t.Errorf("expected contact handle 'vestige', got %q", defaults.ContactHandle)
	}

	// Preview with system info disabled
	preview, err := app.PreviewFeedbackTicket(feedback.TicketRequest{
		Category:           feedback.CategoryBug,
		Title:              "Update button frozen",
		Description:        "Clicking update all addons hangs after 3rd download.",
		IncludeVersionInfo: true,
		IncludeSystemInfo:  false,
		IncludeDiagnostics: false,
	})
	if err != nil {
		t.Fatalf("PreviewFeedbackTicket failed: %v", err)
	}
	if preview.OS != "" || preview.Arch != "" {
		t.Errorf("expected OS/Arch omitted in preview when IncludeSystemInfo=false, got %s/%s", preview.OS, preview.Arch)
	}
	if !strings.Contains(preview.FormattedMarkdown, defaults.AppVersion) {
		t.Errorf("expected version %q in preview markdown", defaults.AppVersion)
	}

	// Submit succeeds when enabled
	resp, err := app.SubmitFeedbackTicket(feedback.TicketRequest{
		Category:           feedback.CategoryBug,
		Title:              "Update button frozen",
		Description:        "Clicking update all addons hangs after 3rd download.",
		IncludeVersionInfo: true,
		IncludeSystemInfo:  false,
		IncludeDiagnostics: false,
	})
	if err != nil {
		t.Fatalf("SubmitFeedbackTicket failed: %v", err)
	}
	if resp.IssueIID != 201 {
		t.Errorf("expected IssueIID 201, got %d", resp.IssueIID)
	}
	if received.AppVersion == "" || received.OS != "" || received.Arch != "" {
		t.Errorf("expected version included and OS/Arch stripped on submit, got %+v", received)
	}

	// Opt-out blocks submission
	mock.cfg.FeedbackEnabled = false
	_, err = app.SubmitFeedbackTicket(feedback.TicketRequest{
		Category:    feedback.CategoryBug,
		Title:       "Blocked request",
		Description: "Should fail when feedback_enabled is false.",
	})
	if err == nil || !strings.Contains(err.Error(), "disabled in privacy settings") {
		t.Errorf("expected privacy opt-out error, got %v", err)
	}
}

func TestApp_RuntimePerformanceRPCs(t *testing.T) {
	tmpDir := t.TempDir()
	addonsDir := filepath.Join(tmpDir, "AddOns")
	svDir := filepath.Join(tmpDir, "SavedVariables")
	if err := os.MkdirAll(addonsDir, 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(svDir, 0755); err != nil {
		t.Fatal(err)
	}

	profilerLua := `
MundusProfiler_SavedVars = {
    ["LastLoadTimes"] = { ["LootDrop"] = 55 },
    ["Runtime"] = {
        ["Settings"] = { ["continuous"] = true, ["spikeThresholdMs"] = 45, ["maxStoredSpikes"] = 200, ["trendIntervalSec"] = 60 },
        ["Addons"] = {
            ["LootDrop"] = {
                ["addon"] = "LootDrop",
                ["totalMs"] = 320.0,
                ["callCount"] = 8,
                ["maxMs"] = 260.0,
                ["spikeCount"] = 1,
                ["lastSeenAt"] = 1700000100,
                ["events"] = {
                    ["EVENT_LOOT_RECEIVED"] = { ["eventName"] = "EVENT_LOOT_RECEIVED", ["sourceType"] = "event", ["totalMs"] = 320.0, ["callCount"] = 8, ["maxMs"] = 260.0, ["spikeCount"] = 1 },
                },
            },
        },
        ["Spikes"] = {
            [1] = {
                ["timestamp"] = 1700000100,
                ["gameTimeMs"] = 4200,
                ["frameMs"] = 310.0,
                ["attributedMs"] = 260.0,
                ["unattributedMs"] = 50.0,
                ["gcDeltaKb"] = 128.0,
                ["memoryKb"] = 4096.0,
                ["zone"] = "Auridon",
                ["inCombat"] = false,
                ["contributors"] = {
                    [1] = { ["addon"] = "LootDrop", ["sourceType"] = "event", ["eventName"] = "EVENT_LOOT_RECEIVED", ["durationMs"] = 260.0, ["calls"] = 1 },
                },
            },
        },
    },
}
`
	if err := os.WriteFile(filepath.Join(svDir, "!MundusProfiler.lua"), []byte(profilerLua), 0644); err != nil {
		t.Fatal(err)
	}

	mock := &mockStore{
		cfg: store.Config{
			AddonPath:          addonsDir,
			SavedVariablesPath: svDir,
			DefaultContext:     "Live",
			Contexts:           map[string]store.Context{"Live": {Name: "Live", AddonPath: addonsDir, SavedVariablesPath: svDir}},
		},
	}
	app := &App{
		storer: mock,
		addonm: manager.New(&mockProvider{}, mock),
	}

	perf, err := app.GetRuntimePerformance()
	if err != nil {
		t.Fatalf("GetRuntimePerformance failed: %v", err)
	}
	if perf.TotalSpikes != 1 || perf.WorstSpikeMs != 310.0 || perf.TopCulpritAddon != "LootDrop" {
		t.Fatalf("unexpected GetRuntimePerformance result: %+v", perf)
	}

	if err := app.ClearRuntimePerformance(); err != nil {
		t.Fatalf("ClearRuntimePerformance failed: %v", err)
	}

	after, err := app.GetRuntimePerformance()
	if err != nil {
		t.Fatalf("GetRuntimePerformance after clear failed: %v", err)
	}
	if after.TotalSpikes != 0 || !after.Settings.Continuous || after.Settings.SpikeThresholdMs != 45 {
		t.Fatalf("expected cleared runtime data with preserved settings, got %+v", after)
	}
}

func TestApp_MundusAccountLifecycleAndPrivacy(t *testing.T) {
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == http.MethodPost && r.URL.Path == "/api/v1/account/desktop-exchange":
			_ = json.NewEncoder(w).Encode(account.DesktopExchangeResponse{
				Token: "acct-token-1",
				Account: account.AccountSession{
					UserID:      "u-acc-1",
					AuthUserID:  "ba-acc-1",
					Handle:      "cyrodiil_warden",
					DisplayName: "Cyrodiil Warden",
					Email:       "warden@example.com",
					AuthMethod:  "better_auth",
					LinkedProviders: []account.LinkedProvider{
						{Provider: "google", AccountID: "g-1", Scopes: []string{"email"}},
					},
				},
			})
		case r.Method == http.MethodGet && r.URL.Path == "/api/v1/account/session":
			_ = json.NewEncoder(w).Encode(account.AccountSession{
				UserID:      "u-legacy-1",
				AuthUserID:  "ba-acc-1",
				Handle:      "legacy_warden",
				DisplayName: "Legacy Warden",
				Email:       "warden@example.com",
				AuthMethod:  "better_auth",
				LinkedProviders: []account.LinkedProvider{
					{Provider: "google", AccountID: "g-1", Scopes: []string{"email"}},
				},
			})
		case r.Method == http.MethodPost && r.URL.Path == "/api/v1/account/link-legacy":
			_ = json.NewEncoder(w).Encode(account.LinkLegacyResponse{
				Success:     true,
				UserID:      "u-legacy-1",
				Handle:      "legacy_warden",
				DisplayName: "Legacy Warden",
			})
		case r.Method == http.MethodPost && r.URL.Path == "/api/auth/sign-out":
			w.WriteHeader(http.StatusOK)
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer ts.Close()

	mock := &mockStore{
		cfg: store.Config{
			MundusAccountEnabled: false,
			SocialToken:          "legacy-social-tok",
		},
	}

	app := &App{
		storer: mock,
	}
	app.accountc = account.NewClient("")
	app.accountc.SetBaseURL(ts.URL)
	app.accountc.SetTransport(privacy.NewGuardedTransport(http.DefaultTransport, mock, privacy.ServiceMundusAccount))
	app.openURLFunc = func(startURL string) error {
		parsed, err := url.Parse(startURL)
		if err != nil {
			return err
		}
		cb := parsed.Query().Get("redirect_uri") + "?code=ok-code&state=" + url.QueryEscape(parsed.Query().Get("state"))
		go func() {
			resp, err := (&http.Client{}).Get(cb)
			if err == nil {
				_ = resp.Body.Close()
			}
		}()
		return nil
	}

	// 1. Disabled in Privacy Settings -> blocked
	if _, err := app.GetAccountStatus(); err == nil {
		t.Fatal("expected GetAccountStatus to fail when mundus_account is disabled")
	}
	if _, err := app.StartAccountLogin("google"); err == nil {
		t.Fatal("expected StartAccountLogin to fail when mundus_account is disabled")
	}

	// 2. Enable in Privacy Settings -> login succeeds and persists config
	mock.cfg.MundusAccountEnabled = true
	sess, err := app.StartAccountLogin("google")
	if err != nil {
		t.Fatalf("StartAccountLogin failed: %v", err)
	}
	if sess.Handle != "cyrodiil_warden" || mock.cfg.AccountSessionToken != "acct-token-1" {
		t.Fatalf("unexpected login result: sess=%+v cfgToken=%q", sess, mock.cfg.AccountSessionToken)
	}

	// 3. Link legacy handle updates config handle
	linkRes, err := app.LinkLegacySocialHandle()
	if err != nil {
		t.Fatalf("LinkLegacySocialHandle failed: %v", err)
	}
	if linkRes.Handle != "legacy_warden" || mock.cfg.AccountHandle != "legacy_warden" || mock.cfg.SocialHandle != "legacy_warden" {
		t.Fatalf("unexpected legacy link state: linkRes=%+v cfg=%+v", linkRes, mock.cfg)
	}

	// 4. SignOut clears local account state
	if err := app.SignOutAccount(); err != nil {
		t.Fatalf("SignOutAccount failed: %v", err)
	}
	if mock.cfg.AccountSessionToken != "" || mock.cfg.AccountHandle != "" {
		t.Fatalf("expected account credentials cleared after SignOutAccount, got %+v", mock.cfg)
	}
}

func TestApp_CancelAccountAuth_UnblocksInFlightFlow(t *testing.T) {
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost && r.URL.Path == "/api/v1/account/link-intent" {
			_ = json.NewEncoder(w).Encode(map[string]string{
				"url": "https://accounts.google.com/o/oauth2/auth",
			})
			return
		}
		w.WriteHeader(http.StatusNotFound)
	}))
	defer ts.Close()

	mock := &mockStore{
		cfg: store.Config{
			MundusAccountEnabled: true,
			AccountSessionToken:  "acct-token-1",
		},
	}

	app := NewApp("")
	app.ctx = context.Background()
	app.storer = mock
	app.accountc = account.NewClient("acct-token-1")
	app.accountc.SetBaseURL(ts.URL)

	browserOpened := make(chan struct{}, 1)
	app.openURLFunc = func(string) error {
		select {
		case browserOpened <- struct{}{}:
		default:
		}
		return nil
	}

	errCh := make(chan error, 1)
	go func() {
		_, err := app.StartProviderLink("google")
		errCh <- err
	}()

	select {
	case <-browserOpened:
	case err := <-errCh:
		t.Fatalf("StartProviderLink returned before opening browser: %v", err)
	case <-time.After(2 * time.Second):
		t.Fatal("timed out waiting for browser trigger")
	}

	app.CancelAccountAuth()

	select {
	case err := <-errCh:
		if !errors.Is(err, context.Canceled) {
			t.Fatalf("expected context.Canceled after CancelAccountAuth, got %v", err)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("timed out waiting for StartProviderLink to unblock after CancelAccountAuth")
	}

	// Verify beginAccountAuthContext preempts an older active context.
	ctx1, cleanup1 := app.beginAccountAuthContext()
	defer cleanup1()
	ctx2, cleanup2 := app.beginAccountAuthContext()
	defer cleanup2()

	if ctx1.Err() != context.Canceled {
		t.Fatalf("expected first auth context to be cancelled by second, got %v", ctx1.Err())
	}
	if ctx2.Err() != nil {
		t.Fatalf("expected second auth context to remain active, got %v", ctx2.Err())
	}
}

func TestApp_AccountPreferences_NumericUpdatedAt(t *testing.T) {
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/api/v1/account/preferences" {
			w.WriteHeader(http.StatusNotFound)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		switch r.Method {
		case http.MethodGet:
			_, _ = w.Write([]byte(`{"timezone":"UTC","time_format":"12h","preferences":{"vendors":{"timezone":"UTC","timeFormat":"12h"}},"updated_at":1763900000000}`))
		case http.MethodPatch:
			var patch account.AccountPreferencesPatch
			if err := json.NewDecoder(r.Body).Decode(&patch); err != nil {
				w.WriteHeader(http.StatusBadRequest)
				return
			}
			_, _ = fmt.Fprintf(w, `{"timezone":%q,"time_format":%q,"preferences":{"vendors":{"timezone":%q,"timeFormat":%q}},"updated_at":1763900000456}`,
				patch.Timezone, patch.TimeFormat, patch.Timezone, patch.TimeFormat)
		default:
			w.WriteHeader(http.StatusMethodNotAllowed)
		}
	}))
	defer ts.Close()

	mock := &mockStore{
		cfg: store.Config{
			MundusAccountEnabled: true,
			AccountSessionToken:  "acct-token-prefs",
		},
	}

	app := NewApp("")
	app.ctx = context.Background()
	app.storer = mock
	app.accountc = account.NewClient("acct-token-prefs")
	app.accountc.SetBaseURL(ts.URL)

	prefs, err := app.GetAccountPreferences()
	if err != nil {
		t.Fatalf("GetAccountPreferences failed: %v", err)
	}
	if prefs.Timezone != "UTC" || prefs.TimeFormat != "12h" || prefs.UpdatedAt != 1763900000000 {
		t.Fatalf("unexpected GetAccountPreferences result: %+v", prefs)
	}

	updated, err := app.UpdateAccountPreferences("America/Chicago", "24h")
	if err != nil {
		t.Fatalf("UpdateAccountPreferences failed: %v", err)
	}
	if updated.Timezone != "America/Chicago" || updated.TimeFormat != "24h" || updated.UpdatedAt != 1763900000456 {
		t.Fatalf("unexpected UpdateAccountPreferences result: %+v", updated)
	}
}

func TestApp_SaveSettingsPreservesSyncAndVaultFields(t *testing.T) {
	st := &mockStore{
		cfg: store.Config{
			BackupVaultKey:       "deadbeefvaultkey",
			BackupEnvelopeHeader: `{"version":1}`,
			SyncDeviceID:         "dev-1",
			SyncDeviceName:       "Desktop",
			LastSyncedRevision:   map[string]int64{"Live": 4},
			LastSyncedHash:       map[string]string{"Live": "abc123"},
			CloudDestinations: []store.CloudDestination{
				{ID: "gd-1", Provider: "gdrive", Enabled: true, OAuthToken: `{"access_token":"tok"}`},
			},
		},
	}
	app := &App{storer: st}

	// Simulate frontend saving settings without backend-managed sync/vault fields
	err := app.SaveSettings(store.Config{
		Theme:               "dark",
		CloudBackupsEnabled: true,
	})
	if err != nil {
		t.Fatalf("SaveSettings failed: %v", err)
	}

	got, _ := st.GetConfig()
	if got.BackupVaultKey != "deadbeefvaultkey" {
		t.Errorf("expected BackupVaultKey preserved, got %q", got.BackupVaultKey)
	}
	if got.LastSyncedRevision["Live"] != 4 {
		t.Errorf("expected LastSyncedRevision[Live] == 4 preserved, got %d", got.LastSyncedRevision["Live"])
	}
	if len(got.CloudDestinations) != 1 || got.CloudDestinations[0].OAuthToken == "" {
		t.Errorf("expected CloudDestinations OAuthToken preserved when omitted in SaveSettings")
	}
}

func TestApp_EncryptionAndSocialLogoutRPCs(t *testing.T) {
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"success":true}`))
	}))
	defer ts.Close()

	st := &mockStore{
		cfg: store.Config{
			SocialEnabled: true,
			SocialHandle:  "dragonborn",
			SocialToken:   "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
			CloudDestinations: []store.CloudDestination{
				{ID: "gd-1", Provider: "gdrive", Enabled: true, UseAccount: true, OAuthToken: `{"access_token":"tok"}`},
			},
		},
	}
	socialClient := social.NewClient(st.cfg.SocialToken)
	socialClient.SetBaseURL(ts.URL)
	app := &App{storer: st, socialc: socialClient}

	recKey, err := app.SetupBackupEncryption("my-vault-pass")
	if err != nil {
		t.Fatalf("SetupBackupEncryption failed: %v", err)
	}
	if !strings.HasPrefix(recKey, "mundus-key-v1:") {
		t.Errorf("expected portable recovery key returned, got %q", recKey)
	}
	cfg, _ := st.GetConfig()
	if !cfg.BackupEncryptionEnabled || cfg.BackupVaultKey == "" || cfg.BackupEnvelopeHeader == "" {
		t.Fatalf("expected encryption fields saved in config")
	}

	// Clear vault key and unlock with recovery key
	origVaultKey := cfg.BackupVaultKey
	cfg.BackupVaultKey = ""
	_ = st.SaveConfig(cfg)
	if err := app.UnlockBackupEncryption(recKey); err != nil {
		t.Fatalf("UnlockBackupEncryption failed: %v", err)
	}
	cfg, _ = st.GetConfig()
	if cfg.BackupVaultKey != origVaultKey {
		t.Fatalf("expected restored VaultKey to match original")
	}

	if err := app.DisableBackupEncryption(); err != nil {
		t.Fatalf("DisableBackupEncryption failed: %v", err)
	}
	cfg, _ = st.GetConfig()
	if cfg.BackupEncryptionEnabled {
		t.Errorf("expected BackupEncryptionEnabled false after DisableBackupEncryption")
	}

	if err := app.DisconnectCloudDestination("gd-1"); err != nil {
		t.Fatalf("DisconnectCloudDestination failed: %v", err)
	}
	cfg, _ = st.GetConfig()
	if cfg.CloudDestinations[0].OAuthToken != "" || cfg.CloudDestinations[0].UseAccount {
		t.Errorf("expected destination disconnected, got %+v", cfg.CloudDestinations[0])
	}

	if err := app.LogoutSocialProfile(); err != nil {
		t.Fatalf("LogoutSocialProfile failed: %v", err)
	}
	cfg, _ = st.GetConfig()
	if cfg.SocialToken != "" || cfg.SocialHandle != "" {
		t.Errorf("expected social handle/token cleared on logout")
	}

	if _, err := app.SaveRecoveryKeyToFile("   ", "hero"); err == nil {
		t.Errorf("expected error for empty recovery key")
	}
	if _, err := app.SaveRecoveryKeyToFile("mundus-key-v1:abc", "hero"); err == nil {
		t.Errorf("expected error when window context is nil")
	}
}

func TestApp_MultiDestinationCloudRPCsAndPrivacyGuards(t *testing.T) {
	st := &mockStore{
		cfg: store.Config{
			CloudBackupsEnabled: false,
		},
	}
	bm := backup.NewManager(st)
	app := &App{storer: st, backupm: bm}

	// 1. Privacy opt-out blocks TestCloudDestination and AuthenticateCloudDestination
	err := app.TestCloudDestination(store.CloudDestination{
		ID:       "az-1",
		Provider: "azure",
		Enabled:  true,
		AzureConfig: &store.AzureStorageConfig{
			AccountName: "acct",
			Container:   "backups",
			AuthMode:    "sas_token",
			SASToken:    "sv=2023",
		},
	})
	if err == nil || !errors.Is(err, privacy.ErrServiceOptedOut) {
		t.Fatalf("expected ErrServiceOptedOut on TestCloudDestination, got %v", err)
	}

	// 2. Upsert & list multiple destinations
	dests, err := app.UpsertCloudDestination(store.CloudDestination{
		ID:          "dest-1",
		Name:        "OneDrive Personal",
		Provider:    "onedrive",
		Enabled:     true,
		SyncEnabled: true,
		UseAccount:  true,
		OAuthToken:  `{"access_token":"od-tok"}`,
	})
	if err != nil || len(dests) != 1 {
		t.Fatalf("UpsertCloudDestination 1 failed: err=%v dests=%+v", err, dests)
	}

	dests, err = app.UpsertCloudDestination(store.CloudDestination{
		ID:          "dest-2",
		Name:        "Azure Blob Archive",
		Provider:    "azure",
		Enabled:     true,
		SyncEnabled: false,
		AzureConfig: &store.AzureStorageConfig{
			AccountName: "myacct",
			Container:   "mundus",
			AuthMode:    "sas_token",
			SASToken:    "sv=1",
		},
	})
	if err != nil || len(dests) != 2 {
		t.Fatalf("UpsertCloudDestination 2 failed: err=%v dests=%+v", err, dests)
	}

	if err := app.AuthenticateCloudDestination("dest-1"); err == nil || !errors.Is(err, privacy.ErrServiceOptedOut) {
		t.Fatalf("expected ErrServiceOptedOut on AuthenticateCloudDestination, got %v", err)
	}

	// 3. SaveSettings preserves destination OAuthToken when omitted by frontend
	if err := app.SaveSettings(store.Config{
		Theme:               "dark",
		CloudBackupsEnabled: true,
		CloudDestinations: []store.CloudDestination{
			{ID: "dest-1", Name: "OneDrive Personal", Provider: "onedrive", Enabled: true, SyncEnabled: true, UseAccount: true},
			dests[1],
		},
	}); err != nil {
		t.Fatalf("SaveSettings failed: %v", err)
	}
	gotDests, _ := app.GetCloudDestinations()
	if gotDests[0].OAuthToken != `{"access_token":"od-tok"}` {
		t.Fatalf("expected SaveSettings to preserve destination OAuthToken, got %q", gotDests[0].OAuthToken)
	}

	// 4. Remove destination
	remaining, err := app.RemoveCloudDestination("dest-1")
	if err != nil || len(remaining) != 1 || remaining[0].ID != "dest-2" {
		t.Fatalf("RemoveCloudDestination failed: err=%v remaining=%+v", err, remaining)
	}
}

func TestApp_QueueCreateBackupToDestinations_PrivacyGuard(t *testing.T) {
	st := &mockStore{
		cfg: store.Config{
			CloudBackupsEnabled: false,
			CloudDestinations: []store.CloudDestination{
				{ID: "dest-1", Name: "Drive", Provider: "gdrive", Enabled: true},
			},
		},
	}
	qm := queue.NewManager()
	bm := backup.NewManager(st)
	app := &App{storer: st, queuem: qm, backupm: bm}

	// Local-only target succeeds even when cloud_backups is opted out
	if err := app.QueueCreateBackupToDestinations("local-only", []string{"local"}); err != nil {
		t.Fatalf("expected local-only QueueCreateBackupToDestinations to succeed, got %v", err)
	}

	// Remote target is blocked up front when cloud_backups is opted out
	err := app.QueueCreateBackupToDestinations("with-remote", []string{"local", "dest-1"})
	if err == nil || !errors.Is(err, privacy.ErrServiceOptedOut) {
		t.Fatalf("expected ErrServiceOptedOut for remote target when cloud_backups is disabled, got %v", err)
	}

	// Enabling cloud_backups allows remote target queueing
	st.cfg.CloudBackupsEnabled = true
	if err := app.QueueCreateBackupToDestinations("with-remote-ok", []string{"local", "dest-1"}); err != nil {
		t.Fatalf("expected QueueCreateBackupToDestinations to succeed when cloud_backups enabled, got %v", err)
	}
}

func TestApp_AddonsExport_FormatsAndDialogOptions(t *testing.T) {
	cases := []struct {
		format          string
		wantFilename    string
		wantDisplayName string
		wantPattern     string
	}{
		{"json", "mundus-addons.json", "JSON Files (*.json)", "*.json"},
		{"csv", "mundus-addons.csv", "CSV Files (*.csv)", "*.csv"},
		{"markdown", "mundus-addons-ai-summary.md", "AI Summary Markdown (*.md)", "*.md"},
		{"md", "mundus-addons-ai-summary.md", "AI Summary Markdown (*.md)", "*.md"},
		{"ai-markdown", "mundus-addons-ai-summary.md", "AI Summary Markdown (*.md)", "*.md"},
	}

	for _, tc := range cases {
		ex, err := export.GetExporter(tc.format)
		if err != nil {
			t.Fatalf("GetExporter(%q) failed: %v", tc.format, err)
		}
		opts := exportAddonsSaveDialogOptions(ex)
		if opts.DefaultFilename != tc.wantFilename {
			t.Errorf("format %q: expected filename %q, got %q", tc.format, tc.wantFilename, opts.DefaultFilename)
		}
		if len(opts.Filters) != 1 || opts.Filters[0].DisplayName != tc.wantDisplayName || opts.Filters[0].Pattern != tc.wantPattern {
			t.Errorf("format %q: unexpected filters %+v", tc.format, opts.Filters)
		}
	}

	tmpDir := t.TempDir()
	addonsDir := filepath.Join(tmpDir, "AddOns")
	addonFolder := filepath.Join(addonsDir, "SampleAddon")
	if err := os.MkdirAll(addonFolder, 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(addonFolder, "SampleAddon.txt"), []byte("## Title: Sample Addon\n## Author: Dev\n## Version: 1.2.3\n"), 0644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(addonFolder, "mundus.json"), []byte(`{"id":"77","name":"Sample Addon","author":"Dev","version":"1.2.3","changelog":"VERBOSE_CHANGELOG_TEXT"}`), 0644); err != nil {
		t.Fatal(err)
	}

	mock := &mockStore{
		cfg: store.Config{
			AddonPath:      addonsDir,
			DefaultContext: "Live",
			Contexts:       map[string]store.Context{"Live": {Name: "Live", AddonPath: addonsDir}},
		},
		installed: []domain.Addon{
			{
				Metadata: domain.AddonMetadata{
					ID:        "77",
					Name:      "Sample Addon",
					Author:    "Dev",
					Version:   "1.2.3",
					ChangeLog: "VERBOSE_CHANGELOG_TEXT",
				},
				Status:        domain.StatusInstalled,
				InstalledPath: addonFolder,
				IsEnabled:     true,
			},
		},
	}
	app := &App{
		storer: mock,
		addonm: manager.New(&mockProvider{}, mock),
	}

	if _, err := app.GetAddonsExport("unsupported"); err == nil {
		t.Fatal("expected error for unsupported format in GetAddonsExport")
	}
	if _, err := app.ExportAddons("unsupported"); err == nil {
		t.Fatal("expected error for unsupported format in ExportAddons")
	}

	mdOut, err := app.GetAddonsExport("markdown")
	if err != nil {
		t.Fatalf("GetAddonsExport(markdown) failed: %v", err)
	}
	if !strings.Contains(mdOut, "# Mundus Installed Addons — AI Summary") || !strings.Contains(mdOut, "Sample Addon") {
		t.Fatalf("unexpected markdown export output:\n%s", mdOut)
	}
	if strings.Contains(mdOut, "VERBOSE_CHANGELOG_TEXT") || strings.Contains(mdOut, tmpDir) {
		t.Fatalf("markdown export leaked changelog or temp directory path:\n%s", mdOut)
	}

	jsonOut, err := app.GetAddonsExport("json")
	if err != nil {
		t.Fatalf("GetAddonsExport(json) failed: %v", err)
	}
	if !strings.Contains(jsonOut, "VERBOSE_CHANGELOG_TEXT") {
		t.Fatalf("expected JSON export to preserve full changelog, got:\n%s", jsonOut)
	}
}
