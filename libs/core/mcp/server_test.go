package mcp

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"gitlab.com/bherville/mundus/libs/core/backup"
	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/manager"
	"gitlab.com/bherville/mundus/libs/core/privacy"
	"gitlab.com/bherville/mundus/libs/core/profile"
	"gitlab.com/bherville/mundus/libs/core/store"
)

type testStore struct {
	cfg           store.Config
	installed     []domain.Addon
	activeContext string
	installCalls  int
}

func (m *testStore) ListInstalled() ([]domain.Addon, error) {
	return m.installed, nil
}
func (m *testStore) Install(metadata domain.AddonMetadata, archiveBytes []byte) error {
	m.installCalls++
	for i := range m.installed {
		if m.installed[i].Metadata.ID == metadata.ID {
			m.installed[i].Metadata = metadata
			return nil
		}
	}
	m.installed = append(m.installed, domain.Addon{
		Metadata:      metadata,
		Status:        domain.StatusInstalled,
		InstalledPath: filepath.Join(m.cfg.AddonPath, strings.ReplaceAll(metadata.Name, " ", "")),
		IsEnabled:     true,
	})
	return nil
}
func (m *testStore) Remove(id string) error                         { return nil }
func (m *testStore) UpdateAddonMetadata(addon domain.Addon) error   { return nil }
func (m *testStore) GetConfig() (store.Config, error)               { return m.cfg, nil }
func (m *testStore) SaveConfig(cfg store.Config) error              { m.cfg = cfg; return nil }
func (m *testStore) GetActiveContext() string                       { return m.activeContext }
func (m *testStore) SetActiveContext(name string) error             { m.activeContext = name; return nil }
func (m *testStore) IsServiceEnabled(id privacy.ServiceID) bool     { return m.cfg.IsServiceEnabled(id) }

type testProvider struct {
	searchResults []domain.AddonMetadata
	updates       []domain.AddonMetadata
	searchCalls   int
	updateCalls   int
	getCalls      int
	downloadCalls int
}

func (p *testProvider) Name() string { return "mock" }
func (p *testProvider) GetProviders() []domain.ProviderInfo {
	return []domain.ProviderInfo{{ID: domain.ProviderESOUI, Name: "ESOUI", IsDefault: true}}
}
func (p *testProvider) Search(query string, prov domain.ProviderInfo) ([]domain.AddonMetadata, error) {
	p.searchCalls++
	return p.searchResults, nil
}
func (p *testProvider) GetAddon(id string) (domain.AddonMetadata, error) {
	p.getCalls++
	return domain.AddonMetadata{ID: id, Name: "MockAddon-" + id, Version: "2.0.0", Author: "Tester"}, nil
}
func (p *testProvider) Download(id string) ([]byte, error) {
	p.downloadCalls++
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	f, _ := zw.Create("MockAddon/MockAddon.txt")
	_, _ = f.Write([]byte("## Title: MockAddon\n## Version: 2.0.0\n"))
	_ = zw.Close()
	return buf.Bytes(), nil
}
func (p *testProvider) GetUpdates(installed []domain.Addon, _ func(int, int, string)) ([]domain.AddonMetadata, error) {
	p.updateCalls++
	return p.updates, nil
}
func (p *testProvider) CheckUpdate(local domain.Addon) (*domain.AddonMetadata, error) {
	return nil, nil
}
func (p *testProvider) GetChangeLog(id string) (string, error) { return "", nil }
func (p *testProvider) ClearCache()                              {}
func (p *testProvider) GetCatalog(prov domain.ProviderInfo) ([]domain.AddonMetadata, error) {
	return nil, nil
}
func (p *testProvider) GetCategories(prov domain.ProviderInfo) ([]domain.Category, error) {
	return nil, nil
}

