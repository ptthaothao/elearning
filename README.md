# Study Platform

MVP study platform cho học sinh Việt Nam — learning loop **Học → Luyện → Làm đề → Xem yếu → Ôn**.

Nguồn sự thật duy nhất về schema, công thức, API contract nằm ở:

- [`docs/design/study-platform-system-design.md`](docs/design/study-platform-system-design.md)
- [`docs/design/study-platform-recommendation-engine.md`](docs/design/study-platform-recommendation-engine.md)
- [`docs/plan/mvp-execution-plan.md`](docs/plan/mvp-execution-plan.md) — chia nhỏ theo sprint, đang triển khai

## Cấu trúc monorepo

```
apps/client/          Next.js 16 (App Router) — UI + route handler + proxy (auth guard)
packages/contracts/   Zod schema/type dùng chung (DTO)
packages/domain/      Domain service (curriculum, mastery, assessment, recommendation...)
supabase/migrations/  Migration SQL, chạy qua Supabase CLI
content/               File .md/.json nội dung khóa học, nạp qua scripts/seed-content.ts
scripts/               Seed script và tool vận hành khác
```

## Yêu cầu môi trường

- Node >= 20, pnpm 10.15.1 (`packageManager` đã khai trong `package.json` gốc)
- [Supabase CLI](https://supabase.com/docs/guides/cli) đã login (`supabase login`)

## Cài đặt

```bash
pnpm install
cp .env.example .env   # điền project ref/API key của Supabase project dev
```

Biến môi trường cần thiết (xem `.env.example`):

| Biến | Dùng cho |
|---|---|
| `DATABASE_URL` | App runtime — Supavisor pooler, port 6543 (transaction mode) |
| `DIRECT_URL` | Migration tool only — direct connection, port 5432 |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Client Supabase (RLS-bound) |
| `SUPABASE_SERVICE_ROLE_KEY` | Service-role client trong `packages/domain` (bypass RLS — seed script, batch job) |

## Chạy dự án

```bash
pnpm dev
```

Lệnh này chạy `turbo run dev` — hiện chỉ `apps/client` (Next.js) có gì để chạy, mở tại `http://localhost:3000`. Server chạy thẳng vào project Supabase trỏ trong `.env` (mặc định là project **dev** thật, không phải mock) — mọi signup/dữ liệu thao tác trên UI sẽ ghi thật vào đó.

Các trang đã có (Sprint 1):

| Path | Chức năng |
|---|---|
| `/signup` | Đăng ký — `learner_profile` tự tạo qua trigger DB |
| `/login` | Đăng nhập |
| `/onboarding` | Chọn cấp/lớp học → tạo `program_membership` |

Vào path khác khi chưa đăng nhập sẽ tự động redirect về `/login` (auth guard ở `apps/client/src/proxy.ts`).

## Lệnh thường dùng

```bash
pnpm dev                              # chạy apps/client (turbo run dev)
pnpm build                            # build toàn workspace
pnpm lint / pnpm typecheck / pnpm test
pnpm seed                             # nạp nội dung từ content/ vào Supabase (idempotent)

supabase link --project-ref <ref>     # trỏ CLI vào project dev/test
supabase db push --linked             # áp migration mới nhất
```

## Testing

- `packages/contracts`, `packages/domain`: Vitest, unit test thuần (không cần DB thật)
- Domain service liên quan mastery/assessment/recommendation review kỹ trước khi merge — xem quy tắc review trong lịch sử trao đổi của dự án, không lặp lại ở đây để tránh lệch tài liệu

## Lưu ý vận hành

- Không commit `.env*` (trừ `.env.example`) — đã chặn ở `.gitignore`.
- Content trong `content/` sửa tự do và chạy lại `pnpm seed` — script upsert theo `code`/`slug`, không tạo trùng.
- CI (`.github/workflows/`) cần secrets `VERCEL_TOKEN`/`VERCEL_ORG_ID`/`VERCEL_PROJECT_ID` (preview deploy) và `SUPABASE_ACCESS_TOKEN`/`SUPABASE_TEST_PROJECT_REF` (migration check) — thêm sau khi tạo GitHub repo + Vercel project.
