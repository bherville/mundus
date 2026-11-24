import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { AddonReferenceChip } from "./AddonReferenceChip";
import { domain } from "../../wailsjs/go/models";
import { useAddonStore } from "../stores/addonStore";
import { buildUpdatesByIdMap } from "../utils/addonMatcher";

function makeAddon(overrides: {
  id?: string;
  name?: string;
  version?: string;
  installed_path?: string;
  is_enabled?: boolean;
}): domain.Addon {
  return domain.Addon.createFrom({
    installed_path: overrides.installed_path ?? "/AddOns/TestAddon",
    is_enabled: overrides.is_enabled ?? true,
    status: "installed",
    metadata: domain.AddonMetadata.createFrom({
      id: overrides.id ?? "test-addon",
      name: overrides.name ?? "Test Addon",
      version: overrides.version ?? "1.2.3",
    }),
  });
}

describe("AddonReferenceChip", () => {
  const mockSetActiveAddonDetails = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    useAddonStore.setState({
      setActiveAddonDetails: mockSetActiveAddonDetails,
    });
  });

  it("renders rich matched chip with display name, folder subtitle, version, update cue, and count", () => {
    const addon = makeAddon({
      id: "test-addon",
      name: "Test Addon",
      version: "1.2.3",
      installed_path: "/AddOns/TestAddon",
      is_enabled: true,
    });
    const updatesById = buildUpdatesByIdMap([
      domain.AddonMetadata.createFrom({ id: "test-addon", version: "1.3.0" }),
    ]);
    const onOpenDetails = vi.fn();

    render(
      <AddonReferenceChip
        identifier="TestAddon"
        matchedAddon={addon}
        updatesById={updatesById}
        sourceLine="user:/AddOns/TestAddon/main.lua:40"
        count={3}
        onOpenDetails={onOpenDetails}
      />,
    );

    const btn = screen.getByRole("button", { name: "View details for Test Addon" });
    expect(btn).toBeInTheDocument();
    expect(screen.getByText("Test Addon")).toBeInTheDocument();
    expect(screen.getByText("TestAddon")).toBeInTheDocument();
    expect(screen.getByText("v1.2.3")).toBeInTheDocument();
    expect(screen.getByText("(x3)")).toBeInTheDocument();
    expect(
      screen.getByLabelText("Update available: v1.3.0"),
    ).toBeInTheDocument();
    expect(btn.getAttribute("title")).toContain("user:/AddOns/TestAddon/main.lua:40");

    fireEvent.click(btn);
    expect(onOpenDetails).toHaveBeenCalledWith(addon);
  });

  it("omits duplicate folder subtitle when display name matches folder name and renders disabled badge", () => {
    const addon = makeAddon({
      id: "loot-log",
      name: "LootLog",
      version: "2.0.0",
      installed_path: "/AddOns/LootLog",
      is_enabled: false,
    });

    render(
      <AddonReferenceChip
        identifier="LootLog"
        matchedAddon={addon}
      />,
    );

    expect(screen.getAllByText("LootLog")).toHaveLength(1);
    expect(screen.getByText("Disabled")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "View details for LootLog" }));
    expect(mockSetActiveAddonDetails).toHaveBeenCalledWith(addon);
  });

  it("renders inline variant and stops propagation when requested", () => {
    const addon = makeAddon({
      id: "loot-drop",
      name: "Loot Drop",
      installed_path: "/AddOns/LootDrop",
      is_enabled: false,
    });
    const parentClick = vi.fn();
    const onOpenDetails = vi.fn();

    render(
      <div onClick={parentClick}>
        <AddonReferenceChip
          identifier="LootDrop"
          matchedAddon={addon}
          variant="inline"
          stopPropagation
          onOpenDetails={onOpenDetails}
        />
      </div>,
    );

    const btn = screen.getByRole("button", { name: "View details for Loot Drop" });
    fireEvent.click(btn);
    expect(onOpenDetails).toHaveBeenCalledWith(addon);
    expect(parentClick).not.toHaveBeenCalled();
  });

  it("degrades gracefully to a non-interactive badge with tooltip for uninstalled or unknown callers", () => {
    const { rerender } = render(
      <AddonReferenceChip
        identifier="RemovedAddon"
        matchedAddon={null}
        sourceLine="user:/AddOns/RemovedAddon/init.lua:9"
        count={2}
      />,
    );

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    const uninstalledBadge = screen.getByText("RemovedAddon").closest("div")!;
    expect(uninstalledBadge.getAttribute("title")).toContain(
      "Addon is not currently installed",
    );
    expect(uninstalledBadge.getAttribute("title")).toContain(
      "user:/AddOns/RemovedAddon/init.lua:9",
    );

    rerender(
      <AddonReferenceChip
        identifier="Unknown"
        matchedAddon={null}
        count={1}
      />,
    );
    const unknownBadge = screen.getByText("Unknown").closest("div")!;
    expect(unknownBadge.getAttribute("title")).toContain(
      "Unable to match to an installed addon",
    );
  });

  it("supports optional unmatched click callback", () => {
    const onUnmatchedClick = vi.fn();
    render(
      <AddonReferenceChip
        identifier="UninstalledProfilerAddon"
        matchedAddon={null}
        onUnmatchedClick={onUnmatchedClick}
      />,
    );

    fireEvent.click(screen.getByRole("button"));
    expect(onUnmatchedClick).toHaveBeenCalledWith("UninstalledProfilerAddon");
  });
});
