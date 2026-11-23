package mcp

import (
	"context"
	"encoding/json"
	"fmt"
	"path/filepath"
	"sort"
	"strings"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/manager"
	"gitlab.com/bherville/mundus/libs/core/privacy"
	"gitlab.com/bherville/mundus/libs/core/profile"
	"gitlab.com/bherville/mundus/libs/core/search"
)

func (s *Server) registerTool(def toolDef) {
	s.tools = append(s.tools, def)
	s.toolMap[def.Tool.Name] = def
}

func (s *Server) registerTools() {
	// === Read-only tools (always enabled) ===

	s.registerTool(toolDef{
		Tool: Tool{
			Name:        "list_installed_addons",
			Description: "List installed ESO addons, optionally filtered by AddOnSettings scope (e.g. 'global', 'account:@User', 'char:Server-Name') and/or Mundus search syntax (e.g. 'author:sir', 'status:unmanaged', 'combat').",
			InputSchema: objectSchema(map[string]any{
				"scope":  stringSchema("Optional AddOnSettings scope ('global', 'account:@Name', 'char:Server-Name')."),
				"filter": stringSchema("Optional Mundus search query or tag filter (e.g. 'status:unmanaged', 'depends:LibAddonMenu-2.0')."),
			}),
			Annotations: &ToolAnnotations{
				Title:        "List Installed Addons",
				ReadOnlyHint: boolPtr(true),
			},
		},
		Handler: s.toolListInstalledAddons,
	})

	s.registerTool(toolDef{
		Tool: Tool{
			Name:        "get_addon_details",
			Description: "Get detailed metadata, manifest information, dependencies, dependents, and enabled status for an installed addon by ID or folder name.",
			InputSchema: objectSchema(map[string]any{
				"addon_id": stringSchema("Managed addon ID (e.g. '7' or 'mundus:mundus-profiler')."),
				"folder":   stringSchema("Addon folder name inside AddOns directory (e.g. 'CombatMetronome')."),
			}),
			Annotations: &ToolAnnotations{
				Title:        "Get Addon Details",
				ReadOnlyHint: boolPtr(true),
			},
		},
		Handler: s.toolGetAddonDetails,
	})

	s.registerTool(toolDef{
		Tool: Tool{
			Name:        "search_catalog",
			Description: "Search online ESO addon catalogs (ESOUI or Mundus). Respects Mundus Privacy Framework (requires addon_updates enabled).",
			InputSchema: objectSchemaRequired(map[string]any{
				"query":    stringSchema("Search keywords or author/addon name."),
				"provider": stringSchema("Optional provider ID ('esoui' or 'mundus'). Uses configured default if omitted."),
			}, "query"),
			Annotations: &ToolAnnotations{
				Title:         "Search Addon Catalog",
				ReadOnlyHint:  boolPtr(true),
				OpenWorldHint: boolPtr(true),
			},
		},
		Handler: s.toolSearchCatalog,
	})

	s.registerTool(toolDef{
		Tool: Tool{
			Name:        "check_updates",
			Description: "Dry-run check for available updates across all managed installed addons without modifying files. Respects Mundus Privacy Framework (requires addon_updates enabled).",
			InputSchema: objectSchema(map[string]any{
				"force": boolSchema("Bypass provider cache to check live catalog versions."),
			}),
			Annotations: &ToolAnnotations{
				Title:         "Check Addon Updates",
				ReadOnlyHint:  boolPtr(true),
				OpenWorldHint: boolPtr(true),
			},
		},
		Handler: s.toolCheckUpdates,
	})

	s.registerTool(toolDef{
		Tool: Tool{
			Name:        "get_error_logs",
			Description: "Retrieve in-game Lua runtime error logs captured by !MundusReporter, with optional addon filtering, sorting, and result limiting.",
			InputSchema: objectSchema(map[string]any{
				"addon": stringSchema("Filter errors by suspected addon name or stack trace substring."),
				"sort":  stringEnumSchema("Sort order: 'newest' (default), 'oldest', 'most_frequent', or 'least_frequent'.", []string{"newest", "oldest", "most_frequent", "least_frequent"}),
				"limit": intSchema("Maximum number of error entries to return (default 50)."),
			}),
			Annotations: &ToolAnnotations{
				Title:        "Get Lua Error Logs",
				ReadOnlyHint: boolPtr(true),
			},
		},
		Handler: s.toolGetErrorLogs,
	})

	s.registerTool(toolDef{
		Tool: Tool{
			Name:        "get_load_impact",
			Description: "Analyze addon load impact scores, SavedVariables sizes, Lua file counts, and measured load times from !MundusProfiler.",
			InputSchema: objectSchema(map[string]any{
				"addon": stringSchema("Optional addon folder filter."),
				"limit": intSchema("Maximum number of entries to return (sorted highest impact first)."),
			}),
			Annotations: &ToolAnnotations{
				Title:        "Get Load Impact Metrics",
				ReadOnlyHint: boolPtr(true),
			},
		},
		Handler: s.toolGetLoadImpact,
	})

	s.registerTool(toolDef{
		Tool: Tool{
			Name:        "get_hook_collisions",
			Description: "Inspect ESO ZO_* UI hook registrations and multi-addon hook collision conflicts captured by !MundusInspector.",
			InputSchema: objectSchema(map[string]any{
				"conflicts_only": boolSchema("If true, return only hooks called by more than one addon."),
				"addon":          stringSchema("Optional filter for hooks involving a specific addon."),
				"target":         stringSchema("Optional filter for hook target function name."),
			}),
			Annotations: &ToolAnnotations{
				Title:        "Get Hook Collisions",
				ReadOnlyHint: boolPtr(true),
			},
		},
		Handler: s.toolGetHookCollisions,
	})

	s.registerTool(toolDef{
		Tool: Tool{
			Name:        "get_dependency_graph",
			Description: "Inspect the installed addon dependency graph, missing dependencies, and orphaned libraries.",
			InputSchema: objectSchema(map[string]any{
				"addon": stringSchema("Optional folder name to focus on a single addon's dependency node."),
			}),
			Annotations: &ToolAnnotations{
				Title:        "Get Dependency Graph",
				ReadOnlyHint: boolPtr(true),
			},
		},
		Handler: s.toolGetDependencyGraph,
	})

	s.registerTool(toolDef{
		Tool: Tool{
			Name:        "get_diagnostics_report",
			Description: "Generate Mundus's unified diagnostics report combining system environment, load impact, Lua error logs, and hook collisions.",
			InputSchema: objectSchema(map[string]any{
				"format": stringEnumSchema("Report format: 'markdown' (default) or 'json'.", []string{"markdown", "json"}),
			}),
			Annotations: &ToolAnnotations{
				Title:        "Get Diagnostics Report",
				ReadOnlyHint: boolPtr(true),
			},
		},
		Handler: s.toolGetDiagnosticsReport,
	})

	s.registerTool(toolDef{
		Tool: Tool{
			Name:        "list_profiles",
			Description: "List saved Mundus addon profiles and character-to-profile links.",
			InputSchema: objectSchema(map[string]any{
				"include_addons": boolSchema("If true, include each profile's enabled/disabled addon map."),
			}),
			Annotations: &ToolAnnotations{
				Title:        "List Addon Profiles",
				ReadOnlyHint: boolPtr(true),
			},
		},
		Handler: s.toolListProfiles,
	})

	s.registerTool(toolDef{
		Tool: Tool{
			Name:        "list_scopes",
			Description: "List discovered ESO accounts, characters, AddOnSettings scopes, and character-to-profile links.",
			InputSchema: objectSchema(nil),
			Annotations: &ToolAnnotations{
				Title:        "List Accounts & Scopes",
				ReadOnlyHint: boolPtr(true),
			},
		},
		Handler: s.toolListScopes,
	})

	s.registerTool(toolDef{
		Tool: Tool{
			Name:        "list_backups",
			Description: "List SavedVariables backups and storage backend metadata (redacting any credentials).",
			InputSchema: objectSchema(nil),
			Annotations: &ToolAnnotations{
				Title:        "List Backups",
				ReadOnlyHint: boolPtr(true),
			},
		},
		Handler: s.toolListBackups,
	})

	s.registerTool(toolDef{
		Tool: Tool{
			Name:        "list_contexts",
			Description: "List configured ESO installation contexts (e.g. Live, PTS) and active context without exposing tokens or secrets.",
			InputSchema: objectSchema(nil),
			Annotations: &ToolAnnotations{
				Title:        "List ESO Contexts",
				ReadOnlyHint: boolPtr(true),
			},
		},
		Handler: s.toolListContexts,
	})

	// === Opt-in write tools (gated behind AllowWrites: true) ===

	s.registerTool(toolDef{
		Tool: Tool{
			Name:        "enable_addon",
			Description: "Enable an installed addon in AddOnSettings.txt globally or for a specific scope.",
			InputSchema: objectSchemaRequired(map[string]any{
				"addon_dir":       stringSchema("Addon folder name to enable."),
				"scope":           stringSchema("Optional scope ('global', 'account:@User', 'char:Server-Name'). Defaults to global."),
				"sync_characters": boolSchema("When enabling globally or for an account, also sync character sections (default true)."),
			}, "addon_dir"),
			Annotations: &ToolAnnotations{
				Title:           "Enable Addon",
				ReadOnlyHint:    boolPtr(false),
				DestructiveHint: boolPtr(false),
				IdempotentHint:  boolPtr(true),
			},
		},
		IsWrite: true,
		Handler: func(ctx context.Context, args map[string]any) (string, error) {
			return s.toolSetAddonEnabled(ctx, args, true)
		},
	})

	s.registerTool(toolDef{
		Tool: Tool{
			Name:        "disable_addon",
			Description: "Disable an installed addon in AddOnSettings.txt globally or for a specific scope.",
			InputSchema: objectSchemaRequired(map[string]any{
				"addon_dir":       stringSchema("Addon folder name to disable."),
				"scope":           stringSchema("Optional scope ('global', 'account:@User', 'char:Server-Name'). Defaults to global."),
				"sync_characters": boolSchema("When disabling globally or for an account, also sync character sections (default true)."),
			}, "addon_dir"),
			Annotations: &ToolAnnotations{
				Title:           "Disable Addon",
				ReadOnlyHint:    boolPtr(false),
				DestructiveHint: boolPtr(false),
				IdempotentHint:  boolPtr(true),
			},
		},
		IsWrite: true,
		Handler: func(ctx context.Context, args map[string]any) (string, error) {
			return s.toolSetAddonEnabled(ctx, args, false)
		},
	})

	s.registerTool(toolDef{
		Tool: Tool{
			Name:        "install_addon",
			Description: "Download and install an addon by provider ID or URL (e.g. '7' or 'mundus:mundus-profiler'). Respects Privacy Framework.",
			InputSchema: objectSchemaRequired(map[string]any{
				"addon_id": stringSchema("Addon ID, provider-prefixed ID, or ESOUI/Mundus URL."),
			}, "addon_id"),
			Annotations: &ToolAnnotations{
				Title:           "Install Addon",
				ReadOnlyHint:    boolPtr(false),
				DestructiveHint: boolPtr(false),
				OpenWorldHint:   boolPtr(true),
			},
		},
		IsWrite: true,
		Handler: s.toolInstallAddon,
	})

	s.registerTool(toolDef{
		Tool: Tool{
			Name:        "update_addons",
			Description: "Update specific managed addons by ID, or update all outdated addons when addon_ids is omitted. Respects Privacy Framework.",
			InputSchema: objectSchema(map[string]any{
				"addon_ids": map[string]any{
					"type":        "array",
					"description": "Optional list of addon IDs to update. If omitted, updates all outdated non-ignored addons.",
					"items":       map[string]any{"type": "string"},
				},
			}),
			Annotations: &ToolAnnotations{
				Title:           "Update Addons",
				ReadOnlyHint:    boolPtr(false),
				DestructiveHint: boolPtr(false),
				OpenWorldHint:   boolPtr(true),
			},
		},
		IsWrite: true,
		Handler: s.toolUpdateAddons,
	})

	s.registerTool(toolDef{
		Tool: Tool{
			Name:        "create_backup",
			Description: "Create a SavedVariables + addon profile backup snapshot before making changes.",
			InputSchema: objectSchema(map[string]any{
				"label": stringSchema("Optional descriptive label for the backup archive."),
			}),
			Annotations: &ToolAnnotations{
				Title:           "Create Backup Snapshot",
				ReadOnlyHint:    boolPtr(false),
				DestructiveHint: boolPtr(false),
			},
		},
		IsWrite: true,
		Handler: s.toolCreateBackup,
	})

	s.registerTool(toolDef{
		Tool: Tool{
			Name:        "apply_profile",
			Description: "Apply a saved Mundus addon profile to AddOnSettings.txt.",
			InputSchema: objectSchemaRequired(map[string]any{
				"profile_id":      stringSchema("Profile UUID to apply."),
				"target_scope":    stringSchema("Optional target scope override ('global', 'account:@User', 'char:Server-Name')."),
				"sync_characters": boolSchema("Sync character sections when applying globally or per-account (default true)."),
			}, "profile_id"),
			Annotations: &ToolAnnotations{
				Title:           "Apply Addon Profile",
				ReadOnlyHint:    boolPtr(false),
				DestructiveHint: boolPtr(false),
			},
		},
		IsWrite: true,
		Handler: s.toolApplyProfile,
	})
}

