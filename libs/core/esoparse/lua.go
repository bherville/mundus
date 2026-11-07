package esoparse

import (
	"fmt"
	"io"
	"os"
	"strconv"
	"strings"

	"github.com/yuin/gopher-lua/ast"
	"github.com/yuin/gopher-lua/parse"
)

// LuaKind represents the data type of a parsed Lua value.
type LuaKind int

const (
	LuaNil LuaKind = iota
	LuaBool
	LuaNumber
	LuaString
	LuaTableKind
)

func (k LuaKind) String() string {
	switch k {
	case LuaNil:
		return "nil"
	case LuaBool:
		return "bool"
	case LuaNumber:
		return "number"
	case LuaString:
		return "string"
	case LuaTableKind:
		return "table"
	default:
		return "unknown"
	}
}

// LuaValue represents an immutable or structured value parsed from Lua.
type LuaValue struct {
	Kind     LuaKind
	BoolVal  bool
	IntVal   int64
	FloatVal float64
	IsInt    bool
	StrVal   string
	TableVal *LuaTable
}

// NilValue returns a LuaNil LuaValue.
func NilValue() LuaValue {
	return LuaValue{Kind: LuaNil}
}

// String returns the string representation or the string value if of string kind.
func (v LuaValue) String() string {
	switch v.Kind {
	case LuaString:
		return v.StrVal
	case LuaBool:
		return strconv.FormatBool(v.BoolVal)
	case LuaNumber:
		if v.IsInt {
			return strconv.FormatInt(v.IntVal, 10)
		}
		return strconv.FormatFloat(v.FloatVal, 'f', -1, 64)
	case LuaNil:
		return "nil"
	case LuaTableKind:
		return fmt.Sprintf("table: %p", v.TableVal)
	default:
		return ""
	}
}

// Int returns the int64 representation of the value.
func (v LuaValue) Int() int64 {
	switch v.Kind {
	case LuaNumber:
		return v.IntVal
	case LuaString:
		if iv, err := strconv.ParseInt(v.StrVal, 10, 64); err == nil {
			return iv
		}
	}
	return 0
}

// Float returns the float64 representation of the value.
func (v LuaValue) Float() float64 {
	switch v.Kind {
	case LuaNumber:
		return v.FloatVal
	case LuaString:
		if fv, err := strconv.ParseFloat(v.StrVal, 64); err == nil {
			return fv
		}
	}
	return 0
}

// Bool returns the boolean value.
func (v LuaValue) Bool() bool {
	if v.Kind == LuaBool {
		return v.BoolVal
	}
	// In Lua, only nil and false are falsey
	return v.Kind != LuaNil
}

// Table returns the underlying *LuaTable, or nil if not a table.
func (v LuaValue) Table() *LuaTable {
	if v.Kind == LuaTableKind {
		return v.TableVal
	}
	return nil
}

// IsNil returns true if the value is nil.
func (v LuaValue) IsNil() bool {
	return v.Kind == LuaNil
}

// Interface converts the LuaValue to a standard Go interface{} value.
func (v LuaValue) Interface() any {
	switch v.Kind {
	case LuaNil:
		return nil
	case LuaBool:
		return v.BoolVal
	case LuaNumber:
		if v.IsInt {
			return v.IntVal
		}
		return v.FloatVal
	case LuaString:
		return v.StrVal
	case LuaTableKind:
		if v.TableVal != nil {
			return v.TableVal.ToMap()
		}
		return nil
	default:
		return nil
	}
}

// LuaTableEntry represents a key-value entry in a Lua table.
type LuaTableEntry struct {
	Key   LuaValue
	Value LuaValue
}

// LuaTable represents a parsed Lua table, preserving order and providing fast lookups.
type LuaTable struct {
	Entries   []LuaTableEntry
	StringMap map[string]LuaValue
	IntMap    map[int64]LuaValue
}

// NewLuaTable creates an empty LuaTable.
func NewLuaTable() *LuaTable {
	return &LuaTable{
		Entries:   make([]LuaTableEntry, 0),
		StringMap: make(map[string]LuaValue),
		IntMap:    make(map[int64]LuaValue),
	}
}

