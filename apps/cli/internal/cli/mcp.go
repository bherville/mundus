package cli

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"os"
	"os/signal"
	"strings"
	"syscall"

	"github.com/spf13/cobra"
	"github.com/spf13/viper"
	"gitlab.com/bherville/mundus/libs/core/logger"
	"gitlab.com/bherville/mundus/libs/core/mcp"
)

// MCPCmd creates the `mcp` command suite for Model Context Protocol AI agent integration.
func MCPCmd() *cobra.Command {
	cmd := &cobra.Command{
		Use:   "mcp",
		Short: "Model Context Protocol (MCP) server and AI agent integration",
		Long: `Expose Mundus ESO addon inventory, Lua error logs, load impact metrics, hook collisions,
profiles, and backups to AI agents (Claude, Gemini, ChatGPT, Cursor, VS Code) over MCP.

By default, the MCP server runs in read-only mode over stdio with zero open network ports.`,
	}

	cmd.AddCommand(mcpServeCmd())
	cmd.AddCommand(mcpConfigCmd())
	cmd.AddCommand(mcpToolsCmd())

	return cmd
}

func mcpServeCmd() *cobra.Command {
	var (
		transport   string
		listenAddr  string
		allowWrites bool
		authToken   string
	)

	cmd := &cobra.Command{
		Use:   "serve",
		Short: "Start the Mundus MCP server (stdio or local loopback HTTP)",
		Long: `Start a Model Context Protocol (MCP) JSON-RPC 2.0 server backed by Mundus.

Use --transport stdio (default) for Claude Desktop, Claude Code, Gemini CLI, and Cursor.
Use --transport http for opt-in localhost-only Streamable HTTP with Bearer authentication.`,
		PreRun: func(cmd *cobra.Command, args []string) {
			if strings.EqualFold(strings.TrimSpace(transport), "stdio") {
				// Guarantee stdout remains strictly pure JSON-RPC frames even if logging was enabled.
				if viper.GetString("log-path") == "" {
					if viper.GetBool("log") || viper.GetBool("verbose") {
						logger.RedirectConsoleOutput(os.Stderr)
					}
				}
			}
		},
		RunE: func(cmd *cobra.Command, args []string) error {
			tMode := strings.ToLower(strings.TrimSpace(transport))
			if tMode != "stdio" && tMode != "http" {
				err := fmt.Errorf("unsupported transport %q (expected 'stdio' or 'http')", transport)
				PrintError(err)
				return err
			}

			if tMode == "http" {
				if err := mcp.ValidateLoopbackAddr(listenAddr); err != nil {
					PrintError(err)
					return err
				}
			}

			cliCtx, err := InitContext()
			if err != nil {
				PrintError(err)
				return err
			}

			srv := mcp.NewServer(mcp.Dependencies{
				Store:          cliCtx.Store,
				AddonManager:   cliCtx.AddonManager,
				ProfileManager: cliCtx.ProfileManager,
				BackupManager:  cliCtx.BackupManager,
				VendorManager:  cliCtx.VendorManager,
				AppVersion:     Version,
			}, mcp.Options{
				AllowWrites: allowWrites,
			})

			ctx, stop := signal.NotifyContext(cmd.Context(), os.Interrupt, syscall.SIGTERM)
			defer stop()

			if tMode == "stdio" {
				if err := mcp.ServeStdio(ctx, srv, cmd.InOrStdin(), OutWriter); err != nil {
					PrintError(err)
					return err
				}
				return nil
			}

			token := strings.TrimSpace(authToken)
			ephemeral := false
			if token == "" {
				if cfg, cfgErr := cliCtx.Store.GetConfig(); cfgErr == nil {
					token = strings.TrimSpace(cfg.MCPAuthToken)
				}
			}
			if token == "" {
				gen, genErr := generateEphemeralMCPToken()
				if genErr != nil {
					PrintError(genErr)
					return genErr
				}
				token = gen
				ephemeral = true
			}

			httpSrv, err := mcp.NewHTTPServer(mcp.HTTPConfig{
				Addr:   listenAddr,
				Token:  token,
				Server: srv,
			})
			if err != nil {
				PrintError(err)
				return err
			}
			if err := httpSrv.Start(); err != nil {
				PrintError(err)
				return err
			}

			fmt.Fprintf(ErrWriter, "Mundus MCP HTTP server listening on %s (allow_writes=%v)\n", httpSrv.Endpoint(), allowWrites)
			if ephemeral {
				fmt.Fprintf(ErrWriter, "Ephemeral Bearer token: %s\n", token)
			}

			<-ctx.Done()
			shutCtx, cancel := context.WithTimeout(context.Background(), 5_000_000_000)
			defer cancel()
			return httpSrv.Shutdown(shutCtx)
		},
	}

	cmd.Flags().StringVar(&transport, "transport", "stdio", "MCP transport mode ('stdio' or 'http')")
	cmd.Flags().StringVar(&listenAddr, "listen", "127.0.0.1:48321", "Loopback bind address when --transport http is used")
	cmd.Flags().BoolVar(&allowWrites, "allow-writes", false, "Enable opt-in write tools (enable/disable/install/update/backup/apply profile)")
	cmd.Flags().StringVar(&authToken, "auth-token", "", "Bearer token for --transport http (defaults to config token or generates an ephemeral token)")

	return cmd
}

