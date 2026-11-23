package cli

import (
	"fmt"
	"os"
	"sort"
	"strings"

	"github.com/spf13/cobra"
	"gitlab.com/bherville/mundus/libs/core/characters"
	"gitlab.com/bherville/mundus/libs/core/profile"
	"gitlab.com/bherville/mundus/libs/core/tags"
)

// CharactersCmd creates the `characters` command suite.
func CharactersCmd() *cobra.Command {
	cmd := &cobra.Command{
		Use:     "characters",
		Aliases: []string{"character", "char", "chars"},
		Short:   "Inspect your ESO characters, stats, equipped gear, appearance, and portraits",
		Long: `Inspect discovered Elder Scrolls Online characters and showcase snapshots
exported by the Mundus Advisor Characters module, manage local portraits
from your ESO Screenshots directory or custom image files, and organize
characters with flexible tags and automatic addon profile linking.`,
	}

	cmd.AddCommand(charactersListCmd())
	cmd.AddCommand(charactersShowCmd())
	cmd.AddCommand(charactersScreenshotsCmd())
	cmd.AddCommand(charactersPortraitCmd())
	cmd.AddCommand(charactersTagCmd())
	cmd.AddCommand(charactersAutoSwitchCmd())

	return cmd
}

func charactersListCmd() *cobra.Command {
	var accountFilter string
	var roleFilter string
	var envFilter string
	var tagFilters []string
	var untaggedOnly bool
	var showMountPet bool

	cmd := &cobra.Command{
		Use:   "list",
		Short: "List all discovered and scanned characters",
		RunE: func(cmd *cobra.Command, args []string) error {
			cliCtx, err := InitContext()
			if err != nil {
				return err
			}
			return runCharactersList(cliCtx.CharacterManager, accountFilter, roleFilter, envFilter, tagFilters, untaggedOnly, showMountPet)
		},
	}

	cmd.Flags().StringVar(&accountFilter, "account", "", "Filter characters by ESO account name (e.g. @Account)")
	cmd.Flags().StringArrayVar(&tagFilters, "tag", nil, "Filter characters having this tag (repeatable, AND filter)")
	cmd.Flags().BoolVar(&untaggedOnly, "untagged", false, "Only show characters with no tags")
	cmd.Flags().StringVar(&roleFilter, "role", "", "Shorthand filter by role (dps, healer, tank, unassigned)")
	cmd.Flags().StringVar(&envFilter, "environment", "", "Shorthand filter by environment (pve, pvp, unassigned)")
	cmd.Flags().BoolVar(&showMountPet, "show-mount-pet", false, "Include active mount and non-combat pet columns in table output")
	return cmd
}

func normalizeFilterValue(raw string, isRole bool) (string, error) {
	trimmed := strings.ToLower(strings.TrimSpace(raw))
	if trimmed == "" || trimmed == "all" {
		return "", nil
	}
	if trimmed == "unassigned" || trimmed == "none" {
		return "unassigned", nil
	}
	if isRole {
		return characters.NormalizeRole(trimmed)
	}
	return characters.NormalizeEnvironment(trimmed)
}

