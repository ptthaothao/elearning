# MVP Execution Plan — Study Platform

> Sinh ra từ `docs/design/study-platform-system-design.md` (mục 8, 6 sprint) và `docs/design/study-platform-recommendation-engine.md`. Chẻ nhỏ tới granularity 1-2 ngày/người, gắn track Backend (BE) / Frontend (FE), dependency, và effort ước lượng thô (KHÔNG phải cam kết).
>
> **Phạm vi**: chỉ Phase 0-1 (foundation + MVP) như đã chốt. Không có: goal-setting (`learning_goal`, rule R5 — tắt), mastery decay job, admin CMS UI, AI essay grading.

---

## 1. Overview

**Mục tiêu**: launch closed beta sớm nhất với learning loop hoàn chỉnh **Học → Luyện → Làm đề → Xem yếu → Ôn**, không phải full feature.

### Chia team theo 2 track cố định (không chia theo người, vì role chưa chốt)

- **Backend (BE)**: migration/schema, domain service (`packages/domain`), API route, cron/batch job.
- **Frontend (FE)**: UI component, integration với API, state/UX.

| Team size | Đề xuất split | Ghi chú |
|---|---|---|
| 2 người | 1 BE + 1 FE xuyên suốt | FE sẽ block theo BE ở gần như mỗi sprint (xem rủi ro lịch trình cuối file) — giảm bằng cách chốt `packages/contracts` (DTO/Zod schema) sớm để FE code trước cả khi API thật xong |
| 3 người | 2 BE + 1 FE | Hợp lý nhất theo tỉ lệ effort thực tế (BE ~70% tổng effort — xem bên dưới), FE là track nhẹ hơn nhưng vẫn nghẽn theo BE ở Sprint 3-5 |
| 4 người | 2 BE + 2 FE | FE dư tải nếu chia đều — cân nhắc điều 1 FE hỗ trợ BE ở việc viết test/seed content thay vì để rảnh |

### Tổng effort ước lượng theo track (cộng từ bảng task bên dưới)

| Track | Tổng effort (ngày-người) |
|---|---|
| Backend | ~51 |
| Frontend | ~21 |
| **Tổng** | **~72** |

*(Cập nhật sau khi chốt chi tiết mistake bank/recommendation ở mục 8 — tăng nhẹ so với bản đầu do thêm hook auto-ghi mistake bank ở Sprint 3-4, RLS + dedupe logic ở Sprint 5.)*

BE nặng hơn hẳn (~70% tổng effort) vì mastery calculation, assessment transaction, và rule engine đều là logic thuần backend với yêu cầu test kỹ.

### Timeline tự tính (giả định 6h hiệu quả/ngày/người, buffer +20% cho review/integration/bug — KHÔNG phải cam kết)

| Team | BE effort/người (×1.2 buffer) | FE effort/người (×1.2 buffer) | Timeline ước lượng |
|---|---|---|---|
| 2 người (1BE+1FE) | 51 × 1.2 ≈ 61 ngày | 21 × 1.2 ≈ 25 ngày, nhưng bị gate theo BE | **~12-13 tuần** (critical path = BE, FE overlap được một phần) |
| 3 người (2BE+1FE) | 25.5 × 1.2 ≈ 31 ngày | 25 ngày, gate theo BE ít hơn (2 BE ra API nhanh hơn) | **~7-8 tuần** |
| 4 người (2BE+2FE) | 31 ngày | 10.5 × 1.2 ≈ 13 ngày, dư tải | **~6-7 tuần** (bottleneck vẫn là BE, không phải FE) |

Con số trên chỉ để lên kế hoạch thô — sai số thực tế dễ ±30% với đội mới ráp lần đầu, đặc biệt ở Sprint 3-4 (rủi ro kỹ thuật cao nhất).

---

## 2. Sprint 1 — Foundation

*(bao gồm task setup monorepo — "Sprint 0" theo system-design mục 8 — là task đầu tiên)*

