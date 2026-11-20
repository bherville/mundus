package cli

import (
	"fmt"
	"io"
	"os"
	"strings"

	"github.com/spf13/cobra"
	"github.com/spf13/viper"
	"gitlab.com/bherville/mundus/libs/core/logger"
	"gitlab.com/bherville/mundus/libs/core/store"
)

// Version is set at build time via -ldflags "-X gitlab.com/bherville/mundus/apps/cli/internal/cli.Version=x.y.z"
var Version = "dev"

var rootCmd = &cobra.Command{
	Use:     "mundus-cli",
	Short:   "Command line interface for Mundus Addon Manager",
	Long:    `mundus-cli is a fast and flexible CLI to manage your Elder Scrolls Online addons.`,
	Version: Version,
}

// Execute adds all child commands to the root command and sets flags appropriately.
func Execute() error {
	return rootCmd.Execute()
}

// RootCmd returns the root cobra command for documentation and testing introspection.
func RootCmd() *cobra.Command {
	return rootCmd
}

func init() {
	cobra.OnInitialize(initConfig)

	rootCmd.PersistentFlags().StringP("output", "o", "table", "Output format (table, json, yaml)")
	rootCmd.PersistentFlags().BoolP("verbose", "v", false, "Enable verbose output")
	rootCmd.PersistentFlags().StringP("context", "c", "", "Override the active context for this command")

	rootCmd.PersistentFlags().Bool("log", false, "Enable logging to file or standard out")
	rootCmd.PersistentFlags().String("log-path", "", "Path to the log file")
	rootCmd.PersistentFlags().String("log-format", "text", "Format of the logs: 'json' or 'text'")
	rootCmd.PersistentFlags().String("log-level", "info", "Log level (debug, info, warn, error)")

	bindPersistentFlags()

	rootCmd.AddCommand(VendorsCmd())
	rootCmd.AddCommand(VendorsCmd())
	rootCmd.AddCommand(CharactersCmd())
	rootCmd.AddCommand(MCPCmd())
}

func bindPersistentFlags() {
	_ = viper.BindPFlag("output", rootCmd.PersistentFlags().Lookup("output"))
	_ = viper.BindPFlag("verbose", rootCmd.PersistentFlags().Lookup("verbose"))
	_ = viper.BindPFlag("context", rootCmd.PersistentFlags().Lookup("context"))

	_ = viper.BindPFlag("log", rootCmd.PersistentFlags().Lookup("log"))
	_ = viper.BindPFlag("log-path", rootCmd.PersistentFlags().Lookup("log-path"))
	_ = viper.BindPFlag("log-format", rootCmd.PersistentFlags().Lookup("log-format"))
	_ = viper.BindPFlag("log-level", rootCmd.PersistentFlags().Lookup("log-level"))
}

func isStdioMCPArgs(args []string) bool {
	hasMCP := false
	hasServe := false
	isHTTP := false
	for i := 0; i < len(args); i++ {
		arg := args[i]
		if arg == "mcp" {
			hasMCP = true
		} else if arg == "serve" {
			hasServe = true
		} else if arg == "--transport=http" || (arg == "--transport" && i+1 < len(args) && strings.EqualFold(args[i+1], "http")) {
			isHTTP = true
		}
	}
	return hasMCP && hasServe && !isHTTP
}

func initConfig() {
	bindPersistentFlags()
	if err := store.InitViper(); err != nil {
		fmt.Fprintf(os.Stderr, "Failed to initialize configuration: %v\n", err)
	}

	logEnabled := viper.GetBool("log")
	logPath := viper.GetString("log-path")
	logFormat := viper.GetString("log-format")
	logLevel := viper.GetString("log-level")

	if viper.GetBool("verbose") {
		logLevel = "debug"
		if !viper.IsSet("log") {
			logEnabled = true
		}
	}

	var consoleWriter io.Writer = os.Stdout
	if isStdioMCPArgs(os.Args) {
		consoleWriter = os.Stderr
	}

	if err := logger.InitLoggerWithWriter(logEnabled, consoleWriter, logPath, logFormat, logLevel); err != nil {
		fmt.Fprintf(os.Stderr, "Failed to initialize logger: %v\n", err)
	}

	if viper.GetBool("verbose") {
		logger.Debug("Verbose mode enabled")
	}
}
