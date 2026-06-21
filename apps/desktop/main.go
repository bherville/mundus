package main

//go:generate wails generate module

import (
	"context"
	"embed"
	"fmt"
	"log/slog"
	"os"
	"path/filepath"

	"github.com/spf13/cobra"
	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/logger"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/windows"
)

//go:embed all:frontend/dist
var frontend embed.FS

var (
	logEnabled bool
	logPath    string = filepath.Join(os.Getenv("APPDATA"), "Mundus", "mundus-crash.log")
	logFormat  string
)

type slogAdapter struct {
	logger *slog.Logger
}

func (s *slogAdapter) Print(message string)   { s.logger.Info(message) }
func (s *slogAdapter) Trace(message string)   { s.logger.Debug(message) }
func (s *slogAdapter) Debug(message string)   { s.logger.Debug(message) }
func (s *slogAdapter) Info(message string)    { s.logger.Info(message) }
func (s *slogAdapter) Warning(message string) { s.logger.Warn(message) }
func (s *slogAdapter) Error(message string)   { s.logger.Error(message) }
func (s *slogAdapter) Fatal(message string)   { s.logger.Error(message); os.Exit(1) }

func main() {
	cobra.MousetrapHelpText = ""
	
	if logPath != "" {
		os.MkdirAll(filepath.Dir(logPath), 0755)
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
			fmt.Println("\n[DEBUG] Fatal panic caught. Press Enter to close this window...")
			fmt.Scanln()
			os.Exit(1)
		}
	}()

	rootCmd := &cobra.Command{
		Use:   "desktop",
		Short: "Mundus Addon Manager",
		Run: func(cmd *cobra.Command, args []string) {
			var wailsLogger logger.Logger
			if logEnabled {
				var handler slog.Handler
				var writer = os.Stdout

				if logPath != "" {
					file, err := os.OpenFile(logPath, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0666)
					if err != nil {
						fmt.Fprintf(os.Stderr, "failed to open log file: %v\n", err)
						os.Exit(1)
					}
					writer = file
				}

				if logFormat == "text" {
					handler = slog.NewTextHandler(writer, &slog.HandlerOptions{Level: slog.LevelDebug})
				} else {
					handler = slog.NewJSONHandler(writer, &slog.HandlerOptions{Level: slog.LevelDebug})
				}

				wailsLogger = &slogAdapter{logger: slog.New(handler)}
			}

			app := NewApp()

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
					WebviewUserDataPath: filepath.Join(os.Getenv("APPDATA"), "Mundus"),
				},
				Logger: wailsLogger,
				OnStartup: func(ctx context.Context) {
					app.startup(ctx)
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

	rootCmd.Flags().BoolVar(&logEnabled, "log", false, "Enable logging")
	rootCmd.Flags().StringVar(&logPath, "log-path", logPath, "Path to the log file")
	rootCmd.Flags().StringVar(&logFormat, "log-format", "json", "Format of the logs: 'json' or 'text'")

	if err := rootCmd.Execute(); err != nil {
		if logPath != "" {
			if f, openErr := os.OpenFile(logPath, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0666); openErr == nil {
				fmt.Fprintf(f, "Execution error: %v\n", err)
				f.Close()
			}
		} else {
			fmt.Fprintln(os.Stderr, err)
		}
		fmt.Println("\n[DEBUG] Execution error. Press Enter to close this window...")
		fmt.Scanln()
		os.Exit(1)
	}

	fmt.Println("\n[DEBUG] App execution finished normally. Press Enter to close this window...")
	fmt.Scanln()
}
