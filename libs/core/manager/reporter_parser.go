package manager

import (
	"bufio"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"

	"gitlab.com/bherville/mundus/libs/core/domain"
)

var (
	addonPathRegex = regexp.MustCompile(`(?i)addons/([^/]+)/`)
)

// ParseReporterSavedVars parses the !MundusReporter.lua saved variables file
// and extracts all recorded Lua errors.
func ParseReporterSavedVars(svPath string) ([]domain.ErrorLogEntry, error) {
	filePath := filepath.Join(svPath, "!MundusReporter.lua")
	file, err := os.Open(filePath)
	if err != nil {
		return nil, err
	}
	defer file.Close()

	var entries []domain.ErrorLogEntry
	scanner := bufio.NewScanner(file)

	var inBlock bool
	var currentMsg string
	var currentTimestamp int64
	var currentCount int

	msgRegex := regexp.MustCompile(`\["message"\]\s*=\s*"((\\.|[^"\\])*)"`)
	tsRegex := regexp.MustCompile(`\["timestamp"\]\s*=\s*(\d+)`)
	countRegex := regexp.MustCompile(`\["count"\]\s*=\s*(\d+)`)

	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "{" {
			inBlock = true
			currentMsg = ""
			currentTimestamp = 0
			currentCount = 0
			continue
		}
		if line == "}," || line == "}" {
			if inBlock && currentMsg != "" {
				suspected := ""
				matches := addonPathRegex.FindStringSubmatch(currentMsg)
				if len(matches) > 1 {
					suspected = matches[1]
				}
				entries = append(entries, domain.ErrorLogEntry{
					Message:        currentMsg,
					Timestamp:      currentTimestamp,
					Count:          currentCount,
					SuspectedAddon: suspected,
				})
			}
			inBlock = false
			continue
		}

		if inBlock {
			if m := msgRegex.FindStringSubmatch(line); len(m) > 1 {
				// Clean up basic Lua escapes
				val := m[1]
				val = strings.ReplaceAll(val, `\"`, `"`)
				val = strings.ReplaceAll(val, `\n`, "\n")
				val = strings.ReplaceAll(val, `\t`, "\t")
				val = strings.ReplaceAll(val, `\\`, `\`)
				currentMsg = val
			} else if m := tsRegex.FindStringSubmatch(line); len(m) > 1 {
				currentTimestamp, _ = strconv.ParseInt(m[1], 10, 64)
			} else if m := countRegex.FindStringSubmatch(line); len(m) > 1 {
				c, _ := strconv.Atoi(m[1])
				currentCount = c
			}
		}
	}

	return entries, nil
}
