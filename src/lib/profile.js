import { requireSupabase } from "./supabase.js";

const ALLOWED_ROLES = new Set(["customer", "provider", "admin", "deputy_admin"]);

/**
 * Read the signed-in user's profile from the protected profiles table.
 * The database RLS policy must restrict this row to auth.uid().
 * This read never assigns or upgrades a role.
 */
export async function getMyProfile() {
  const client = requireSupabase();
  const { data: authData, error: authError } = await client.auth.getUser();

  if (authError) throw authError;
  if (!authData?.user) return { profile: null, error: null };

  const { data, error } = await client
    .from("profiles")
    .select("id, full_name, role")
    .eq("id", authData.user.id)
    .single();

  if (error) throw error;

  if (!data || data.id !== authData.user.id || !ALLOWED_ROLES.has(data.role)) {
    throw new Error("تعذر التحقق من صلاحيات الحساب. يرجى مراجعة الإدارة.");
  }

  return {
    profile: {
      id: data.id,
      fullName: data.full_name || "",
      role: data.role,
    },
    error: null,
  };
}

export function isAdministrativeRole(role) {
  return role === "admin" || role === "deputy_admin";
}
