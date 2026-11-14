package manager

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"unicode"

	"github.com/adrg/strutil"
	"github.com/adrg/strutil/metrics"
	"github.com/fatih/camelcase"
	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/logger"
	"gitlab.com/bherville/mundus/libs/core/provider/esoui"
	"gitlab.com/bherville/mundus/libs/core/store"
)

// normalizeTokens breaks a string into tokens and normalizes them for comparison.
func normalizeTokens(s string) []string {
	f := func(c rune) bool {
		return !unicode.IsLetter(c) && !unicode.IsNumber(c)
	}
	words := strings.FieldsFunc(s, f)
	var tokens []string
	for _, w := range words {
		w = strings.ToLower(w)
		// Naive plural stripping
		if len(w) > 3 && strings.HasSuffix(w, "s") {
			w = w[:len(w)-1]
		}
		tokens = append(tokens, w)
	}
	return tokens
}

// getFuzzyMatchRatio calculates a similarity ratio between two strings using
// word-set overlap and Sørensen-Dice character n-gram similarity.
func getFuzzyMatchRatio(searchTitle, resultTitle string) float64 {
	s1 := strings.TrimSpace(searchTitle)
	s2 := strings.TrimSpace(resultTitle)
	if s1 == "" || s2 == "" {
		return 0
	}
	if strings.EqualFold(s1, s2) {
		return 1.0
	}

	searchTokens := normalizeTokens(s1)
	resultTokens := normalizeTokens(s2)

	if len(searchTokens) == 0 || len(resultTokens) == 0 {
		return 0
	}

	// 1. Token-level overlap (order-invariant)
	matches := 0
	hasFuzzyTokenMatch := false
	for _, sToken := range searchTokens {
		for _, rToken := range resultTokens {
			if sToken == rToken {
				matches++
				break
			}
			if strutil.Similarity(sToken, rToken, metrics.NewSorensenDice()) >= 0.75 {
				hasFuzzyTokenMatch = true
			}
		}
	}

	tokenHarmonic := 0.0
	if matches > 0 {
		precision := float64(matches) / float64(len(searchTokens))
		recall := float64(matches) / float64(len(resultTokens))
		if precision+recall > 0 {
			tokenHarmonic = (2 * precision * recall) / (precision + recall)
		}
	}

	// If neither exact tokens nor any individual token pair resembles each other,
	// do not let spurious whole-string character n-grams produce a false positive.
	if matches == 0 && !hasFuzzyTokenMatch && (len(searchTokens) > 1 || len(resultTokens) > 1) {
		return 0.0
	}

	// 2. Character n-gram Sørensen-Dice similarity (tolerant of typos, suffixes, plurals)
	dice := strutil.Similarity(strings.ToLower(s1), strings.ToLower(s2), metrics.NewSorensenDice())

	if tokenHarmonic > dice {
		return tokenHarmonic
	}
	return dice
}

// splitCamelCase splits a camel case string into space-separated tokens using fatih/camelcase.
func splitCamelCase(s string) string {
	parts := camelcase.Split(s)
	return strings.Join(parts, " ")
}

// cleanAndGenerateQueries generates search queries from an addon title and version.
func cleanAndGenerateQueries(title string, version string) []string {
	var queries []string

	// Basic title
	queries = append(queries, title)

	// Cleaned title (remove common tags)
	cleanTitle := title
	tags := []string{"[", "]", "(", ")", "by ", " for ", " - "}
	for _, tag := range tags {
		cleanTitle = strings.ReplaceAll(cleanTitle, tag, " ")
	}
	cleanTitle = strings.TrimSpace(cleanTitle)

	if cleanTitle != title && len(cleanTitle) > 3 {
		queries = append(queries, cleanTitle)
	}

	// Try without version number if it exists in title
	if version != "" && strings.Contains(title, version) {
		noVer := strings.ReplaceAll(title, version, "")
		noVer = strings.TrimSpace(strings.Trim(noVer, " -_"))
		if len(noVer) > 3 {
			queries = append(queries, noVer)
		}
	}

	return queries
}

