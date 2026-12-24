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
  const user = await api("/auth/v1/user", { token });
  if (!user?.id) throw new Error("تعذر تحديد حساب مقدم الخدمة.");
  return api("/rest/v1/provider_profiles", {
    method: "POST",
    token,
    prefer: "return=representation",
    body: {
      user_id: user.id,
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

export async function fetchProviderApplicationsForReview() {
  const token = await getValidAccessToken();
  const data = await api(
    "/rest/v1/provider_profiles?select=id,user_id,business_name,description,service_title,location,public_phone,approval_status,profiles(full_name,phone)&approval_status=eq.pending&order=id.asc",
    { token }
  );
  return Array.isArray(data) ? data : [];
}

export async function reviewProviderApplicationOnServer(providerId, decision) {
  if (!["approved", "rejected"].includes(decision)) {
    throw new Error("قرار مراجعة غير صالح.");
  }
  const token = await getValidAccessToken();
  return api("/rest/v1/rpc/engaz_review_provider_application", {
    method: "POST",
    token,
    body: { p_provider_id: providerId, p_decision: decision },
  });
}

export async function fetchMyProfile() {
  const token = await getValidAccessToken();
  const user = await api("/auth/v1/user", { token });
  if (!user?.id) throw new Error("تعذر تحديد المستخدم المسجل.");
  const rows = await api(`/rest/v1/profiles?select=id,full_name,role&id=eq.${encodeURIComponent(user.id)}&limit=1`, { token });
  return Array.isArray(rows) ? rows[0] || null : null;
}

export async function fetchPaymentAccounts() {
  const token = await getValidAccessToken();
  const data = await api("/rest/v1/engaz_payment_accounts?select=id,bank_name,account_holder,account_number,branch_name,currency,is_active,created_at&order=created_at.desc", { token });
  return Array.isArray(data) ? data : [];
}

export async function addPaymentAccount(account) {
  const token = await getValidAccessToken();
  return api("/rest/v1/rpc/engaz_add_payment_account", {
    method: "POST",
    token,
    body: {
      p_bank_name: account.bankName,
      p_account_holder: account.accountHolder,
      p_account_number: account.accountNumber,
      p_branch_name: account.branchName || null,
    },
  });
}

export async function setPaymentAccountActive(accountId, isActive) {
  const token = await getValidAccessToken();
  return api("/rest/v1/rpc/engaz_set_payment_account_active", {
    method: "POST",
    token,
    body: { p_account_id: accountId, p_is_active: Boolean(isActive) },
  });
}

export async function submitPaymentSubmission(submission) {
  const token = await getValidAccessToken();
  const amount = Number(submission.amount);
  if (!submission.paymentAccountId || !Number.isFinite(amount) || amount <= 0) {
    throw new Error("اختر حساب الاستقبال وأدخل مبلغاً صحيحاً.");
  }
  if (!submission.senderName?.trim() || !submission.transferReference?.trim()) {
    throw new Error("أدخل اسم المحوّل ومرجع التحويل.");
  }
  return api("/rest/v1/engaz_payment_submissions", {
    method: "POST",
    token,
    prefer: "return=representation",
    body: {
      payment_account_id: submission.paymentAccountId,
      sender_name: submission.senderName.trim(),
      amount,
      transfer_reference: submission.transferReference.trim(),
      customer_note: submission.note || null,
    },
  });
}

export async function fetchPaymentSubmissions() {
  const token = await getValidAccessToken();
  const data = await api("/rest/v1/engaz_payment_submissions?select=*&order=created_at.desc", { token });
  return Array.isArray(data) ? data : [];
}

export async function reviewPaymentSubmission(submissionId, decision, adminNote = "") {
  if (!["verified", "rejected"].includes(decision)) {
    throw new Error("قرار مراجعة التحويل غير صالح.");
  }
  const token = await getValidAccessToken();
  return api("/rest/v1/rpc/engaz_review_payment_submission", {
    method: "POST",
    token,
    body: {
      p_submission_id: submissionId,
      p_decision: decision,
      p_admin_note: adminNote || null,
    },
  });
}

export function signOutLocal() {
  localStorage.removeItem(SESSION_KEY);
}

export async function fetchApprovedBusTrips() {
  const data = await api("/rest/v1/engaz_bus_trips?select=id,company_name,departure_city,destination_city,travel_date,departure_time,ticket_price,currency,office_phone,advertised_seats&status=eq.approved&order=travel_date.asc.nullslast");
  return Array.isArray(data) ? data : [];
}

export async function submitBusTrip(trip) {
  const token = await getValidAccessToken();
  return api("/rest/v1/engaz_bus_trips", {
    method: "POST",
    token,
    prefer: "return=representation",
    body: {
      company_name: trip.company,
      departure_city: trip.departure,
      destination_city: trip.destination,
      travel_date: trip.travelDate || null,
      departure_time: trip.departureTime || null,
      ticket_price: trip.price === "" ? null : Number(trip.price),
      office_phone: trip.contact || null,
      advertised_seats: trip.seats === "" ? null : Number(trip.seats),
    },
  });
}

export async function fetchBusTripsForReview() {
  const token = await getValidAccessToken();
  const data = await api("/rest/v1/engaz_bus_trips?select=*&status=eq.pending&order=created_at.asc", { token });
  return Array.isArray(data) ? data : [];
}

export async function reviewBusTrip(tripId, decision) {
  if (!["approved", "rejected"].includes(decision)) throw new Error("قرار مراجعة غير صالح.");
  const token = await getValidAccessToken();
  return api("/rest/v1/rpc/engaz_review_bus_trip", {
    method: "POST",
    token,
    body: { p_trip_id: tripId, p_decision: decision },
  });
}

export async function submitBusBookingRequest(booking) {
  const token = await getValidAccessToken();
  if (!booking.tripId) throw new Error("اختر رحلة معتمدة أولاً.");
  const passengers = Number(booking.passengers || 1);
  if (!Number.isInteger(passengers) || passengers < 1 || passengers > 8) {
    throw new Error("عدد المسافرين يجب أن يكون من 1 إلى 8.");
  }
  return api("/rest/v1/engaz_bus_booking_requests", {
    method: "POST",
    token,
    prefer: "return=representation",
    body: {
      trip_id: booking.tripId,
      customer_name: booking.customerName,
      contact_phone: booking.phone,
      passengers,
      customer_note: booking.note || null,
    },
  });
}

export async function fetchMyBusBookingRequests() {
  const token = await getValidAccessToken();
  const data = await api("/rest/v1/engaz_bus_booking_requests?select=id,trip_id,customer_name,contact_phone,passengers,customer_note,status,created_at&order=created_at.desc", { token });
  return Array.isArray(data) ? data : [];
}

export async function fetchPendingBusBookingRequests() {
  const token = await getValidAccessToken();
  const data = await api("/rest/v1/engaz_bus_booking_requests?select=*&status=eq.pending&order=created_at.asc", { token });
  return Array.isArray(data) ? data : [];
}

export async function reviewBusBookingRequest(bookingId, decision) {
  if (!["contacted", "confirmed", "rejected"].includes(decision)) {
    throw new Error("قرار مراجعة طلب الحجز غير صالح.");
  }
  const token = await getValidAccessToken();
  return api("/rest/v1/rpc/engaz_review_bus_booking", {
    method: "POST",
    token,
    body: { p_booking_id: bookingId, p_decision: decision },
  });
}
