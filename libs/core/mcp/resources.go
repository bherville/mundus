package mcp

import (
	"context"
	"fmt"
)

func (s *Server) registerResource(def resourceDef) {
	s.resources = append(s.resources, def)
	s.resourceMap[def.Resource.URI] = def
}

func (s *Server) registerPrompt(def promptDef) {
	s.prompts = append(s.prompts, def)
	s.promptMap[def.Prompt.Name] = def
}

func (s *Server) registerResources() {
	s.registerResource(resourceDef{
		Resource: Resource{
			URI:         "mundus://diagnostics/report",
			Name:        "Mundus Diagnostics Report",
			Description: "Unified Markdown diagnostics report covering environment, load impact, Lua errors, and hook collisions.",
			MimeType:    "text/markdown",
		},
		Handler: func(ctx context.Context) (string, string, error) {
			if err := s.requireAddonManager(); err != nil {
				return "", "", err
			}
			report, err := s.deps.AddonManager.GenerateDiagnosticsReport("markdown")
			return report, "text/markdown", err
		},
	})

	s.registerResource(resourceDef{
		Resource: Resource{
			URI:         "mundus://diagnostics/errors",
			Name:        "Lua Runtime Error Logs",
			Description: "Recorded in-game Lua error logs captured by !MundusReporter.",
			MimeType:    "application/json",
		},
		Handler: func(ctx context.Context) (string, string, error) {
			text, err := s.toolGetErrorLogs(ctx, map[string]any{"limit": 100})
			return text, "application/json", err
		},
	})

	s.registerResource(resourceDef{
		Resource: Resource{
			URI:         "mundus://diagnostics/hooks",
			Name:        "Hook Collision Audit",
			Description: "Recorded ZO_* hook registrations and collisions captured by !MundusInspector.",
			MimeType:    "application/json",
		},
		Handler: func(ctx context.Context) (string, string, error) {
			text, err := s.toolGetHookCollisions(ctx, map[string]any{})
			return text, "application/json", err
		},
	})

	s.registerResource(resourceDef{
		Resource: Resource{
			URI:         "mundus://diagnostics/load",
			Name:        "Addon Load Impact Metrics",
			Description: "Addon load impact scores, SavedVariables sizes, and !MundusProfiler measured load times.",
			MimeType:    "application/json",
		},
		Handler: func(ctx context.Context) (string, string, error) {
			text, err := s.toolGetLoadImpact(ctx, map[string]any{})
			return text, "application/json", err
		},
	})

	s.registerResource(resourceDef{
		Resource: Resource{
			URI:         "mundus://addons/installed",
			Name:        "Installed Addons Inventory",
			Description: "Complete JSON inventory of installed ESO addons, versions, enabled states, and dependencies.",
			MimeType:    "application/json",
		},
		Handler: func(ctx context.Context) (string, string, error) {
			text, err := s.toolListInstalledAddons(ctx, map[string]any{})
			return text, "application/json", err
		},
	})

	s.registerResource(resourceDef{
		Resource: Resource{
			URI:         "mundus://profiles",
			Name:        "Saved Addon Profiles",
			Description: "Saved Mundus addon loadout profiles and character links.",
			MimeType:    "application/json",
		},
		Handler: func(ctx context.Context) (string, string, error) {
			text, err := s.toolListProfiles(ctx, map[string]any{})
			return text, "application/json", err
		},
	})
}