// getAutoLinkCandidates retrieves file list candidates from both ESOUI and the Mundus provider.
func (m *AddonManager) getAutoLinkCandidates() ([]esoui.APIAddon, error) {
	client := esoui.NewClient()
	results, err := client.GetFileList()
	if err != nil {
		results = []esoui.APIAddon{}
	}

	// Also include Mundus catalog addons if available (avoiding duplicates if already in results)
	if m.provider != nil {
		existingIDs := make(map[string]bool)
		for _, r := range results {
			existingIDs[r.UIID] = true
		}
		if mundusCatalog, err := m.provider.GetCatalog(domain.ProviderInfo{ID: domain.ProviderMundus}); err == nil {
			for _, ma := range mundusCatalog {
				if existingIDs[ma.ID] {
					continue
				}
				results = append(results, esoui.APIAddon{
					UIID:          ma.ID,
					UIName:        ma.Name,
					UIAuthorName:  ma.Author,
					UIVersion:     ma.Version,
					UIDescription: ma.Description,
					UICategory:    ma.Category,
					UIFileInfoURL: ma.URL,
				})
			}
		}
	}

	return results, nil
}

// matchesUIDir inspects non-empty UIDir entries of an ESOUI candidate against folderName.
// If valid UIDir entries exist, folderName must match at least one UIDir entry.
func matchesUIDir(folderName string, uiDirs []string) (hasUIDirs bool, matched bool, isSingleDir bool) {
	if folderName == "" {
		return false, false, false
	}
	var validDirs []string
	for _, d := range uiDirs {
		trimmed := strings.TrimSpace(d)
		if trimmed != "" {
			validDirs = append(validDirs, trimmed)
		}
	}
	if len(validDirs) == 0 {
		return false, false, false
	}

	normFolder := domain.NormalizeDependencyName(folderName)
	cleanFolder := strings.ToLower(domain.CleanString(folderName))
	cleanFolderNoSpace := strings.ReplaceAll(cleanFolder, " ", "")

	for _, d := range validDirs {
		if strings.EqualFold(d, folderName) {
			return true, true, len(validDirs) == 1
		}
		normDir := domain.NormalizeDependencyName(d)
		if strings.EqualFold(normDir, normFolder) {
			return true, true, len(validDirs) == 1
		}
		cleanD := strings.ToLower(domain.CleanString(d))
		if cleanD == cleanFolder || strings.ReplaceAll(cleanD, " ", "") == cleanFolderNoSpace {
			return true, true, len(validDirs) == 1
		}
	}

	return true, false, len(validDirs) == 1
}

// UnlinkAddon removes mundus.json from an installed addon folder, converting it back to Unmanaged.
func (m *AddonManager) UnlinkAddon(folderOrID string) error {
	folderOrID = strings.TrimSpace(folderOrID)
	if folderOrID == "" {
		return fmt.Errorf("folder name or addon ID required")
	}

	cfg, err := m.storer.GetConfig()
	if err != nil {
		return err
	}

	installed, err := m.storer.ListInstalled()
	if err != nil {
		return err
	}

	var targetPath string
	var targetFolderName string
	for _, addon := range installed {
		fn := filepath.Base(addon.InstalledPath)
		if strings.EqualFold(fn, folderOrID) || (addon.Metadata.ID != "" && addon.Metadata.ID == folderOrID) {
			targetPath = addon.InstalledPath
			targetFolderName = fn
			break
		}
	}

	if targetPath == "" {
		// Try direct path under AddonPath
		candidate := filepath.Join(cfg.AddonPath, folderOrID)
		if info, statErr := os.Stat(candidate); statErr == nil && info.IsDir() {
			targetPath = candidate
			targetFolderName = folderOrID
		}
	}

	if targetPath == "" {
		return fmt.Errorf("addon '%s' not found", folderOrID)
	}

	metaFile := filepath.Join(targetPath, "mundus.json")
	if _, statErr := os.Stat(metaFile); statErr == nil {
		if err := os.Remove(metaFile); err != nil {
			return fmt.Errorf("failed to unlink addon: %w", err)
		}
	}

	logger.Infof("Unlinked addon in folder '%s'", targetFolderName)

	if updatedList, err := m.ListInstalled(); err == nil {
		for _, a := range updatedList {
			if filepath.Base(a.InstalledPath) == targetFolderName {
				m.emit("addon-state-changed", a)
				break
			}
		}
	}

	return nil
}

