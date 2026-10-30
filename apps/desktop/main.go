package main

//go:generate wails generate module

import (
	"context"
	"embed"
	"fmt"
	"os"
	"path/filepath"
	"runtime/debug"
	"strings"

	"github.com/spf13/cobra"
	"github.com/spf13/viper"
	"github.com/wailsapp/wails/v2"
	wailslogger "github.com/wailsapp/wails/v2/pkg/logger"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/mac"
	"github.com/wailsapp/wails/v2/pkg/options/windows"

	"gitlab.com/bherville/mundus/libs/core/logger"
	"gitlab.com/bherville/mundus/libs/core/store"
)

//go:embed all:frontend/dist
var frontend embed.FS

var (
	logEnabled bool
	logPath    string
	logFormat  string
	logLevel   string
)

func init() {
	if configDir, err := os.UserConfigDir(); err == nil {
		logPath = filepath.Join(configDir, "Mundus", "mundus.log")
	} else {
		logPath = filepath.Join(os.TempDir(), "mundus.log")
	}
}

func getWebviewUserDataPath() string {
	if cacheDir, err := os.UserCacheDir(); err == nil {
		p := filepath.Join(cacheDir, "Mundus", "WebView2")
		_ = os.MkdirAll(p, 0755)
		return p
	}
	p := filepath.Join(os.TempDir(), "Mundus", "WebView2")
	_ = os.MkdirAll(p, 0755)
	return p
}

func main() {
	cobra.MousetrapHelpText = ""
	
	if logPath != "" {
		os.MkdirAll(filepath.Dir(logPath), 0755)
		if crashFile, err := os.OpenFile(logPath, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0666); err == nil {
			_ = debug.SetCrashOutput(crashFile, debug.CrashOptions{})
			_ = crashFile.Close()
		}
		// We temporarily disable redirecting stdout/stderr so we can see raw loader panics in CMD
		// f, err := os.OpenFile(logPath, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0666)
		// if err == nil {
		// 	os.Stdout = f
		// 	os.Stderr = f
		// }
	}

	defer func() {
		if r := recover(); r != nil {
			msg := fmt.Sprintf("Fatal panic: %v", r)
			if logPath != "" {
				if f, err := os.OpenFile(logPath, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0666); err == nil {
					fmt.Fprintln(f, msg)
					f.Close()
				}
			} else {
				fmt.Fprintln(os.Stderr, msg)
			}
			os.Exit(1)
		}
	}()

	rootCmd := &cobra.Command{
		Use:   "desktop",
		Short: "Mundus Addon Manager",
		Run: func(cmd *cobra.Command, args []string) {
			if err := store.InitViper(); err != nil {
				fmt.Fprintf(os.Stderr, "Failed to initialize configuration: %v\n", err)
			}

			var wailsLogger wailslogger.Logger

			// Bind Cobra flags to Viper
			viper.BindPFlag("log", cmd.Flags().Lookup("log"))
			viper.BindPFlag("log-path", cmd.Flags().Lookup("log-path"))
			viper.BindPFlag("log-format", cmd.Flags().Lookup("log-format"))
			viper.BindPFlag("log-level", cmd.Flags().Lookup("log-level"))

			// Initialize global logger using Viper
			if err := logger.InitLogger(
				viper.GetBool("log"),
				viper.GetString("log-path"),
				viper.GetString("log-format"),
				viper.GetString("log-level"),
			); err != nil {
				fmt.Fprintf(os.Stderr, "Failed to initialize logger: %v\n", err)
			}

			if logEnabled {
				wailsLogger = logger.Wails()
			}

			var initialURI string
			for _, arg := range os.Args[1:] {
				cleanArg := strings.Trim(strings.TrimSpace(arg), `"'`)
				lower := strings.ToLower(cleanArg)
				if strings.HasPrefix(lower, "mundus://") ||
					strings.HasPrefix(lower, "mundus:") ||
					strings.HasPrefix(lower, "http://") ||
					strings.HasPrefix(lower, "https://") {
					initialURI = cleanArg
					break
				}
			}

			app := NewApp(initialURI)

			err := wails.Run(&options.App{
				Title:            "Mundus Addon Manager",
				Width:            1024,
				Height:           768,
				MinWidth:         900,
				MinHeight:        600,
				BackgroundColour: &options.RGBA{R: 255, G: 255, B: 255, A: 0},
				AssetServer: &assetserver.Options{
					Assets: frontend,
				},
				Windows: &windows.Options{
					WebviewUserDataPath:                 getWebviewUserDataPath(),
					WebviewDisableRendererCodeIntegrity: true,
					ResizeDebounceMS:                    50,
					WebviewGpuIsDisabled:                os.Getenv("MUNDUS_DISABLE_GPU") == "1",
				},
				Mac: &mac.Options{
					OnUrlOpen: func(url string) {
						app.handleUrlOpen(url)
					},
				},
				SingleInstanceLock: &options.SingleInstanceLock{
					UniqueId: "gitlab.com.bherville.mundus.desktop",
					OnSecondInstanceLaunch: func(data options.SecondInstanceData) {
						app.onSecondInstanceLaunch(data)
					},
				},
				Logger: wailsLogger,
				OnStartup: func(ctx context.Context) {
					app.startup(ctx)
				},
				OnBeforeClose: func(ctx context.Context) (prevent bool) {
					return app.beforeClose(ctx)
				},
				OnShutdown: func(ctx context.Context) {
					app.shutdown(ctx)
				},
				Bind: []interface{}{
					app,
				},
			})

			if err != nil {
				panic(err)
			}
		},
	}

	rootCmd.Flags().BoolVar(&logEnabled, "log", true, "Enable logging")
	rootCmd.Flags().StringVar(&logPath, "log-path", logPath, "Path to the log file")
	rootCmd.Flags().StringVar(&logFormat, "log-format", "json", "Format of the logs: 'json' or 'text'")
	rootCmd.Flags().StringVar(&logLevel, "log-level", "info", "Log level (debug, info, warn, error)")

	if err := rootCmd.Execute(); err != nil {
		if logPath != "" {
			if f, openErr := os.OpenFile(logPath, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0666); openErr == nil {
				fmt.Fprintf(f, "Execution error: %v\n", err)
				f.Close()
			}
		} else {
			fmt.Fprintln(os.Stderr, err)
		}
		os.Exit(1)
	}

}
