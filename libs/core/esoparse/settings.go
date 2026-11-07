package esoparse

import (
	"bufio"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
)

// SettingsEntry represents a single addon toggle in a section.
type SettingsEntry struct {
	AddonDir string
	Enabled  bool
}

// SettingsSection represents a section in AddOnSettings.txt (e.g. #Default, #NA Megaserver-Valmorian).
type SettingsSection struct {
	Header  string          // Raw header string with leading '#', e.g. "#Default"
	Entries []SettingsEntry // Ordered entries
}

// SettingsFile represents the parsed AddOnSettings.txt file.
type SettingsFile struct {
	PreSectionLines []string           // Directives and comments before the first section
	Sections        []*SettingsSection // All sections in the file
	LegacyEntries   map[string]bool    // Addons configured via legacy "SET AddonEnabled." syntax
	LineEnding      string             // "\n" or "\r\n"
}

// NewSettingsFile creates an empty SettingsFile with ESO defaults.
func NewSettingsFile() *SettingsFile {
	return &SettingsFile{
		PreSectionLines: []string{
			"#Version 101038",
			"#AddOnsEnabled 1",
		},
		Sections: []*SettingsSection{
			{
				Header:  "#Default",
				Entries: make([]SettingsEntry, 0),
			},
		},
		LegacyEntries: make(map[string]bool),
		LineEnding:    "\n",
	}
}

// isMetadataDirective checks if a line is a file-level metadata directive rather than a section header.
func isMetadataDirective(line string) bool {
	lower := strings.ToLower(strings.TrimSpace(line))
	return strings.HasPrefix(lower, "#version") ||
		strings.HasPrefix(lower, "#acknowledgedoutofdateaddonsversion") ||
		strings.HasPrefix(lower, "#addonsenabled") ||
		strings.HasPrefix(lower, "#loadoutofdateaddons")
}

// ParseAddOnSettings parses AddOnSettings.txt content from an io.Reader.
func ParseAddOnSettings(r io.Reader) (*SettingsFile, error) {
	sf := &SettingsFile{
		PreSectionLines: make([]string, 0),
		Sections:        make([]*SettingsSection, 0),
		LegacyEntries:   make(map[string]bool),
		LineEnding:      "\n",
	}

	scanner := bufio.NewScanner(r)
	var currentSec *SettingsSection

	for scanner.Scan() {
		rawLine := scanner.Text()
		trimmed := strings.TrimSpace(rawLine)
		if trimmed == "" {
			continue
		}

		// Check for legacy SET AddonEnabled format
		if strings.HasPrefix(trimmed, "SET AddonEnabled.") {
			parts := strings.Split(trimmed, `"`)
			if len(parts) >= 4 {
				addonDir := parts[1]
				value := parts[3]
				sf.LegacyEntries[addonDir] = (value == "1")
			}
			continue
		}

		// Check for directives or section headers starting with '#'
		if strings.HasPrefix(trimmed, "#") {
			if isMetadataDirective(trimmed) {
				if currentSec == nil {
					sf.PreSectionLines = append(sf.PreSectionLines, rawLine)
				}
				continue
			}

			// New section header
			currentSec = &SettingsSection{
				Header:  trimmed,
				Entries: make([]SettingsEntry, 0),
			}
			sf.Sections = append(sf.Sections, currentSec)
			continue
		}

		// Otherwise, parse entry: <AddonDir> <0|1>
		fields := strings.Fields(trimmed)
		if len(fields) >= 2 {
			valStr := fields[len(fields)-1]
			if valStr == "0" || valStr == "1" {
				addonDir := strings.Join(fields[:len(fields)-1], " ")
				enabled := (valStr == "1")

				if currentSec == nil {
					// Auto-create #Default if entries appear before any section header
					currentSec = &SettingsSection{
						Header:  "#Default",
						Entries: make([]SettingsEntry, 0),
					}
					sf.Sections = append(sf.Sections, currentSec)
				}
				currentSec.Entries = append(currentSec.Entries, SettingsEntry{
					AddonDir: addonDir,
					Enabled:  enabled,
				})
			}
		}
	}

	if err := scanner.Err(); err != nil {
		return nil, err
	}

	return sf, nil
}

