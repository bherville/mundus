package profile

import (
	"os"
	"path/filepath"
	"strings"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/esoparse"
)

// CleanCharacterName removes ESO grammar identifiers like "^Mx", "^Fx", etc.
func CleanCharacterName(name string) string {
	return esoparse.CleanCharacterName(name)
}

// isIgnoredSavedVarFile identifies trade, guild, and harvesting database files that
// contain third-party player accounts (@buyer, @seller) rather than the local user's account.
func isIgnoredSavedVarFile(fileName string) bool {
	lower := strings.ToLower(fileName)
	if strings.Contains(lower, "tamrieltradecentre") ||
		strings.Contains(lower, "mastermerchant") ||
		strings.Contains(lower, "libhistoire") ||
		strings.Contains(lower, "libguildstore") ||
		strings.Contains(lower, "arkadius") ||
		strings.Contains(lower, "harvestmap") ||
		strings.HasPrefix(lower, "mm") ||
		strings.HasPrefix(lower, "att") {
		return true
	}
	return false
}

// parseZOIngame extracts local player accounts and character names from ESO's native
// ZO_Ingame.lua file without regex via esoparse.
func parseZOIngame(filePath string) map[string]map[string]domain.CharacterScope {
	result := make(map[string]map[string]domain.CharacterScope)
	parsed, err := esoparse.ParseZOIngame(filePath)
	if err != nil {
		return result
	}

	for acc, chars := range parsed {
		result[acc] = make(map[string]domain.CharacterScope)
		for cName, info := range chars {
			result[acc][cName] = domain.CharacterScope{
				Name:        info.Name,
				AccountName: info.AccountName,
			}
		}
	}

	return result
}

