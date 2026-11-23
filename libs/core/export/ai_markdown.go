package export

import (
	"fmt"
	"sort"
	"strings"
	"time"

	"gitlab.com/bherville/mundus/libs/core/domain"
)

// AIMarkdownExporter implements Exporter for a compact, token-efficient Markdown
// summary designed for AI assistants and LLMs.
type AIMarkdownExporter struct {
	now func() time.Time
}

func (e *AIMarkdownExporter) Format() Format {
	return FormatMarkdown
}

func (e *AIMarkdownExporter) Extension() string {
	return "*.md"
}

func (e *AIMarkdownExporter) DisplayName() string {
	return "AI Summary Markdown (*.md)"
}

func (e *AIMarkdownExporter) currentTime() time.Time {
	if e.now != nil {
		return e.now().UTC()
	}
	return time.Now().UTC()
}

func (e *AIMarkdownExporter) Export(addons []domain.Addon) ([]byte, error) {
	var sb strings.Builder

	sb.WriteString("# Mundus Installed Addons — AI Summary\n\n")
	sb.WriteString(fmt.Sprintf("*Exported at: %s*\n\n", e.currentTime().Format(time.RFC3339)))
	sb.WriteString("> Compact inventory of installed ESO addons for AI troubleshooting and loadout analysis. Verbose metadata (changelogs, descriptions, screenshots, download URLs) and full local filesystem paths are omitted.\n\n")

	if len(addons) == 0 {
		sb.WriteString("## Overview\n\n")
		sb.WriteString("- **Total Installed**: 0\n\n")
		sb.WriteString("No addons are currently installed.\n")
		return []byte(sb.String()), nil
	}

	sorted := make([]domain.Addon, len(addons))
	copy(sorted, addons)
	sort.SliceStable(sorted, func(i, j int) bool {
		nameA := strings.ToLower(addonDisplayName(sorted[i]))
		nameB := strings.ToLower(addonDisplayName(sorted[j]))
		if nameA != nameB {
			return nameA < nameB
		}
		folderA := strings.ToLower(folderBasename(sorted[i].InstalledPath))
		folderB := strings.ToLower(folderBasename(sorted[j].InstalledPath))
		if folderA != folderB {
			return folderA < folderB
		}
		return strings.ToLower(sorted[i].Metadata.ID) < strings.ToLower(sorted[j].Metadata.ID)
	})

	installedKeys := buildInstalledDependencyKeys(sorted)

	var (
		enabledCount     int
		disabledCount    int
		libraryCount     int
		managedCount     int
		unmanagedCount   int
		conflictCount    int
		updateReadyCount int
		ignoredCount     int

		conflictItems   []string
		unmanagedItems  []string
		updateItems     []string
		ignoredItems    []string
		missingDepItems []string

		primaryAddons []domain.Addon
		libraries     []domain.Addon
	)

	for _, addon := range sorted {
		if addon.IsEnabled {
			enabledCount++
		} else {
			disabledCount++
		}

		if addon.IsLibrary {
			libraryCount++
			libraries = append(libraries, addon)
		} else {
			primaryAddons = append(primaryAddons, addon)
		}

		label := formatAddonLabel(addon)
		isConflict := addon.Status == domain.StatusConflict || addon.Metadata.HasConflict
		isUnmanaged := addon.Status == domain.StatusUnmanaged

		if isConflict {
			conflictCount++
			conflictItems = append(conflictItems, label)
		}
		if isUnmanaged {
			unmanagedCount++
			unmanagedItems = append(unmanagedItems, label)
		} else {
			managedCount++
			if addon.Status == domain.StatusUpdateReady {
				updateReadyCount++
				updateItems = append(updateItems, label)
			}
		}
		if addon.Metadata.Ignored {
			ignoredCount++
			ignoredItems = append(ignoredItems, label)
		}

		if missing := findMissingRequiredDeps(addon, installedKeys); len(missing) > 0 {
			missingDepItems = append(missingDepItems, fmt.Sprintf("%s (missing: %s)", label, strings.Join(missing, ", ")))
		}
	}

	sb.WriteString("## Overview\n\n")
	sb.WriteString(fmt.Sprintf("- **Total Installed**: %d (%d enabled, %d disabled)\n", len(sorted), enabledCount, disabledCount))
	if libraryCount > 0 {
		sb.WriteString(fmt.Sprintf("- **Breakdown**: %d addons, %d libraries\n", len(primaryAddons), libraryCount))
	}
	sb.WriteString(fmt.Sprintf("- **Status**: %d managed, %d update ready, %d unmanaged, %d conflicts, %d ignored\n\n",
		managedCount, updateReadyCount, unmanagedCount, conflictCount, ignoredCount))

	if len(conflictItems) > 0 || len(unmanagedItems) > 0 || len(updateItems) > 0 || len(ignoredItems) > 0 || len(missingDepItems) > 0 {
		sb.WriteString("## Attention Needed\n\n")
		if len(conflictItems) > 0 {
			sb.WriteString(fmt.Sprintf("- **Conflicts (%d)**: %s\n", len(conflictItems), strings.Join(conflictItems, "; ")))
		}
		if len(missingDepItems) > 0 {
			sb.WriteString(fmt.Sprintf("- **Missing Required Dependencies (%d)**: %s\n", len(missingDepItems), strings.Join(missingDepItems, "; ")))
		}
		if len(unmanagedItems) > 0 {
			sb.WriteString(fmt.Sprintf("- **Unmanaged (%d)**: %s\n", len(unmanagedItems), strings.Join(unmanagedItems, "; ")))
		}
		if len(updateItems) > 0 {
			sb.WriteString(fmt.Sprintf("- **Updates Ready (%d)**: %s\n", len(updateItems), strings.Join(updateItems, "; ")))
		}
		if len(ignoredItems) > 0 {
			sb.WriteString(fmt.Sprintf("- **Ignored Updates (%d)**: %s\n", len(ignoredItems), strings.Join(ignoredItems, "; ")))
		}
		sb.WriteString("\n")
	}

	if libraryCount > 0 {
		if len(primaryAddons) > 0 {
			sb.WriteString(fmt.Sprintf("## Addons (%d)\n\n", len(primaryAddons)))
			writeAddonMarkdownTable(&sb, primaryAddons)
			sb.WriteString("\n")
		}
		sb.WriteString(fmt.Sprintf("## Libraries (%d)\n\n", len(libraries)))
		writeAddonMarkdownTable(&sb, libraries)
	} else {
		sb.WriteString(fmt.Sprintf("## Installed Addons (%d)\n\n", len(sorted)))
		writeAddonMarkdownTable(&sb, sorted)
	}

	return []byte(sb.String()), nil
}

