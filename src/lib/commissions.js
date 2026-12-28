import { requireSupabase } from "./supabase";

function mapAgreement(row) {
  const payments = (row.service_commission_payments || []).map((payment) => ({
    id: payment.id,
    amount: Number(payment.amount || 0),
    evidence: payment.evidence,
    date: payment.created_at,
  }));
  const collected = payments.reduce((sum, payment) => sum + payment.amount, 0);
  return {
    requestId: row.service_requests?.details
      ? (() => {
          try { return JSON.parse(row.service_requests.details).id || row.service_request_id; }
          catch { return row.service_request_id; }
        })()
      : row.service_request_id,
    databaseRequestId: row.service_request_id,
    agreementId: row.id,
    providerName: row.provider_name,
    type: row.calculation_type,
    serviceValue: Number(row.service_value || 0),
    rate: Number(row.rate || 0),
    amount: Number(row.amount || 0),
    collected,
    remaining: Number(row.amount || 0) - collected,
    evidence: payments.at(-1)?.evidence || "",
    payments,
    agreementCreatedAt: row.created_at,
    updatedAt: payments.at(-1)?.date || row.created_at,
  };
}

export async function listCommissionAgreements() {
  const client = requireSupabase();
  const { data, error } = await client
    .from("service_commission_agreements")
    .select("id, service_request_id, provider_name, calculation_type, service_value, rate, amount, created_at, service_requests(details), service_commission_payments(id, amount, evidence, created_at)")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data || []).map(mapAgreement);
}

export async function createCommissionAgreement(request, agreement) {
  const client = requireSupabase();
  const databaseRequestId = request.databaseId;
  if (!databaseRequestId) {
    throw new Error("لا يمكن حفظ الاتفاق على الخادم لأن الطلب غير مرتبط بمعرّف قاعدة البيانات. الطلبات المحلية القديمة تحتاج إلى ترحيل أولاً.");
  }
  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!userData.user) throw new Error("سجّل الدخول بحساب الإدارة أولاً.");

  const { data, error } = await client
    .from("service_commission_agreements")
    .insert({
      service_request_id: databaseRequestId,
      provider_name: agreement.providerName,
      calculation_type: agreement.type,
      service_value: agreement.type === "نسبة مئوية" ? agreement.serviceValue : 0,
      rate: agreement.type === "نسبة مئوية" ? agreement.rate : 0,
      amount: agreement.amount,
      created_by: userData.user.id,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data;
}

export async function addCommissionPayment(agreement, amount, evidence) {
  const client = requireSupabase();
  if (!agreement?.agreementId) {
    throw new Error("هذا الاتفاق غير مرتبط بسجل مالي على الخادم. لا يمكن تسجيل دفعة فيه.");
  }
  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!userData.user) throw new Error("سجّل الدخول بحساب الإدارة أولاً.");

  const { data, error } = await client
    .from("service_commission_payments")
    .insert({
      agreement_id: agreement.agreementId,
      amount,
      evidence,
      created_by: userData.user.id,
    })
    .select("id, amount, evidence, created_at")
    .single();
  if (error) throw error;
  return {
    id: data.id,
    amount: Number(data.amount),
    evidence: data.evidence,
    date: data.created_at,
  };
}


export async function updateCommissionAgreement(existingAgreement, agreement) {
  const client = requireSupabase();
  if (!existingAgreement?.agreementId) {
    throw new Error("اتفاق العمولة غير مرتبط بسجل الخادم.");
  }
  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!userData.user) throw new Error("سجّل الدخول بحساب الإدارة أولاً.");

  const { data, error } = await client.rpc("engaz_update_commission_agreement", {
    p_agreement_id: existingAgreement.agreementId,
    p_provider_name: agreement.providerName,
    p_calculation_type: agreement.type,
    p_service_value: agreement.type === "نسبة مئوية" ? agreement.serviceValue : 0,
    p_rate: agreement.type === "نسبة مئوية" ? agreement.rate : 0,
    p_amount: agreement.amount,
  });
  if (error) throw error;
  return data;
}
