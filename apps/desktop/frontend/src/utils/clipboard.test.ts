import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  buildStandardContextSections,
  captureContextSnapshot,
  performCopy,
  performCut,
  performPaste,
  performSelectAll,
  readClipboardText,
  writeClipboardText,
} from "./clipboard";

describe("clipboard utilities", () => {
  const originalRuntime = (window as unknown as { runtime?: unknown }).runtime;
  const originalClipboard = navigator.clipboard;

  beforeEach(() => {
    delete (window as unknown as { runtime?: unknown }).runtime;
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        readText: vi.fn().mockResolvedValue("pasted-text"),
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });
  });

  afterEach(() => {
    (window as unknown as { runtime?: unknown }).runtime = originalRuntime;
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: originalClipboard,
    });
    vi.restoreAllMocks();
  });

  it("prefers Wails runtime clipboard when available and falls back to navigator.clipboard", async () => {
    expect(await readClipboardText()).toBe("pasted-text");
    expect(await writeClipboardText("hello")).toBe(true);
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith("hello");

    (window as unknown as { runtime?: unknown }).runtime = {
      ClipboardGetText: vi.fn().mockResolvedValue("wails-text"),
      ClipboardSetText: vi.fn().mockResolvedValue(true),
    };

    expect(await readClipboardText()).toBe("wails-text");
    expect(await writeClipboardText("world")).toBe(true);
    expect(
      (
        window as unknown as {
          runtime: { ClipboardSetText: ReturnType<typeof vi.fn> };
        }
      ).runtime.ClipboardSetText,
    ).toHaveBeenCalledWith("world");
  });

  it("captures editable input selection and builds standard edit sections", () => {
    const input = document.createElement("input");
    input.value = "Elder Scrolls Online";
    document.body.appendChild(input);
    input.setSelectionRange(6, 13);

    const snapshot = captureContextSnapshot({ target: input });
    expect(snapshot.isEditable).toBe(true);
    expect(snapshot.isPassword).toBe(false);
    expect(snapshot.isReadOnlyOrDisabled).toBe(false);
    expect(snapshot.selectedText).toBe("Scrolls");

    const sections = buildStandardContextSections(snapshot);
    expect(sections).toHaveLength(1);
    const items = sections[0].items;
    expect(items.map((i) => i.id)).toEqual([
      "edit-cut",
      "edit-copy",
      "edit-paste",
      "edit-select-all",
    ]);
    expect(items.every((i) => !i.disabled)).toBe(true);

    input.remove();
  });

  it("protects password inputs and respects readOnly/disabled fields", () => {
    const pw = document.createElement("input");
    pw.type = "password";
    pw.value = "secret123";
    document.body.appendChild(pw);
    pw.setSelectionRange(0, 6);

    const pwSnapshot = captureContextSnapshot({ target: pw });
    expect(pwSnapshot.isPassword).toBe(true);
    expect(pwSnapshot.selectedText).toBe("");
    expect(buildStandardContextSections(pwSnapshot)).toEqual([]);
    pw.remove();

    const ro = document.createElement("input");
    ro.readOnly = true;
    ro.value = "readonly value";
    document.body.appendChild(ro);
    ro.setSelectionRange(0, 8);

    const roSnapshot = captureContextSnapshot({ target: ro });
    expect(roSnapshot.isReadOnlyOrDisabled).toBe(true);
    const roSections = buildStandardContextSections(roSnapshot);
    const cutItem = roSections[0].items.find((i) => i.id === "edit-cut");
    const copyItem = roSections[0].items.find((i) => i.id === "edit-copy");
    const pasteItem = roSections[0].items.find((i) => i.id === "edit-paste");
    expect(cutItem?.disabled).toBe(true);
    expect(pasteItem?.disabled).toBe(true);
    expect(copyItem?.disabled).toBe(false);
    ro.remove();
  });

  it("performs Cut, Copy, Paste, and Select All on controlled inputs with bubbling input event", async () => {
    const input = document.createElement("input");
    input.value = "Hello World";
    document.body.appendChild(input);
    const inputListener = vi.fn();
    input.addEventListener("input", inputListener);

    input.setSelectionRange(6, 11);
    const snapshot = captureContextSnapshot({ target: input });

    expect(await performCopy(snapshot)).toBe(true);
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith("World");

    expect(await performCut(snapshot)).toBe(true);
    expect(input.value).toBe("Hello ");
    expect(inputListener).toHaveBeenCalledTimes(1);

    input.setSelectionRange(6, 6);
    const pasteSnapshot = captureContextSnapshot({ target: input });
    expect(await performPaste(pasteSnapshot)).toBe(true);
    expect(input.value).toBe("Hello pasted-text");
    expect(inputListener).toHaveBeenCalledTimes(2);

    expect(performSelectAll(pasteSnapshot)).toBe(true);
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(input.value.length);

    input.remove();
  });

  it("detects link hrefs and static text selections", () => {
    const link = document.createElement("a");
    link.href = "https://esoui.com/downloads/info123.html";
    link.textContent = "ESOUI";
    document.body.appendChild(link);

    const snapshot = captureContextSnapshot({ target: link });
    expect(snapshot.isEditable).toBe(false);
    expect(snapshot.linkHref).toBe("https://esoui.com/downloads/info123.html");

    const sections = buildStandardContextSections(snapshot);
    expect(sections).toHaveLength(1);
    expect(sections[0].items[0].id).toBe("link-copy-address");

    link.remove();
  });
});