// Insert adds or updates an entry in the table.
func (t *LuaTable) Insert(key, val LuaValue) {
	t.Entries = append(t.Entries, LuaTableEntry{Key: key, Value: val})
	if key.Kind == LuaString {
		t.StringMap[key.StrVal] = val
	} else if key.Kind == LuaNumber && key.IsInt {
		t.IntMap[key.IntVal] = val
	}
}

// Get returns the value associated with a string key, or LuaNil.
func (t *LuaTable) Get(key string) LuaValue {
	if t == nil {
		return NilValue()
	}
	if val, ok := t.StringMap[key]; ok {
		return val
	}
	return NilValue()
}

// GetIndex returns the value associated with an integer index (1-based Lua index), or LuaNil.
func (t *LuaTable) GetIndex(idx int64) LuaValue {
	if t == nil {
		return NilValue()
	}
	if val, ok := t.IntMap[idx]; ok {
		return val
	}
	return NilValue()
}

// GetString returns the string value for key if present and of string kind.
func (t *LuaTable) GetString(key string) (string, bool) {
	val := t.Get(key)
	if val.Kind == LuaString {
		return val.StrVal, true
	}
	return "", false
}

// GetInt returns the integer value for key if present and convertible to int64.
func (t *LuaTable) GetInt(key string) (int64, bool) {
	val := t.Get(key)
	if val.Kind == LuaNumber {
		return val.IntVal, true
	}
	return 0, false
}

// GetFloat returns the float value for key if present and convertible to float64.
func (t *LuaTable) GetFloat(key string) (float64, bool) {
	val := t.Get(key)
	if val.Kind == LuaNumber {
		return val.FloatVal, true
	}
	return 0, false
}

// GetBool returns the boolean value for key if present and of bool kind.
func (t *LuaTable) GetBool(key string) (bool, bool) {
	val := t.Get(key)
	if val.Kind == LuaBool {
		return val.BoolVal, true
	}
	return false, false
}

// GetTable returns the sub-table for key, or nil if not present or not a table.
func (t *LuaTable) GetTable(key string) *LuaTable {
	val := t.Get(key)
	return val.Table()
}

// Keys returns all string keys present in the table in declaration order.
func (t *LuaTable) Keys() []string {
	if t == nil {
		return nil
	}
	var keys []string
	seen := make(map[string]bool)
	for _, e := range t.Entries {
		if e.Key.Kind == LuaString && !seen[e.Key.StrVal] {
			seen[e.Key.StrVal] = true
			keys = append(keys, e.Key.StrVal)
		}
	}
	return keys
}

// ToMap converts the LuaTable to a generic Go map[string]any.
func (t *LuaTable) ToMap() map[string]any {
	if t == nil {
		return nil
	}
	res := make(map[string]any)
	for _, entry := range t.Entries {
		keyStr := entry.Key.String()
		res[keyStr] = entry.Value.Interface()
	}
	return res
}

// ToSlice converts sequential 1..N entries of the LuaTable to a Go slice []any.
func (t *LuaTable) ToSlice() []any {
	if t == nil {
		return nil
	}
	var res []any
	for i := int64(1); ; i++ {
		if val, ok := t.IntMap[i]; ok {
			res = append(res, val.Interface())
		} else {
			break
		}
	}
	return res
}

// ParseLua parses a Lua script from an io.Reader and returns all top-level assigned variables.
func ParseLua(r io.Reader) (map[string]LuaValue, error) {
	chunk, err := parse.Parse(r, "savedvariables")
	if err != nil {
		return nil, fmt.Errorf("lua parse error: %w", err)
	}

	globals := make(map[string]LuaValue)

	for _, stmt := range chunk {
		switch s := stmt.(type) {
		case *ast.AssignStmt:
			for i, lhs := range s.Lhs {
				varName := ""
				if ident, ok := lhs.(*ast.IdentExpr); ok {
					varName = ident.Value
				}
				if varName != "" && i < len(s.Rhs) {
					globals[varName] = exprToLuaValue(s.Rhs[i])
				}
			}
		case *ast.LocalAssignStmt:
			for i, name := range s.Names {
				if i < len(s.Exprs) {
					globals[name] = exprToLuaValue(s.Exprs[i])
				}
			}
		}
	}

	return globals, nil
}

