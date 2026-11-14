import { render, screen, fireEvent, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { UninstallModal } from "./UninstallModal";
import { useAddonStore } from "../stores/addonStore";
import { domain } from "../../wailsjs/go/models";

// Mock App bindings
vi.mock("../../wailsjs/go/main/App", () => ({
  GetOrphanCandidates: vi.fn().mockResolvedValue([]),
  QueueRemove: vi.fn().mockResolvedValue(undefined),
  ListInstalledAddons: vi.fn().mockResolvedValue([]),
}));

describe("UninstallModal", () => {
  const mockRemoveAddon = vi.fn().mockResolvedValue(undefined);
  const mockRemoveAddons = vi.fn().mockResolvedValue(undefined);
  const mockCloseUninstallModal = vi.fn();
  const mockSetActiveAddonDetails = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    act(() => {
      useAddonStore.setState({
        removeAddon: mockRemoveAddon,
        removeAddons: mockRemoveAddons,
        closeUninstallModal: mockCloseUninstallModal,
        setActiveAddonDetails: mockSetActiveAddonDetails,
        activeAddonDetails: null,
        uninstallModal: {
          isOpen: false,
          addon: null,
          folderName: undefined,
          orphanCandidates: [],
          isLoadingCandidates: false,
        },
      });
    });
  });

  it("does not render when modal is closed", () => {
    const { container } = render(<UninstallModal />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders addon confirmation and SavedVariables toggle when opened with no orphans", () => {
    act(() => {
      useAddonStore.setState({
        uninstallModal: {
          isOpen: true,
          addon: domain.AddonMetadata.createFrom({
            id: "123",
            name: "Test Addon",
          }),
          folderName: "TestAddon",
          orphanCandidates: [],
          isLoadingCandidates: false,
        },
      });
    });

    render(<UninstallModal />);

    expect(screen.getByText("Uninstall Addon")).toBeInTheDocument();
    expect(screen.getByText("Test Addon")).toBeInTheDocument();
    expect(
      screen.getByText("Delete stored variables (SavedVariables)"),
    ).toBeInTheDocument();
    expect(screen.getByText("Uninstall Addon Only")).toBeInTheDocument();
  });

  it("renders candidate orphaned libraries in a table with all selected by default", () => {
    const orphan1 = domain.Addon.createFrom({
      metadata: domain.AddonMetadata.createFrom({
        id: "lib1",
        name: "LibFoo",
        author: "AuthorA",
        version: "1.0.0",
      }),
      installed_path: "/addons/LibFoo_Folder",
    });
    const orphan2 = domain.Addon.createFrom({
      metadata: domain.AddonMetadata.createFrom({
        id: "lib2",
        name: "LibBar",
        author: "AuthorB",
        version: "2.1.0",
      }),
      installed_path: "/addons/LibBar_Folder",
    });

    act(() => {
      useAddonStore.setState({
        uninstallModal: {
          isOpen: true,
          addon: domain.AddonMetadata.createFrom({
            id: "main1",
            name: "Main Addon",
          }),
          folderName: "MainAddon",
          orphanCandidates: [orphan1, orphan2],
          isLoadingCandidates: false,
        },
      });
    });

    render(<UninstallModal />);

    expect(screen.getByText("Unused Library Dependencies")).toBeInTheDocument();
    expect(screen.getByText("2 of 2 selected")).toBeInTheDocument();
    expect(screen.getByText("LibFoo")).toBeInTheDocument();
    expect(screen.getByText("LibBar")).toBeInTheDocument();
    expect(
      screen.getByText("Uninstall Addon & 2 Libraries"),
    ).toBeInTheDocument();
  });

  it("allows selecting none, selecting all, and toggling individual dependencies", async () => {
    const orphan1 = domain.Addon.createFrom({
      metadata: domain.AddonMetadata.createFrom({
        id: "lib1",
        name: "LibFoo",
        author: "AuthorA",
        version: "1.0.0",
      }),
      installed_path: "/addons/LibFoo_Folder",
    });
    const orphan2 = domain.Addon.createFrom({
      metadata: domain.AddonMetadata.createFrom({
        id: "lib2",
        name: "LibBar",
        author: "AuthorB",
        version: "2.1.0",
      }),
      installed_path: "/addons/LibBar_Folder",
    });

    act(() => {
      useAddonStore.setState({
        uninstallModal: {
          isOpen: true,
          addon: domain.AddonMetadata.createFrom({
            id: "main1",
            name: "Main Addon",
          }),
          folderName: "MainAddon",
          orphanCandidates: [orphan1, orphan2],
          isLoadingCandidates: false,
        },
      });
    });

    render(<UninstallModal />);

    const selectNoneBtn = screen.getByText("Select None");
    fireEvent.click(selectNoneBtn);

    expect(screen.getByText("0 of 2 selected")).toBeInTheDocument();
    expect(screen.getByText("Uninstall Addon Only")).toBeInTheDocument();

    const selectAllBtn = screen.getByText("Select All");
    fireEvent.click(selectAllBtn);

    expect(screen.getByText("2 of 2 selected")).toBeInTheDocument();
    expect(
      screen.getByText("Uninstall Addon & 2 Libraries"),
    ).toBeInTheDocument();

    // Toggle row for LibFoo to deselect it
    const libFooRow = screen.getByText("LibFoo").closest("tr")!;
    fireEvent.click(libFooRow);

    expect(screen.getByText("1 of 2 selected")).toBeInTheDocument();
    expect(screen.getByText("Uninstall Addon & 1 Library")).toBeInTheDocument();

    // Toggle SavedVariables
    const svCheckbox = screen.getByRole("checkbox", {
      name: /Delete stored variables/i,
    });
    fireEvent.click(svCheckbox);

    // Confirm uninstallation
    const confirmBtn = screen.getByText("Uninstall Addon & 1 Library");
    fireEvent.click(confirmBtn);

    expect(mockRemoveAddons).toHaveBeenCalledWith(["main1", "lib2"], true);
  });

  it("renders with high stacking order z-[110] above AddonDetailsModal", () => {
    act(() => {
      useAddonStore.setState({
        uninstallModal: {
          isOpen: true,
          addon: domain.AddonMetadata.createFrom({
            id: "123",
            name: "Test Addon",
          }),
          folderName: "TestAddon",
          orphanCandidates: [],
          isLoadingCandidates: false,
        },
      });
    });

    render(<UninstallModal />);

    // The Dialog container element has the z-[110] class
    const dialogElement = document.querySelector(".z-\\[110\\]");
    expect(dialogElement).toBeInTheDocument();
  });

  it("closes activeAddonDetails if uninstalled addon matches active details", async () => {
    act(() => {
      useAddonStore.setState({
        activeAddonDetails: domain.AddonMetadata.createFrom({
          id: "123",
          name: "Test Addon",
        }),
        uninstallModal: {
          isOpen: true,
          addon: domain.AddonMetadata.createFrom({
            id: "123",
            name: "Test Addon",
          }),
          folderName: "TestAddon",
          orphanCandidates: [],
          isLoadingCandidates: false,
        },
      });
    });

    render(<UninstallModal />);

    const confirmBtn = screen.getByText("Uninstall Addon Only");
    await act(async () => {
      fireEvent.click(confirmBtn);
    });

    expect(mockRemoveAddon).toHaveBeenCalledWith("123", false);
    expect(mockSetActiveAddonDetails).toHaveBeenCalledWith(null);
    expect(mockCloseUninstallModal).toHaveBeenCalled();
  });
});
