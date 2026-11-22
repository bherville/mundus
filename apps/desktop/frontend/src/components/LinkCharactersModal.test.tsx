import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { LinkCharactersModal } from "./LinkCharactersModal";
import { useAddonStore } from "../stores/addonStore";
import { useProfileStore } from "../stores/profileStore";
import { useCharacterStore } from "../stores/characterStore";
import { characters, domain, profile } from "../../wailsjs/go/models";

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

vi.mock("./help/HelpButton", () => ({
  HelpButton: () => <span data-testid="help-btn" />,
}));

describe("LinkCharactersModal", () => {
  const mockSetProfileLinkedCharacters = vi.fn().mockResolvedValue(undefined);
  const mockSetScopeHidden = vi.fn().mockResolvedValue(undefined);

  const mockScopes = domain.AddonScopes.createFrom({
    accounts: [
      domain.AccountScope.createFrom({
        key: "account:@Account1",
        name: "@Account1",
        is_hidden: false,
        characters: [
          domain.CharacterScope.createFrom({
            key: "char:NA Megaserver-CharOne",
            name: "CharOne",
            server: "NA Megaserver",
            account_name: "@Account1",
            is_hidden: false,
          }),
          domain.CharacterScope.createFrom({
            key: "char:NA Megaserver-CharTwo",
            name: "CharTwo",
            server: "NA Megaserver",
            account_name: "@Account1",
            is_hidden: false,
          }),
          domain.CharacterScope.createFrom({
            key: "char:NA Megaserver-DeletedChar",
            name: "DeletedChar",
            server: "NA Megaserver",
            account_name: "@Account1",
            is_hidden: true,
          }),
        ],
      }),
    ],
    characters: [
      domain.CharacterScope.createFrom({
        key: "char:NA Megaserver-CharOne",
        name: "CharOne",
        server: "NA Megaserver",
        account_name: "@Account1",
        is_hidden: false,
      }),
      domain.CharacterScope.createFrom({
        key: "char:NA Megaserver-CharTwo",
        name: "CharTwo",
        server: "NA Megaserver",
        account_name: "@Account1",
        is_hidden: false,
      }),
      domain.CharacterScope.createFrom({
        key: "char:NA Megaserver-DeletedChar",
        name: "DeletedChar",
        server: "NA Megaserver",
        account_name: "@Account1",
        is_hidden: true,
      }),
      domain.CharacterScope.createFrom({
        key: "char:EU Megaserver-OrphanChar",
        name: "OrphanChar",
        server: "EU Megaserver",
        account_name: "",
        is_hidden: false,
      }),
    ],
  });

  const targetProfile = new profile.Profile({
    id: "prof-tank",
    name: "Tank Profile",
    created_at: new Date().toISOString(),
    linked_characters: ["char:NA Megaserver-CharOne"],
  });

  beforeEach(() => {
    vi.resetAllMocks();
    mockSetProfileLinkedCharacters.mockResolvedValue(undefined);
    mockSetScopeHidden.mockResolvedValue(undefined);
    useAddonStore.setState({
      scopes: mockScopes,
      setScopeHidden: mockSetScopeHidden,
    });
    useProfileStore.setState({
      profiles: [targetProfile],
      profileLinks: {
        // Test case-insensitivity: lowercase key in store
        "char:na megaserver-charone": "prof-tank",
        // Hidden character that was previously linked should not inflate selected count
        "char:na megaserver-deletedchar": "prof-tank",
      },
      setProfileLinkedCharacters: mockSetProfileLinkedCharacters,
    });
  });

  it("checks previously linked characters even with different case in profileLinks", () => {
    render(
      <LinkCharactersModal
        isOpen={true}
        onClose={vi.fn()}
        targetProfile={targetProfile}
      />,
    );

    expect(screen.getByText('Link Characters to "Tank Profile"')).toBeInTheDocument();
    
    // CharOne should be checked because of case-insensitive link matching
    const checkboxes = screen.getAllByRole("checkbox") as HTMLInputElement[];
    expect(checkboxes[0].checked).toBe(true);
    expect(checkboxes[1].checked).toBe(false);
  });

  it("selects and deselects all characters in an account", () => {
    render(
      <LinkCharactersModal
        isOpen={true}
        onClose={vi.fn()}
        targetProfile={targetProfile}
      />,
    );

    const selectAllBtn = screen.getAllByText("Select All")[0];
    fireEvent.click(selectAllBtn);

    const checkboxes = screen.getAllByRole("checkbox") as HTMLInputElement[];
    expect(checkboxes[0].checked).toBe(true);
    expect(checkboxes[1].checked).toBe(true);

    const deselectBtn = screen.getAllByText("Deselect All")[0];
    fireEvent.click(deselectBtn);

    expect(checkboxes[0].checked).toBe(false);
    expect(checkboxes[1].checked).toBe(false);
  });

  it("saves selected links and closes modal", async () => {
    const onClose = vi.fn();
    render(
      <LinkCharactersModal
        isOpen={true}
        onClose={onClose}
        targetProfile={targetProfile}
      />,
    );

    const checkboxes = screen.getAllByRole("checkbox");
    fireEvent.click(checkboxes[1]); // Select CharTwo as well

    const saveBtn = screen.getByText("Save Links");
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(mockSetProfileLinkedCharacters).toHaveBeenCalledWith(
        "prof-tank",
        expect.arrayContaining(["char:NA Megaserver-CharOne", "char:NA Megaserver-CharTwo"]),
      );
      expect(onClose).toHaveBeenCalled();
    });
  });

  it("excludes hidden characters from selection count and allows inline hide/unhide", async () => {
    render(
      <LinkCharactersModal
        isOpen={true}
        onClose={vi.fn()}
        targetProfile={targetProfile}
      />,
    );

    // Only CharOne should be counted (DeletedChar is hidden, OrphanChar is unchecked)
    expect(screen.getByText("1 character(s) selected")).toBeInTheDocument();
    expect(screen.getByText("OrphanChar")).toBeInTheDocument();
    expect(screen.queryByText("DeletedChar")).not.toBeInTheDocument();

    // Hide CharOne inline
    const hideBtn = screen.getByRole("button", { name: "Hide CharOne" });
    fireEvent.click(hideBtn);

    await waitFor(() => {
      expect(mockSetScopeHidden).toHaveBeenCalledWith(
        "char:NA Megaserver-CharOne",
        true,
      );
    });
    expect(screen.getByText("0 character(s) selected")).toBeInTheDocument();

    // Toggle Show Hidden to view and unhide DeletedChar
    const showHiddenBtn = screen.getByRole("button", { name: /show hidden/i });
    fireEvent.click(showHiddenBtn);

    expect(screen.getByText("DeletedChar")).toBeInTheDocument();
    const unhideBtn = screen.getByRole("button", { name: "Unhide DeletedChar" });
    fireEvent.click(unhideBtn);

      await waitFor(() => {
      expect(mockSetScopeHidden).toHaveBeenCalledWith(
        "char:NA Megaserver-DeletedChar",
        false,
      );
    });
  });

  it("configures auto-link tags, previews matching characters, and saves auto-link rules", async () => {
    const mockSetAutoLink = vi.fn().mockResolvedValue(targetProfile);
    const mockFetchProfileLinks = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    useCharacterStore.setState({
      characters: [
        characters.Character.createFrom({
          key: "char:NA Megaserver-CharTwo",
          name: "CharTwo",
          server: "NA Megaserver",
          account_name: "@Account1",
          tags: ["role:tank", "environment:pve"],
        }),
      ],
      fetchCharacters: vi.fn().mockResolvedValue(undefined),
    });

    useProfileStore.setState({
      setProfileAutoLinkTags: mockSetAutoLink,
      fetchProfileLinks: mockFetchProfileLinks,
    });

    render(
      <LinkCharactersModal
        isOpen={true}
        onClose={onClose}
        targetProfile={targetProfile}
      />,
    );

    const tagInput = screen.getByPlaceholderText(/Add character tags/i);
    fireEvent.change(tagInput, { target: { value: "role:tank" } });
    fireEvent.keyDown(tagInput, { key: "Enter" });

    expect(screen.getByText(/Matching active characters \(1\):/i)).toBeInTheDocument();
    expect(screen.getByText("(Auto-linked)")).toBeInTheDocument();

    const modeSelect = screen.getByLabelText("Auto-link match mode");
    fireEvent.change(modeSelect, { target: { value: "any" } });

    const applyCheck = screen.getByLabelText(/Apply profile to newly auto-linked characters on save/i);
    fireEvent.click(applyCheck);

    fireEvent.click(screen.getByText("Save Links"));

    await waitFor(() => {
      expect(mockSetAutoLink).toHaveBeenCalledWith(
        "prof-tank",
        ["role:tank"],
        "any",
        true,
      );
      expect(onClose).toHaveBeenCalled();
    });
  });
});
