package cli

import (
	"fmt"
	"os"

	"github.com/spf13/cobra"
	"gitlab.com/bherville/mundus/libs/core/protocol"
)

var (
	protocolExecPath string
)

var protocolCmd = &cobra.Command{
	Use:   "protocol",
	Short: "Manage OS custom URL protocol registration for mundus://",
	Long:  `Manage OS registration for the custom URL protocol scheme mundus:// which is used to install addons directly from the web UI.`,
}

var protocolRegisterCmd = &cobra.Command{
	Use:   "register",
	Short: "Register the custom URL protocol handler in the OS",
	RunE: func(cmd *cobra.Command, args []string) error {
		path := protocolExecPath
		if path == "" {
			var err error
			path, err = os.Executable()
			if err != nil {
				return fmt.Errorf("failed to get current executable path: %w", err)
			}
		}

		if err := protocol.Register(path); err != nil {
			return fmt.Errorf("failed to register protocol handler: %w", err)
		}

		fmt.Printf("Successfully registered mundus:// URL protocol handler pointing to %s\n", path)
		return nil
	},
}

var protocolUnregisterCmd = &cobra.Command{
	Use:   "unregister",
	Short: "Unregister the custom URL protocol handler from the OS",
	RunE: func(cmd *cobra.Command, args []string) error {
		if err := protocol.Unregister(); err != nil {
			return fmt.Errorf("failed to unregister protocol handler: %w", err)
		}

		fmt.Println("Successfully unregistered mundus:// URL protocol handler")
		return nil
	},
}

func init() {
	protocolRegisterCmd.Flags().StringVar(&protocolExecPath, "exec-path", "", "Override the executable path to register (defaults to current executable)")

	protocolCmd.AddCommand(protocolRegisterCmd)
	protocolCmd.AddCommand(protocolUnregisterCmd)

	rootCmd.AddCommand(protocolCmd)
}