// ParseLuaString parses a Lua script string and returns all top-level assigned variables.
func ParseLuaString(s string) (map[string]LuaValue, error) {
	return ParseLua(strings.NewReader(s))
}

// ParseLuaFile parses a Lua script file on disk and returns all top-level assigned variables.
func ParseLuaFile(path string) (map[string]LuaValue, error) {
	file, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer file.Close()
	return ParseLua(file)
}

// ParseSavedVariables parses an ESO SavedVariables script and returns all top-level tables.
func ParseSavedVariables(r io.Reader) (map[string]*LuaTable, error) {
	globals, err := ParseLua(r)
	if err != nil {
		return nil, err
	}

	tables := make(map[string]*LuaTable)
	for k, v := range globals {
		if tbl := v.Table(); tbl != nil {
			tables[k] = tbl
		}
	}
	return tables, nil
}

// ParseSavedVariablesFile parses an ESO SavedVariables file and returns all top-level tables.
func ParseSavedVariablesFile(path string) (map[string]*LuaTable, error) {
	file, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer file.Close()
	return ParseSavedVariables(file)
}

// exprToLuaValue converts a gopher-lua AST expression into a LuaValue.
func exprToLuaValue(expr ast.Expr) LuaValue {
	if expr == nil {
		return NilValue()
	}

	switch e := expr.(type) {
	case *ast.NilExpr:
		return NilValue()
	case *ast.TrueExpr:
		return LuaValue{Kind: LuaBool, BoolVal: true}
	case *ast.FalseExpr:
		return LuaValue{Kind: LuaBool, BoolVal: false}
	case *ast.StringExpr:
		return LuaValue{Kind: LuaString, StrVal: e.Value}
	case *ast.NumberExpr:
		valStr := e.Value
		if iv, err := strconv.ParseInt(valStr, 0, 64); err == nil {
			return LuaValue{Kind: LuaNumber, IntVal: iv, FloatVal: float64(iv), IsInt: true}
		}
		if fv, err := strconv.ParseFloat(valStr, 64); err == nil {
			return LuaValue{Kind: LuaNumber, FloatVal: fv, IntVal: int64(fv), IsInt: false}
		}
		return LuaValue{Kind: LuaNumber, StrVal: valStr}
	case *ast.UnaryMinusOpExpr:
		sub := exprToLuaValue(e.Expr)
		if sub.Kind == LuaNumber {
			if sub.IsInt {
				sub.IntVal = -sub.IntVal
				sub.FloatVal = -sub.FloatVal
			} else {
				sub.FloatVal = -sub.FloatVal
				sub.IntVal = int64(sub.FloatVal)
			}
			return sub
		}
		return sub
	case *ast.IdentExpr:
		switch e.Value {
		case "true":
			return LuaValue{Kind: LuaBool, BoolVal: true}
		case "false":
			return LuaValue{Kind: LuaBool, BoolVal: false}
		case "nil":
			return NilValue()
		default:
			return LuaValue{Kind: LuaString, StrVal: e.Value}
		}
	case *ast.TableExpr:
		tbl := NewLuaTable()
		nextImplicitIdx := int64(1)
		for _, f := range e.Fields {
			var keyVal LuaValue
			if f.Key == nil {
				keyVal = LuaValue{Kind: LuaNumber, IntVal: nextImplicitIdx, FloatVal: float64(nextImplicitIdx), IsInt: true}
				nextImplicitIdx++
			} else {
				keyVal = exprToLuaValue(f.Key)
			}
			val := exprToLuaValue(f.Value)
			tbl.Insert(keyVal, val)
		}
		return LuaValue{Kind: LuaTableKind, TableVal: tbl}
	default:
		return NilValue()
	}
}
