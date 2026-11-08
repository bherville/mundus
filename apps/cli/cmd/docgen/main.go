package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"

	"github.com/spf13/cobra"
	"github.com/spf13/pflag"
	"gitlab.com/bherville/mundus/apps/cli/internal/cli"
	"gitlab.com/bherville/mundus/libs/core/privacy"
	"gitlab.com/bherville/mundus/libs/core/search"
)

func main() {
	checkMode := flag.Bool("check", false, "Verify docs are in sync and exit non-zero if drifted")
	flag.Parse()

	// Locate repo root based on common anchors
	repoRoot, err := findRepoRoot()
	if err != nil {
		fmt.Fprintf(os.Stderr, "Error: %v\n", err)
		os.Exit(1)
	}

	helpContentDir := filepath.Join(repoRoot, "apps", "desktop", "frontend", "src", "help", "content")
	localesPath := filepath.Join(repoRoot, "apps", "desktop", "frontend", "src", "i18n", "locales", "en.json")

	hadDrift := false

	// 1. Generate CLI Reference
	cliRefPath := filepath.Join(helpContentDir, "cli-reference.md")
	generatedCliRef := generateCliReference()
	if *checkMode {
		existing, _ := os.ReadFile(cliRefPath)
		if normalize(string(existing)) != normalize(generatedCliRef) {
			fmt.Fprintf(os.Stderr, "[DRIFT] %s is out of sync with cobra command tree.\n", cliRefPath)
			hadDrift = true
		}
	} else {
		if err := os.WriteFile(cliRefPath, []byte(generatedCliRef), 0644); err != nil {
			fmt.Fprintf(os.Stderr, "Failed to write %s: %v\n", cliRefPath, err)
			os.Exit(1)
		}
		fmt.Printf("Updated %s\n", cliRefPath)
	}

	// 2. Sync Privacy Reference
	privacyDocPath := filepath.Join(helpContentDir, "privacy-and-security.md")
	if err := syncSection(
		privacyDocPath,
		"<!-- AUTO-GENERATED-PRIVACY:START -->",
		"<!-- AUTO-GENERATED-PRIVACY:END -->",
		generatePrivacyTable(localesPath),
		*checkMode,
		&hadDrift,
	); err != nil {
		fmt.Fprintf(os.Stderr, "Error updating privacy doc: %v\n", err)
		os.Exit(1)
	}

	// 3. Sync Search Reference
	searchDocPath := filepath.Join(helpContentDir, "search-syntax.md")
	if err := syncSection(
		searchDocPath,
		"<!-- AUTO-GENERATED-SEARCH:START -->",
		"<!-- AUTO-GENERATED-SEARCH:END -->",
		generateSearchTable(),
		*checkMode,
		&hadDrift,
	); err != nil {
		fmt.Fprintf(os.Stderr, "Error updating search doc: %v\n", err)
		os.Exit(1)
	}

	if *checkMode && hadDrift {
		fmt.Fprintln(os.Stderr, "Docgen check failed: documentation is drifted from source. Run 'pnpm sync:help' to update.")
		os.Exit(1)
	}
	if *checkMode {
		fmt.Println("Docgen check passed: help references are up-to-date.")
	}
}

func findRepoRoot() (string, error) {
	wd, err := os.Getwd()
	if err != nil {
		return "", err
	}
	curr := wd
	for {
		if _, err := os.Stat(filepath.Join(curr, "go.work")); err == nil {
			return curr, nil
		}
		parent := filepath.Dir(curr)
		if parent == curr {
			break
		}
		curr = parent
	}
	return wd, nil
}

func normalize(s string) string {
	return strings.ReplaceAll(strings.TrimSpace(s), "\r\n", "\n")
}

