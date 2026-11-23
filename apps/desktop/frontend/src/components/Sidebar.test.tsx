import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router";
import { Sidebar } from "./Sidebar";
import { SIDEBAR_EXPANDED_GROUPS_STORAGE_KEY } from "./sidebarNavigationConfig";
import { SIDEBAR_LAYOUT_STORAGE_KEY } from "./navigation";
import { useSettingsStore } from "../stores/settingsStore";
import { useQueueStore } from "../stores/queueStore";
import { useSocialStore } from "../stores/socialStore";
import { useAccountStore } from "../stores/accountStore";
import { useBackupStore } from "../stores/backupStore";
import { store, backup, social, account } from "../../wailsjs/go/models";
import i18n from "../i18n/config";

function RouteDriver({ target }: { target: string }) {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      data-testid="driver-navigate"
      onClick={() => navigate(target)}
    >
      Navigate
    </button>
  );
}

describe("Sidebar navigation menu organization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();

    useSettingsStore.setState({
      config: new store.Config({
        mundus_account_enabled: true,
        social_enabled: true,
        acknowledged_privacy_services: {
          mundus_account: true,
          social_sharing: true,
        },
        contexts: {},
      }),
      activeContextName: null,
    });

    useQueueStore.setState({ tasks: [] });
    useSocialStore.setState({
      notifications: [],
      incomingRequests: [],
    });
    useAccountStore.setState({ session: null });
    useBackupStore.setState({ syncStatus: null });
  });

  it("renders workflow-tiered hierarchy with Cloud Sync top-level and default expand/collapse states", () => {
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Sidebar updateCount={0} />
      </MemoryRouter>,
    );

    const mainNav = screen.getByRole("navigation", { name: /main navigation/i });
    const footerNav = screen.getByRole("navigation", {
      name: /utilities & support/i,
    });

    // Primary nav order: Dashboard -> Addons -> Characters & Profiles -> Cloud Sync -> Tools & Maintenance
    const primaryOrder = Array.from(
      mainNav.querySelectorAll(
        "[data-testid^='nav-item-'], [data-testid^='nav-group-trigger-']",
      ),
    ).map((el) => el.getAttribute("data-testid"));

    expect(primaryOrder).toEqual([
      "nav-item-dashboard",
      "nav-group-trigger-addons",
      "nav-item-installed",
      "nav-item-browse",
      "nav-group-trigger-characters_profiles",
      "nav-item-profiles",
      "nav-item-characters",
      "nav-item-backups",
      "nav-group-trigger-tools_maintenance",
    ]);

    // Default expanded vs collapsed
    expect(screen.getByTestId("nav-group-trigger-addons")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(
      screen.getByTestId("nav-group-trigger-characters_profiles"),
    ).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByTestId("nav-group-trigger-tools_maintenance"),
    ).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByTestId("nav-item-performance")).not.toBeInTheDocument();
    expect(screen.queryByTestId("nav-item-queue")).not.toBeInTheDocument();

    // Footer order: Mundus Account -> Inbox -> Settings -> Help & Info (collapsed)
    const footerOrder = Array.from(
      footerNav.querySelectorAll(
        "[data-testid^='nav-item-'], [data-testid^='nav-group-trigger-']",
      ),
    ).map((el) => el.getAttribute("data-testid"));

    expect(footerOrder).toEqual([
      "nav-item-account",
      "nav-item-inbox",
      "nav-item-settings",
      "nav-group-trigger-help_info",
    ]);
    expect(screen.getByTestId("nav-group-trigger-help_info")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("persists expand/collapse preferences to localStorage across remounts", () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Sidebar updateCount={0} />
      </MemoryRouter>,
    );

    // Collapse Addons, expand Tools & Maintenance
    fireEvent.click(screen.getByTestId("nav-group-trigger-addons"));
    fireEvent.click(screen.getByTestId("nav-group-trigger-tools_maintenance"));

    const persisted = JSON.parse(
      window.localStorage.getItem(SIDEBAR_EXPANDED_GROUPS_STORAGE_KEY) || "[]",
    );
    expect(persisted).toContain("characters_profiles");
    expect(persisted).toContain("tools_maintenance");
    expect(persisted).not.toContain("addons");

    unmount();

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Sidebar updateCount={0} />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("nav-group-trigger-addons")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(
      screen.getByTestId("nav-group-trigger-tools_maintenance"),
    ).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByTestId("nav-item-queue")).toBeInTheDocument();
  });

  it("auto-expands collapsed parent groups when navigating to a child route", () => {
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <RouteDriver target="/queue" />
        <Sidebar updateCount={0} />
      </MemoryRouter>,
    );

    expect(
      screen.getByTestId("nav-group-trigger-tools_maintenance"),
    ).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(screen.getByTestId("driver-navigate"));

    expect(
      screen.getByTestId("nav-group-trigger-tools_maintenance"),
    ).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByTestId("nav-item-queue")).toHaveAttribute(
      "aria-current",
      "page",
    );

    // User can still manually collapse afterward
    fireEvent.click(screen.getByTestId("nav-group-trigger-tools_maintenance"));
    expect(
      screen.getByTestId("nav-group-trigger-tools_maintenance"),
    ).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.getByTestId("nav-group-active-dot-tools_maintenance"),
    ).toBeInTheDocument();
  });

  it("rolls up update and active task badges onto collapsed parents and shows sync attention dot on Cloud Sync", () => {
    useQueueStore.setState({
      tasks: [
        {
          id: "t1",
          type: "Download",
          name: "LibAddonMenu",
          status: "Running",
          progress: "50%",
          logs: [],
        },
        {
          id: "t2",
          type: "Download",
          name: "HarvestMap",
          status: "Queued",
          progress: "0%",
          logs: [],
        },
      ],
    });
    useBackupStore.setState({
      syncStatus: new backup.SyncStatus({ state: "conflict" }),
    });

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Sidebar updateCount={5} />
      </MemoryRouter>,
    );

    // Top-level Cloud Sync displays attention dot directly
    expect(
      screen.getByTestId("sidebar-sync-attention-dot"),
    ).toBeInTheDocument();

    // Collapsed Tools & Maintenance rolls up 2 active tasks
    expect(
      screen.getByTestId("nav-group-badge-tools_maintenance"),
    ).toHaveTextContent("2");

    // Collapse Addons to see updateCount roll up from My Addons
    fireEvent.click(screen.getByTestId("nav-group-trigger-addons"));
    expect(screen.getByTestId("nav-group-badge-addons")).toHaveTextContent(
      "5",
    );
  });

  it("respects PrivacyGate for Mundus Account and Social Inbox and shows unread badge", () => {
    useAccountStore.setState({
      session: new account.AccountSession({ handle: "vestige" }),
    });
    useSocialStore.setState({
      notifications: [
        new social.SocialNotification({ id: "n1", status: "unread" }),
        new social.SocialNotification({ id: "n2", status: "read" }),
      ],
      incomingRequests: [new social.FriendRequest({ id: "r1" })],
    });

    const { rerender } = render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Sidebar updateCount={0} />
      </MemoryRouter>,
    );

    expect(screen.getByText("@vestige")).toBeInTheDocument();
    expect(screen.getByTestId("sidebar-inbox-badge")).toHaveTextContent("2");

    act(() => {
      useSettingsStore.setState({
        config: new store.Config({
          mundus_account_enabled: false,
          social_enabled: false,
          acknowledged_privacy_services: {
            mundus_account: true,
            social_sharing: true,
          },
        }),
      });
    });

    rerender(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Sidebar updateCount={0} />
      </MemoryRouter>,
    );

    expect(screen.queryByTestId("nav-item-account")).not.toBeInTheDocument();
    expect(screen.queryByTestId("nav-item-inbox")).not.toBeInTheDocument();
  });

  it("smoothly scrolls #main-scroll-container to top when re-clicking the active nav item", () => {
    const scrollContainer = document.createElement("div");
    scrollContainer.id = "main-scroll-container";
    const scrollToSpy = vi.fn();
    scrollContainer.scrollTo = scrollToSpy;
    document.body.appendChild(scrollContainer);

    try {
      render(
        <MemoryRouter initialEntries={["/dashboard"]}>
          <Sidebar updateCount={0} />
        </MemoryRouter>,
      );

      fireEvent.click(screen.getByTestId("nav-item-dashboard"));
      expect(scrollToSpy).toHaveBeenCalledWith({
        top: 0,
        behavior: "smooth",
      });
    } finally {
      scrollContainer.remove();
    }
  });

  it("auto-sizes wider than 256px by default and recalculates on language change", async () => {
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Sidebar updateCount={0} />
      </MemoryRouter>,
    );

    const aside = screen.getByTestId("app-sidebar");
    expect(aside).toHaveAttribute("data-collapsed", "false");
    const initialWidth = parseInt(aside.style.width, 10);
    expect(initialWidth).toBeGreaterThan(256);

    await act(async () => {
      await i18n.changeLanguage("de");
    });
    const deWidth = parseInt(aside.style.width, 10);
    expect(deWidth).toBeGreaterThanOrEqual(240);

    await act(async () => {
      await i18n.changeLanguage("en");
    });
  });

  it("collapses into an icon-only rail via button and Ctrl+B, opens group flyouts, and persists across remounts", () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <input data-testid="test-input" />
        <Sidebar updateCount={3} />
      </MemoryRouter>,
    );

    const aside = screen.getByTestId("app-sidebar");
    expect(aside).toHaveAttribute("data-collapsed", "false");

    // Ctrl+B inside an input should be ignored
    const input = screen.getByTestId("test-input");
    fireEvent.keyDown(input, { key: "b", ctrlKey: true });
    expect(aside).toHaveAttribute("data-collapsed", "false");

    // Collapse via header button
    fireEvent.click(screen.getByTestId("sidebar-collapse-button"));
    expect(aside).toHaveAttribute("data-collapsed", "true");
    expect(aside.style.width).toBe("64px");
    expect(screen.getByTestId("sidebar-expand-button")).toBeInTheDocument();
    expect(
      screen.queryByTestId("sidebar-resize-handle"),
    ).not.toBeInTheDocument();

    // Open Addons flyout in icon rail mode
    fireEvent.click(screen.getByTestId("nav-group-trigger-addons"));
    expect(screen.getByTestId("nav-group-flyout-addons")).toBeInTheDocument();
    expect(screen.getByTestId("nav-item-installed")).toBeInTheDocument();

    const persisted = JSON.parse(
      window.localStorage.getItem(SIDEBAR_LAYOUT_STORAGE_KEY) || "{}",
    );
    expect(persisted.collapsed).toBe(true);

    unmount();

    // Remount remembers collapsed rail state
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Sidebar updateCount={3} />
      </MemoryRouter>,
    );
    const remountedAside = screen.getByTestId("app-sidebar");
    expect(remountedAside).toHaveAttribute("data-collapsed", "true");
    expect(remountedAside.style.width).toBe("64px");

    // Ctrl+B expands back out
    fireEvent.keyDown(window, { key: "b", ctrlKey: true });
    expect(remountedAside).toHaveAttribute("data-collapsed", "false");
    expect(parseInt(remountedAside.style.width, 10)).toBeGreaterThan(256);
  });

  it("supports pointer drag resizing, keyboard separator resizing, double-click auto-fit reset, and responsive window clamping", () => {
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      writable: true,
      value: 1280,
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Sidebar updateCount={0} />
      </MemoryRouter>,
    );

    const aside = screen.getByTestId("app-sidebar");
    const autoWidth = parseInt(aside.style.width, 10);
    const handle = screen.getByTestId("sidebar-resize-handle");

    // Pointer drag wider by +60px (use MouseEvent-backed pointer events for jsdom compatibility)
    fireEvent(
      handle,
      new MouseEvent("pointerdown", {
        bubbles: true,
        button: 0,
        clientX: autoWidth,
      }),
    );
    fireEvent(
      window,
      new MouseEvent("pointermove", {
        bubbles: true,
        clientX: autoWidth + 60,
      }),
    );
    fireEvent(
      window,
      new MouseEvent("pointerup", {
        bubbles: true,
        clientX: autoWidth + 60,
      }),
    );

    const resizedWidth = parseInt(aside.style.width, 10);
    expect(resizedWidth).toBe(autoWidth + 60);

    // Persists customWidth across remount
    unmount();
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Sidebar updateCount={0} />
      </MemoryRouter>,
    );
    const remountedAside = screen.getByTestId("app-sidebar");
    expect(parseInt(remountedAside.style.width, 10)).toBe(resizedWidth);

    // Responsive clamping when viewport narrows, restoring when viewport widens
    act(() => {
      window.innerWidth = 760;
      window.dispatchEvent(new Event("resize"));
    });
    expect(parseInt(remountedAside.style.width, 10)).toBeLessThanOrEqual(280);

    act(() => {
      window.innerWidth = 1280;
      window.dispatchEvent(new Event("resize"));
    });
    expect(parseInt(remountedAside.style.width, 10)).toBe(resizedWidth);

    // Keyboard arrow adjustments and double-click auto-fit reset
    const remountedHandle = screen.getByTestId("sidebar-resize-handle");
    fireEvent.keyDown(remountedHandle, { key: "ArrowRight" });
    expect(parseInt(remountedAside.style.width, 10)).toBe(resizedWidth + 16);

    fireEvent.doubleClick(remountedHandle);
    expect(parseInt(remountedAside.style.width, 10)).toBe(autoWidth);
  });
});