func (s *Server) registerPrompts() {
	s.registerPrompt(promptDef{
		Prompt: Prompt{
			Name:        "diagnose_lua_errors",
			Description: "Analyze recorded ESO Lua runtime errors, correlate suspected addons with hook collisions and dependencies, and suggest fixes.",
			Arguments: []PromptArgument{
				{
					Name:        "addon",
					Description: "Optional addon name or folder to focus the diagnosis on.",
					Required:    false,
				},
			},
		},
		Handler: func(_ context.Context, args map[string]string) (GetPromptResult, error) {
			focus := ""
			if addon := args["addon"]; addon != "" {
				focus = fmt.Sprintf(" Focus especially on addon %q.", addon)
			}
			msg := fmt.Sprintf(
				"Please diagnose the user's Elder Scrolls Online Lua errors.%s\n\n"+
					"Follow these steps:\n"+
					"1. Call `get_error_logs` (pass `addon` if specified) to inspect recent Lua stack traces and occurrence counts.\n"+
					"2. Call `get_hook_collisions` (with `conflicts_only: true` first) to check if multiple addons are hooking the same ZO_* functions involved in the errors.\n"+
					"3. Call `list_installed_addons` and `get_dependency_graph` to check whether the suspected addon(s) are outdated, missing dependencies, or disabled/conflicting.\n"+
					"4. Summarize root causes clearly, identify the responsible addon(s), and recommend concrete actions (updating, disabling, resolving missing libraries, or clearing stale SavedVariables).",
				focus,
			)
			return GetPromptResult{
				Description: "Guided ESO Lua error diagnosis workflow",
				Messages: []PromptMessage{
					{
						Role:    "user",
						Content: ContentBlock{Type: "text", Text: msg},
					},
				},
			}, nil
		},
	})

	s.registerPrompt(promptDef{
		Prompt: Prompt{
			Name:        "optimize_performance",
			Description: "Inspect ESO addon load impact scores, SavedVariables bloat, and measured load times to improve UI load and frame performance.",
			Arguments: []PromptArgument{
				{
					Name:        "addon",
					Description: "Optional addon folder to analyze specifically.",
					Required:    false,
				},
			},
		},
		Handler: func(_ context.Context, args map[string]string) (GetPromptResult, error) {
			focus := ""
			if addon := args["addon"]; addon != "" {
				focus = fmt.Sprintf(" Pay special attention to %q.", addon)
			}
			msg := fmt.Sprintf(
				"Please audit the user's ESO addon performance and load impact.%s\n\n"+
					"Follow these steps:\n"+
					"1. Call `get_load_impact` to inspect total impact score, high-impact addons, SavedVariables sizes (check for multi-MB bloat from trading/price history addons), and measured load times from !MundusProfiler.\n"+
					"2. Call `get_diagnostics_report` (markdown) for an overall view including hook conflicts and error spam (repeated Lua errors hurt FPS).\n"+
					"3. Call `list_scopes` and `list_profiles` to see if heavy addons can be scoped to specific characters (e.g. crafting/trading characters only) rather than enabled globally.\n"+
					"4. Provide prioritized, actionable recommendations.",
				focus,
			)
			return GetPromptResult{
				Description: "Guided ESO addon performance optimization workflow",
				Messages: []PromptMessage{
					{
						Role:    "user",
						Content: ContentBlock{Type: "text", Text: msg},
					},
				},
			}, nil
		},
	})

	s.registerPrompt(promptDef{
		Prompt: Prompt{
			Name:        "audit_dependencies",
			Description: "Audit installed ESO addons for missing required libraries, orphaned libraries, unmanaged folders, and available updates.",
		},
		Handler: func(_ context.Context, _ map[string]string) (GetPromptResult, error) {
			msg := "Please audit the user's ESO addon dependencies and installation health.\n\n" +
				"Follow these steps:\n" +
				"1. Call `get_dependency_graph` to identify orphaned libraries and missing dependency links.\n" +
				"2. Call `list_installed_addons` with `filter: \"status:unmanaged\"` (and overall `list_installed_addons`) to spot unmanaged or conflicting folders.\n" +
				"3. If online update checking is enabled in privacy settings, call `check_updates` to see which addons/libraries are outdated.\n" +
				"4. Present a clean summary of missing libraries, orphaned libraries safe to remove, unmanaged folders, and outdated addons."
			return GetPromptResult{
				Description: "Guided ESO addon dependency & health audit",
				Messages: []PromptMessage{
					{
						Role:    "user",
						Content: ContentBlock{Type: "text", Text: msg},
					},
				},
			}, nil
		},
	})
}
