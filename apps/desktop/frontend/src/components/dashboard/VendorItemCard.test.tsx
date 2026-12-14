import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { VendorItemCard } from "./VendorItemCard";
import { VendorViewItem } from "../../stores/vendorStore";

vi.mock("../../../wailsjs/runtime/runtime", () => ({
  BrowserOpenURL: vi.fn(),
}));

vi.mock("../../privacy/usePrivacyService", () => ({
  usePrivacyService: vi.fn().mockReturnValue({ isEnabled: true }),
}));

const { mockToggleManualOwnership } = vi.hoisted(() => ({
  mockToggleManualOwnership: vi.fn(),
}));

vi.mock("../../stores/vendorStore", () => ({
  useVendorStore: vi.fn().mockReturnValue({
    fetchItemDetails: vi.fn(),
    toggleManualOwnership: mockToggleManualOwnership,
    itemDetailsByUrl: {
      "https://eso-hub.com/en/sets/zaan": {
        item_url: "https://eso-hub.com/en/sets/zaan",
        name: "Zaan's Helm",
        quality: "Legendary",
        bonuses: ["(1 item) Adds 1206 Maximum Health", "(2 items) Creates beam of fire"],
        description: "Monster helm acquired from Scalecaller Peak.",
        source_info: "Scalecaller Peak",
        bind_type: "Bind on Pickup",
      },
    },
    loadingDetailsByUrl: {},
  }),
}));

