/**
 * Zero-dependency native Supabase Auth (GoTrue) + PostgREST client.
 *
 * Uses standard Supabase HTTP APIs directly (`/auth/v1/*` and `/rest/v1/*`)
 * so the bundle stays lightweight and requires zero external runtime SDKs.
 * Automatically handles OAuth hash callbacks (`#access_token=...`),
 * email magic links, token refresh, and JWT-authenticated RLS queries.
 */

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || "").trim().replace(/\/$/, "");
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || "").trim();

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

const SESSION_KEY = "kr-run-map:sb-session:v1";

export interface SupabaseSession {
  access_token: string;
  refresh_token: string;
  expires_at: number; // unix seconds
  user: {
    id: string;
    email?: string;
    user_metadata?: Record<string, string | undefined>;
  };
}

function saveSession(session: SupabaseSession | null): void {
  try {
    if (!session) localStorage.removeItem(SESSION_KEY);
    else localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore
  }
}

export function loadStoredSession(): SupabaseSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SupabaseSession;
  } catch {
    return null;
  }
}

/** Parse OAuth / Magic-Link tokens returned in URL hash after redirect back to app. */
export async function consumeAuthRedirectHash(): Promise<SupabaseSession | null> {
  if (!isSupabaseConfigured) return null;
  const hash = window.location.hash;
  if (!hash || !hash.includes("access_token=")) return null;

  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const access_token = params.get("access_token");
  const refresh_token = params.get("refresh_token") || "";
  const expires_in = Number(params.get("expires_in") || "3600");
  if (!access_token) return null;

  // Clean token fragment out of URL bar immediately
  window.history.replaceState({}, "", window.location.pathname + window.location.search);

  const userRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${access_token}`,
    },
  });
  if (!userRes.ok) return null;
  const user = (await userRes.json()) as SupabaseSession["user"];
  const session: SupabaseSession = {
    access_token,
    refresh_token,
    expires_at: Math.floor(Date.now() / 1000) + expires_in,
    user,
  };
  saveSession(session);
  return session;
}

/** Return valid active session, refreshing token if near expiry. */
export async function getValidSession(): Promise<SupabaseSession | null> {
  if (!isSupabaseConfigured) return null;
  const fromHash = await consumeAuthRedirectHash();
  if (fromHash) return fromHash;

  const stored = loadStoredSession();
  if (!stored) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  if (stored.expires_at > nowSec + 60) return stored;

  if (!stored.refresh_token) {
    saveSession(null);
    return null;
  }

  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ refresh_token: stored.refresh_token }),
    });
    if (!res.ok) {
      saveSession(null);
      return null;
    }
    const data = (await res.json()) as {
      access_token: string;
      refresh_token: string;
      expires_in: number;
      user: SupabaseSession["user"];
    };
    const next: SupabaseSession = {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
      user: data.user,
    };
    saveSession(next);
    return next;
  } catch {
    return stored;
  }
}

export function consumeOAuthErrorFromUrl(): string | null {
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const searchParams = new URLSearchParams(window.location.search);
  const err =
    hashParams.get("error_description") ||
    hashParams.get("error") ||
    searchParams.get("error_description") ||
    searchParams.get("error");
  if (!err) return null;

  const url = new URL(window.location.href);
  url.hash = "";
  url.searchParams.delete("error");
  url.searchParams.delete("error_code");
  url.searchParams.delete("error_description");
  window.history.replaceState({}, "", url.toString());

  if (err.toLowerCase().includes("access_denied")) {
    return "Google 로그인이 취소되었습니다.";
  }
  return `Google 로그인 중 오류가 발생했습니다: ${err}`;
}

export function startGoogleOAuth(): void {
  if (!isSupabaseConfigured) return;
  const redirectTo = encodeURIComponent(window.location.origin + window.location.pathname);
  window.location.href = `${SUPABASE_URL}/auth/v1/authorize?provider=google&redirect_to=${redirectTo}&prompt=select_account`;
}

export async function fetchSupabaseAuthProviders(): Promise<{
  google: boolean;
  email: boolean;
}> {
  if (!isSupabaseConfigured) return { google: false, email: false };
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: SUPABASE_ANON_KEY },
    });
    if (!res.ok) return { google: false, email: true };
    const data = (await res.json()) as { external?: Record<string, boolean> };
    return {
      google: Boolean(data.external?.google),
      email: data.external?.email !== false,
    };
  } catch {
    return { google: false, email: true };
  }
}

export async function signInWithEmailPassword(
  email: string,
  password: string
): Promise<SupabaseSession> {
  if (!isSupabaseConfigured) throw new Error("Supabase is not configured");
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    user?: SupabaseSession["user"];
    error_description?: string;
    msg?: string;
  };
  if (!res.ok || !data.access_token || !data.user) {
    const raw = (data.error_description || data.msg || "").toLowerCase();
    if (raw.includes("invalid login credentials")) {
      throw new Error("이메일 또는 비밀번호가 올바르지 않습니다. 처음이라면 '5초 간편 가입'을 이용해 주세요.");
    }
    if (raw.includes("email not confirmed")) {
      throw new Error("이메일 인증이 완료되지 않은 계정입니다.");
    }
    throw new Error(data.error_description || data.msg || "로그인에 실패했습니다.");
  }

  const session: SupabaseSession = {
    access_token: data.access_token,
    refresh_token: data.refresh_token || "",
    expires_at: Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
    user: data.user,
  };
  saveSession(session);
  return session;
}

export async function signUpInstantWithEmailPassword(
  email: string,
  password: string,
  displayName: string
): Promise<SupabaseSession> {
  if (!isSupabaseConfigured) throw new Error("Supabase is not configured");
  const res = await fetch(`${SUPABASE_URL}/functions/v1/quick-signup`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: email.trim().toLowerCase(),
      password,
      display_name: displayName.trim(),
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    user?: SupabaseSession["user"];
    error?: string;
  };
  if (!res.ok || !data.access_token || !data.user) {
    throw new Error(data.error || "회원가입에 실패했습니다.");
  }

  const session: SupabaseSession = {
    access_token: data.access_token,
    refresh_token: data.refresh_token || "",
    expires_at: Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
    user: data.user,
  };
  saveSession(session);
  return session;
}

export async function sendEmailMagicLink(email: string): Promise<void> {
  if (!isSupabaseConfigured) throw new Error("Supabase is not configured");
  const redirectTo = window.location.origin + window.location.pathname;
  const res = await fetch(`${SUPABASE_URL}/auth/v1/otp`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: email.trim(),
      create_user: true,
      email_redirect_to: redirectTo,
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `로그인 링크 전송 실패 (${res.status})`);
  }
}

export async function supabaseSignOut(): Promise<void> {
  const session = loadStoredSession();
  saveSession(null);
  if (isSupabaseConfigured && session?.access_token) {
    try {
      await fetch(`${SUPABASE_URL}/auth/v1/logout`, {
        method: "POST",
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${session.access_token}`,
        },
      });
    } catch {
      // ignore
    }
  }
}

