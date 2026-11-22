package store

import (
	"io"
	"os"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/esoparse"
)

// ParseDependsOnField parses the raw value of a "## DependsOn:" manifest line into
// a slice of clean dependency names.
func ParseDependsOnField(raw string) []string {
	return esoparse.ParseDependsOnField(raw)
}

// ManifestInfo holds the metadata parsed from an ESO addon manifest (.txt file).
type ManifestInfo struct {
	Title          string
	Version        string
	Author         string
	APIVersion     string
	DependsOn      string
	SavedVariables string
	Description    string
	IsLibrary      bool
}

// ParseManifest reads an ESO Addon manifest file and extracts its metadata.
func ParseManifest(filePath string) (ManifestInfo, error) {
	file, err := os.Open(filePath)
	if err != nil {
		return ManifestInfo{}, err
	}
	defer file.Close()

	return ParseManifestFromReader(file)
}

// ParseManifestFromReader reads an ESO Addon manifest file from a reader and extracts its metadata.
func ParseManifestFromReader(r io.Reader) (ManifestInfo, error) {
	m, err := esoparse.ParseManifestFromReader(r)
	if err != nil {
		return ManifestInfo{}, err
	}

	return ManifestInfo{
		Title:          domain.CleanString(m.Title),
		Version:        domain.CleanString(m.Version),
		Author:         domain.CleanString(m.Author),
		APIVersion:     domain.CleanString(m.APIVersion),
		DependsOn:      domain.CleanString(m.DependsOn),
		SavedVariables: domain.CleanString(m.SavedVariables),
		Description:    domain.CleanString(m.Description),
		IsLibrary:      m.IsLibrary,
	}, nil
}
