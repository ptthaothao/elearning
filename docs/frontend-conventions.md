# Frontend Conventions — apps/client

## Definition of Done — áp dụng cho MỌI task từ giờ, không chỉ task đang làm

Một task chỉ được coi là "xong" khi đã tự kiểm tra theo đúng 2 nhánh dưới đây, tuỳ loại thay đổi. Đây không phải gợi ý — là điều kiện bắt buộc trước khi present diff.

### A. Feature có logic (domain service, hook xử lý data, error mapper, scoring, mastery...)

- Viết **Vitest unit test cùng lúc với code**, không viết sau, không để "task sau viết test bù".
- Test bắt buộc cover:
  - Happy path.
  - Ít nhất 1 edge case (input rỗng/null, giá trị biên, trường hợp lỗi...).
  - Nếu design doc có ví dụ số/case cụ thể (vd "điểm 7/10 → mastery level X") thì **bắt buộc dùng đúng số đó làm assertion**, không thay bằng số tự nghĩ ra.
- Rule này áp dụng từ đầu dự án — nhắc lại ở đây để không bị quên khi task dồn dập.

### B. Component/trang UI mới hoặc bị sửa

Sau khi code xong, **trước khi báo hoàn thành**, phải tự QA theo trình tự:

1. Chạy dev server, dùng browser tool **chụp screenshot thật** của trang/component vừa làm — không chỉ đọc lại code bằng mắt.
2. Đối chiếu ảnh chụp với checklist sau (dựa trên các rule ở phần "Layout & Spacing" và "Màu theo ngữ nghĩa" bên dưới):
   - Padding/spacing đúng scale đã định (`gap-4`/`gap-8`, `p-4`/`p-6`)?
   - Không có element nào chạm mép container?
   - Label mô tả (nếu có) đã xuống dòng riêng, không chung dòng với component thật?
   - Đúng font theo vai trò (`font-display`/Baloo 2 chỉ dùng cho heading/số liệu lớn)?
   - Đúng màu theo bảng token (không dùng `--success`/`--error` cho thứ không phải feedback đúng/sai tức thời)?
   - Chữ tiếng Việt có dấu hiển thị rõ, không vỡ font?
3. Nếu phát hiện lỗi ở bước 2, **tự sửa luôn rồi chụp lại kiểm tra lần nữa** — không báo "xong" khi còn lỗi tự nhìn thấy được qua ảnh chụp.
4. Chỉ sau khi tự QA pass (bước 2 không còn lỗi) mới present diff.

**Không áp dụng** Playwright/E2E test suite đầy đủ ở bước này — mục B chỉ là AI tự chụp/tự soát 1 lần trước khi báo xong, không phải viết test suite tự động chạy lại được. Quyết định "không E2E ở Phase 1" trong `system-design.md` (mục 6) vẫn giữ nguyên, không mâu thuẫn với rule này.

## Quy trình bắt buộc: tự đối chiếu trước khi báo xong

Trước khi báo một component/page đã xong, **tự đọc lại toàn bộ file này và đối chiếu từng rule** với code vừa viết — không dựa vào việc người review tự phát hiện lỗi qua ảnh chụp mỗi lần. Việc này áp dụng cho MỌI UI mới, không riêng trang demo (nơi rule D — Layout & Spacing — đã bị vi phạm lặp lại nhiều lần trước khi tự rà soát đúng cách).

## Design system

- Tailwind CSS v4 + shadcn/ui (`components.json`, style `base-nova`), cài trực tiếp trong `apps/client` (không tách `packages/ui` — chỉ 1 app dùng ở MVP).
- **Nguồn sự thật cho design token** (màu, font, border-radius) là block `@theme inline` trong `src/app/globals.css`, KHÔNG phải `tailwind.config.ts` — Tailwind v4 sinh utility class (`bg-brand`, `font-display`, `rounded-lg`...) từ CSS `@theme`, JS config chỉ giữ lại để khai `content` path.
- Màu: `--brand` (tím-chàm, nghiêm túc, trung tính tuổi tác) dùng cho nav/CTA/heading; `--success`/`--error` CHỈ dùng cho feedback đúng/sai, không dùng trang trí chỗ khác; `--streak` dành riêng cho gamification (XP, badge, streak).
- Font: `font-sans` (mặc định body) = Be Vietnam Pro; `font-display` = Baloo 2, dùng cho điểm số/streak counter/heading lớn. Cả 2 đã verify có subset `vietnamese` đầy đủ dấu (Google Fonts METADATA.pb).
- Border radius: `rounded-base` (8px), `rounded-lg` (12px), `rounded-xl` (16px), `rounded-full` (pill — streak counter, tag).

