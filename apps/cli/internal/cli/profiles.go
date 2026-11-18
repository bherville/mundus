package cli

import (
	"fmt"
	"strings"
	"time"

	"github.com/spf13/cobra"
	"gitlab.com/bherville/mundus/libs/core/domain"
)

var (
	profileScope          string
	profileTargetScope    string
	profileSyncCharacters bool
	linkCharacterKey      string
	linkProfileID         string
	unlinkCharacterKey    string
	scopesActiveOnly      bool
)

var profilesCmd = &cobra.Command{
	Use:     "profiles",
	Aliases: []string{"profile"},
	Short:   "Manage addon profiles and character links",
}

var profilesListCmd = &cobra.Command{
	Use:   "list",
	Short: "List all saved addon profiles",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		profs, err := ctx.ProfileManager.ListProfiles()
		if err != nil {
			PrintError(err)
			return
		}

		if len(profs) == 0 {
			fmt.Println("No profiles found.")
			return
		}

		headers := []string{"ID", "NAME", "PARENT", "SOURCE SCOPE", "CREATED", "LINKED CHARACTERS"}
		var rows [][]string
		for _, p := range profs {
			linked := "-"
			if len(p.LinkedCharacters) > 0 {
				linked = strings.Join(p.LinkedCharacters, ", ")
			}
			parent := "-"
			if p.ParentID != "" {
				parent = p.ParentID
			}
			rows = append(rows, []string{
				p.ID,
				p.Name,
				parent,
				p.SourceScope,
				p.CreatedAt.Format(time.RFC3339),
				linked,
			})
		}

		err = Print(profs, headers, rows)
		if err != nil {
			PrintError(err)
		}
	},
}

var profilesSaveCmd = &cobra.Command{
	Use:   "save [name]",
	Short: "Save current addon settings as a profile",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		name := args[0]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		fmt.Printf("Saving profile '%s' (scope: %s)...\n", name, profileScope)
		err = ctx.ProfileManager.SaveProfileWithScope(name, profileScope)
		if err != nil {
			PrintError(err)
			return
		}
		fmt.Println("Profile saved successfully.")
	},
}

var profilesApplyCmd = &cobra.Command{
	Use:   "apply [id]",
	Short: "Apply a saved profile to AddOnSettings.txt",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		id := args[0]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		fmt.Printf("Applying profile '%s' to scope '%s'...\n", id, profileTargetScope)
		err = ctx.ProfileManager.ApplyProfileWithScope(id, profileTargetScope, profileSyncCharacters)
		if err != nil {
			PrintError(err)
			return
		}
		fmt.Println("Profile applied successfully. Make sure to restart ESO or reload UI.")
	},
}

var profilesDeleteCmd = &cobra.Command{
	Use:   "delete [id]",
	Short: "Delete a saved profile",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		id := args[0]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		err = ctx.ProfileManager.DeleteProfile(id)
		if err != nil {
			PrintError(err)
			return
		}
		fmt.Println("Profile deleted successfully.")
	},
}

var profilesDuplicateCmd = &cobra.Command{
	Use:   "duplicate [id] [new-name]",
	Short: "Duplicate an existing profile",
	Args:  cobra.ExactArgs(2),
	Run: func(cmd *cobra.Command, args []string) {
		id := args[0]
		newName := args[1]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		newProf, err := ctx.ProfileManager.DuplicateProfile(id, newName)
		if err != nil {
			PrintError(err)
			return
		}
		fmt.Printf("Profile '%s' duplicated as '%s' (ID: %s).\n", id, newProf.Name, newProf.ID)
	},
}

var profilesRenameCmd = &cobra.Command{
	Use:   "rename [id] [new-name]",
	Short: "Rename an existing profile",
	Args:  cobra.ExactArgs(2),
	Run: func(cmd *cobra.Command, args []string) {
		id := args[0]
		newName := args[1]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		err = ctx.ProfileManager.RenameProfile(id, newName)
		if err != nil {
			PrintError(err)
			return
		}
		fmt.Printf("Profile '%s' renamed to '%s'.\n", id, newName)
	},
}