// LinkUnmanagedAddon links an unmanaged addon to an ID or URL.
func (m *AddonManager) LinkUnmanagedAddon(folderName string, id string) error {
	logger.Debugf("Linking unmanaged addon '%s' to ID: %s", folderName, id)
	id = ParseAddonID(id)
	if id == "" {
		return fmt.Errorf("invalid addon URL or ID")
	}

	// Fetch details from provider
	metadata, err := m.provider.GetAddon(id)
	if err != nil {
		return fmt.Errorf("failed to fetch addon details: %w", err)
	}

	cfg, err := m.storer.GetConfig()
	if err != nil {
		return err
	}

	// Try to read the local txt manifest and use its version so we don't assume the user already has the latest remote version
	addonPath := filepath.Join(cfg.AddonPath, folderName)
	manifestPath := store.FindManifestPath(addonPath, folderName)
	if manifestPath != "" {
		if manifest, err := store.ParseManifest(manifestPath); err == nil && manifest.Version != "" {
			metadata.Version = manifest.Version
		}
	}

	// Write mundus.json
	metaPath := filepath.Join(addonPath, "mundus.json")
	metaDataBytes, err := json.MarshalIndent(metadata, "", "  ")
	if err != nil {
		return err
	}

	err = os.WriteFile(metaPath, metaDataBytes, 0644)
	if err != nil {
		return err
	}

	// Remove duplicate mundus.json from any other folder that claimed this ID
	if entries, readErr := os.ReadDir(cfg.AddonPath); readErr == nil {
		for _, entry := range entries {
			if !entry.IsDir() || entry.Name() == folderName {
				continue
			}
			otherMetaPath := filepath.Join(cfg.AddonPath, entry.Name(), "mundus.json")
			if data, err := os.ReadFile(otherMetaPath); err == nil {
				var oldMeta domain.AddonMetadata
				if json.Unmarshal(data, &oldMeta) == nil && oldMeta.ID == metadata.ID {
					_ = os.Remove(otherMetaPath)
				}
			}
		}
	}

	if addons, err := m.ListInstalled(); err == nil {
		for _, a := range addons {
			if a.InstalledPath != "" && strings.HasSuffix(a.InstalledPath, string(os.PathSeparator)+folderName) {
				m.emit("addon-state-changed", a)
				break
			}
		}
	}

	return nil
}

// LinkUnmanagedWithConflict links an unmanaged folder marking it as conflicted.
func (m *AddonManager) LinkUnmanagedWithConflict(folderName string, title string, matches []esoui.APIAddon) error {
	logger.Debugf("Linking unmanaged folder '%s' with conflict (found %d matches)", folderName, len(matches))
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return err
	}

	conflicts := []domain.AddonMetadata{}
	for _, match := range matches {
		conflicts = append(conflicts, match.ToAddonMetadata())
	}

	metadata := domain.AddonMetadata{
		Name:        title,
		HasConflict: true,
		Conflicts:   conflicts,
	}

	addonPath := filepath.Join(cfg.AddonPath, folderName)
	manifestPath := store.FindManifestPath(addonPath, folderName)
	if manifestPath != "" {
		if manifest, err := store.ParseManifest(manifestPath); err == nil {
			if manifest.Title != "" {
				metadata.Name = manifest.Title
			}
			if manifest.Author != "" {
				metadata.Author = manifest.Author
			}
			if manifest.Version != "" {
				metadata.Version = manifest.Version
			}
			if manifest.Description != "" {
				metadata.Description = manifest.Description
			}
		}
	}

	metaPath := filepath.Join(cfg.AddonPath, folderName, "mundus.json")
	metaDataBytes, err := json.MarshalIndent(metadata, "", "  ")
	if err != nil {
		return err
	}

	err = os.WriteFile(metaPath, metaDataBytes, 0644)
	if err != nil {
		return err
	}

	// Remove duplicate mundus.json from any other folder that claimed this ID
	if entries, readErr := os.ReadDir(cfg.AddonPath); readErr == nil {
		for _, entry := range entries {
			if !entry.IsDir() || entry.Name() == folderName {
				continue
			}
			otherMetaPath := filepath.Join(cfg.AddonPath, entry.Name(), "mundus.json")
			if data, err := os.ReadFile(otherMetaPath); err == nil {
				var oldMeta domain.AddonMetadata
				if json.Unmarshal(data, &oldMeta) == nil && oldMeta.ID == metadata.ID {
					_ = os.Remove(otherMetaPath)
				}
			}
		}
	}

	if addons, err := m.ListInstalled(); err == nil {
		for _, a := range addons {
			if a.InstalledPath != "" && strings.HasSuffix(a.InstalledPath, string(os.PathSeparator)+folderName) {
				m.emit("addon-state-changed", a)
				break
			}
		}
	}

	return nil
}

