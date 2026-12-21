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
  if (!["قيد التنفيذ", "مكتمل"].includes(status)) {
    throw new Error("حالة التنفيذ المطلوبة غير مسموحة.");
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
