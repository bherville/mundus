package importaddon

import (
	"testing"
)

func TestCSVImporter(t *testing.T) {
	importer := &CSVImporter{}

	csvData := `Name,Author,Version,Status,Installed Path,ESOUI ID,Dependencies,Ignored
Test Addon,Author Name,1.0.0,installed,/path/to/addon,123,Dep1; Dep2,true
`
	addons, err := importer.Import([]byte(csvData))
	if err != nil {
		t.Fatalf("Import failed: %v", err)
	}

	if len(addons) != 1 {
		t.Fatalf("Expected 1 addon, got %d", len(addons))
	}

	addon := addons[0]
	if addon.Metadata.Name != "Test Addon" {
		t.Errorf("Expected name 'Test Addon', got %s", addon.Metadata.Name)
	}
	if addon.Metadata.Author != "Author Name" {
		t.Errorf("Expected author 'Author Name', got %s", addon.Metadata.Author)
	}
	if addon.Status != "installed" {
		t.Errorf("Expected status 'installed', got %s", addon.Status)
	}
	if len(addon.Metadata.Dependencies) != 2 || addon.Metadata.Dependencies[0] != "Dep1" || addon.Metadata.Dependencies[1] != "Dep2" {
		t.Errorf("Expected dependencies ['Dep1', 'Dep2'], got %v", addon.Metadata.Dependencies)
	}
	if !addon.Metadata.Ignored {
		t.Errorf("Expected ignored to be true")
	}
}
