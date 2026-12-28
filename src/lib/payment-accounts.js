import { requireSupabase } from "./supabase";

async function requireAdmin(client) {
  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!authData.user) throw new Error("سجّل الدخول أولاً.");
  const { data: profile, error } = await client
    .from("profiles")
    .select("role")
    .eq("id", authData.user.id)
    .single();
  if (error) throw error;
  if (!["admin", "deputy_admin"].includes(profile.role)) {
    throw new Error("هذه العملية متاحة للإدارة ونائب المدير فقط.");
  }
}

export async function listReceivingAccounts() {
  const client = requireSupabase();
  const { data, error } = await client
    .from("engaz_payment_accounts")
    .select("id, bank_name, account_holder, account_number, branch_name, currency, is_active, created_at")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function addReceivingAccount(account) {
  const client = requireSupabase();
  await requireAdmin(client);
  const bankName = String(account.bankName || "").trim();
  const accountHolder = String(account.accountHolder || "").trim();
  const accountNumber = String(account.accountNumber || "").replace(/\s+/g, "");
  if (bankName.length < 2 || accountHolder.length < 2 || !/^[0-9]{4,64}$/.test(accountNumber)) {
    throw new Error("بيانات حساب الاستقبال غير مكتملة أو غير صحيحة.");
  }
  const { data, error } = await client.rpc("engaz_add_payment_account", {
    p_bank_name: bankName,
    p_account_holder: accountHolder,
    p_account_number: accountNumber,
    p_branch_name: String(account.branchName || "").trim() || null,
  });
  if (error) throw error;
  return data;
}

export async function setReceivingAccountActive(accountId, isActive) {
  const client = requireSupabase();
  await requireAdmin(client);
  const { data, error } = await client.rpc("engaz_set_payment_account_active", {
    p_account_id: accountId,
    p_is_active: Boolean(isActive),
  });
  if (error) throw error;
  return data;
}

export async function submitTransferNotification(submission) {
  const client = requireSupabase();
  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!authData.user) throw new Error("سجّل الدخول أولاً لإرسال إشعار التحويل.");
  const senderName = String(submission.senderName || "").trim();
  const transferReference = String(submission.transferReference || "").trim();
  const amount = Number(submission.amount);
  if (senderName.length < 2 || transferReference.length < 3 || !Number.isFinite(amount) || amount <= 0) {
    throw new Error("أدخل اسم المحوّل والمبلغ ومرجع التحويل بصورة صحيحة.");
  }
  const { data, error } = await client
    .from("engaz_payment_submissions")
    .insert({
      payment_account_id: submission.paymentAccountId,
      sender_name: senderName,
      amount,
      transfer_reference: transferReference,
      customer_note: String(submission.note || "").trim() || null,
    })
    .select("id, payment_account_id, sender_name, amount, transfer_reference, status, created_at")
    .single();
  if (error) throw error;
  return data;
}

export async function listTransferNotifications() {
  const client = requireSupabase();
  await requireAdmin(client);
  const { data, error } = await client
    .from("engaz_payment_submissions")
    .select("id, payment_account_id, customer_id, sender_name, amount, transfer_reference, customer_note, status, reviewed_by, reviewed_at, admin_note, created_at")
    .eq("status", "pending")
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function reviewTransferNotification(submissionId, decision, adminNote = "") {
  if (!["verified", "rejected"].includes(decision)) throw new Error("قرار مراجعة التحويل غير صالح.");
  const client = requireSupabase();
  await requireAdmin(client);
  const { data, error } = await client.rpc("engaz_review_payment_submission", {
    p_submission_id: submissionId,
    p_decision: decision,
    p_admin_note: String(adminNote || "").trim() || null,
  });
  if (error) throw error;
  return data;
}

export async function listMyTransferNotifications() {
  const client = requireSupabase();
  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!authData.user) throw new Error("سجّل الدخول أولاً.");
  const { data, error: queryError } = await client
    .from("engaz_payment_submissions")
    .select("id, payment_account_id, sender_name, amount, transfer_reference, customer_note, status, admin_note, created_at")
    .eq("customer_id", authData.user.id)
    .order("created_at", { ascending: false });
  if (queryError) throw queryError;
  return data || [];
}
