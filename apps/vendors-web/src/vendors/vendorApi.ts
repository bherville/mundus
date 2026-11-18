import type { VendorItemDetails, VendorRotation } from "./types";

const PROD_FEED_URL = "https://apps.bherville.com/mundus/api/v1/vendors";

export function getVendorsApiBaseUrl(): string {
  const envUrl =
    typeof import.meta !== "undefined" &&
    (import.meta as any).env?.VITE_VENDORS_API;
  if (typeof envUrl === "string" && envUrl.trim()) {
    return envUrl.trim().replace(/\/+$/, "");
  }

  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") {
      return PROD_FEED_URL;
    }
    return `${window.location.origin}/mundus/api/v1/vendors`;
  }

  return PROD_FEED_URL;
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: {
      Accept: "application/json",
    },
  });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const errBody = await res.json();
      if (errBody?.error) msg = errBody.error;
    } catch {
      // ignore non-json error body
    }
    throw new Error(`Failed to fetch vendor data (${msg})`);
  }
  return (await res.json()) as T;
}

export async function fetchCurrentVendors(
  baseUrl: string = getVendorsApiBaseUrl(),
): Promise<VendorRotation[]> {
  const data = await fetchJson<VendorRotation[]>(`${baseUrl}/current`);
  return Array.isArray(data) ? data : [];
}

export async function fetchVendorHistory(
  vendorId: string,
  baseUrl: string = getVendorsApiBaseUrl(),
): Promise<VendorRotation[]> {
  const data = await fetchJson<VendorRotation[]>(
    `${baseUrl}/history/${encodeURIComponent(vendorId)}`,
  );
  return Array.isArray(data) ? data : [];
}

export async function fetchItemDetails(
  itemUrl: string,
  baseUrl: string = getVendorsApiBaseUrl(),
): Promise<VendorItemDetails> {
  return fetchJson<VendorItemDetails>(
    `${baseUrl}/item-details?url=${encodeURIComponent(itemUrl)}`,
  );
}
