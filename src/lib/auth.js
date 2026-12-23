import { requireSupabase } from "./supabase";

/**
 * Create a customer account. The role is intentionally fixed to customer:
 * elevated roles must be provisioned by a trusted administrator.
 *
 * A database trigger may create profiles automatically. If it does not,
 * the insert below creates the basic customer profile under own-row RLS.
 */
export async function signUpCustomer({ email, password, fullName, phone }) {
  const client = requireSupabase();
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const normalizedName = String(fullName || "").trim();
  const normalizedPhone = String(phone || "").trim();

  if (!normalizedEmail || !password || !normalizedName) {
    throw new Error("البريد الإلكتروني وكلمة المرور والاسم مطلوبة.");
  }
  if (String(password).length < 8) {
    throw new Error("يجب ألا تقل كلمة المرور عن 8 أحرف.");
  }

  const { data, error } = await client.auth.signUp({
    email: normalizedEmail,
    password,
    options: {
      data: { full_name: normalizedName, phone: normalizedPhone },
    },
  });
  if (error) throw error;

  // If email confirmation is enabled, there may be no active session yet.
  // The profile insert is deferred until the user confirms and signs in.
  if (data.session && data.user) {
    const { error: profileError } = await client.from("profiles").insert({
      id: data.user.id,
      full_name: normalizedName,
      phone: normalizedPhone,
      role: "customer",
    });
    if (profileError && profileError.code !== "23505") throw profileError;
  }

  return data;
}

export async function signInWithEmail({ email, password }) {
  const client = requireSupabase();
  const { data, error } = await client.auth.signInWithPassword({
    email: String(email || "").trim().toLowerCase(),
    password,
  });
  if (error) throw error;

  // Email-confirmation projects create the profile after the first verified
  // sign-in, when an authenticated session is available for own-row RLS.
  if (data.user) {
    const { data: existingProfile, error: lookupError } = await client
      .from("profiles")
      .select("id")
      .eq("id", data.user.id)
      .maybeSingle();
    if (lookupError) throw lookupError;

    if (!existingProfile) {
      const metadata = data.user.user_metadata || {};
      const { error: insertError } = await client.from("profiles").insert({
        id: data.user.id,
        full_name: String(metadata.full_name || "").trim() || String(data.user.email || "").trim(),
        phone: String(metadata.phone || "").trim(),
        role: "customer",
      });
      if (insertError && insertError.code !== "23505") throw insertError;
    }
  }

  return data;
}

export async function signOut() {
  const client = requireSupabase();
  const { error } = await client.auth.signOut();
  if (error) throw error;
}

export async function getCurrentUserProfile() {
  const client = requireSupabase();
  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!authData.user) return null;

  const { data: profile, error: profileError } = await client
    .from("profiles")
    .select("id, full_name, phone, role")
    .eq("id", authData.user.id)
    .single();

  if (profileError) throw profileError;

  // Read the user's own provider application regardless of the current role.
  // A pending applicant remains a customer until a trusted admin provisions access.
  const { data: providerProfile, error: providerError } = await client
    .from("provider_profiles")
    .select("id, business_name, description, approval_status")
    .eq("user_id", authData.user.id)
    .maybeSingle();
  if (providerError) throw providerError;

  return { user: authData.user, profile, providerProfile };
}

export function onAuthStateChange(callback) {
  const client = requireSupabase();
  const { data } = client.auth.onAuthStateChange((event, session) => {
    callback({ event, session });
  });
  return () => data.subscription.unsubscribe();
}

/**
 * Send a password recovery email using the project's configured Supabase
 * Site URL / redirect allow-list. No password or secret is exposed to the UI.
 */
export async function requestPasswordReset(email) {
  const client = requireSupabase();
  const normalizedEmail = String(email || "").trim().toLowerCase();
  if (!normalizedEmail) {
    throw new Error("أدخل البريد الإلكتروني أولاً.");
  }
  const { error } = await client.auth.resetPasswordForEmail(normalizedEmail);
  if (error) throw error;
}


/**
 * Update the password after Supabase has established a PASSWORD_RECOVERY session.
 */
export async function updatePassword(password) {
  const client = requireSupabase();
  const normalizedPassword = String(password || "");
  if (normalizedPassword.length < 8) {
    throw new Error("يجب ألا تقل كلمة المرور عن 8 أحرف.");
  }
  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!userData.user) {
    throw new Error("انتهت صلاحية رابط الاستعادة. اطلب رابطاً جديداً من صفحة الدخول.");
  }
  const { error } = await client.auth.updateUser({ password: normalizedPassword });
  if (error) throw error;
}

/**
 * Submit one provider application. The client can only create a pending row
 * for the authenticated user; it cannot choose a role or approval status.
 */
export async function submitProviderApplication({ businessName, description }) {
  const client = requireSupabase();
  const normalizedName = String(businessName || "").trim();
  const normalizedDescription = String(description || "").trim();
  if (!normalizedName || !normalizedDescription) {
    throw new Error("اسم النشاط ووصف الخدمات مطلوبان.");
  }
  if (normalizedName.length > 120 || normalizedDescription.length > 1000) {
    throw new Error("تجاوزت البيانات الحد المسموح.");
  }

  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!authData.user) throw new Error("سجّل الدخول أولاً لتقديم طلب الانضمام.");

  const { data: existing, error: lookupError } = await client
    .from("provider_profiles")
    .select("id, business_name, description, approval_status")
    .eq("user_id", authData.user.id)
    .maybeSingle();
  if (lookupError) throw lookupError;
  if (existing) return existing;

  const { data, error } = await client
    .from("provider_profiles")
    .insert({
      user_id: authData.user.id,
      business_name: normalizedName,
      description: normalizedDescription,
      approval_status: "pending",
    })
    .select("id, business_name, description, approval_status")
    .single();
  if (error) throw error;
  return data;
}

/**
 * Admin-only queue. The database RLS policy remains the authority.
 */
export async function listProviderApplications() {
  const client = requireSupabase();
  const { data, error } = await client
    .from("provider_profiles")
    .select("id, user_id, business_name, description, approval_status")
    .eq("approval_status", "pending")
    .order("business_name", { ascending: true });
  if (error) throw error;
  return data || [];
}
