package store

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/spf13/viper"
	"gitlab.com/bherville/mundus/libs/core/logger"
)

// InitViper configures the global Viper instance.
// It sets the config file location, establishes default values,
// and binds environment variables.
func InitViper() error {
	viperMu.Lock()
	defer viperMu.Unlock()

	configDir, err := os.UserConfigDir()
	if err != nil {
		return fmt.Errorf("could not find user config directory: %w", err)
	}

	basePath := filepath.Join(configDir, "Mundus")

	// Migration logic: move old ~/.mundus to new AppData/Mundus
	if homeDir, err := os.UserHomeDir(); err == nil {
		oldBasePath := filepath.Join(homeDir, ".mundus")
		oldConfigPath := filepath.Join(oldBasePath, "config.json")
		
		// If the old config exists, we have not fully migrated yet
		if _, err := os.Stat(oldConfigPath); err == nil {
			os.MkdirAll(basePath, 0755)
			
			// Try moving the entire directory first
			if err := os.Rename(oldBasePath, basePath); err != nil {
				// Target directory likely already exists. Move contents individually to overwrite.
				
				// Helper to move file or dir silently
				moveItem := func(name string) {
					oldItem := filepath.Join(oldBasePath, name)
					newItem := filepath.Join(basePath, name)
					if _, err := os.Stat(oldItem); err == nil {
						// Remove target file if it exists to ensure Rename succeeds on Windows
						os.Remove(newItem)
						os.Rename(oldItem, newItem)
					}
				}
				
				moveItem("config.json")
				moveItem("mundus.db")
				moveItem("profiles")
				moveItem("backups")
				
				// Clean up the old directory
				os.RemoveAll(oldBasePath)
			}
		}
	}

	if err := os.MkdirAll(basePath, 0755); err != nil {
		return fmt.Errorf("failed to create base directory: %w", err)
	}

	// Set Config Name and Path
	viper.SetConfigName("config")
	viper.SetConfigType("json")
	viper.AddConfigPath(basePath)

	// Environment Variables
	viper.SetEnvPrefix("MUNDUS")
	viper.AutomaticEnv()
	// Allow mapping env vars like MUNDUS_QUEUE_CONCURRENT_DOWNLOADS to queue_concurrent_downloads
	viper.SetEnvKeyReplacer(strings.NewReplacer(".", "_", "-", "_"))

	// Default Values
	viper.SetDefault("active_backend", "esoui")
	viper.SetDefault("version", "1.0")
	viper.SetDefault("theme", "system")
	viper.SetDefault("locale", "en")
	viper.SetDefault("auto_check_updates", true)
	viper.SetDefault("auto_check_addon_updates", true)
	viper.SetDefault("share_shortener_enabled", true)
	viper.SetDefault("load_remote_media", true)
	viper.SetDefault("queue_concurrent_downloads", 3)
	viper.SetDefault("queue_concurrent_update_checks", 3)
	viper.SetDefault("queue_concurrent_auto_links", 3)
	viper.SetDefault("queue_update_check_delay_ms", 1000)

	// Attempt to read the existing config file
	if err := viper.ReadInConfig(); err != nil {
		if _, ok := err.(viper.ConfigFileNotFoundError); ok {
			logger.Info("No existing config file found, using defaults.")
			// Safe to ignore since we will write it later or rely on defaults
		} else {
			return fmt.Errorf("fatal error reading config file: %w", err)
		}
	} else {
		logger.Debugf("Loaded config from: %s", viper.ConfigFileUsed())
	}

	return nil
}