export async function sbRest<T>(
  pathWithQuery: string,
  options: {
    method?: "GET" | "POST" | "PATCH" | "DELETE";
    body?: unknown;
    prefer?: string;
    requireAuth?: boolean;
  } = {}
): Promise<T> {
  if (!isSupabaseConfigured) throw new Error("Supabase not configured");
  const session = await getValidSession();
  if (options.requireAuth && !session) {
    throw new Error("로그인이 필요합니다.");
  }

  const headers: Record<string, string> = {
    apikey: SUPABASE_ANON_KEY,
  };
  if (session?.access_token) {
    headers["Authorization"] = `Bearer ${session.access_token}`;
  } else if (SUPABASE_ANON_KEY.startsWith("eyJ")) {
    headers["Authorization"] = `Bearer ${SUPABASE_ANON_KEY}`;
  }
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (options.prefer) {
    headers["Prefer"] = options.prefer;
  }

  const res = await fetch(`${SUPABASE_URL}/rest/v1/${pathWithQuery}`, {
    method: options.method || "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (!res.ok) {
    const msg = await res.text();
    throw new Error(msg || `Supabase REST error ${res.status}`);
  }
  if (res.status === 204) return undefined as unknown as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/** Upload a compressed image Blob to Supabase Storage and return its public URL. */
export async function sbStorageUpload(
  bucket: string,
  objectPath: string,
  blob: Blob,
  contentType = "image/webp"
): Promise<string> {
  if (!isSupabaseConfigured) throw new Error("Supabase not configured");
  const session = await getValidSession();
  if (!session?.access_token) throw new Error("로그인이 필요합니다.");

  const cleanPath = objectPath.replace(/^\/+/, "");
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${bucket}/${cleanPath}`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${session.access_token}`,
      "Content-Type": contentType,
      "x-upsert": "true",
    },
    body: blob,
  });

  if (!res.ok) {
    const msg = await res.text();
    throw new Error(msg || `Storage upload error ${res.status}`);
  }

  return `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${cleanPath}`;
}