func (s *Server) requireAddonManager() error {
	if s.deps.AddonManager == nil {
		return fmt.Errorf("addon manager is not initialized")
	}
	return nil
}

func (s *Server) requireAddonUpdatesPrivacy() error {
	if s.deps.Store == nil {
		return fmt.Errorf("store is not initialized")
	}
	cfg, err := s.deps.Store.GetConfig()
	if err != nil {
		return fmt.Errorf("failed to read configuration: %w", err)
	}
	return privacy.RequireEnabled(cfg, privacy.ServiceAddonUpdates)
}

func (s *Server) toolListInstalledAddons(_ context.Context, args map[string]any) (string, error) {
	if err := s.requireAddonManager(); err != nil {
		return "", err
	}
	scope := getStringArg(args, "scope")
	filter := getStringArg(args, "filter")

	var addons []domain.Addon
	var err error
	if scope != "" {
		addons, err = s.deps.AddonManager.ListInstalledForScope(scope)
	} else if filter != "" {
		addons, err = s.deps.AddonManager.SearchInstalled(filter)
		filter = "" // already filtered
	} else {
		addons, err = s.deps.AddonManager.ListInstalled()
	}
	if err != nil {
		return "", err
	}

	if filter != "" {
		searchCtx := search.SearchContext{}
		if graph, gErr := s.deps.AddonManager.GetDependencyGraph(); gErr == nil {
			searchCtx.DependencyGraph = &graph
		}
		if s.deps.Store != nil {
			if cfg, cErr := s.deps.Store.GetConfig(); cErr == nil {
				searchCtx.FollowedAuthors = cfg.FollowedAuthors
			}
		}
		addons = search.FilterAndRankInstalled(addons, filter, searchCtx)
	}

	type addonSummary struct {
		ID           string   `json:"id"`
		Name         string   `json:"name"`
		Folder       string   `json:"folder"`
		Version      string   `json:"version"`
		Author       string   `json:"author"`
		Status       string   `json:"status"`
		Provider     string   `json:"provider,omitempty"`
		IsEnabled    bool     `json:"is_enabled"`
		Dependencies []string `json:"dependencies,omitempty"`
		Ignored      bool     `json:"ignored,omitempty"`
	}

	items := make([]addonSummary, 0, len(addons))
	for _, a := range addons {
		items = append(items, addonSummary{
			ID:           a.Metadata.ID,
			Name:         domain.CleanString(a.Metadata.Name),
			Folder:       filepath.Base(a.InstalledPath),
			Version:      a.Metadata.Version,
			Author:       domain.CleanString(a.Metadata.Author),
			Status:       string(a.Status),
			Provider:     a.Metadata.ProviderName,
			IsEnabled:    a.IsEnabled,
			Dependencies: a.Metadata.Dependencies,
			Ignored:      a.Metadata.Ignored,
		})
	}

	return marshalJSON(map[string]any{
		"scope":  scope,
		"count":  len(items),
		"addons": items,
	})
}

