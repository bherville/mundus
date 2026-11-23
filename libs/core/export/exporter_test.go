package export

import "testing"

func TestGetExporter(t *testing.T) {
	// 1. JSON
	ex1, err := GetExporter("json")
	if err != nil {
		t.Fatalf("GetExporter json failed: %v", err)
	}
	if ex1.Format() != FormatJSON {
		t.Errorf("Expected FormatJSON, got %v", ex1.Format())
	}

	// 2. CSV
	ex2, err := GetExporter("csv")
	if err != nil {
		t.Fatalf("GetExporter csv failed: %v", err)
	}
	if ex2.Format() != FormatCSV {
		t.Errorf("Expected FormatCSV, got %v", ex2.Format())
	}

	// 3. Markdown & aliases (including case/whitespace normalization)
	for _, input := range []string{"markdown", "md", "ai-markdown", " MARKDOWN ", "Md"} {
		exMd, err := GetExporter(input)
		if err != nil {
			t.Fatalf("GetExporter %q failed: %v", input, err)
		}
		if exMd.Format() != FormatMarkdown {
			t.Errorf("GetExporter(%q): expected FormatMarkdown, got %v", input, exMd.Format())
		}
	}

	// 4. Unsupported
	_, err = GetExporter("unsupported")
	if err == nil {
		t.Error("Expected error for unsupported format, got nil")
	}
}