func setupTestEnv(t *testing.T, allowWrites bool, addonUpdatesEnabled bool) (*Server, *testStore, *testProvider, string) {
	t.Helper()
	tmpDir := t.TempDir()
	addonDir := filepath.Join(tmpDir, "AddOns")
	svDir := filepath.Join(tmpDir, "SavedVariables")
	backupDir := filepath.Join(tmpDir, "Backups")
	_ = os.MkdirAll(addonDir, 0755)
	_ = os.MkdirAll(svDir, 0755)
	_ = os.MkdirAll(backupDir, 0755)

	// AddOnSettings.txt
	settingsPath := filepath.Join(tmpDir, "AddOnSettings.txt")
	_ = os.WriteFile(settingsPath, []byte("[AddOnSettings]\nCoolAddon 1\nLibStub 1\n"), 0644)

	// Fake addon folder with lua file
	coolDir := filepath.Join(addonDir, "CoolAddon")
	_ = os.MkdirAll(coolDir, 0755)
	_ = os.WriteFile(filepath.Join(coolDir, "CoolAddon.lua"), []byte("-- lua"), 0644)
	_ = os.WriteFile(filepath.Join(addonDir, "LibStub", "LibStub.lua"), []byte{}, 0644)

	// !MundusReporter.lua
	reporterSV := `MundusReporter_SavedVars =
{
    ["Errors"] =
    {
        [1] =
        {
            ["message"] = "user:/AddOns/CoolAddon/CoolAddon.lua:42: attempt to index a nil value",
            ["timestamp"] = 1700000100,
            ["count"] = 5,
        },
        [2] =
        {
            ["message"] = "user:/AddOns/OtherAddon/Init.lua:10: bad argument",
            ["timestamp"] = 1700000200,
            ["count"] = 2,
        },
        [3] =
        {
            ["message"] = "user:/AddOns/LibDebugLogger/TimeSync.lua:17: Time Sync B\nstack traceback:\n[C]: in function 'error'",
            ["timestamp"] = 1700000300,
            ["count"] = 1,
        },
    },
}
`
	_ = os.WriteFile(filepath.Join(svDir, "!MundusReporter.lua"), []byte(reporterSV), 0644)

	// !MundusInspector.lua
	inspectorSV := `MundusInspector_SavedVars =
{
    ["Hooks"] =
    {
        [1] =
        {
            ["target"] = "ZO_Tooltip_Show",
            ["type"] = "PreHook",
            ["callers"] =
            {
                [1] = { ["addon"] = "CoolAddon", ["line"] = "CoolAddon.lua:12", ["count"] = 1, ["timestamp"] = 1700000001 },
                [2] = { ["addon"] = "OtherAddon", ["line"] = "OtherAddon.lua:88", ["count"] = 3, ["timestamp"] = 1700000002 },
            },
        },
        [2] =
        {
            ["target"] = "ZO_WorldMap_Update",
            ["type"] = "PostHook",
            ["callers"] =
            {
                [1] = { ["addon"] = "CoolAddon", ["line"] = "CoolAddon.lua:99", ["count"] = 1, ["timestamp"] = 1700000003 },
            },
        },
    },
}
`
	_ = os.WriteFile(filepath.Join(svDir, "!MundusInspector.lua"), []byte(inspectorSV), 0644)

	// !MundusProfiler.lua
	_ = os.WriteFile(filepath.Join(svDir, "!MundusProfiler.lua"), []byte(`["CoolAddon"] = 145`), 0644)

	t.Setenv("HOME", tmpDir)
	t.Setenv("USERPROFILE", tmpDir)

	cfg := store.Config{
		AddonPath:             addonDir,
		SavedVariablesPath:    svDir,
		BackupPath:            backupDir,
		DefaultContext:        "Live",
		AutoCheckAddonUpdates: addonUpdatesEnabled,
		APIKeys:               map[string]string{"esoui": "SECRET_API_KEY_DO_NOT_LEAK"},
		CloudDestinations: []store.CloudDestination{
			{
				ID:       "s3-1",
				Provider: "s3",
				S3Config: &store.S3Config{AccessKey: "SECRET_S3_AK", SecretKey: "SECRET_S3_SK"},
			},
			{
				ID:         "gd-1",
				Provider:   "gdrive",
				OAuthToken: "SECRET_GDRIVE_TOKEN",
			},
		},
		SocialToken:           "SECRET_SOCIAL_TOKEN",
		MCPAuthToken:          "SECRET_MCP_TOKEN",
		Contexts: map[string]store.Context{
			"Live": {
				Name:               "Live",
				AddonPath:          addonDir,
				SavedVariablesPath: svDir,
			},
		},
	}

	st := &testStore{
		cfg:           cfg,
		activeContext: "Live",
		installed: []domain.Addon{
			{
				Metadata: domain.AddonMetadata{
					ID:           "101",
					Name:         "Cool Addon",
					Author:       "AuthorA",
					Version:      "1.0.0",
					Dependencies: []string{"LibStub"},
				},
				Status:        domain.StatusInstalled,
				InstalledPath: coolDir,
				IsEnabled:     true,
				ManifestName:  "CoolAddon",
			},
			{
				Metadata: domain.AddonMetadata{
					ID:      "102",
					Name:    "LibStub",
					Author:  "AuthorB",
					Version: "1.0",
				},
				Status:        domain.StatusInstalled,
				InstalledPath: filepath.Join(addonDir, "LibStub"),
				IsEnabled:     true,
				ManifestName:  "LibStub",
			},
		},
	}

	prov := &testProvider{
		searchResults: []domain.AddonMetadata{{ID: "999", Name: "SearchHit", Version: "3.0"}},
		updates:       []domain.AddonMetadata{{ID: "101", Name: "Cool Addon", Version: "1.1.0"}},
	}

	addonm := manager.New(prov, st)
	profilem := profile.NewManager(st)
	backupm := backup.NewManager(st)

	srv := NewServer(Dependencies{
		Store:          st,
		AddonManager:   addonm,
		ProfileManager: profilem,
		BackupManager:  backupm,
		AppVersion:     "0.60.1-test",
	}, Options{AllowWrites: allowWrites})

	return srv, st, prov, tmpDir
}

