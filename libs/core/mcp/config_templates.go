package mcp

import (
	"encoding/json"
	"fmt"
	"strings"
)

// ConfigTemplateOptions configures generated client MCP configuration snippets.
type ConfigTemplateOptions struct {
	CLIPath     string
	Context     string
	AllowWrites bool
	Endpoint    string
	Token       string
}

// GenerateClientConfig produces a ready-to-paste JSON snippet for the target MCP host
// ("claude", "gemini", or "http").
func GenerateClientConfig(client string, opts ConfigTemplateOptions) (string, error) {
	normalized := strings.ToLower(strings.TrimSpace(client))
	switch normalized {
	case "claude", "claude-desktop", "claude-code":
		return marshalPretty(buildStdioServerConfig(opts))
	case "gemini", "gemini-cli":
		return marshalPretty(buildStdioServerConfig(opts))
	case "http", "chatgpt", "streamable-http":
		endpoint := strings.TrimSpace(opts.Endpoint)
		if endpoint == "" {
			endpoint = "http://127.0.0.1:48321/mcp"
		}
		token := strings.TrimSpace(opts.Token)
		if token == "" {
			token = "<YOUR_MUNDUS_MCP_TOKEN>"
		}
		payload := map[string]any{
			"mcpServers": map[string]any{
				"mundus": map[string]any{
					"url": endpoint,
					"headers": map[string]string{
						"Authorization": "Bearer " + token,
					},
				},
			},
		}
		return marshalPretty(payload)
	default:
		return "", fmt.Errorf("unsupported client %q: expected claude, gemini, or http", client)
	}
}

func buildStdioServerConfig(opts ConfigTemplateOptions) map[string]any {
	cliPath := strings.TrimSpace(opts.CLIPath)
	if cliPath == "" {
		cliPath = "mundus-cli"
	}

	args := []string{"mcp", "serve", "--transport", "stdio"}
	if ctx := strings.TrimSpace(opts.Context); ctx != "" {
		args = append(args, "--context", ctx)
	}
	if opts.AllowWrites {
		args = append(args, "--allow-writes")
	}

	return map[string]any{
		"mcpServers": map[string]any{
			"mundus": map[string]any{
				"command": cliPath,
				"args":    args,
			},
		},
	}
}

func marshalPretty(v any) (string, error) {
	b, err := json.MarshalIndent(v, "", "  ")
	if err != nil {
		return "", err
	}
	return string(b), nil
}
