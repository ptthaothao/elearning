import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Dùng service_role key — bypass RLS, chỉ dùng ở server-side (seed script,
// route handler admin, hoặc service layer khác của packages/domain).
// KHÔNG import file này vào code chạy trên browser.
export function createServiceClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Thiếu NEXT_PUBLIC_SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY trong env",
    );
  }

  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
