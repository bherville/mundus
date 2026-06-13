package store

import (
	"bufio"
	"os"
	"strings"

	"github.com/mundus-app/mundus/libs/core/domain"
)

// ManifestInfo holds the metadata parsed from an ESO addon manifest (.txt file).
type ManifestInfo struct {
	Title          string
	Version        string
	Author         string
	APIVersion     string
	DependsOn      string
	SavedVariables string
	Description    string
}

// ParseManifest reads an ESO Addon manifest file and extracts its metadata.
func ParseManifest(filePath string) (ManifestInfo, error) {
	file, err := os.Open(filePath)
	if err != nil {
		return ManifestInfo{}, err
	}
	defer file.Close()

	info := ManifestInfo{}
	scanner := bufio.NewScanner(file)

	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if !strings.HasPrefix(line, "##") {
			continue // Standard lines or comments without ##
		}

		// Remove the '##' and trim any surrounding whitespace
		content := strings.TrimSpace(line[2:])
		parts := strings.SplitN(content, ":", 2)
		if len(parts) != 2 {
			continue
		}

		key := strings.ToLower(strings.TrimSpace(parts[0]))
		val := strings.TrimSpace(parts[1])

		switch key {
		case "title":
			info.Title = domain.CleanString(val)
		case "version":
			info.Version = domain.CleanString(val)
		case "author":
			info.Author = domain.CleanString(val)
		case "apiversion":
			info.APIVersion = domain.CleanString(val)
		case "dependson":
			info.DependsOn = domain.CleanString(val)
		case "savedvariables":
			info.SavedVariables = domain.CleanString(val)
		case "description":
			info.Description = domain.CleanString(val)
		}
	}

	if err := scanner.Err(); err != nil {
		return ManifestInfo{}, err
	}

	return info, nil
}
