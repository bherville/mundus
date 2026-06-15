package cli

import (
	"fmt"

	"github.com/spf13/cobra"
	"github.com/spf13/viper"
)

var rootCmd = &cobra.Command{
	Use:   "mundus-cli",
	Short: "Command line interface for Mundus Addon Manager",
	Long:  `mundus-cli is a fast and flexible CLI to manage your Elder Scrolls Online addons.`,
}

// Execute adds all child commands to the root command and sets flags appropriately.
func Execute() error {
	return rootCmd.Execute()
}

func init() {
	cobra.OnInitialize(initConfig)

	rootCmd.PersistentFlags().StringP("output", "o", "table", "Output format (table, json, yaml)")
	rootCmd.PersistentFlags().BoolP("verbose", "v", false, "Enable verbose output")
	rootCmd.PersistentFlags().StringP("context", "c", "", "Override the active context for this command")
	
	viper.BindPFlag("output", rootCmd.PersistentFlags().Lookup("output"))
	viper.BindPFlag("verbose", rootCmd.PersistentFlags().Lookup("verbose"))
	viper.BindPFlag("context", rootCmd.PersistentFlags().Lookup("context"))
}

func initConfig() {
	viper.SetEnvPrefix("MUNDUS")
	viper.AutomaticEnv() // read in environment variables that match
	
	if viper.GetBool("verbose") {
		fmt.Println("Verbose mode enabled")
	}
}
