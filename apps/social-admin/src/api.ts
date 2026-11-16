export interface AdminStats {
  total_users: number;
  total_shares: number;
  unread_shares: number;
  expired_shares: number;
  total_friendships: number;
  pending_friendships: number;
  total_blocks: number;
}

export interface AdminUser {
  id: string;
  handle: string;
  display_name: string;
  email: string | null;
  privacy_mode: "public" | "friends_only" | "private";
  created_at: number;
  updated_at: number;
  sent_shares_count?: number;
  received_shares_count?: number;
  friends_count?: number;
}

export interface AdminShare {
  id: string;
  sender_id: string;
  sender_handle: string;
  sender_display_name: string;
  recipient_id: string;
  recipient_handle: string;
  recipient_display_name: string;
  kind: "addon" | "list";
  addon_id?: string;
  addon_ids?: string[];
  message: string;
  status: "unread" | "read" | "installed" | "dismissed";
  created_at: number;
  expires_at: number;
}

export interface AdminFriendship {
  user_id: string;
  user_handle: string;
  user_display_name: string;
  friend_id: string;
  friend_handle: string;
  friend_display_name: string;
  status: "pending" | "accepted";
  requester_id: string;
  created_at: number;
  updated_at: number;
}

export interface AdminBlock {
  blocker_id: string;
  blocker_handle: string;
  blocker_display_name: string;
  blocked_id: string;
  blocked_handle: string;
  blocked_display_name: string;
  created_at: number;
}

export interface VendorItemPrice {
  amount: number;
  currency: "gold" | "alliance_points" | "tel_var" | "archival_fortunes";
}

export interface VendorRotationItem {
  id: string;
  name: string;
  category: string;
  set_name?: string;
  slot?: string;
  bind_type?: string;
  quality?: string;
  prices: VendorItemPrice[];
  icon_url?: string;
  item_url?: string;
  is_new_to_vendor?: boolean;
  total_appearances?: number;
  last_seen_at?: string;
  is_new_in_eso?: boolean;
  release_patch?: string;
}

export interface VendorOverviewSummary {
  vendor_id: string;
  name: string;
  title: string;
  location: string;
  zone: string;
  schedule: "weekend" | "tuesday";
  rotation_count: number;
  current_rotation_id: string | null;
  current_item_count: number;
  current_start_time: string | null;
  current_end_time: string | null;
  last_updated_at: string | null;
  source_url: string | null;
  source_mode: "live" | "baseline" | "empty";
  is_active: boolean;
  enabled_sources_count: number;
}

export interface VendorOverviewResponse {
  total_rotations: number;
  total_item_details: number;
  purge_hold_until: string | null;
  purge_hold_active: boolean;
  last_sync_result: any;
  vendors: VendorOverviewSummary[];
}

export interface VendorRotationRecord {
  vendor_id: string;
  rotation_id: string;
  start_time: string;
  end_time: string;
  items: VendorRotationItem[];
  item_count: number;
  source_url: string | null;
  updated_at: string;
}

export interface VendorSourceRecord {
  id: string;
  source_id: string;
  name: string;
  description: string;
  url: string;
  vendor_ids: string[];
  kind: "scrape" | "baseline";
  schedule: "weekend" | "tuesday" | "all";
  enabled: boolean;
  last_run_at: string | null;
  last_status: string | null;
  last_error: string | null;
  last_count: number;
}

export interface VendorAuditEntry {
  id: number;
  action: string;
  scope: string | null;
  detail: Record<string, unknown> | null;
  actor: string | null;
  created_at: string;
}

export type VendorPurgeScope = "all" | "vendor" | "rotation" | "item_details";

export interface VendorRefreshResponse {
  success: boolean;
  synced: number;
  errors: string[];
  source_results: Array<{
    source_id: string;
    name: string;
    kind: "scrape" | "baseline";
    vendor_ids: string[];
    status: "success" | "empty" | "error" | "skipped";
    rotations_fetched: number;
    rotations_saved: number;
    error?: string;
  }>;
  timestamp: string;
}

export interface VendorReseedResponse {
  success: boolean;
  inserted: number;
  total_baseline_rotations: number;
  timestamp: string;
}

