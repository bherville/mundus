package export

import (
	"strings"
	"testing"
	"gitlab.com/bherville/mundus/libs/core/domain"
)

func TestCSVExporter(t *testing.T) {
	exporter := &CSVExporter{}

	if exporter.Format() != FormatCSV {
		t.Errorf("expected format %s, got %s", FormatCSV, exporter.Format())
	}
	if exporter.Extension() != "*.csv" {
		t.Errorf("expected extension *.csv, got %s", exporter.Extension())
	}
	if exporter.DisplayName() != "CSV Files (*.csv)" {
		t.Errorf("expected display name CSV Files (*.csv), got %s", exporter.DisplayName())
	}

	addons := []domain.Addon{
		{
			Metadata: domain.AddonMetadata{
				Name:         "Test Addon",
				Author:       "Author Name",
				Version:      "1.0.0",
				ID:           "123",
				Dependencies: []string{"Dep1", "Dep2"},
				Ignored:      true,
			},
			Status:        domain.StatusInstalled,
			InstalledPath: "/path/to/addon",
		},
	}

	data, err := exporter.Export(addons)
	if err != nil {
		t.Fatalf("Export failed: %v", err)
	}

	csvStr := string(data)
	if !strings.Contains(csvStr, "Name,Author,Version,Status,Installed Path,ESOUI ID,Dependencies,Ignored") {
		t.Errorf("CSV header missing or incorrect: %s", csvStr)
	}
	if !strings.Contains(csvStr, "Test Addon,Author Name,1.0.0,installed,/path/to/addon,123,Dep1; Dep2,true") {
		t.Errorf("CSV row missing or incorrect: %s", csvStr)
	}
}
