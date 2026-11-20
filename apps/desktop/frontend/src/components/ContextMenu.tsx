import React, { useState, useCallback } from "react";
import * as ContextMenuPrimitive from "@radix-ui/react-context-menu";
import { ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  buildStandardContextSections,
  captureContextSnapshot,
  ContextMenuItem,
  ContextMenuSection,
  ContextSnapshot,
} from "../utils/clipboard";

export type { ContextMenuItem, ContextMenuSection, ContextSnapshot };

export interface AppContextMenuProps {
  children: React.ReactElement;
  sections?: ContextMenuSection[];
  getSections?: (snapshot: ContextSnapshot) => ContextMenuSection[];
  includeStandard?: boolean;
  disabled?: boolean;
}

function filterVisibleSections(
  sections: ContextMenuSection[],
): ContextMenuSection[] {
  return sections
    .map((section) => ({
      ...section,
      items: section.items
        .filter((item) => !item.hidden)
        .map((item) =>
          item.children
            ? {
                ...item,
                children: item.children.filter((child) => !child.hidden),
              }
            : item,
        )
        .filter((item) => !item.children || item.children.length > 0),
    }))
    .filter((section) => section.items.length > 0);
}

function renderMenuItem(item: ContextMenuItem): React.ReactNode {
  const Icon = item.icon;

  if (item.children && item.children.length > 0) {
    return (
      <ContextMenuPrimitive.Sub key={item.id}>
        <ContextMenuPrimitive.SubTrigger
          disabled={item.disabled}
          onMouseDown={(e) => e.preventDefault()}
          className="group flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm text-eso-stone outline-none select-none cursor-pointer transition-colors data-[highlighted]:bg-eso-charcoal data-[highlighted]:text-white data-[state=open]:bg-eso-charcoal data-[state=open]:text-white data-[disabled]:opacity-40 data-[disabled]:cursor-not-allowed data-[disabled]:pointer-events-none"
        >
          <span className="flex items-center gap-2 min-w-0">
            {Icon && <Icon className="w-4 h-4 shrink-0" />}
            <span className="truncate">{item.label}</span>
          </span>
          <ChevronRight className="w-4 h-4 shrink-0 text-eso-stone" />
        </ContextMenuPrimitive.SubTrigger>
        <ContextMenuPrimitive.SubContent
          collisionPadding={8}
          onMouseDown={(e) => e.stopPropagation()}
          className="z-[210] min-w-[180px] max-w-[280px] rounded-xl bg-eso-navy border border-eso-charcoal shadow-2xl ring-1 ring-black/20 p-1 focus:outline-none"
        >
          {item.children.map((child) => renderMenuItem(child))}
        </ContextMenuPrimitive.SubContent>
      </ContextMenuPrimitive.Sub>
    );
  }

  const colorClasses = item.danger
    ? "text-red-400 data-[highlighted]:bg-red-400/10 data-[highlighted]:text-red-300"
    : "text-eso-stone data-[highlighted]:bg-eso-charcoal data-[highlighted]:text-white";

  return (
    <ContextMenuPrimitive.Item
      key={item.id}
      disabled={item.disabled}
      onMouseDown={(e) => e.preventDefault()}
      onSelect={(e) => {
        e.stopPropagation();
        void item.onSelect?.();
      }}
      className={`group flex w-full items-center justify-between gap-4 rounded-lg px-3 py-2 text-sm outline-none select-none cursor-pointer transition-colors data-[disabled]:opacity-40 data-[disabled]:cursor-not-allowed data-[disabled]:pointer-events-none ${colorClasses}`}
    >
      <span className="flex items-center gap-2 min-w-0">
        {Icon && <Icon className="w-4 h-4 shrink-0" />}
        <span className="truncate">{item.label}</span>
      </span>
      {item.shortcut && (
        <span className="text-[11px] font-mono text-eso-stone/70 shrink-0">
          {item.shortcut}
        </span>
      )}
    </ContextMenuPrimitive.Item>
  );
}

export function AppContextMenu({
  children,
  sections,
  getSections,
  includeStandard = true,
  disabled = false,
}: AppContextMenuProps) {
  const { t } = useTranslation();
  const [resolvedSections, setResolvedSections] = useState<
    ContextMenuSection[]
  >([]);
  const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(
    null,
  );

  const handleContextMenuCapture = useCallback(
    (e: React.MouseEvent) => {
      if (import.meta.env.DEV && e.shiftKey) {
        // Allow native WebView DevTools menu on Shift+Right-Click in development
        e.stopPropagation();
      }
    },
    [],
  );

  const handleContextMenu = useCallback(
    (e: React.MouseEvent) => {
      if (disabled || e.defaultPrevented) {
        return;
      }

      const snapshot = captureContextSnapshot(e);
      const custom = getSections
        ? getSections(snapshot)
        : sections
          ? sections
          : [];
      const standard = includeStandard
        ? buildStandardContextSections(snapshot, (key, fallback) =>
            t(key, fallback),
          )
        : [];

      const merged = filterVisibleSections([...custom, ...standard]);
      if (merged.length === 0) {
        e.preventDefault();
        return;
      }

      const dialogEl = snapshot.target?.closest?.(
        '[role="dialog"]',
      ) as HTMLElement | null;
      setPortalContainer(dialogEl);
      setResolvedSections(merged);
    },
    [disabled, getSections, sections, includeStandard, t],
  );

  return (
    <ContextMenuPrimitive.Root>
      <ContextMenuPrimitive.Trigger
        asChild
        disabled={disabled}
        onContextMenuCapture={handleContextMenuCapture}
        onContextMenu={handleContextMenu}
      >
        {children}
      </ContextMenuPrimitive.Trigger>
      <ContextMenuPrimitive.Portal container={portalContainer ?? undefined}>
        <ContextMenuPrimitive.Content
          collisionPadding={8}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onPointerDownOutside={(e) => e.stopPropagation()}
          className="z-[200] min-w-[200px] max-w-[300px] max-h-[calc(100vh-16px)] overflow-y-auto rounded-xl bg-eso-navy border border-eso-charcoal shadow-2xl ring-1 ring-black/20 p-1 focus:outline-none"
        >
          {resolvedSections.map((section, idx) => (
            <React.Fragment key={section.id}>
              {idx > 0 && (
                <ContextMenuPrimitive.Separator className="my-1 border-t border-eso-charcoal" />
              )}
              {section.label && (
                <ContextMenuPrimitive.Label className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-eso-stone/70">
                  {section.label}
                </ContextMenuPrimitive.Label>
              )}
              {section.items.map((item) => renderMenuItem(item))}
            </React.Fragment>
          ))}
        </ContextMenuPrimitive.Content>
      </ContextMenuPrimitive.Portal>
    </ContextMenuPrimitive.Root>
  );
}