// DiscoverScopes inspects AddOnSettings.txt and SavedVariables to discover
// all player accounts and character profiles.
func DiscoverScopes(addonPath string, savedVarsPath string) (domain.AddonScopes, error) {
	scopes := domain.AddonScopes{
		Accounts:   make([]domain.AccountScope, 0),
		Characters: make([]domain.CharacterScope, 0),
	}

	if addonPath == "" {
		return scopes, nil
	}

	liveDir := filepath.Dir(addonPath)
	if savedVarsPath == "" {
		savedVarsPath = filepath.Join(liveDir, "SavedVariables")
	}

	// 1. Read AddOnSettings.txt to find active character sections: #<Server>-<CharacterName>
	settingsPath := filepath.Join(liveDir, "AddOnSettings.txt")
	sectionCharacters := make([]domain.CharacterScope, 0)
	seenCharKeys := make(map[string]bool)

	if sf, err := esoparse.ParseAddOnSettingsFile(settingsPath); err == nil {
		for _, sec := range sf.Sections {
			header := strings.TrimPrefix(sec.Header, "#")
			lower := strings.ToLower(header)
			if strings.HasPrefix(lower, "version") ||
				strings.HasPrefix(lower, "acknowledgedoutofdateaddonsversion") ||
				strings.HasPrefix(lower, "addonsenabled") ||
				strings.HasPrefix(lower, "loadoutofdateaddons") ||
				strings.EqualFold(header, "default") {
				continue
			}

			// Format: <Server>-<CharacterName>
			dashIdx := strings.Index(header, "-")
			if dashIdx > 0 && dashIdx < len(header)-1 {
				server := strings.TrimSpace(header[:dashIdx])
				charName := CleanCharacterName(strings.TrimSpace(header[dashIdx+1:]))
				key := "char:" + header
				if !seenCharKeys[key] {
					seenCharKeys[key] = true
					sectionCharacters = append(sectionCharacters, domain.CharacterScope{
						Key:    key,
						Server: server,
						Name:   charName,
					})
				}
			}
		}
	}

	// 2. Discover @AccountName and CharacterName mappings from SavedVariables
	accountToChars := make(map[string]map[string]domain.CharacterScope) // account -> charKey/name -> CharacterScope
	zoIngameAccounts := make(map[string]bool)

	// First, check ZO_Ingame.lua directly as the authoritative source
	zoPath := filepath.Join(savedVarsPath, "ZO_Ingame.lua")
	if _, err := os.Stat(zoPath); err == nil {
		zoAccounts := parseZOIngame(zoPath)
		if len(zoAccounts) > 0 {
			for acc, chars := range zoAccounts {
				accountToChars[acc] = chars
				zoIngameAccounts[acc] = true
			}
		}
	}

	// Fallback to other .lua files only if ZO_Ingame.lua was not found or yielded no accounts
	if len(accountToChars) == 0 {
		if svEntries, err := os.ReadDir(savedVarsPath); err == nil {
			var filesToScan []string
			for _, entry := range svEntries {
				if !entry.IsDir() && strings.HasSuffix(entry.Name(), ".lua") {
					if isIgnoredSavedVarFile(entry.Name()) {
						continue
					}
					filesToScan = append(filesToScan, filepath.Join(savedVarsPath, entry.Name()))
				}
			}

			// Scan up to 10 files to keep discovery fast
			scannedCount := 0
			for _, fp := range filesToScan {
				if scannedCount >= 10 {
					break
				}
				info, statErr := os.Stat(fp)
				if statErr != nil || info.Size() > 2*1024*1024 { // skip files larger than 2MB
					continue
				}
				scannedCount++

				parsed, err := esoparse.ScanSavedVariablesForAccounts(fp)
				if err != nil {
					continue
				}

				for acc, chars := range parsed {
					if _, exists := accountToChars[acc]; !exists {
						accountToChars[acc] = make(map[string]domain.CharacterScope)
					}
					for cName, cInfo := range chars {
						accountToChars[acc][cName] = domain.CharacterScope{
							Name:        cInfo.Name,
							AccountName: acc,
						}
					}
				}
			}
		}
	}

	// 3. Match AddOnSettings character sections to Accounts
	var finalCharacters []domain.CharacterScope
	for _, char := range sectionCharacters {
		matchedAccount := ""
		// Look in discovered accounts
		for acc, charMap := range accountToChars {
			for cName := range charMap {
				if strings.EqualFold(cName, char.Name) {
					matchedAccount = acc
					break
				}
			}
			if matchedAccount != "" {
				break
			}
		}

		// Fallback: if only 1 account exists, map to it
		if matchedAccount == "" && len(accountToChars) == 1 {
			for acc := range accountToChars {
				matchedAccount = acc
			}
		}

		char.AccountName = matchedAccount
		finalCharacters = append(finalCharacters, char)
	}

	// 4. Add any characters discovered from SavedVariables that weren't in AddOnSettings.txt yet
	for acc, charMap := range accountToChars {
		for cName := range charMap {
			alreadyPresent := false
			for _, existing := range finalCharacters {
				if strings.EqualFold(existing.Name, cName) {
					alreadyPresent = true
					break
				}
			}
			if !alreadyPresent {
				server := "NA Megaserver" // Default assumption if not yet in AddOnSettings
				key := "char:" + server + "-" + cName
				finalCharacters = append(finalCharacters, domain.CharacterScope{
					Key:         key,
					Server:      server,
					Name:        cName,
					AccountName: acc,
				})
			}
		}
	}

	// 5. Build AccountScopes
	accountMap := make(map[string]*domain.AccountScope)
	for acc := range accountToChars {
		accountMap[acc] = &domain.AccountScope{
			Key:        "account:" + acc,
			Name:       acc,
			Characters: make([]domain.CharacterScope, 0),
		}
	}

	for _, char := range finalCharacters {
		if char.AccountName != "" {
			if accScope, ok := accountMap[char.AccountName]; ok {
				accScope.Characters = append(accScope.Characters, char)
			} else {
				accountMap[char.AccountName] = &domain.AccountScope{
					Key:        "account:" + char.AccountName,
					Name:       char.AccountName,
					Characters: []domain.CharacterScope{char},
				}
			}
		}
	}

	for _, accScope := range accountMap {
		if zoIngameAccounts[accScope.Name] || len(accScope.Characters) > 0 {
			scopes.Accounts = append(scopes.Accounts, *accScope)
		}
	}
	scopes.Characters = finalCharacters

	return scopes, nil
}

func normalizeScopeKey(s string) string {
	return strings.ToLower(strings.TrimSpace(s))
}