// ParseAddOnSettingsFile parses AddOnSettings.txt from disk.
func ParseAddOnSettingsFile(path string) (*SettingsFile, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}

	sf, err := ParseAddOnSettings(strings.NewReader(string(data)))
	if err != nil {
		return nil, err
	}

	if strings.Contains(string(data), "\r\n") {
		sf.LineEnding = "\r\n"
	} else {
		sf.LineEnding = "\n"
	}

	return sf, nil
}

// ScopedEnabledMap resolves the effective enabled state for all addons under a given scope.
func (sf *SettingsFile) ScopedEnabledMap(scope string, accountChars []string) map[string]bool {
	enabledMap := make(map[string]bool)

	// Normalize scope
	scope = strings.TrimSpace(scope)
	if strings.EqualFold(scope, "global") {
		scope = ""
	}

	targetSection := ""
	isCharScope := false
	if strings.HasPrefix(scope, "char:") {
		targetSection = strings.TrimPrefix(scope, "char:")
		isCharScope = true
	} else if scope != "" && !strings.HasPrefix(scope, "account:") {
		targetSection = scope
		isCharScope = true
	}

	accountCharSet := make(map[string]bool)
	for _, c := range accountChars {
		clean := strings.TrimPrefix(c, "char:")
		accountCharSet[strings.ToLower(clean)] = true
	}

	defaultMap := make(map[string]bool)
	charSectionMaps := make(map[string]map[string]bool)

	for _, sec := range sf.Sections {
		secName := strings.TrimSpace(strings.TrimPrefix(sec.Header, "#"))
		if strings.EqualFold(secName, "Default") {
			for _, entry := range sec.Entries {
				defaultMap[entry.AddonDir] = entry.Enabled
			}
		} else {
			sMap := make(map[string]bool)
			for _, entry := range sec.Entries {
				sMap[entry.AddonDir] = entry.Enabled
			}
			charSectionMaps[secName] = sMap
		}
	}

	// 1. Character Scope
	if isCharScope {
		for k, v := range defaultMap {
			enabledMap[k] = v
		}
		for secName, sMap := range charSectionMaps {
			if strings.EqualFold(secName, targetSection) {
				for k, v := range sMap {
					enabledMap[k] = v
				}
				break
			}
		}
		for k, v := range sf.LegacyEntries {
			if _, exists := enabledMap[k]; !exists {
				enabledMap[k] = v
			}
		}
		return enabledMap
	}

	// 2. Account Scope
	if strings.HasPrefix(scope, "account:") {
		matchedCharMaps := make([]map[string]bool, 0)
		for secName, sMap := range charSectionMaps {
			if accountCharSet[strings.ToLower(secName)] {
				matchedCharMaps = append(matchedCharMaps, sMap)
			}
		}

		if len(matchedCharMaps) > 0 {
			allAddons := make(map[string]bool)
			for k := range defaultMap {
				allAddons[k] = true
			}
			for _, m := range matchedCharMaps {
				for k := range m {
					allAddons[k] = true
				}
			}

			for addon := range allAddons {
				foundInChar := false
				anyEnabled := false
				for _, m := range matchedCharMaps {
					if en, ok := m[addon]; ok {
						foundInChar = true
						if en {
							anyEnabled = true
							break
						}
					}
				}
				if foundInChar {
					enabledMap[addon] = anyEnabled
				} else if def, ok := defaultMap[addon]; ok {
					enabledMap[addon] = def
				} else {
					enabledMap[addon] = true
				}
			}
			return enabledMap
		}
	}

	// 3. Global Scope
	for k, v := range defaultMap {
		enabledMap[k] = v
	}

	if len(defaultMap) == 0 && len(charSectionMaps) > 0 {
		allAddons := make(map[string]bool)
		for _, m := range charSectionMaps {
			for k := range m {
				allAddons[k] = true
			}
		}
		for addon := range allAddons {
			anyEnabled := false
			for _, m := range charSectionMaps {
				if m[addon] {
					anyEnabled = true
					break
				}
			}
			enabledMap[addon] = anyEnabled
		}
	}

	for k, v := range sf.LegacyEntries {
		if _, exists := enabledMap[k]; !exists {
			enabledMap[k] = v
		}
	}

	return enabledMap
}

