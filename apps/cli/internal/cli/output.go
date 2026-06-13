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

// OutputFormatter defines how data should be formatted and printed
type OutputFormatter interface {
	Format(data interface{}, headers []string, rows [][]string) error
}

var formatters = map[string]OutputFormatter{
	"json":  &JSONFormatter{},
	"yaml":  &YAMLFormatter{},
	"yml":   &YAMLFormatter{},
	"csv":   &CSVFormatter{},
	"table": &TableFormatter{},
	"":      &TableFormatter{},
}

// RegisterFormatter allows extensions to register custom formatters
func RegisterFormatter(name string, f OutputFormatter) {
	formatters[name] = f
}

type JSONFormatter struct{}

func (f *JSONFormatter) Format(data interface{}, headers []string, rows [][]string) error {
	b, err := json.MarshalIndent(data, "", "  ")
	if err != nil {
		return err
	}
	fmt.Println(string(b))
	return nil
}

type YAMLFormatter struct{}

func (f *YAMLFormatter) Format(data interface{}, headers []string, rows [][]string) error {
	b, err := yaml.Marshal(data)
	if err != nil {
		return err
	}
	fmt.Println(string(b))
	return nil
}

type CSVFormatter struct{}

func (f *CSVFormatter) Format(data interface{}, headers []string, rows [][]string) error {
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
	return nil
}

type TableFormatter struct{}

func (f *TableFormatter) Format(data interface{}, headers []string, rows [][]string) error {
	w := tabwriter.NewWriter(os.Stdout, 0, 0, 2, ' ', 0)
	fmt.Fprintln(w, strings.Join(headers, "\t"))
	for _, row := range rows {
		fmt.Fprintln(w, strings.Join(row, "\t"))
	}
	w.Flush()
	return nil
}

// Print formats and prints data based on the --output flag.
func Print(data interface{}, headers []string, rows [][]string) error {
	format := viper.GetString("output")

	formatter, exists := formatters[format]
	if !exists {
		return fmt.Errorf("unsupported output format: %s", format)
	}

	return formatter.Format(data, headers, rows)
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
