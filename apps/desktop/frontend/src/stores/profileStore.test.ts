import { describe, it, expect, vi, beforeEach } from "vitest";
import { useProfileStore } from "./profileStore";
import {
  ListProfiles,
  QueueSaveProfile,
  QueueApplyProfile,
  QueueDeleteProfile,
} from "../../wailsjs/go/main/App";
import { profile } from "../../wailsjs/go/models";

vi.mock("../../wailsjs/go/main/App", () => ({
  ListProfiles: vi.fn(),
  QueueSaveProfile: vi.fn(),
  QueueApplyProfile: vi.fn(),
  QueueDeleteProfile: vi.fn(),
}));

describe("profileStore", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useProfileStore.setState({ profiles: [], loading: false, error: null });
  });

  it("fetchProfiles updates state on success", async () => {
    const mockProfiles = [
      new profile.Profile({
        id: "1",
        name: "Profile 1",
        created_at: new Date().toISOString(),
      }),
    ];
    vi.mocked(ListProfiles).mockResolvedValueOnce(mockProfiles);

    const store = useProfileStore.getState();
    await store.fetchProfiles();

    const newState = useProfileStore.getState();
    expect(newState.loading).toBe(false);
    expect(newState.profiles).toEqual(mockProfiles);
    expect(newState.error).toBeNull();
  });

  it("fetchProfiles updates state on error", async () => {
    vi.mocked(ListProfiles).mockRejectedValueOnce(new Error("Fetch failed"));

    const store = useProfileStore.getState();
    await store.fetchProfiles();

    const newState = useProfileStore.getState();
    expect(newState.loading).toBe(false);
    expect(newState.profiles).toEqual([]);
    expect(newState.error).toBe("Fetch failed");
  });

  it("saveProfile calls QueueSaveProfile", async () => {
    vi.mocked(QueueSaveProfile).mockResolvedValueOnce(undefined);

    const store = useProfileStore.getState();
    await store.saveProfile("New Profile");

    expect(QueueSaveProfile).toHaveBeenCalledWith("New Profile");
  });

  it("applyProfile calls QueueApplyProfile", async () => {
    vi.mocked(QueueApplyProfile).mockResolvedValueOnce(undefined);

    const store = useProfileStore.getState();
    await store.applyProfile("1");

    expect(QueueApplyProfile).toHaveBeenCalledWith("1");
  });

  it("deleteProfile calls QueueDeleteProfile", async () => {
    vi.mocked(QueueDeleteProfile).mockResolvedValueOnce(undefined);

    const store = useProfileStore.getState();
    await store.deleteProfile("1");

    expect(QueueDeleteProfile).toHaveBeenCalledWith("1");
  });
});