func syncSection(filePath, startMarker, endMarker, newContent string, checkMode bool, hadDrift *bool) error {
	existingBytes, err := os.ReadFile(filePath)
	if err != nil {
		if os.IsNotExist(err) && !checkMode {
			// Will be created subsequently if base file doesn't exist yet
			return nil
		}
		return err
	}

	content := string(existingBytes)
	startIdx := strings.Index(content, startMarker)
	endIdx := strings.Index(content, endMarker)

	if startIdx == -1 || endIdx == -1 || endIdx < startIdx {
		return fmt.Errorf("markers %s ... %s not found in %s", startMarker, endMarker, filePath)
	}

	fullNewSection := startMarker + "\n" + strings.TrimSpace(newContent) + "\n" + endMarker
	updated := content[:startIdx] + fullNewSection + content[endIdx+len(endMarker):]

	if checkMode {
		if normalize(content) != normalize(updated) {
			fmt.Fprintf(os.Stderr, "[DRIFT] Section %s in %s is out of sync.\n", startMarker, filePath)
			*hadDrift = true
		}
		return nil
	}

	if err := os.WriteFile(filePath, []byte(updated), 0644); err != nil {
		return err
	}
	fmt.Printf("Updated section in %s\n", filePath)
	return nil
}

func generateCliReference() string {
	var b strings.Builder
	b.WriteString(`---
id: cli-reference
title: "CLI Reference"
category: cli-reference
summary: "Complete command line reference, subcommands, and flags for mundus-cli."
tags: [cli, terminal, automation, headless, flags]
relatedViews: [installed, queue, settings]
cliCommand: mundus-cli --help
order: 90
---

# CLI Reference (` + "`mundus-cli`" + `)

Mundus provides a fully featured, high-performance command line interface (` + "`mundus-cli`" + `) providing complete parity with the desktop application. It can be run interactively or in headless / CI environments.

> [!NOTE]
> All CLI commands support standard tabular output by default, as well as machine-readable ` + "`--output json`" + ` and ` + "`--output yaml`" + ` formats.

## Global Flags

The following flags apply to all ` + "`mundus-cli`" + ` commands:

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| ` + "`--output`" + ` | ` + "`-o`" + ` | ` + "`table`" + ` | Output format (` + "`table`" + `, ` + "`json`" + `, ` + "`yaml`" + `) |
| ` + "`--context`" + ` | ` + "`-c`" + ` | ` + `""` + ` | Override the active ESO context/environment |
| ` + "`--verbose`" + ` | ` + "`-v`" + ` | ` + "`false`" + ` | Enable verbose debug logging |
| ` + "`--log`" + ` | | ` + "`false`" + ` | Enable file/stdout logging |
| ` + "`--log-path`" + ` | | ` + `""` + ` | Custom log file path |
| ` + "`--log-format`" + ` | | ` + "`text`" + ` | Format of logs (` + "`text`" + ` or ` + "`json`" + `) |
| ` + "`--log-level`" + ` | | ` + "`info`" + ` | Log level (` + "`debug`" + `, ` + "`info`" + `, ` + "`warn`" + `, ` + "`error`" + `) |

`)

	root := cli.RootCmd()
	walkCommands(root, "", &b)
	return b.String()
}

func walkCommands(cmd *cobra.Command, parentPath string, b *strings.Builder) {
	subcmds := cmd.Commands()
	// Sort subcommands alphabetically
	sort.Slice(subcmds, func(i, j int) bool {
		return subcmds[i].Name() < subcmds[j].Name()
	})

	for _, c := range subcmds {
		if c.Hidden || c.Name() == "help" {
			continue
		}
		path := c.CommandPath()
		b.WriteString(fmt.Sprintf("## `%s`\n\n", path))
		if c.Short != "" {
			b.WriteString(fmt.Sprintf("%s\n\n", c.Short))
		}
		if c.Long != "" && c.Long != c.Short {
			b.WriteString(fmt.Sprintf("%s\n\n", c.Long))
		}

		if len(c.Aliases) > 0 {
			b.WriteString(fmt.Sprintf("**Aliases:** `%s`\n\n", strings.Join(c.Aliases, "`, `")))
		}

		b.WriteString(fmt.Sprintf("```bash\n%s\n```\n\n", c.UseLine()))

		// Local Flags
		localFlags := c.LocalFlags()
		hasFlags := false
		localFlags.VisitAll(func(f *pflag.Flag) {
			if !f.Hidden {
				hasFlags = true
			}
		})

		if hasFlags {
			b.WriteString("### Flags\n\n")
			b.WriteString("| Flag | Short | Default | Description |\n| :--- | :--- | :--- | :--- |\n")
			localFlags.VisitAll(func(f *pflag.Flag) {
				if f.Hidden {
					return
				}
				short := "-"
				if f.Shorthand != "" {
					short = fmt.Sprintf("`-%s`", f.Shorthand)
				}
				def := f.DefValue
				if def == "" {
					def = `""`
				} else {
					def = fmt.Sprintf("`%s`", def)
				}
				b.WriteString(fmt.Sprintf("| `--%s` | %s | %s | %s |\n", f.Name, short, def, f.Usage))
			})
			b.WriteString("\n")
		}

		// Recurse down subcommands
		if c.HasSubCommands() {
			walkCommands(c, path, b)
		}
	}
}