func runCharactersList(mgr *characters.Manager, accountFilter, roleFilter, envFilter string, tagFilters []string, untaggedOnly, showMountPet bool) error {
	normRoleFilter, err := normalizeFilterValue(roleFilter, true)
	if err != nil {
		PrintError(err)
		return err
	}
	normEnvFilter, err := normalizeFilterValue(envFilter, false)
	if err != nil {
		PrintError(err)
		return err
	}
	normRequiredTags, err := tags.NormalizeTags(tagFilters)
	if err != nil {
		PrintError(err)
		return err
	}

	chars, err := mgr.List()
	if err != nil {
		PrintError(err)
		return err
	}

	filtered := make([]characters.Character, 0, len(chars))
	for _, c := range chars {
		if accountFilter != "" && !strings.EqualFold(c.AccountName, accountFilter) {
			continue
		}
		if untaggedOnly && len(c.Tags) > 0 {
			continue
		}
		if len(normRequiredTags) > 0 && !tags.MatchesTagRule(c.Tags, normRequiredTags, tags.MatchModeAll) {
			continue
		}
		if normRoleFilter == "unassigned" && c.Role != "" {
			continue
		} else if normRoleFilter != "" && normRoleFilter != "unassigned" && !strings.EqualFold(c.Role, normRoleFilter) {
			continue
		}
		if normEnvFilter == "unassigned" && c.Environment != "" {
			continue
		} else if normEnvFilter != "" && normEnvFilter != "unassigned" && !strings.EqualFold(c.Environment, normEnvFilter) {
			continue
		}
		c.Portrait.DataURL = ""
		filtered = append(filtered, c)
	}

	headers := []string{"NAME", "ACCOUNT", "CLASS", "RACE", "LEVEL", "CP", "TAGS", "COMPANION", "DATA", "PORTRAIT"}
	if showMountPet {
		headers = append(headers, "MOUNT", "PET")
	}
	rows := make([][]string, 0, len(filtered))
	for _, c := range filtered {
		lvl := "-"
		if c.Level > 0 {
			lvl = fmt.Sprintf("%d", c.Level)
		}
		cp := "-"
		if c.ChampionPoints > 0 {
			cp = fmt.Sprintf("%d", c.ChampionPoints)
		}
		tagCol := "-"
		if len(c.Tags) > 0 {
			tagCol = strings.Join(c.Tags, ", ")
		}
		row := []string{
			c.Name,
			emptyDash(c.AccountName),
			emptyDash(c.Class.Name),
			emptyDash(c.Race.Name),
			lvl,
			cp,
			tagCol,
			emptyDash(c.Companions.ActiveName),
			c.DataLevel,
			c.Portrait.Source,
		}
		if showMountPet {
			row = append(row, activeCollectibleName(c.ActiveMount), activeCollectibleName(c.ActiveNonCombatPet))
		}
		rows = append(rows, row)
	}

	return Print(filtered, headers, rows)
}

func charactersShowCmd() *cobra.Command {
	var section string

	cmd := &cobra.Command{
		Use:   "show <name-or-key>",
		Short: "Show detailed character stats, equipped gear, appearance, or companions",
		Args:  cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cliCtx, err := InitContext()
			if err != nil {
				return err
			}
			return runCharactersShow(cliCtx.CharacterManager, args[0], section)
		},
	}

	cmd.Flags().StringVar(&section, "section", "all", "Section to display: all, stats, gear, appearance, companions, companion-gear")
	return cmd
}

