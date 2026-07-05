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

// ParseInspectorSavedVars parses the !MundusInspector.lua saved variables file
// and extracts all recorded ZO hook registrations and call counts.
func ParseInspectorSavedVars(svPath string) ([]domain.HookCollision, error) {
	filePath := filepath.Join(svPath, "!MundusInspector.lua")
	file, err := os.Open(filePath)
	if err != nil {
		return nil, err
	}
	defer file.Close()

	var collisions []domain.HookCollision
	scanner := bufio.NewScanner(file)

	targetRegex := regexp.MustCompile(`\["target"\]\s*=\s*"([^"]*)"`)
	typeRegex := regexp.MustCompile(`\["type"\]\s*=\s*"([^"]*)"`)
	
	addonRegex := regexp.MustCompile(`\["addon"\]\s*=\s*"([^"]*)"`)
	lineRegex := regexp.MustCompile(`\["line"\]\s*=\s*"((\\.|[^"\\])*)"`)
	tsRegex := regexp.MustCompile(`\["timestamp"\]\s*=\s*(\d+)`)
	countRegex := regexp.MustCompile(`\["count"\]\s*=\s*(\d+)`)

	var currentCollision *domain.HookCollision
	var currentCaller *domain.HookCaller
	var inCallers bool

	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())

		if strings.Contains(line, "[") && strings.Contains(line, "] =") && !strings.Contains(line, `"`) {
			if inCallers {
				currentCaller = &domain.HookCaller{}
			}
			continue
		}

		if line == "{" {
			if currentCollision == nil && !inCallers {
				currentCollision = &domain.HookCollision{}
			}
			continue
		}

		if line == "}," || line == "}" {
			if inCallers {
				if currentCaller != nil {
					if currentCollision != nil {
						currentCollision.Callers = append(currentCollision.Callers, *currentCaller)
					}
					currentCaller = nil
				} else {
					inCallers = false
				}
			} else if currentCollision != nil {
				if currentCollision.Target != "" {
					collisions = append(collisions, *currentCollision)
				}
				currentCollision = nil
			}
			continue
		}

		if strings.Contains(line, `["callers"] =`) {
			inCallers = true
			continue
		}

		if inCallers && currentCaller != nil {
			if m := addonRegex.FindStringSubmatch(line); len(m) > 1 {
				currentCaller.Addon = m[1]
			} else if m := lineRegex.FindStringSubmatch(line); len(m) > 1 {
				val := m[1]
				val = strings.ReplaceAll(val, `\"`, `"`)
				val = strings.ReplaceAll(val, `\n`, "\n")
				val = strings.ReplaceAll(val, `\t`, "\t")
				val = strings.ReplaceAll(val, `\\`, `\`)
				currentCaller.Line = val
			} else if m := tsRegex.FindStringSubmatch(line); len(m) > 1 {
				currentCaller.Timestamp, _ = strconv.ParseInt(m[1], 10, 64)
			} else if m := countRegex.FindStringSubmatch(line); len(m) > 1 {
				currentCaller.Count, _ = strconv.Atoi(m[1])
			}
		} else if currentCollision != nil {
			if m := targetRegex.FindStringSubmatch(line); len(m) > 1 {
				currentCollision.Target = m[1]
			} else if m := typeRegex.FindStringSubmatch(line); len(m) > 1 {
				currentCollision.Type = m[1]
			}
		}
	}

	return collisions, nil
}
