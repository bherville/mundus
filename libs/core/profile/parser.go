package profile

import (
	"bufio"
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

// ScopeOptions provides configuration for setting addon state across scopes.
type ScopeOptions struct {
	Scope          string   // "", "global", "account:@AccountName", or "char:<Server>-<CharacterName>"
	SyncCharacters bool     // When true, applying to global or account also propagates to character sections
	AccountChars   []string // List of character section keys belonging to the targeted account
}

// ParseAddOnSettings parses the AddOnSettings.txt file and returns a map of AddonDirName to its enabled state
// for the default/global scope.
func ParseAddOnSettings(path string) (map[string]bool, error) {
	return ParseAddOnSettingsScoped(path, "", nil)
}

// ParseAddOnSettingsScoped parses AddOnSettings.txt for a specific scope (Global, Account, or Character).
func ParseAddOnSettingsScoped(path string, scope string, accountChars []string) (map[string]bool, error) {
	enabledMap := make(map[string]bool)

	file, err := os.Open(path)
	if err != nil {
		if os.IsNotExist(err) {
			return enabledMap, nil // Return empty map if file doesn't exist
		}
		return nil, err
	}
	defer file.Close()

	// Normalize scope
	scope = strings.TrimSpace(scope)
	if scope == "global" {
		scope = ""
	}

	targetSection := ""
	isCharScope := false
	if strings.HasPrefix(scope, "char:") {
		targetSection = strings.TrimPrefix(scope, "char:")
		isCharScope = true
	} else if scope != "" && !strings.HasPrefix(scope, "account:") {
		// If raw section was passed
		targetSection = scope
		isCharScope = true
	}

	accountCharSet := make(map[string]bool)
	for _, c := range accountChars {
		clean := strings.TrimPrefix(c, "char:")
		accountCharSet[strings.ToLower(clean)] = true
	}

	defaultMap := make(map[string]bool)
	charSectionMaps := make(map[string]map[string]bool) // section -> addon -> enabled
	legacyMap := make(map[string]bool)

	currentSection := ""

	scanner := bufio.NewScanner(file)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" {
			continue
		}

		// Check for legacy SET AddonEnabled. format
		if strings.HasPrefix(line, "SET AddonEnabled.") {
			parts := strings.Split(line, `"`)
			if len(parts) >= 4 {
				addonDir := parts[1]
				value := parts[3]
				legacyMap[addonDir] = (value == "1")
			}
			continue
		}

		// Check for section headers: starts with #
		if strings.HasPrefix(line, "#") {
			// Skip known file-level metadata directives
			lower := strings.ToLower(line)
			if strings.HasPrefix(lower, "#version") ||
				strings.HasPrefix(lower, "#acknowledgedoutofdateaddonsversion") ||
				strings.HasPrefix(lower, "#addonsenabled") ||
				strings.HasPrefix(lower, "#loadoutofdateaddons") {
				continue
			}

			// Section header e.g. #Default or #NA Megaserver-CharacterName
			headerName := strings.TrimSpace(strings.TrimPrefix(line, "#"))
			currentSection = headerName
			if !strings.EqualFold(currentSection, "Default") {
				if _, exists := charSectionMaps[currentSection]; !exists {
					charSectionMaps[currentSection] = make(map[string]bool)
				}
			}
			continue
		}

		// Otherwise, it's an addon entry: <AddonDir> <0|1>
		fields := strings.Fields(line)
		if len(fields) >= 2 {
			valStr := fields[len(fields)-1]
			if valStr == "0" || valStr == "1" {
				addonDir := strings.Join(fields[:len(fields)-1], " ")
				enabled := (valStr == "1")

				if currentSection == "" || strings.EqualFold(currentSection, "Default") {
					defaultMap[addonDir] = enabled
				} else {
					if charSectionMaps[currentSection] == nil {
						charSectionMaps[currentSection] = make(map[string]bool)
					}
					charSectionMaps[currentSection][addonDir] = enabled
				}
			}
		}
	}

	if err := scanner.Err(); err != nil {
		return nil, err
	}

	// 1. If targeting a specific character section
	if isCharScope {
		// Inherit defaults first
		for k, v := range defaultMap {
			enabledMap[k] = v
		}
		// Overlay exact matching character section (case-insensitive search)
		for sec, sMap := range charSectionMaps {
			if strings.EqualFold(sec, targetSection) {
				for k, v := range sMap {
					enabledMap[k] = v
				}
				break
			}
		}
		// If legacy lines were present and not overridden
		for k, v := range legacyMap {
			if _, exists := enabledMap[k]; !exists {
				enabledMap[k] = v
			}
		}
		return enabledMap, nil
	}

	// 2. If targeting an account
	if strings.HasPrefix(scope, "account:") {
		// If there are character sections belonging to this account, aggregate them
		matchedCharMaps := make([]map[string]bool, 0)
		for sec, sMap := range charSectionMaps {
			if accountCharSet[strings.ToLower(sec)] {
				matchedCharMaps = append(matchedCharMaps, sMap)
			}
		}

		if len(matchedCharMaps) > 0 {
			// Find all addons across defaults and matched chars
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
				// If enabled in any character for this account, it's considered enabled
				// If explicitly set to 0 across all characters, disabled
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
			return enabledMap, nil
		}
		// Fallback to defaultMap if no characters found for this account
	}

	// 3. Global Scope (or fallback)
	// Base is defaultMap
	for k, v := range defaultMap {
		enabledMap[k] = v
	}

	// Overlay legacy settings if any
	for k, v := range legacyMap {
		if _, exists := enabledMap[k]; !exists {
			enabledMap[k] = v
		}
	}

	return enabledMap, nil
}

