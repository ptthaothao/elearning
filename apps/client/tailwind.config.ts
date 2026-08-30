import type { Config } from "tailwindcss";

// Tailwind v4: nguồn sự thật cho design token (màu brand/success/error/
// streak/surface, font, border-radius) là block `@theme inline` trong
// src/app/globals.css — đó là cách v4 idiomatic để token thật sự sinh ra
// class Tailwind (bg-brand, font-display, rounded-lg...), đáng tin hơn
// so với merge qua theme.extend ở file JS này khi trộn với shadcn.
// File này giữ lại (theo yêu cầu) chỉ để khai content path.
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
};

export default config;
