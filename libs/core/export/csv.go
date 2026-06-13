package export

import (
	"bytes"
	"encoding/csv"
	"strings"
	"github.com/mundus-app/mundus/libs/core/domain"
)

// CSVExporter implements Exporter for CSV format.
type CSVExporter struct{}

func (e *CSVExporter) Format() Format {
	return FormatCSV
}

func (e *CSVExporter) Extension() string {
	return "*.csv"
}

func (e *CSVExporter) DisplayName() string {
	return "CSV Files (*.csv)"
}

func (e *CSVExporter) Export(addons []domain.Addon) ([]byte, error) {
	var buf bytes.Buffer
	writer := csv.NewWriter(&buf)

	// Write header
	header := []string{
		"Name",
		"Author",
		"Version",
		"Status",
		"Installed Path",
		"ESOUI ID",
		"Dependencies",
		"Ignored",
	}
	if err := writer.Write(header); err != nil {
		return nil, err
	}

	// Write rows
	for _, addon := range addons {
		deps := strings.Join(addon.Metadata.Dependencies, "; ")
		ignoredStr := "false"
		if addon.Metadata.Ignored {
			ignoredStr = "true"
		}
		row := []string{
			addon.Metadata.Name,
			addon.Metadata.Author,
			addon.Metadata.Version,
			string(addon.Status),
			addon.InstalledPath,
			addon.Metadata.ID,
			deps,
			ignoredStr,
		}
		if err := writer.Write(row); err != nil {
			return nil, err
		}
	}

	writer.Flush()
	if err := writer.Error(); err != nil {
		return nil, err
	}

	return buf.Bytes(), nil
}