func (s *Server) toolGetAddonDetails(_ context.Context, args map[string]any) (string, error) {
	if err := s.requireAddonManager(); err != nil {
		return "", err
	}
	addonID := getStringArg(args, "addon_id")
	folder := getStringArg(args, "folder")
	if addonID == "" && folder == "" {
		return "", fmt.Errorf("at least one of 'addon_id' or 'folder' is required")
	}

	installed, err := s.deps.AddonManager.ListInstalled()
	if err != nil {
		return "", err
	}

	var matched *domain.Addon
	for i := range installed {
		a := &installed[i]
		fName := filepath.Base(a.InstalledPath)
		if addonID != "" && strings.EqualFold(a.Metadata.ID, addonID) {
			matched = a
			break
		}
		if folder != "" && (strings.EqualFold(fName, folder) || strings.EqualFold(a.ManifestName, folder)) {
			matched = a
			break
		}
	}

	lookupFolder := folder
	if matched != nil {
		lookupFolder = filepath.Base(matched.InstalledPath)
		if addonID == "" {
			addonID = matched.Metadata.ID
		}
	}

	var dependentNames []string
	if lookupFolder != "" {
		if deps, dErr := s.deps.AddonManager.GetDependents(lookupFolder); dErr == nil {
			for _, d := range deps {
				dependentNames = append(dependentNames, filepath.Base(d.InstalledPath))
			}
		}
	}

	var remoteMeta *domain.AddonMetadata
	if addonID != "" && s.requireAddonUpdatesPrivacy() == nil {
		if rm, rErr := s.deps.AddonManager.GetAddonDetails(addonID); rErr == nil {
			remoteMeta = rm
		}
	}

	if matched == nil && remoteMeta == nil {
		return "", fmt.Errorf("addon not found (addon_id=%q, folder=%q)", addonID, folder)
	}

	return marshalJSON(map[string]any{
		"installed":  matched,
		"dependents": dependentNames,
		"remote":     remoteMeta,
	})
}