// AutoLinkUnmanaged processes all unmanaged addons concurrently.
func (m *AddonManager) AutoLinkUnmanaged(ctx context.Context, concurrency int, delayMs int, progress func(string)) (int, error) {
	addons, err := m.storer.ListInstalled()
	if err != nil {
		return 0, err
	}

	// Count unmanaged or conflicted addons first (excluding built-in companion addons)
	var unmanaged []domain.Addon
	for _, addon := range addons {
		fn := ""
		if addon.InstalledPath != "" {
			fn = filepath.Base(addon.InstalledPath)
		}
		if strings.HasPrefix(fn, "!Mundus") {
			continue
		}
		if addon.Status == "Unmanaged" || addon.Status == domain.StatusConflict {
			unmanaged = append(unmanaged, addon)
		}
	}

	if len(unmanaged) == 0 {
		return 0, nil
	}

	if concurrency <= 0 {
		concurrency = 3
	}
	if delayMs <= 0 {
		delayMs = 1000
	}

	// Create a worker pool to process unmanaged addons concurrently
	addonChan := make(chan domain.Addon, len(unmanaged))
	for _, addon := range unmanaged {
		addonChan <- addon
	}
	close(addonChan)

	var wg sync.WaitGroup
	var resolvedCount int
	var mu sync.Mutex // protects resolvedCount and progress updates
	analyzedCount := 0
	totalUnmanaged := len(unmanaged)

	results, err := m.getAutoLinkCandidates()
	if err != nil {
		return 0, err
	}

	worker := func(workerID int) {
		defer wg.Done()
		for addon := range addonChan {
			select {
			case <-ctx.Done():
				return
			default:
			}

			title := addon.Metadata.Name
			folderName := ""
			if addon.InstalledPath != "" {
				folderName = filepath.Base(addon.InstalledPath)
			}

			if title == "" {
				title = folderName
			}
			if title == "" {
				continue
			}

			mu.Lock()
			analyzedCount++
			progress(fmt.Sprintf("[%d/%d] Searching for %s...", analyzedCount, totalUnmanaged, title))
			mu.Unlock()

			queries := cleanAndGenerateQueries(title, addon.Metadata.Version)
			logger.Debugf("Auto-link evaluating %s (queries: %v)", title, queries)

			splitFolder := ""
			if folderName != "" && !strings.Contains(folderName, " ") {
				queries = append(queries, folderName)
				splitFolder = splitCamelCase(folderName)
				if splitFolder != folderName {
					queries = append(queries, splitFolder)
				}
			}

			type matchScore struct {
				addon esoui.APIAddon
				ratio float64
			}
			potentialMatchesMap := make(map[string]matchScore)

			matchedID := ""
			hasConflict := false

			for _, res := range results {
				select {
				case <-ctx.Done():
					return
				default:
				}

				// If candidate specifies UIDir, folderName must be one of the directories.
				hasUIDirs, matchedUIDir, isSingleDir := matchesUIDir(folderName, res.UIDir)
				if hasUIDirs && !matchedUIDir {
					continue
				}

				isExact := false
				for _, q := range queries {
					if strings.EqualFold(res.UIName, q) || strings.EqualFold(res.UIName, title) {
						isExact = true
						break
					}
				}
				if isExact {
					matchedID = res.UIID
					break
				}

				ratio := getFuzzyMatchRatio(title, res.UIName)
				if len(queries) > 1 {
					cRatio := getFuzzyMatchRatio(queries[1], res.UIName)
					if cRatio > ratio {
						ratio = cRatio
					}
				}
				if folderName != "" {
					fRatio := getFuzzyMatchRatio(folderName, res.UIName)
					if fRatio > ratio {
						ratio = fRatio
					}
					if splitFolder != "" {
						sRatio := getFuzzyMatchRatio(splitFolder, res.UIName)
						if sRatio > ratio {
							ratio = sRatio
						}
					}
				}

				// Boost when candidate's unique UIDir precisely matches this local folder
				if hasUIDirs && matchedUIDir && isSingleDir {
					matchedID = res.UIID
					break
				}

				if ratio > 0.50 {
					existing, exists := potentialMatchesMap[res.UIID]
					if !exists || ratio > existing.ratio {
						potentialMatchesMap[res.UIID] = matchScore{addon: res, ratio: ratio}
					}
				}
			}

			if matchedID == "" && len(potentialMatchesMap) > 0 {
				var potentialMatches []matchScore
				for _, m := range potentialMatchesMap {
					potentialMatches = append(potentialMatches, m)
				}

				// Sort matches by ratio
				sort.Slice(potentialMatches, func(i, j int) bool {
					return potentialMatches[i].ratio > potentialMatches[j].ratio
				})

				// Take top 5
				topMatches := []esoui.APIAddon{}
				for i, m := range potentialMatches {
					if i >= 5 {
						break
					}
					topMatches = append(topMatches, m.addon)
				}

				if len(topMatches) > 0 {
					hasConflict = true
					err = m.LinkUnmanagedWithConflict(folderName, title, topMatches)
					mu.Lock()
					if err != nil {
						progress(fmt.Sprintf("Failed to link conflict for %s: %v", title, err))
					} else {
						progress(fmt.Sprintf("Identified conflicts for %s", title))
					}
					mu.Unlock()
				}
			}

			if matchedID != "" && !hasConflict {
				err = m.LinkUnmanagedAddon(folderName, matchedID)
				mu.Lock()
				if err != nil {
					progress(fmt.Sprintf("Failed to link %s: %v", title, err))
				} else {
					resolvedCount++
					progress(fmt.Sprintf("Successfully linked %s", title))
				}
				mu.Unlock()
			} else if !hasConflict {
				mu.Lock()
				progress(fmt.Sprintf("No match found for %s", title))
				mu.Unlock()
			}
		}
	}

	for i := 0; i < concurrency; i++ {
		wg.Add(1)
		go worker(i)
	}

	wg.Wait()

	select {
	case <-ctx.Done():
		return resolvedCount, fmt.Errorf("cancelled")
	default:
		return resolvedCount, nil
	}
}

