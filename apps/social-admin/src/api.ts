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
};
