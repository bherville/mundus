import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { AppContextMenu } from "./ContextMenu";
import { buildAddonContextMenuSections } from "../utils/addonContextMenu";
import { domain } from "../../wailsjs/go/models";
import { Copy, Trash2 } from "lucide-react";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (_key: string, fallback?: string) => fallback || _key,
  }),
}));

describe("AppContextMenu", () => {
  beforeEach(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        readText: vi.fn().mockResolvedValue("clipboard-value"),
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });
  });

  it("renders custom sections and invokes item onSelect on right-click", () => {
    const onCopyName = vi.fn();
    const onDelete = vi.fn();

    render(
      <AppContextMenu
        sections={[
          {
            id: "primary",
            items: [
              {
                id: "copy-name",
                label: "Copy Addon Name",
                icon: Copy,
                onSelect: onCopyName,
              },
            ],
          },
          {
            id: "danger",
            items: [
              {
                id: "uninstall",
                label: "Uninstall",
                icon: Trash2,
                danger: true,
                onSelect: onDelete,
              },
            ],
          },
        ]}
      >
        <div data-testid="target">Addon Card</div>
      </AppContextMenu>,
    );

    fireEvent.contextMenu(screen.getByTestId("target"));

    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(screen.getByText("Copy Addon Name")).toBeInTheDocument();
    expect(screen.getByText("Uninstall")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Copy Addon Name"));
    expect(onCopyName).toHaveBeenCalledTimes(1);
  });

  it("portals inside [role=dialog] when triggered inside a modal", () => {
    render(
      <div role="dialog" data-testid="modal-dialog">
        <AppContextMenu
          sections={[
            {
              id: "modal-actions",
              items: [{ id: "action-1", label: "Modal Action", onSelect: vi.fn() }],
            },
          ]}
        >
          <div data-testid="modal-target">Inside Modal</div>
        </AppContextMenu>
      </div>,
    );

    fireEvent.contextMenu(screen.getByTestId("modal-target"));
    const menu = screen.getByRole("menu");
    const dialog = screen.getByTestId("modal-dialog");
    expect(dialog.contains(menu)).toBe(true);
  });

  it("includes standard input actions when right-clicking a text input", () => {
    render(
      <AppContextMenu includeStandard>
        <div>
          <input data-testid="text-input" defaultValue="Mundus" />
        </div>
      </AppContextMenu>,
    );

    const input = screen.getByTestId("text-input") as HTMLInputElement;
    input.setSelectionRange(0, 6);
    fireEvent.contextMenu(input);

    expect(screen.getByText("Cut")).toBeInTheDocument();
    expect(screen.getByText("Copy")).toBeInTheDocument();
    expect(screen.getByText("Paste")).toBeInTheDocument();
    expect(screen.getByText("Select All")).toBeInTheDocument();
  });

  it("does not open an empty menu on blank non-editable targets without custom sections", () => {
    render(
      <AppContextMenu includeStandard>
        <div data-testid="blank-area">Blank</div>
      </AppContextMenu>,
    );

    fireEvent.contextMenu(screen.getByTestId("blank-area"));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("builds addon context menu sections with privacy gating and status-aware actions", () => {
    const addon = {
      id: "addon-1",
      name: "AwesomeAddon",
      author: "DevUser",
      url: "https://esoui.com/downloads/info1.html",
      ignored: false,
    } as domain.AddonMetadata;

    const installedWithSocial = buildAddonContextMenuSections({
      addon,
      status: "installed",
      displayStatus: "installed",
      folderName: "AwesomeAddon",
      isEnabled: true,
      socialSharingEnabled: true,
      onViewDetails: vi.fn(),
      onToggleEnabled: vi.fn(),
      onOpenFolder: vi.fn(),
      onViewWebsite: vi.fn(),
      onViewAuthor: vi.fn(),
      onShare: vi.fn(),
      onShareWithUser: vi.fn(),
      onToggleIgnore: vi.fn(),
      onReinstall: vi.fn(),
      onUninstall: vi.fn(),
    });

    const flatIds = installedWithSocial.flatMap((s) =>
      s.items.flatMap((i) => [i.id, ...(i.children?.map((c) => c.id) || [])]),
    );
    expect(flatIds).toContain("addon-view-details");
    expect(flatIds).toContain("addon-toggle-enabled");
    expect(flatIds).toContain("addon-open-folder");
    expect(flatIds).toContain("addon-view-website");
    expect(flatIds).toContain("addon-view-author");
    expect(flatIds).toContain("addon-share-with-user");
    expect(flatIds).toContain("addon-uninstall");

    const installedNoSocial = buildAddonContextMenuSections({
      addon: { ...addon, url: "mundus:profiler" } as domain.AddonMetadata,
      status: "update_ready",
      displayStatus: "queued",
      folderName: "AwesomeAddon",
      isEnabled: false,
      socialSharingEnabled: false,
      onUpdate: vi.fn(),
      onShare: vi.fn(),
      onShareWithUser: vi.fn(),
      onUninstall: vi.fn(),
    });

    const noSocialIds = installedNoSocial.flatMap((s) =>
      s.items.flatMap((i) => [i.id, ...(i.children?.map((c) => c.id) || [])]),
    );
    expect(noSocialIds).not.toContain("addon-share-with-user");
    expect(noSocialIds).not.toContain("addon-view-website");
    expect(noSocialIds).toContain("addon-copy-share-link");

    const updateItem = installedNoSocial
      .flatMap((s) => s.items)
      .find((i) => i.id === "addon-update");
    expect(updateItem?.disabled).toBe(true);
  });
});
