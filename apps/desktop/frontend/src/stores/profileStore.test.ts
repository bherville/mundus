import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useProfileStore } from './profileStore';
import { ListProfiles, SaveProfile, ApplyProfile, DeleteProfile } from '../../wailsjs/go/main/App';
import { profile } from '../../wailsjs/go/models';

vi.mock('../../wailsjs/go/main/App', () => ({
  ListProfiles: vi.fn(),
  SaveProfile: vi.fn(),
  ApplyProfile: vi.fn(),
  DeleteProfile: vi.fn(),
}));

describe('profileStore', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useProfileStore.setState({ profiles: [], loading: false, error: null });
  });

  it('fetchProfiles updates state on success', async () => {
    const mockProfiles = [new profile.Profile({ id: '1', name: 'Profile 1', created_at: new Date().toISOString() })];
    vi.mocked(ListProfiles).mockResolvedValueOnce(mockProfiles);

    const store = useProfileStore.getState();
    await store.fetchProfiles();

    const newState = useProfileStore.getState();
    expect(newState.loading).toBe(false);
    expect(newState.profiles).toEqual(mockProfiles);
    expect(newState.error).toBeNull();
  });

  it('fetchProfiles updates state on error', async () => {
    vi.mocked(ListProfiles).mockRejectedValueOnce(new Error('Fetch failed'));

    const store = useProfileStore.getState();
    await store.fetchProfiles();

    const newState = useProfileStore.getState();
    expect(newState.loading).toBe(false);
    expect(newState.profiles).toEqual([]);
    expect(newState.error).toBe('Fetch failed');
  });

  it('saveProfile calls save and re-fetches', async () => {
    vi.mocked(SaveProfile).mockResolvedValueOnce(undefined);
    const mockNewProfile = [new profile.Profile({ id: '2', name: 'New Profile', created_at: new Date().toISOString() })];
    vi.mocked(ListProfiles).mockResolvedValueOnce(mockNewProfile);

    const store = useProfileStore.getState();
    await store.saveProfile('New Profile');

    expect(SaveProfile).toHaveBeenCalledWith('New Profile');
    const newState = useProfileStore.getState();
    expect(newState.profiles).toEqual(mockNewProfile);
  });
});
