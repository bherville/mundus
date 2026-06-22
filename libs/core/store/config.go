package store

import (
	"encoding/json"
	"os"
)

// Config holds the application configuration.
type S3Config struct {
	Endpoint  string `json:"endpoint"`
	Region    string `json:"region"`
	Bucket    string `json:"bucket"`
	AccessKey string `json:"access_key"`
	SecretKey string `json:"secret_key"`
}

type Context struct {
	Name               string `json:"name"`
	AddonPath          string `json:"addon_path"`
	SavedVariablesPath string `json:"saved_variables_path"`
}

type Config struct {
	AddonPath          string            `json:"addon_path"` // Deprecated: use Contexts
	SavedVariablesPath string            `json:"saved_variables_path"` // Deprecated: use Contexts
	Contexts           map[string]Context `json:"contexts"`
	DefaultContext     string            `json:"default_context"`
	BackupPath         string            `json:"backup_path"`
	CloudProvider      string            `json:"cloud_provider"` // "local", "gdrive", "s3"
	CloudBackupPrefix  string            `json:"cloud_backup_prefix"`
	S3Config           S3Config          `json:"s3_config"`
	GDriveToken        string            `json:"gdrive_token"`
	ActiveBackend      string            `json:"active_backend"`
	APIKeys            map[string]string `json:"api_keys"`
	Version            string            `json:"version"`
	SetupComplete      bool              `json:"setup_complete"` // True if setup wizard is done
	IgnoredAppVersion  string            `json:"ignored_app_version"`
	UpdateCheckPrompted bool              `json:"update_check_prompted"`
	AutoCheckUpdates            bool              `json:"auto_check_updates"`
	LastUpdateCheck             string            `json:"last_update_check"`
	Theme                       string            `json:"theme"`
	QueueConcurrentDownloads    int               `json:"queue_concurrent_downloads"`
	QueueConcurrentUpdateChecks int               `json:"queue_concurrent_update_checks"`
	QueueConcurrentAutoLinks    int               `json:"queue_concurrent_auto_links"`
	QueueUpdateCheckDelayMs     int               `json:"queue_update_check_delay_ms"`
	WindowWidth                 int               `json:"window_width,omitempty"`
	WindowHeight                int               `json:"window_height,omitempty"`
	WindowPosX                  int               `json:"window_pos_x,omitempty"`
	WindowPosY                  int               `json:"window_pos_y,omitempty"`
	WindowMaximized             bool              `json:"window_maximized,omitempty"`
}

// GetConfig retrieves the application configuration.
func (s *LocalStore) GetConfig() (Config, error) {
	data, err := os.ReadFile(s.configPath)
	if err != nil {
		if os.IsNotExist(err) {
			// Return default config if missing
			return Config{
				ActiveBackend: "esoui",
				APIKeys:       make(map[string]string),
				Contexts:      make(map[string]Context),
				Version:       "1.0",
				Theme:         "system",
			}, nil
		}
		return Config{}, err
	}

	var config Config
	if err := json.Unmarshal(data, &config); err != nil {
		return Config{}, err
	}

	if config.APIKeys == nil {
		config.APIKeys = make(map[string]string)
	}
	if config.Contexts == nil {
		config.Contexts = make(map[string]Context)
	}

	// Migrate old AddonPath to a Default context if contexts are empty
	if len(config.Contexts) == 0 && config.AddonPath != "" {
		config.Contexts["Live"] = Context{
			Name:               "Live",
			AddonPath:          config.AddonPath,
			SavedVariablesPath: config.SavedVariablesPath,
		}
		config.DefaultContext = "Live"
	}

	if config.Theme == "" {
		config.Theme = "system"
	}
	if config.QueueConcurrentDownloads <= 0 {
		config.QueueConcurrentDownloads = 3
	}
	if config.QueueConcurrentUpdateChecks <= 0 {
		config.QueueConcurrentUpdateChecks = 3
	}
	if config.QueueConcurrentAutoLinks <= 0 {
		config.QueueConcurrentAutoLinks = 3
	}
	if config.QueueUpdateCheckDelayMs <= 0 {
		config.QueueUpdateCheckDelayMs = 1000 // 1 second delay by default
	}

	// Populate deprecated fields with the active context for backwards compatibility
	activeCtx := s.activeContext
	if activeCtx == "" {
		activeCtx = config.DefaultContext
	}
	if ctx, ok := config.Contexts[activeCtx]; ok {
		config.AddonPath = ctx.AddonPath
		config.SavedVariablesPath = ctx.SavedVariablesPath
	}

	return config, nil
}

// SaveConfig persists the application configuration.
func (s *LocalStore) SaveConfig(cfg Config) error {
	if cfg.APIKeys == nil {
		cfg.APIKeys = make(map[string]string)
	}

	data, err := json.MarshalIndent(cfg, "", "  ")
	if err != nil {
		return err
	}

	return os.WriteFile(s.configPath, data, 0644)
}
