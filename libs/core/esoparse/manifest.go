package esoparse

import (
	"bufio"
	"bytes"
	"io"
	"os"
	"strconv"
	"strings"
)

// VersionBoundSeparators are the comparison operators used in ESO DependsOn version constraints.
var VersionBoundSeparators = []string{">=", "<=", "==", "~=", ">", "<"}

// DependencyRequirement represents a parsed addon dependency with optional version constraint.
type DependencyRequirement struct {
	Name       string
	Constraint string
	Version    string
}

// ParseDependsOnField parses the raw value of a "## DependsOn:" manifest line into
// a slice of clean dependency names.
//
// ESO manifests list dependencies as a whitespace-separated list of tokens, each of
// which may carry an optional version constraint suffix (e.g. "LibFoo>=100" or "LibBar==42").
func ParseDependsOnField(raw string) []string {
	reqs := ParseDependsOnRequirements(raw)
	names := make([]string, 0, len(reqs))
	for _, req := range reqs {
		if req.Name != "" {
			names = append(names, req.Name)
		}
	}
	return names
}

// ParseDependsOnRequirements parses the raw value of a "## DependsOn:" or "## OptionalDependsOn:"
// manifest directive into structured DependencyRequirement items.
func ParseDependsOnRequirements(raw string) []DependencyRequirement {
	var results []DependencyRequirement
	for _, token := range strings.Fields(raw) {
		name := token
		constraint := ""
		ver := ""

		for _, sep := range VersionBoundSeparators {
			if idx := strings.Index(token, sep); idx != -1 {
				name = token[:idx]
				constraint = sep
				ver = token[idx+len(sep):]
				break
			}
		}

		if name != "" {
			results = append(results, DependencyRequirement{
				Name:       name,
				Constraint: constraint,
				Version:    ver,
			})
		}
	}
	return results
}

// Manifest represents the metadata and file list parsed from an ESO addon manifest (.txt file).
type Manifest struct {
	Title             string
	Version           string
	Author            string
	APIVersion        string
	DependsOn         string
	OptionalDependsOn string
	SavedVariables    string
	Description       string
	AddOnVersion      string
	IsLibrary         bool
	Directives        map[string]string // Keyed by lowercase directive name, value cleaned of color codes
	RawDirectives     map[string]string // Keyed by lowercase directive name, raw string value
	Files             []string          // Script and asset files declared in the manifest
}

// ParseManifest reads an ESO Addon manifest file and extracts its metadata.
func ParseManifest(filePath string) (*Manifest, error) {
	file, err := os.Open(filePath)
	if err != nil {
		return nil, err
	}
	defer file.Close()

	return ParseManifestFromReader(file)
}

// ParseManifestFromReader reads an ESO Addon manifest from an io.Reader and extracts its metadata.
func ParseManifestFromReader(r io.Reader) (*Manifest, error) {
	manifest := &Manifest{
		Directives:    make(map[string]string),
		RawDirectives: make(map[string]string),
		Files:         make([]string, 0),
	}

	scanner := bufio.NewScanner(r)
	isFirstLine := true

	for scanner.Scan() {
		rawBytes := scanner.Bytes()

		// Strip UTF-8 BOM if present on the first line
		if isFirstLine {
			rawBytes = bytes.TrimPrefix(rawBytes, []byte("\xef\xbb\xbf"))
			isFirstLine = false
		}

		line := strings.TrimSpace(string(rawBytes))
		if line == "" {
			continue
		}

		// Check for manifest directives starting with "##"
		if strings.HasPrefix(line, "##") {
			content := strings.TrimSpace(line[2:])
			parts := strings.SplitN(content, ":", 2)
			if len(parts) != 2 {
				continue
			}

			key := strings.ToLower(strings.TrimSpace(parts[0]))
			rawVal := strings.TrimSpace(parts[1])
			cleanVal := CleanString(rawVal)

			manifest.Directives[key] = cleanVal
			manifest.RawDirectives[key] = rawVal

			switch key {
			case "title":
				manifest.Title = cleanVal
			case "version":
				manifest.Version = cleanVal
			case "author":
				manifest.Author = cleanVal
			case "apiversion":
				manifest.APIVersion = cleanVal
			case "dependson":
				manifest.DependsOn = cleanVal
			case "optionaldependson":
				manifest.OptionalDependsOn = cleanVal
			case "savedvariables":
				manifest.SavedVariables = cleanVal
			case "description":
				manifest.Description = cleanVal
			case "addonversion":
				manifest.AddOnVersion = cleanVal
			case "islibrary":
				if b, err := strconv.ParseBool(cleanVal); err == nil {
					manifest.IsLibrary = b
				}
			}
			continue
		}

		// Comment lines starting with ';' or '#' (single '#')
		if strings.HasPrefix(line, ";") || strings.HasPrefix(line, "#") {
			continue
		}

		// Remaining lines are script or asset file paths
		manifest.Files = append(manifest.Files, line)
	}

	if err := scanner.Err(); err != nil {
		return nil, err
	}

	return manifest, nil
}