// SetEnabled updates or adds the enabled state of an addon for the given scope.
func (sf *SettingsFile) SetEnabled(addonDir string, enabled bool, scope string, syncCharacters bool, accountChars []string) {
	// Remove from legacy entries if present
	for k := range sf.LegacyEntries {
		if strings.EqualFold(k, addonDir) {
			delete(sf.LegacyEntries, k)
		}
	}

	scope = strings.TrimSpace(scope)
	if strings.EqualFold(scope, "global") {
		scope = ""
	}

	targetCharSection := ""
	isCharScope := false
	if strings.HasPrefix(scope, "char:") {
		targetCharSection = strings.TrimPrefix(scope, "char:")
		isCharScope = true
	} else if scope != "" && !strings.HasPrefix(scope, "account:") {
		targetCharSection = scope
		isCharScope = true
	}

	targetAccountChars := make(map[string]bool)
	if strings.HasPrefix(scope, "account:") {
		for _, c := range accountChars {
			clean := strings.TrimPrefix(c, "char:")
			targetAccountChars[strings.ToLower(clean)] = true
		}
	}

	updateSection := func(sec *SettingsSection) {
		found := false
		for i := range sec.Entries {
			if strings.EqualFold(sec.Entries[i].AddonDir, addonDir) {
				sec.Entries[i].AddonDir = addonDir
				sec.Entries[i].Enabled = enabled
				found = true
				break
			}
		}
		if !found {
			sec.Entries = append(sec.Entries, SettingsEntry{
				AddonDir: addonDir,
				Enabled:  enabled,
			})
		}
	}

	// Ensure #Default section exists
	var defaultSec *SettingsSection
	for _, sec := range sf.Sections {
		if strings.EqualFold(strings.TrimPrefix(sec.Header, "#"), "Default") {
			defaultSec = sec
			break
		}
	}
	if defaultSec == nil {
		defaultSec = &SettingsSection{
			Header:  "#Default",
			Entries: make([]SettingsEntry, 0),
		}
		sf.Sections = append([]*SettingsSection{defaultSec}, sf.Sections...)
	}

	if isCharScope {
		var charSec *SettingsSection
		for _, sec := range sf.Sections {
			if strings.EqualFold(strings.TrimPrefix(sec.Header, "#"), targetCharSection) {
				charSec = sec
				break
			}
		}
		if charSec == nil {
			// Seed from Default section
			charSec = &SettingsSection{
				Header:  "#" + targetCharSection,
				Entries: make([]SettingsEntry, len(defaultSec.Entries)),
			}
			copy(charSec.Entries, defaultSec.Entries)
			sf.Sections = append(sf.Sections, charSec)
		}
		updateSection(charSec)
	} else if strings.HasPrefix(scope, "account:") {
		updateSection(defaultSec)
		if syncCharacters && len(targetAccountChars) > 0 {
			for _, sec := range sf.Sections {
				secClean := strings.ToLower(strings.TrimPrefix(sec.Header, "#"))
				if targetAccountChars[secClean] {
					updateSection(sec)
				}
			}
		}
	} else {
		// Global
		updateSection(defaultSec)
		if syncCharacters {
			for _, sec := range sf.Sections {
				if !strings.EqualFold(strings.TrimPrefix(sec.Header, "#"), "Default") {
					updateSection(sec)
				}
			}
		}
	}
}

// Serialize formats the SettingsFile into its on-disk string representation.
func (sf *SettingsFile) Serialize() string {
	le := sf.LineEnding
	if le == "" {
		le = "\n"
	}

	var lines []string
	lines = append(lines, sf.PreSectionLines...)

	for _, sec := range sf.Sections {
		if len(lines) > 0 && lines[len(lines)-1] != "" {
			lines = append(lines, "")
		}
		lines = append(lines, sec.Header)
		for _, entry := range sec.Entries {
			valStr := "0"
			if entry.Enabled {
				valStr = "1"
			}
			lines = append(lines, fmt.Sprintf("%s %s", entry.AddonDir, valStr))
		}
	}

	return strings.Join(lines, le) + le
}

// Write writes the serialized SettingsFile to an io.Writer.
func (sf *SettingsFile) Write(w io.Writer) error {
	_, err := io.WriteString(w, sf.Serialize())
	return err
}

// WriteFile writes the serialized SettingsFile to the specified path, creating directories if needed.
func (sf *SettingsFile) WriteFile(path string) error {
	if dir := filepath.Dir(path); dir != "" {
		_ = os.MkdirAll(dir, 0755)
	}
	return os.WriteFile(path, []byte(sf.Serialize()), 0644)
}