func runCharactersShow(mgr *characters.Manager, keyOrName, section string) error {
	c, err := mgr.Get(keyOrName)
	if err != nil {
		PrintError(err)
		return err
	}
	c.Portrait.DataURL = ""

	switch strings.ToLower(strings.TrimSpace(section)) {
	case "", "all":
		companionsSummary := "Unscanned"
		if c.Companions.Scanned || c.Companions.UnlockedCount > 0 {
			owned := 0
			for _, comp := range c.Companions.Roster {
				if comp.Unlocked {
					owned++
				}
			}
			if len(c.Companions.Roster) == 0 {
				owned = c.Companions.UnlockedCount
			}
			total := c.Companions.TotalCount
			if total == 0 {
				total = len(c.Companions.Roster)
			}
			notOwned := total - owned
			if notOwned < 0 {
				notOwned = 0
			}
			companionsSummary = fmt.Sprintf("%d / %d owned (%d not owned)", owned, total, notOwned)
		}
		headers := []string{"FIELD", "VALUE"}
		rows := [][]string{
			{"Key", c.Key},
			{"Name", c.Name},
			{"Account", emptyDash(c.AccountName)},
			{"Server", emptyDash(c.Server)},
			{"Race / Gender", strings.TrimSpace(emptyDash(c.Race.Name) + " " + c.Gender)},
			{"Class", emptyDash(c.Class.Name)},
			{"Alliance", emptyDash(c.Alliance.Name)},
			{"Level / CP", fmt.Sprintf("%d / CP %d", c.Level, c.ChampionPoints)},
			{"Role", formatRoleLabel(c.Role)},
			{"Environment", formatEnvLabel(c.Environment)},
			{"Equipped Slots", fmt.Sprintf("%d", len(c.Equipment))},
			{"Active Mount", activeCollectibleName(c.ActiveMount)},
			{"Active Non-Combat Pet", activeCollectibleName(c.ActiveNonCombatPet)},
			{"Active Companion", emptyDash(c.Companions.ActiveName)},
			{"Companions", companionsSummary},
			{"Portrait Source", c.Portrait.Source},
			{"Data Level", c.DataLevel},
		}
		return Print(c, headers, rows)

	case "stats":
		headers := []string{"STAT", "VALUE"}
		var rows [][]string
		for _, k := range sortedIntMapKeys(c.Attributes) {
			rows = append(rows, []string{"attr." + k, fmt.Sprintf("%d", c.Attributes[k])})
		}
		for _, k := range sortedIntMapKeys(c.Stats) {
			rows = append(rows, []string{k, fmt.Sprintf("%d", c.Stats[k])})
		}
		payload := map[string]interface{}{
			"key":        c.Key,
			"name":       c.Name,
			"attributes": c.Attributes,
			"stats":      c.Stats,
		}
		return Print(payload, headers, rows)

	case "gear":
		headers := []string{"SLOT", "ITEM", "SET", "QUALITY", "TRAIT", "ENCHANT"}
		rows := make([][]string, 0, len(c.Equipment))
		for _, item := range c.Equipment {
			rows = append(rows, []string{
				item.SlotName,
				item.Name,
				emptyDash(item.SetName),
				emptyDash(item.QualityName),
				emptyDash(item.Trait),
				emptyDash(item.Enchant),
			})
		}
		return Print(c.Equipment, headers, rows)

	case "appearance":
		headers := []string{"SLOT", "COLLECTIBLE"}
		var rows [][]string
		if c.Appearance.Outfit != nil {
			rows = append(rows, []string{"Outfit", c.Appearance.Outfit.Name})
		}
		cats := make([]string, 0, len(c.Appearance.Active))
		for cat := range c.Appearance.Active {
			cats = append(cats, cat)
		}
		sort.Strings(cats)
		for _, cat := range cats {
			rows = append(rows, []string{cat, c.Appearance.Active[cat].Name})
		}
		return Print(c.Appearance, headers, rows)

	case "companions":
		headers := []string{"COMPANION", "STATUS", "CLASS", "CHAPTER", "LEVEL", "GEAR"}
		rows := make([][]string, 0, len(c.Companions.Roster))
		for _, comp := range c.Companions.Roster {
			status := "Not Owned"
			if comp.IsActive {
				status = "Active"
			} else if comp.Unlocked {
				status = "Owned"
			}
			lvl := "-"
			gear := "-"
			if comp.Unlocked {
				if comp.Level > 0 {
					lvl = fmt.Sprintf("%d", comp.Level)
				}
				if len(comp.Equipment) > 0 {
					gear = fmt.Sprintf("%d", len(comp.Equipment))
				}
			}
			rows = append(rows, []string{
				comp.Name,
				status,
				emptyDash(comp.Class),
				emptyDash(comp.Chapter),
				lvl,
				gear,
			})
		}
		return Print(c.Companions, headers, rows)

	case "companion-gear":
		headers := []string{"SLOT", "ITEM", "WEIGHT", "TYPE", "TRAIT", "QUALITY"}
		rows := make([][]string, 0, len(c.Companions.ActiveEquipment))
		for _, item := range c.Companions.ActiveEquipment {
			rows = append(rows, []string{
				item.SlotName,
				item.Name,
				emptyDash(item.Weight),
				emptyDash(item.SubType),
				emptyDash(item.Trait),
				emptyDash(item.QualityName),
			})
		}
		return Print(c.Companions.ActiveEquipment, headers, rows)

	default:
		err := fmt.Errorf("unknown section %q (valid: all, stats, gear, appearance, companions, companion-gear)", section)
		PrintError(err)
		return err
	}
}

