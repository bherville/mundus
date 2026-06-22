package profile

import (
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"time"

	"github.com/google/uuid"
	"gitlab.com/bherville/mundus/libs/core/logger"
	"gitlab.com/bherville/mundus/libs/core/store"
)

type Profile struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	CreatedAt time.Time `json:"created_at"`
}

type Manager struct {
	storer store.LocalStorer
}

func NewManager(storer store.LocalStorer) *Manager {
	return &Manager{storer: storer}
}

func (m *Manager) getProfilesDir() (string, error) {
	homeDir, err := os.UserHomeDir()
	if err != nil {
		return "", err
	}
	dir := filepath.Join(homeDir, ".mundus", "profiles")
	if err := os.MkdirAll(dir, 0755); err != nil {
		return "", err
	}
	return dir, nil
}

func (m *Manager) getManifestPath() (string, error) {
	dir, err := m.getProfilesDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(dir, "profiles.json"), nil
}

func (m *Manager) getTargetFile() (string, error) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return "", err
	}
	if cfg.AddonPath == "" {
		return "", fmt.Errorf("addon path not configured")
	}
	// The AddonPath is typically .../live/AddOns
	// The settings file is .../live/AddOnSettings.txt
	parentDir := filepath.Dir(cfg.AddonPath)
	return filepath.Join(parentDir, "AddOnSettings.txt"), nil
}

func (m *Manager) ListProfiles() ([]Profile, error) {
	manifestPath, err := m.getManifestPath()
	if err != nil {
		return nil, err
	}

	data, err := os.ReadFile(manifestPath)
	if err != nil {
		if os.IsNotExist(err) {
			return []Profile{}, nil
		}
		return nil, err
	}

	var profiles []Profile
	if err := json.Unmarshal(data, &profiles); err != nil {
		return nil, err
	}
	return profiles, nil
}

func (m *Manager) SaveProfile(name string) error {
	logger.Infof("Saving new profile: %s", name)
	targetFile, err := m.getTargetFile()
	if err != nil {
		return err
	}

	if _, err := os.Stat(targetFile); os.IsNotExist(err) {
		return fmt.Errorf("AddOnSettings.txt not found. Have you logged into the game yet?")
	}

	id := uuid.New().String()
	profilesDir, err := m.getProfilesDir()
	if err != nil {
		return err
	}
	
	// Copy AddOnSettings.txt to profilesDir/id.txt
	destPath := filepath.Join(profilesDir, id+".txt")
	if err := copyFile(targetFile, destPath); err != nil {
		return fmt.Errorf("failed to copy settings file: %w", err)
	}
	logger.Debugf("Copied settings file to %s", destPath)

	profiles, err := m.ListProfiles()
	if err != nil {
		return err
	}

	profiles = append(profiles, Profile{
		ID:        id,
		Name:      name,
		CreatedAt: time.Now(),
	})

	return m.saveManifest(profiles)
}

func (m *Manager) ApplyProfile(id string) error {
	logger.Infof("Applying profile ID: %s", id)
	profilesDir, err := m.getProfilesDir()
	if err != nil {
		return err
	}

	sourcePath := filepath.Join(profilesDir, id+".txt")
	if _, err := os.Stat(sourcePath); os.IsNotExist(err) {
		return fmt.Errorf("profile data not found")
	}

	targetFile, err := m.getTargetFile()
	if err != nil {
		return err
	}

	if err := copyFile(sourcePath, targetFile); err != nil {
		return fmt.Errorf("failed to apply profile: %w", err)
	}

	logger.Debugf("Successfully applied profile %s to %s", id, targetFile)

	return nil
}

func (m *Manager) DeleteProfile(id string) error {
	profiles, err := m.ListProfiles()
	if err != nil {
		return err
	}

	var updated []Profile
	for _, p := range profiles {
		if p.ID != id {
			updated = append(updated, p)
		}
	}

	if err := m.saveManifest(updated); err != nil {
		return err
	}

	profilesDir, err := m.getProfilesDir()
	if err != nil {
		return err
	}
	os.Remove(filepath.Join(profilesDir, id+".txt"))

	return nil
}

func (m *Manager) saveManifest(profiles []Profile) error {
	manifestPath, err := m.getManifestPath()
	if err != nil {
		return err
	}

	data, err := json.MarshalIndent(profiles, "", "  ")
	if err != nil {
		return err
	}

	return os.WriteFile(manifestPath, data, 0644)
}

func copyFile(src, dst string) error {
	sourceFileStat, err := os.Stat(src)
	if err != nil {
		return err
	}

	if !sourceFileStat.Mode().IsRegular() {
		return fmt.Errorf("%s is not a regular file", src)
	}

	source, err := os.Open(src)
	if err != nil {
		return err
	}
	defer source.Close()

	destination, err := os.Create(dst)
	if err != nil {
		return err
	}
	defer destination.Close()

	_, err = io.Copy(destination, source)
	return err
}
