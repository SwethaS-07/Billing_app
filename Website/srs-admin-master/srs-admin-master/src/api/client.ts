import axios, { AxiosError } from "axios";

export const API_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:4000").replace(/\/$/, "");
export const WEB_URL = (import.meta.env.VITE_WEB_URL ?? "http://localhost:3000").replace(/\/$/, "");

const TOKEN_KEY = "iskcon.admin.token";

export const tokenStore = {
  get: () => {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set: (t: string | null) => {
    try {
      if (t) localStorage.setItem(TOKEN_KEY, t);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* storage blocked — session lasts until reload */
    }
  },
};

export const api = axios.create({ baseURL: `${API_URL}/api/v1/admin`, timeout: 60_000 });

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

/** Called on 401 so the app can drop the session and show the sign-in screen. */
let onUnauthorized: () => void = () => {};
export const setUnauthorizedHandler = (fn: () => void) => {
  onUnauthorized = fn;
};

api.interceptors.response.use(
  (r) => r,
  (err: AxiosError) => {
    if (err.response?.status === 401 && !err.config?.url?.includes("/auth/login")) onUnauthorized();
    return Promise.reject(err);
  },
);

type ApiErrorBody = { error?: string; details?: { path: string; message: string }[] };

/** Human-readable message from an API error (validation details included). */
export function errorMessage(err: unknown): string {
  if (err instanceof AxiosError) {
    const body = err.response?.data as ApiErrorBody | undefined;
    if (body?.details?.length) return `${body.error ?? "Error"}: ${body.details.map((d) => (d.path ? `${d.path} — ${d.message}` : d.message)).join("; ")}`;
    if (body?.error) return body.error;
    if (err.code === "ERR_NETWORK") return "Cannot reach the server. Is the backend running?";
    return err.message;
  }
  return err instanceof Error ? err.message : "Something went wrong";
}
