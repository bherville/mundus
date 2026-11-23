package cli

import (
	"fmt"
	"io"
	"os"
	"strings"
	"sync"
	"sync/atomic"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/export"
	"gitlab.com/bherville/mundus/libs/core/manager"
	"gitlab.com/bherville/mundus/libs/core/share"
	"gitlab.com/bherville/mundus/libs/core/tags"

	"github.com/schollz/progressbar/v3"
	"github.com/spf13/cobra"
)

var (
	updateDryRun      bool
	updateProgressBar bool
	updateConcurrency int
	updateForce       bool
	listFilter        string
	listTagFilters    []string
	listUntagged      bool
	tagAddFlags       []string
	tagRemoveFlags    []string
	tagSetFlag        string
	tagClearFlag      bool
	tagSyncProfiles   bool
	exportFormat      string
	exportFile        string
)

// forceWriter completely masks the underlying os.File from progressbar/v3
// to prevent it from silently turning off inside pseudo-consoles (like VSCode or Git Bash on Windows).
type forceWriter struct {
	io.Writer
}

func init() {
	listCmd.Flags().StringVarP(&listFilter, "filter", "f", "", "Filter installed addons by query or tags (e.g. 'is:lib', 'author:foo', 'tag:essential')")
	listCmd.Flags().StringArrayVar(&listTagFilters, "tag", nil, "Filter installed addons matching tag (repeatable, AND filter)")
	listCmd.Flags().BoolVar(&listUntagged, "untagged", false, "Only show installed addons without user-assigned tags")
	rootCmd.AddCommand(listCmd)
	rootCmd.AddCommand(searchCmd)
	rootCmd.AddCommand(dependentsCmd)
	rootCmd.AddCommand(installCmd)

	tagCmd.Flags().StringArrayVar(&tagAddFlags, "add", nil, "Tag to add to the addon (repeatable)")
	tagCmd.Flags().StringArrayVar(&tagRemoveFlags, "remove", nil, "Tag to remove from the addon (repeatable)")
	tagCmd.Flags().StringVar(&tagSetFlag, "set", "", "Replace user tags with a comma-separated list")
	tagCmd.Flags().BoolVar(&tagClearFlag, "clear", false, "Clear all user-assigned tags on the addon")
	tagCmd.Flags().BoolVar(&tagSyncProfiles, "sync-profiles", false, "Sync profiles whose addon tag rules match this addon")
	rootCmd.AddCommand(tagCmd)
	updateCmd.Flags().BoolVarP(&updateDryRun, "dry-run", "d", false, "List addons needing an update without installing them")
	updateCmd.Flags().BoolVarP(&updateProgressBar, "progress-bar", "p", true, "Show progress bar during updates")
	updateCmd.Flags().IntVarP(&updateConcurrency, "concurrency", "C", 3, "Number of concurrent addon installations")
	updateCmd.Flags().BoolVarP(&updateForce, "force", "f", false, "Force metadata recache")
	rootCmd.AddCommand(updateCmd)
	autolinkCmd.Flags().IntVarP(&autolinkConcurrency, "concurrency", "C", 3, "Number of concurrent addon queries")
	rootCmd.AddCommand(autolinkCmd)

	shareCmd.Flags().BoolVarP(&shareAll, "all", "a", false, "Share all installed addons")
	shareCmd.Flags().BoolVarP(&shareRaw, "raw", "r", false, "Output raw mundus:// URI instead of web link")
	rootCmd.AddCommand(shareCmd)
	rootCmd.AddCommand(unlinkCmd)

	importLinkCmd.Flags().BoolVarP(&importLinkYes, "yes", "y", false, "Automatically confirm installation without prompting")
	rootCmd.AddCommand(importLinkCmd)

	enableCmd.Flags().StringVarP(&addonScope, "scope", "s", "", "Scope (empty/global, account:<name>, char:<key>, or profile:<id>)")
	enableCmd.Flags().BoolVar(&addonSyncCharacters, "sync-characters", true, "Sync to individual characters when enabling globally")
	enableCmd.Flags().StringVar(&addonTagFlag, "tag", "", "Enable all installed addons matching this tag in the target scope")
	rootCmd.AddCommand(enableCmd)

	disableCmd.Flags().StringVarP(&addonScope, "scope", "s", "", "Scope (empty/global, account:<name>, char:<key>, or profile:<id>)")
	disableCmd.Flags().BoolVar(&addonSyncCharacters, "sync-characters", true, "Sync to individual characters when disabling globally")
	disableCmd.Flags().StringVar(&addonTagFlag, "tag", "", "Disable all installed addons matching this tag in the target scope")
	rootCmd.AddCommand(disableCmd)

	copyScopeCmd.Flags().StringVar(&copyFromScope, "from", "", "Source scope (global, account:<name>, char:<key>, or profile:<id>)")
	copyScopeCmd.Flags().StringVar(&copyToScope, "to", "", "Target scope (global, account:<name>, char:<key>, or profile:<id>)")
	copyScopeCmd.Flags().BoolVar(&copySyncCharacters, "sync-characters", true, "Sync to individual characters if target is global/account")
	_ = copyScopeCmd.MarkFlagRequired("from")
	_ = copyScopeCmd.MarkFlagRequired("to")
	rootCmd.AddCommand(copyScopeCmd)

	exportCmd.Flags().StringVarP(&exportFormat, "format", "F", "json", "Export format: 'json', 'csv', or 'markdown' (aliases: 'md', 'ai-markdown')")
	exportCmd.Flags().StringVarP(&exportFile, "file", "f", "", "File path to save the export (writes to stdout if omitted)")
	rootCmd.AddCommand(exportCmd)
}