func rpcCall(t *testing.T, srv *Server, method string, params any) Response {
	t.Helper()
	var rawParams json.RawMessage
	if params != nil {
		b, err := json.Marshal(params)
		if err != nil {
			t.Fatal(err)
		}
		rawParams = b
	}
	req := Request{
		JSONRPC: JSONRPCVersion,
		ID:      json.RawMessage(`1`),
		Method:  method,
		Params:  rawParams,
	}
	resp := srv.HandleRequest(context.Background(), req)
	if resp == nil {
		t.Fatalf("expected non-nil response for %s", method)
	}
	return *resp
}

func TestServer_HandshakeAndNegotiation(t *testing.T) {
	srv, _, _, _ := setupTestEnv(t, false, true)

	// 2025-03-26 negotiation
	resp := rpcCall(t, srv, "initialize", map[string]any{
		"protocolVersion": "2025-03-26",
		"clientInfo":      map[string]any{"name": "gemini-cli", "version": "1.0"},
	})
	if resp.Error != nil {
		t.Fatalf("unexpected error: %+v", resp.Error)
	}
	b, _ := json.Marshal(resp.Result)
	var initRes InitializeResult
	_ = json.Unmarshal(b, &initRes)
	if initRes.ProtocolVersion != "2025-03-26" {
		t.Errorf("expected protocolVersion 2025-03-26, got %q", initRes.ProtocolVersion)
	}
	if initRes.ServerInfo.Name != "mundus" || initRes.ServerInfo.Version != "0.60.1-test" {
		t.Errorf("unexpected server info: %+v", initRes.ServerInfo)
	}

	// Fallback to 2024-11-05
	resp2 := rpcCall(t, srv, "initialize", map[string]any{
		"protocolVersion": "2024-11-05",
	})
	b2, _ := json.Marshal(resp2.Result)
	var initRes2 InitializeResult
	_ = json.Unmarshal(b2, &initRes2)
	if initRes2.ProtocolVersion != "2024-11-05" {
		t.Errorf("expected fallback 2024-11-05, got %q", initRes2.ProtocolVersion)
	}

	// Notification produces nil response
	notifResp := srv.HandleRequest(context.Background(), Request{
		JSONRPC: JSONRPCVersion,
		Method:  "notifications/initialized",
	})
	if notifResp != nil {
		t.Errorf("expected nil response for notification, got %+v", notifResp)
	}

	// Ping
	pingResp := rpcCall(t, srv, "ping", nil)
	if pingResp.Error != nil {
		t.Errorf("ping failed: %+v", pingResp.Error)
	}
}

