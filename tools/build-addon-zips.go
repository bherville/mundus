package main

import (
	"archive/zip"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
)

func main() {
	var targetAddon string
	flag.StringVar(&targetAddon, "addon", "", "Name of specific addon to package")
	flag.Parse()

	appsDir := "apps"
	outDir := "apps/desktop/build/bin"

	if err := os.MkdirAll(outDir, 0755); err != nil {
		fmt.Printf("Error creating output directory: %v\n", err)
		os.Exit(1)
	}

	entries, err := os.ReadDir(appsDir)
	if err != nil {
		fmt.Printf("Error reading apps directory: %v\n", err)
		os.Exit(1)
	}

	for _, entry := range entries {
		if !entry.IsDir() {
			continue
		}

		addonName := entry.Name()
		if targetAddon != "" && addonName != targetAddon {
			continue
		}
		appDir := filepath.Join(appsDir, addonName)
		pkgPath := filepath.Join(appDir, "package.json")

		pkgData, err := os.ReadFile(pkgPath)
		if err != nil {
			continue
		}

		var pkg struct {
			Version     string `json:"version"`
			MundusAddon bool   `json:"mundusAddon"`
		}
		if err := json.Unmarshal(pkgData, &pkg); err != nil {
			continue
		}

		if !pkg.MundusAddon {
			continue
		}

		// Find manifest file (*.txt)
		files, err := os.ReadDir(appDir)
		if err != nil {
			fmt.Printf("Error reading addon directory %s: %v\n", addonName, err)
			continue
		}

		var manifestFile string
		for _, f := range files {
			if strings.HasSuffix(f.Name(), ".txt") {
				data, _ := os.ReadFile(filepath.Join(appDir, f.Name()))
				if strings.Contains(string(data), "## Title:") {
					manifestFile = f.Name()
					break
				}
			}
		}

		if manifestFile == "" {
			fmt.Printf("Warning: No ESO manifest found for addon %s\n", addonName)
			continue
		}

		folderName := strings.TrimSuffix(manifestFile, ".txt")

		zipFileName := fmt.Sprintf("mundus-addon-%s-v%s.zip", addonName, pkg.Version)
		zipFilePath := filepath.Join(outDir, zipFileName)

		// Create zip
		zf, err := os.Create(zipFilePath)
		if err != nil {
			fmt.Printf("Error creating zip file %s: %v\n", zipFileName, err)
			continue
		}

		w := zip.NewWriter(zf)

		err = filepath.Walk(appDir, func(path string, info os.FileInfo, err error) error {
			if err != nil {
				return err
			}
			if info.IsDir() {
				return nil
			}

			relPath, err := filepath.Rel(appDir, path)
			if err != nil {
				return err
			}

			// Exclude workspace configuration files
			if relPath == "package.json" || relPath == "project.json" || relPath == "tsconfig.json" {
				return nil
			}

			zipPath := filepath.ToSlash(filepath.Join(folderName, relPath))

			f, err := w.Create(zipPath)
			if err != nil {
				return err
			}

			fileContent, err := os.Open(path)
			if err != nil {
				return err
			}
			defer fileContent.Close()

			_, err = io.Copy(f, fileContent)
			return err
		})

		if err != nil {
			fmt.Printf("Error writing files to zip for addon %s: %v\n", addonName, err)
			zf.Close()
			continue
		}

		if err := w.Close(); err != nil {
			fmt.Printf("Error closing zip writer for addon %s: %v\n", addonName, err)
			zf.Close()
			continue
		}
		zf.Close()

		// Generate SHA256 checksum
		zipData, err := os.ReadFile(zipFilePath)
		if err != nil {
			fmt.Printf("Error reading zip file for hash generation %s: %v\n", zipFileName, err)
			continue
		}

		hash := sha256.Sum256(zipData)
		hashStr := hex.EncodeToString(hash[:])

		checksumFileName := zipFileName + ".sha256"
		checksumFilePath := filepath.Join(outDir, checksumFileName)

		err = os.WriteFile(checksumFilePath, []byte(hashStr+"  "+zipFileName+"\n"), 0644)
		if err != nil {
			fmt.Printf("Error writing checksum file %s: %v\n", checksumFileName, err)
			continue
		}

		fmt.Printf("Successfully generated %s and %s\n", zipFileName, checksumFileName)
	}
}