export interface VendorPurgeResponse {
  success: boolean;
  scope: VendorPurgeScope;
  deleted_count: number;
  purge_hold_until: string | null;
  timestamp: string;
}

const TOKEN_KEY = "mundus_admin_token";
const CUSTOM_API_URL_KEY = "mundus_admin_api_url";

export function getStoredToken(): string {
  try {
    return sessionStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function setStoredToken(token: string): void {
  try {
    if (token) {
      sessionStorage.setItem(TOKEN_KEY, token.trim());
    } else {
      sessionStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // ignore
  }
}

export function getApiBaseUrl(): string {
  try {
    const custom = sessionStorage.getItem(CUSTOM_API_URL_KEY);
    if (custom) return custom.replace(/\/+$/, "");
  } catch {
    // ignore
  }

  if (typeof window !== "undefined") {
    // When running locally on vite dev server (port 5173 / localhost)
    if (
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1"
    ) {
      return "https://apps.bherville.com/mundus/admin/api/v1";
    }
    return `${window.location.origin}/mundus/admin/api/v1`;
  }
  return "https://apps.bherville.com/mundus/admin/api/v1";
}

export function setApiBaseUrl(url: string): void {
  try {
    if (url) {
      sessionStorage.setItem(CUSTOM_API_URL_KEY, url.trim());
    } else {
      sessionStorage.removeItem(CUSTOM_API_URL_KEY);
    }
  } catch {
    // ignore
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const baseUrl = getApiBaseUrl();
  const cleanPath = path.replace(/^\/+/, "");
  const url = `${baseUrl}/${cleanPath}`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
    headers["X-Admin-Token"] = token;
  }

  const res = await fetch(url, {
    credentials: "include",
    ...options,
    headers,
  });

  const isJson = res.headers.get("Content-Type")?.includes("application/json");
  const data = isJson ? await res.json().catch(() => ({})) : null;

  if (!res.ok) {
    const message = data?.error || `Request failed with status ${res.status}`;
    throw new Error(message);
  }

  return data as T;
}

export const api = {
  getStats: () => request<{ stats: AdminStats }>("admin/stats"),

  getUsers: (params: { q?: string; limit?: number; offset?: number } = {}) => {
    const query = new URLSearchParams();
    if (params.q) query.set("q", params.q);
    if (params.limit) query.set("limit", String(params.limit));
    if (params.offset) query.set("offset", String(params.offset));
    const qs = query.toString();
    return request<{
      users: AdminUser[];
      total: number;
      limit: number;
      offset: number;
    }>(`admin/users${qs ? `?${qs}` : ""}`);
  },

  updateUser: (
    id: string,
    updates: {
      handle?: string;
      display_name?: string;
      email?: string | null;
      privacy_mode?: string;
    },
  ) =>
    request<{ user: AdminUser }>(`admin/users/${id}`, {
      method: "PATCH",
      body: JSON.stringify(updates),
    }),

  rotateUserToken: (id: string) =>
    request<{
      success: boolean;
      user_id: string;
      handle: string;
      token: string;
      message: string;
    }>(`admin/users/${id}/rotate-token`, { method: "POST" }),

  deleteUser: (id: string) =>
    request<{
      success: boolean;
      deleted_user_id: string;
      handle: string;
      message: string;
    }>(`admin/users/${id}`, { method: "DELETE" }),

  getShares: (
    params: {
      limit?: number;
      offset?: number;
      status?: string;
      kind?: string;
      sender_id?: string;
      recipient_id?: string;
    } = {},
  ) => {
    const query = new URLSearchParams();
    if (params.limit) query.set("limit", String(params.limit));
    if (params.offset) query.set("offset", String(params.offset));
    if (params.status) query.set("status", params.status);
    if (params.kind) query.set("kind", params.kind);
    if (params.sender_id) query.set("sender_id", params.sender_id);
    if (params.recipient_id) query.set("recipient_id", params.recipient_id);
    const qs = query.toString();
    return request<{
      shares: AdminShare[];
      total: number;
      limit: number;
      offset: number;
    }>(`admin/shares${qs ? `?${qs}` : ""}`);
  },

  deleteShare: (id: string) =>
    request<{ success: boolean; deleted_share_id: string }>(
      `admin/shares/${id}`,
      {
        method: "DELETE",
      },
    ),

  getFriendships: (
    params: {
      limit?: number;
      offset?: number;
      status?: string;
      user_id?: string;
    } = {},
  ) => {
    const query = new URLSearchParams();
    if (params.limit) query.set("limit", String(params.limit));
    if (params.offset) query.set("offset", String(params.offset));
    if (params.status) query.set("status", params.status);
    if (params.user_id) query.set("user_id", params.user_id);
    const qs = query.toString();
    return request<{
      friendships: AdminFriendship[];
      total: number;
      limit: number;
      offset: number;
    }>(`admin/friendships${qs ? `?${qs}` : ""}`);
  },

  deleteFriendship: (userId: string, friendId: string) =>
    request<{ success: boolean }>(
      `admin/friendships?user_id=${encodeURIComponent(userId)}&friend_id=${encodeURIComponent(friendId)}`,
      {
        method: "DELETE",
      },
    ),

  getBlocks: (params: { limit?: number; offset?: number } = {}) => {
    const query = new URLSearchParams();
    if (params.limit) query.set("limit", String(params.limit));
    if (params.offset) query.set("offset", String(params.offset));
    const qs = query.toString();
    return request<{
      blocks: AdminBlock[];
      total: number;
      limit: number;
      offset: number;
    }>(`admin/blocks${qs ? `?${qs}` : ""}`);
  },

  deleteBlock: (blockerId: string, blockedId: string) =>
    request<{ success: boolean }>(
      `admin/blocks?blocker_id=${encodeURIComponent(blockerId)}&blocked_id=${encodeURIComponent(blockedId)}`,
      {
        method: "DELETE",
      },
    ),

  runCleanup: () =>
    request<{ success: boolean; deleted_count: number; message: string }>(
      "admin/maintenance/cleanup",
      {
        method: "POST",
      },
    ),

  purgeAll: (confirm: string) =>
    request<{ success: boolean; message: string }>(
      "admin/maintenance/purge-all",
      {
        method: "POST",
        body: JSON.stringify({ confirm }),
      },
    ),

  getVendorOverview: () =>
    request<VendorOverviewResponse>("admin/vendors/overview"),

  getVendorRotations: (
    params: {
      vendor_id?: string;
      from?: string;
      to?: string;
      limit?: number;
      cursor?: number;
    } = {},
  ) => {
    const query = new URLSearchParams();
    if (params.vendor_id) query.set("vendor_id", params.vendor_id);
    if (params.from) query.set("from", params.from);
    if (params.to) query.set("to", params.to);
    if (params.limit !== undefined) query.set("limit", String(params.limit));
    if (params.cursor !== undefined) query.set("cursor", String(params.cursor));
    const qs = query.toString();
    return request<{
      rotations: VendorRotationRecord[];
      total: number;
      limit: number;
      cursor: number;
      next_cursor: number | null;
    }>(`admin/vendors/rotations${qs ? `?${qs}` : ""}`);
  },

  getVendorSources: () =>
    request<{
      sources: VendorSourceRecord[];
      baseline_catalog_rotations: number;
      purge_hold_until: string | null;
      last_sync_result: any;
    }>("admin/vendors/sources"),

  toggleVendorSource: (sourceId: string, enabled: boolean) =>
    request<{ success: boolean; source: VendorSourceRecord }>(
      `admin/vendors/sources/${encodeURIComponent(sourceId)}`,
      {
        method: "PATCH",
        body: JSON.stringify({ enabled }),
      },
    ),

  refreshVendors: (
    opts: { vendor_ids?: string[]; source_ids?: string[] } = {},
  ) =>
    request<VendorRefreshResponse>("admin/vendors/refresh", {
      method: "POST",
      body: JSON.stringify(opts),
    }),

  reseedVendorBaseline: () =>
    request<VendorReseedResponse>("admin/vendors/reseed-baseline", {
      method: "POST",
    }),

  purgeVendors: (payload: {
    scope: VendorPurgeScope;
    vendor_id?: string;
    rotation_id?: string;
    confirm: string;
  }) =>
    request<VendorPurgeResponse>("admin/vendors/purge", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getVendorAudit: (limit = 50) =>
    request<{ entries: VendorAuditEntry[]; total: number }>(
      `admin/vendors/audit?limit=${limit}`,
    ),
};