func TestServer_ReadOnlyVsWriteGating(t *testing.T) {
	roSrv, _, _, _ := setupTestEnv(t, false, true)
	rwSrv, _, _, _ := setupTestEnv(t, true, true)

	roTools := roSrv.ListTools()
	rwTools := rwSrv.ListTools()

	for _, tool := range roTools {
		if tool.Name == "enable_addon" || tool.Name == "install_addon" || tool.Name == "create_backup" || tool.Name == "apply_profile" {
			t.Errorf("write tool %q must not appear in read-only tools/list", tool.Name)
		}
	}
	if len(rwTools) <= len(roTools) {
		t.Errorf("expected more tools when AllowWrites=true (ro=%d, rw=%d)", len(roTools), len(rwTools))
	}

	// Deterministic rejection of write tool in read-only mode
	resp := rpcCall(t, roSrv, "tools/call", map[string]any{
		"name":      "create_backup",
		"arguments": map[string]any{"label": "should-fail"},
	})
	if resp.Error == nil {
		t.Fatalf("expected JSON-RPC error when calling write tool in read-only mode")
	}
	if !strings.Contains(resp.Error.Message, "read-only") {
		t.Errorf("expected read-only error message, got %q", resp.Error.Message)
	}
}

func TestServer_ReadToolsAndSecretRedaction(t *testing.T) {
	srv, _, _, _ := setupTestEnv(t, false, true)

	callText := func(name string, args map[string]any) string {
		t.Helper()
		resp := rpcCall(t, srv, "tools/call", map[string]any{
			"name":      name,
			"arguments": args,
		})
		if resp.Error != nil {
			t.Fatalf("tool %s RPC error: %+v", name, resp.Error)
		}
		b, _ := json.Marshal(resp.Result)
		var res CallToolResult
		_ = json.Unmarshal(b, &res)
		if res.IsError {
			t.Fatalf("tool %s returned error: %s", name, res.Content[0].Text)
		}
		text := res.Content[0].Text
		for _, secret := range []string{"SECRET_API_KEY_DO_NOT_LEAK", "SECRET_S3_AK", "SECRET_S3_SK", "SECRET_GDRIVE_TOKEN", "SECRET_SOCIAL_TOKEN", "SECRET_MCP_TOKEN"} {
			if strings.Contains(text, secret) {
				t.Fatalf("tool %s leaked secret %q in output: %s", name, secret, text)
			}
		}
		return text
	}

	installedOut := callText("list_installed_addons", nil)
	if !strings.Contains(installedOut, "Cool Addon") {
		t.Errorf("expected Cool Addon in list_installed_addons output: %s", installedOut)
	}

	detailsOut := callText("get_addon_details", map[string]any{"folder": "LibStub"})
	if !strings.Contains(detailsOut, "CoolAddon") {
		t.Errorf("expected CoolAddon as dependent of LibStub: %s", detailsOut)
	}

	errOut := callText("get_error_logs", map[string]any{"addon": "CoolAddon", "sort": "most_frequent"})
	if !strings.Contains(errOut, "attempt to index a nil value") || strings.Contains(errOut, "OtherAddon") {
		t.Errorf("unexpected get_error_logs output: %s", errOut)
	}

	allErrOut := callText("get_error_logs", nil)
	if strings.Contains(allErrOut, "Time Sync B") || strings.Contains(allErrOut, "TimeSync.lua") {
		t.Errorf("benign LibDebugLogger Time Sync B probe should be omitted from get_error_logs: %s", allErrOut)
	}

	loadOut := callText("get_load_impact", nil)
	if !strings.Contains(loadOut, "145") {
		t.Errorf("expected measured_load_ms=145 in get_load_impact output: %s", loadOut)
	}

	hooksOut := callText("get_hook_collisions", map[string]any{"conflicts_only": true})
	if !strings.Contains(hooksOut, "ZO_Tooltip_Show") || strings.Contains(hooksOut, "ZO_WorldMap_Update") {
		t.Errorf("unexpected get_hook_collisions conflicts_only output: %s", hooksOut)
	}

	graphOut := callText("get_dependency_graph", nil)
	if !strings.Contains(graphOut, "CoolAddon") {
		t.Errorf("unexpected get_dependency_graph output: %s", graphOut)
	}

	reportOut := callText("get_diagnostics_report", map[string]any{"format": "markdown"})
	if !strings.Contains(reportOut, "# Mundus Performance & Diagnostics Report") {
		t.Errorf("unexpected markdown diagnostics report: %s", reportOut)
	}

	_ = callText("list_profiles", map[string]any{"include_addons": true})
	_ = callText("list_scopes", nil)
	_ = callText("list_backups", nil)

	ctxOut := callText("list_contexts", nil)
	if !strings.Contains(ctxOut, `"active_context": "Live"`) {
		t.Errorf("unexpected list_contexts output: %s", ctxOut)
	}
}