func (s *Server) toolSearchCatalog(_ context.Context, args map[string]any) (string, error) {
	if err := s.requireAddonManager(); err != nil {
		return "", err
	}
	if err := s.requireAddonUpdatesPrivacy(); err != nil {
		return "", err
	}

	query := getStringArg(args, "query")
	if query == "" {
		return "", fmt.Errorf("query is required")
	}

	provID := domain.ProviderID(getStringArg(args, "provider"))
	results, err := s.deps.AddonManager.Search(query, domain.ProviderInfo{ID: provID})
	if err != nil {
		return "", err
	}

	return marshalJSON(map[string]any{
		"query":   query,
		"count":   len(results),
		"results": results,
	})
}

func (s *Server) toolCheckUpdates(_ context.Context, args map[string]any) (string, error) {
	if err := s.requireAddonManager(); err != nil {
		return "", err
	}
	if err := s.requireAddonUpdatesPrivacy(); err != nil {
		return "", err
	}

	if getBoolArg(args, "force", false) {
		s.deps.AddonManager.ClearCache()
	}

	updates, err := s.deps.AddonManager.CheckUpdates(nil)
	if err != nil {
		return "", err
	}

	return marshalJSON(map[string]any{
		"count":   len(updates),
		"updates": updates,
	})
}

