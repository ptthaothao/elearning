import type { Metadata } from "next";
import { Be_Vietnam_Pro, Baloo_2 } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import "./globals.css";

// Body/UI — subset "vietnamese" đã verify có đủ dấu (METADATA.pb Google Fonts)
const beVietnamPro = Be_Vietnam_Pro({
  variable: "--font-be-vietnam-pro",
  subsets: ["vietnamese", "latin"],
  weight: ["400", "500", "600", "700"],
});

// Display (điểm số, streak counter, heading lớn) — subset "vietnamese" đã verify
const baloo2 = Baloo_2({
  variable: "--font-baloo-2",
  subsets: ["vietnamese", "latin"],
  weight: ["500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Study Platform",
  description: "Học → Luyện → Làm đề → Xem yếu → Ôn",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${beVietnamPro.variable} ${baloo2.variable}`}>
      <body suppressHydrationWarning>
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
