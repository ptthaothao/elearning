import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// Client dùng trong Server Component / Route Handler / Server Action —
// đọc/ghi session qua cookie của request hiện tại (RLS áp dụng theo user).
// httpOnly: true — access/refresh token không còn đọc được qua
// document.cookie (chặn rủi ro XSS đánh cắp token). Vì vậy mọi thao tác auth
// (kể cả verifyOtp) đều phải đi qua Route Handler dùng client này, không có
// browser client nào đọc/ghi trực tiếp cookie session nữa.
export async function createSupabaseServerClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
      },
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

// @supabase/ssr's createServerClient() luôn ép flowType: "pkce" (không có
// cách override), nên signUp()/resetPasswordForEmail()/resend() luôn tạo
// thêm 1 cookie *-code-verifier mới mỗi lần gọi, dù app chỉ dùng verifyOtp()
// (nhập mã 6 số) chứ không bao giờ exchange PKCE code từ link. Gọi hàm này
// ngay sau các lệnh đó để dọn cookie thừa trước khi trả response.
export async function clearPkceVerifierCookies() {
  const cookieStore = await cookies();
  for (const cookie of cookieStore.getAll()) {
    if (cookie.name.includes("-code-verifier")) {
      cookieStore.delete(cookie.name);
    }
  }
}