var (
	addonScope          string
	addonSyncCharacters bool
	addonTagFlag        string
	copyFromScope       string
	copyToScope         string
	copySyncCharacters  bool
)

var enableCmd = &cobra.Command{
	Use:   "enable [addon_dir]",
	Short: "Enable an addon (or all addons matching --tag) globally or for a specific scope/profile",
	Args:  cobra.MaximumNArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		scopeDesc := addonScope
		if scopeDesc == "" {
			scopeDesc = "global"
		}

		if addonTagFlag != "" {
			if len(args) > 0 {
				PrintError(fmt.Errorf("cannot specify both an addon folder and --tag"))
				return
			}
			affected, err := ctx.AddonManager.SetAddonsEnabledByTagForScope(addonTagFlag, true, addonScope, addonSyncCharacters)
			if err != nil {
				PrintError(err)
				return
			}
			fmt.Fprintf(OutWriter, "Enabled %d addon(s) matching tag '%s' for scope '%s'.\n", len(affected), addonTagFlag, scopeDesc)
			return
		}

		if len(args) == 0 {
			PrintError(fmt.Errorf("specify an addon folder or --tag"))
			return
		}
		addonDir := args[0]

		err = ctx.AddonManager.SetAddonEnabledForScope(addonDir, true, addonScope, addonSyncCharacters)
		if err != nil {
			PrintError(err)
			return
		}
		fmt.Printf("Enabled '%s' for scope '%s'.\n", addonDir, scopeDesc)
	},
}