## CSS Cascade Layers — KHÔNG BAO GIỜ viết rule reset ngoài `@layer`

Bug thật đã xảy ra: `globals.css` từng có 1 rule sao chép nguyên từ template `create-next-app`:

```css
* {
  box-sizing: border-box;
  padding: 0;
  margin: 0;
}
```

Rule này nằm **ngoài mọi `@layer`**. Theo spec CSS Cascade Layers, **style không nằm trong layer nào luôn thắng style nằm trong bất kỳ layer nào, bất kể specificity hay thứ tự khai báo**. Tailwind v4 bọc TOÀN BỘ utility class trong `@layer utilities` — nên rule reset không-layer ở trên đã âm thầm đè `padding: 0`/`margin: 0` lên MỌI class `p-*`/`m-*`/`gap-*` trên toàn site, dù CSS sinh ra hoàn toàn đúng cú pháp và đúng giá trị (`.next build` lẫn dev server đều KHÔNG báo lỗi gì — bug chỉ thấy được khi render thật trên browser).

**Quy tắc**: mọi rule reset/global style viết tay trong `globals.css` — nếu không phải bọc trong `@layer base` — sẽ tự động có độ ưu tiên cao hơn TẤT CẢ utility class của Tailwind. Tailwind v4 preflight (`@import "tailwindcss"`) đã tự reset `box-sizing`/`margin`/`padding` đúng cách trong `@layer base` sẵn rồi — không cần viết lại. Nếu thật sự cần thêm global style tuỳ chỉnh, bọc trong `@layer base { ... }`, không viết rule trần ở top-level file.

**Cách phát hiện nếu nghi ngờ tái diễn**: utility class xuất hiện đúng trong HTML, CSS sinh ra đúng cú pháp/giá trị, `next build` không lỗi, nhưng browser render sai — kiểm tra ngay các rule top-level (không `@layer`) trong `globals.css` trước khi nghi ngờ Turbopack/cache/dev-server.

## Animation — Framer Motion

Không dùng GSAP hay lib animation thứ 2 — Framer Motion đủ cho toàn bộ MVP.

- **Component-level, gắn state**: dùng `animate`/`variants`/`AnimatePresence` — ví dụ đúng/sai quiz, progress bar, button press (`whileTap`), layout transition khi list đổi, node mở khóa trên skill map.
- **Orchestrated sequence, không gắn state trực tiếp**: dùng hook `useAnimate` để viết timeline — ví dụ màn hoàn thành lesson, celebration, streak milestone. Không cần lib riêng cho việc này.

**Bug thật đã gặp**: dùng trực tiếp prop `initial={{opacity:0,...}} animate={{opacity:1,...}}` trên `motion.section` để tạo hiệu ứng "fade in khi mount" (không gắn state) khiến element bị TREO VĨNH VIỄN ở trạng thái `initial` (ẩn hoàn toàn, cả trang trắng) trong môi trường React 19 + Next.js 16 (Turbopack) + framer-motion 13 hiện tại của project — HTML server-render đúng, không có lỗi build/typecheck nào, chỉ thấy được khi mở bằng browser thật. Đây chính xác là trường hợp rule ở trên đã cảnh báo ("orchestrated, không gắn state" → phải dùng `useAnimate`) — dùng nhầm `initial`/`animate` trực tiếp là nguyên nhân. Nếu cần hiệu ứng mount, dùng `useAnimate` và **bắt buộc verify bằng browser thật** (không chỉ build pass) trước khi merge.

## Layout & Spacing — bắt buộc cho MỌI page/component, không riêng trang demo

Phát hiện khi review trang demo design token (nội dung tràn mép trái viewport, sai màu progress bar, spacing tuỳ hứng) — chốt thành quy chuẩn:

