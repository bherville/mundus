package cli

import (
	"context"
	"fmt"
	"strings"

	"github.com/spf13/cobra"
	"gitlab.com/bherville/mundus/libs/esovendors"
)

// VendorsCmd creates the `vendors` command suite.
func VendorsCmd() *cobra.Command {
	cmd := &cobra.Command{
		Use:     "vendors",
		Aliases: []string{"vendor", "reset", "resets"},
		Short:   "Track Elder Scrolls Online weekly vendor reset schedules and rotating stock",
		Long: `Track weekly rotating vendor inventories and reset schedules for:
  • Adhazabi Aba-daro (The Golden Vendor in Cyrodiil)
  • Dalvin Lindres (The Golden's Assistant in Cyrodiil)
  • Zanil Theran (Luxury Furnisher in Coldharbour / Craglorn)
  • Filer Ool (Infinite Archive in Apocrypha)
  • Tel Var Equipment Merchant (Imperial City Sewers)
  • Chronicler Firandil (Script Merchant in The Scholarium)

All network requests are governed by Mundus Privacy Controls (weekly_vendors).`,
	}

	cmd.AddCommand(vendorsListCmd())
	cmd.AddCommand(vendorsStatusCmd())
	cmd.AddCommand(vendorsHistoryCmd())
	cmd.AddCommand(vendorsWatchCmd())
	cmd.AddCommand(vendorsOwnCmd())
	cmd.AddCommand(vendorsUnownCmd())
	cmd.AddCommand(vendorsExportAdvisorCmd())

	return cmd
}

func vendorsListCmd() *cobra.Command {
	var (
		vendorID    string
		currency    string
		query       string
		refresh     bool
		unownedOnly bool
	)

	cmd := &cobra.Command{
		Use:   "list",
		Short: "List current items for rotating weekly vendors",
		RunE: func(cmd *cobra.Command, args []string) error {
			cliCtx, err := InitContext()
			if err != nil {
				return err
			}

			resp, err := cliCtx.VendorManager.GetWeeklyVendors(context.Background(), refresh)
			if err != nil && resp == nil {
				PrintError(err)
				return err
			}

			var rows [][]string
			var rawItems []map[string]interface{}

			for _, card := range resp.Vendors {
				if vendorID != "" && string(card.Metadata.ID) != vendorID {
					continue
				}

				if card.Rotation == nil || len(card.Rotation.Items) == 0 {
					continue
				}

				for _, item := range card.Rotation.Items {
					// Unowned filter
					if unownedOnly && item.Ownership != nil && item.Ownership.Status != "unowned" {
						continue
					}

					// Currency filter
					if currency != "" {
						matchedCurr := false
						for _, p := range item.Prices {
							if strings.EqualFold(string(p.Currency), currency) {
								matchedCurr = true
								break
							}
						}
						if !matchedCurr {
							continue
						}
					}

					// Query filter
					if query != "" {
						q := strings.ToLower(query)
						if !strings.Contains(strings.ToLower(item.Name), q) &&
							!strings.Contains(strings.ToLower(item.SetName), q) &&
							!strings.Contains(strings.ToLower(item.Category), q) &&
							!strings.Contains(strings.ToLower(card.Metadata.Name), q) {
							continue
						}
					}

					var priceStrs []string
					for _, p := range item.Prices {
						priceStrs = append(priceStrs, fmt.Sprintf("%d %s", p.Amount, formatCurrency(p.Currency)))
					}

					displayPrefix := ""
					if item.IsWatched {
						displayPrefix += "★ "
					}
					if item.IsNewToVendor {
						displayPrefix += "[Debut] "
					} else if item.IsNewInEso {
						displayPrefix += "[New] "
					}

					ownershipStr := "Unowned"
					if item.Ownership != nil && item.Ownership.Status != "" {
						ownershipStr = strings.Title(item.Ownership.Status)
					}

					rows = append(rows, []string{
						card.Metadata.Name,
						displayPrefix + item.Name,
						item.Category,
						strings.Join(priceStrs, " / "),
						ownershipStr,
						card.Status.FormattedDuration,
					})

					rawItems = append(rawItems, map[string]interface{}{
						"vendor":           card.Metadata.Name,
						"vendor_id":        card.Metadata.ID,
						"item":             item.Name,
						"category":         item.Category,
						"prices":           item.Prices,
						"is_watched":       item.IsWatched,
						"is_new_to_vendor": item.IsNewToVendor,
						"is_new_in_eso":    item.IsNewInEso,
						"ownership":        item.Ownership,
						"time_left":        card.Status.FormattedDuration,
					})
				}
			}

			if len(rows) == 0 {
				if err != nil {
					PrintError(err)
					return err
				}
				fmt.Fprintln(OutWriter, "No matching vendor items currently found.")
				return nil
			}

			headers := []string{"Vendor", "Item", "Category", "Price", "Ownership", "Time Left"}
			return Print(rawItems, headers, rows)
		},
	}

	cmd.Flags().StringVarP(&vendorID, "vendor", "V", "", "Filter by vendor ID (golden_vendor, golden_assistant, luxury_furnisher, filer_ool, tel_var_merchant, script_vendor)")
	cmd.Flags().StringVarP(&currency, "currency", "C", "", "Filter by currency (gold, alliance_points, tel_var, archival_fortunes)")
	cmd.Flags().StringVarP(&query, "query", "q", "", "Search item name or set name")
	cmd.Flags().BoolVarP(&refresh, "refresh", "r", false, "Bypass local cache and query remote vendor endpoint")
	cmd.Flags().BoolVarP(&unownedOnly, "unowned-only", "u", false, "Filter to unowned items only")

	return cmd
}

