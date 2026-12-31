export interface SessionUser {
  id?: number;
  name: string;
  email: string;
  role?: string;
}

const TOKEN_KEY = "farhance_access_token";
const USER_KEY = "farhance_auth_user";
const WELCOMED_KEY = "farhance_welcomed";

export const APP_NAME =
  process.env.NEXT_PUBLIC_APP_NAME || "farhance.ai";

export const DEFAULT_AGENT_NAME =
  process.env.NEXT_PUBLIC_DEFAULT_AGENT_NAME || "Farhance";

export const API_V1_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000/api/v1"
).replace(/\/+$/, "");

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function getSessionUser(): SessionUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(USER_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SessionUser;
  } catch {
    return null;
  }
}

export function setAuthSession(token: string, user: SessionUser) {
  window.localStorage.setItem(TOKEN_KEY, token);
  window.localStorage.setItem(USER_KEY, JSON.stringify(user));
  window.localStorage.removeItem(WELCOMED_KEY);
}

export function clearSessionUser() {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
  window.localStorage.removeItem(WELCOMED_KEY);
}

export function hasSeenWelcome(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(WELCOMED_KEY) === "1";
}

export function markWelcomeSeen() {
  window.localStorage.setItem(WELCOMED_KEY, "1");
}

export async function authApiRequest(
  path: string,
  payload: Record<string, string>
): Promise<{ access_token: string; user: SessionUser }> {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const res = await fetch(`${API_V1_BASE_URL}${normalizedPath}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.detail || "Autentikasi gagal");
  }
  return data as { access_token: string; user: SessionUser };
}

export async function apiFetch(path: string, init: RequestInit = {}) {
  const token = getAccessToken();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const headers = new Headers(init.headers);

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (!headers.has("Content-Type") && !(init.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  return fetch(`${API_V1_BASE_URL}${normalizedPath}`, {
    ...init,
    headers,
  });
}