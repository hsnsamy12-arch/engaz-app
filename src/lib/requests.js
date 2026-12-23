import { requireSupabase } from "./supabase";

function toLocalRequest(row) {
  let payload = {};
  try {
    payload = JSON.parse(row.details || "{}");
  } catch {
    payload = { details: row.details || "" };
  }

  return {
    ...payload,
    id: payload.id || row.id,
    databaseId: row.id,
    status: row.status === "pending" ? "قيد المراجعة" : row.status,
    providerId: row.provider_id || null,
    providerName: row.provider_profiles?.business_name || payload.providerName || "",
    createdAt: payload.createdAt || row.created_at,
  };
}

export async function createServiceRequest(request) {
  const client = requireSupabase();
  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!authData.user) throw new Error("سجّل الدخول أولاً لإرسال طلب محفوظ على حسابك.");

  const { data, error } = await client
    .from("service_requests")
    .insert({
      customer_id: authData.user.id,
      service_id: null,
      details: JSON.stringify(request),
      status: "pending",
      provider_id: null,
    })
    .select("id, details, status, created_at")
    .single();

  if (error) throw error;
  return toLocalRequest(data);
}

export async function listMyServiceRequests() {
  const client = requireSupabase();
  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!authData.user) return [];

  const { data, error } = await client
    .from("service_requests")
    .select("id, details, status, created_at")
    .eq("customer_id", authData.user.id)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data || []).map(toLocalRequest);
}

export async function listAssignedProviderRequests() {
  const client = requireSupabase();
  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!authData.user) return [];

  const { data: provider, error: providerError } = await client
    .from("provider_profiles")
    .select("id")
    .eq("user_id", authData.user.id)
    .eq("approval_status", "approved")
    .maybeSingle();

  if (providerError) throw providerError;
  if (!provider) return [];

  const { data, error } = await client
    .from("service_requests")
    .select("id, details, status, created_at")
    .eq("provider_id", provider.id)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data || []).map(toLocalRequest);
}

export async function updateAssignedRequestStatus(request, status) {
  const allowedNextStatus = {
    "تم تحويله لمقدم الخدمة": "قيد التنفيذ",
    "قيد التنفيذ": "مكتمل",
  };
  if (allowedNextStatus[request.status] !== status) {
    throw new Error("انتقال الحالة غير مسموح. يجب بدء التنفيذ قبل إكمال الطلب.");
  }

  const client = requireSupabase();
  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!authData.user) throw new Error("انتهت الجلسة. سجّل الدخول مجدداً.");

  const databaseId = request.databaseId || request.id;
  const { data, error } = await client
    .from("service_requests")
    .update({ status })
    .eq("id", databaseId)
    .select("id, details, status, created_at")
    .single();

  if (error) throw error;
  return toLocalRequest(data);
}

export async function listAdminServiceRequests() {
  const client = requireSupabase();
  const { data, error } = await client
    .from("service_requests")
    .select("id, details, status, created_at, provider_id, provider_profiles(business_name)")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data || []).map(toLocalRequest);
}

export async function listApprovedProviders() {
  const client = requireSupabase();
  const { data, error } = await client
    .from("provider_profiles")
    .select("id, business_name")
    .eq("approval_status", "approved")
    .order("business_name", { ascending: true });

  if (error) throw error;
  return data || [];
}

export async function assignRequestToProvider(request, provider) {
  if (!provider?.id) throw new Error("اختر مقدم خدمة معتمداً.");

  const client = requireSupabase();
  const databaseId = request.databaseId || request.id;
  const { data, error } = await client
    .from("service_requests")
    .update({
      provider_id: provider.id,
      status: "تم تحويله لمقدم الخدمة",
    })
    .eq("id", databaseId)
    .select("id, details, status, created_at, provider_id, provider_profiles(business_name)")
    .single();

  if (error) throw error;
  return toLocalRequest(data);
}

export async function updateAdminRequestStatus(request, status) {
  const allowedStatuses = [
    "قيد المراجعة",
    "تم قبول الطلب",
    "تم تحويله لمقدم الخدمة",
    "قيد التنفيذ",
    "مكتمل",
    "مرفوض",
  ];
  if (!allowedStatuses.includes(status)) {
    throw new Error("حالة الطلب المطلوبة غير معروفة.");
  }

  const client = requireSupabase();
  const databaseId = request.databaseId || request.id;
  const { data, error } = await client
    .from("service_requests")
    .update({ status })
    .eq("id", databaseId)
    .select("id, details, status, created_at, provider_id, provider_profiles(business_name)")
    .single();

  if (error) throw error;
  return toLocalRequest(data);
}
