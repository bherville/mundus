package cli

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/spf13/viper"
	"gitlab.com/bherville/mundus/libs/core/mcp"
	"gitlab.com/bherville/mundus/libs/core/privacy"
)

func setupCLIMCPTestEnv(t *testing.T, addonUpdatesEnabled bool) string {
	t.Helper()
	tmpDir := t.TempDir()
	t.Setenv("USERPROFILE", tmpDir)
	t.Setenv("HOME", tmpDir)
	t.Setenv("XDG_CONFIG_HOME", filepath.Join(tmpDir, ".config"))

	liveAddonDir := filepath.Join(tmpDir, "Documents", "Elder Scrolls Online", "live", "AddOns")
	_ = os.MkdirAll(liveAddonDir, 0755)
	_ = os.MkdirAll(filepath.Join(tmpDir, ".config", "Mundus"), 0755)

	cfgBytes, _ := json.Marshal(map[string]any{
		"default_context":          "Live",
		"auto_check_addon_updates": addonUpdatesEnabled,
		"contexts": map[string]any{
			"Live": map[string]any{
				"name":       "Live",
				"addon_path": liveAddonDir,
			},
		},
	})
	_ = os.WriteFile(filepath.Join(tmpDir, ".config", "Mundus", "config.json"), cfgBytes, 0600)

	viper.Reset()
	t.Cleanup(func() {
		_ = rootCmd.PersistentFlags().Set("output", "table")
		_ = rootCmd.PersistentFlags().Set("context", "")
		viper.Reset()
		bindPersistentFlags()
		OutWriter = os.Stdout
		ErrWriter = os.Stderr
		rootCmd.SetIn(nil)
	})
	return tmpDir
}

func TestCLI_MCPTools(t *testing.T) {
	setupCLIMCPTestEnv(t, true)

	buf := new(bytes.Buffer)
	OutWriter = buf
	ErrWriter = buf
	rootCmd.SetOut(buf)
	rootCmd.SetErr(buf)

	rootCmd.SetArgs([]string{"mcp", "tools", "--output", "json"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("mcp tools failed: %v", err)
	}

	var roTools []mcp.ToolSummary
	if err := json.Unmarshal(buf.Bytes(), &roTools); err != nil {
		t.Fatalf("failed to parse mcp tools json: %v\n%s", err, buf.String())
	}
	for _, tool := range roTools {
		if tool.Mode == "write" {
			t.Errorf("expected no write tools by default, found %s", tool.Name)
		}
	}

	buf.Reset()
	rootCmd.SetArgs([]string{"mcp", "tools", "--allow-writes", "--output", "json"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("mcp tools --allow-writes failed: %v", err)
	}

	var rwTools []mcp.ToolSummary
	if err := json.Unmarshal(buf.Bytes(), &rwTools); err != nil {
		t.Fatalf("failed to parse mcp tools --allow-writes json: %v", err)
	}
	if len(rwTools) <= len(roTools) {
		t.Errorf("expected more tools with --allow-writes (ro=%d, rw=%d)", len(roTools), len(rwTools))
	}
}

func TestCLI_MCPConfig(t *testing.T) {
	setupCLIMCPTestEnv(t, true)

	buf := new(bytes.Buffer)
	OutWriter = buf
	ErrWriter = buf
	rootCmd.SetOut(buf)
	rootCmd.SetErr(buf)

	for _, client := range []string{"claude", "gemini", "http"} {
		buf.Reset()
		rootCmd.SetArgs([]string{"mcp", "config", "--client", client})
		if err := rootCmd.Execute(); err != nil {
			t.Fatalf("mcp config --client %s failed: %v", client, err)
		}
		if !strings.Contains(buf.String(), `"mcpServers"`) {
			t.Errorf("expected mcpServers in %s config:\n%s", client, buf.String())
		}
	}
}

func TestCLI_MCPServeStdioAndPrivacyOptOut(t *testing.T) {
	setupCLIMCPTestEnv(t, false)

	outBuf := new(bytes.Buffer)
	errBuf := new(bytes.Buffer)
	OutWriter = outBuf
	ErrWriter = errBuf
	rootCmd.SetOut(outBuf)
	rootCmd.SetErr(errBuf)

	reqStream := strings.Join([]string{
		`{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26"}}`,
		`{"jsonrpc":"2.0","method":"notifications/initialized"}`,
		`{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"search_catalog","arguments":{"query":"combat"}}}`,
		`{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"list_contexts","arguments":{}}}`,
	}, "\n") + "\n"

	rootCmd.SetIn(strings.NewReader(reqStream))
	rootCmd.SetArgs([]string{"mcp", "serve", "--transport", "stdio"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("mcp serve stdio failed: %v", err)
	}

	lines := strings.Split(strings.TrimSpace(outBuf.String()), "\n")
	if len(lines) != 3 {
		t.Fatalf("expected 3 JSON-RPC response lines on stdout, got %d:\n%s", len(lines), outBuf.String())
	}

	// Verify search_catalog failed due to Privacy Opt-Out
	var searchResp mcp.Response
	if err := json.Unmarshal([]byte(lines[1]), &searchResp); err != nil {
		t.Fatalf("line 1 invalid json: %v", err)
	}
	resBytes, _ := json.Marshal(searchResp.Result)
	var toolRes mcp.CallToolResult
	_ = json.Unmarshal(resBytes, &toolRes)
	if !toolRes.IsError || !strings.Contains(toolRes.Content[0].Text, privacy.ErrServiceOptedOut.Error()) {
		t.Errorf("expected ErrServiceOptedOut from search_catalog, got: %+v", toolRes)
	}
}

func TestCLI_MCPServeRejectsNonLoopback(t *testing.T) {
	setupCLIMCPTestEnv(t, true)

	buf := new(bytes.Buffer)
	OutWriter = buf
	ErrWriter = buf
	rootCmd.SetOut(buf)
	rootCmd.SetErr(buf)

	rootCmd.SetArgs([]string{"mcp", "serve", "--transport", "http", "--listen", "0.0.0.0:48321"})
	err := rootCmd.Execute()
	if err == nil {
		t.Fatalf("expected non-loopback --listen address to fail")
	}
	if !strings.Contains(err.Error(), "non-loopback") {
		t.Errorf("expected non-loopback error, got: %v", err)
	}
}
