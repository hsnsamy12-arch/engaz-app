import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    })
  : null;

/**
 * Fail closed when deployment configuration is missing.
 * Never replace this with a service-role key in browser code.
 */
export function requireSupabase() {
  if (!supabase) {
    throw new Error(
      "لم يتم إعداد اتصال إنجاز بقاعدة البيانات. تحقق من VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY."
    );
  }

  return supabase;
}
