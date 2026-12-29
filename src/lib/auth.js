import { requireSupabase } from "./supabase.js";

export async function signInWithPassword(email, password) {
  const client = requireSupabase();
  return client.auth.signInWithPassword({
    email: String(email || "").trim(),
    password,
  });
}

export async function signUpWithPassword({ email, password, fullName }) {
  const client = requireSupabase();
  return client.auth.signUp({
    email: String(email || "").trim(),
    password,
    options: {
      data: {
        full_name: String(fullName || "").trim(),
      },
    },
  });
}

export async function signOut() {
  const client = requireSupabase();
  return client.auth.signOut();
}

export async function getCurrentSession() {
  const client = requireSupabase();
  return client.auth.getSession();
}

export async function requestPasswordReset(email, redirectTo) {
  const client = requireSupabase();
  return client.auth.resetPasswordForEmail(String(email || "").trim(), {
    redirectTo,
  });
}

export function subscribeToAuthChanges(callback) {
  const client = requireSupabase();
  const { data } = client.auth.onAuthStateChange(callback);
  return () => data.subscription.unsubscribe();
}
