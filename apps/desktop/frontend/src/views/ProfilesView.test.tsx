import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { ProfilesView } from "./ProfilesView";
import { useProfileStore } from "../stores/profileStore";
import { useAddonStore } from "../stores/addonStore";
import { domain, profile } from "../../wailsjs/go/models";

vi.mock("react-hot-toast", () => ({
  default: {
    success: vi.fn(),
    error: vi.fn(),
  },
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("../components/help/HelpButton", () => ({
  HelpButton: () => <span data-testid="help-btn" />,
}));

describe("ProfilesView", () => {
  const mockSaveProfile = vi.fn().mockResolvedValue(undefined);
  const mockApplyProfile = vi.fn().mockResolvedValue(undefined);
  const mockDeleteProfile = vi.fn().mockResolvedValue(undefined);
  const mockDuplicateProfile = vi.fn().mockResolvedValue(undefined);
  const mockRenameProfile = vi.fn().mockResolvedValue(undefined);

  const mockProfiles = [
    new profile.Profile({
      id: "p1",
      name: "PvP Stamina",
      source_scope: "all",
      created_at: new Date("2026-01-01T00:00:00Z").toISOString(),
      linked_characters: ["char:NA Megaserver-WarriorOne", "char:NA Megaserver-WarriorTwo"],
    }),
    new profile.Profile({
      id: "p2",
      name: "Trial Healer",
      source_scope: "default",
      created_at: new Date("2026-01-02T00:00:00Z").toISOString(),
      linked_characters: [],
    }),
  ];

  beforeEach(() => {
    vi.resetAllMocks();
    useAddonStore.setState({
      scopes: domain.AddonScopes.createFrom({ accounts: [], characters: [] }),
      fetchScopes: vi.fn(),
    });
    useProfileStore.setState({
      profiles: mockProfiles,
      loading: false,
      error: null,
      fetchProfiles: vi.fn(),
      saveProfile: mockSaveProfile,
      applyProfile: mockApplyProfile,
      deleteProfile: mockDeleteProfile,
      duplicateProfile: mockDuplicateProfile,
      renameProfile: mockRenameProfile,
    });
  });

  it("renders Addon Profiles header and Capture From dropdown with existing profiles", () => {
    render(<ProfilesView />);

    expect(screen.getByText("Addon Profiles")).toBeInTheDocument();
    expect(screen.getByText("Capture From")).toBeInTheDocument();

    // Check options inside optgroup
    expect(screen.getByRole("group", { name: "Existing Profiles" })).toBeInTheDocument();
    expect(screen.getByText("Profile: PvP Stamina")).toBeInTheDocument();
    expect(screen.getByText("Profile: Trial Healer")).toBeInTheDocument();
  });

  it("renders profile cards with linked character badges, duplicate button, and rename button", () => {
    render(<ProfilesView />);

    expect(screen.getByText("PvP Stamina")).toBeInTheDocument();
    expect(screen.getByText("Trial Healer")).toBeInTheDocument();

    // Check linked character badges on PvP Stamina
    expect(screen.getByText("WarriorOne")).toBeInTheDocument();
    expect(screen.getByText("WarriorTwo")).toBeInTheDocument();
    expect(screen.getByText("No characters linked")).toBeInTheDocument();

    // Check buttons
    expect(screen.getAllByTitle("Duplicate Profile")).toHaveLength(2);
    expect(screen.getAllByTitle("Rename Profile")).toHaveLength(2);
  });

  it("filters profiles using search input", () => {
    render(<ProfilesView />);

    const searchInput = screen.getByPlaceholderText("Filter profiles or linked characters...");
    fireEvent.change(searchInput, { target: { value: "Healer" } });

    expect(screen.queryByText("PvP Stamina")).not.toBeInTheDocument();
    expect(screen.getByText("Trial Healer")).toBeInTheDocument();
  });

  it("renders sub-profiles with parent badge and shows Create Sub-Profile button on base profiles", () => {
    const profilesWithSub = [
      ...mockProfiles,
      new profile.Profile({
        id: "p3",
        name: "Arcanist Healer",
        parent_id: "p2",
        source_scope: "parent:p2",
        created_at: new Date("2026-01-03T00:00:00Z").toISOString(),
        linked_characters: ["char:NA Megaserver-ArcanistOne"],
      }),
    ];
    useProfileStore.setState({ profiles: profilesWithSub });

    render(<ProfilesView />);

    expect(screen.getByText("Arcanist Healer")).toBeInTheDocument();
    expect(screen.getByText("Sub-Profile of Trial Healer")).toBeInTheDocument();
    expect(screen.getByText("Base Profile (1 sub-profile)")).toBeInTheDocument();
    expect(screen.getAllByTitle("Create Sub-Profile extending this profile")).toHaveLength(2);
  });

  it("shows active and hidden character counts on Manage Characters & Scopes button and excludes hidden characters from badges", () => {
    useAddonStore.setState({
      scopes: domain.AddonScopes.createFrom({
        accounts: [],
        characters: [
          {
            key: "char:NA Megaserver-WarriorOne",
            server: "NA Megaserver",
            name: "WarriorOne",
            is_hidden: false,
          },
          {
            key: "char:NA Megaserver-WarriorTwo",
            server: "NA Megaserver",
            name: "WarriorTwo",
            is_hidden: true,
          },
        ],
      }),
    });

    render(<ProfilesView />);

    expect(screen.getByText("Manage Characters & Scopes")).toBeInTheDocument();
    expect(screen.getByText("1 active • 1 hidden")).toBeInTheDocument();
    expect(screen.getByText("WarriorOne")).toBeInTheDocument();
    expect(screen.queryByText("WarriorTwo")).not.toBeInTheDocument();
  });

  it("renders auto-link tags, auto-linked characters, and addon tag rule counts on profile cards", () => {
    useProfileStore.setState({
      profiles: [
        new profile.Profile({
          id: "p-tagged",
          name: "Trials Roster",
          created_at: new Date("2026-01-04T00:00:00Z").toISOString(),
          linked_characters: [],
          auto_linked_characters: ["char:NA Megaserver-RaidTank"],
          auto_link_tags: ["role:tank", "environment:pve"],
          auto_link_match_mode: "all",
          addon_tag_rules: [
            { id: "r1", action: "enable", match_mode: "all", tags: ["essential"] },
          ],
        }),
      ],
    });

    render(<ProfilesView />);

    expect(screen.getByText("RaidTank")).toBeInTheDocument();
    expect(screen.getByText("Auto-link (all):")).toBeInTheDocument();
    expect(screen.getByText("1 Addon Rule")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Addon Tag Rules/i })).toBeInTheDocument();
  });
});
