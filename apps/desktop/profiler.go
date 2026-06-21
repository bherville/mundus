package main

import (
	"embed"
	"fmt"
	"os"
	"path/filepath"
)

//go:generate cp -r ../mundus-profiler ./embed_profiler
//go:embed embed_profiler/*
var profilerFS embed.FS

// InstallMundusProfiler extracts the companion addon to the given AddOn path.
func InstallMundusProfiler(addonPath string) error {
	entries, err := profilerFS.ReadDir("embed_profiler")
	if err != nil {
		return fmt.Errorf("failed to read embedded profiler: %w", err)
	}

	targetDir := filepath.Join(addonPath, "!MundusProfiler")
	if err := os.MkdirAll(targetDir, 0755); err != nil {
		return fmt.Errorf("failed to create profiler dir: %w", err)
	}

	for _, entry := range entries {
		// embed.FS always uses forward slashes, regardless of the OS.
		// Using filepath.Join here breaks on Windows because it uses backslashes.
		embedPath := "embed_profiler/" + entry.Name()
		data, err := profilerFS.ReadFile(embedPath)
		if err != nil {
			return err
		}
		if err := os.WriteFile(filepath.Join(targetDir, entry.Name()), data, 0644); err != nil {
			return err
		}
	}
	return nil
}