func charactersScreenshotsCmd() *cobra.Command {
	return &cobra.Command{
		Use:   "screenshots",
		Short: "List available screenshots in your ESO Screenshots folder",
		RunE: func(cmd *cobra.Command, args []string) error {
			cliCtx, err := InitContext()
			if err != nil {
				return err
			}
			return runCharactersScreenshots(cliCtx.CharacterManager)
		},
	}
}

func runCharactersScreenshots(mgr *characters.Manager) error {
	shots, err := mgr.ListScreenshots()
	if err != nil {
		PrintError(err)
		return err
	}
	headers := []string{"NAME", "MODIFIED", "SIZE", "PATH"}
	rows := make([][]string, 0, len(shots))
	for _, s := range shots {
		rows = append(rows, []string{
			s.Name,
			s.ModTime.Format("2006-01-02 15:04:05"),
			fmt.Sprintf("%d B", s.SizeBytes),
			s.Path,
		})
	}
	return Print(shots, headers, rows)
}

func charactersPortraitCmd() *cobra.Command {
	cmd := &cobra.Command{
		Use:   "portrait",
		Short: "Manage character portraits and inspect auto-capture status",
	}

	cmd.AddCommand(&cobra.Command{
		Use:   "set <name-or-key> <file-or-screenshot>",
		Short: "Set a custom portrait from a file path or ESO screenshot filename",
		Args:  cobra.ExactArgs(2),
		RunE: func(cmd *cobra.Command, args []string) error {
			cliCtx, err := InitContext()
			if err != nil {
				return err
			}
			return runCharactersPortraitSet(cliCtx.CharacterManager, args[0], args[1])
		},
	})

	cmd.AddCommand(&cobra.Command{
		Use:   "clear <name-or-key>",
		Short: "Remove a custom or auto-captured portrait and restore the default bust",
		Args:  cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cliCtx, err := InitContext()
			if err != nil {
				return err
			}
			return runCharactersPortraitClear(cliCtx.CharacterManager, args[0])
		},
	})

	cmd.AddCommand(&cobra.Command{
		Use:   "set-emblem <name-or-key>",
		Short: "Use the non-bust class/alliance emblem icon instead of a portrait bust",
		Args:  cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cliCtx, err := InitContext()
			if err != nil {
				return err
			}
			return runCharactersPortraitSetEmblem(cliCtx.CharacterManager, args[0])
		},
	})

	cmd.AddCommand(&cobra.Command{
		Use:   "capture-status",
		Short: "Show Mundus Advisor portrait capture mode and matching status",
		RunE: func(cmd *cobra.Command, args []string) error {
			cliCtx, err := InitContext()
			if err != nil {
				return err
			}
			return runCharactersCaptureStatus(cliCtx.CharacterManager)
		},
	})

	return cmd
}

func runCharactersPortraitSet(mgr *characters.Manager, keyOrName, fileOrShot string) error {
	resolvedPath := fileOrShot
	if _, err := os.Stat(resolvedPath); err != nil {
		if shots, sErr := mgr.ListScreenshots(); sErr == nil {
			for _, s := range shots {
				if strings.EqualFold(s.Name, fileOrShot) {
					resolvedPath = s.Path
					break
				}
			}
		}
	}

	ref, err := mgr.SetPortrait(keyOrName, resolvedPath)
	if err != nil {
		PrintError(err)
		return err
	}
	ref.DataURL = ""
	headers := []string{"CHARACTER", "SOURCE", "UPDATED"}
	rows := [][]string{{keyOrName, ref.Source, ref.UpdatedAt.Format("2006-01-02 15:04:05")}}
	return Print(ref, headers, rows)
}

