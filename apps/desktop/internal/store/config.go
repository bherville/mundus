package store

import (
	"encoding/json"
	"os"
)

// Config holds the application configuration.
type Config struct {
	AddonPath          string            `json:"addon_path"`
	SavedVariablesPath string            `json:"saved_variables_path"`
	ActiveBackend      string            `json:"active_backend"`
	APIKeys            map[string]string `json:"api_keys"`
	Version            string            `json:"version"`
	SetupComplete      bool              `json:"setup_complete"` // True if setup wizard is done
	AutoCheckUpdates   bool              `json:"auto_check_updates"`
	LastUpdateCheck    string            `json:"last_update_check"`
	Theme              string            `json:"theme"`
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
	if config.Theme == "" {
		config.Theme = "system"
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