func TestServer_PrivacyOptOutEnforcement(t *testing.T) {
	srv, _, prov, _ := setupTestEnv(t, true, false)

	for _, toolName := range []string{"search_catalog", "check_updates", "install_addon", "update_addons"} {
		args := map[string]any{}
		if toolName == "search_catalog" {
			args["query"] = "combat"
		} else if toolName == "install_addon" {
			args["addon_id"] = "999"
		}
		resp := rpcCall(t, srv, "tools/call", map[string]any{
			"name":      toolName,
			"arguments": args,
		})
		if resp.Error != nil {
			t.Fatalf("expected CallToolResult error, got JSON-RPC error: %+v", resp.Error)
		}
		b, _ := json.Marshal(resp.Result)
		var res CallToolResult
		_ = json.Unmarshal(b, &res)
		if !res.IsError {
			t.Fatalf("expected tool %s to fail when addon_updates is disabled", toolName)
		}
		if !strings.Contains(res.Content[0].Text, privacy.ErrServiceOptedOut.Error()) {
			t.Errorf("expected ErrServiceOptedOut in %s error, got: %s", toolName, res.Content[0].Text)
		}
	}

	// Verify local get_addon_details still works without hitting provider
	resp := rpcCall(t, srv, "tools/call", map[string]any{
		"name":      "get_addon_details",
		"arguments": map[string]any{"addon_id": "101"},
	})
	b, _ := json.Marshal(resp.Result)
	var detailsRes CallToolResult
	_ = json.Unmarshal(b, &detailsRes)
	if detailsRes.IsError {
		t.Fatalf("expected local get_addon_details to succeed offline: %s", detailsRes.Content[0].Text)
	}

	if prov.searchCalls != 0 || prov.updateCalls != 0 || prov.getCalls != 0 || prov.downloadCalls != 0 {
		t.Errorf("expected zero provider calls when addon_updates opted out, got search=%d update=%d get=%d download=%d",
			prov.searchCalls, prov.updateCalls, prov.getCalls, prov.downloadCalls)
	}
}

func TestServer_WriteToolsExecution(t *testing.T) {
	srv, st, _, tmpDir := setupTestEnv(t, true, true)

	// enable / disable addon
	resp := rpcCall(t, srv, "tools/call", map[string]any{
		"name":      "disable_addon",
		"arguments": map[string]any{"addon_dir": "CoolAddon"},
	})
	if resp.Error != nil {
		t.Fatalf("disable_addon failed: %+v", resp.Error)
	}
	settingsData, _ := os.ReadFile(filepath.Join(tmpDir, "AddOnSettings.txt"))
	if !strings.Contains(string(settingsData), "CoolAddon 0") {
		t.Errorf("expected CoolAddon 0 in AddOnSettings.txt, got:\n%s", string(settingsData))
	}

	// install_addon
	resp = rpcCall(t, srv, "tools/call", map[string]any{
		"name":      "install_addon",
		"arguments": map[string]any{"addon_id": "777"},
	})
	if resp.Error != nil || st.installCalls != 1 {
		t.Fatalf("expected install_addon to succeed and call st.Install once, calls=%d, err=%+v", st.installCalls, resp.Error)
	}

	// create_backup
	resp = rpcCall(t, srv, "tools/call", map[string]any{
		"name":      "create_backup",
		"arguments": map[string]any{"label": "pre-mcp-edit"},
	})
	if resp.Error != nil {
		t.Fatalf("create_backup failed: %+v", resp.Error)
	}
	b, _ := json.Marshal(resp.Result)
	var bRes CallToolResult
	_ = json.Unmarshal(b, &bRes)
	if bRes.IsError {
		t.Fatalf("create_backup returned tool error: %s", bRes.Content[0].Text)
	}
}

