package cli

import (
	"fmt"
	"os"
	"sort"
	"strings"

	"github.com/spf13/cobra"
	"gitlab.com/bherville/mundus/libs/core/characters"
)

// CharactersCmd creates the `characters` command suite.
func CharactersCmd() *cobra.Command {
	cmd := &cobra.Command{
		Use:     "characters",
		Aliases: []string{"character", "char", "chars"},
		Short:   "Inspect your ESO characters, stats, equipped gear, appearance, and portraits",
		Long: `Inspect discovered Elder Scrolls Online characters and showcase snapshots
exported by the Mundus Advisor Characters module, and manage local portraits
from your ESO Screenshots directory or custom image files.`,
	}

	cmd.AddCommand(charactersListCmd())
	cmd.AddCommand(charactersShowCmd())
	cmd.AddCommand(charactersScreenshotsCmd())
	cmd.AddCommand(charactersPortraitCmd())

	return cmd
}

func charactersListCmd() *cobra.Command {
	var accountFilter string

	cmd := &cobra.Command{
		Use:   "list",
		Short: "List all discovered and scanned characters",
		RunE: func(cmd *cobra.Command, args []string) error {
			cliCtx, err := InitContext()
			if err != nil {
				return err
			}
			return runCharactersList(cliCtx.CharacterManager, accountFilter)
		},
	}

	cmd.Flags().StringVar(&accountFilter, "account", "", "Filter characters by ESO account name (e.g. @Account)")
	return cmd
}

func runCharactersList(mgr *characters.Manager, accountFilter string) error {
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
		c.Portrait.DataURL = ""
		filtered = append(filtered, c)
	}

	headers := []string{"NAME", "ACCOUNT", "CLASS", "RACE", "LEVEL", "CP", "COMPANION", "DATA", "PORTRAIT"}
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
		rows = append(rows, []string{
			c.Name,
			emptyDash(c.AccountName),
			emptyDash(c.Class.Name),
			emptyDash(c.Race.Name),
			lvl,
			cp,
			emptyDash(c.Companions.ActiveName),
			c.DataLevel,
			c.Portrait.Source,
		})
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
			{"Equipped Slots", fmt.Sprintf("%d", len(c.Equipment))},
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
