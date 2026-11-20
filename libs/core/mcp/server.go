package mcp

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"

	"gitlab.com/bherville/mundus/libs/core/backup"
	"gitlab.com/bherville/mundus/libs/core/manager"
	"gitlab.com/bherville/mundus/libs/core/profile"
	"gitlab.com/bherville/mundus/libs/core/store"
	"gitlab.com/bherville/mundus/libs/core/vendors"
)

// Dependencies groups the shared core managers and store required by the MCP server.
type Dependencies struct {
	Store          store.LocalStorer
	AddonManager   *manager.AddonManager
	ProfileManager *profile.Manager
	BackupManager  *backup.Manager
	VendorManager  *vendors.Manager
	AppVersion     string
}

// Options configures behavioral guarantees of the MCP server.
type Options struct {
	AllowWrites bool
}

type toolHandler func(ctx context.Context, args map[string]any) (string, error)

type toolDef struct {
	Tool      Tool
	IsWrite   bool
	Handler   toolHandler
}

type resourceHandler func(ctx context.Context) (string, string, error)

type resourceDef struct {
	Resource Resource
	Handler  resourceHandler
}

type promptHandler func(ctx context.Context, args map[string]string) (GetPromptResult, error)

type promptDef struct {
	Prompt  Prompt
	Handler promptHandler
}

// ToolSummary describes an MCP tool for CLI listing and diagnostics.
type ToolSummary struct {
	Name        string `json:"name"`
	Mode        string `json:"mode"`
	Description string `json:"description"`
}

// Server implements Mundus's Model Context Protocol server over JSON-RPC 2.0.
type Server struct {
	deps        Dependencies
	opts        Options
	tools       []toolDef
	toolMap     map[string]toolDef
	resources   []resourceDef
	resourceMap map[string]resourceDef
	prompts     []promptDef
	promptMap   map[string]promptDef
}

// NewServer constructs a new MCP Server with registered tools, resources, and prompts.
func NewServer(deps Dependencies, opts Options) *Server {
	s := &Server{
		deps:        deps,
		opts:        opts,
		toolMap:     make(map[string]toolDef),
		resourceMap: make(map[string]resourceDef),
		promptMap:   make(map[string]promptDef),
	}
	s.registerTools()
	s.registerResources()
	s.registerPrompts()
	return s
}

// AllowWrites reports whether mutation tools are enabled on this server instance.
func (s *Server) AllowWrites() bool {
	return s.opts.AllowWrites
}

// ToolCount returns the number of tools currently exposed by this server.
func (s *Server) ToolCount() int {
	return len(s.ListTools())
}

// ListTools returns the MCP Tool descriptors visible under the current AllowWrites policy.
func (s *Server) ListTools() []Tool {
	out := make([]Tool, 0, len(s.tools))
	for _, td := range s.tools {
		if td.IsWrite && !s.opts.AllowWrites {
			continue
		}
		out = append(out, td.Tool)
	}
	return out
}

// SummarizeTools returns human/CLI-friendly metadata for tools visible under the current policy.
func (s *Server) SummarizeTools() []ToolSummary {
	out := make([]ToolSummary, 0, len(s.tools))
	for _, td := range s.tools {
		if td.IsWrite && !s.opts.AllowWrites {
			continue
		}
		mode := "read-only"
		if td.IsWrite {
			mode = "write"
		}
		out = append(out, ToolSummary{
			Name:        td.Tool.Name,
			Mode:        mode,
			Description: td.Tool.Description,
		})
	}
	return out
}

// HandleMessage parses a raw JSON-RPC 2.0 payload and dispatches it.
// Returns (responseBytes, shouldRespond, error). Notifications produce shouldRespond=false.
func (s *Server) HandleMessage(ctx context.Context, raw []byte) ([]byte, bool, error) {
	trimmed := strings.TrimSpace(string(raw))
	if trimmed == "" {
		resp := errorResponse(json.RawMessage("null"), ErrCodeInvalidRequest, "empty request", nil)
		b, err := json.Marshal(resp)
		return b, true, err
	}

	var req Request
	if err := json.Unmarshal([]byte(trimmed), &req); err != nil {
		resp := errorResponse(json.RawMessage("null"), ErrCodeParseError, "parse error: "+err.Error(), nil)
		b, mErr := json.Marshal(resp)
		return b, true, mErr
	}

	resp := s.HandleRequest(ctx, req)
	if resp == nil {
		return nil, false, nil
	}
	b, err := json.Marshal(resp)
	return b, true, err
}

// HandleRequest dispatches a parsed JSON-RPC 2.0 request. Returns nil for notifications.
func (s *Server) HandleRequest(ctx context.Context, req Request) *Response {
	if req.JSONRPC != JSONRPCVersion || strings.TrimSpace(req.Method) == "" {
		if req.IsNotification() {
			return nil
		}
		id := req.ID
		if len(id) == 0 {
			id = json.RawMessage("null")
		}
		return errorResponse(id, ErrCodeInvalidRequest, "invalid JSON-RPC 2.0 request", nil)
	}

	// Notifications do not expect a response.
	if req.IsNotification() {
		return nil
	}

	switch req.Method {
	case "initialize":
		return s.handleInitialize(req)
	case "ping":
		return okResponse(req.ID, map[string]any{})
	case "tools/list":
		return okResponse(req.ID, ToolsListResult{Tools: s.ListTools()})
	case "tools/call":
		return s.handleCallTool(ctx, req)
	case "resources/list":
		return s.handleListResources(req)
	case "resources/read":
		return s.handleReadResource(ctx, req)
	case "prompts/list":
		return s.handleListPrompts(req)
	case "prompts/get":
		return s.handleGetPrompt(ctx, req)
	default:
		return errorResponse(req.ID, ErrCodeMethodNotFound, fmt.Sprintf("method not found: %s", req.Method), nil)
	}
}

