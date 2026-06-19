package importaddon

import (
	"testing"
)

func TestJSONImporter(t *testing.T) {
	importer := &JSONImporter{}

	jsonData := `[
		{
			"metadata": {
				"name": "Test Addon"
			},
			"status": "installed"
		}
	]`

	addons, err := importer.Import([]byte(jsonData))
	if err != nil {
		t.Fatalf("Import failed: %v", err)
	}

	if len(addons) != 1 {
		t.Fatalf("Expected 1 addon, got %d", len(addons))
	}

	if addons[0].Metadata.Name != "Test Addon" {
		t.Errorf("Expected name 'Test Addon', got %s", addons[0].Metadata.Name)
	}
	if addons[0].Status != "installed" {
		t.Errorf("Expected status 'installed', got %s", addons[0].Status)
	}
}
