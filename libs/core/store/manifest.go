package store

import (
	"bufio"
	"io"
	"os"
	"strings"

	"gitlab.com/bherville/mundus/libs/core/domain"
)

// versionBoundSeparators are the operators used in ESO DependsOn version constraints,
// e.g. "LibFoo>=100" or "LibBar==42". We strip everything from the operator onward
// to recover the bare addon name.
var versionBoundSeparators = []string{">=", "<=", "==", ">", "<"}

// ParseDependsOnField parses the raw value of a "## DependsOn:" manifest line into
// a slice of clean dependency names.
//
// ESO manifests list dependencies as a whitespace-separated list of tokens, each of
// which may carry an optional version constraint suffix (e.g. "LibFoo>=100"). This
// function:
//  1. Splits on whitespace.
//  2. Strips any version-constraint suffix.
//  3. Discards empty tokens.
//
// It does NOT filter by name pattern — callers are responsible for deciding which
// dependencies are relevant (e.g. by cross-referencing installed folder names).
func ParseDependsOnField(raw string) []string {
	var deps []string
	for _, token := range strings.Fields(raw) {
		name := token
		for _, sep := range versionBoundSeparators {
			if idx := strings.Index(name, sep); idx != -1 {
				name = name[:idx]
			}
		}
		if name != "" {
			deps = append(deps, name)
		}
	}
	return deps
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
	info := ManifestInfo{}
	scanner := bufio.NewScanner(r)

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