// SetAddonEnabledInSettings updates the enabled state of an addon in AddOnSettings.txt globally.
func SetAddonEnabledInSettings(path string, addonDir string, enabled bool) error {
	return SetAddonEnabledInSettingsScoped(path, addonDir, enabled, ScopeOptions{
		Scope:          "",
		SyncCharacters: true,
	})
}

// SetAddonEnabledInSettingsScoped updates the enabled state of an addon in AddOnSettings.txt for the given scope.
func SetAddonEnabledInSettingsScoped(path string, addonDir string, enabled bool, opts ScopeOptions) error {
	valStr := "0"
	if enabled {
		valStr = "1"
	}

	// Ensure parent directory exists
	if dir := filepath.Dir(path); dir != "" {
		_ = os.MkdirAll(dir, 0755)
	}

	rawBytes, err := os.ReadFile(path)
	if err != nil {
		if os.IsNotExist(err) {
			// File does not exist: create a fresh one in ESO's standard format
			content := fmt.Sprintf("#Version 101038\n#AddOnsEnabled 1\n#Default\n%s %s\n", addonDir, valStr)
			return os.WriteFile(path, []byte(content), 0644)
		}
		return err
	}

	// Determine line endings
	lineEnding := "\n"
	if strings.Contains(string(rawBytes), "\r\n") {
		lineEnding = "\r\n"
	}

	scope := strings.TrimSpace(opts.Scope)
	if scope == "global" {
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
		for _, c := range opts.AccountChars {
			clean := strings.TrimPrefix(c, "char:")
			targetAccountChars[strings.ToLower(clean)] = true
		}
	}

	var rawLines []string
	scanner := bufio.NewScanner(strings.NewReader(string(rawBytes)))
	for scanner.Scan() {
		rawLines = append(rawLines, scanner.Text())
	}

	// Parse lines into sections so we can update existing entries or append cleanly
	type Section struct {
		Header string   // e.g. "#Default" or "#NA Megaserver-Character"
		Lines  []string // lines within this section
	}

	var preSectionLines []string
	var sections []*Section
	var currentSec *Section
	var defaultSec *Section

	for _, line := range rawLines {
		trimmed := strings.TrimSpace(line)

		// Remove legacy SET AddonEnabled line for this addonDir
		if strings.HasPrefix(trimmed, "SET AddonEnabled.") {
			quotes := strings.Split(trimmed, `"`)
			if len(quotes) >= 4 && quotes[1] == addonDir {
				continue // skip/strip
			}
		}

		if strings.HasPrefix(trimmed, "#") {
			lower := strings.ToLower(trimmed)
			if strings.HasPrefix(lower, "#version") ||
				strings.HasPrefix(lower, "#acknowledgedoutofdateaddonsversion") ||
				strings.HasPrefix(lower, "#addonsenabled") ||
				strings.HasPrefix(lower, "#loadoutofdateaddons") {
				if currentSec == nil {
					preSectionLines = append(preSectionLines, line)
				} else {
					currentSec.Lines = append(currentSec.Lines, line)
				}
				continue
			}

			// New section header
			currentSec = &Section{
				Header: trimmed,
				Lines:  []string{},
			}
			sections = append(sections, currentSec)
			continue
		}

		if currentSec == nil {
			fields := strings.Fields(trimmed)
			if len(fields) >= 2 && (fields[len(fields)-1] == "0" || fields[len(fields)-1] == "1") {
				// It's an addon setting in the root/default section
				if defaultSec == nil {
					defaultSec = &Section{
						Header: "#Default",
						Lines:  []string{},
					}
					sections = append([]*Section{defaultSec}, sections...)
				}
				defaultSec.Lines = append(defaultSec.Lines, line)
				continue
			}
			preSectionLines = append(preSectionLines, line)
		} else {
			currentSec.Lines = append(currentSec.Lines, line)
		}
	}

	// Helper to update or append addonDir in a section
	updateSection := func(sec *Section) {
		found := false
		for i, line := range sec.Lines {
			fields := strings.Fields(line)
			if len(fields) >= 2 && (fields[len(fields)-1] == "0" || fields[len(fields)-1] == "1") {
				name := strings.Join(fields[:len(fields)-1], " ")
				if strings.EqualFold(name, addonDir) {
					sec.Lines[i] = fmt.Sprintf("%s %s", addonDir, valStr)
					found = true
					break
				}
			}
		}
		if !found {
			sec.Lines = append(sec.Lines, fmt.Sprintf("%s %s", addonDir, valStr))
		}
	}

	// Ensure #Default exists if not present
	if defaultSec == nil {
		for _, sec := range sections {
			if strings.EqualFold(sec.Header, "#Default") {
				defaultSec = sec
				break
			}
		}
	}
	if defaultSec == nil {
		defaultSec = &Section{
			Header: "#Default",
			Lines:  []string{},
		}
		// Insert #Default after preSectionLines
		sections = append([]*Section{defaultSec}, sections...)
	}

	if isCharScope {
		// Target a single character section
		var charSec *Section
		for _, sec := range sections {
			if strings.EqualFold(strings.TrimPrefix(sec.Header, "#"), targetCharSection) {
				charSec = sec
				break
			}
		}
		if charSec == nil {
			// If character section didn't exist yet, seed it with default lines and add the new one
			charSec = &Section{
				Header: "#" + targetCharSection,
				Lines:  make([]string, len(defaultSec.Lines)),
			}
			copy(charSec.Lines, defaultSec.Lines)
			sections = append(sections, charSec)
		}
		updateSection(charSec)
	} else if strings.HasPrefix(scope, "account:") {
		// Target an account: update that account's character sections
		if len(targetAccountChars) > 0 {
			foundChars := make(map[string]bool)
			for _, sec := range sections {
				secClean := strings.ToLower(strings.TrimPrefix(sec.Header, "#"))
				if targetAccountChars[secClean] {
					updateSection(sec)
					foundChars[secClean] = true
				}
			}
			for charKey := range targetAccountChars {
				if !foundChars[charKey] {
					newCharSec := &Section{
						Header: "#" + charKey,
						Lines:  make([]string, len(defaultSec.Lines)),
					}
					copy(newCharSec.Lines, defaultSec.Lines)
					updateSection(newCharSec)
					sections = append(sections, newCharSec)
				}
			}
		}
	} else {
		// Global scope
		updateSection(defaultSec)
		if opts.SyncCharacters {
			// Propagate to all character sections
			for _, sec := range sections {
				if !strings.EqualFold(sec.Header, "#Default") {
					updateSection(sec)
				}
			}
		}
	}

	// Rebuild output lines
	var finalLines []string
	finalLines = append(finalLines, preSectionLines...)

	for _, sec := range sections {
		// Add an empty line between sections if previous line is not empty
		if len(finalLines) > 0 && finalLines[len(finalLines)-1] != "" {
			finalLines = append(finalLines, "")
		}
		finalLines = append(finalLines, sec.Header)
		finalLines = append(finalLines, sec.Lines...)
	}

	output := strings.Join(finalLines, lineEnding) + lineEnding
	return os.WriteFile(path, []byte(output), 0644)
}

