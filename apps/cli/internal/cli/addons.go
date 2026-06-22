package cli

import (
	"fmt"
	"io"
	"os"
	"regexp"
	"sync"
	"sync/atomic"

	"gitlab.com/bherville/mundus/libs/core/domain"

	"github.com/schollz/progressbar/v3"
	"github.com/spf13/cobra"
)

var (
	updateDryRun      bool
	updateProgressBar bool
	updateConcurrency int
	updateForce       bool
)

// forceWriter completely masks the underlying os.File from progressbar/v3
// to prevent it from silently turning off inside pseudo-consoles (like VSCode or Git Bash on Windows).
type forceWriter struct {
	io.Writer
}

func init() {
	rootCmd.AddCommand(listCmd)
	rootCmd.AddCommand(searchCmd)
	rootCmd.AddCommand(dependentsCmd)
	rootCmd.AddCommand(installCmd)
	updateCmd.Flags().BoolVarP(&updateDryRun, "dry-run", "d", false, "List addons needing an update without installing them")
	updateCmd.Flags().BoolVarP(&updateProgressBar, "progress-bar", "p", true, "Show progress bar during updates")
	updateCmd.Flags().IntVarP(&updateConcurrency, "concurrency", "c", 3, "Number of concurrent addon installations")
	updateCmd.Flags().BoolVarP(&updateForce, "force", "f", false, "Force metadata recache")
	rootCmd.AddCommand(updateCmd)
	autolinkCmd.Flags().IntVarP(&autolinkConcurrency, "concurrency", "c", 3, "Number of concurrent addon queries")
	rootCmd.AddCommand(autolinkCmd)
}

var autolinkConcurrency int

var autolinkCmd = &cobra.Command{
	Use:   "autolink",
	Short: "Auto-link unmanaged addons to ESOUI",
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
	Use:   "list",
	Short: "List all installed addons",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		addons, err := ctx.AddonManager.ListInstalled()
		if err != nil {
			PrintError(err)
			return
		}

		if len(addons) == 0 {
			fmt.Println("No addons installed.")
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
	Short: "Search for an addon on ESOUI",
	Args:  cobra.MinimumNArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		query := args[0]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		results, err := ctx.AddonManager.Search(query)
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
	Short: "Install an addon by ESOUI ID or URL",
	Args:  cobra.MinimumNArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		idOrUrl := args[0]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		id := extractIDFromURL(idOrUrl)
		if id == "" {
			PrintError(fmt.Errorf("invalid ESOUI URL or ID: %s", idOrUrl))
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

// extractIDFromURL is a helper to pull the ESOUI ID out of a URL or raw ID string.
func extractIDFromURL(url string) string {
	if match := regexp.MustCompile(`^\d+$`).FindString(url); match != "" {
		return match
	}
	match := regexp.MustCompile(`info(\d+)`).FindStringSubmatch(url)
	if len(match) > 1 {
		return match[1]
	}
	match = regexp.MustCompile(`fileid=(\d+)`).FindStringSubmatch(url)
	if len(match) > 1 {
		return match[1]
	}
	return ""
}
