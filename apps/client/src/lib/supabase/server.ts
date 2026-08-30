import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// Client dùng trong Server Component / Route Handler / Server Action —
// đọc/ghi session qua cookie của request hiện tại (RLS áp dụng theo user).
export async function createSupabaseServerClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // setAll gọi từ Server Component (không phải Route Handler/Action)
            // sẽ throw vì Server Component không được set cookie — bỏ qua vì
            // proxy.ts đã lo việc refresh session ở tầng request.
          }
        },
      },
    },
  );
}
