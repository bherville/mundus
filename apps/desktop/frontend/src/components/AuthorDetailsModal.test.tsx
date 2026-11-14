import { render, screen, fireEvent, act, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { AuthorDetailsModal } from "./AuthorDetailsModal";
import { useAddonStore } from "../stores/addonStore";
import { domain } from "../../wailsjs/go/models";

// Mock App bindings
vi.mock("../../wailsjs/go/main/App", () => ({
  GetAddonDetails: vi.fn().mockImplementation(() => Promise.resolve({})),
  GetAddonShareLinks: vi.fn().mockImplementation(() => Promise.resolve({ web: "" })),
  ListInstalledAddons: vi.fn().mockImplementation(() => Promise.resolve([])),
}));

describe("AuthorDetailsModal", () => {
  const mockGetAuthorAddons = vi.fn();
  const mockFollowAuthor = vi.fn().mockResolvedValue(undefined);
  const mockUnfollowAuthor = vi.fn().mockResolvedValue(undefined);
  const mockInstallAddon = vi.fn().mockResolvedValue(undefined);
  const mockOpenUninstallModal = vi.fn().mockResolvedValue(undefined);
  const mockSetActiveAddonDetails = vi.fn();
  const mockOnClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetAuthorAddons.mockResolvedValue([]);
    act(() => {
      useAddonStore.setState({
        followAuthor: mockFollowAuthor,
        unfollowAuthor: mockUnfollowAuthor,
        isFollowingAuthor: () => false,
        getAuthorAddons: mockGetAuthorAddons,
        installed: [],
        isInstalling: {},
        installAddon: mockInstallAddon,
        openUninstallModal: mockOpenUninstallModal,
        activeAddonDetails: null,
        setActiveAddonDetails: mockSetActiveAddonDetails,
      });
    });
  });

  it("does not render when closed", () => {
    const { container } = render(
      <AuthorDetailsModal
        isOpen={false}
        onClose={mockOnClose}
        authorName="TestAuthor"
        providerName="esoui"
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("fetches and renders author's addons when opened", async () => {
    const mockAddon1 = domain.AddonMetadata.createFrom({
      id: "addon-1",
      name: "Awesome UI",
      author: "TestAuthor",
      version: "1.0.0",
      provider_name: "esoui",
    });
    const mockAddon2 = domain.AddonMetadata.createFrom({
      id: "addon-2",
      name: "Awesome Inventory",
      author: "TestAuthor",
      version: "2.0.0",
      provider_name: "esoui",
    });

    mockGetAuthorAddons.mockResolvedValue([mockAddon1, mockAddon2]);

    render(
      <AuthorDetailsModal
        isOpen={true}
        onClose={mockOnClose}
        authorName="TestAuthor"
        providerName="esoui"
      />,
    );

    expect(screen.getByText("TestAuthor")).toBeInTheDocument();
    expect(mockGetAuthorAddons).toHaveBeenCalledWith("esoui", "TestAuthor");

    await waitFor(() => {
      expect(screen.getByText("Awesome UI")).toBeInTheDocument();
      expect(screen.getByText("Awesome Inventory")).toBeInTheDocument();
      expect(screen.getByText("2 addons listed")).toBeInTheDocument();
    });
  });

  it("invokes setActiveAddonDetails when clicking an addon card", async () => {
    const mockAddon = domain.AddonMetadata.createFrom({
      id: "addon-1",
      name: "Awesome UI",
      author: "TestAuthor",
      version: "1.0.0",
      provider_name: "esoui",
    });

    mockGetAuthorAddons.mockResolvedValue([mockAddon]);

    render(
      <AuthorDetailsModal
        isOpen={true}
        onClose={mockOnClose}
        authorName="TestAuthor"
        providerName="esoui"
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("Awesome UI")).toBeInTheDocument();
    });

    // Click on the addon card
    const cardTitle = screen.getByText("Awesome UI");
    fireEvent.click(cardTitle);

    expect(mockSetActiveAddonDetails).toHaveBeenCalledWith(mockAddon);
    expect(mockOnClose).not.toHaveBeenCalled();
  });

  it("passes installed domain.Addon when addon is installed", async () => {
    const mockAddonMeta = domain.AddonMetadata.createFrom({
      id: "addon-1",
      name: "Awesome UI",
      author: "TestAuthor",
      version: "1.0.0",
      provider_name: "esoui",
    });
    const installedAddon = domain.Addon.createFrom({
      metadata: mockAddonMeta,
      installed_path: "/AddOns/AwesomeUI",
      status: "installed",
    });

    mockGetAuthorAddons.mockResolvedValue([mockAddonMeta]);
    act(() => {
      useAddonStore.setState({
        installed: [installedAddon],
      });
    });

    render(
      <AuthorDetailsModal
        isOpen={true}
        onClose={mockOnClose}
        authorName="TestAuthor"
        providerName="esoui"
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("Awesome UI")).toBeInTheDocument();
    });

    const cardTitle = screen.getByText("Awesome UI");
    fireEvent.click(cardTitle);

    expect(mockSetActiveAddonDetails).toHaveBeenCalledWith(installedAddon);
  });

  it("handles Escape key cleanly when activeAddonDetails is not open", () => {
    render(
      <AuthorDetailsModal
        isOpen={true}
        onClose={mockOnClose}
        authorName="TestAuthor"
        providerName="esoui"
      />,
    );

    fireEvent.keyDown(window, { key: "Escape" });
    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });

  it("does not close AuthorDetailsModal on Escape when activeAddonDetails drawer is open", () => {
    act(() => {
      useAddonStore.setState({
        activeAddonDetails: domain.AddonMetadata.createFrom({ id: "addon-1" }),
      });
    });

    render(
      <AuthorDetailsModal
        isOpen={true}
        onClose={mockOnClose}
        authorName="TestAuthor"
        providerName="esoui"
      />,
    );

    fireEvent.keyDown(window, { key: "Escape" });
    expect(mockOnClose).not.toHaveBeenCalled();
  });

  it("does not close AuthorDetailsModal on Escape when uninstallModal is open", () => {
    act(() => {
      useAddonStore.setState({
        uninstallModal: {
          isOpen: true,
          addon: domain.AddonMetadata.createFrom({ id: "addon-1" }),
          folderName: "addon-1",
          orphanCandidates: [],
          isLoadingCandidates: false,
        },
      });
    });

    render(
      <AuthorDetailsModal
        isOpen={true}
        onClose={mockOnClose}
        authorName="TestAuthor"
        providerName="esoui"
      />,
    );

    fireEvent.keyDown(window, { key: "Escape" });
    expect(mockOnClose).not.toHaveBeenCalled();
  });

  it("closes when the close button or backdrop is clicked", () => {
    const { container } = render(
      <AuthorDetailsModal
        isOpen={true}
        onClose={mockOnClose}
        authorName="TestAuthor"
        providerName="esoui"
      />,
    );

    const backdrop = container.querySelector(".bg-black\\/70");
    expect(backdrop).toBeInTheDocument();
    fireEvent.click(backdrop!);
    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });
});