type DependencyResolution struct {
	Results     []esoui.APIAddon `json:"results"`
	BestMatchID string           `json:"best_match_id"`
}

// SearchDependency searches for a dependency and returns potential matches and the best match ID.
func (m *AddonManager) SearchDependency(depName string) (*DependencyResolution, error) {
	depTrimmed := strings.TrimSpace(depName)
	if depTrimmed == "" {
		return &DependencyResolution{
			Results:     []esoui.APIAddon{},
			BestMatchID: "",
		}, nil
	}

	depNormalized := domain.NormalizeDependencyName(depTrimmed)
	depIsLib := strings.HasPrefix(strings.ToLower(depTrimmed), "lib") || strings.HasPrefix(strings.ToLower(depNormalized), "lib")
	queries := cleanAndGenerateQueries(depTrimmed, "")

	results, err := m.getAutoLinkCandidates()
	if err != nil {
		return nil, err
	}

	type scoredCandidate struct {
		addon esoui.APIAddon
		score float64
	}

	var scoredCandidates []scoredCandidate

	for _, res := range results {
		resNameTrimmed := strings.TrimSpace(res.UIName)
		resNormalized := domain.NormalizeDependencyName(resNameTrimmed)

		score := 0.0

		// 1. Exact match on UIName or normalized UIName
		if strings.EqualFold(resNameTrimmed, depTrimmed) {
			score = 1.0
		} else if strings.EqualFold(resNormalized, depNormalized) {
			score = 0.98
		} else {
			// 2. Check UIDir list (ESO manifests declare folder/manifest names in DependsOn)
			for _, dir := range res.UIDir {
				dirTrimmed := strings.TrimSpace(dir)
				dirNormalized := domain.NormalizeDependencyName(dirTrimmed)
				if strings.EqualFold(dirTrimmed, depTrimmed) {
					if score < 0.95 {
						score = 0.95
					}
				} else if strings.EqualFold(dirNormalized, depNormalized) {
					if score < 0.92 {
						score = 0.92
					}
				}
			}
		}

		// 3. Fallback to fuzzy similarity if no exact/UIDir match
		if score < 0.90 {
			ratio := getFuzzyMatchRatio(depTrimmed, resNameTrimmed)
			for _, q := range queries {
				cRatio := getFuzzyMatchRatio(q, resNameTrimmed)
				if cRatio > ratio {
					ratio = cRatio
				}
			}
			for _, dir := range res.UIDir {
				dRatio := getFuzzyMatchRatio(depTrimmed, dir)
				if dRatio > ratio {
					ratio = dRatio
				}
			}

			// If depName starts with "lib", penalize or filter candidates that don't look like libraries
			if depIsLib {
				resHasLib := strings.HasPrefix(strings.ToLower(resNameTrimmed), "lib") ||
					res.UICategory == "53" // Category 53 is Libraries on ESOUI
				for _, dir := range res.UIDir {
					if strings.HasPrefix(strings.ToLower(dir), "lib") {
						resHasLib = true
						break
					}
				}
				if !resHasLib {
					// Heavily penalize non-library matches for a "Lib*" dependency
					ratio -= 0.35
				}
			}

			if ratio > 0.50 {
				score = ratio
			}
		}

		// Category 53 (Libraries) slight bonus for library dependencies
		if depIsLib && res.UICategory == "53" && score > 0.50 {
			score += 0.03
			if score > 1.0 {
				score = 1.0
			}
		}

		// Deprecated title penalty
		if strings.HasPrefix(strings.ToLower(resNameTrimmed), "[deprecated]") && score > 0.50 {
			score -= 0.15
		}

		if score > 0.50 {
			scoredCandidates = append(scoredCandidates, scoredCandidate{
				addon: res,
				score: score,
			})
		}
	}

	sort.Slice(scoredCandidates, func(i, j int) bool {
		if scoredCandidates[i].score != scoredCandidates[j].score {
			return scoredCandidates[i].score > scoredCandidates[j].score
		}
		// Tie-breakers: category 53 (Libraries) preferred if dep is lib
		if depIsLib {
			iIsLibCat := scoredCandidates[i].addon.UICategory == "53"
			jIsLibCat := scoredCandidates[j].addon.UICategory == "53"
			if iIsLibCat != jIsLibCat {
				return iIsLibCat
			}
		}
		// Newer UIDate preferred
		return scoredCandidates[i].addon.UIDate > scoredCandidates[j].addon.UIDate
	})

	bestMatchID := ""
	if len(scoredCandidates) > 0 && scoredCandidates[0].score >= 0.70 {
		bestMatchID = scoredCandidates[0].addon.UIID
	}

	var potentialMatches []esoui.APIAddon
	for i, sc := range scoredCandidates {
		if i >= 10 {
			break
		}
		potentialMatches = append(potentialMatches, sc.addon)
	}

	return &DependencyResolution{
		Results:     potentialMatches,
		BestMatchID: bestMatchID,
	}, nil
}