func writeAddonMarkdownTable(sb *strings.Builder, addons []domain.Addon) {
	sb.WriteString("| Name | Folder | Version | Enabled | Status | Source/ID | Author | Category | Tags | Dependencies |\n")
	sb.WriteString("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |\n")

	for _, addon := range addons {
		name := escapeMarkdownTableCell(addonDisplayName(addon))
		folder := folderBasename(addon.InstalledPath)
		folderCell := "-"
		if folder != "" {
			folderCell = "`" + escapeMarkdownTableCell(folder) + "`"
		}
		version := escapeMarkdownTableCell(addon.Metadata.Version)
		enabled := "No"
		if addon.IsEnabled {
			enabled = "Yes"
		}
		status := escapeMarkdownTableCell(formatStatus(addon))
		sourceID := escapeMarkdownTableCell(formatSourceID(addon.Metadata))
		author := escapeMarkdownTableCell(addon.Metadata.Author)
		category := escapeMarkdownTableCell(addon.Metadata.Category)
		tagsCell := escapeMarkdownTableCell(formatTags(addon.Tags))
		depsCell := escapeMarkdownTableCell(formatDeps(addon.Metadata))

		sb.WriteString(fmt.Sprintf("| %s | %s | %s | %s | %s | %s | %s | %s | %s | %s |\n",
			name, folderCell, version, enabled, status, sourceID, author, category, tagsCell, depsCell))
	}
}

