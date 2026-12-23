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


const REQUEST_ATTACHMENTS_BUCKET = "request-attachments";
const ATTACHMENT_MIME_BY_EXTENSION = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  pdf: "application/pdf",
};

function createAttachmentId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export async function uploadServiceRequestAttachments(request, files) {
  if (!request?.databaseId) {
    throw new Error("تعذر تحديد رقم الطلب على الخادم لربط المرفقات.");
  }
  if (!Array.isArray(files) || files.length === 0) return [];

  const client = requireSupabase();
  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!authData.user) throw new Error("سجّل الدخول أولاً لرفع المرفقات.");

  // Make retries idempotent for files whose metadata was saved successfully.
  // Count matching files rather than using a Set so intentional duplicate selections remain valid.
  const { data: existingAttachments, error: existingError } = await client
    .from("service_request_attachments")
    .select("original_name, mime_type, size_bytes")
    .eq("request_id", request.databaseId)
    .eq("customer_id", authData.user.id);
  if (existingError) throw existingError;

  const existingCounts = new Map();
  for (const item of existingAttachments || []) {
    const key = JSON.stringify([item.original_name, item.mime_type, Number(item.size_bytes)]);
    existingCounts.set(key, (existingCounts.get(key) || 0) + 1);
  }

  const seenCounts = new Map();
  const uploaded = [];
  for (const file of files) {
    const extension = file.name.split(".").pop()?.toLowerCase() || "";
    const expectedMime = ATTACHMENT_MIME_BY_EXTENSION[extension];
    if (!expectedMime || (file.type && file.type.toLowerCase() !== expectedMime)) {
      throw new Error(`صيغة الملف ${file.name} غير مدعومة أو لا تطابق نوعه.`);
    }
    if (file.size < 1 || file.size > 10 * 1024 * 1024) {
      throw new Error(`حجم الملف ${file.name} غير مسموح به.`);
    }

    const fileKey = JSON.stringify([file.name.slice(0, 255), expectedMime, file.size]);
    const occurrence = (seenCounts.get(fileKey) || 0) + 1;
    seenCounts.set(fileKey, occurrence);
    if (occurrence <= (existingCounts.get(fileKey) || 0)) {
      continue;
    }

    const storagePath = `${authData.user.id}/${request.databaseId}/${createAttachmentId()}.${extension}`;
    const { error: uploadError } = await client.storage
      .from(REQUEST_ATTACHMENTS_BUCKET)
      .upload(storagePath, file, {
        contentType: expectedMime,
        cacheControl: "60",
        upsert: false,
      });
    if (uploadError) throw uploadError;

    const { data, error } = await client
      .from("service_request_attachments")
      .insert({
        request_id: request.databaseId,
        customer_id: authData.user.id,
        storage_path: storagePath,
        original_name: file.name.slice(0, 255),
        mime_type: expectedMime,
        size_bytes: file.size,
        review_status: "pending",
      })
      .select("id, request_id, original_name, mime_type, size_bytes, review_status, created_at")
      .single();

    if (error) {
      throw new Error(`تم رفع الملف ${file.name} لكن تعذر تسجيل بياناته للمراجعة. تواصل مع الإدارة برقم الطلب ${request.id}.`);
    }
    uploaded.push(data);
  }

  return uploaded;
}

export async function listServiceRequestAttachments(requestId) {
  const client = requireSupabase();
  const { data, error } = await client
    .from("service_request_attachments")
    .select("id, request_id, original_name, mime_type, size_bytes, review_status, storage_path, created_at")
    .eq("request_id", requestId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function reviewServiceRequestAttachment(attachmentId, reviewStatus) {
  if (!["approved", "rejected"].includes(reviewStatus)) {
    throw new Error("حالة مراجعة المرفق غير صحيحة.");
  }
  const client = requireSupabase();
  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!authData.user) throw new Error("انتهت الجلسة. سجّل الدخول مجدداً.");

  const { data, error } = await client
    .from("service_request_attachments")
    .update({
      review_status: reviewStatus,
      reviewed_by: authData.user.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", attachmentId)
    .select("id, request_id, original_name, mime_type, size_bytes, review_status, storage_path, created_at, reviewed_at")
    .single();
  if (error) throw error;
  return data;
}

export async function createServiceRequestAttachmentUrl(attachment) {
  const client = requireSupabase();
  const { data, error } = await client.storage
    .from(REQUEST_ATTACHMENTS_BUCKET)
    .createSignedUrl(attachment.storage_path, 60);
  if (error) throw error;
  return data.signedUrl;
}