| # | Task | Track | Depends on | Effort | Ghi chú |
|---|---|---|---|---|---|
| 1 | Setup pnpm workspace + Turborepo: `apps/client` rỗng, `packages/domain` rỗng, `packages/contracts` rỗng | BE | — | 0.5d | Làm trước tất cả, chặn mọi task khác |
| 2 | `packages/contracts`: định nghĩa Zod schema/type cho `learner_profile`, course/module/lesson DTO | BE | 1 | 0.5d | Làm sớm nhất có thể (ngay sau task 1) để FE có contract mock, không phải chờ API thật |
| 3 | Tạo Supabase project (dev + test riêng biệt), cấu hình `DATABASE_URL` (Supavisor 6543) / `DIRECT_URL` (5432), GitHub Actions skeleton (lint + typecheck + vitest + preview deploy) | BE | 1 | 1d | |
| 4 | Migration mục 2.1: `education_level`, `learning_program`, `learner_profile`, `program_membership` + RLS policies | BE | 3 | 1d | |
| 5 | Migration mục 2.2: `course`, `module`, `lesson`, `lesson_block` + RLS (published-only read cho learner) | BE | 4 | 1d | Song song với task 6 nếu có 2 BE dev |
| 6 | Supabase Auth integration: signup/login route, middleware auth guard, tự tạo `learner_profile` khi signup | BE | 3 | 1.5d | Song song với task 4-5 |
| 7 | Seed script khung `scripts/seed-content.ts`: đọc file .md/.json, validate cấu trúc, upsert qua `packages/domain` (idempotent theo code/slug) — chỉ khung, domain logic đầy đủ hơn ở Sprint 2 | BE | 5 | 1d | Quyết định mục 7.5 system-design: KHÔNG có UI admin |
| 8 | CI: migration check (`supabase db diff`) chạy khi merge vào main | BE | 3 | 0.5d | |
| 9 | Auth UI: trang signup/login, xử lý session | FE | 2, 6 | 1d | Có thể bắt đầu code UI ngay sau task 2 (mock contract), wiring API thật sau khi 6 xong |
| 10 | Onboarding UI: chọn `education_level`, tạo `learner_profile` + `program_membership` | FE | 9 | 1d | |

**BE Sprint 1 ≈ 7.0 ngày · FE Sprint 1 ≈ 2.0 ngày**

---

## 3. Sprint 2 — Content & Lesson Reader

| # | Task | Track | Depends on | Effort | Ghi chú |
|---|---|---|---|---|---|
| 1 | Migration: `lesson_progress` table (mục 2.6, phần liên quan lesson) + RLS | BE | Sprint1 #5 | 0.5d | Tách riêng khỏi phần mastery của mục 2.6 (làm ở Sprint 3) |
| 2 | `curriculum.ts` domain service: `getCourseTree(courseId)`, `getLessonById` — **DTO map loại bỏ `is_correct` trước khi trả** (mục 5.1) | BE | Sprint1 #5 | 1.5d | |
| 3 | API `GET /api/courses/:id` (course → module → lesson tree, chỉ published) | BE | 2 | 0.5d | |
| 4 | API `GET /api/lessons/:id` (trả `blocks`, ẩn `is_correct` — mục 5.1) | BE | 2 | 1d | Xem checklist rủi ro #5 mục 9 system-design — kiểm tra kỹ response thật sự không có field này, không chỉ tin tưởng code |
| 5 | API `POST /api/lessons/:id/progress` (đổi trạng thái `not_started`/`in_progress`/`completed`) | BE | 1, 4 | 0.5d | |
| 6 | Soạn 2-3 lesson mẫu (.md) + chạy seed script để có data thật cho FE dev | BE | Sprint1 #7 | 1d | Có thể làm sớm song song ngay khi Sprint 1 task 7 xong |
| 7 | Course overview page: danh sách module/lesson, chỉ báo tiến độ | FE | 3 | 1d | |
| 8 | Lesson reader component: render từng `lesson_block` theo `block_type` (theory/example/formula/note/demo/mini_quiz/practice_ref) | FE | 4 | 2d | Task FE lớn nhất sprint này — nhiều block type khác nhau |
| 9 | Formula rendering (LaTeX, dùng KaTeX/MathJax) | FE | 8 | 0.5d | Tách riêng vì phụ thuộc lib riêng, có thể làm song song bởi người khác |
| 10 | Mini-quiz block trong lesson reader — UI đặt chỗ, wiring API attempt thật sẽ làm ở Sprint 3 | FE | 8 | 0.5d | |
| 11 | Progress tracking integration: gọi `POST progress` khi learner cuộn hết/hoàn thành lesson | FE | 5, 8 | 0.5d | |