var disableCmd = &cobra.Command{
	Use:   "disable [addon_dir]",
	Short: "Disable an addon (or all addons matching --tag) globally or for a specific scope/profile",
	Args:  cobra.MaximumNArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		scopeDesc := addonScope
		if scopeDesc == "" {
			scopeDesc = "global"
		}

		if addonTagFlag != "" {
			if len(args) > 0 {
				PrintError(fmt.Errorf("cannot specify both an addon folder and --tag"))
				return
			}
			affected, err := ctx.AddonManager.SetAddonsEnabledByTagForScope(addonTagFlag, false, addonScope, addonSyncCharacters)
			if err != nil {
				PrintError(err)
				return
			}
			fmt.Fprintf(OutWriter, "Disabled %d addon(s) matching tag '%s' for scope '%s'.\n", len(affected), addonTagFlag, scopeDesc)
			return
		}

		if len(args) == 0 {
			PrintError(fmt.Errorf("specify an addon folder or --tag"))
			return
		}
		addonDir := args[0]

		err = ctx.AddonManager.SetAddonEnabledForScope(addonDir, false, addonScope, addonSyncCharacters)
		if err != nil {
			PrintError(err)
			return
		}
		fmt.Printf("Disabled '%s' for scope '%s'.\n", addonDir, scopeDesc)
	},
}

