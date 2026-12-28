import { requireSupabase } from "./supabase";

const REVIEW_DECISIONS = new Set(["approved", "rejected"]);

export async function submitProviderApplication(application) {
  const client = requireSupabase();
  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!authData.user) throw new Error("سجّل الدخول أولاً لإرسال طلب الانضمام.");

  const payload = {
    business_name: String(application.businessName || "").trim(),
    description: String(application.description || "").trim(),
    service_title: String(application.service || "").trim(),
    location: String(application.location || "").trim(),
    public_phone: String(application.phone || "").trim(),
    user_id: authData.user.id,
    approval_status: "pending",
  };
  if (!payload.business_name || !payload.description || !payload.service_title || !payload.location || !payload.public_phone) {
    throw new Error("أكمل بيانات النشاط والخدمة والموقع ورقم التواصل.");
  }

  const { data: existing, error: lookupError } = await client
    .from("provider_profiles")
    .select("id, approval_status")
    .eq("user_id", authData.user.id)
    .maybeSingle();
  if (lookupError) throw lookupError;
  if (existing) {
    throw new Error(existing.approval_status === "pending"
      ? "لديك طلب انضمام قيد المراجعة بالفعل."
      : "يوجد ملف مقدم خدمة مرتبط بحسابك. تواصل مع الإدارة لتحديثه.");
  }

  const { data, error } = await client
    .from("provider_profiles")
    .insert(payload)
    .select("id, business_name, service_title, location, approval_status")
    .single();
  if (error) throw error;
  return data;
}

export async function listApprovedProviders() {
  const client = requireSupabase();
  const { data, error } = await client
    .from("engaz_approved_providers")
    .select("id, business_name, description, service_title, location, public_phone")
    .order("business_name", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function listProviderApplicationsForReview() {
  const client = requireSupabase();
  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!authData.user) throw new Error("انتهت الجلسة. سجّل الدخول مجدداً.");

  const { data, error } = await client.rpc("engaz_list_pending_provider_applications");
  if (error) throw error;
  return (data || []).map((item) => ({
    ...item,
    applicant: {
      full_name: item.applicant_full_name || "",
      phone: item.applicant_phone || "",
    },
  }));
}

export async function reviewProviderApplication(providerId, decision) {
  if (!REVIEW_DECISIONS.has(decision)) throw new Error("قرار مراجعة غير صالح.");
  const client = requireSupabase();
  const { data, error } = await client.rpc("engaz_review_provider_application", {
    p_provider_id: providerId,
    p_decision: decision,
  });
  if (error) throw error;
  return data;
}
