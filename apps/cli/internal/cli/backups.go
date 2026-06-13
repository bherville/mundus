package cli

import (
	"fmt"
	"text/tabwriter"
	"time"

	"github.com/spf13/cobra"
)

var backupCmd = &cobra.Command{
	Use:   "backup",
	Short: "Manage SavedVariables backups",
}

var backupListCmd = &cobra.Command{
	Use:   "list",
	Short: "List all available backups",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		backups, err := ctx.BackupManager.ListBackups()
		if err != nil {
			PrintError(err)
			return
		}

		if len(backups) == 0 {
			fmt.Println("No backups found.")
			return
		}

		err = Print(backups, func(w *tabwriter.Writer) {
			fmt.Fprintln(w, "FILENAME\tSIZE\tCREATED")
			for _, b := range backups {
				sizeStr := fmt.Sprintf("%.2f MB", float64(b.Size)/(1024*1024))
				fmt.Fprintf(w, "%s\t%s\t%s\n",
					b.Filename,
					sizeStr,
					b.CreatedAt.Format(time.RFC3339), // Format with standard time
				)
			}
		})
		if err != nil {
			PrintError(err)
		}
	},
}

var backupCreateCmd = &cobra.Command{
	Use:   "create [name]",
	Short: "Create a new backup of SavedVariables",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		name := args[0]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		fmt.Printf("Creating backup '%s'...\n", name)
		err = ctx.BackupManager.CreateBackup(name)
		if err != nil {
			PrintError(err)
			return
		}
		fmt.Println("Backup created successfully.")
	},
}

var backupRestoreCmd = &cobra.Command{
	Use:   "restore [filename]",
	Short: "Restore a backup from a zip file",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		filename := args[0]
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		fmt.Printf("Restoring backup '%s'...\n", filename)
		err = ctx.BackupManager.RestoreBackup(filename)
		if err != nil {
			PrintError(err)
			return
		}
		fmt.Println("Backup restored successfully.")
	},
}

func init() {
	rootCmd.AddCommand(backupCmd)
	backupCmd.AddCommand(backupListCmd)
	backupCmd.AddCommand(backupCreateCmd)
	backupCmd.AddCommand(backupRestoreCmd)
}
