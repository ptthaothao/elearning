import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATHS = [
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/auth/confirm",
  "/design-demo", // TODO: xoá route demo này (và dòng public path này) sau khi review design system xong
];

// Trang chỉ dành cho khách (chưa đăng nhập) — user đã có session hợp lệ bấm
// vào thì đá về trang chủ thay vì cho xem lại form login/signup. Không đưa
// /forgot-password, /reset-password, /verify-email vào đây: session "recovery"
// sau verifyOtp(type: "recovery") cũng được getUser() coi là đã đăng nhập,
// chặn ở đây sẽ phá luôn flow đặt lại mật khẩu/xác nhận email.
const GUEST_ONLY_PATHS = ["/login", "/signup"];

// Next.js 16: file convention đổi tên từ middleware.ts -> proxy.ts, hàm
// export cũng đổi tên theo (xem node_modules/next/dist/docs/.../proxy.md).
export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      // Phải khớp cookieOptions với lib/supabase/server.ts, nếu không request
      // tiếp theo sẽ đọc nhầm cookie set bởi option khác (vd mất httpOnly).
      cookieOptions: {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
      },
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // getUser() (không phải getSession()) vì nó xác thực lại token với
  // Supabase Auth server thay vì chỉ đọc cookie — bắt buộc ở tầng guard.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isPublicPath = PUBLIC_PATHS.some((path) =>
    request.nextUrl.pathname.startsWith(path),
  );

  // S2-005/019/028 fix — route handler dưới /api/* (trừ /api/auth, đã loại ở
  // matcher) tự trả 401 JSON khi !user, nhưng trước đây proxy chặn ở đây
  // trước, redirect 307 sang /login (HTML) cho cả request gọi API — sai
  // contract với client không phải browser (mobile app, script gọi API).
  // Bỏ qua redirect cho /api/*, để lọt xuống route handler tự xử lý.
  const isApiPath = request.nextUrl.pathname.startsWith("/api/");

  if (!user && !isPublicPath && !isApiPath) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    return NextResponse.redirect(redirectUrl);
  }

  const isGuestOnlyPath = GUEST_ONLY_PATHS.some((path) =>
    request.nextUrl.pathname.startsWith(path),
  );

  if (user && isGuestOnlyPath) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/";
    return NextResponse.redirect(redirectUrl);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|api/auth|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