**BE Sprint 2 ≈ 5.0 ngày · FE Sprint 2 ≈ 4.5 ngày**

---

## 4. Sprint 3 — Question Bank & Practice + Mastery Calculation

| # | Task | Track | Depends on | Effort | Ghi chú |
|---|---|---|---|---|---|
| 1 | Migration mục 2.4: `question`, `question_option` + RLS, index published | BE | Sprint1 #5 | 1d | |
| 2 | Migration mục 2.3: `skill`, `lesson_skill`, `question_skill` (N-N, có `weight`) | BE | 1 | 1d | Song song với task 1 nếu 2 BE dev |
| 3 | Migration mục 2.6 (phần còn lại): `user_question_attempt`, `user_skill_mastery` + RLS + `idx_mastery_weak` | BE | 2 | 0.5d | |
| 4 | **`mastery.ts` domain service** — công thức EMA α=0.25 có trọng số độ khó (`difficulty_weight`), `α_effective = clamp(0.25 × effective_weight, 0.05, 0.4)`, đọc `old_mastery` bằng `SELECT ... FOR UPDATE` trong transaction (chống race condition mục 3.3) | BE | 3 | 1.5d | 🔴 **CẦN REVIEW KỸ TRƯỚC KHI MERGE** — công thức khó sửa sau, ảnh hưởng toàn bộ recommendation engine (Sprint 5) |
| 5 | **`mastery.test.ts`** — unit test dùng đúng ví dụ số mục 3.2 (Q1: mastery 0.5→0.625; Q2: 0.625→0.503), edge case `total_attempts=0`, multi-skill weight thấp | BE | 4 | 1d | 🔴 **CẦN REVIEW KỸ TRƯỚC KHI MERGE** — test case đã có số tính tay sẵn, không có lý do để sai |
| 6 | `question.ts` domain service: lấy câu hỏi để làm (strip `is_correct`), chấm 1 câu (so với `is_correct` đọc từ DB, không tin client) | BE | 1 | 1d | |
| 7 | API `POST /api/questions/:id/attempt` (mục 5.2) — trả `isCorrect`, `correctOptionIds`, `explanation`, `updatedMastery` | BE | 4, 6 | 1d | 🔴 **review kỹ phần gọi `mastery.update()` trong transaction cùng lúc ghi `user_question_attempt`** |
| 8 | `packages/contracts`: DTO cho question/option/attempt request-response | BE | Sprint1 #2 | 0.5d | Làm sớm để FE mock trước |
| 9 | Migration `mistake_bank_review` (`learner_id`, `question_id`, `source_attempt_id`, `status` pending/reviewed, `added_at`, `reviewed_at`) + `unique(learner_id, question_id)` + `idx_mistake_bank_pending` | BE | 1 | 0.5d | Schema đã chốt (xem mục 8 #6) — 1 câu chỉ có 1 row, sai lại thì reset về `pending` |
| 10 | Hook auto-upsert `mistake_bank_review` khi `is_correct=false` trong `question.ts` (chấm câu practice) — `on conflict (learner_id, question_id) do update set status='pending', added_at=now()` | BE | 9, 6 | 0.4d | Tự động, không cần learner bấm nút "thêm vào mistake bank". Phần hook cho assessment submit làm ở Sprint 4 (vì `assessment.ts` chưa tồn tại) |
| 11 | Practice mode UI: hiển thị câu hỏi, chọn đáp án, submit, hiển thị đúng/sai + giải thích | FE | 8, 7 | 1.5d | |
| 12 | Mastery display component (label `weak`/`developing`/`strong`/`insufficient_data` theo ngưỡng mục 5.4) | FE | 8 | 1d | |
| 13 | Wiring mini-quiz trong lesson reader (Sprint 2 #10) vào API attempt thật | FE | 7, Sprint2 #10 | 0.5d | |

**BE Sprint 3 ≈ 8.4 ngày · FE Sprint 3 ≈ 3.0 ngày**

---

## 5. Sprint 4 — Assessment

| # | Task | Track | Depends on | Effort | Ghi chú |
|---|---|---|---|---|---|
| 1 | Migration mục 2.5: `assessment`, `assessment_question` + RLS (published read) | BE | Sprint3 #1 | 1d | |
| 2 | Migration mục 2.5: `assessment_attempt`, `assessment_answer` + RLS + unique index `uq_attempt_in_progress` | BE | 1 | 1d | |
| 3 | `assessment.ts` — `startAttempt` (chặn mở 2 attempt cùng lúc), `getAttemptForTaking` (strip `is_correct`) | BE | 2 | 1d | |
| 4 | **`assessment.ts` — `submitAttempt` full transaction** (mục 4.1): `SELECT...FOR UPDATE`, kiểm tra `status`(404/409), kiểm tra thời gian + `GRACE_SECONDS`, chấm từng câu server-side, tính `score`, ghi `user_question_attempt` + gọi `mastery.update()` cùng transaction | BE | 3, Sprint3 #4 | 2d | 🔴 **CẦN REVIEW KỸ TRƯỚC KHI MERGE** — rủi ro kỹ thuật hàng đầu (mục 9 #1, #4): rollback path đầy đủ, chống gian lận thời gian bắt buộc server-side |
| 5 | **`assessment.test.ts`** — test rollback (404 not found, 409 đã submit), race condition auto-submit trùng lúc user bấm nộp tay (mục 4.2, bắn 2 request song song trong test) | BE | 4 | 1.5d | 🔴 **CẦN REVIEW KỸ TRƯỚC KHI MERGE** |
| 6 | API `POST /api/attempts/:id/submit` + `GET /api/attempts/:id/result` (client gọi khi nhận 409) | BE | 4 | 1d | |
| 7 | API `POST /api/assessments/:id/start` | BE | 3 | 0.5d | |
| 8 | Chỗ gọi `recommendation.generate(learnerId)` sau commit, ngoài transaction chính (mục 4.1 bước 9) — chỉ tạo hàm rỗng/stub, implement thật ở Sprint 5 | BE | 6 | 0.5d | |
| 9 | Hook auto-upsert `mistake_bank_review` khi chấm từng câu trong `submitAttempt` (cùng logic upsert như Sprint 3 #10, áp cho nguồn `assessment`) | BE | 4, Sprint3 #9 | 0.3d | Cùng bảng, khác nguồn gọi — không đổi schema |
| 10 | Assessment taking UI: danh sách câu hỏi, chọn đáp án, đánh dấu (flag) câu, đếm ngược thời gian | FE | 7, Sprint3 #8 | 2d | |
| 11 | Auto-submit khi hết giờ (client-side timer) + xử lý response 409 bằng cách gọi `GET result` thay vì báo lỗi cho user (mục 4.2) | FE | 10, 6 | 1d | |
| 12 | Kết quả bài thi UI: điểm số, breakdown theo skill (mục 5.3) | FE | 6 | 1d | |

**BE Sprint 4 ≈ 8.8 ngày · FE Sprint 4 ≈ 4.0 ngày**

---

## 6. Sprint 5 — Weak Skill + Recommendation Rule-based

*(Mistake Bank schema + hook ghi dữ liệu đã chuyển sang Sprint 3/4 — cần ghi ngay từ attempt đầu tiên, không đợi tới sprint này. Sprint 5 giờ chỉ còn phần đọc/hiển thị mistake bank + toàn bộ recommendation engine.)*

Tách 2 giai đoạn để review rule engine không bị dồn cuối sprint:

### 5a — Nền tảng (ít rủi ro, có thể làm sớm song song Sprint 4)

| # | Task | Track | Depends on | Effort | Ghi chú |
|---|---|---|---|---|---|
| 1 | Migration bảng gốc `recommendation` (`id`, `learner_id`, `type`, `ref_id`, `reason`, `status`, `created_at`) + `ALTER TABLE` thêm `priority_score`, `rule_code`, `expires_at` (mục 5 recommendation-engine) + `idx_reco_learner_status` + `uq_reco_learner_ref_pending unique(learner_id, type, ref_id) where status='pending'` | BE | — | 1d | Schema đã chốt (xem mục 8 #6). Unique index này CHÍNH LÀ cơ chế dedupe — R6 (inactivity) sẽ tự khớp lại row cũ mỗi đêm thay vì tạo mới, không cần logic riêng |
| 2 | Migration `recommendation_rule_config` (seed 9 row, `R5` set `is_active=false`), `mastery_history` + index | BE | 1 | 0.5d | R5 tồn tại trong config chỉ để bật lại dễ ở Phase 2, KHÔNG implement logic |
| 3 | RLS cho `recommendation`: learner chỉ `SELECT` own row; **KHÔNG cho `INSERT`/`UPDATE` trực tiếp từ client** (kể cả dismiss) — mọi thay đổi status đi qua API/service layer | BE | 1 | 0.3d | Quyết định: chặn UPDATE hoàn toàn thay vì cho phép learner tự set `status='dismissed'` qua RLS — an toàn hơn nếu sau này thêm cột nhạy cảm, tránh learner tự sửa `status='completed'` giả |
| 4 | Hook ghi `mastery_history`: mỗi lần `mastery.update()` chạy, insert 1 row (sửa `mastery.ts` đã merge ở Sprint 3) | BE | 2, Sprint3 #4 | 0.5d | 🔴 review kỹ vì sửa lại code mastery đã qua review — không đổi công thức, chỉ thêm side-effect ghi log |
| 5 | Context builder `buildLearnerContext()`: mastery, `recentWrongBySkill` (R1), `stalledLessons` (R3), `lastActivityAt` (R6), `mistakeBankCount` (R7, đọc từ `mistake_bank_review` đã có data từ Sprint 3-4), `recentMasteryDrops` (R8) — **KHÔNG có `activeGoals`** vì R5 đã tắt | BE | 4, Sprint3 #9 | 1.5d | |
| 6 | API `GET /api/me/mastery?courseId=` (mục 5.4, logic gán `label`) | BE | Sprint3 #3 | 1d | |
| 7 | Mistake Bank UI: danh sách câu sai `status='pending'`, nút "Đã ôn" → gọi API set `status='reviewed'` | FE | Sprint3 #9 (đã có data) | 1d | Không cần đợi rule engine — đọc thẳng `mistake_bank_review` |
| 8 | Weak Skill dashboard: danh sách skill theo `label` (weak/developing/strong) | FE | 6 | 1d | |

**5a: BE ≈ 4.3 ngày · FE ≈ 2.0 ngày**

### 5b — Rule Engine & Scoring (rủi ro cao, làm sau khi 5a merge, review riêng)

| # | Task | Track | Depends on | Effort | Ghi chú |
|---|---|---|---|---|---|
| 1 | **8 rule function (R1, R2, R3, R4, R6, R7, R8, R9)** — mỗi rule 1 pure function, input context + `priority_base`, output candidates | BE | 5a #5 | 2d | 🔴 **CẦN REVIEW KỸ TRƯỚC KHI MERGE** — ảnh hưởng trực tiếp nội dung learner thấy mỗi ngày trên dashboard |
| 2 | Fallback `fallbackContinueLearning()` khi không rule nào fire (edge case mục 3 recommendation-engine) | BE | 1 | 0.5d | |
| 3 | **Scoring function**: `priority_base + recency_boost − repetition_penalty` (mục 4 recommendation-engine, **KHÔNG có `goal_alignment_bonus`**) + `dedupeAgainstExisting` theo key `(learner_id, type, ref_id)` — nếu trùng key với row `pending` đã có, giữ candidate có `final_score` cao hơn; nếu candidate mới thắng thì **update row cũ** (giữ nguyên `id`, cộng dồn `dismiss_count` để không mất lịch sử dismiss) thay vì insert mới | BE | 1 | 1.2d | 🔴 **CẦN REVIEW KỸ TRƯỚC KHI MERGE** — logic dedupe/upsert dễ sai, cần test kỹ trường hợp R1+R2 cùng fire trên 1 skill (chỉ giữ 1 candidate, `reason` theo rule thắng) |
| 4 | `generateRecommendations()` orchestration + `persistRecommendations` — `upsert` theo `uq_reco_learner_ref_pending` (5a #1), lấy top 3 | BE | 2, 3 | 1d | ⚠️ Lưu ý cú pháp: vì index là **partial** (`where status='pending'`), câu lệnh bắt buộc phải là `ON CONFLICT (learner_id, type, ref_id) WHERE status='pending' DO UPDATE ...` — viết `ON CONFLICT (learner_id, type, ref_id) DO UPDATE` suông (thiếu mệnh đề `WHERE` khớp với index) sẽ bị Postgres báo lỗi "no unique or exclusion constraint matching the ON CONFLICT specification". Lỗi cú pháp rất dễ gặp lần đầu dùng partial unique index cho upsert |
| 5 | Unit test: R1, R2, R3 (rule dùng nhiều nhất), scoring function (dựng lại đúng ví dụ Candidate 1/2/3 mục 4, assert `final_score`), fallback case, dedupe case (R1+R2 cùng skill → 1 candidate còn lại) | BE | 4 | 1.5d | 🔴 **CẦN REVIEW KỸ TRƯỚC KHI MERGE** |
| 6 | API `GET /api/me/recommendations`; `POST /api/recommendations/:id/dismiss` (luôn qua service layer — client không tự UPDATE theo RLS 5a #3); wiring `status='clicked'`/`'completed'` khi learner hoàn thành hoạt động được recommend | BE | 4 | 1d | |
| 7 | Nightly batch job (Supabase Cron, 2h sáng): recompute cho learner active 7 ngày qua (bắt R6, R8 — không có event trigger tự nhiên), cleanup `pending` quá `expires_at` → `dismissed` | BE | 4 | 1d | KHÔNG bao gồm mastery decay (đã loại khỏi MVP hoàn toàn) |
| 8 | Recommendation cards trên dashboard (UI Presentation Spec mục 7 recommendation-engine): màu theo priority, nút "Ôn ngay"/"Bỏ qua" | FE | 6 | 1.5d | |
| 9 | Text template mapping `rule_code` → câu tiếng Việt (`wrong_streak`, `low_mastery`, `regression`... — **KHÔNG có `goal_deadline`** vì R5 tắt) | FE | 8 | 0.5d | |

**5b: BE ≈ 8.2 ngày · FE ≈ 2.0 ngày**

**Tổng Sprint 5 (5a+5b): BE ≈ 12.5 ngày · FE ≈ 4.0 ngày**

> 5a không phụ thuộc assessment (Sprint 4) xong — có thể bắt đầu song song ngay khi Sprint 3 merge, giúp rút ngắn critical path nếu team đủ người tách ra làm song song. 5b bắt buộc chờ 5a merge và nên có review checkpoint riêng trước khi ghép vào 5a, thay vì review dồn 1 lần cuối sprint.

---

## 7. Sprint 6 — Polish & Closed Beta

| # | Task | Track | Depends on | Effort | Ghi chú |
|---|---|---|---|---|---|
| 1 | Perf check: đo p95 API GET (mục tiêu <500ms) và submit assessment (<1.5s) theo NFR mục 7 system-design, tối ưu query/index nếu vượt | BE | Toàn bộ API Sprint 2-5 | 1d | |
| 2 | Soạn nội dung thật đầy đủ: ~10-15 lesson, 100-150 câu hỏi, 3-5 đề thi (Toán 12) theo format seed script, chạy seed vào project thật | BE | Sprint1 #7 | 2-3d | Có thể bắt đầu sớm song song từ Sprint 2 nếu có người rảnh — không cần chờ tới Sprint 6 |
| 3 | Backup verify: xác nhận Supabase daily backup bật, thử restore 1 lần trên project test | BE | — | 0.5d | |
| 4 | Rate limit/abuse check cơ bản cho API attempt (tránh spam làm sai lệch mastery) | BE | — | 0.5d | Có thể cắt nếu thiếu thời gian — không critical cho closed beta quy mô nhỏ (50-100 learner) |
| 5 | Responsive check + empty state cho mọi list (chưa có recommendation, chưa có mastery data, mistake bank rỗng...) | FE | Toàn bộ UI Sprint 2-5 | 1d | |
| 6 | Polish onboarding, chuẩn hóa thông báo lỗi tiếng Việt cho 404/409/network error | FE | — | 1d | |
| 7 | Bug bash nội bộ team — dogfood toàn bộ learning loop Học→Luyện→Làm đề→Xem yếu→Ôn từ đầu đến cuối | BE+FE | Toàn bộ task trên | 1-2d | Làm cùng lúc cả team, không phải 1 người |
| 8 | Fix bug phát hiện từ bug bash | BE | 7 | 1-2d (buffer) | |
| 9 | Tạo tài khoản closed beta learner đầu tiên, invite thủ công (không cần build UI invite) | BE | Sprint1 #6 | 0.5d | |

**BE Sprint 6 ≈ 6.5-8.5 ngày (tùy buffer bug fix) · FE Sprint 6 ≈ 2.0 ngày + phần bug bash chung**

---

## 8. Quyết định kỹ thuật cần chốt trước khi code

Gộp từ mục 9 system-design + phát hiện thêm khi lên plan chi tiết:

1. **Công thức mastery** (mục 3 system-design) — chốt trước Sprint 3. Đã có ví dụ tính tay sẵn để làm test case đầu tiên.
2. **Skill scope theo `course_id`**, không global — giữ nguyên xuyên suốt, không đổi giữa chừng.
3. **Grading essay để Phase 4** (AI) — MVP chỉ `single_choice`/`multi_choice`/`numeric`.
4. **Chống gian lận thời gian** (mục 4.1 bước 3) — validate server-side bắt buộc từ Sprint 4, không tin bất kỳ giá trị thời gian nào từ client.
5. **`is_correct` không bao giờ lộ ra client trước khi nộp bài** — discipline ở tầng DTO (`curriculum.ts`, `question.ts`), review kỹ mỗi lần có endpoint mới trả câu hỏi.
6. **Đã chốt** (trước đó là gap phát hiện khi lên plan — schema `recommendation`/`mistake_bank_review` không có trong 2 file design gốc):
   - `mistake_bank_review`: **tự động thêm mọi câu sai vào mistake bank** ngay khi chấm (practice ở Sprint 3, assessment ở Sprint 4), không cần learner bấm nút thêm. Learner chỉ hành động ở bước *review* ("Đã ôn"), không phải bước *thu thập*. Unique theo `(learner_id, question_id)` — sai lại thì reset `status='pending'`. Schema đầy đủ: xem Sprint 3 #9.
   - `recommendation` (bảng gốc): dedupe theo key `(learner_id, type, ref_id)` qua `unique index ... where status='pending'`, KHÔNG dedupe theo `rule_code` — 1 skill/lesson chỉ có tối đa 1 recommendation `pending`, rule có `final_score` cao hơn thắng khi trùng. Schema đầy đủ: xem Sprint 5a #1.
   - RLS `recommendation`: learner chỉ `SELECT`, mọi `UPDATE`/`INSERT` (kể cả dismiss) đi qua service layer — không cho client tự sửa `status` qua RLS trực tiếp. Xem Sprint 5a #3.
7. **R5 (`learning_goal`) đã tắt cho MVP** (`is_active=false` trong `recommendation_rule_config`) — nhắc lại ở đây để không ai vô tình bật lại hoặc build UI đặt mục tiêu ngoài phạm vi đã chốt. Bảng `learning_goal` giữ trong doc (mục 2.7 system-design) chỉ để không phải thiết kế lại từ đầu ở Phase 2.
8. **Mastery decay job đã loại khỏi MVP hoàn toàn** — không cron, không schema, không công thức decay. Sprint 5 #13 (nightly batch) chỉ recompute R6/R8, không có decay.
9. **`assessment_attempt.status = 'auto_submitted'`** cần UI riêng phân biệt với `'submitted'` thường (hiển thị "hệ thống tự nộp do hết giờ") — chưa thấy spec UI rõ ở 2 file design, cần chốt copy/UX trước Sprint 4 task 11.
10. **Framework: Next.js App Router** (không dùng Pages Router) — khớp với
    Supabase Auth SSR helper, đã áp dụng cho code auth hiện tại.
11. **Deploy: Vercel.**
12. **Rendering strategy**: toàn bộ app nằm sau auth, KHÔNG có trang public/
    SSG. Mọi page render dynamic theo request. Riêng data fetch cho nội
    dung curriculum (course/module/lesson/lesson_block — published,
    giống nhau mọi user, ít đổi) dùng cache ở tầng fetch (revalidate
    hoặc `unstable_cache`), KHÔNG cache page. Practice/assessment
    taking/submit KHÔNG được cache ở bất kỳ tầng nào — đã có yêu cầu
    chống gian lận thời gian server-side (mục 4.1 system-design), cache
    sai chỗ ở đây có thể gây lỗi nghiêm trọng hơn chỉ là chậm.
13. **Server/Client Component**: mặc định Server Component, chỉ đánh dấu
    `'use client'` cho phần thực sự cần state/interaction/animation —
    tách nhỏ, không đánh dấu cả page.