type MatchScore struct {
	Addon esoui.APIAddon `json:"addon"`
	Ratio float64        `json:"ratio"`
}

type UnmanagedMatchTask struct {
	FolderName          string       `json:"folderName"`
	Title               string       `json:"title"`
	Author              string       `json:"author"`
	Version             string       `json:"version"`
	Description         string       `json:"description"`
	Matches             []MatchScore `json:"matches"`
	IsMissingDependency bool         `json:"isMissingDependency,omitempty"`
}

// AnalyzeUnmanaged processes unmanaged addons concurrently and returns matches without linking.
func (m *AddonManager) AnalyzeUnmanaged(ctx context.Context, concurrency int, delayMs int, progress func(string)) ([]UnmanagedMatchTask, error) {
	addons, err := m.storer.ListInstalled()
	if err != nil {
		return nil, err
	}

	var unmanaged []domain.Addon
	for _, addon := range addons {
		fn := ""
		if addon.InstalledPath != "" {
			fn = filepath.Base(addon.InstalledPath)
		}
		if strings.HasPrefix(fn, "!Mundus") {
			continue
		}
		if addon.Status == "Unmanaged" || addon.Status == domain.StatusConflict {
			unmanaged = append(unmanaged, addon)
		}
	}

	if len(unmanaged) == 0 {
		return nil, nil
	}

	if concurrency <= 0 {
		concurrency = 3
	}
	if delayMs <= 0 {
		delayMs = 1000
	}

	addonChan := make(chan domain.Addon, len(unmanaged))
	for _, addon := range unmanaged {
		addonChan <- addon
	}
	close(addonChan)

	var wg sync.WaitGroup
	var tasks []UnmanagedMatchTask
	var mu sync.Mutex
	analyzedCount := 0
	totalUnmanaged := len(unmanaged)

	cfg, _ := m.storer.GetConfig()

	results, err := m.getAutoLinkCandidates()
	if err != nil {
		return nil, err
	}

	worker := func() {
		defer wg.Done()
		for addon := range addonChan {
			select {
			case <-ctx.Done():
				return
			default:
			}

			title := addon.Metadata.Name
			folderName := ""
			if addon.InstalledPath != "" {
				folderName = filepath.Base(addon.InstalledPath)
			}

			if title == "" {
				title = folderName
			}
			if title == "" {
				continue
			}

			addonVersion := addon.Metadata.Version
			addonAuthor := addon.Metadata.Author
			addonDescription := addon.Metadata.Description
			
			if cfg.AddonPath != "" {
				addonPath := filepath.Join(cfg.AddonPath, folderName)
				manifestPath := store.FindManifestPath(addonPath, folderName)
				if manifestPath != "" {
					if manifest, err := store.ParseManifest(manifestPath); err == nil {
						if manifest.Version != "" { addonVersion = manifest.Version }
						if manifest.Author != "" { addonAuthor = manifest.Author }
						if manifest.Title != "" { title = manifest.Title }
						if manifest.Description != "" { addonDescription = manifest.Description }
					}
				}
			}

			mu.Lock()
			analyzedCount++
			progress(fmt.Sprintf("[%d/%d] Analyzing matches for %s...", analyzedCount, totalUnmanaged, title))
			mu.Unlock()

			queries := cleanAndGenerateQueries(title, addonVersion)
			splitFolder := ""
			if folderName != "" && !strings.Contains(folderName, " ") {
				queries = append(queries, folderName)
				splitFolder = splitCamelCase(folderName)
				if splitFolder != folderName {
					queries = append(queries, splitFolder)
				}
			}

			type matchScoreInternal struct {
				addon esoui.APIAddon
				ratio float64
			}
			potentialMatchesMap := make(map[string]matchScoreInternal)

			for _, res := range results {
				select {
				case <-ctx.Done():
					return
				default:
				}

				// If candidate specifies UIDir, folderName must be one of the directories.
				hasUIDirs, matchedUIDir, isSingleDir := matchesUIDir(folderName, res.UIDir)
				if hasUIDirs && !matchedUIDir {
					continue
				}

				ratio := getFuzzyMatchRatio(title, res.UIName)
				if len(queries) > 1 {
					cRatio := getFuzzyMatchRatio(queries[1], res.UIName)
					if cRatio > ratio {
						ratio = cRatio
					}
				}
				if folderName != "" {
					fRatio := getFuzzyMatchRatio(folderName, res.UIName)
					if fRatio > ratio {
						ratio = fRatio
					}
					if splitFolder != "" {
						sRatio := getFuzzyMatchRatio(splitFolder, res.UIName)
						if sRatio > ratio {
							ratio = sRatio
						}
					}
				}

				if addonAuthor != "" && res.UIAuthorName != "" {
					aRatio := getFuzzyMatchRatio(strings.ToLower(addonAuthor), strings.ToLower(res.UIAuthorName))
					if aRatio > 0.8 {
						ratio = ratio + 0.15
						if ratio > 1.0 { ratio = 1.0 }
					}
				}

				// Boost when candidate's unique UIDir precisely matches this local folder
				if hasUIDirs && matchedUIDir && isSingleDir {
					ratio = 1.0
				}

				if ratio > 0.50 {
					existing, exists := potentialMatchesMap[res.UIID]
					if !exists || ratio > existing.ratio {
						potentialMatchesMap[res.UIID] = matchScoreInternal{addon: res, ratio: ratio}
					}
				}
			}

			var potentialMatches []matchScoreInternal
			for _, m := range potentialMatchesMap {
				potentialMatches = append(potentialMatches, m)
			}

			sort.Slice(potentialMatches, func(i, j int) bool {
				return potentialMatches[i].ratio > potentialMatches[j].ratio
			})

			var topMatches []MatchScore
			for i, m := range potentialMatches {
				if i >= 10 {
					break
				}
				topMatches = append(topMatches, MatchScore{
					Addon: m.addon,
					Ratio: m.ratio,
				})
			}

			if len(topMatches) > 0 || len(queries) > 0 {
				mu.Lock()
				tasks = append(tasks, UnmanagedMatchTask{
					FolderName:  folderName,
					Title:       title,
					Author:      addonAuthor,
					Version:     addonVersion,
					Description: addonDescription,
					Matches:     topMatches,
				})
				mu.Unlock()
			}
		}
	}

	for i := 0; i < concurrency; i++ {
		wg.Add(1)
		go worker()
	}

	wg.Wait()
	return tasks, nil
}
