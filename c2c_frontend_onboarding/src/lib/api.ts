"use client";

export class ApiError extends Error {
  constructor(public status: number, message: string, public detail?: unknown) {
    super(message);
  }
}

async function parse(res: Response) {
  if (res.status === 204) return undefined;
  const text = await res.text();
  if (!text) return undefined;
  try { return JSON.parse(text); } catch { return text; }
}

export async function api<T = unknown>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, headers, ...rest } = init ?? {};
  const res = await fetch(`/api${path}`, {
    credentials: "same-origin",
    ...rest,
    headers: json !== undefined ? { "Content-Type": "application/json", ...headers } : headers,
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  const body = await parse(res);
  if (!res.ok) {
    const msg = (body && typeof body === "object" && ("title" in body || "detail" in body))
      ? String((body as { detail?: string; title?: string }).detail || (body as { title?: string }).title)
      : res.status === 401 ? "กรุณาเข้าสู่ระบบ" : res.status === 403 ? "คุณไม่มีสิทธิ์ทำรายการนี้" : res.status === 404 ? "ไม่พบข้อมูล หรือคุณไม่มีสิทธิ์เข้าถึง" : "เกิดข้อผิดพลาด กรุณาลองใหม่";
    throw new ApiError(res.status, msg, body);
  }
  return body as T;
}

export const get = <T,>(path: string) => api<T>(path);
export const post = <T,>(path: string, json?: unknown) => api<T>(path, { method: "POST", json: json ?? {} });
export const put = <T,>(path: string, json?: unknown) => api<T>(path, { method: "PUT", json: json ?? {} });
export const patch = <T,>(path: string, json?: unknown) => api<T>(path, { method: "PATCH", json: json ?? {} });
export const del = <T,>(path: string) => api<T>(path, { method: "DELETE" });

export async function upload<T>(path: string, file: File, fields?: Record<string, string>): Promise<T> {
  const form = new FormData();
  form.append("file", file);
  Object.entries(fields ?? {}).forEach(([k, v]) => form.append(k, v));
  return api<T>(path, { method: "POST", body: form });
}

/** Ask the API for a 5-minute signed link and open it. */
export async function openAttachment(id: string) {
  const link = await get<{ url: string }>(`/attachments/${id}`);
  window.open(link.url.startsWith("/") ? link.url : link.url, "_blank", "noopener");
}
