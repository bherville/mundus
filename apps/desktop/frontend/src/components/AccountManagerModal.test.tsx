import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { AccountManagerModal } from "./AccountManagerModal";
import { useAddonStore } from "../stores/addonStore";
import { useSettingsStore } from "../stores/settingsStore";
import { domain, store } from "../../wailsjs/go/models";

describe("AccountManagerModal", () => {
  const mockSaveAccountScopes = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();

    const mockScopes = domain.AddonScopes.createFrom({
      default_enabled: true,
      accounts: [
        domain.AccountScope.createFrom({
          key: "account:@AutoAcc",
          name: "@AutoAcc",
          is_custom: false,
          is_hidden: false,
          characters: [
            domain.CharacterScope.createFrom({
              key: "char:NA Megaserver-Hero",
              server: "NA Megaserver",
              name: "Hero",
              account_name: "@AutoAcc",
              is_custom: false,
              is_hidden: false,
            }),
          ],
        }),
        domain.AccountScope.createFrom({
          key: "account:@CustomAcc",
          name: "@CustomAcc",
          is_custom: true,
          is_hidden: true,
          characters: [
            domain.CharacterScope.createFrom({
              key: "char:EU Megaserver-AltChar",
              server: "EU Megaserver",
              name: "AltChar",
              account_name: "@CustomAcc",
              is_custom: true,
              is_hidden: false,
            }),
          ],
        }),
      ],
      characters: [
        domain.CharacterScope.createFrom({
          key: "char:NA Megaserver-OrphanChar",
          server: "NA Megaserver",
          name: "OrphanChar",
          account_name: "",
          is_custom: false,
          is_hidden: false,
        }),
      ],
    });

    useAddonStore.setState({
      scopes: mockScopes,
      saveAccountScopes: mockSaveAccountScopes,
    });
    useSettingsStore.setState({ config: null });
  });

  it("renders modal with accounts and characters when open", () => {
    render(<AccountManagerModal isOpen={true} onClose={vi.fn()} />);

    expect(
      screen.getByText("Manage ESO Accounts & Characters"),
    ).toBeInTheDocument();
    expect(screen.getByText("@AutoAcc")).toBeInTheDocument();
    expect(screen.getByText("Hero")).toBeInTheDocument();
    expect(screen.getByText("@CustomAcc")).toBeInTheDocument();
    expect(screen.getByText("AltChar")).toBeInTheDocument();
    expect(screen.getByText("Detected")).toBeInTheDocument();
    expect(screen.getAllByText("Custom").length).toBeGreaterThan(0);
  });

  it("does not render when closed", () => {
    render(<AccountManagerModal isOpen={false} onClose={vi.fn()} />);

    expect(
      screen.queryByText("Manage ESO Accounts & Characters"),
    ).not.toBeInTheDocument();
  });

  it("filters accounts and characters by search query", () => {
    render(<AccountManagerModal isOpen={true} onClose={vi.fn()} />);

    const searchInput = screen.getByPlaceholderText(
      "Search accounts or characters...",
    );
    fireEvent.change(searchInput, { target: { value: "AltChar" } });

    expect(screen.getByText("AltChar")).toBeInTheDocument();
    expect(screen.queryByText("Hero")).not.toBeInTheDocument();
  });

  it("adds a new custom account with @ prefix", () => {
    render(<AccountManagerModal isOpen={true} onClose={vi.fn()} />);

    const addAccountBtn = screen.getByRole("button", { name: /add account/i });
    fireEvent.click(addAccountBtn);

    const input = screen.getByPlaceholderText("@AccountName");
    fireEvent.change(input, { target: { value: "NewGamer" } });

    const submitBtn = screen.getByRole("button", { name: /^add$/i });
    fireEvent.click(submitBtn);

    expect(screen.getByText("@NewGamer")).toBeInTheDocument();
  });

  it("adds a new custom character under an account", () => {
    render(<AccountManagerModal isOpen={true} onClose={vi.fn()} />);

    const addCharBtns = screen.getAllByRole("button", {
      name: /add character/i,
    });
    fireEvent.click(addCharBtns[0]); // Click under @AutoAcc

    const charInput = screen.getByPlaceholderText("Character Name");
    fireEvent.change(charInput, { target: { value: "Sorcerer" } });

    const submitBtn = screen.getByRole("button", { name: /^add$/i });
    fireEvent.click(submitBtn);

    expect(screen.getByText("Sorcerer")).toBeInTheDocument();
  });

  it("toggles account visibility when eye icon button is clicked", () => {
    render(<AccountManagerModal isOpen={true} onClose={vi.fn()} />);

    const hideBtn = screen.getByTitle("Hide Account from Dropdowns");
    expect(hideBtn).toBeInTheDocument();

    fireEvent.click(hideBtn);

    // Now it should have Unhide Account title
    expect(screen.getAllByTitle("Unhide Account").length).toBeGreaterThan(0);
  });

  it("deletes a custom account and custom character", () => {
    render(<AccountManagerModal isOpen={true} onClose={vi.fn()} />);

    expect(screen.getByText("@CustomAcc")).toBeInTheDocument();
    const deleteAccountBtn = screen.getByTitle("Delete Custom Account");
    fireEvent.click(deleteAccountBtn);

    expect(screen.queryByText("@CustomAcc")).not.toBeInTheDocument();
  });

  it("calls saveAccountScopes with custom accounts and hidden keys on Save Changes", async () => {
    const onClose = vi.fn();
    render(<AccountManagerModal isOpen={true} onClose={onClose} />);

    const saveBtn = screen.getByRole("button", { name: /save changes/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(mockSaveAccountScopes).toHaveBeenCalled();
    });

    expect(onClose).toHaveBeenCalled();
  });

  it("preserves external/other-context hidden_scopes and keeps parent account hiding separate from child characters", async () => {
    useSettingsStore.setState({
      config: store.Config.createFrom({
        hidden_scopes: ["account:@CustomAcc", "char:PTS-PtrOnlyChar"],
      }),
    });

    const onClose = vi.fn();
    render(<AccountManagerModal isOpen={true} onClose={onClose} />);

    // Hide Hero
    const hideHeroBtn = screen.getByRole("button", { name: "Hide Hero" });
    fireEvent.click(hideHeroBtn);

    // Unhide @CustomAcc
    const unhideCustomBtn = screen.getByTitle("Unhide Account");
    fireEvent.click(unhideCustomBtn);

    fireEvent.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() => {
      expect(mockSaveAccountScopes).toHaveBeenCalled();
    });

    const savedHidden = mockSaveAccountScopes.mock.calls[0][1] as string[];
    expect(savedHidden).toContain("char:NA Megaserver-Hero");
    expect(savedHidden).toContain("char:PTS-PtrOnlyChar");
    expect(savedHidden).not.toContain("account:@CustomAcc");
    expect(savedHidden).not.toContain("char:EU Megaserver-AltChar");
  });

  it("renders unassigned characters and allows filtering by Active and Hidden", () => {
    render(<AccountManagerModal isOpen={true} onClose={vi.fn()} />);

    expect(
      screen.getByText("Unassigned Characters (AddOnSettings.txt)"),
    ).toBeInTheDocument();
    expect(screen.getByText("OrphanChar")).toBeInTheDocument();
    expect(screen.getByText(/2 Active • 1 Hidden/)).toBeInTheDocument();

    // Filter to Hidden only
    fireEvent.click(screen.getByRole("button", { name: "hidden" }));
    expect(screen.getByText("AltChar")).toBeInTheDocument();
    expect(screen.queryByText("Hero")).not.toBeInTheDocument();
    expect(screen.queryByText("OrphanChar")).not.toBeInTheDocument();

    // Filter to Active only
    fireEvent.click(screen.getByRole("button", { name: "active" }));
    expect(screen.getByText("Hero")).toBeInTheDocument();
    expect(screen.getByText("OrphanChar")).toBeInTheDocument();
    expect(screen.queryByText("AltChar")).not.toBeInTheDocument();
  });
});