func vendorsStatusCmd() *cobra.Command {
	cmd := &cobra.Command{
		Use:   "status",
		Short: "Show vendor active state and reset countdowns (works offline)",
		RunE: func(cmd *cobra.Command, args []string) error {
			cliCtx, err := InitContext()
			if err != nil {
				return err
			}

			resp, _ := cliCtx.VendorManager.GetWeeklyVendors(context.Background(), false)
			if resp == nil {
				return fmt.Errorf("unable to compute vendor schedule")
			}

			headers := []string{"Vendor", "Zone / Location", "Schedule", "Status", "Next Reset"}
			var rows [][]string
			var rawData []map[string]interface{}

			for _, card := range resp.Vendors {
				statusStr := "Active"
				if !card.Status.IsActive {
					statusStr = "Inactive"
				}

				rows = append(rows, []string{
					fmt.Sprintf("%s (%s)", card.Metadata.Name, card.Metadata.Title),
					fmt.Sprintf("%s (%s)", card.Metadata.Zone, card.Metadata.Location),
					string(card.Metadata.Schedule),
					statusStr,
					card.Status.FormattedDuration,
				})

				rawData = append(rawData, map[string]interface{}{
					"id":         card.Metadata.ID,
					"name":       card.Metadata.Name,
					"location":   card.Metadata.Location,
					"zone":       card.Metadata.Zone,
					"schedule":   card.Metadata.Schedule,
					"is_active":  card.Status.IsActive,
					"next_reset": card.Status.FormattedDuration,
				})
			}

			return Print(rawData, headers, rows)
		},
	}

	return cmd
}

func vendorsHistoryCmd() *cobra.Command {
	var page int

	cmd := &cobra.Command{
		Use:   "history <vendor-id>",
		Short: "View historical inventory rotations for a vendor",
		Args:  cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cliCtx, err := InitContext()
			if err != nil {
				return err
			}

			vendorID := esovendors.VendorID(args[0])
			history, err := cliCtx.VendorManager.GetVendorHistory(context.Background(), vendorID, page)
			if err != nil {
				PrintError(err)
				return err
			}

			if len(history) == 0 {
				fmt.Fprintln(OutWriter, "No historical rotations found for vendor.")
				return nil
			}

			headers := []string{"Cycle", "Start Date", "Items Included"}
			var rows [][]string
			var rawData []map[string]interface{}

			for _, rot := range history {
				var itemNames []string
				for _, it := range rot.Items {
					itemNames = append(itemNames, it.Name)
				}
				summary := strings.Join(itemNames, ", ")
				if len(summary) > 60 {
					summary = summary[:57] + "..."
				}

				rows = append(rows, []string{
					rot.RotationID,
					rot.StartTime.UTC().Format("2006-01-02"),
					summary,
				})

				rawData = append(rawData, map[string]interface{}{
					"rotation_id": rot.RotationID,
					"start_time":  rot.StartTime,
					"end_time":    rot.EndTime,
					"items":       rot.Items,
				})
			}

			return Print(rawData, headers, rows)
		},
	}

	cmd.Flags().IntVarP(&page, "page", "p", 1, "Page number")
	return cmd
}

