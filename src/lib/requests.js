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
