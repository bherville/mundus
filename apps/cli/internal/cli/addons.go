package cli

import (
	"fmt"
	"io"
	"os"
	"strings"
	"sync"
	"sync/atomic"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/manager"
	"gitlab.com/bherville/mundus/libs/core/share"

	"github.com/schollz/progressbar/v3"
	"github.com/spf13/cobra"
)

var (
	updateDryRun      bool
	updateProgressBar bool
	updateConcurrency int
	updateForce       bool
	listFilter        string
)

// forceWriter completely masks the underlying os.File from progressbar/v3
// to prevent it from silently turning off inside pseudo-consoles (like VSCode or Git Bash on Windows).
type forceWriter struct {
	io.Writer
}

func init() {
	listCmd.Flags().StringVarP(&listFilter, "filter", "f", "", "Filter installed addons by query or tags (e.g. 'is:lib', 'author:foo')")
	rootCmd.AddCommand(listCmd)
	rootCmd.AddCommand(searchCmd)
	rootCmd.AddCommand(dependentsCmd)
	rootCmd.AddCommand(installCmd)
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
	rootCmd.AddCommand(enableCmd)

	disableCmd.Flags().StringVarP(&addonScope, "scope", "s", "", "Scope (empty/global, account:<name>, char:<key>, or profile:<id>)")
	disableCmd.Flags().BoolVar(&addonSyncCharacters, "sync-characters", true, "Sync to individual characters when disabling globally")
	rootCmd.AddCommand(disableCmd)

	copyScopeCmd.Flags().StringVar(&copyFromScope, "from", "", "Source scope (global, account:<name>, char:<key>, or profile:<id>)")
	copyScopeCmd.Flags().StringVar(&copyToScope, "to", "", "Target scope (global, account:<name>, char:<key>, or profile:<id>)")
	copyScopeCmd.Flags().BoolVar(&copySyncCharacters, "sync-characters", true, "Sync to individual characters if target is global/account")
	_ = copyScopeCmd.MarkFlagRequired("from")
	_ = copyScopeCmd.MarkFlagRequired("to")
	rootCmd.AddCommand(copyScopeCmd)
}

var (
	addonScope          string
	addonSyncCharacters bool
	copyFromScope       string
	copyToScope         string
	copySyncCharacters  bool
)

var enableCmd = &cobra.Command{
	Use:   "enable [addon_dir]",
	Short: "Enable an addon globally or for a specific scope/profile",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		addonDir := args[0]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		err = ctx.AddonManager.SetAddonEnabledForScope(addonDir, true, addonScope, addonSyncCharacters)
		if err != nil {
			PrintError(err)
			return
		}
		scopeDesc := addonScope
		if scopeDesc == "" {
			scopeDesc = "global"
		}
		fmt.Printf("Enabled '%s' for scope '%s'.\n", addonDir, scopeDesc)
	},
}

var disableCmd = &cobra.Command{
	Use:   "disable [addon_dir]",
	Short: "Disable an addon globally or for a specific scope/profile",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		addonDir := args[0]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		err = ctx.AddonManager.SetAddonEnabledForScope(addonDir, false, addonScope, addonSyncCharacters)
		if err != nil {
			PrintError(err)
			return
		}
		scopeDesc := addonScope
		if scopeDesc == "" {
			scopeDesc = "global"
		}
		fmt.Printf("Disabled '%s' for scope '%s'.\n", addonDir, scopeDesc)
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

		if len(addons) == 0 {
			if strings.TrimSpace(filterQuery) != "" {
				fmt.Println("No installed addons matched your filter.")
			} else {
				fmt.Println("No addons installed.")
			}
			return
		}

		headers := []string{"NAME", "VERSION", "STATUS", "AUTHOR", "ID"}
		var rows [][]string
		for _, a := range addons {
			rows = append(rows, []string{
				a.Metadata.Name,
				a.Metadata.Version,
				string(a.Status),
				a.Metadata.Author,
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