func (s *Server) toolGetErrorLogs(_ context.Context, args map[string]any) (string, error) {
	if err := s.requireAddonManager(); err != nil {
		return "", err
	}

	logs, err := s.deps.AddonManager.GetErrorLogs()
	if err != nil {
		return "", err
	}

	addonFilter := strings.ToLower(getStringArg(args, "addon"))
	if addonFilter != "" {
		filtered := make([]domain.ErrorLogEntry, 0, len(logs))
		for _, entry := range logs {
			if strings.Contains(strings.ToLower(entry.SuspectedAddon), addonFilter) ||
				strings.Contains(strings.ToLower(entry.Message), addonFilter) {
				filtered = append(filtered, entry)
			}
		}
		logs = filtered
	}

	sortMode := strings.ToLower(getStringArg(args, "sort"))
	if sortMode == "" {
		sortMode = "newest"
	}
	sort.Slice(logs, func(i, j int) bool {
		switch sortMode {
		case "oldest":
			return logs[i].Timestamp < logs[j].Timestamp
		case "most_frequent":
			return logs[i].Count > logs[j].Count
		case "least_frequent":
			return logs[i].Count < logs[j].Count
		default: // newest
			return logs[i].Timestamp > logs[j].Timestamp
		}
	})

	limit := getIntArg(args, "limit", 50)
	total := len(logs)
	if limit > 0 && len(logs) > limit {
		logs = logs[:limit]
	}

	return marshalJSON(map[string]any{
		"total_recorded": total,
		"returned":       len(logs),
		"sort":           sortMode,
		"errors":         logs,
	})
}

func (s *Server) toolGetLoadImpact(_ context.Context, args map[string]any) (string, error) {
	if err := s.requireAddonManager(); err != nil {
		return "", err
	}

	metricsMap, err := s.deps.AddonManager.AnalyzeLoadImpact()
	if err != nil {
		return "", err
	}

	addonFilter := strings.ToLower(getStringArg(args, "addon"))
	type loadItem struct {
		Folder          string `json:"folder"`
		ImpactScore     int    `json:"impact_score"`
		ImpactLevel     string `json:"impact_level"`
		FolderSizeBytes int64  `json:"folder_size_bytes"`
		SVSizeBytes     int64  `json:"sv_size_bytes"`
		LuaFileCount    int    `json:"lua_file_count"`
		MeasuredLoadMs  *int64 `json:"measured_load_ms,omitempty"`
	}

	items := make([]loadItem, 0, len(metricsMap))
	totalScore := 0
	for folder, m := range metricsMap {
		if addonFilter != "" && !strings.Contains(strings.ToLower(folder), addonFilter) {
			continue
		}
		totalScore += m.ImpactScore
		items = append(items, loadItem{
			Folder:          folder,
			ImpactScore:     m.ImpactScore,
			ImpactLevel:     m.ImpactLevel,
			FolderSizeBytes: m.FolderSizeBytes,
			SVSizeBytes:     m.SVSizeBytes,
			LuaFileCount:    m.LuaFileCount,
			MeasuredLoadMs:  m.MeasuredLoadMs,
		})
	}

	sort.Slice(items, func(i, j int) bool {
		if items[i].ImpactScore != items[j].ImpactScore {
			return items[i].ImpactScore > items[j].ImpactScore
		}
		return items[i].Folder < items[j].Folder
	})

	limit := getIntArg(args, "limit", 0)
	if limit > 0 && len(items) > limit {
		items = items[:limit]
	}

	return marshalJSON(map[string]any{
		"total_score": totalScore,
		"count":       len(items),
		"metrics":     items,
	})
}