func mcpConfigCmd() *cobra.Command {
	var (
		client      string
		allowWrites bool
		listenAddr  string
	)

	cmd := &cobra.Command{
		Use:   "config",
		Short: "Generate ready-to-paste MCP client configuration JSON",
		RunE: func(cmd *cobra.Command, args []string) error {
			cliPath, err := os.Executable()
			if err != nil || cliPath == "" {
				cliPath = "mundus-cli"
			}

			var token string
			var port = 48321
			if cliCtx, ctxErr := InitContext(); ctxErr == nil {
				if cfg, cfgErr := cliCtx.Store.GetConfig(); cfgErr == nil {
					token = cfg.MCPAuthToken
					if cfg.MCPHTTPPort > 0 {
						port = cfg.MCPHTTPPort
					}
				}
			}

			endpoint := ""
			if listenAddr != "" {
				endpoint = "http://" + strings.TrimSpace(listenAddr) + "/mcp"
			} else {
				endpoint = fmt.Sprintf("http://127.0.0.1:%d/mcp", port)
			}

			snippet, err := mcp.GenerateClientConfig(client, mcp.ConfigTemplateOptions{
				CLIPath:     cliPath,
				Context:     viper.GetString("context"),
				AllowWrites: allowWrites,
				Endpoint:    endpoint,
				Token:       token,
			})
			if err != nil {
				PrintError(err)
				return err
			}

			fmt.Fprintln(OutWriter, snippet)
			return nil
		},
	}

	cmd.Flags().StringVar(&client, "client", "claude", "Target MCP client ('claude', 'gemini', or 'http')")
	cmd.Flags().BoolVar(&allowWrites, "allow-writes", false, "Include --allow-writes in generated stdio args")
	cmd.Flags().StringVar(&listenAddr, "listen", "", "Override host:port endpoint for --client http")

	return cmd
}

func mcpToolsCmd() *cobra.Command {
	var allowWrites bool

	cmd := &cobra.Command{
		Use:   "tools",
		Short: "List MCP tools exposed by Mundus",
		RunE: func(cmd *cobra.Command, args []string) error {
			srv := mcp.NewServer(mcp.Dependencies{
				AppVersion: Version,
			}, mcp.Options{
				AllowWrites: allowWrites,
			})
			tools := srv.SummarizeTools()

			headers := []string{"NAME", "MODE", "DESCRIPTION"}
			rows := make([][]string, 0, len(tools))
			for _, t := range tools {
				rows = append(rows, []string{t.Name, t.Mode, t.Description})
			}

			if err := Print(tools, headers, rows); err != nil {
				PrintError(err)
				return err
			}
			return nil
		},
	}

	cmd.Flags().BoolVar(&allowWrites, "allow-writes", false, "Include opt-in write tools in the listing")
	return cmd
}

func generateEphemeralMCPToken() (string, error) {
	buf := make([]byte, 32)
	if _, err := rand.Read(buf); err != nil {
		return "", fmt.Errorf("failed to generate ephemeral MCP token: %w", err)
	}
	return hex.EncodeToString(buf), nil
}