1. **Container chuẩn cho page**: bọc nội dung trong `max-w-2xl mx-auto px-4 md:px-6` (đổi `max-w-*` theo nội dung từng trang, nhưng luôn giữ `mx-auto` + padding ngang responsive) — không bao giờ để component chạm thẳng mép viewport.
2. **Card chuẩn**: `rounded-xl bg-white p-4 md:p-6 w-full` — dùng đồng nhất cho mọi khối nội dung dạng card, không tự chế kích thước padding/radius riêng từng chỗ.
3. **Spacing 2 cấp cố định**: `gap-4` giữa các element cùng 1 nhóm (vd icon + label, button + mô tả), `gap-8` giữa các section độc lập. Không dùng giá trị gap tuỳ ý khác ở giữa (vd `gap-5`, `gap-6`) trừ khi có lý do cụ thể ghi rõ trong code.
4. **Label mô tả tách dòng riêng**: mọi chú thích/mô tả đi kèm component thật (vd tên variant, đơn vị, ghi chú trạng thái) phải xuống dòng dưới bằng class `text-muted-foreground text-xs`, KHÔNG đặt chung dòng/chung cụm với component nó mô tả — tránh lẫn lộn nội dung thật (dữ liệu hiển thị cho learner) với chú thích kỹ thuật (dev/reviewer).

## Màu theo ngữ nghĩa — không suy diễn theo cảm tính

`--success`/`--error` CHỈ dùng cho feedback tức thời của MỘT hành động vừa xảy ra (trả lời đúng/sai một câu hỏi) — không dùng cho trạng thái tiến độ liên tục (progress/mastery bar, streak, phần trăm hoàn thành). Progress/mastery dùng `--brand`. Lý do: nhầm 2 khái niệm này khiến learner đọc sai tín hiệu — thanh mastery màu xanh lá trông giống "đã đúng/đã xong" trong khi thực chất chỉ đang thể hiện mức độ thành thạo hiện tại (có thể vẫn thấp).

## Trang demo

`src/app/design-demo/page.tsx` — trang tạm để verify token/font/animation, đã thêm vào `PUBLIC_PATHS` trong `proxy.ts` để xem không cần đăng nhập. **Xoá route này (và dòng public path tương ứng) sau khi không còn cần review design system nữa.**

## Styling — tách trùng lặp bằng component, không bằng @apply

Mặc định KHÔNG dùng `@apply` để gom style trùng lặp. Trùng lặp style thì tách React component (đặt trong `components/`), không tách CSS class.

`@apply` chỉ dùng cho đúng 2 trường hợp:

- Style cho nội dung HTML động, không tự viết tay — ví dụ class `prose` áp cho theory block render từ `jsonb` (nội dung do CMS/DB trả về, không phải JSX mình viết).
- Base reset trong `globals.css`, bên trong `@layer base`.

Inline style (`style={{}}`) được phép dùng khi giá trị là số động tính từ prop/state mà class Tailwind không biểu diễn được — ví dụ chiều rộng progress bar theo phần trăm. Đây **không phải ngoại lệ tạm chấp nhận**, mà là cách dùng đúng cho trường hợp này.

## Component — ngưỡng tách và cấu trúc 2 tầng

- Dùng ở **≥ 2 chỗ khác nhau** → bắt buộc tách component riêng.
- Dùng ở **1 chỗ** → để nguyên trong page, không tách sớm.

Cấu trúc 2 tầng:

- `components/ui/` — component gốc shadcn, không tự sửa logic bên trong (chỉ style qua props/class do shadcn hỗ trợ).
- `components/` — component tự viết, compose từ `components/ui/`.

## Cấu trúc `lib/`

| Path | Nội dung |
|---|---|
| `lib/utils.ts` | Helper `cn()`, hàm format số/ngày dùng chung |
| `lib/constants/` | CHỈ constant thuần UI (màu/icon theo label...). KHÔNG chứa ngưỡng nghiệp vụ (mastery threshold, difficulty weight...) — các giá trị này backend đã tính sẵn và trả qua field `label` trong API (xem system-design mục 5.4). FE chỉ hiển thị theo `label`, không tự tính lại để tránh lệch giá trị giữa FE/BE khi backend đổi ngưỡng. |
| `lib/hooks/` | Custom hook dùng chung |
