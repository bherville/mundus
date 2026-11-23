import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router";
import { Folder, FileText, Shield } from "lucide-react";
import {
  CollapsibleNavTree,
  NavNode,
  computeGroupRollup,
  filterNavTree,
  findAncestorGroupIdsForPath,
  loadExpandedGroupIds,
  saveExpandedGroupIds,
  useCollapsibleNav,
} from "./index";
import { useSettingsStore } from "../../stores/settingsStore";
import { store } from "../../../wailsjs/go/models";
import "../../i18n/config";

const SAMPLE_TREE: NavNode[] = [
  {
    type: "item",
    id: "overview",
    to: "/overview",
    defaultLabel: "Overview",
    icon: FileText,
  },
  {
    type: "group",
    id: "account",
    defaultLabel: "Account",
    icon: Folder,
    defaultExpanded: false,
    children: [
      {
        type: "item",
        id: "profile",
        to: "/settings/account/profile",
        defaultLabel: "Profile",
        keywords: ["handle", "identity"],
      },
      {
        type: "group",
        id: "account_security",
        defaultLabel: "Security",
        defaultExpanded: false,
        children: [
          {
            type: "item",
            id: "providers",
            to: "/settings/account/security/providers",
            defaultLabel: "Linked Providers",
            badgeKey: "alerts",
            keywords: ["google", "gitlab", "oauth"],
          },
          {
            type: "item",
            id: "sessions",
            to: "/settings/account/security/sessions",
            defaultLabel: "Sessions",
            privacyService: "social_sharing",
            icon: Shield,
          },
        ],
      },
    ],
  },
];

function Harness({
  nodes,
  storageKey = "test.nav.v1",
  badges,
}: {
  nodes: NavNode[];
  storageKey?: string;
  badges?: Record<string, number | undefined>;
}) {
  const navigate = useNavigate();
  const { expandedIds, setGroupExpanded } = useCollapsibleNav({
    nodes,
    storageKey,
  });

  return (
    <div>
      <button
        type="button"
        data-testid="goto-providers"
        onClick={() => navigate("/settings/account/security/providers")}
      >
        Go Providers
      </button>
      <CollapsibleNavTree
        nodes={nodes}
        expandedIds={expandedIds}
        onToggleGroup={setGroupExpanded}
        badges={badges}
        variant="settings"
      />
    </div>
  );
}

describe("navigation utilities", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("finds all ancestor group IDs across nested levels", () => {
    expect(
      findAncestorGroupIdsForPath(
        SAMPLE_TREE,
        "/settings/account/security/providers",
      ),
    ).toEqual(["account", "account_security"]);

    expect(findAncestorGroupIdsForPath(SAMPLE_TREE, "/overview")).toEqual([]);
  });

  it("computes recursive badge and status dot roll-ups", () => {
    const accountGroup = SAMPLE_TREE[1];
    if (accountGroup.type !== "group") throw new Error("expected group");

    const rollup = computeGroupRollup(accountGroup, { alerts: 4 });
    expect(rollup.badgeCount).toBe(4);
  });

  it("filters nested trees by label and keywords and surfaces matched groups", () => {
    const res = filterNavTree(
      SAMPLE_TREE,
      "oauth",
      (node) => node.defaultLabel,
    );
    expect(res.matchedGroupIds).toEqual(["account_security", "account"]);
    expect(res.nodes).toHaveLength(1);
    const rootGroup = res.nodes[0];
    expect(rootGroup.type).toBe("group");
    if (rootGroup.type === "group") {
      expect(rootGroup.children).toHaveLength(1);
    }
  });

  it("recovers cleanly from malformed JSON or unknown IDs in localStorage", () => {
    const valid = new Set(["account", "account_security"]);
    window.localStorage.setItem("bad-key", "{not-json");
    expect(loadExpandedGroupIds("bad-key", valid, ["account"])).toEqual([
      "account",
    ]);

    window.localStorage.setItem(
      "stale-key",
      JSON.stringify(["account", "removed_group", 123, "account"]),
    );
    expect(loadExpandedGroupIds("stale-key", valid, [])).toEqual(["account"]);

    saveExpandedGroupIds("good-key", ["account_security"]);
    expect(loadExpandedGroupIds("good-key", valid, [])).toEqual([
      "account_security",
    ]);
  });
});

describe("CollapsibleNavTree component", () => {
  beforeEach(() => {
    window.localStorage.clear();
    useSettingsStore.setState({
      config: new store.Config({
        social_enabled: false,
        acknowledged_privacy_services: { social_sharing: true },
      }),
    });
  });

  it("toggles Radix Collapsible groups with accessible aria-expanded and hides collapsed children", () => {
    render(
      <MemoryRouter initialEntries={["/overview"]}>
        <Harness nodes={SAMPLE_TREE} badges={{ alerts: 3 }} />
      </MemoryRouter>,
    );

    const accountTrigger = screen.getByTestId("nav-group-trigger-account");
    expect(accountTrigger).toHaveAttribute("aria-expanded", "false");
    // Collapsed parent displays rolled-up badge count
    expect(screen.getByTestId("nav-group-badge-account")).toHaveTextContent(
      "3",
    );
    expect(screen.queryByText("Profile")).not.toBeInTheDocument();

    fireEvent.click(accountTrigger);
    expect(accountTrigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Profile")).toBeInTheDocument();
    expect(
      screen.queryByTestId("nav-group-badge-account"),
    ).not.toBeInTheDocument();
  });

  it("auto-expands multi-level nested groups on route navigation while permitting manual collapse", () => {
    render(
      <MemoryRouter initialEntries={["/overview"]}>
        <Harness nodes={SAMPLE_TREE} badges={{ alerts: 2 }} />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByTestId("goto-providers"));

    expect(screen.getByTestId("nav-group-trigger-account")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(
      screen.getByTestId("nav-group-trigger-account_security"),
    ).toHaveAttribute("aria-expanded", "true");
    const providersBtn = screen.getByTestId("nav-item-providers");
    expect(providersBtn).toHaveAttribute("aria-current", "page");

    // Manual collapse while staying on the active route still works and highlights parent
    fireEvent.click(screen.getByTestId("nav-group-trigger-account"));
    expect(screen.getByTestId("nav-group-trigger-account")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("enforces PrivacyGate for privacy-governed items", () => {
    render(
      <MemoryRouter initialEntries={["/settings/account/security/providers"]}>
        <Harness nodes={SAMPLE_TREE} />
      </MemoryRouter>,
    );

    expect(screen.getByText("Linked Providers")).toBeInTheDocument();
    expect(screen.queryByText("Sessions")).not.toBeInTheDocument();

    act(() => {
      useSettingsStore.setState({
        config: new store.Config({
          social_enabled: true,
          acknowledged_privacy_services: { social_sharing: true },
        }),
      });
    });

    expect(screen.getByText("Sessions")).toBeInTheDocument();
  });
});
