package profile

import (
	"bufio"
	"fmt"
	"os"
	"strings"
)

// ParseAddOnSettings parses the AddOnSettings.txt file and returns a map of AddonDirName to its enabled state.
func ParseAddOnSettings(path string) (map[string]bool, error) {
	enabledMap := make(map[string]bool)

	file, err := os.Open(path)
	if err != nil {
		if os.IsNotExist(err) {
			return enabledMap, nil // Return empty map if file doesn't exist
		}
		return nil, err
	}
	defer file.Close()

	scanner := bufio.NewScanner(file)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		// Format: SET AddonEnabled.2.1 "AddonDirName" "1"
		if strings.HasPrefix(line, "SET AddonEnabled.") {
			parts := strings.Split(line, `"`)
			if len(parts) >= 4 {
				addonDir := parts[1]
				value := parts[3]
				enabledMap[addonDir] = (value == "1")
			}
		}
	}

	if err := scanner.Err(); err != nil {
		return nil, err
	}

	return enabledMap, nil
}

// SetAddonEnabledInSettings updates the enabled state of an addon in AddOnSettings.txt.
func SetAddonEnabledInSettings(path string, addonDir string, enabled bool) error {
	file, err := os.Open(path)
	if err != nil {
		return err
	}

	var lines []string
	found := false
	newValue := "0"
	if enabled {
		newValue = "1"
	}

	var lastPrefix string
	hasCR := false

	scanner := bufio.NewScanner(file)
	for scanner.Scan() {
		// We use scanner.Bytes() to check for carriage returns just to be safe about line endings
		if len(scanner.Bytes()) > 0 && scanner.Bytes()[len(scanner.Bytes())-1] == '\r' {
			// This shouldn't happen with default ScanLines, as it strips \r
		}
		line := scanner.Text()
		trimmedLine := strings.TrimSpace(line)

		if strings.HasPrefix(trimmedLine, "SET AddonEnabled.") {
			parts := strings.SplitN(trimmedLine, `"`, 3)
			if len(parts) > 1 {
				lastPrefix = parts[0]
			}

			quotes := strings.Split(line, `"`)
			if len(quotes) >= 4 && quotes[1] == addonDir {
				quotes[3] = newValue
				line = strings.Join(quotes, `"`)
				found = true
			}
		}
		lines = append(lines, line)
	}
	file.Close()

	if err := scanner.Err(); err != nil {
		return err
	}

	if !found {
		if lastPrefix == "" {
			lastPrefix = "SET AddonEnabled.2.1 "
		}
		newLine := fmt.Sprintf(`%s"%s" "%s"`, lastPrefix, addonDir, newValue)
		lines = append(lines, newLine)
	}

	// Determine line endings by reading the raw file
	rawBytes, _ := os.ReadFile(path)
	lineEnding := "\n"
	if strings.Contains(string(rawBytes), "\r\n") {
		lineEnding = "\r\n"
		hasCR = true
	}
	_ = hasCR

	outputData := strings.Join(lines, lineEnding) + lineEnding
	return os.WriteFile(path, []byte(outputData), 0644)
}