var profilesCreateSubCmd = &cobra.Command{
	Use:   "create-sub [parent-id] [name]",
	Short: "Create a sub-profile inheriting from a parent base profile",
	Args:  cobra.ExactArgs(2),
	Run: func(cmd *cobra.Command, args []string) {
		parentID := args[0]
		name := args[1]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		subProf, err := ctx.ProfileManager.CreateSubProfile(parentID, name)
		if err != nil {
			PrintError(err)
			return
		}
		fmt.Printf("Sub-profile '%s' (ID: %s) created extending parent '%s'.\n", subProf.Name, subProf.ID, parentID)
	},
}

var profilesResetOverrideCmd = &cobra.Command{
	Use:   "reset-override [id] [addon-dir]",
	Short: "Reset an addon override in a sub-profile, restoring inheritance from parent",
	Args:  cobra.ExactArgs(2),
	Run: func(cmd *cobra.Command, args []string) {
		id := args[0]
		addonDir := args[1]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		err = ctx.ProfileManager.ResetProfileAddonOverride(id, addonDir)
		if err != nil {
			PrintError(err)
			return
		}
		fmt.Printf("Reset override for addon '%s' in profile '%s'.\n", addonDir, id)
	},
}

var profilesLinkCmd = &cobra.Command{
	Use:   "link",
	Short: "Link a character to a profile",
	Run: func(cmd *cobra.Command, args []string) {
		if linkCharacterKey == "" || linkProfileID == "" {
			PrintError(fmt.Errorf("both --character and --profile flags are required"))
			return
		}

		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		err = ctx.ProfileManager.LinkCharacterToProfile(linkCharacterKey, linkProfileID)
		if err != nil {
			PrintError(err)
			return
		}
		fmt.Printf("Linked character '%s' to profile '%s'.\n", linkCharacterKey, linkProfileID)
	},
}

var profilesUnlinkCmd = &cobra.Command{
	Use:   "unlink",
	Short: "Unlink a character from its profile",
	Run: func(cmd *cobra.Command, args []string) {
		if unlinkCharacterKey == "" {
			PrintError(fmt.Errorf("--character flag is required"))
			return
		}

		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		err = ctx.ProfileManager.UnlinkCharacter(unlinkCharacterKey)
		if err != nil {
			PrintError(err)
			return
		}
		fmt.Printf("Unlinked character '%s'.\n", unlinkCharacterKey)
	},
}

var profilesLinksCmd = &cobra.Command{
	Use:   "links",
	Short: "List all character-to-profile links",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		links, err := ctx.ProfileManager.GetProfileLinks()
		if err != nil {
			PrintError(err)
			return
		}

		if len(links) == 0 {
			fmt.Println("No character profile links found.")
			return
		}

		headers := []string{"CHARACTER", "PROFILE ID"}
		var rows [][]string
		for charKey, pID := range links {
			rows = append(rows, []string{charKey, pID})
		}

		err = Print(links, headers, rows)
		if err != nil {
			PrintError(err)
		}
	},
}

