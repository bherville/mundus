package mundus

import (
	"archive/zip"
	"bytes"
	"embed"
	"fmt"
	"io/fs"
	"regexp"
	"strings"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/logger"
)

//go:generate node ../../../../tools/copy-addons-to-embed.js
//go:embed embed_addons/*
var addonsFS embed.FS

var (
	titleRegex   = regexp.MustCompile(`(?m)^## Title:\s*(.+)`)
	authorRegex  = regexp.MustCompile(`(?m)^## Author:\s*(.+)`)
	versionRegex = regexp.MustCompile(`(?m)^## Version:\s*(.+)`)
	descRegex    = regexp.MustCompile(`(?m)^## Description:\s*(.+)`)
)

type InternalAddon struct {
	ID         string
	SourceDir  string
	FolderName string
	Metadata   domain.AddonMetadata
}

// MundusProvider implements the AddonProvider interface for internal Mundus addons.
type MundusProvider struct {
	addons map[string]InternalAddon
}

// NewMundusProvider creates a new provider.
func NewMundusProvider() *MundusProvider {
	p := &MundusProvider{
		addons: make(map[string]InternalAddon),
	}
	p.loadAddons()
	return p
}

func (p *MundusProvider) loadAddons() {
	entries, err := addonsFS.ReadDir("embed_addons")
	if err != nil {
		logger.Errorf("Failed to read embed_addons: %v", err)
		return
	}

	for _, entry := range entries {
		if !entry.IsDir() {
			continue
		}

		addonName := entry.Name()
		dirPath := "embed_addons/" + addonName

		// Find the manifest file
		files, err := addonsFS.ReadDir(dirPath)
		if err != nil {
			continue
		}

		var manifestFile string
		for _, f := range files {
			if strings.HasSuffix(f.Name(), ".txt") {
				// Read it to see if it's a manifest
				data, _ := addonsFS.ReadFile(dirPath + "/" + f.Name())
				if titleRegex.Match(data) {
					manifestFile = f.Name()
					break
				}
			}
		}

		if manifestFile == "" {
			continue
		}

		data, _ := addonsFS.ReadFile(dirPath + "/" + manifestFile)

		title := extractGroup(titleRegex, data, addonName)
		author := extractGroup(authorRegex, data, "Unknown")
		version := extractGroup(versionRegex, data, "1.0.0")
		desc := extractGroup(descRegex, data, "")

		// Read CHANGELOG.md
		changelog := ""
		clData, err := addonsFS.ReadFile(dirPath + "/CHANGELOG.md")
		if err == nil {
			changelog = string(clData)
		}

		addonIDPart := addonName
		if strings.HasPrefix(addonName, "mundus-") {
			addonIDPart = strings.TrimPrefix(addonName, "mundus-")
		}
		id := "mundus:" + addonIDPart

		p.addons[id] = InternalAddon{
			ID:         id,
			SourceDir:  addonName,
			FolderName: strings.TrimSuffix(manifestFile, ".txt"),
			Metadata: domain.AddonMetadata{
				ID:           id,
				Name:         title,
				Author:       author,
				Version:      version,
				Description:  desc,
				Category:     "Utility",
				ProviderName: "mundus",
				ChangeLog:    changelog,
			},
		}
	}
}

func extractGroup(re *regexp.Regexp, data []byte, def string) string {
	m := re.FindSubmatch(data)
	if len(m) > 1 {
		return strings.TrimSpace(string(m[1]))
	}
	return def
}

// Name returns the identifier for this provider.
func (p *MundusProvider) Name() string { return "mundus" }

// GetProviders returns list of available sub-providers.
func (p *MundusProvider) GetProviders() []domain.ProviderInfo {
	return []domain.ProviderInfo{
		{
			ID:   domain.ProviderMundus,
			Name: "Mundus",
		},
	}
}

// ClearCache is a no-op for internal provider.
func (p *MundusProvider) ClearCache() {}

// Search returns addons matching the query string.
func (p *MundusProvider) Search(query string, provider domain.ProviderInfo) ([]domain.AddonMetadata, error) {
	var results []domain.AddonMetadata
	query = strings.ToLower(query)
	for _, addon := range p.addons {
		if strings.Contains(strings.ToLower(addon.Metadata.Name), query) || strings.Contains(strings.ToLower(addon.Metadata.ID), query) {
			results = append(results, addon.Metadata)
		}
	}
	return results, nil
}

// GetAddon returns metadata for internal addons.
func (p *MundusProvider) GetAddon(id string) (domain.AddonMetadata, error) {
	if addon, ok := p.addons[id]; ok {
		return addon.Metadata, nil
	}
	return domain.AddonMetadata{}, fmt.Errorf("addon not found")
}

// Download generates a ZIP archive in memory for the internal addon.
func (p *MundusProvider) Download(id string) ([]byte, error) {
	addon, ok := p.addons[id]
	if !ok {
		return nil, fmt.Errorf("addon not found")
	}

	dirPath := "embed_addons/" + addon.SourceDir
	var allFiles []string

	err := fs.WalkDir(addonsFS, dirPath, func(path string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if !d.IsDir() {
			allFiles = append(allFiles, path)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}

	buf := new(bytes.Buffer)
	w := zip.NewWriter(buf)

	for _, filePath := range allFiles {
		data, err := addonsFS.ReadFile(filePath)
		if err != nil {
			return nil, err
		}

		// Calculate relative path inside zip
		relPath := strings.TrimPrefix(filePath, dirPath+"/")
		zipPath := addon.FolderName + "/" + relPath

		f, err := w.Create(zipPath)
		if err != nil {
			return nil, err
		}
		if _, err := f.Write(data); err != nil {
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
	total := len(installed)
	for i, local := range installed {
		if onProgress != nil {
			onProgress(i+1, total, local.Metadata.Name)
		}
		if meta, ok := p.addons[local.Metadata.ID]; ok {
			if local.Metadata.Version != meta.Metadata.Version {
				updates = append(updates, meta.Metadata)
			}
		}
	}
	return updates, nil
}

// CheckUpdate checks a single installed addon against internal version.
func (p *MundusProvider) CheckUpdate(local domain.Addon) (*domain.AddonMetadata, error) {
	if meta, ok := p.addons[local.Metadata.ID]; ok {
		if local.Metadata.Version != meta.Metadata.Version {
			m := meta.Metadata
			return &m, nil
		}
	}
	return nil, nil
}

// GetChangeLog returns the changelog text.
func (p *MundusProvider) GetChangeLog(id string) (string, error) {
	if addon, ok := p.addons[id]; ok {
		return addon.Metadata.ChangeLog, nil
	}
	return "", fmt.Errorf("addon not found")
}

// GetCatalog retrieves the entire catalog of addons.
func (p *MundusProvider) GetCatalog(provider domain.ProviderInfo) ([]domain.AddonMetadata, error) {
	var results []domain.AddonMetadata
	for _, addon := range p.addons {
		results = append(results, addon.Metadata)
	}
	return results, nil
}

// GetCategories returns a hardcoded list of categories, or dynamically groups them.
func (p *MundusProvider) GetCategories(provider domain.ProviderInfo) ([]domain.Category, error) {
	return []domain.Category{
		{ID: "Utility", Name: "Utility"},
	}, nil
}