func (s *Server) handleInitialize(req Request) *Response {
	var params InitializeParams
	if len(req.Params) > 0 {
		if err := json.Unmarshal(req.Params, &params); err != nil {
			return errorResponse(req.ID, ErrCodeInvalidParams, "invalid initialize params: "+err.Error(), nil)
		}
	}

	protocolVersion := DefaultProtocolVersion
	if params.ProtocolVersion == FallbackProtocolVersion {
		protocolVersion = FallbackProtocolVersion
	}

	version := s.deps.AppVersion
	if strings.TrimSpace(version) == "" {
		version = "dev"
	}

	instructions := "Mundus MCP server for Elder Scrolls Online addon management, Lua error log diagnosis, load impact analysis, hook collision auditing, profiles, and backups."
	if s.opts.AllowWrites {
		instructions += " Write tools are ENABLED; consider calling create_backup before applying bulk changes."
	} else {
		instructions += " Running in READ-ONLY mode; write tools are disabled."
	}

	res := InitializeResult{
		ProtocolVersion: protocolVersion,
		Capabilities: ServerCapabilities{
			Tools:     &ToolsCapability{},
			Resources: &ResourcesCapability{},
			Prompts:   &PromptsCapability{},
		},
		ServerInfo: Implementation{
			Name:    "mundus",
			Version: version,
		},
		Instructions: instructions,
	}
	return okResponse(req.ID, res)
}

func (s *Server) handleCallTool(ctx context.Context, req Request) *Response {
	var params CallToolParams
	if err := json.Unmarshal(req.Params, &params); err != nil || strings.TrimSpace(params.Name) == "" {
		return errorResponse(req.ID, ErrCodeInvalidParams, "invalid tools/call params", nil)
	}

	td, exists := s.toolMap[params.Name]
	if !exists {
		return errorResponse(req.ID, ErrCodeInvalidParams, fmt.Sprintf("unknown tool: %s", params.Name), nil)
	}

	if td.IsWrite && !s.opts.AllowWrites {
		return errorResponse(req.ID, ErrCodeInvalidRequest, fmt.Sprintf("tool %q is disabled in read-only mode; restart with --allow-writes or enable mcp_allow_writes", params.Name), nil)
	}

	args := params.Arguments
	if args == nil {
		args = map[string]any{}
	}

	output, err := td.Handler(ctx, args)
	if err != nil {
		return okResponse(req.ID, CallToolResult{
			Content: []ContentBlock{{Type: "text", Text: err.Error()}},
			IsError: true,
		})
	}

	return okResponse(req.ID, CallToolResult{
		Content: []ContentBlock{{Type: "text", Text: output}},
	})
}

func (s *Server) handleListResources(req Request) *Response {
	list := make([]Resource, 0, len(s.resources))
	for _, r := range s.resources {
		list = append(list, r.Resource)
	}
	return okResponse(req.ID, ResourcesListResult{Resources: list})
}

func (s *Server) handleReadResource(ctx context.Context, req Request) *Response {
	var params ReadResourceParams
	if err := json.Unmarshal(req.Params, &params); err != nil || strings.TrimSpace(params.URI) == "" {
		return errorResponse(req.ID, ErrCodeInvalidParams, "invalid resources/read params", nil)
	}

	rd, exists := s.resourceMap[params.URI]
	if !exists {
		return errorResponse(req.ID, ErrCodeInvalidParams, fmt.Sprintf("unknown resource URI: %s", params.URI), nil)
	}

	text, mimeType, err := rd.Handler(ctx)
	if err != nil {
		return errorResponse(req.ID, ErrCodeInternalError, err.Error(), nil)
	}

	return okResponse(req.ID, ReadResourceResult{
		Contents: []ResourceContents{{
			URI:      rd.Resource.URI,
			MimeType: mimeType,
			Text:     text,
		}},
	})
}

func (s *Server) handleListPrompts(req Request) *Response {
	list := make([]Prompt, 0, len(s.prompts))
	for _, p := range s.prompts {
		list = append(list, p.Prompt)
	}
	return okResponse(req.ID, PromptsListResult{Prompts: list})
}

func (s *Server) handleGetPrompt(ctx context.Context, req Request) *Response {
	var params GetPromptParams
	if err := json.Unmarshal(req.Params, &params); err != nil || strings.TrimSpace(params.Name) == "" {
		return errorResponse(req.ID, ErrCodeInvalidParams, "invalid prompts/get params", nil)
	}

	pd, exists := s.promptMap[params.Name]
	if !exists {
		return errorResponse(req.ID, ErrCodeInvalidParams, fmt.Sprintf("unknown prompt: %s", params.Name), nil)
	}

	args := params.Arguments
	if args == nil {
		args = map[string]string{}
	}

	res, err := pd.Handler(ctx, args)
	if err != nil {
		return errorResponse(req.ID, ErrCodeInternalError, err.Error(), nil)
	}
	return okResponse(req.ID, res)
}

func okResponse(id json.RawMessage, result any) *Response {
	return &Response{
		JSONRPC: JSONRPCVersion,
		ID:      id,
		Result:  result,
	}
}

func errorResponse(id json.RawMessage, code int, message string, data any) *Response {
	return &Response{
		JSONRPC: JSONRPCVersion,
		ID:      id,
		Error: &RPCError{
			Code:    code,
			Message: message,
			Data:    data,
		},
	}
}
