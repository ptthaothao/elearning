import { getRequestConfig } from "next-intl/server";
import { defaultLocale } from "./config";

// MVP: chưa có language switcher, luôn dùng defaultLocale.
// Khi thêm 'en' sau này: đọc locale từ cookie/URL segment ở đây,
// không cần sửa lại chỗ khác.
export default getRequestConfig(async () => {
  const locale = defaultLocale;

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