var profilesScopesCmd = &cobra.Command{
	Use:   "scopes",
	Short: "List discovered ESO account and character scopes with their active/hidden status",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		scopes, err := ctx.AddonManager.GetAddonScopes()
		if err != nil {
			PrintError(err)
			return
		}

		if scopesActiveOnly {
			var activeAccounts []domain.AccountScope
			for _, acc := range scopes.Accounts {
				if acc.IsHidden {
					continue
				}
				var activeChars []domain.CharacterScope
				for _, c := range acc.Characters {
					if !c.IsHidden {
						activeChars = append(activeChars, c)
					}
				}
				acc.Characters = activeChars
				activeAccounts = append(activeAccounts, acc)
			}
			var activeCharacters []domain.CharacterScope
			for _, c := range scopes.Characters {
				if !c.IsHidden {
					activeCharacters = append(activeCharacters, c)
				}
			}
			scopes.Accounts = activeAccounts
			scopes.Characters = activeCharacters
		}

		headers := []string{"KEY", "TYPE", "NAME", "SERVER", "ACCOUNT", "CUSTOM", "STATUS"}
		var rows [][]string
		for _, acc := range scopes.Accounts {
			status := "Active"
			if acc.IsHidden {
				status = "Hidden"
			}
			custom := "no"
			if acc.IsCustom {
				custom = "yes"
			}
			rows = append(rows, []string{
				acc.Key,
				"account",
				acc.Name,
				"-",
				acc.Name,
				custom,
				status,
			})
		}
		for _, c := range scopes.Characters {
			status := "Active"
			if c.IsHidden {
				status = "Hidden"
			}
			custom := "no"
			if c.IsCustom {
				custom = "yes"
			}
			accName := c.AccountName
			if accName == "" {
				accName = "-"
			}
			rows = append(rows, []string{
				c.Key,
				"character",
				c.Name,
				c.Server,
				accName,
				custom,
				status,
			})
		}

		if len(rows) == 0 {
			fmt.Fprintln(OutWriter, "No account or character scopes found.")
			return
		}

		if err := Print(scopes, headers, rows); err != nil {
			PrintError(err)
		}
	},
}

var profilesHideScopeCmd = &cobra.Command{
	Use:   "hide-scope [scope-key]",
	Short: "Hide or disable an inactive character or account scope from dropdowns and profile counts",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		scopeKey := args[0]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		if err := ctx.ProfileManager.SetScopeHidden(scopeKey, true); err != nil {
			PrintError(err)
			return
		}
		fmt.Fprintf(OutWriter, "Scope '%s' marked as hidden (inactive).\n", scopeKey)
	},
}

var profilesUnhideScopeCmd = &cobra.Command{
	Use:   "unhide-scope [scope-key]",
	Short: "Restore a previously hidden character or account scope to active status",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		scopeKey := args[0]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		if err := ctx.ProfileManager.SetScopeHidden(scopeKey, false); err != nil {
			PrintError(err)
			return
		}
		fmt.Fprintf(OutWriter, "Scope '%s' restored to active.\n", scopeKey)
	},
}

func init() {
	rootCmd.AddCommand(profilesCmd)
	profilesCmd.AddCommand(profilesListCmd)

	profilesSaveCmd.Flags().StringVarP(&profileScope, "scope", "s", "all", "Scope or profile to capture (all, default, char/account key, or profile:<id>)")
	profilesCmd.AddCommand(profilesSaveCmd)

	profilesApplyCmd.Flags().StringVarP(&profileTargetScope, "target", "t", "all", "Target scope to apply to")
	profilesApplyCmd.Flags().BoolVar(&profileSyncCharacters, "sync-characters", true, "Sync to individual character sections if applying globally/account")
	profilesCmd.AddCommand(profilesApplyCmd)

	profilesCmd.AddCommand(profilesDeleteCmd)
	profilesCmd.AddCommand(profilesDuplicateCmd)
	profilesCmd.AddCommand(profilesRenameCmd)
	profilesCmd.AddCommand(profilesCreateSubCmd)
	profilesCmd.AddCommand(profilesResetOverrideCmd)

	profilesLinkCmd.Flags().StringVar(&linkCharacterKey, "character", "", "Character key (e.g. 'char:NA Megaserver-Karaline')")
	profilesLinkCmd.Flags().StringVarP(&linkProfileID, "profile", "p", "", "Profile ID")
	profilesCmd.AddCommand(profilesLinkCmd)

	profilesUnlinkCmd.Flags().StringVar(&unlinkCharacterKey, "character", "", "Character key (e.g. 'char:NA Megaserver-Karaline')")
	profilesCmd.AddCommand(profilesUnlinkCmd)

	profilesCmd.AddCommand(profilesLinksCmd)

	profilesScopesCmd.Flags().BoolVar(&scopesActiveOnly, "active-only", false, "Only show active (non-hidden) scopes")
	profilesCmd.AddCommand(profilesScopesCmd)
	profilesCmd.AddCommand(profilesHideScopeCmd)
	profilesCmd.AddCommand(profilesUnhideScopeCmd)
}
