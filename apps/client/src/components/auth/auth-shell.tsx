import type { ReactNode } from "react";

interface AuthShellProps {
  icon: string;
  children: ReactNode;
}

// Card dùng chung cho login/signup/forgot-password/reset-password —
// phong cách Duolingo: bo tròn lớn, badge icon tròn màu brand nổi bật phía
// trên. KHÔNG dùng animation "fade in khi mount" qua prop initial/animate
// của framer-motion ở đây — đã test thực tế và bị treo ở trạng thái
// initial (opacity:0) trong môi trường React 19 + Turbopack hiện tại,
// khiến cả trang biến mất. Nếu sau này muốn thêm hiệu ứng mount, phải
// dùng hook `useAnimate` (đúng theo frontend-conventions.md) và test lại
// bằng browser thật trước khi merge, không dùng initial/animate trực tiếp.
export function AuthShell({ icon, children }: AuthShellProps) {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-4 py-12 md:px-6">
      <section className="w-full rounded-2xl bg-white p-6 shadow-[0_4px_0_0_rgba(0,0,0,0.06)] md:p-8">
        <div className="mb-2 flex justify-center">
          <span className="flex size-16 items-center justify-center rounded-full bg-brand/10 text-4xl">
            {icon}
          </span>
        </div>
        {children}
      </section>
    </main>
  );
}