func TestServer_ResourcesAndPrompts(t *testing.T) {
	srv, _, _, _ := setupTestEnv(t, false, true)

	listRes := rpcCall(t, srv, "resources/list", nil)
	lb, _ := json.Marshal(listRes.Result)
	var rl ResourcesListResult
	_ = json.Unmarshal(lb, &rl)
	if len(rl.Resources) != 6 {
		t.Fatalf("expected 6 resources, got %d", len(rl.Resources))
	}

	for _, r := range rl.Resources {
		readResp := rpcCall(t, srv, "resources/read", map[string]any{"uri": r.URI})
		if readResp.Error != nil {
			t.Errorf("failed reading resource %s: %+v", r.URI, readResp.Error)
		}
	}

	pListRes := rpcCall(t, srv, "prompts/list", nil)
	pb, _ := json.Marshal(pListRes.Result)
	var pl PromptsListResult
	_ = json.Unmarshal(pb, &pl)
	if len(pl.Prompts) != 3 {
		t.Fatalf("expected 3 prompts, got %d", len(pl.Prompts))
	}

	getPrompt := rpcCall(t, srv, "prompts/get", map[string]any{
		"name":      "diagnose_lua_errors",
		"arguments": map[string]string{"addon": "CoolAddon"},
	})
	if getPrompt.Error != nil {
		t.Fatalf("prompts/get failed: %+v", getPrompt.Error)
	}
	gpBytes, _ := json.Marshal(getPrompt.Result)
	if !strings.Contains(string(gpBytes), "CoolAddon") {
		t.Errorf("expected CoolAddon in expanded prompt: %s", string(gpBytes))
	}
}

func TestTransport_StdioRoundTrip(t *testing.T) {
	srv, _, _, _ := setupTestEnv(t, false, true)

	inR, inW := io.Pipe()
	outR, outW := io.Pipe()

	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	errCh := make(chan error, 1)
	go func() {
		errCh <- ServeStdio(ctx, srv, inR, outW)
		_ = outW.Close()
	}()

	go func() {
		_, _ = io.WriteString(inW, `{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26"}}`+"\n")
		_, _ = io.WriteString(inW, `{"jsonrpc":"2.0","method":"notifications/initialized"}`+"\n")
		_, _ = io.WriteString(inW, `{"jsonrpc":"2.0","id":2,"method":"tools/list"}`+"\n")
		_ = inW.Close()
	}()

	rawOut, err := io.ReadAll(outR)
	if err != nil {
		t.Fatalf("failed reading stdio output: %v", err)
	}
	if serveErr := <-errCh; serveErr != nil {
		t.Fatalf("ServeStdio returned error: %v", serveErr)
	}

	lines := strings.Split(strings.TrimSpace(string(rawOut)), "\n")
	if len(lines) != 2 {
		t.Fatalf("expected exactly 2 JSON-RPC responses (notification ignored), got %d:\n%s", len(lines), string(rawOut))
	}
	for i, line := range lines {
		var resp Response
		if err := json.Unmarshal([]byte(line), &resp); err != nil {
			t.Fatalf("line %d is not valid JSON-RPC: %v (%s)", i, err, line)
		}
		if resp.Error != nil {
			t.Fatalf("line %d returned JSON-RPC error: %+v", i, resp.Error)
		}
	}
}