func vendorsWatchCmd() *cobra.Command {
	watchCmd := &cobra.Command{
		Use:   "watch",
		Short: "Manage items on your weekly vendor watchlist",
	}

	// list
	watchCmd.AddCommand(&cobra.Command{
		Use:   "list",
		Short: "List all items on your weekly vendor watchlist",
		RunE: func(cmd *cobra.Command, args []string) error {
			cliCtx, err := InitContext()
			if err != nil {
				return err
			}

			watchlist, err := cliCtx.VendorManager.GetWatchlist()
			if err != nil {
				PrintError(err)
				return err
			}

			if len(watchlist) == 0 {
				fmt.Fprintln(OutWriter, "Watchlist is currently empty. Use 'mundus-cli vendors watch add <name>' to watch items.")
				return nil
			}

			headers := []string{"ID", "Pattern / Item", "Vendor Filter", "Added"}
			var rows [][]string

			for _, w := range watchlist {
				vendorFilter := "All"
				if w.VendorID != "" {
					vendorFilter = w.VendorID
				}
				rows = append(rows, []string{
					w.ID[:8],
					w.Pattern,
					vendorFilter,
					w.CreatedAt.Format("2006-01-02"),
				})
			}

			return Print(watchlist, headers, rows)
		},
	})

	// add
	var vendorConstraint string
	addCmd := &cobra.Command{
		Use:   "add <pattern>",
		Short: "Add an item name or set pattern to the watchlist",
		Args:  cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cliCtx, err := InitContext()
			if err != nil {
				return err
			}

			pattern := args[0]
			_, err = cliCtx.VendorManager.AddWatchItem(pattern, vendorConstraint)
			if err != nil {
				PrintError(err)
				return err
			}

			fmt.Fprintf(OutWriter, "Successfully added %q to weekly vendor watchlist.\n", pattern)
			return nil
		},
	}
	addCmd.Flags().StringVarP(&vendorConstraint, "vendor", "V", "", "Limit watchlist alert to specific vendor ID")
	watchCmd.AddCommand(addCmd)

	// remove
	watchCmd.AddCommand(&cobra.Command{
		Use:   "remove <id-or-pattern>",
		Short: "Remove an item from the watchlist",
		Args:  cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cliCtx, err := InitContext()
			if err != nil {
				return err
			}

			target := args[0]
			_, err = cliCtx.VendorManager.RemoveWatchItem(target)
			if err != nil {
				PrintError(err)
				return err
			}

			fmt.Fprintf(OutWriter, "Removed %q from watchlist.\n", target)
			return nil
		},
	})

	return watchCmd
}

func vendorsOwnCmd() *cobra.Command {
	return &cobra.Command{
		Use:   "own <item-name>",
		Short: "Mark an item or set as manually owned",
		Args:  cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cliCtx, err := InitContext()
			if err != nil {
				return err
			}

			itemName := args[0]
			if err := cliCtx.VendorManager.ToggleManualItemOwnership(itemName, true); err != nil {
				PrintError(err)
				return err
			}

			fmt.Fprintf(OutWriter, "Successfully marked %q as owned.\n", itemName)
			return nil
		},
	}
}

func vendorsUnownCmd() *cobra.Command {
	return &cobra.Command{
		Use:   "unown <item-name>",
		Short: "Remove an item from manually marked owned list",
		Args:  cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cliCtx, err := InitContext()
			if err != nil {
				return err
			}

			itemName := args[0]
			if err := cliCtx.VendorManager.ToggleManualItemOwnership(itemName, false); err != nil {
				PrintError(err)
				return err
			}

			fmt.Fprintf(OutWriter, "Successfully marked %q as unowned.\n", itemName)
			return nil
		},
	}
}

func vendorsExportAdvisorCmd() *cobra.Command {
	var (
		addonsDir string
		refresh   bool
	)

	cmd := &cobra.Command{
		Use:   "export-advisor",
		Short: "Export weekly vendor rotations to the Mundus Advisor addon",
		Long: `Write the latest weekly vendor rotations to Mundus Advisor's local
Data/WeeklyResetOverride.lua file inside the ESO AddOns folder.`,
		RunE: func(cmd *cobra.Command, args []string) error {
			cliCtx, err := InitContext()
			if err != nil {
				return err
			}

			outPath, err := cliCtx.VendorManager.ExportAdvisorData(context.Background(), addonsDir, refresh)
			if err != nil {
				PrintError(err)
				return err
			}

			result := map[string]string{
				"status": "exported",
				"path":   outPath,
			}
			Print(result, []string{"STATUS", "PATH"}, [][]string{{"exported", outPath}})
			return nil
		},
	}

	cmd.Flags().StringVar(&addonsDir, "path", "", "Override ESO AddOns directory path")
	cmd.Flags().BoolVar(&refresh, "refresh", false, "Force a fresh fetch before exporting")
	return cmd
}

func formatCurrency(c esovendors.CurrencyType) string {
	switch c {
	case esovendors.CurrencyAlliancePoints:
		return "AP"
	case esovendors.CurrencyTelVar:
		return "Tel Var"
	case esovendors.CurrencyArchivalFortunes:
		return "Fortunes"
	default:
		return "Gold"
	}
}