func runCharactersPortraitSetEmblem(mgr *characters.Manager, keyOrName string) error {
	ref, err := mgr.SetEmblemPortrait(keyOrName)
	if err != nil {
		PrintError(err)
		return err
	}
	ref.DataURL = ""
	headers := []string{"CHARACTER", "SOURCE", "UPDATED"}
	rows := [][]string{{keyOrName, ref.Source, ref.UpdatedAt.Format("2006-11-15 15:04:05")}}
	return Print(ref, headers, rows)
}

func runCharactersPortraitClear(mgr *characters.Manager, keyOrName string) error {
	if err := mgr.ClearPortrait(keyOrName); err != nil {
		PrintError(err)
		return err
	}
	payload := map[string]string{"character": keyOrName, "status": "cleared"}
	return Print(payload, []string{"CHARACTER", "STATUS"}, [][]string{{keyOrName, "cleared"}})
}

func runCharactersCaptureStatus(mgr *characters.Manager) error {
	status, err := mgr.GetShowcaseStatus()
	if err != nil {
		PrintError(err)
		return err
	}
	headers := []string{"SETTING", "VALUE"}
	rows := [][]string{
		{"Advisor Installed", fmt.Sprintf("%v", status.AdvisorInstalled)},
		{"Characters Module Detected", fmt.Sprintf("%v", status.CharactersModuleDetected)},
		{"SavedVariables Found", fmt.Sprintf("%v", status.SavedVariablesFound)},
		{"Addon Capture Mode", status.Capture.AddonCaptureMode},
		{"Auto-Portrait Enabled", fmt.Sprintf("%v", status.Capture.AutoPortraitEnabled)},
		{"Screenshots Dir", emptyDash(status.Capture.ScreenshotsDir)},
		{"Last Matched Character", emptyDash(status.Capture.LastMatchedKey)},
	}
	return Print(status, headers, rows)
}

func activeCollectibleName(entry *characters.CollectibleEntry) string {
	if entry == nil {
		return "-"
	}
	return emptyDash(entry.Name)
}

func emptyDash(s string) string {
	if strings.TrimSpace(s) == "" {
		return "-"
	}
	return s
}

func sortedIntMapKeys(m map[string]int) []string {
	keys := make([]string, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	return keys
}

func formatRoleLabel(role string) string {
	switch strings.ToLower(strings.TrimSpace(role)) {
	case characters.RoleDPS:
		return "DPS"
	case characters.RoleHealer:
		return "Healer"
	case characters.RoleTank:
		return "Tank"
	default:
		return "-"
	}
}

func formatEnvLabel(env string) string {
	switch strings.ToLower(strings.TrimSpace(env)) {
	case characters.EnvironmentPvE:
		return "PvE"
	case characters.EnvironmentPvP:
		return "PvP"
	default:
		return "-"
	}
}

func charactersTagCmd() *cobra.Command {
	var addTags []string
	var removeTags []string
	var setTags string
	var clearTags bool
	var role string
	var env string

	cmd := &cobra.Command{
		Use:   "tag <name-or-key>",
		Short: "Add, remove, set, or clear character tags (supports key:value like role:tank and freeform tags)",
		Args:  cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			setChanged := cmd.Flags().Changed("set")
			roleSet := cmd.Flags().Changed("role")
			envSet := cmd.Flags().Changed("environment")
			if len(addTags) == 0 && len(removeTags) == 0 && !setChanged && !clearTags && !roleSet && !envSet {
				err := fmt.Errorf("specify --add, --remove, --set, --clear, --role, or --environment")
				PrintError(err)
				return err
			}
			cliCtx, err := InitContext()
			if err != nil {
				return err
			}
			return runCharactersTag(cliCtx.CharacterManager, args[0], addTags, removeTags, setTags, setChanged, clearTags, role, roleSet, env, envSet)
		},
	}

	cmd.Flags().StringArrayVar(&addTags, "add", nil, "Tag to add to the character (repeatable)")
	cmd.Flags().StringArrayVar(&removeTags, "remove", nil, "Tag to remove from the character (repeatable)")
	cmd.Flags().StringVar(&setTags, "set", "", "Replace character tags with a comma-separated list")
	cmd.Flags().BoolVar(&clearTags, "clear", false, "Clear all tags on the character")
	cmd.Flags().StringVar(&role, "role", "", "Shorthand alias to set/clear role:<value> (none, dps, healer, tank)")
	cmd.Flags().StringVar(&env, "environment", "", "Shorthand alias to set/clear environment:<value> (none, pve, pvp)")
	return cmd
}