func TestTransport_HTTPSecurity(t *testing.T) {
	srv, _, _, _ := setupTestEnv(t, false, true)

	// 1. Reject non-loopback addresses
	for _, badAddr := range []string{"0.0.0.0:48321", "192.168.1.50:48321", "[::]:48321"} {
		if _, err := NewHTTPServer(HTTPConfig{Addr: badAddr, Token: "tok", Server: srv}); err == nil {
			t.Errorf("expected NewHTTPServer to reject non-loopback addr %q", badAddr)
		}
	}

	// 2. Valid loopback server
	httpSrv, err := NewHTTPServer(HTTPConfig{
		Addr:   "127.0.0.1:0",
		Token:  "super-secret-token",
		Server: srv,
	})
	if err != nil {
		t.Fatalf("NewHTTPServer failed: %v", err)
	}
	handler := httpSrv.Handler()

	// Health check
	rec := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodGet, "/health", nil)
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"ok"`) {
		t.Errorf("unexpected /health response: %d %s", rec.Code, rec.Body.String())
	}

	// Missing Bearer token -> 401
	rec = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodPost, "/mcp", strings.NewReader(`{"jsonrpc":"2.0","id":1,"method":"ping"}`))
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Errorf("expected 401 without token, got %d", rec.Code)
	}

	// Evil Origin -> 403
	rec = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodPost, "/mcp", strings.NewReader(`{"jsonrpc":"2.0","id":1,"method":"ping"}`))
	req.Header.Set("Origin", "https://evil.example")
	req.Header.Set("Authorization", "Bearer super-secret-token")
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusForbidden {
		t.Errorf("expected 403 for evil Origin, got %d", rec.Code)
	}

	// Valid Bearer + localhost Origin -> 200
	rec = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodPost, "/mcp", strings.NewReader(`{"jsonrpc":"2.0","id":1,"method":"ping"}`))
	req.Header.Set("Origin", "http://localhost:5173")
	req.Header.Set("Authorization", "Bearer super-secret-token")
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Errorf("expected 200 for authorized localhost request, got %d (%s)", rec.Code, rec.Body.String())
	}

	// Notification -> 202
	rec = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodPost, "/mcp", strings.NewReader(`{"jsonrpc":"2.0","method":"notifications/initialized"}`))
	req.Header.Set("Authorization", "Bearer super-secret-token")
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusAccepted {
		t.Errorf("expected 202 for notification, got %d", rec.Code)
	}

	// Oversized body -> 413
	huge := strings.Repeat("a", maxHTTPBodyBytes+100)
	rec = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodPost, "/mcp", strings.NewReader(huge))
	req.Header.Set("Authorization", "Bearer super-secret-token")
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusRequestEntityTooLarge {
		t.Errorf("expected 413 for oversized body, got %d", rec.Code)
	}

	// Real listener Start/Shutdown lifecycle test
	if err := httpSrv.Start(); err != nil {
		t.Fatalf("Start failed: %v", err)
	}
	if httpSrv.Port() <= 0 || !strings.HasPrefix(httpSrv.Endpoint(), "http://127.0.0.1:") {
		t.Errorf("unexpected bound endpoint: %s (port=%d)", httpSrv.Endpoint(), httpSrv.Port())
	}
	shutCtx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	if err := httpSrv.Shutdown(shutCtx); err != nil {
		t.Fatalf("Shutdown failed: %v", err)
	}
}

func TestConfigTemplates(t *testing.T) {
	claudeCfg, err := GenerateClientConfig("claude", ConfigTemplateOptions{
		CLIPath:     "/usr/local/bin/mundus-cli",
		Context:     "PTS",
		AllowWrites: true,
	})
	if err != nil {
		t.Fatalf("claude template failed: %v", err)
	}
	if !strings.Contains(claudeCfg, `"--context"`) || !strings.Contains(claudeCfg, `"PTS"`) || !strings.Contains(claudeCfg, `"--allow-writes"`) {
		t.Errorf("unexpected claude template:\n%s", claudeCfg)
	}

	geminiCfg, err := GenerateClientConfig("gemini", ConfigTemplateOptions{CLIPath: "mundus-cli"})
	if err != nil {
		t.Fatalf("gemini template failed: %v", err)
	}
	if !strings.Contains(geminiCfg, `"mundus"`) || strings.Contains(geminiCfg, `"--allow-writes"`) {
		t.Errorf("unexpected gemini template:\n%s", geminiCfg)
	}

	httpCfg, err := GenerateClientConfig("http", ConfigTemplateOptions{
		Endpoint: "http://127.0.0.1:48321/mcp",
		Token:    "abc123",
	})
	if err != nil {
		t.Fatalf("http template failed: %v", err)
	}
	if !strings.Contains(httpCfg, `"Bearer abc123"`) || !strings.Contains(httpCfg, `http://127.0.0.1:48321/mcp`) {
		t.Errorf("unexpected http template:\n%s", httpCfg)
	}

	if _, err := GenerateClientConfig("unknown", ConfigTemplateOptions{}); err == nil {
		t.Errorf("expected error for unsupported client")
	}
}
