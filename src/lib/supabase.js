import { createClient } from "@supabase/supabase-js";

// These are public client-side values. Database access must be protected by RLS.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: window.localStorage,
      },
    })
  : null;

/**
 * Return a configured Supabase client or fail with an actionable message.
 * Call this from features that require a real backend; do not silently
 * substitute local demo data for authenticated or financial operations.
 */
export function requireSupabase() {
  if (!supabase) {
    throw new Error(
      "Supabase غير مهيأ. أضف VITE_SUPABASE_URL وVITE_SUPABASE_ANON_KEY إلى إعدادات البيئة ثم أعد البناء."
    );
  }
  return supabase;
}
