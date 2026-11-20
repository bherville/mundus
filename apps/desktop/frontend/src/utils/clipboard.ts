import type { ComponentType } from "react";
import { Clipboard, Copy, Link2, Scissors, TextSelect } from "lucide-react";
import {
  ClipboardGetText,
  ClipboardSetText,
} from "../../wailsjs/runtime/runtime";

export interface ContextMenuItem {
  id: string;
  label: string;
  icon?: ComponentType<{ className?: string }>;
  shortcut?: string;
  disabled?: boolean;
  danger?: boolean;
  hidden?: boolean;
  onSelect?: () => void | Promise<void>;
  children?: ContextMenuItem[];
}

export interface ContextMenuSection {
  id: string;
  label?: string;
  items: ContextMenuItem[];
}

export interface ContextSnapshot {
  target: HTMLElement | null;
  isEditable: boolean;
  isReadOnlyOrDisabled: boolean;
  isPassword: boolean;
  selectedText: string;
  selectionStart: number | null;
  selectionEnd: number | null;
  linkHref: string | null;
}

const NON_TEXT_INPUT_TYPES = new Set([
  "button",
  "checkbox",
  "color",
  "file",
  "hidden",
  "image",
  "radio",
  "range",
  "reset",
  "submit",
]);

function hasWailsClipboard(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof (window as unknown as { runtime?: Record<string, unknown> }).runtime
      ?.ClipboardGetText === "function" &&
    typeof (window as unknown as { runtime?: Record<string, unknown> }).runtime
      ?.ClipboardSetText === "function"
  );
}

export async function readClipboardText(): Promise<string> {
  if (hasWailsClipboard()) {
    try {
      const text = await ClipboardGetText();
      if (typeof text === "string") {
        return text;
      }
    } catch {
      // Fallback to browser clipboard API
    }
  }

  if (typeof navigator !== "undefined" && navigator.clipboard?.readText) {
    try {
      return await navigator.clipboard.readText();
    } catch {
      return "";
    }
  }

  return "";
}

export async function writeClipboardText(text: string): Promise<boolean> {
  if (!text) return false;

  if (hasWailsClipboard()) {
    try {
      const ok = await ClipboardSetText(text);
      if (ok) return true;
    } catch {
      // Fallback to browser clipboard API
    }
  }

  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }

  return false;
}

function getEditableInput(
  target: HTMLElement | null,
): HTMLInputElement | HTMLTextAreaElement | null {
  if (!target) return null;
  if (target instanceof HTMLTextAreaElement) return target;
  if (target instanceof HTMLInputElement) {
    const type = (target.type || "text").toLowerCase();
    return NON_TEXT_INPUT_TYPES.has(type) ? null : target;
  }
  return null;
}

export function captureContextSnapshot(
  event: { target: EventTarget | null },
): ContextSnapshot {
  const target =
    event.target instanceof HTMLElement
      ? event.target
      : event.target instanceof Node
        ? event.target.parentElement
        : null;

  const inputEl = getEditableInput(target);
  const contentEditableEl = target?.closest?.(
    '[contenteditable="true"]',
  ) as HTMLElement | null;

  const linkEl = target?.closest?.("a[href]") as HTMLAnchorElement | null;
  const linkHref = linkEl?.getAttribute("href") ? linkEl.href : null;

  if (inputEl) {
    const isPassword = inputEl.type.toLowerCase() === "password";
    const isReadOnlyOrDisabled = inputEl.readOnly || inputEl.disabled;
    const selectionStart = inputEl.selectionStart ?? null;
    const selectionEnd = inputEl.selectionEnd ?? null;
    const selectedText =
      !isPassword &&
      selectionStart !== null &&
      selectionEnd !== null &&
      selectionEnd > selectionStart
        ? inputEl.value.slice(selectionStart, selectionEnd)
        : "";

    return {
      target: inputEl,
      isEditable: true,
      isReadOnlyOrDisabled,
      isPassword,
      selectedText,
      selectionStart,
      selectionEnd,
      linkHref,
    };
  }

  if (contentEditableEl) {
    const selectedText =
      typeof window !== "undefined"
        ? window.getSelection()?.toString() || ""
        : "";
    return {
      target: contentEditableEl,
      isEditable: true,
      isReadOnlyOrDisabled: false,
      isPassword: false,
      selectedText,
      selectionStart: null,
      selectionEnd: null,
      linkHref,
    };
  }

  const selectedText =
    typeof window !== "undefined"
      ? window.getSelection()?.toString() || ""
      : "";

  return {
    target,
    isEditable: false,
    isReadOnlyOrDisabled: false,
    isPassword: false,
    selectedText,
    selectionStart: null,
    selectionEnd: null,
    linkHref,
  };
}

