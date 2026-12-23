const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || "").replace(/\/$/, "");
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "";
const SESSION_KEY = "engaz_supabase_session_v1";

export const supabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

function saveSession(session) {
  if (session?.access_token) {
    localStorage.setItem(SESSION_KEY, JSON.stringify({
      ...session,
      saved_at: Date.now(),
    }));
  }
  return session;
}

function readSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
  } catch {
    return null;
  }
}

async function api(path, { method = "GET", body, token, prefer } = {}) {
  if (!supabaseConfigured) throw new Error("إعدادات Supabase غير مكتملة. أضف VITE_SUPABASE_URL وVITE_SUPABASE_ANON_KEY.");
  const headers = {
    apikey: SUPABASE_ANON_KEY,
    "Content-Type": "application/json",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (prefer) headers.Prefer = prefer;
  const response = await fetch(`${SUPABASE_URL}${path}`, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.msg || data.message || data.error_description || data.error || `Supabase error ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return data;
}

export async function signUpWithEmail({ email, password, fullName, phone }) {
  const data = await api("/auth/v1/signup", {
    method: "POST",
    body: {
      email,
      password,
      data: { full_name: fullName, phone },
    },
  });
  if (data.access_token) saveSession(data);
  return data;
}

export async function signInWithEmail({ email, password }) {
  const data = await api("/auth/v1/token?grant_type=password", {
    method: "POST",
    body: { email, password },
  });
  saveSession(data);
  return data;
}

async function getValidAccessToken() {
  let session = readSession();
  if (!session?.access_token) throw new Error("سجّل الدخول أولاً.");
  const expiresAt = Number(session.expires_at || 0) * 1000;
  if (expiresAt && expiresAt - Date.now() < 60000 && session.refresh_token) {
    const refreshed = await api("/auth/v1/token?grant_type=refresh_token", {
      method: "POST",
      body: { refresh_token: session.refresh_token },
    });
    session = saveSession(refreshed);
  }
  return session.access_token;
}

export async function submitProviderApplication(application) {
  const token = await getValidAccessToken();
  return api("/rest/v1/provider_profiles", {
    method: "POST",
    token,
    prefer: "return=representation",
    body: {
      business_name: application.businessName,
      description: application.description,
      service_title: application.service,
      location: application.location,
      public_phone: application.phone,
      approval_status: "pending",
    },
  });
}

export async function fetchApprovedProviders() {
  const data = await api("/rest/v1/engaz_approved_providers?select=id,business_name,description,service_title,location,public_phone");
  return Array.isArray(data) ? data : [];
}

export function signOutLocal() {
  localStorage.removeItem(SESSION_KEY);
}
