package esoparse

import (
	"strings"
	"testing"
)

func TestParseLua_BasicTypes(t *testing.T) {
	luaCode := `
-- Single line comment
--[[ Multiline
     comment ]]
--[=[ Another
      [comment] ]=]
Test_SavedVars = {
    ["str"] = "hello \"world\"",
    ["int"] = 42,
    ["negative_int"] = -10,
    ["float"] = 3.1415,
    ["negative_float"] = -0.5,
    ["hex"] = 0xFF,
    ["bool_true"] = true,
    ["bool_false"] = false,
    ["nil_val"] = nil,
    ["nested"] = {
        ["child_key"] = "child_val",
    },
    ["list"] = {
        "item1",
        "item2",
        "item3",
    },
}
`
	tables, err := ParseSavedVariables(strings.NewReader(luaCode))
	if err != nil {
		t.Fatalf("ParseSavedVariables failed: %v", err)
	}

	root := tables["Test_SavedVars"]
	if root == nil {
		t.Fatalf("Test_SavedVars table not found")
	}

	if s, ok := root.GetString("str"); !ok || s != `hello "world"` {
		t.Errorf("str = %q, want 'hello \"world\"'", s)
	}
	if i, ok := root.GetInt("int"); !ok || i != 42 {
		t.Errorf("int = %d, want 42", i)
	}
	if ni, ok := root.GetInt("negative_int"); !ok || ni != -10 {
		t.Errorf("negative_int = %d, want -10", ni)
	}
	if f, ok := root.GetFloat("float"); !ok || f < 3.14 || f > 3.15 {
		t.Errorf("float = %f, want ~3.1415", f)
	}
	if nf, ok := root.GetFloat("negative_float"); !ok || nf != -0.5 {
		t.Errorf("negative_float = %f, want -0.5", nf)
	}
	if hex, ok := root.GetInt("hex"); !ok || hex != 255 {
		t.Errorf("hex = %d, want 255", hex)
	}
	if b, ok := root.GetBool("bool_true"); !ok || !b {
		t.Errorf("bool_true = %v, want true", b)
	}
	if b, ok := root.GetBool("bool_false"); !ok || b {
		t.Errorf("bool_false = %v, want false", b)
	}
	if !root.Get("nil_val").IsNil() {
		t.Errorf("nil_val is not nil")
	}

	nested := root.GetTable("nested")
	if nested == nil {
		t.Fatalf("nested table not found")
	}
	if s, ok := nested.GetString("child_key"); !ok || s != "child_val" {
		t.Errorf("child_key = %q, want 'child_val'", s)
	}

	list := root.GetTable("list")
	if list == nil {
		t.Fatalf("list table not found")
	}
	slice := list.ToSlice()
	if len(slice) != 3 {
		t.Fatalf("list len = %d, want 3", len(slice))
	}
	if slice[0] != "item1" || slice[1] != "item2" || slice[2] != "item3" {
		t.Errorf("unexpected slice content: %v", slice)
	}
}

func TestParseLua_MalformedInput(t *testing.T) {
	malformed := `
My_SavedVars = {
    ["unclosed_string"] = "hello
`
	_, err := ParseSavedVariables(strings.NewReader(malformed))
	if err == nil {
		t.Errorf("expected error on malformed Lua, got nil")
	}
}

func TestParseLua_LargeDataset(t *testing.T) {
	// Generate a simulated trade cache or SavedVariables with 5,000 entries
	var sb strings.Builder
	sb.WriteString("Large_SavedVars = {\n")
	for i := 0; i < 5000; i++ {
		sb.WriteString("    [\"item_")
		sb.WriteString(strings.Repeat("a", 10))
		sb.WriteString("\"] = {\n        [\"count\"] = 100,\n        [\"price\"] = 250.5,\n    },\n")
	}
	sb.WriteString("}\n")

	tables, err := ParseSavedVariables(strings.NewReader(sb.String()))
	if err != nil {
		t.Fatalf("failed to parse large dataset: %v", err)
	}

	root := tables["Large_SavedVars"]
	if root == nil {
		t.Fatalf("Large_SavedVars table not found")
	}
	if len(root.Entries) != 5000 {
		t.Errorf("expected 5000 entries, got %d", len(root.Entries))
	}
}
