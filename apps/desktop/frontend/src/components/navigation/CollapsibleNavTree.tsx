import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as Collapsible from "@radix-ui/react-collapsible";
import { ChevronDown } from "lucide-react";
import { matchPath, useLocation, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { PrivacyGate } from "../../privacy/PrivacyGate";
import type {
  NavGroupItem,
  NavLinkItem,
  NavNode,
  NavRuntimeBadges,
  NavVariant,
} from "./types";
import {
  computeGroupRollup,
  hasActiveDescendant,
  isNavItemActive,
} from "./utils";

export interface CollapsibleNavTreeProps {
  nodes: NavNode[];
  expandedIds: Set<string>;
  onToggleGroup: (groupId: string, nextOpen: boolean) => void;
  badges?: NavRuntimeBadges;
  variant?: NavVariant;
  scrollContainerId?: string;
  renderItemWrapper?: (
    item: NavLinkItem,
    element: React.ReactElement,
    resolvedLabel: string,
  ) => React.ReactElement;
  collapsed?: boolean;
  onItemActivate?: () => void;
  depth?: number;
}

function getItemClasses(
  variant: NavVariant,
  isActive: boolean,
  depth: number,
  compact?: boolean,
): string {
  if (compact) {
    return "w-full flex items-center justify-between px-3 py-2 rounded-lg transition-colors text-eso-stone hover:bg-eso-charcoal/50 hover:text-eso-light cursor-pointer";
  }

  if (variant === "settings") {
    const pad = depth > 0 ? "px-3 py-2 text-sm" : "px-3 py-2.5";
    return `w-full flex items-center gap-3 ${pad} rounded-lg transition-colors text-left cursor-pointer ${
      isActive
        ? "bg-eso-gold/10 text-eso-gold font-medium"
        : "text-eso-stone hover:text-eso-light hover:bg-eso-charcoal/50"
    }`;
  }

  if (variant === "footer") {
    const pad = depth > 0 ? "px-3 py-2 text-sm" : "px-3 py-2.5";
    return `w-full flex items-center gap-3 ${pad} rounded-lg transition-colors group cursor-pointer ${
      isActive
        ? "bg-eso-charcoal text-eso-gold"
        : "text-eso-stone hover:bg-eso-charcoal/50 hover:text-eso-light"
    }`;
  }

  // Primary sidebar
  const pad = depth > 0 ? "px-3 py-2 text-sm" : "px-3 py-2.5";
  return `w-full flex items-center gap-3 ${pad} rounded-lg transition-all duration-200 group cursor-pointer ${
    isActive
      ? "bg-eso-charcoal text-eso-gold shadow-sm"
      : "text-eso-light hover:bg-eso-charcoal/50 hover:text-eso-gold-dim"
  }`;
}

function getGroupTriggerClasses(
  variant: NavVariant,
  isOpen: boolean,
  activeDescendant: boolean,
  depth: number,
): string {
  const pad = depth > 0 ? "px-3 py-2 text-sm" : "px-3 py-2.5";
  const hasCollapsedActive = !isOpen && activeDescendant;

  if (variant === "settings") {
    return `w-full flex items-center gap-3 ${pad} rounded-lg transition-colors text-left group cursor-pointer ${
      hasCollapsedActive
        ? "bg-eso-gold/10 text-eso-gold font-medium"
        : "text-eso-light hover:bg-eso-charcoal/50 hover:text-eso-gold"
    }`;
  }

  if (variant === "footer") {
    return `w-full flex items-center gap-3 ${pad} rounded-lg transition-colors group cursor-pointer ${
      hasCollapsedActive
        ? "bg-eso-charcoal text-eso-gold"
        : "text-eso-stone hover:bg-eso-charcoal/50 hover:text-eso-light"
    }`;
  }

  return `w-full flex items-center gap-3 ${pad} rounded-lg transition-all duration-200 group cursor-pointer ${
    hasCollapsedActive
      ? "bg-eso-charcoal/70 text-eso-gold shadow-sm"
      : "text-eso-light hover:bg-eso-charcoal/50 hover:text-eso-gold-dim"
  }`;
}

function getRailButtonClasses(variant: NavVariant, isHighlighted: boolean): string {
  const base =
    "w-10 h-10 mx-auto flex items-center justify-center rounded-lg transition-all duration-200 group cursor-pointer relative";

  if (variant === "footer") {
    return `${base} ${
      isHighlighted
        ? "bg-eso-charcoal text-eso-gold shadow-sm"
        : "text-eso-stone hover:bg-eso-charcoal/50 hover:text-eso-light"
    }`;
  }

  return `${base} ${
    isHighlighted
      ? "bg-eso-charcoal text-eso-gold shadow-sm"
      : "text-eso-light hover:bg-eso-charcoal/50 hover:text-eso-gold-dim"
  }`;
}

export function CollapsibleNavTree({
  nodes,
  expandedIds,
  onToggleGroup,
  badges,
  variant = "sidebar",
  scrollContainerId = "main-scroll-container",
  renderItemWrapper,
  collapsed = false,
  onItemActivate,
  depth = 0,
}: CollapsibleNavTreeProps) {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();

  const isRail = collapsed && depth === 0;
  const [openFlyoutGroupId, setOpenFlyoutGroupId] = useState<string | null>(
    null,
  );
  const [flyoutPosition, setFlyoutPosition] = useState<{
    top: number;
    left: number;
  }>({ top: 0, left: 72 });
  const flyoutRef = useRef<HTMLDivElement | null>(null);
  const triggerRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const closeFlyout = useCallback(() => {
    setOpenFlyoutGroupId(null);
  }, []);

  // Close rail flyout when expanding sidebar or navigating
  useEffect(() => {
    if (!isRail) {
      setOpenFlyoutGroupId(null);
    }
  }, [isRail]);

  useEffect(() => {
    setOpenFlyoutGroupId(null);
  }, [location.pathname]);

  // Dismiss rail flyout on outside click or Escape
  useEffect(() => {
    if (!openFlyoutGroupId) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (flyoutRef.current?.contains(target)) return;
      const activeTrigger = triggerRefs.current[openFlyoutGroupId];
      if (activeTrigger?.contains(target)) return;
      setOpenFlyoutGroupId(null);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenFlyoutGroupId(null);
        triggerRefs.current[openFlyoutGroupId]?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [openFlyoutGroupId]);

  const resolveLabel = (node: NavNode): string => {
    if (node.type === "item" && node.label !== undefined) {
      return node.label;
    }
    return node.labelKey ? t(node.labelKey, node.defaultLabel) : node.defaultLabel;
  };

  const renderLinkItem = (item: NavLinkItem): React.ReactNode => {
    const Icon = item.icon;
    const label = resolveLabel(item);
    const isActive = isNavItemActive(item, location.pathname);
    const resolvedBadge =
      item.badgeKey && badges ? badges[item.badgeKey] : item.badge;
    const hasBadge =
      typeof resolvedBadge === "number"
        ? resolvedBadge > 0
        : Boolean(resolvedBadge);

    const handleClick = () => {
      if (item.onSelect) {
        item.onSelect();
        onItemActivate?.();
        return;
      }
      if (!item.to) {
        onItemActivate?.();
        return;
      }

      const isExactSameRoute = Boolean(
        matchPath({ path: item.to, end: true }, location.pathname),
      );
      if (isExactSameRoute && scrollContainerId) {
        document
          .getElementById(scrollContainerId)
          ?.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        navigate(item.to);
      }
      onItemActivate?.();
    };

    const button = isRail ? (
      <button
        type="button"
        onClick={handleClick}
        aria-current={isActive ? "page" : undefined}
        aria-label={label}
        title={item.title ?? label}
        data-testid={item.testId ?? `nav-item-${item.id}`}
        className={getRailButtonClasses(variant, isActive)}
      >
        {Icon && (
          <Icon
            className={`w-5 h-5 opacity-85 group-hover:scale-110 transition-transform shrink-0 ${
              item.compact ? "text-eso-gold" : ""
            }`}
          />
        )}

        {hasBadge ? (
          <span
            data-testid={item.badgeTestId}
            className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 bg-eso-gold text-eso-navy text-[10px] font-bold rounded-full flex items-center justify-center leading-none shadow"
          >
            {resolvedBadge}
          </span>
        ) : item.statusDot ? (
          <span
            className={`absolute top-1.5 right-1.5 w-2 h-2 rounded-full ${item.statusDot.colorClass} ${
              item.statusDot.pulse ? "animate-pulse" : ""
            }`}
            title={item.statusDot.title}
            data-testid={item.statusDot.testId}
          />
        ) : null}
      </button>
    ) : (
      <button
        type="button"
        onClick={handleClick}
        aria-current={isActive ? "page" : undefined}
        title={item.title ?? label}
        data-testid={item.testId ?? `nav-item-${item.id}`}
        className={getItemClasses(variant, isActive, depth, item.compact)}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {Icon && (
            <Icon
              className={`${
                item.compact
                  ? "w-4 h-4 text-eso-gold shrink-0"
                  : depth > 0
                    ? "w-4 h-4 opacity-80 group-hover:scale-110 transition-transform shrink-0"
                    : "w-5 h-5 opacity-80 group-hover:scale-110 transition-transform shrink-0"
              } ${
                variant === "settings" && !item.compact
                  ? isActive
                    ? "text-eso-gold"
                    : "text-eso-stone"
                  : ""
              }`}
            />
          )}
          <span
            className={`${item.compact ? "text-xs font-medium" : "font-medium"} truncate`}
          >
            {label}
          </span>
        </div>

        {hasBadge ? (
          <span
            data-testid={item.badgeTestId}
            className="ml-auto bg-eso-gold text-eso-navy text-xs font-bold px-2 py-0.5 rounded-full shrink-0"
          >
            {resolvedBadge}
          </span>
        ) : item.statusDot ? (
          <span
            className={`ml-auto w-2 h-2 rounded-full shrink-0 ${item.statusDot.colorClass} ${
              item.statusDot.pulse ? "animate-pulse" : ""
            }`}
            title={item.statusDot.title}
            data-testid={item.statusDot.testId}
          />
        ) : null}
      </button>
    );

    const wrapped = renderItemWrapper
      ? renderItemWrapper(item, button, label)
      : button;

    if (item.privacyService) {
      return (
        <PrivacyGate key={item.id} service={item.privacyService}>
          {wrapped}
        </PrivacyGate>
      );
    }

    return <React.Fragment key={item.id}>{wrapped}</React.Fragment>;
  };

  const renderRailGroupItem = (group: NavGroupItem): React.ReactNode => {
    const Icon = group.icon;
    const label = resolveLabel(group);
    const isFlyoutOpen = openFlyoutGroupId === group.id;
    const activeDescendant = hasActiveDescendant(group, location.pathname);
    const rollup = computeGroupRollup(group, badges);

    const handleTriggerClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      if (isFlyoutOpen) {
        setOpenFlyoutGroupId(null);
        return;
      }
      const rect = e.currentTarget.getBoundingClientRect();
      const viewportHeight =
        typeof window !== "undefined" ? window.innerHeight : 768;
      const estimatedFlyoutHeight = 64 + group.children.length * 44;
      const clampedTop = Math.max(
        8,
        Math.min(
          rect.top,
          Math.max(8, viewportHeight - estimatedFlyoutHeight - 8),
        ),
      );
      setFlyoutPosition({
        top: clampedTop,
        left: rect.right + 8,
      });
      setOpenFlyoutGroupId(group.id);
    };

    const groupElement = (
      <div data-testid={group.testId ?? `nav-group-${group.id}`}>
        <button
          ref={(el) => {
            triggerRefs.current[group.id] = el;
          }}
          type="button"
          onClick={handleTriggerClick}
          aria-label={label}
          aria-haspopup="menu"
          aria-expanded={isFlyoutOpen}
          title={label}
          data-testid={`nav-group-trigger-${group.id}`}
          className={getRailButtonClasses(
            variant,
            activeDescendant || isFlyoutOpen,
          )}
        >
          {Icon && (
            <Icon className="w-5 h-5 opacity-85 group-hover:scale-110 transition-transform shrink-0" />
          )}

          {rollup.badgeCount > 0 ? (
            <span
              data-testid={`nav-group-badge-${group.id}`}
              className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 bg-eso-gold text-eso-navy text-[10px] font-bold rounded-full flex items-center justify-center leading-none shadow"
            >
              {rollup.badgeCount}
            </span>
          ) : rollup.statusDot ? (
            <span
              className={`absolute top-1.5 right-1.5 w-2 h-2 rounded-full ${rollup.statusDot.colorClass} ${
                rollup.statusDot.pulse ? "animate-pulse" : ""
              }`}
              title={rollup.statusDot.title}
              data-testid={`nav-group-dot-${group.id}`}
            />
          ) : activeDescendant ? (
            <span
              aria-hidden="true"
              data-testid={`nav-group-active-dot-${group.id}`}
              className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-eso-gold"
            />
          ) : null}
        </button>

        {isFlyoutOpen &&
          typeof document !== "undefined" &&
          createPortal(
            <div
              ref={flyoutRef}
              role="menu"
              aria-label={label}
              data-testid={`nav-group-flyout-${group.id}`}
              style={{
                top: `${flyoutPosition.top}px`,
                left: `${flyoutPosition.left}px`,
              }}
              className="fixed z-40 min-w-[220px] max-w-[280px] bg-eso-navy border border-eso-charcoal-light rounded-xl shadow-2xl py-2"
            >
              <div className="px-3 py-1.5 mb-1 border-b border-eso-charcoal text-xs font-semibold uppercase tracking-wider text-eso-stone">
                {label}
              </div>
              <div className="px-2 space-y-1">
                <CollapsibleNavTree
                  nodes={group.children}
                  expandedIds={expandedIds}
                  onToggleGroup={onToggleGroup}
                  badges={badges}
                  variant={variant}
                  scrollContainerId={scrollContainerId}
                  renderItemWrapper={renderItemWrapper}
                  onItemActivate={closeFlyout}
                  depth={0}
                />
              </div>
            </div>,
            document.body,
          )}
      </div>
    );

    if (group.privacyService) {
      return (
        <PrivacyGate key={group.id} service={group.privacyService}>
          {groupElement}
        </PrivacyGate>
      );
    }

    return <React.Fragment key={group.id}>{groupElement}</React.Fragment>;
  };

  const renderGroupItem = (group: NavGroupItem): React.ReactNode => {
    if (isRail) {
      return renderRailGroupItem(group);
    }

    const Icon = group.icon;
    const label = resolveLabel(group);
    const isOpen = expandedIds.has(group.id);
    const activeDescendant = hasActiveDescendant(group, location.pathname);
    const rollup = computeGroupRollup(group, badges);

    const groupElement = (
      <Collapsible.Root
        open={isOpen}
        onOpenChange={(nextOpen) => onToggleGroup(group.id, nextOpen)}
        data-testid={group.testId ?? `nav-group-${group.id}`}
      >
        <Collapsible.Trigger asChild>
          <button
            type="button"
            title={label}
            data-testid={`nav-group-trigger-${group.id}`}
            className={getGroupTriggerClasses(
              variant,
              isOpen,
              activeDescendant,
              depth,
            )}
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {Icon && (
                <Icon
                  className={`${
                    depth > 0 ? "w-4 h-4" : "w-5 h-5"
                  } opacity-80 group-hover:scale-110 transition-transform shrink-0`}
                />
              )}
              <span className="font-medium truncate">{label}</span>
            </div>

            {!isOpen && rollup.badgeCount > 0 ? (
              <span
                data-testid={`nav-group-badge-${group.id}`}
                className="bg-eso-gold text-eso-navy text-xs font-bold px-2 py-0.5 rounded-full shrink-0"
              >
                {rollup.badgeCount}
              </span>
            ) : !isOpen && rollup.statusDot ? (
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${rollup.statusDot.colorClass} ${
                  rollup.statusDot.pulse ? "animate-pulse" : ""
                }`}
                title={rollup.statusDot.title}
                data-testid={`nav-group-dot-${group.id}`}
              />
            ) : !isOpen && activeDescendant ? (
              <span
                aria-hidden="true"
                data-testid={`nav-group-active-dot-${group.id}`}
                className="w-1.5 h-1.5 rounded-full bg-eso-gold shrink-0"
              />
            ) : null}

            <ChevronDown
              aria-hidden="true"
              className={`w-4 h-4 text-eso-stone shrink-0 transition-transform duration-200 ease-out motion-reduce:transition-none ${
                isOpen ? "rotate-180" : ""
              }`}
            />
          </button>
        </Collapsible.Trigger>

        <Collapsible.Content
          data-testid={`nav-group-content-${group.id}`}
          className="mundus-collapsible-content"
        >
          <div className="ml-5 pl-3 border-l border-eso-charcoal-light/70 space-y-1 py-1">
            <CollapsibleNavTree
              nodes={group.children}
              expandedIds={expandedIds}
              onToggleGroup={onToggleGroup}
              badges={badges}
              variant={variant}
              scrollContainerId={scrollContainerId}
              renderItemWrapper={renderItemWrapper}
              onItemActivate={onItemActivate}
              depth={depth + 1}
            />
          </div>
        </Collapsible.Content>
      </Collapsible.Root>
    );

    if (group.privacyService) {
      return (
        <PrivacyGate key={group.id} service={group.privacyService}>
          {groupElement}
        </PrivacyGate>
      );
    }

    return <React.Fragment key={group.id}>{groupElement}</React.Fragment>;
  };

  return (
    <>
      {nodes.map((node) =>
        node.type === "group" ? renderGroupItem(node) : renderLinkItem(node),
      )}
    </>
  );
}
