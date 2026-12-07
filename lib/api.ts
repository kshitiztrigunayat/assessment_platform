"use client";
export async function api<T = unknown>(method: string, url: string, body?: unknown): Promise<{ ok: boolean; data: T & { error?: string; errors?: string[] } }> {
  const res = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
}
