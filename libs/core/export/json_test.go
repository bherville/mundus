package export

import (
	"strings"
	"testing"
	"gitlab.com/bherville/mundus/libs/core/domain"
)

func TestJSONExporter(t *testing.T) {
	exporter := &JSONExporter{}

	if exporter.Format() != FormatJSON {
		t.Errorf("expected format %s, got %s", FormatJSON, exporter.Format())
	}
	if exporter.Extension() != "*.json" {
		t.Errorf("expected extension *.json, got %s", exporter.Extension())
	}
	if exporter.DisplayName() != "JSON Files (*.json)" {
		t.Errorf("expected display name JSON Files (*.json), got %s", exporter.DisplayName())
	}

	addons := []domain.Addon{
		{
			Metadata: domain.AddonMetadata{
				Name: "Test Addon",
			},
			Status: domain.StatusInstalled,
		},
	}

	data, err := exporter.Export(addons)
	if err != nil {
		t.Fatalf("Export failed: %v", err)
	}

	jsonStr := string(data)
	if !strings.Contains(jsonStr, `"name": "Test Addon"`) {
		t.Errorf("JSON missing addon name: %s", jsonStr)
	}
	if !strings.Contains(jsonStr, `"status": "installed"`) {
		t.Errorf("JSON missing status: %s", jsonStr)
	}
}