var tagCmd = &cobra.Command{
	Use:   "tag <addon_or_folder>",
	Short: "Add, remove, set, or clear user-assigned tags on an installed addon",
	Args:  cobra.ExactArgs(1),
	RunE: func(cmd *cobra.Command, args []string) error {
		setChanged := cmd.Flags().Changed("set")
		if len(tagAddFlags) == 0 && len(tagRemoveFlags) == 0 && !setChanged && !tagClearFlag {
			err := fmt.Errorf("specify at least one of --add, --remove, --set, or --clear")
			PrintError(err)
			return err
		}

		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return err
		}

		installed, err := ctx.AddonManager.ListInstalled()
		if err != nil {
			PrintError(err)
			return err
		}
		needle := strings.TrimSpace(args[0])
		var currentTags []string
		for _, a := range installed {
			folder := a.InstalledPath
			if idx := strings.LastIndexAny(folder, `/\`); idx != -1 {
				folder = folder[idx+1:]
			}
			if strings.EqualFold(folder, needle) ||
				(a.Metadata.ID != "" && strings.EqualFold(a.Metadata.ID, needle)) ||
				strings.EqualFold(a.Metadata.Name, needle) {
				currentTags = a.Tags
				break
			}
		}

		nextTags, err := applyTagMutations(currentTags, tagAddFlags, tagRemoveFlags, tagSetFlag, setChanged, tagClearFlag)
		if err != nil {
			PrintError(err)
			return err
		}

		res, err := ctx.AddonManager.SetAddonTags(args[0], nextTags, tagSyncProfiles)
		if err != nil {
			PrintError(err)
			return err
		}

		userCol := "-"
		if len(res.Tags) > 0 {
			userCol = strings.Join(res.Tags, ", ")
		}
		srcCol := "-"
		if len(res.SourceTags) > 0 {
			srcCol = strings.Join(res.SourceTags, ", ")
		}
		profCol := "-"
		if len(res.AffectedProfiles) > 0 {
			profCol = fmt.Sprintf("%d affected (%d synced)", len(res.AffectedProfiles), len(res.SyncedProfiles))
		}

		headers := []string{"ADDON", "TAGS", "SOURCE TAGS", "PROFILES"}
		rows := [][]string{{res.AddonFolder, userCol, srcCol, profCol}}
		return Print(res, headers, rows)
	},
}

var copyScopeCmd = &cobra.Command{
	Use:   "copy-scope",
	Short: "Copy addon enabled/disabled settings from one scope/profile to another",
	Run: func(cmd *cobra.Command, args []string) {
		if copyFromScope == "" || copyToScope == "" {
			PrintError(fmt.Errorf("both --from and --to flags are required"))
			return
		}

		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		err = ctx.AddonManager.CopyScopeSettings(copyFromScope, copyToScope, copySyncCharacters)
		if err != nil {
			PrintError(err)
			return
		}
		fmt.Printf("Successfully copied addon settings from '%s' to '%s'.\n", copyFromScope, copyToScope)
	},
}

var (
	shareAll      bool
	shareRaw      bool
	importLinkYes bool
)

var shareCmd = &cobra.Command{
	Use:   "share [id_or_url]",
	Short: "Generate share link for an addon or all installed addons",
	Run: func(cmd *cobra.Command, args []string) {
		if shareAll {
			ctx, err := InitContext()
			if err != nil {
				PrintError(err)
				return
			}
			installed, err := ctx.AddonManager.ListInstalled()
			if err != nil {
				PrintError(fmt.Errorf("failed to list installed addons: %w", err))
				return
			}
			ids, skipped := share.FilterShareableAddons(installed)
			if len(ids) == 0 {
				PrintError(fmt.Errorf("no shareable managed addons found"))
				return
			}
			if shareRaw {
				link, err := share.BuildListURI(ids)
				if err != nil {
					PrintError(err)
					return
				}
				fmt.Println(link)
			} else {
				link, err := share.BuildListWebLink("", ids)
				if err != nil {
					PrintError(err)
					return
				}
				fmt.Println(link)
			}
			if skipped > 0 {
				fmt.Fprintf(os.Stderr, "Note: %d unmanaged addon(s) were excluded from the share link.\n", skipped)
			}
			return
		}

		if len(args) == 0 {
			PrintError(fmt.Errorf("please provide an addon ID or use --all to share your installed addon list"))
			return
		}

		id := manager.ParseAddonID(args[0])
		if id == "" {
			PrintError(fmt.Errorf("invalid addon ID: %s", args[0]))
			return
		}

		if shareRaw {
			link, err := share.BuildAddonURI(id)
			if err != nil {
				PrintError(err)
				return
			}
			fmt.Println(link)
		} else {
			link, err := share.BuildAddonWebLink("", id)
			if err != nil {
				PrintError(err)
				return
			}
			fmt.Println(link)
		}
	},
}

var importLinkCmd = &cobra.Command{
	Use:   "import-link <url_or_uri>",
	Short: "Import addon(s) from a share link or mundus:// URI",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		payload, err := share.Parse(args[0])
		if err != nil {
			PrintError(fmt.Errorf("failed to parse share link: %w", err))
			return
		}

		var idsToInstall []string
		if payload.Kind == share.KindSingleAddon {
			idsToInstall = []string{payload.AddonID}
		} else {
			idsToInstall = payload.AddonIDs
		}

		if len(idsToInstall) == 0 {
			PrintError(fmt.Errorf("no addons found in the share link"))
			return
		}

		fmt.Printf("Found %d addon(s) to install:\n", len(idsToInstall))
		for _, id := range idsToInstall {
			fmt.Printf("  - %s\n", id)
		}

		if !importLinkYes {
			fmt.Printf("\nDo you want to proceed with installing %d addon(s)? [y/N]: ", len(idsToInstall))
			var response string
			fmt.Scanln(&response)
			resp := strings.ToLower(strings.TrimSpace(response))
			if resp != "y" && resp != "yes" {
				fmt.Println("Import cancelled.")
				return
			}
		}

		successCount := 0
		for _, id := range idsToInstall {
			fmt.Printf("Installing %s...\n", id)
			meta, err := ctx.AddonManager.Install(id)
			if err != nil {
				fmt.Fprintf(os.Stderr, "Failed to install %s: %v\n", id, err)
			} else {
				fmt.Printf("✓ Installed %s (%s)\n", meta.Name, meta.Version)
				successCount++
			}
		}

		fmt.Printf("\nFinished: %d of %d addons installed successfully.\n", successCount, len(idsToInstall))
	},
}

var autolinkConcurrency int

var autolinkCmd = &cobra.Command{
	Use:   "autolink",
	Short: "Auto-link unmanaged addons",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		fmt.Println("Starting Auto-Link process...")
		resolved, err := ctx.AddonManager.AutoLinkUnmanaged(cmd.Context(), autolinkConcurrency, 1000, func(progress string) {
			fmt.Println(progress)
		})

		if err != nil && err.Error() != "cancelled" {
			PrintError(err)
			return
		}

		if resolved > 0 {
			fmt.Printf("Successfully linked %d addons.\n", resolved)
		} else {
			fmt.Println("No unmanaged addons found or matched.")
		}
	},
}

var listCmd = &cobra.Command{
	Use:   "list [query]",
	Short: "List all installed addons (optional query or --filter flag)",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		filterQuery := listFilter
		if len(args) > 0 {
			argQuery := strings.Join(args, " ")
			if filterQuery != "" {
				filterQuery = filterQuery + " " + argQuery
			} else {
				filterQuery = argQuery
			}
		}

		normTags, tErr := tags.NormalizeTags(listTagFilters)
		if tErr != nil {
			PrintError(tErr)
			return
		}

		var addons []domain.Addon
		if strings.TrimSpace(filterQuery) != "" {
			addons, err = ctx.AddonManager.SearchInstalled(filterQuery)
		} else {
			addons, err = ctx.AddonManager.ListInstalled()
		}
		if err != nil {
			PrintError(err)
			return
		}

		if len(normTags) > 0 || listUntagged {
			filtered := make([]domain.Addon, 0, len(addons))
			for _, a := range addons {
				if listUntagged && len(a.Tags) > 0 {
					continue
				}
				if len(normTags) > 0 {
					eff := tags.MergeTags(a.SourceTags, a.Tags)
					if !tags.MatchesTagRule(eff, normTags, tags.MatchModeAll) {
						continue
					}
				}
				filtered = append(filtered, a)
			}
			addons = filtered
		}

		if len(addons) == 0 {
			if strings.TrimSpace(filterQuery) != "" || len(normTags) > 0 || listUntagged {
				fmt.Println("No installed addons matched your filter.")
			} else {
				fmt.Println("No addons installed.")
			}
			return
		}

		headers := []string{"NAME", "VERSION", "STATUS", "AUTHOR", "TAGS", "ID"}
		var rows [][]string
		for _, a := range addons {
			allTags := tags.MergeTags(a.Tags, a.SourceTags)
			tagCol := "-"
			if len(allTags) > 0 {
				tagCol = strings.Join(allTags, ", ")
			}
			rows = append(rows, []string{
				a.Metadata.Name,
				a.Metadata.Version,
				string(a.Status),
				a.Metadata.Author,
				tagCol,
				a.Metadata.ID,
			})
		}

		err = Print(addons, headers, rows)
		if err != nil {
			PrintError(err)
		}
	},
}

var searchCmd = &cobra.Command{
	Use:   "search [query]",
	Short: "Search for an addon",
	Args:  cobra.MinimumNArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		query := strings.Join(args, " ")
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		results, err := ctx.AddonManager.Search(query, domain.ProviderInfo{})
		if err != nil {
			PrintError(err)
			return
		}

		if len(results) == 0 {
			fmt.Println("No addons found matching query.")
			return
		}

		headers := []string{"ID", "NAME", "VERSION", "AUTHOR"}
		var rows [][]string
		for _, r := range results {
			rows = append(rows, []string{
				r.ID,
				r.Name,
				r.Version,
				r.Author,
			})
		}

		err = Print(results, headers, rows)
		if err != nil {
			PrintError(err)
		}
	},
}

var dependentsCmd = &cobra.Command{
	Use:     "dependents [library-name]",
	Aliases: []string{"dependent", "deps-by", "used-by"},
	Short:   "List addons that depend on a specific library",
	Args:    cobra.MinimumNArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		libraryName := args[0]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		dependents, err := ctx.AddonManager.GetDependents(libraryName)
		if err != nil {
			PrintError(err)
			return
		}

		if len(dependents) == 0 {
			fmt.Printf("No addons found depending on '%s'.\n", libraryName)
			return
		}

		headers := []string{"NAME", "VERSION", "STATUS", "AUTHOR", "ID"}
		var rows [][]string
		for _, a := range dependents {
			rows = append(rows, []string{
				a.Metadata.Name,
				a.Metadata.Version,
				string(a.Status),
				a.Metadata.Author,
				a.Metadata.ID,
			})
		}

		err = Print(dependents, headers, rows)
		if err != nil {
			PrintError(err)
		}
	},
}

var installCmd = &cobra.Command{
	Use:   "install [id_or_url]",
	Short: "Install an addon by ID or URL",
	Args:  cobra.MinimumNArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		idOrUrl := args[0]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		id := manager.ParseAddonID(idOrUrl)
		if id == "" {
			PrintError(fmt.Errorf("invalid addon URL or ID: %s", idOrUrl))
			return
		}

		fmt.Printf("Installing addon ID %s...\n", id)
		metadata, err := ctx.AddonManager.Install(id)
		if err != nil {
			PrintError(err)
			return
		}

		fmt.Printf("Successfully installed %s (v%s)\n", metadata.Name, metadata.Version)
	},
}

var updateCmd = &cobra.Command{
	Use:   "update",
	Short: "Check for updates and install them",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		if updateForce {
			ctx.AddonManager.ClearCache()
		}

		installed, err := ctx.AddonManager.ListInstalled()
		if err != nil {
			PrintError(err)
			return
		}

		var checkBar *progressbar.ProgressBar
		if updateProgressBar {
			checkBar = progressbar.NewOptions(len(installed),
				progressbar.OptionSetDescription("Checking for updates"),
				progressbar.OptionSetWriter(&forceWriter{os.Stderr}),
				progressbar.OptionShowCount(),
				progressbar.OptionFullWidth(),
				progressbar.OptionSetRenderBlankState(true),
				progressbar.OptionUseANSICodes(true),
			)
		} else {
			fmt.Println("Checking for updates...")
		}

		var updates []domain.AddonMetadata
		
		// Ensure concurrency is at least 1
		if updateConcurrency < 1 {
			updateConcurrency = 1
		}

		// Filter unmanaged/ignored addons
		var toCheck []domain.Addon
		for _, addon := range installed {
			if addon.Status == "Unmanaged" || addon.Metadata.ID == "" {
				continue
			}
			toCheck = append(toCheck, addon)
		}

		addonChan := make(chan domain.Addon, len(toCheck))
		for _, addon := range toCheck {
			addonChan <- addon
		}
		close(addonChan)

		numWorkers := updateConcurrency
		if numWorkers > len(toCheck) {
			numWorkers = len(toCheck)
		}

		var checkWg sync.WaitGroup
		var updatesMu sync.Mutex
		var checkedCount int32

		for w := 0; w < numWorkers; w++ {
			checkWg.Add(1)
			go func() {
				defer checkWg.Done()
				for addon := range addonChan {
					update, err := ctx.AddonManager.CheckUpdateForAddon(addon)
					curr := atomic.AddInt32(&checkedCount, 1)

					if updateProgressBar && checkBar != nil {
						checkBar.Describe(fmt.Sprintf("Checking %s...", addon.Metadata.Name))
						checkBar.Set(int(curr))
					}

					if err == nil && update != nil {
						updatesMu.Lock()
						updates = append(updates, *update)
						updatesMu.Unlock()
					}

					if curr < int32(len(toCheck)) {
						// Removed sleep due to new instantaneous API caching
					}
				}
			}()
		}

		checkWg.Wait()
		
		if updateProgressBar && checkBar != nil {
			checkBar.Finish()
			fmt.Println()
		}


		if len(updates) == 0 {
			fmt.Println("All addons are up to date.")
			return
		}

		if updateDryRun {
			headers := []string{"NAME", "AVAILABLE VERSION", "ID"}
			var rows [][]string
			for _, u := range updates {
				rows = append(rows, []string{
					u.Name,
					u.Version,
					u.ID,
				})
			}

			err = Print(updates, headers, rows)
			if err != nil {
				PrintError(err)
			}
			return
		}

		fmt.Printf("Found %d updates. Installing...\n", len(updates))
		
		var bar *progressbar.ProgressBar
		if updateProgressBar {
			bar = progressbar.NewOptions(len(updates),
				progressbar.OptionSetDescription("Updating addons"),
				progressbar.OptionSetWriter(&forceWriter{os.Stderr}),
				progressbar.OptionShowCount(),
				progressbar.OptionFullWidth(),
				progressbar.OptionSetRenderBlankState(true),
				progressbar.OptionUseANSICodes(true),
			)
		}

		var wg sync.WaitGroup
		var mu sync.Mutex // Protects non-progressbar printing
		
		// Ensure concurrency is at least 1
		if updateConcurrency < 1 {
			updateConcurrency = 1
		}
		sem := make(chan struct{}, updateConcurrency)

		for _, u := range updates {
			wg.Add(1)
			addon := u // Capture for goroutine safety
			go func() {
				defer wg.Done()
				sem <- struct{}{}        // Acquire token
				defer func() { <-sem }() // Release token

				if !updateProgressBar {
					mu.Lock()
					fmt.Printf("Updating %s to v%s...\n", addon.Name, addon.Version)
					mu.Unlock()
				}
				
				_, err := ctx.AddonManager.Install(addon.ID)
				
				if updateProgressBar {
					bar.Add(1)
				} else {
					mu.Lock()
					if err != nil {
						fmt.Printf("Failed to update %s: %v\n", addon.Name, err)
					} else {
						fmt.Printf("Successfully updated %s.\n", addon.Name)
					}
					mu.Unlock()
				}
			}()
		}

		wg.Wait()
		
		if !updateProgressBar {
			fmt.Println("Update process complete.")
		} else {
			fmt.Println() // Add a newline after the progress bar finishes
		}
	},
}

var unlinkCmd = &cobra.Command{
	Use:   "unlink <addon_or_folder>",
	Short: "Unlink a managed addon back to unmanaged status",
	Long:  "Removes the mundus.json metadata link from an installed addon directory, restoring it to an unmanaged local addon.",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		target := args[0]
		err = ctx.AddonManager.UnlinkAddon(target)
		if err != nil {
			PrintError(fmt.Errorf("failed to unlink addon: %w", err))
			return
		}

		res := struct {
			Target  string `json:"target"`
			Status  string `json:"status"`
			Message string `json:"message"`
		}{
			Target:  target,
			Status:  "unlinked",
			Message: fmt.Sprintf("Successfully unlinked '%s'. It is now unmanaged.", target),
		}

		headers := []string{"Target", "Status", "Message"}
		rows := [][]string{
			{res.Target, res.Status, res.Message},
		}

		Print(res, headers, rows)
	},
}

var exportCmd = &cobra.Command{
	Use:   "export",
	Short: "Export installed addons as JSON, CSV, or an AI Summary Markdown document",
	Long:  "Exports your installed addons list in full JSON, CSV, or a compact, token-efficient AI Summary Markdown format.",
	Run: func(cmd *cobra.Command, args []string) {
		exporter, err := export.GetExporter(exportFormat)
		if err != nil {
			PrintError(err)
			return
		}

		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		addons, err := ctx.AddonManager.ListInstalled()
		if err != nil {
			PrintError(fmt.Errorf("failed to list installed addons: %w", err))
			return
		}

		data, err := exporter.Export(addons)
		if err != nil {
			PrintError(fmt.Errorf("failed to export addons: %w", err))
			return
		}

		if exportFile != "" {
			if err := os.WriteFile(exportFile, data, 0644); err != nil {
				PrintError(fmt.Errorf("failed to write export file: %w", err))
				return
			}
			fmt.Fprintf(OutWriter, "Addons exported (%s) to: %s\n", exporter.Format(), exportFile)
			return
		}

		out := string(data)
		if !strings.HasSuffix(out, "\n") {
			out += "\n"
		}
		fmt.Fprint(OutWriter, out)
	},
}
