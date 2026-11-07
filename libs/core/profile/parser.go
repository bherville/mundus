package profile

import (
	"os"

	"gitlab.com/bherville/mundus/libs/core/esoparse"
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
	sf, err := esoparse.ParseAddOnSettingsFile(path)
	if err != nil {
		if os.IsNotExist(err) {
			return make(map[string]bool), nil
		}
		return nil, err
	}
	return sf.ScopedEnabledMap(scope, accountChars), nil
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
	sf, err := esoparse.ParseAddOnSettingsFile(path)
	if err != nil {
		if os.IsNotExist(err) {
			sf = esoparse.NewSettingsFile()
		} else {
			return err
		}
	}

	sf.SetEnabled(addonDir, enabled, opts.Scope, opts.SyncCharacters, opts.AccountChars)
	return sf.WriteFile(path)
}
