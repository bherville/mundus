package cli

import (
	"errors"
	"testing"

	"github.com/spf13/viper"
)

func TestPrint(t *testing.T) {
	// Simple struct for testing json/yaml
	type dummy struct {
		Name string `json:"name" yaml:"name"`
		Age  int    `json:"age" yaml:"age"`
	}

	data := dummy{Name: "Test", Age: 30}
	headers := []string{"Name", "Age"}
	rows := [][]string{{"Test", "30"}}

	tests := []struct {
		format    string
		shouldErr bool
	}{
		{"json", false},
		{"yaml", false},
		{"csv", false},
		{"table", false},
		{"invalid", true},
	}

	for _, tc := range tests {
		t.Run(tc.format, func(t *testing.T) {
			viper.Set("output", tc.format)
			err := Print(data, headers, rows)
			if tc.shouldErr && err == nil {
				t.Errorf("Expected error for format %s, got nil", tc.format)
			}
			if !tc.shouldErr && err != nil {
				t.Errorf("Expected no error for format %s, got %v", tc.format, err)
			}
		})
	}
}

func TestPrintError(t *testing.T) {
	err := errors.New("test error")
	
	formats := []string{"json", "yaml", "table"}
	for _, f := range formats {
		t.Run(f, func(t *testing.T) {
			viper.Set("output", f)
			// Just verify it doesn't panic
			PrintError(err)
		})
	}
}

func TestRegisterFormatter(t *testing.T) {
	RegisterFormatter("custom", &JSONFormatter{})
	viper.Set("output", "custom")
	err := Print(nil, nil, nil)
	if err != nil {
		t.Errorf("Expected no error after registering custom formatter, got %v", err)
	}
}
