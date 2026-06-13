package cli

import (
	"encoding/csv"
	"encoding/json"
	"fmt"
	"os"
	"strings"
	"text/tabwriter"

	"github.com/spf13/viper"
	"gopkg.in/yaml.v3"
)

// Print formats and prints data based on the --output flag.
func Print(data interface{}, headers []string, rows [][]string) error {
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
	case "csv":
		w := csv.NewWriter(os.Stdout)
		if err := w.Write(headers); err != nil {
			return err
		}
		for _, row := range rows {
			if err := w.Write(row); err != nil {
				return err
			}
		}
		w.Flush()
	case "table", "":
		w := tabwriter.NewWriter(os.Stdout, 0, 0, 2, ' ', 0)
		fmt.Fprintln(w, strings.Join(headers, "\t"))
		for _, row := range rows {
			fmt.Fprintln(w, strings.Join(row, "\t"))
		}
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