// folderBasename extracts the final path segment across both POSIX ('/') and
// Windows ('\') paths so local OS directory prefixes are never exposed.
func folderBasename(installedPath string) string {
	trimmed := strings.TrimSpace(installedPath)
	trimmed = strings.TrimRight(trimmed, `/\`)
	if trimmed == "" {
		return ""
	}
	if idx := strings.LastIndexAny(trimmed, `/\`); idx != -1 {
		return trimmed[idx+1:]
	}
	return trimmed
}

func addonDisplayName(addon domain.Addon) string {
	if cleaned := strings.TrimSpace(domain.CleanString(addon.Metadata.Name)); cleaned != "" {
		return cleaned
	}
	if manifest := strings.TrimSpace(addon.ManifestName); manifest != "" {
		return manifest
	}
	return folderBasename(addon.InstalledPath)
}

func formatAddonLabel(addon domain.Addon) string {
	name := escapeMarkdownInline(addonDisplayName(addon))
	folder := folderBasename(addon.InstalledPath)
	if folder != "" && !strings.EqualFold(name, folder) {
		return fmt.Sprintf("%s (`%s`)", name, escapeMarkdownInline(folder))
	}
	if name != "" {
		return name
	}
	return "Unknown"
}

func escapeMarkdownInline(s string) string {
	cleaned := strings.TrimSpace(domain.CleanString(s))
	cleaned = strings.NewReplacer("\r\n", " ", "\n", " ", "\r", " ", "\t", " ").Replace(cleaned)
	cleaned = strings.ReplaceAll(cleaned, "`", `\`+"`")
	return cleaned
}

func escapeMarkdownTableCell(s string) string {
	cleaned := escapeMarkdownInline(s)
	cleaned = strings.ReplaceAll(cleaned, "|", `\|`)
	if cleaned == "" {
		return "-"
	}
	return cleaned
}

func formatStatus(addon domain.Addon) string {
	status := strings.TrimSpace(string(addon.Status))
	if status == "" {
		status = "-"
	}
	var notes []string
	if addon.Metadata.HasConflict && addon.Status != domain.StatusConflict {
		notes = append(notes, "conflict")
	}
	if addon.Metadata.Ignored {
		notes = append(notes, "ignored")
	}
	if len(notes) > 0 {
		return fmt.Sprintf("%s (%s)", status, strings.Join(notes, ", "))
	}
	return status
}

func formatSourceID(meta domain.AddonMetadata) string {
	id := strings.TrimSpace(meta.ID)
	if id == "" {
		return "-"
	}
	provider := strings.TrimSpace(meta.ProviderName)
	if provider != "" && !strings.HasPrefix(strings.ToLower(id), strings.ToLower(provider)+":") {
		return provider + ":" + id
	}
	return id
}

func formatTags(tags []string) string {
	if len(tags) == 0 {
		return "-"
	}
	var cleaned []string
	for _, t := range tags {
		if v := strings.TrimSpace(domain.CleanString(t)); v != "" {
			cleaned = append(cleaned, v)
		}
	}
	if len(cleaned) == 0 {
		return "-"
	}
	return strings.Join(cleaned, ", ")
}

func formatDeps(meta domain.AddonMetadata) string {
	seen := make(map[string]struct{})
	var parts []string

	if len(meta.StructuredDeps) > 0 {
		for _, dep := range meta.StructuredDeps {
			name := strings.TrimSpace(domain.CleanString(dep.Name))
			if name == "" {
				continue
			}
			key := strings.ToLower(name)
			if _, ok := seen[key]; ok {
				continue
			}
			seen[key] = struct{}{}
			if dep.Optional {
				parts = append(parts, name+" (opt)")
			} else {
				parts = append(parts, name)
			}
		}
	} else {
		for _, dep := range meta.Dependencies {
			name := strings.TrimSpace(domain.CleanString(dep))
			if name == "" {
				continue
			}
			key := strings.ToLower(name)
			if _, ok := seen[key]; ok {
				continue
			}
			seen[key] = struct{}{}
			parts = append(parts, name)
		}
	}

	if len(parts) == 0 {
		return "-"
	}
	return strings.Join(parts, ", ")
}

func buildInstalledDependencyKeys(addons []domain.Addon) map[string]struct{} {
	keys := make(map[string]struct{}, len(addons)*4)
	addKey := func(val string) {
		trimmed := strings.TrimSpace(domain.CleanString(val))
		if trimmed == "" {
			return
		}
		keys[strings.ToLower(trimmed)] = struct{}{}
		keys[strings.ToLower(domain.NormalizeDependencyName(trimmed))] = struct{}{}
	}

	for _, addon := range addons {
		addKey(addon.Metadata.Name)
		addKey(addon.ManifestName)
		addKey(folderBasename(addon.InstalledPath))
	}
	return keys
}

func findMissingRequiredDeps(addon domain.Addon, installedKeys map[string]struct{}) []string {
	isSatisfied := func(name string) bool {
		trimmed := strings.TrimSpace(domain.CleanString(name))
		if trimmed == "" {
			return true
		}
		if _, ok := installedKeys[strings.ToLower(trimmed)]; ok {
			return true
		}
		_, ok := installedKeys[strings.ToLower(domain.NormalizeDependencyName(trimmed))]
		return ok
	}

	seen := make(map[string]struct{})
	var missing []string
	recordMissing := func(name string) {
		cleaned := escapeMarkdownInline(name)
		if cleaned == "" {
			return
		}
		key := strings.ToLower(cleaned)
		if _, ok := seen[key]; ok {
			return
		}
		seen[key] = struct{}{}
		missing = append(missing, cleaned)
	}

	if len(addon.Metadata.StructuredDeps) > 0 {
		for _, dep := range addon.Metadata.StructuredDeps {
			if dep.Optional {
				continue
			}
			if !isSatisfied(dep.Name) {
				recordMissing(dep.Name)
			}
		}
		return missing
	}

	for _, dep := range addon.Metadata.Dependencies {
		if !isSatisfied(dep) {
			recordMissing(dep)
		}
	}
	return missing
}