func generatePrivacyTable(localesPath string) string {
	services := privacy.AllServices()
	sort.Slice(services, func(i, j int) bool {
		return services[i].ID < services[j].ID
	})

	// Try reading English locale titles
	localeMap := make(map[string]interface{})
	if b, err := os.ReadFile(localesPath); err == nil {
		_ = json.Unmarshal(b, &localeMap)
	}

	resolveLocaleKey := func(k string) string {
		parts := strings.Split(k, ".")
		var curr interface{} = localeMap
		for _, part := range parts {
			m, ok := curr.(map[string]interface{})
			if !ok {
				return k
			}
			curr = m[part]
		}
		if s, ok := curr.(string); ok && s != "" {
			return s
		}
		return k
	}

	var b strings.Builder
	b.WriteString("| Service ID | Config Key | Category | Default | Disclosed Endpoints |\n")
	b.WriteString("| :--- | :--- | :--- | :--- | :--- |\n")

	for _, s := range services {
		title := resolveLocaleKey(s.TitleKey)
		endpointsFormatted := make([]string, len(s.Endpoints))
		for i, ep := range s.Endpoints {
			endpointsFormatted[i] = fmt.Sprintf("`%s`", ep)
		}
		endpointsStr := strings.Join(endpointsFormatted, "<br>")
		b.WriteString(fmt.Sprintf(
			"| **%s**<br>*(%s)* | `%s` | `%s` | `%v` | %s |\n",
			title,
			s.ID,
			s.ConfigKey,
			s.Category,
			s.DefaultBool,
			endpointsStr,
		))
	}

	return b.String()
}

func generateSearchTable() string {
	tagDocs := search.AllTagDocs()
	var b strings.Builder
	b.WriteString("| Filter Keyword | Aliases | Expected Values | Description | Example Query |\n")
	b.WriteString("| :--- | :--- | :--- | :--- | :--- |\n")

	for _, t := range tagDocs {
		aliasesStr := "-"
		if len(t.Aliases) > 0 {
			aliasesFormatted := make([]string, len(t.Aliases))
			for i, a := range t.Aliases {
				aliasesFormatted[i] = fmt.Sprintf("`%s:`", a)
			}
			aliasesStr = strings.Join(aliasesFormatted, ", ")
		}

		valuesStr := t.Values
		if strings.Contains(valuesStr, ",") {
			parts := strings.Split(valuesStr, ",")
			for i, p := range parts {
				parts[i] = fmt.Sprintf("`%s`", strings.TrimSpace(p))
			}
			valuesStr = strings.Join(parts, ", ")
		} else if valuesStr != "-" && !strings.HasPrefix(valuesStr, "<") {
			valuesStr = fmt.Sprintf("`%s`", valuesStr)
		}

		b.WriteString(fmt.Sprintf(
			"| `%s:` | %s | %s | %s | `%s` |\n",
			t.Key,
			aliasesStr,
			valuesStr,
			t.Description,
			t.Example,
		))
	}

	return b.String()
}
