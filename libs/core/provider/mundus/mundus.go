package mundus

import (
	"archive/zip"
	"bytes"
	"embed"
	"fmt"
	"regexp"

	"gitlab.com/bherville/mundus/libs/core/domain"
)

//go:generate rm -rf ./embed_profiler
//go:generate cp -r ../../../../apps/mundus-profiler ./embed_profiler
//go:generate rm -f ./embed_profiler/package.json
//go:embed embed_profiler/*
var profilerFS embed.FS

// MundusProvider implements the AddonProvider interface for internal Mundus addons.
type MundusProvider struct{}

// NewMundusProvider creates a new provider.
func NewMundusProvider() *MundusProvider {
	return &MundusProvider{}
}

// Name returns the identifier for this provider.
func (p *MundusProvider) Name() string {
	return "mundus"
}

// ClearCache is a no-op for internal provider.
func (p *MundusProvider) ClearCache() {}

// Search returns the profiler if the query matches.
func (p *MundusProvider) Search(query string) ([]domain.AddonMetadata, error) {
	if query == "profiler" || query == "mundus profiler" {
		meta, _ := p.GetAddon("mundus:profiler")
		return []domain.AddonMetadata{meta}, nil
	}
	return []domain.AddonMetadata{}, nil
}

// GetAddon returns metadata for internal addons.
func (p *MundusProvider) GetAddon(id string) (domain.AddonMetadata, error) {
	if id == "mundus:profiler" {
		return domain.AddonMetadata{
			ID:          "mundus:profiler",
			Name:        "Mundus Profiler",
			Author:      "Bherville",
			Version:     p.getVersionSafe(),
			Description: "Captures real addon load times for the Mundus App. Managed automatically.",
			Category:    "Utility",
			ProviderName: "mundus",
			ChangeLog:   p.getChangeLogSafe("mundus:profiler"),
		}, nil
	}
	return domain.AddonMetadata{}, fmt.Errorf("addon not found")
}

// Download generates a ZIP archive in memory for the internal addon.
func (p *MundusProvider) Download(id string) ([]byte, error) {
	if id != "mundus:profiler" {
		return nil, fmt.Errorf("addon not found")
	}

	entries, err := profilerFS.ReadDir("embed_profiler")
	if err != nil {
		return nil, fmt.Errorf("failed to read embedded profiler: %w", err)
	}

	buf := new(bytes.Buffer)
	w := zip.NewWriter(buf)

	for _, entry := range entries {
		if entry.Name() == "package.json" {
			continue
		}

		// Create the file in the zip under the '!MundusProfiler' folder
		f, err := w.Create("!MundusProfiler/" + entry.Name())
		if err != nil {
			return nil, err
		}

		data, err := profilerFS.ReadFile("embed_profiler/" + entry.Name())
		if err != nil {
			return nil, err
		}

		_, err = f.Write(data)
		if err != nil {
			return nil, err
		}
	}

	if err := w.Close(); err != nil {
		return nil, err
	}

	return buf.Bytes(), nil
}

// GetUpdates checks an installed list against internal versions.
func (p *MundusProvider) GetUpdates(installed []domain.Addon, onProgress func(current, total int, name string)) ([]domain.AddonMetadata, error) {
	var updates []domain.AddonMetadata
	
	// Our only internal addon is mundus:profiler
	meta, _ := p.GetAddon("mundus:profiler")

	total := len(installed)
	for i, local := range installed {
		if onProgress != nil {
			onProgress(i+1, total, local.Metadata.Name)
		}
		
		if local.Metadata.ID == "mundus:profiler" {
			// Compare versions. For simplicity, just exact match.
			if local.Metadata.Version != meta.Version {
				updates = append(updates, meta)
			}
		}
	}

	return updates, nil
}

// CheckUpdate checks a single installed addon against internal version.
func (p *MundusProvider) CheckUpdate(local domain.Addon) (*domain.AddonMetadata, error) {
	if local.Metadata.ID == "mundus:profiler" {
		meta, _ := p.GetAddon("mundus:profiler")
		if local.Metadata.Version != meta.Version {
			return &meta, nil
		}
	}
	return nil, nil
}

var versionRegex = regexp.MustCompile(`(?m)^## Version:\s*([^\s\r\n]+)`)

func (p *MundusProvider) getVersionSafe() string {
	data, err := profilerFS.ReadFile("embed_profiler/!MundusProfiler.txt")
	if err != nil {
		return "1.1.0"
	}
	matches := versionRegex.FindSubmatch(data)
	if len(matches) > 1 {
		return string(matches[1])
	}
	return "1.1.0"
}

func (p *MundusProvider) getChangeLogSafe(id string) string {
	cl, _ := p.GetChangeLog(id)
	return cl
}

// GetChangeLog returns the changelog text.
func (p *MundusProvider) GetChangeLog(id string) (string, error) {
	if id == "mundus:profiler" {
		data, err := profilerFS.ReadFile("embed_profiler/CHANGELOG.md")
		if err == nil && len(data) > 0 {
			return string(data), nil
		}
		return "Initial release of Mundus Profiler.", nil
	}
	return "", nil
}

// GetCatalog retrieves the list of internally managed addons.
func (p *MundusProvider) GetCatalog() ([]domain.AddonMetadata, error) {
	meta, err := p.GetAddon("mundus:profiler")
	if err != nil {
		return nil, err
	}
	return []domain.AddonMetadata{meta}, nil
}

// GetCategories returns the categories supported by the internal provider.
func (p *MundusProvider) GetCategories() ([]domain.Category, error) {
	return []domain.Category{
		{ID: "Utility", Name: "Utility"},
	}, nil
}