describe("VendorItemCard", () => {
  const mockItem: VendorViewItem = {
    id: "zaan-helm",
    name: "Zaan's Helm",
    category: "Monster Set",
    slot: "Head",
    set_name: "Zaan",
    quality: "Legendary",
    bind_type: "Bind on Pickup",
    prices: [
      { amount: 100000, currency: "gold" },
      { amount: 200000, currency: "alliance_points" },
    ],
    icon_url: "https://eso-hub.com/storage/icons/gear_zaan_helm.png",
    item_url: "https://eso-hub.com/en/sets/zaan",
    is_watched: false,
  };

  it("renders item name, slot, prices and icon correctly", () => {
    const handleToggleWatch = vi.fn();
    render(
      <VendorItemCard
        item={mockItem}
        vendorId="golden_vendor"
        variant="current"
        onToggleWatch={handleToggleWatch}
      />,
    );

    expect(screen.getByText("Zaan's Helm")).toBeInTheDocument();
    expect(screen.getByText("Head")).toBeInTheDocument();
    expect(screen.getByText("100,000")).toBeInTheDocument();
    expect(screen.getByText("200,000")).toBeInTheDocument();

    const img = screen.getByRole("img");
    expect(img).toHaveAttribute("src", "https://eso-hub.com/storage/icons/gear_zaan_helm.png");
  });

  it("expands slide-down drawer on click to show set bonuses and metadata", () => {
    const handleToggleWatch = vi.fn();
    render(
      <VendorItemCard
        item={mockItem}
        vendorId="golden_vendor"
        variant="current"
        onToggleWatch={handleToggleWatch}
      />,
    );

    // Click card to expand
    fireEvent.click(screen.getByText("Zaan's Helm"));

    expect(screen.getByText(/Set Bonuses/i)).toBeInTheDocument();
    expect(screen.getByText(/\(1 item\) Adds 1206 Maximum Health/i)).toBeInTheDocument();
    expect(screen.getByText("Scalecaller Peak")).toBeInTheDocument();
  });

  it("renders Historical badge when variant is archive", () => {
    const handleToggleWatch = vi.fn();
    render(
      <VendorItemCard
        item={mockItem}
        vendorId="golden_vendor"
        variant="archive"
        cycleLabel="Cycle 2026-W45"
        onToggleWatch={handleToggleWatch}
      />,
    );

    expect(screen.getByText("Historical:")).toBeInTheDocument();
    expect(screen.getByText("Cycle 2026-W45")).toBeInTheDocument();
  });

  it("renders Available Now! badge when variant is watchlist and isAvailableNow is true", () => {
    const handleToggleWatch = vi.fn();
    render(
      <VendorItemCard
        item={{ ...mockItem, is_watched: true }}
        vendorId="golden_vendor"
        variant="watchlist"
        isAvailableNow={true}
        onToggleWatch={handleToggleWatch}
      />,
    );

    expect(screen.getByText("Available Now!")).toBeInTheDocument();
  });

  it("calls onToggleWatch when star icon is clicked without expanding card", () => {
    const handleToggleWatch = vi.fn();
    render(
      <VendorItemCard
        item={mockItem}
        vendorId="golden_vendor"
        variant="current"
        onToggleWatch={handleToggleWatch}
      />,
    );

    const starBtn = screen.getByTitle("Add to watchlist");
    fireEvent.click(starBtn);

    expect(handleToggleWatch).toHaveBeenCalledWith(mockItem, "golden_vendor");
  });

  it("renders Vendor Debut, New in ESO, and Collected badges", () => {
    const debutItem: VendorViewItem = {
      ...mockItem,
      is_new_to_vendor: true,
      is_new_in_eso: true,
      release_patch: "Update 44",
      ownership: {
        status: "collected",
        source: "Item Set Browser",
        detail: "Unlocked in Set Collections",
      },
    };

    render(
      <VendorItemCard
        item={debutItem}
        vendorId="golden_vendor"
        variant="current"
        onToggleWatch={vi.fn()}
      />,
    );

    expect(screen.getByText("★ Vendor Debut")).toBeInTheDocument();
    expect(screen.getByText(/New in ESO \(Update 44\)/i)).toBeInTheDocument();
    expect(screen.getByText("Collected")).toBeInTheDocument();

    // Clicking the collected button should toggle ownership
    fireEvent.click(screen.getByText("Collected"));
    expect(mockToggleManualOwnership).toHaveBeenCalledWith("Zaan's Helm", false);
  });

  it("renders Domihaus helm/visage items with helm classification and armor fallback icon rather than jewelry", () => {
    const domihausHelm: VendorViewItem = {
      id: "domihaus-visage-0",
      name: "Domihaus's Visage",
      category: "helm",
      slot: "Head",
      set_name: "Domihaus",
      quality: "Legendary",
      bind_type: "Bind on Pickup",
      prices: [
        { amount: 100000, currency: "gold" },
        { amount: 200000, currency: "alliance_points" },
      ],
      icon_url: "",
      item_url: "https://eso-hub.com/en/sets/domihaus",
      is_watched: false,
    };

    const { rerender } = render(
      <VendorItemCard
        item={domihausHelm}
        vendorId="golden_vendor"
        variant="current"
        onToggleWatch={vi.fn()}
      />,
    );

    expect(screen.getByText("Domihaus's Visage")).toBeInTheDocument();
    expect(screen.getByText("Head")).toBeInTheDocument();
    expect(screen.getByText("helm")).toBeInTheDocument();
    expect(screen.getByTestId("fallback-icon-armor")).toBeInTheDocument();
    expect(screen.queryByTestId("fallback-icon-jewelry")).not.toBeInTheDocument();

    // Even if a stale cached item has category="jewelry", defensive resolution corrects it
    rerender(
      <VendorItemCard
        item={{
          ...domihausHelm,
          category: "jewelry",
          slot: "Jewelry",
          bind_type: "Bind on Equip",
        }}
        vendorId="golden_vendor"
        variant="current"
        onToggleWatch={vi.fn()}
      />,
    );

    expect(screen.getByText("Head")).toBeInTheDocument();
    expect(screen.getByText("helm")).toBeInTheDocument();
    expect(screen.getByTestId("fallback-icon-armor")).toBeInTheDocument();
    expect(screen.queryByTestId("fallback-icon-jewelry")).not.toBeInTheDocument();
  });
});