func splitCommaTags(raw string) []string {
	var out []string
	for _, part := range strings.Split(raw, ",") {
		if trimmed := strings.TrimSpace(part); trimmed != "" {
			out = append(out, trimmed)
		}
	}
	return out
}

func applyTagMutations(existing []string, addTags, removeTags []string, setRaw string, setChanged, clearTags bool) ([]string, error) {
	if clearTags {
		return []string{}, nil
	}

	current := append([]string(nil), existing...)
	if setChanged {
		current = splitCommaTags(setRaw)
	}

	if len(removeTags) > 0 {
		normRem, err := tags.NormalizeTags(removeTags)
		if err != nil {
			return nil, err
		}
		remSet := make(map[string]struct{}, len(normRem))
		for _, t := range normRem {
			remSet[t] = struct{}{}
		}
		kept := current[:0]
		for _, t := range current {
			if norm, err := tags.NormalizeTag(t); err == nil {
				if _, drop := remSet[norm]; drop {
					continue
				}
			}
			kept = append(kept, t)
		}
		current = kept
	}

	if len(addTags) > 0 {
		current = append(current, addTags...)
	}

	return tags.NormalizeTags(current)
}

func runCharactersTag(
	mgr *characters.Manager,
	keyOrName string,
	addTags []string,
	removeTags []string,
	setRaw string,
	setChanged bool,
	clearTags bool,
	role string,
	roleSet bool,
	env string,
	envSet bool,
) error {
	existing, err := mgr.Get(keyOrName)
	if err != nil {
		PrintError(err)
		return err
	}

	nextTags, err := applyTagMutations(existing.Tags, addTags, removeTags, setRaw, setChanged, clearTags)
	if err != nil {
		PrintError(err)
		return err
	}

	if roleSet {
		normRole, rErr := characters.NormalizeRole(role)
		if rErr != nil {
			PrintError(rErr)
			return rErr
		}
		filtered := make([]string, 0, len(nextTags))
		for _, t := range nextTags {
			if ns, _ := tags.ParseTag(t); ns == "role" {
				continue
			}
			filtered = append(filtered, t)
		}
		if normRole != characters.RoleNone {
			filtered = append(filtered, "role:"+normRole)
		}
		nextTags = filtered
	}

	if envSet {
		normEnv, eErr := characters.NormalizeEnvironment(env)
		if eErr != nil {
			PrintError(eErr)
			return eErr
		}
		filtered := make([]string, 0, len(nextTags))
		for _, t := range nextTags {
			if ns, _ := tags.ParseTag(t); ns == "environment" {
				continue
			}
			filtered = append(filtered, t)
		}
		if normEnv != characters.EnvironmentNone {
			filtered = append(filtered, "environment:"+normEnv)
		}
		nextTags = filtered
	}

	res, err := mgr.SetCharacterTags(existing.Key, nextTags)
	if err != nil {
		PrintError(err)
		return err
	}
	res.Character.Portrait.DataURL = ""

	if res.AutoSwitchError != "" {
		fmt.Fprintf(ErrWriter, "Warning: %s\n", res.AutoSwitchError)
	}

	tagSummary := "-"
	if len(res.Character.Tags) > 0 {
		tagSummary = strings.Join(res.Character.Tags, ", ")
	}
	linked := "-"
	if res.MatchedProfileName != "" {
		linked = fmt.Sprintf("%s (%s)", res.MatchedProfileName, res.LinkSource)
	} else if res.MatchedProfileID != "" {
		linked = res.MatchedProfileID
	}
	switched := "-"
	if res.SwitchedProfileName != "" {
		switched = res.SwitchedProfileName
	} else if res.SwitchedProfileID != "" {
		switched = res.SwitchedProfileID
	}

	headers := []string{"CHARACTER", "TAGS", "LINKED PROFILE", "AUTO-SWITCHED PROFILE"}
	rows := [][]string{{
		res.Character.Name,
		tagSummary,
		linked,
		switched,
	}}
	return Print(res, headers, rows)
}

