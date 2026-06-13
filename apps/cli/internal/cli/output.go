package cli

import (
	"encoding/json"
	"fmt"
	"os"
	"text/tabwriter"

	"github.com/spf13/viper"
	"gopkg.in/yaml.v3"
)

// Print formats and prints data based on the --output flag.
// If output is table, it calls the printTable function provided.
func Print(data interface{}, printTable func(w *tabwriter.Writer)) error {
	format := viper.GetString("output")

	switch format {
	case "json":
		b, err := json.MarshalIndent(data, "", "  ")
		if err != nil {
			return err
		}
		fmt.Println(string(b))
	case "yaml", "yml":
		b, err := yaml.Marshal(data)
		if err != nil {
			return err
		}
		fmt.Println(string(b))
	case "table", "":
		w := tabwriter.NewWriter(os.Stdout, 0, 0, 2, ' ', 0)
		printTable(w)
		w.Flush()
	default:
		return fmt.Errorf("unsupported output format: %s", format)
	}
	return nil
}

// PrintError formats and prints an error
func PrintError(err error) {
	format := viper.GetString("output")
	if format == "json" {
		fmt.Printf(`{"error": "%s"}`+"\n", err.Error())
	} else if format == "yaml" || format == "yml" {
		fmt.Printf("error: %s\n", err.Error())
	} else {
		fmt.Fprintf(os.Stderr, "Error: %v\n", err)
	}
}
