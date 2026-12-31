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


const MARKETPLACE_MEDIA_BUCKET = "engaz-marketplace-media";
const MARKETPLACE_MEDIA_MAX_BYTES = 10 * 1024 * 1024;
const MARKETPLACE_MEDIA_MAX_FILES = 5;
const MARKETPLACE_MEDIA_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function marketplaceMediaPath(listingId, file, index) {
  const safeName = String(file.name || "image")
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .slice(-60) || "image";
  const suffix = Math.random().toString(36).slice(2, 10);
  return `${listingId}/${Date.now()}-${index}-${suffix}-${safeName}`;
}

/**
 * Uploads images to the private marketplace bucket.
 * A metadata row is created first because Storage RLS requires it.
 * Failed objects are soft-marked as removed; records are never hard-deleted.
 */
export async function uploadMarketplaceListingMedia(listingId, files) {
  const session = await freshSession();
  if (!session?.user?.id || !session.access_token) {
    throw new Error("سجّل الدخول أولاً لرفع صور الإعلان.");
  }
  const selected = Array.from(files || []);
  if (selected.length > MARKETPLACE_MEDIA_MAX_FILES) {
    throw new Error("الحد الأقصى خمس صور للإعلان الواحد.");
  }
  for (const file of selected) {
    if (!MARKETPLACE_MEDIA_TYPES.has(file.type)) {
      throw new Error("الصور المسموحة فقط: JPG وPNG وWEBP.");
    }
    if (!file.size || file.size > MARKETPLACE_MEDIA_MAX_BYTES) {
      throw new Error("حجم كل صورة يجب ألا يتجاوز 10 ميجابايت.");
    }
  }

  let uploaded = 0;
  const failedFiles = [];
  for (let index = 0; index < selected.length; index += 1) {
    const file = selected[index];
    const storagePath = marketplaceMediaPath(listingId, file, index);
    let metadataCreated = false;
    try {
      await request("/rest/v1/marketplace_listing_media", {
        method: "POST",
        token: session.access_token,
        headers: { Prefer: "return=minimal" },
        body: {
          listing_id: listingId,
          storage_path: storagePath,
          mime_type: file.type,
          size_bytes: file.size,
          uploaded_by: session.user.id,
        },
      });
      metadataCreated = true;

      const encodedPath = storagePath.split("/").map(encodeURIComponent).join("/");
      const response = await fetch(
        `${SUPABASE_URL}/storage/v1/object/${MARKETPLACE_MEDIA_BUCKET}/${encodedPath}`,
        {
          method: "POST",
          headers: {
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${session.access_token}`,
            "Content-Type": file.type,
            "x-upsert": "false",
          },
          body: file,
        },
      );
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.message || payload.error || "تعذر رفع الصورة إلى التخزين الخاص.");
      }
      uploaded += 1;
    } catch (error) {
      if (metadataCreated) {
        try {
          await request(`/rest/v1/marketplace_listing_media?storage_path=eq.${encodeURIComponent(storagePath)}`, {
            method: "PATCH",
            token: session.access_token,
            body: {
              is_removed: true,
              removal_reason: "تعذر إكمال رفع الملف؛ تم إخفاء سجل الوسيط دون حذفه.",
            },
          });
        } catch {
          // Keep the append-only metadata record for manual audit if soft-removal fails.
        }
      }
      failedFiles.push(file);
    }
  }
  return { uploaded, failedFiles };
}


/**
 * Public catalogue: the database RLS policy exposes published listings only.
 * This deliberately uses the anon key and never requests private contacts.
 */
export async function fetchPublishedMarketplaceListings() {
  const rows = await request(
    "/rest/v1/marketplace_listings?select=id,listing_type,title,city,price_text,details,vehicle_make,vehicle_model,vehicle_year,vehicle_type,transmission,shop_category,shop_address,status,created_at&status=eq.published&order=published_at.desc",
  );
  if (!Array.isArray(rows) || rows.length === 0) return [];

  const listingIds = rows.map((listing) => listing.id).filter(Boolean);
  if (!listingIds.length) return rows.map((listing) => ({ ...listing, media: [] }));

  // RLS returns only non-removed media belonging to published listings.
  const mediaRows = await request(
    `/rest/v1/marketplace_listing_media?select=id,listing_id,storage_path,mime_type,size_bytes,created_at&listing_id=in.(${listingIds.join(",")})&is_removed=eq.false&order=created_at.asc`,
  );
  const mediaByListing = new Map();
  for (const media of Array.isArray(mediaRows) ? mediaRows : []) {
    try {
      const encodedPath = media.storage_path.split("/").map(encodeURIComponent).join("/");
      const signed = await request(
        `/storage/v1/object/sign/${MARKETPLACE_MEDIA_BUCKET}/${encodedPath}`,
        { method: "POST", body: { expiresIn: 3600 } },
      );
      const signedPath = signed.signedURL || signed.signedUrl;
      if (!signedPath) continue;
      const normalizedSignedPath = signedPath.startsWith("http")
        ? signedPath
        : `${SUPABASE_URL}/storage/v1${signedPath.startsWith("/") ? signedPath : `/${signedPath}`}`;
      const url = normalizedSignedPath;
      const current = mediaByListing.get(media.listing_id) || [];
      current.push({ id: media.id, url, mime_type: media.mime_type });
      mediaByListing.set(media.listing_id, current);
    } catch {
      // A missing/expired signing permission must not hide the listing itself.
    }
  }

  return rows.map((listing) => ({
    ...listing,
    media: mediaByListing.get(listing.id) || [],
  }));
}