func charactersAutoSwitchCmd() *cobra.Command {
	cmd := &cobra.Command{
		Use:   "auto-switch",
		Short: "Configure optional automatic profile switching when character tags change",
	}

	cmd.AddCommand(&cobra.Command{
		Use:   "status",
		Short: "Show current auto-switch enabled state and profile tag auto-link rules",
		RunE: func(cmd *cobra.Command, args []string) error {
			cliCtx, err := InitContext()
			if err != nil {
				return err
			}
			return runCharactersAutoSwitchStatus(cliCtx.CharacterManager, cliCtx.ProfileManager)
		},
	})

	cmd.AddCommand(&cobra.Command{
		Use:   "enable",
		Short: "Enable automatic character-scoped profile switching",
		RunE: func(cmd *cobra.Command, args []string) error {
			cliCtx, err := InitContext()
			if err != nil {
				return err
			}
			return runCharactersAutoSwitchToggle(cliCtx.CharacterManager, true)
		},
	})

	cmd.AddCommand(&cobra.Command{
		Use:   "disable",
		Short: "Disable automatic profile switching",
		RunE: func(cmd *cobra.Command, args []string) error {
			cliCtx, err := InitContext()
			if err != nil {
				return err
			}
			return runCharactersAutoSwitchToggle(cliCtx.CharacterManager, false)
		},
	})

	cmd.AddCommand(&cobra.Command{
		Use:   "map <tags-or-legacy-key> <profile-id-or-name>",
		Short: "Assign character tag rule(s) (e.g. role:dps,environment:pve or dps+pve) onto a saved profile, or 'none' to clear",
		Args:  cobra.ExactArgs(2),
		RunE: func(cmd *cobra.Command, args []string) error {
			cliCtx, err := InitContext()
			if err != nil {
				return err
			}
			return runCharactersAutoSwitchMap(cliCtx.CharacterManager, cliCtx.ProfileManager, args[0], args[1])
		},
	})

	cmd.AddCommand(&cobra.Command{
		Use:   "clear",
		Short: "Remove all profile tag auto-link rules and legacy mappings",
		RunE: func(cmd *cobra.Command, args []string) error {
			cliCtx, err := InitContext()
			if err != nil {
				return err
			}
			return runCharactersAutoSwitchClear(cliCtx.CharacterManager, cliCtx.ProfileManager)
		},
	})

	return cmd
}

func runCharactersAutoSwitchStatus(mgr *characters.Manager, pm *profile.Manager) error {
	cfg, err := mgr.GetAutoSwitchConfig()
	if err != nil {
		PrintError(err)
		return err
	}

	var profs []profile.Profile
	if pm != nil {
		profs, _ = pm.ListProfiles()
	}

	headers := []string{"PROFILE ID", "PROFILE NAME", "AUTO-LINK TAGS", "MATCH MODE", "ENABLED"}
	var rows [][]string
	for _, p := range profs {
		if len(p.AutoLinkTags) == 0 {
			continue
		}
		mode := p.AutoLinkMatchMode
		if mode == "" {
			mode = tags.MatchModeAll
		}
		rows = append(rows, []string{
			p.ID,
			p.Name,
			strings.Join(p.AutoLinkTags, ", "),
			mode,
			fmt.Sprintf("%v", cfg.Enabled),
		})
	}
	if len(rows) == 0 {
		rows = append(rows, []string{"-", "-", "-", "-", fmt.Sprintf("%v", cfg.Enabled)})
	}
	return Print(map[string]any{
		"enabled":  cfg.Enabled,
		"profiles": profs,
	}, headers, rows)
}

