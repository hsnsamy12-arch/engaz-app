import { isSupabaseConfigured, requireSupabase, supabase } from "./supabase";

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

/**
 * Send a password-recovery email. Supabase redirects to the configured
 * project Site URL after the user follows the secure recovery link.
 */
export async function sendPasswordResetEmail({ email }) {
  const client = requireSupabase();
  const normalizedEmail = String(email || "").trim().toLowerCase();

  if (!normalizedEmail) {
    throw new Error("أدخل البريد الإلكتروني أولاً.");
  }

  const { error } = await client.auth.resetPasswordForEmail(normalizedEmail);
  if (error) throw error;
}

export async function updatePassword({ password }) {
  const client = requireSupabase();
  if (!password || String(password).length < 8) {
    throw new Error("يجب ألا تقل كلمة المرور الجديدة عن 8 أحرف.");
  }
  const { data, error } = await client.auth.updateUser({ password: String(password) });
  if (error) throw error;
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

  let providerProfile = null;
  if (profile.role === "provider") {
    const { data: providerData, error: providerError } = await client
      .from("provider_profiles")
      .select("id, business_name, approval_status")
      .eq("user_id", authData.user.id)
      .maybeSingle();
    if (providerError) throw providerError;
    providerProfile = providerData;
  }

  return { user: authData.user, profile, providerProfile };
}

export function onAuthStateChange(callback) {
  // The app also supports local-demo mode without Supabase environment values.
  // In that mode there is no remote auth listener to subscribe to.
  if (!isSupabaseConfigured || !supabase) return () => {};

  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    callback({ event, session });
  });
  return () => data.subscription.unsubscribe();
}
