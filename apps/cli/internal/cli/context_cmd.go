package cli

import (
	"fmt"

	"github.com/mundus-app/mundus/libs/core/store"
	"github.com/spf13/cobra"
)

var contextCmd = &cobra.Command{
	Use:   "context",
	Short: "Manage addon contexts",
}

var contextListCmd = &cobra.Command{
	Use:   "list",
	Short: "List all contexts",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		cfg, err := ctx.Store.GetConfig()
		if err != nil {
			PrintError(err)
			return
		}

		activeCtx := ctx.Store.GetActiveContext()

		headers := []string{"NAME", "ADDON PATH", "SAVED VARIABLES PATH", "ACTIVE"}
		var rows [][]string
		for name, c := range cfg.Contexts {
			active := ""
			if name == activeCtx {
				active = "*"
			}
			rows = append(rows, []string{
				c.Name,
				c.AddonPath,
				c.SavedVariablesPath,
				active,
			})
		}

		_ = Print(cfg.Contexts, headers, rows)
	},
}

var contextAddCmd = &cobra.Command{
	Use:   "add [name] [addon_path] [saved_vars_path]",
	Short: "Add a new context",
	Args:  cobra.RangeArgs(2, 3),
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		name := args[0]
		addonPath := args[1]
		svPath := ""
		if len(args) > 2 {
			svPath = args[2]
		}

		cfg, err := ctx.Store.GetConfig()
		if err != nil {
			PrintError(err)
			return
		}

		if cfg.Contexts == nil {
			cfg.Contexts = make(map[string]store.Context)
		}

		cfg.Contexts[name] = store.Context{
			Name:               name,
			AddonPath:          addonPath,
			SavedVariablesPath: svPath,
		}

		if cfg.DefaultContext == "" {
			cfg.DefaultContext = name
		}

		if err := ctx.Store.SaveConfig(cfg); err != nil {
			PrintError(err)
			return
		}

		fmt.Printf("Context %s added successfully.\n", name)
	},
}

var contextRemoveCmd = &cobra.Command{
	Use:   "remove [name]",
	Short: "Remove a context",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		name := args[0]
		cfg, err := ctx.Store.GetConfig()
		if err != nil {
			PrintError(err)
			return
		}

		if _, ok := cfg.Contexts[name]; !ok {
			fmt.Printf("Context %s not found.\n", name)
			return
		}

		delete(cfg.Contexts, name)
		
		if cfg.DefaultContext == name {
			cfg.DefaultContext = ""
			// try to set another default
			for n := range cfg.Contexts {
				cfg.DefaultContext = n
				break
			}
		}

		if err := ctx.Store.SaveConfig(cfg); err != nil {
			PrintError(err)
			return
		}

		fmt.Printf("Context %s removed successfully.\n", name)
	},
}

var contextUseCmd = &cobra.Command{
	Use:   "use [name]",
	Short: "Set the default active context",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		name := args[0]
		cfg, err := ctx.Store.GetConfig()
		if err != nil {
			PrintError(err)
			return
		}

		if _, ok := cfg.Contexts[name]; !ok {
			fmt.Printf("Context %s not found.\n", name)
			return
		}

		cfg.DefaultContext = name
		if err := ctx.Store.SaveConfig(cfg); err != nil {
			PrintError(err)
			return
		}

		fmt.Printf("Default context set to %s.\n", name)
	},
}

var contextAutoDetectCmd = &cobra.Command{
	Use:   "auto-detect [drives...]",
	Short: "Automatically detect and configure contexts by scanning system drives",
	Long:  "Automatically detects ESO Live and PTS addon folders. Pass drive letters (e.g., C: D:) on Windows to specify which drives to scan. If no drives are passed, it checks default available drives.",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		cfg, err := ctx.Store.GetConfig()
		if err != nil {
			PrintError(err)
			return
		}

		drives := args
		if len(drives) == 0 {
			drives = store.GetAvailableDrives()
		}

		fmt.Printf("Scanning drives for environments: %v\n", drives)
		detected := store.DetectContexts(drives)

		if len(detected) == 0 {
			fmt.Println("Scan complete. No environments found.")
			return
		}

		if cfg.Contexts == nil {
			cfg.Contexts = make(map[string]store.Context)
		}

		addedCount := 0
		for name, path := range detected {
			existingCtx, exists := cfg.Contexts[name]
			if !exists || existingCtx.AddonPath == "" || existingCtx.AddonPath != path {
				svPath := ""
				if exists {
					svPath = existingCtx.SavedVariablesPath
				}
				cfg.Contexts[name] = store.Context{
					Name:               name,
					AddonPath:          path,
					SavedVariablesPath: svPath,
				}
				if cfg.DefaultContext == "" {
					cfg.DefaultContext = name
				}
				addedCount++
				fmt.Printf("Detected %s environment at: %s\n", name, path)
			}
		}

		if addedCount > 0 {
			if err := ctx.Store.SaveConfig(cfg); err != nil {
				PrintError(err)
				return
			}
			fmt.Printf("Successfully updated %d environment(s).\n", addedCount)
		} else {
			fmt.Println("Scan complete. No new or updated environments found.")
		}
	},
}

func init() {
	rootCmd.AddCommand(contextCmd)
	contextCmd.AddCommand(contextListCmd)
	contextCmd.AddCommand(contextAddCmd)
	contextCmd.AddCommand(contextRemoveCmd)
	contextCmd.AddCommand(contextUseCmd)
	contextCmd.AddCommand(contextAutoDetectCmd)
}