func runCharactersAutoSwitchToggle(mgr *characters.Manager, enabled bool) error {
	cfg, err := mgr.GetAutoSwitchConfig()
	if err != nil {
		PrintError(err)
		return err
	}
	cfg.Enabled = enabled
	saved, err := mgr.SetAutoSwitchConfig(cfg)
	if err != nil {
		PrintError(err)
		return err
	}
	return Print(saved, []string{"ENABLED"}, [][]string{{
		fmt.Sprintf("%v", saved.Enabled),
	}})
}

func runCharactersAutoSwitchMap(mgr *characters.Manager, pm *profile.Manager, rawKey, profileTarget string) error {
	if pm == nil {
		err := fmt.Errorf("profile manager not initialized")
		PrintError(err)
		return err
	}

	var parsedTags []string
	if legacyTags, ok := tags.MigrateLegacyAutoSwitchKey(rawKey); ok {
		parsedTags = legacyTags
	} else {
		var err error
		parsedTags, err = tags.NormalizeTags(splitCommaTags(rawKey))
		if err != nil {
			PrintError(err)
			return err
		}
	}

	profs, pErr := pm.ListProfiles()
	if pErr != nil {
		PrintError(pErr)
		return pErr
	}

	trimmedTarget := strings.TrimSpace(profileTarget)
	lowerTarget := strings.ToLower(trimmedTarget)
	if lowerTarget == "" || lowerTarget == "none" || lowerTarget == "-" {
		for _, p := range profs {
			if len(p.AutoLinkTags) > 0 && tags.MatchesTagRule(p.AutoLinkTags, parsedTags, tags.MatchModeAll) {
				_, _ = pm.SetProfileAutoLinkTags(p.ID, nil, tags.MatchModeAll, false)
			}
		}
		return Print(map[string]any{"cleared": parsedTags}, []string{"TAGS", "PROFILE"}, [][]string{{
			strings.Join(parsedTags, ", "),
			"-",
		}})
	}

	var targetProf *profile.Profile
	for i := range profs {
		if profs[i].ID == trimmedTarget || strings.EqualFold(profs[i].Name, trimmedTarget) {
			targetProf = &profs[i]
			break
		}
	}
	if targetProf == nil {
		notFoundErr := fmt.Errorf("profile %q not found", profileTarget)
		PrintError(notFoundErr)
		return notFoundErr
	}

	updated, err := pm.SetProfileAutoLinkTags(targetProf.ID, parsedTags, tags.MatchModeAll, false)
	if err != nil {
		PrintError(err)
		return err
	}
	cfg, _ := mgr.GetAutoSwitchConfig()
	return Print(updated, []string{"TAGS", "PROFILE ID", "PROFILE NAME", "ENABLED"}, [][]string{{
		strings.Join(updated.AutoLinkTags, ", "),
		updated.ID,
		updated.Name,
		fmt.Sprintf("%v", cfg.Enabled),
	}})
}

func runCharactersAutoSwitchClear(mgr *characters.Manager, pm *profile.Manager) error {
	if pm != nil {
		if profs, err := pm.ListProfiles(); err == nil {
			for _, p := range profs {
				if len(p.AutoLinkTags) > 0 {
					_, _ = pm.SetProfileAutoLinkTags(p.ID, nil, tags.MatchModeAll, false)
				}
			}
		}
	}
	cfg, err := mgr.GetAutoSwitchConfig()
	if err != nil {
		PrintError(err)
		return err
	}
	cfg.Mappings = make(map[string]string)
	saved, err := mgr.SetAutoSwitchConfig(cfg)
	if err != nil {
		PrintError(err)
		return err
	}
	return Print(saved, []string{"ENABLED", "MAPPINGS"}, [][]string{{
		fmt.Sprintf("%v", saved.Enabled),
		"0",
	}})
}
