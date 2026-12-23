import { requireSupabase } from "./supabase";

const BUCKET = "request-attachments";
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "audio/webm",
  "audio/ogg",
  "audio/mpeg",
  "audio/mp4",
  "audio/aac",
]);

function safeFileName(name) {
  const cleaned = String(name || "attachment")
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}._-]+/gu, "_")
    .replace(/^\.+/, "")
    .slice(-100);
  return cleaned || "attachment";
}

async function requireCurrentUser(client) {
  const { data, error } = await client.auth.getUser();
  if (error) throw error;
  if (!data.user) throw new Error("سجّل الدخول أولاً لإرفاق ملف بالطلب.");
  return data.user;
}

export async function uploadRequestAttachment(request, file) {
  const client = requireSupabase();
  const user = await requireCurrentUser(client);

  if (!request?.databaseId) {
    throw new Error("احفظ الطلب على الخادم أولاً قبل إرفاق الملفات.");
  }
  if (!file) throw new Error("اختر ملفاً أولاً.");
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error("نوع الملف غير مسموح. الأنواع المتاحة: PDF والصور الشائعة والملفات الصوتية.");
  }
  if (file.size <= 0 || file.size > MAX_FILE_SIZE) {
    throw new Error("حجم الملف يجب ألا يتجاوز 10 ميجابايت.");
  }

  const randomPart = globalThis.crypto?.randomUUID?.()
    || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const objectPath = `${user.id}/${request.databaseId}/${randomPart}-${safeFileName(file.name)}`;

  const { data: metadata, error: metadataError } = await client
    .from("service_request_attachments")
    .insert({
      service_request_id: request.databaseId,
      owner_id: user.id,
      bucket_id: BUCKET,
      object_path: objectPath,
      file_name: safeFileName(file.name),
      mime_type: file.type,
      file_size: file.size,
      review_status: "pending",
    })
    .select("id, service_request_id, file_name, mime_type, file_size, review_status, created_at, object_path")
    .single();

  if (metadataError) throw metadataError;

  const { error: uploadError } = await client.storage
    .from(BUCKET)
    .upload(objectPath, file, {
      contentType: file.type,
      cacheControl: "3600",
      upsert: false,
    });

  if (uploadError) {
    // Best-effort rollback of the pending metadata row if object upload fails.
    await client
      .from("service_request_attachments")
      .delete()
      .eq("id", metadata.id);
    throw uploadError;
  }

  return metadata;
}

export async function listRequestAttachments(databaseRequestId) {
  if (!databaseRequestId) return [];
  const client = requireSupabase();
  const { data, error } = await client
    .from("service_request_attachments")
    .select("id, service_request_id, file_name, mime_type, file_size, review_status, review_note, created_at, object_path")
    .eq("service_request_id", databaseRequestId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function reviewRequestAttachment(attachmentId, reviewStatus, reviewNote = "") {
  if (!["approved", "rejected"].includes(reviewStatus)) {
    throw new Error("قرار مراجعة المرفق غير صحيح.");
  }

  const client = requireSupabase();
  const user = await requireCurrentUser(client);
  const { data, error } = await client
    .from("service_request_attachments")
    .update({
      review_status: reviewStatus,
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
      review_note: String(reviewNote || "").trim() || null,
    })
    .eq("id", attachmentId)
    .select("id, service_request_id, file_name, mime_type, file_size, review_status, review_note, created_at, object_path")
    .single();

  if (error) throw error;
  return data;
}

export async function createRequestAttachmentUrl(attachment) {
  if (!attachment?.object_path) {
    throw new Error("مسار المرفق غير متوفر.");
  }

  const client = requireSupabase();
  const { data, error } = await client.storage
    .from(BUCKET)
    .createSignedUrl(attachment.object_path, 60);

  if (error) throw error;
  return data.signedUrl;
}