function setNativeInputValue(
  el: HTMLInputElement | HTMLTextAreaElement,
  nextValue: string,
): void {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  if (setter) {
    setter.call(el, nextValue);
  } else {
    el.value = nextValue;
  }
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

export async function performCopy(snapshot: ContextSnapshot): Promise<boolean> {
  if (snapshot.isPassword || !snapshot.selectedText) {
    return false;
  }
  return writeClipboardText(snapshot.selectedText);
}

export async function performCut(snapshot: ContextSnapshot): Promise<boolean> {
  if (
    !snapshot.isEditable ||
    snapshot.isReadOnlyOrDisabled ||
    snapshot.isPassword ||
    !snapshot.selectedText
  ) {
    return false;
  }

  const inputEl = getEditableInput(snapshot.target);
  if (!inputEl) return false;

  const copied = await writeClipboardText(snapshot.selectedText);
  if (!copied) return false;

  const start = snapshot.selectionStart ?? 0;
  const end = snapshot.selectionEnd ?? start;
  const currentValue = inputEl.value;
  const nextValue = currentValue.slice(0, start) + currentValue.slice(end);

  inputEl.focus();
  setNativeInputValue(inputEl, nextValue);
  if (typeof inputEl.setSelectionRange === "function") {
    inputEl.setSelectionRange(start, start);
  }
  return true;
}

export async function performPaste(
  snapshot: ContextSnapshot,
): Promise<boolean> {
  if (!snapshot.isEditable || snapshot.isReadOnlyOrDisabled) {
    return false;
  }

  const inputEl = getEditableInput(snapshot.target);
  if (!inputEl) return false;

  const pasteText = await readClipboardText();
  if (!pasteText) return false;

  const start = snapshot.selectionStart ?? inputEl.value.length;
  const end = snapshot.selectionEnd ?? start;
  const currentValue = inputEl.value;
  const nextValue =
    currentValue.slice(0, start) + pasteText + currentValue.slice(end);
  const nextCaret = start + pasteText.length;

  inputEl.focus();
  setNativeInputValue(inputEl, nextValue);
  if (typeof inputEl.setSelectionRange === "function") {
    inputEl.setSelectionRange(nextCaret, nextCaret);
  }
  return true;
}

export function performSelectAll(snapshot: ContextSnapshot): boolean {
  const inputEl = getEditableInput(snapshot.target);
  if (inputEl) {
    inputEl.focus();
    inputEl.select();
    return true;
  }

  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }

  const selection = window.getSelection();
  if (!selection) return false;

  const container =
    snapshot.target?.closest?.('[contenteditable="true"]') ||
    snapshot.target?.closest?.('[role="dialog"]') ||
    snapshot.target;

  if (!container) return false;

  const range = document.createRange();
  range.selectNodeContents(container);
  selection.removeAllRanges();
  selection.addRange(range);
  return true;
}

function getShortcutModifier(): string {
  if (typeof navigator === "undefined") return "Ctrl+";
  const platform = navigator.platform || navigator.userAgent || "";
  return /Mac|iPhone|iPad|iPod/i.test(platform) ? "⌘" : "Ctrl+";
}

export type TranslateFn = (key: string, defaultValue: string) => string;

export function buildStandardContextSections(
  snapshot: ContextSnapshot,
  t: TranslateFn = (_key, fallback) => fallback,
): ContextMenuSection[] {
  const mod = getShortcutModifier();
  const sections: ContextMenuSection[] = [];

  if (snapshot.isEditable && !snapshot.isPassword) {
    const hasSelection = snapshot.selectedText.length > 0;
    sections.push({
      id: "standard-edit",
      items: [
        {
          id: "edit-cut",
          label: t("contextMenu.cut", "Cut"),
          icon: Scissors,
          shortcut: `${mod}X`,
          disabled: snapshot.isReadOnlyOrDisabled || !hasSelection,
          onSelect: () => {
            void performCut(snapshot);
          },
        },
        {
          id: "edit-copy",
          label: t("contextMenu.copy", "Copy"),
          icon: Copy,
          shortcut: `${mod}C`,
          disabled: !hasSelection,
          onSelect: () => {
            void performCopy(snapshot);
          },
        },
        {
          id: "edit-paste",
          label: t("contextMenu.paste", "Paste"),
          icon: Clipboard,
          shortcut: `${mod}V`,
          disabled: snapshot.isReadOnlyOrDisabled,
          onSelect: () => {
            void performPaste(snapshot);
          },
        },
        {
          id: "edit-select-all",
          label: t("contextMenu.selectAll", "Select All"),
          icon: TextSelect,
          shortcut: `${mod}A`,
          onSelect: () => {
            performSelectAll(snapshot);
          },
        },
      ],
    });
  } else if (snapshot.selectedText) {
    sections.push({
      id: "standard-selection",
      items: [
        {
          id: "selection-copy",
          label: t("contextMenu.copy", "Copy"),
          icon: Copy,
          shortcut: `${mod}C`,
          onSelect: () => {
            void performCopy(snapshot);
          },
        },
        {
          id: "selection-select-all",
          label: t("contextMenu.selectAll", "Select All"),
          icon: TextSelect,
          shortcut: `${mod}A`,
          onSelect: () => {
            performSelectAll(snapshot);
          },
        },
      ],
    });
  }

  if (snapshot.linkHref) {
    const href = snapshot.linkHref;
    sections.push({
      id: "standard-link",
      items: [
        {
          id: "link-copy-address",
          label: t("contextMenu.copyLinkAddress", "Copy Link Address"),
          icon: Link2,
          onSelect: () => {
            void writeClipboardText(href);
          },
        },
      ],
    });
  }

  return sections;
}