// RemoveAddonFromSettings removes an addon entry from AddOnSettings.txt in the #Default section.
func RemoveAddonFromSettings(path string, addonDir string) error {
	rawBytes, err := os.ReadFile(path)
	if err != nil {
		if os.IsNotExist(err) {
			return nil
		}
		return err
	}

	lineEnding := "\n"
	if strings.Contains(string(rawBytes), "\r\n") {
		lineEnding = "\r\n"
	}

	var rawLines []string
	scanner := bufio.NewScanner(strings.NewReader(string(rawBytes)))
	for scanner.Scan() {
		rawLines = append(rawLines, scanner.Text())
	}

	var outLines []string
	inDefault := false
	targetLower := strings.ToLower(strings.TrimSpace(addonDir))

	for _, line := range rawLines {
		trimmed := strings.TrimSpace(line)
		if strings.HasPrefix(trimmed, "#") {
			inDefault = strings.EqualFold(trimmed, "#Default")
			outLines = append(outLines, line)
			continue
		}

		if inDefault {
			fields := strings.Fields(trimmed)
			if len(fields) >= 1 && strings.EqualFold(fields[0], targetLower) {
				// Skip this line to remove the override
				continue
			}
		}

		outLines = append(outLines, line)
	}

	var sb strings.Builder
	for i, line := range outLines {
		sb.WriteString(line)
		if i < len(outLines)-1 || strings.HasSuffix(string(rawBytes), lineEnding) {
			sb.WriteString(lineEnding)
		}
	}

	return os.WriteFile(path, []byte(sb.String()), 0644)
}