func isScopeKeyHidden(hiddenMap map[string]bool, key, name string) bool {
	if k := normalizeScopeKey(key); k != "" && hiddenMap[k] {
		return true
	}
	if n := normalizeScopeKey(name); n != "" && hiddenMap[n] {
		return true
	}
	return false
}

// MergeScopes combines discovered scopes with user-defined custom accounts and applies hidden flags.
func MergeScopes(discovered domain.AddonScopes, customAccounts []domain.AccountScope, hiddenScopes []string) domain.AddonScopes {
	hiddenMap := make(map[string]bool)
	for _, h := range hiddenScopes {
		if norm := normalizeScopeKey(h); norm != "" {
			hiddenMap[norm] = true
		}
	}

	result := domain.AddonScopes{
		Accounts:   make([]domain.AccountScope, 0),
		Characters: make([]domain.CharacterScope, 0),
	}

	accountMap := make(map[string]*domain.AccountScope)
	for _, acc := range discovered.Accounts {
		accCopy := acc
		accCopy.IsCustom = false
		accCopy.IsHidden = isScopeKeyHidden(hiddenMap, accCopy.Key, accCopy.Name)

		markedChars := make([]domain.CharacterScope, 0, len(accCopy.Characters))
		for _, c := range accCopy.Characters {
			cCopy := c
			cCopy.IsCustom = false
			cCopy.IsHidden = isScopeKeyHidden(hiddenMap, cCopy.Key, cCopy.Name) || accCopy.IsHidden
			markedChars = append(markedChars, cCopy)
		}
		accCopy.Characters = markedChars
		accountMap[accCopy.Name] = &accCopy
	}

	for _, cAcc := range customAccounts {
		name := strings.TrimSpace(cAcc.Name)
		if name == "" {
			continue
		}
		if !strings.HasPrefix(name, "@") {
			name = "@" + name
		}
		key := "account:" + name

		if existing, ok := accountMap[name]; ok {
			existingCharKeys := make(map[string]bool)
			for _, ec := range existing.Characters {
				existingCharKeys[ec.Key] = true
			}
			for _, char := range cAcc.Characters {
				charKey := char.Key
				if charKey == "" {
					charKey = "char:" + char.Server + "-" + char.Name
				}
				if !existingCharKeys[charKey] {
					charCopy := char
					charCopy.Key = charKey
					charCopy.AccountName = name
					charCopy.IsCustom = true
					charCopy.IsHidden = isScopeKeyHidden(hiddenMap, charCopy.Key, charCopy.Name) || existing.IsHidden
					existing.Characters = append(existing.Characters, charCopy)
					existingCharKeys[charKey] = true
				}
			}
		} else {
			accScope := domain.AccountScope{
				Key:        key,
				Name:       name,
				IsCustom:   true,
				IsHidden:   isScopeKeyHidden(hiddenMap, key, name),
				Characters: make([]domain.CharacterScope, 0),
			}
			for _, char := range cAcc.Characters {
				charKey := char.Key
				if charKey == "" {
					charKey = "char:" + char.Server + "-" + char.Name
				}
				charCopy := char
				charCopy.Key = charKey
				charCopy.AccountName = name
				charCopy.IsCustom = true
				charCopy.IsHidden = isScopeKeyHidden(hiddenMap, charCopy.Key, charCopy.Name) || accScope.IsHidden
				accScope.Characters = append(accScope.Characters, charCopy)
			}
			accountMap[name] = &accScope
		}
	}

	allChars := make([]domain.CharacterScope, 0)
	charKeySeen := make(map[string]bool)

	for _, acc := range accountMap {
		result.Accounts = append(result.Accounts, *acc)
		for _, c := range acc.Characters {
			if !charKeySeen[c.Key] {
				allChars = append(allChars, c)
				charKeySeen[c.Key] = true
			}
		}
	}

	for _, c := range discovered.Characters {
		if !charKeySeen[c.Key] {
			cCopy := c
			cCopy.IsCustom = false
			cCopy.IsHidden = isScopeKeyHidden(hiddenMap, cCopy.Key, cCopy.Name)
			allChars = append(allChars, cCopy)
			charKeySeen[c.Key] = true
		}
	}

	result.Characters = allChars
	return result
}
