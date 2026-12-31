const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || "").replace(/\/$/, "");
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "";
const SESSION_KEY = "engaz_supabase_auth_session_v1";

export function isSupabaseConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

function readSession() {
  try {
    const value = localStorage.getItem(SESSION_KEY);
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

function saveSession(session) {
  if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  else localStorage.removeItem(SESSION_KEY);
}

async function request(path, { method = "GET", body, token, headers = {} } = {}) {
  if (!isSupabaseConfigured()) {
    throw new Error("اتصال Supabase غير مكتمل. أضف VITE_SUPABASE_URL وVITE_SUPABASE_ANON_KEY إلى إعدادات البناء.");
  }
  const response = await fetch(`${SUPABASE_URL}${path}`, {
    method,
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token || SUPABASE_ANON_KEY}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload.msg || payload.message || payload.error_description || payload.error || "تعذر إكمال العملية.";
    throw new Error(message);
  }
  return payload;
}

async function freshSession() {
  let session = readSession();
  if (!session?.access_token) return null;
  const expiresAt = Number(session.expires_at || 0);
  if (expiresAt && expiresAt * 1000 > Date.now() + 60_000) return session;
  if (!session.refresh_token) {
    saveSession(null);
    return null;
  }
  try {
    const renewed = await request("/auth/v1/token?grant_type=refresh_token", {
      method: "POST",
      body: { refresh_token: session.refresh_token },
    });
    session = { ...renewed, expires_at: renewed.expires_at || Math.floor(Date.now() / 1000) + renewed.expires_in };
    saveSession(session);
    return session;
  } catch {
    saveSession(null);
    return null;
  }
}

export async function getCurrentSession() {
  return freshSession();
}

export async function signUpWithEmail(email, password) {
  const result = await request("/auth/v1/signup", {
    method: "POST",
    body: { email, password },
  });
  if (result.access_token) {
    saveSession({ ...result, expires_at: result.expires_at || Math.floor(Date.now() / 1000) + result.expires_in });
  }
  return result;
}

export async function signInWithEmail(email, password) {
  const result = await request("/auth/v1/token?grant_type=password", {
    method: "POST",
    body: { email, password },
  });
  saveSession({ ...result, expires_at: result.expires_at || Math.floor(Date.now() / 1000) + result.expires_in });
  return result;
}

export function signOut() {
  const session = readSession();
  saveSession(null);
  if (session?.access_token && isSupabaseConfigured()) {
    return request("/auth/v1/logout", { method: "POST", token: session.access_token }).catch(() => null);
  }
  return Promise.resolve();
}

export async function saveMarketplaceContact(listingId, contactText) {
  const session = await freshSession();
  if (!session?.user?.id || !session.access_token) {
    throw new Error("سجّل الدخول أولاً لحفظ وسيلة التواصل الخاصة.");
  }
  await request("/rest/v1/marketplace_listing_contacts?on_conflict=listing_id", {
    method: "POST",
    token: session.access_token,
    headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
    body: {
      listing_id: listingId,
      contact_text: contactText,
      created_by: session.user.id,
    },
  });
}

export async function createMarketplaceListing(record) {
  const session = await freshSession();
  if (!session?.user?.id || !session.access_token) {
    throw new Error("سجّل الدخول أولاً لإرسال إعلان للمراجعة.");
  }
  const row = {
    listing_type: record.kind,
    title: record.title,
    city: record.city,
    price_text: record.price || null,
    details: record.details,
    vehicle_make: record.kind === "vehicle" ? record.make : null,
    vehicle_model: record.kind === "vehicle" ? record.model : null,
    vehicle_year: record.kind === "vehicle" ? Number(record.year) : null,
    vehicle_type: record.kind === "vehicle" ? record.vehicleType : null,
    transmission: record.kind === "vehicle" ? record.transmission : null,
    shop_category: record.kind === "shop" ? record.shopCategory : null,
    shop_address: record.kind === "shop" ? record.address || null : null,
    created_by: session.user.id,
    status: "pending_review",
  };
  const rows = await request("/rest/v1/marketplace_listings?select=id,listing_type,title,city,status,created_at", {
    method: "POST",
    token: session.access_token,
    headers: { Prefer: "return=representation" },
    body: row,
  });
  const listing = rows[0];
  let contactSaved = !record.contact;
  if (record.contact) {
    try {
      await saveMarketplaceContact(listing.id, record.contact);
      contactSaved = true;
    } catch {
      // The listing remains pending review; the UI offers a retry without duplicating it.
      contactSaved = false;
    }
  }
  return { listing, contactSaved };
}

export async function fetchMarketplaceListings() {
  const session = await freshSession();
  const token = session?.access_token;
  const rows = await request(
    "/rest/v1/marketplace_listings?select=id,listing_type,title,city,price_text,details,vehicle_make,vehicle_model,vehicle_year,vehicle_type,transmission,shop_category,shop_address,status,created_at&order=created_at.desc",
    { token }
  );
  return Array.isArray(rows) ? rows : [];
}


/**
 * Public catalogue: the database RLS policy exposes published listings only.
 * This deliberately uses the anon key and never requests private contacts.
 */
export async function fetchPublishedMarketplaceListings() {
  const rows = await request(
    "/rest/v1/marketplace_listings?select=id,listing_type,title,city,price_text,details,vehicle_make,vehicle_model,vehicle_year,vehicle_type,transmission,shop_category,shop_address,status,created_at&status=eq.published&order=published_at.desc",
  );
  return Array.isArray(rows) ? rows : [];
}