func (s *Server) toolGetHookCollisions(_ context.Context, args map[string]any) (string, error) {
	if err := s.requireAddonManager(); err != nil {
		return "", err
	}

	hooks, err := s.deps.AddonManager.GetHookCollisions()
	if err != nil {
		return "", err
	}

	conflictsOnly := getBoolArg(args, "conflicts_only", false)
	addonFilter := strings.ToLower(getStringArg(args, "addon"))
	targetFilter := strings.ToLower(getStringArg(args, "target"))

	filtered := make([]domain.HookCollision, 0, len(hooks))
	for _, h := range hooks {
		if conflictsOnly && len(h.Callers) <= 1 {
			continue
		}
		if targetFilter != "" && !strings.Contains(strings.ToLower(h.Target), targetFilter) {
			continue
		}
		if addonFilter != "" {
			matched := false
			for _, c := range h.Callers {
				if strings.Contains(strings.ToLower(c.Addon), addonFilter) {
					matched = true
					break
				}
			}
			if !matched {
				continue
			}
		}
		filtered = append(filtered, h)
	}

	return marshalJSON(map[string]any{
		"count": len(filtered),
		"hooks": filtered,
	})
}

func (s *Server) toolGetDependencyGraph(_ context.Context, args map[string]any) (string, error) {
	if err := s.requireAddonManager(); err != nil {
		return "", err
	}

	graph, err := s.deps.AddonManager.GetDependencyGraph()
	if err != nil {
		return "", err
	}

	addon := getStringArg(args, "addon")
	if addon != "" {
		for k, node := range graph.Nodes {
			if strings.EqualFold(k, addon) {
				return marshalJSON(map[string]any{
					"folder": k,
					"node":   node,
				})
			}
		}
		return "", fmt.Errorf("addon folder %q not found in dependency graph", addon)
	}

	return marshalJSON(graph)
}

func (s *Server) toolGetDiagnosticsReport(_ context.Context, args map[string]any) (string, error) {
	if err := s.requireAddonManager(); err != nil {
		return "", err
	}
	format := getStringArg(args, "format")
	if format == "" {
		format = "markdown"
	}
	return s.deps.AddonManager.GenerateDiagnosticsReport(format)
}

func (s *Server) toolListProfiles(_ context.Context, args map[string]any) (string, error) {
	if s.deps.ProfileManager == nil {
		return "", fmt.Errorf("profile manager is not initialized")
	}

	profiles, err := s.deps.ProfileManager.ListProfiles()
	if err != nil {
		return "", err
	}
	links, _ := s.deps.ProfileManager.GetProfileLinks()

	includeAddons := getBoolArg(args, "include_addons", false)
	if includeAddons {
		type enrichedProfile struct {
			ID                string               `json:"id"`
			Name              string               `json:"name"`
			SourceScope       string               `json:"source_scope,omitempty"`
			ParentID          string               `json:"parent_id,omitempty"`
			LinkedCharacters  []string             `json:"linked_characters,omitempty"`
			AutoLinkedChars   []string             `json:"auto_linked_characters,omitempty"`
			AutoLinkTags      []string             `json:"auto_link_tags,omitempty"`
			AutoLinkMatchMode string               `json:"auto_link_match_mode,omitempty"`
			AddonTagRules     []profile.AddonTagRule `json:"addon_tag_rules,omitempty"`
			Addons            map[string]bool      `json:"addons,omitempty"`
		}
		out := make([]enrichedProfile, 0, len(profiles))
		for _, p := range profiles {
			addonMap, _ := s.deps.ProfileManager.GetProfileAddonMap(p.ID)
			out = append(out, enrichedProfile{
				ID:                p.ID,
				Name:              p.Name,
				SourceScope:       p.SourceScope,
				ParentID:          p.ParentID,
				LinkedCharacters:  p.LinkedCharacters,
				AutoLinkedChars:   p.AutoLinkedChars,
				AutoLinkTags:      p.AutoLinkTags,
				AutoLinkMatchMode: p.AutoLinkMatchMode,
				AddonTagRules:     p.AddonTagRules,
				Addons:            addonMap,
			})
		}
		return marshalJSON(map[string]any{
			"count":    len(out),
			"profiles": out,
			"links":    links,
		})
	}

	return marshalJSON(map[string]any{
		"count":    len(profiles),
		"profiles": profiles,
		"links":    links,
	})
}

func (s *Server) toolListScopes(_ context.Context, _ map[string]any) (string, error) {
	if err := s.requireAddonManager(); err != nil {
		return "", err
	}

	scopes, err := s.deps.AddonManager.GetAddonScopes()
	if err != nil {
		return "", err
	}
	links, _ := s.deps.AddonManager.GetProfileLinks()

	return marshalJSON(map[string]any{
		"accounts":      scopes.Accounts,
		"characters":    scopes.Characters,
		"profile_links": links,
	})
}

func (s *Server) toolListBackups(_ context.Context, _ map[string]any) (string, error) {
	if s.deps.BackupManager == nil {
		return "", fmt.Errorf("backup manager is not initialized")
	}

	backups, err := s.deps.BackupManager.ListBackups()
	if err != nil {
		return "", err
	}
	provider, location, _ := s.deps.BackupManager.GetStorageLocation()

	return marshalJSON(map[string]any{
		"provider": provider,
		"location": location,
		"count":    len(backups),
		"backups":  backups,
	})
}

func (s *Server) toolListContexts(_ context.Context, _ map[string]any) (string, error) {
	if s.deps.Store == nil {
		return "", fmt.Errorf("store is not initialized")
	}
	cfg, err := s.deps.Store.GetConfig()
	if err != nil {
		return "", err
	}
	activeCtx := s.deps.Store.GetActiveContext()
	if activeCtx == "" {
		activeCtx = cfg.DefaultContext
	}

	// Sanitized projection: never serialize raw store.Config (contains APIKeys, CloudDestinations OAuth/S3/Azure secrets, SocialToken, MCPAuthToken).
	type sanitizedContext struct {
		Name               string `json:"name"`
		AddonPath          string `json:"addon_path"`
		SavedVariablesPath string `json:"saved_variables_path"`
		IsDefault          bool   `json:"is_default"`
		IsActive           bool   `json:"is_active"`
	}

	names := make([]string, 0, len(cfg.Contexts))
	for k := range cfg.Contexts {
		names = append(names, k)
	}
	sort.Strings(names)

	contexts := make([]sanitizedContext, 0, len(names))
	for _, name := range names {
		c := cfg.Contexts[name]
		contexts = append(contexts, sanitizedContext{
			Name:               c.Name,
			AddonPath:          c.AddonPath,
			SavedVariablesPath: c.SavedVariablesPath,
			IsDefault:          name == cfg.DefaultContext,
			IsActive:           name == activeCtx,
		})
	}

	return marshalJSON(map[string]any{
		"active_context":  activeCtx,
		"default_context": cfg.DefaultContext,
		"contexts":        contexts,
	})
}

func (s *Server) toolSetAddonEnabled(_ context.Context, args map[string]any, enabled bool) (string, error) {
	if err := s.requireAddonManager(); err != nil {
		return "", err
	}
	addonDir := getStringArg(args, "addon_dir")
	if addonDir == "" {
		return "", fmt.Errorf("addon_dir is required")
	}
	scope := getStringArg(args, "scope")
	syncChars := getBoolArg(args, "sync_characters", true)

	if err := s.deps.AddonManager.SetAddonEnabledForScope(addonDir, enabled, scope, syncChars); err != nil {
		return "", err
	}

	return marshalJSON(map[string]any{
		"addon_dir":       addonDir,
		"enabled":         enabled,
		"scope":           scope,
		"sync_characters": syncChars,
		"status":          "ok",
	})
}

func (s *Server) toolInstallAddon(_ context.Context, args map[string]any) (string, error) {
	if err := s.requireAddonManager(); err != nil {
		return "", err
	}
	if err := s.requireAddonUpdatesPrivacy(); err != nil {
		return "", err
	}
	rawID := getStringArg(args, "addon_id")
	if rawID == "" {
		return "", fmt.Errorf("addon_id is required")
	}
	id := manager.ParseAddonID(rawID)
	if id == "" {
		return "", fmt.Errorf("invalid addon ID or URL: %s", rawID)
	}

	meta, err := s.deps.AddonManager.Install(id)
	if err != nil {
		return "", err
	}

	return marshalJSON(map[string]any{
		"status":  "installed",
		"addon":   meta,
	})
}

func (s *Server) toolUpdateAddons(_ context.Context, args map[string]any) (string, error) {
	if err := s.requireAddonManager(); err != nil {
		return "", err
	}
	if err := s.requireAddonUpdatesPrivacy(); err != nil {
		return "", err
	}

	targetIDs := getStringSliceArg(args, "addon_ids")
	if len(targetIDs) == 0 {
		updates, err := s.deps.AddonManager.CheckUpdates(nil)
		if err != nil {
			return "", err
		}
		for _, u := range updates {
			if !u.Ignored && u.ID != "" {
				targetIDs = append(targetIDs, u.ID)
			}
		}
	}

	if len(targetIDs) == 0 {
		return marshalJSON(map[string]any{
			"updated": []any{},
			"failed":  []any{},
			"message": "All managed addons are up to date.",
		})
	}

	type updatedEntry struct {
		ID      string `json:"id"`
		Name    string `json:"name"`
		Version string `json:"version"`
	}
	type failedEntry struct {
		ID    string `json:"id"`
		Error string `json:"error"`
	}

	updated := make([]updatedEntry, 0, len(targetIDs))
	failed := make([]failedEntry, 0)
	for _, rawID := range targetIDs {
		id := manager.ParseAddonID(rawID)
		if id == "" {
			id = rawID
		}
		meta, err := s.deps.AddonManager.Install(id)
		if err != nil {
			failed = append(failed, failedEntry{ID: id, Error: err.Error()})
			continue
		}
		updated = append(updated, updatedEntry{
			ID:      meta.ID,
			Name:    meta.Name,
			Version: meta.Version,
		})
	}

	return marshalJSON(map[string]any{
		"updated": updated,
		"failed":  failed,
	})
}

func (s *Server) toolCreateBackup(_ context.Context, args map[string]any) (string, error) {
	if s.deps.BackupManager == nil {
		return "", fmt.Errorf("backup manager is not initialized")
	}
	label := getStringArg(args, "label")
	if err := s.deps.BackupManager.CreateBackup(label); err != nil {
		return "", err
	}
	return marshalJSON(map[string]any{
		"status": "created",
		"label":  label,
	})
}

func (s *Server) toolApplyProfile(_ context.Context, args map[string]any) (string, error) {
	if s.deps.ProfileManager == nil {
		return "", fmt.Errorf("profile manager is not initialized")
	}
	profileID := getStringArg(args, "profile_id")
	if profileID == "" {
		return "", fmt.Errorf("profile_id is required")
	}
	targetScope := getStringArg(args, "target_scope")
	syncChars := getBoolArg(args, "sync_characters", true)

	if err := s.deps.ProfileManager.ApplyProfileWithScope(profileID, targetScope, syncChars); err != nil {
		return "", err
	}
	return marshalJSON(map[string]any{
		"status":          "applied",
		"profile_id":      profileID,
		"target_scope":    targetScope,
		"sync_characters": syncChars,
	})
}

// === Schema & argument helpers ===

func objectSchema(props map[string]any) map[string]any {
	if props == nil {
		props = map[string]any{}
	}
	return map[string]any{
		"type":       "object",
		"properties": props,
	}
}

func objectSchemaRequired(props map[string]any, required ...string) map[string]any {
	s := objectSchema(props)
	s["required"] = required
	return s
}

func stringSchema(desc string) map[string]any {
	return map[string]any{"type": "string", "description": desc}
}

func stringEnumSchema(desc string, values []string) map[string]any {
	return map[string]any{"type": "string", "description": desc, "enum": values}
}

func boolSchema(desc string) map[string]any {
	return map[string]any{"type": "boolean", "description": desc}
}

func intSchema(desc string) map[string]any {
	return map[string]any{"type": "integer", "description": desc}
}

func getStringArg(args map[string]any, key string) string {
	v, ok := args[key]
	if !ok || v == nil {
		return ""
	}
	s, ok := v.(string)
	if !ok {
		return ""
	}
	return strings.TrimSpace(s)
}

func getBoolArg(args map[string]any, key string, def bool) bool {
	v, ok := args[key]
	if !ok || v == nil {
		return def
	}
	b, ok := v.(bool)
	if !ok {
		return def
	}
	return b
}

func getIntArg(args map[string]any, key string, def int) int {
	v, ok := args[key]
	if !ok || v == nil {
		return def
	}
	switch n := v.(type) {
	case float64:
		return int(n)
	case int:
		return n
	case int64:
		return int(n)
	default:
		return def
	}
}

func getStringSliceArg(args map[string]any, key string) []string {
	v, ok := args[key]
	if !ok || v == nil {
		return nil
	}
	raw, ok := v.([]any)
	if !ok {
		if strSlice, ok2 := v.([]string); ok2 {
			return strSlice
		}
		return nil
	}
	out := make([]string, 0, len(raw))
	for _, item := range raw {
		if s, ok := item.(string); ok && strings.TrimSpace(s) != "" {
			out = append(out, strings.TrimSpace(s))
		}
	}
	return out
}

func marshalJSON(v any) (string, error) {
	b, err := json.MarshalIndent(v, "", "  ")
	if err != nil {
		return "", err
	}
	return string(b), nil
}
