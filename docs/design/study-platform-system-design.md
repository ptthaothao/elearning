
**Connection pooling — điểm dễ bị bỏ sót:** Next.js chạy serverless (mỗi request có thể là 1 lambda instance mới) → nếu connect thẳng Postgres port 5432 sẽ nhanh chóng hết connection khi traffic tăng. Bắt buộc dùng connection string qua **Supavisor (port 6543, transaction mode)** cho mọi query từ route handler/server action. Chỉ dùng direct connection (5432) cho migration tool.

```env
# .env - phân biệt rõ 2 loại connection
DATABASE_URL="postgresql://...:6543/postgres?pgbouncer=true"   # app runtime
DIRECT_URL="postgresql://...:5432/postgres"                     # migration only
```

---

# 2. Database Schema — đầy đủ, có index, có RLS

## 2.1 Identity & Education Context

```sql
create table education_level (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  label text not null,
  sort_order int not null,
  created_at timestamptz not null default now()
);

create table learning_program (
  id uuid primary key default gen_random_uuid(),
  education_level_id uuid not null references education_level(id) on delete restrict,
  code text unique not null,
  name text not null,
  description text,
  created_at timestamptz not null default now()
);
create index idx_learning_program_level on learning_program(education_level_id);

create table learner_profile (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  education_level_id uuid references education_level(id),
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table program_membership (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references learner_profile(id) on delete cascade,
  learning_program_id uuid not null references learning_program(id) on delete cascade,
  joined_at timestamptz not null default now(),
  is_active boolean not null default true,
  unique (learner_id, learning_program_id)
);
create index idx_membership_learner on program_membership(learner_id) where is_active;

-- RLS
alter table learner_profile enable row level security;
create policy "learner reads own profile" on learner_profile
  for select using (auth.uid() = id);
create policy "learner updates own profile" on learner_profile
  for update using (auth.uid() = id);

alter table program_membership enable row level security;
create policy "learner manages own membership" on program_membership
  for all using (auth.uid() = learner_id);
```

## 2.2 Curriculum

```sql
create table course (
  id uuid primary key default gen_random_uuid(),
  learning_program_id uuid not null references learning_program(id) on delete cascade,
  code text unique not null,
  name text not null,
  display_label text,
  sort_order int not null default 0,
  status text not null default 'draft' check (status in ('draft','published','archived'))
);
create index idx_course_program on course(learning_program_id);

create table module (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references course(id) on delete cascade,
  code text not null,
  name text not null,
  sort_order int not null default 0,
  unique (course_id, code)
);
create index idx_module_course on module(course_id);

create table lesson (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references module(id) on delete cascade,
  slug text not null,
  title text not null,
  estimated_minutes int default 10,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  sort_order int not null default 0,
  unique (module_id, slug)
);
create index idx_lesson_module on lesson(module_id) where status = 'published';

create table lesson_block (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references lesson(id) on delete cascade,
  block_type text not null check (block_type in
    ('theory','example','formula','note','demo','mini_quiz','practice_ref')),
  sort_order int not null,
  content jsonb not null
);
create index idx_block_lesson on lesson_block(lesson_id, sort_order);

-- Curriculum là published content, đọc công khai cho learner đã đăng nhập
alter table course enable row level security;
create policy "any authenticated reads published course" on course
  for select using (auth.role() = 'authenticated' and status = 'published');
-- tương tự cho module/lesson/lesson_block (bỏ qua lặp lại)
-- admin write: qua service role key trong admin route, KHÔNG qua RLS learner
```

## 2.3 Skill (N-N)

```sql
create table skill (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references course(id) on delete cascade,
  code text not null,
  name text not null,
  parent_skill_id uuid references skill(id),
  unique (course_id, code)
);
create index idx_skill_course on skill(course_id);

create table lesson_skill (
  lesson_id uuid not null references lesson(id) on delete cascade,
  skill_id uuid not null references skill(id) on delete cascade,
  weight numeric not null default 1.0 check (weight > 0 and weight <= 1),
  primary key (lesson_id, skill_id)
);

create table question_skill (
  question_id uuid not null references question(id) on delete cascade,
  skill_id uuid not null references skill(id) on delete cascade,
  weight numeric not null default 1.0 check (weight > 0 and weight <= 1),
  primary key (question_id, skill_id)
);
create index idx_question_skill_skill on question_skill(skill_id);
```

## 2.4 Question Bank

```sql
create table question (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references course(id) on delete cascade,
  question_type text not null check (question_type in
    ('single_choice','multi_choice','numeric','essay')),
  difficulty text not null check (difficulty in ('easy','medium','hard')),
  content jsonb not null,
  explanation jsonb,
  source text,
  is_ai_generated boolean not null default false,
  review_status text not null default 'pending' check (review_status in
    ('pending','approved','rejected')),
  status text not null default 'draft' check (status in ('draft','published','archived'))
);
create index idx_question_course on question(course_id) where status = 'published';

create table question_option (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references question(id) on delete cascade,
  content jsonb not null,
  is_correct boolean not null default false,
  sort_order int not null
);
create index idx_option_question on question_option(question_id);

-- QUAN TRỌNG: is_correct KHÔNG BAO GIỜ trả về client trước khi nộp bài
-- → tách RLS/API riêng: endpoint "lấy câu hỏi để làm" luôn strip field này ở
--   tầng service (không dựa vào RLS để ẩn field, RLS chỉ ẩn được row không ẩn được cột
--   trừ khi dùng view riêng — xem mục 5.1)
```

## 2.5 Assessment

```sql
create table assessment (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references course(id) on delete cascade,
  assessment_type text not null check (assessment_type in
    ('quiz','practice_test','mock_exam','official_exam','midterm','final','diagnostic')),
  title text not null,
  duration_minutes int,
  passing_score numeric,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  metadata jsonb not null default '{}'::jsonb
);

create table assessment_question (
  assessment_id uuid not null references assessment(id) on delete cascade,
  question_id uuid not null references question(id) on delete restrict,
  sort_order int not null,
  points numeric not null default 1 check (points > 0),
  primary key (assessment_id, question_id)
);

create table assessment_attempt (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references assessment(id) on delete restrict,
  learner_id uuid not null references learner_profile(id) on delete cascade,
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  status text not null default 'in_progress' check (status in
    ('in_progress','submitted','abandoned','auto_submitted')),
  score numeric,
  raw_answers jsonb
);
create index idx_attempt_learner on assessment_attempt(learner_id, started_at desc);
-- Ngăn learner mở 2 attempt cùng lúc cho cùng 1 assessment (trừ khi cho phép retry)
create unique index uq_attempt_in_progress
  on assessment_attempt(learner_id, assessment_id)
  where status = 'in_progress';

create table assessment_answer (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references assessment_attempt(id) on delete cascade,
  question_id uuid not null references question(id) on delete restrict,
  selected_option_ids uuid[],
  answer_text text,
  is_correct boolean,
  time_spent_seconds int,
  flagged boolean not null default false,
  unique (attempt_id, question_id)
);

alter table assessment_attempt enable row level security;
create policy "learner manages own attempt" on assessment_attempt
  for all using (auth.uid() = learner_id);
alter table assessment_answer enable row level security;
create policy "learner manages own answer" on assessment_answer
  for all using (
    exists (select 1 from assessment_attempt a
            where a.id = attempt_id and a.learner_id = auth.uid())
  );
```

## 2.6 Progress & Mastery

```sql
create table lesson_progress (
  learner_id uuid not null references learner_profile(id) on delete cascade,
  lesson_id uuid not null references lesson(id) on delete cascade,
  status text not null default 'not_started' check (status in
    ('not_started','in_progress','completed')),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (learner_id, lesson_id)
);
create index idx_progress_learner_status on lesson_progress(learner_id, status);

create table user_question_attempt (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references learner_profile(id) on delete cascade,
  question_id uuid not null references question(id) on delete restrict,
  source_type text not null check (source_type in ('practice','assessment')),
  source_id uuid,
  is_correct boolean not null,
  time_spent_seconds int,
  attempted_at timestamptz not null default now()
);
create index idx_uqa_learner_time on user_question_attempt(learner_id, attempted_at desc);
create index idx_uqa_question on user_question_attempt(question_id);

create table user_skill_mastery (
  learner_id uuid not null references learner_profile(id) on delete cascade,
  skill_id uuid not null references skill(id) on delete cascade,
  mastery_score numeric not null default 0 check (mastery_score between 0 and 1),
  confidence numeric not null default 0 check (confidence between 0 and 1),
  total_attempts int not null default 0,
  last_attempt_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (learner_id, skill_id)
);
create index idx_mastery_learner on user_skill_mastery(learner_id);
-- Query "weak skills" chạy thường xuyên (mục 3) → cần index riêng
create index idx_mastery_weak on user_skill_mastery(learner_id, mastery_score)
  where mastery_score < 0.6;

alter table user_skill_mastery enable row level security;
create policy "learner reads own mastery" on user_skill_mastery
  for select using (auth.uid() = learner_id);
-- KHÔNG cho phép insert/update qua RLS trực tiếp từ client —
-- chỉ service layer (dùng service_role key) được ghi bảng này,
-- vì đây là kết quả TÍNH TOÁN, không phải input trực tiếp của user.
```

## 2.7 Learning Goal (Phase 2+, KHÔNG thuộc MVP — xem giải thích bên dưới)

```sql
-- KHÔNG tạo bảng này trong migration Sprint 1-6. Giữ ở đây chỉ để tài liệu hóa
-- trước, tránh việc recommendation engine (R5) tham chiếu 1 bảng "ma" như đã xảy ra
-- ở bản trước — lỗi đã được phát hiện khi review.
create table learning_goal (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references learner_profile(id) on delete cascade,
  course_id uuid not null references course(id) on delete cascade,
  target_type text not null check (target_type in ('score','exam_date','mastery_threshold')),
  target_value jsonb not null,
  deadline date
);
```

**Vì sao descope khỏi MVP thay vì thêm vào:** learning loop ưu tiên cho beta là "Học → Luyện → Làm đề → Xem yếu → Ôn" — không có bước "đặt mục tiêu/deadline" nào trong đó. Thêm `learning_goal` + UI đặt mục tiêu vào Sprint 1-6 là mở rộng phạm vi ra ngoài loop đã chốt, vi phạm chính nguyên tắc "không tự thêm phạm vi ngoài Phase 0-1" đặt ra trước đó. Hệ quả trực tiếp: **rule R5 (goal deadline) trong recommendation engine bị tắt (`is_active=false`) cho tới khi feature này được lên plan riêng ở Phase 2**, xem cập nhật tương ứng trong `study-platform-recommendation-engine.md`.

---

# 3. Skill Mastery — chi tiết công thức + ví dụ số cụ thể

## 3.1 Công thức đầy đủ (áp dụng đúng thứ tự)

```text
Input: question_id, is_correct, learner_id
Bước 1: Lấy tất cả (skill_id, weight) từ question_skill của question_id
Bước 2: Với MỖI skill liên quan (1 câu hỏi có thể test nhiều skill với weight khác nhau):

  difficulty_weight = { easy: 0.8, medium: 1.0, hard: 1.3 }[question.difficulty]
  effective_weight  = difficulty_weight × question_skill.weight
  observed_score    = is_correct ? 1.0 : 0.0

  α_effective = 0.25 × effective_weight   -- skill có weight thấp trong câu hỏi này
                                            -- thì ảnh hưởng ít hơn tới mastery của nó
  α_effective = clamp(α_effective, 0.05, 0.4)  -- tránh 1 câu hỏi đổi mastery quá mạnh

  new_mastery = old_mastery + α_effective × (observed_score − old_mastery)
  new_total_attempts = old_total_attempts + 1
  new_confidence = min(1.0, new_total_attempts / 8)
```

## 3.2 Ví dụ số cụ thể (dùng để viết unit test)

```text
Learner A, skill "Logarithm", trạng thái ban đầu: mastery=0.5, total_attempts=3

Câu hỏi Q1: difficulty=medium, question_skill.weight=1.0, learner trả lời ĐÚNG
  difficulty_weight = 1.0
  effective_weight  = 1.0 × 1.0 = 1.0
  α_effective       = 0.25 × 1.0 = 0.25
  new_mastery       = 0.5 + 0.25 × (1.0 − 0.5) = 0.5 + 0.125 = 0.625
  new_confidence    = min(1.0, 4/8) = 0.5

Câu hỏi Q2 (ngay sau đó): difficulty=hard, question_skill.weight=0.6
  (câu này test 60% Logarithm, 40% 1 skill khác), learner trả lời SAI
  difficulty_weight = 1.3
  effective_weight  = 1.3 × 0.6 = 0.78
  α_effective       = 0.25 × 0.78 = 0.195
  new_mastery       = 0.625 + 0.195 × (0.0 − 0.625) = 0.625 − 0.122 = 0.503
  new_confidence    = min(1.0, 5/8) = 0.625
```

→ Đây chính là test case nên viết đầu tiên trong `mastery.test.ts` (Sprint 3), vì con số đã tính tay sẵn.

## 3.3 Edge case bắt buộc xử lý

- **Câu hỏi multi-skill với 1 skill trả lời đúng ngầm định do skill khác**: không xử lý được ở Phase 1 — chấp nhận sai số này, ghi chú lại như limitation đã biết (không cố giải bài toán "phân bổ đóng góp" phức tạp ở MVP).
- **`total_attempts = 0`**: mastery hiển thị UI phải ghi "Chưa có dữ liệu", không hiển thị "0%" (0% trông giống "kém" thay vì "chưa học").
- **Update đồng thời (race condition)**: 2 request ghi mastery cùng skill cùng lúc (hiếm nhưng có thể nếu learner mở 2 tab) → dùng `select ... for update` trong transaction khi đọc `old_mastery`, không đọc-rồi-tính-rồi-ghi không lock.

---

# 4. Sequence Flows chi tiết (kèm error path)

## 4.1 Submit Assessment — transaction đầy đủ với rollback path

```text
POST /api/attempts/:id/submit

1. BEGIN TRANSACTION
2. SELECT attempt FOR UPDATE WHERE id=:id AND learner_id=current_user
   → nếu không tìm thấy: ROLLBACK, return 404
   → nếu status != 'in_progress': ROLLBACK, return 409 Conflict
     (đã submit rồi — tránh double-submit khi user bấm nút 2 lần / mất mạng retry)
3. Kiểm tra thời gian:
   elapsed = now() - attempt.started_at
   IF elapsed > assessment.duration_minutes + GRACE_SECONDS (30s buffer mạng):
      status = 'auto_submitted'
   ELSE:
      status = 'submitted'
4. Với mỗi câu trong payload:
   - Lấy question_option.is_correct từ DB (KHÔNG tin is_correct client gửi lên)
   - So sánh selected_option_ids với is_correct=true option_ids → tính is_correct
   - INSERT assessment_answer
5. score = Σ(points của câu đúng) / Σ(points tất cả câu) × 100
6. UPDATE assessment_attempt SET status, score, submitted_at = now()
7. Với mỗi (question, skill, weight) liên quan tới các câu đã trả lời:
   - INSERT user_question_attempt (source_type='assessment', source_id=attempt.id)
   - Gọi mastery.update() theo công thức mục 3 (đọc FOR UPDATE, ghi trong cùng transaction)
8. COMMIT
9. (Sau commit, ngoài transaction) enqueue job recommendation.generate(learnerId)
   — không để recommendation generation nằm trong transaction chính,
   vì nó không cần atomic với việc chấm điểm, và có thể chậm hơn.

Nếu bước 2-8 lỗi ở bất kỳ đâu → ROLLBACK toàn bộ, trả lỗi rõ ràng cho client,
KHÔNG được để xảy ra trạng thái "điểm đã lưu nhưng mastery chưa update".
```

## 4.2 Race condition khi auto-submit trùng lúc user bấm submit tay

```text
Kịch bản: hết giờ đúng lúc user bấm "Nộp bài"
→ Cả 2 request cùng gọi POST /attempts/:id/submit gần như đồng thời
→ SELECT ... FOR UPDATE ở bước 2 khiến request thứ 2 phải CHỜ request thứ 1
   commit xong, sau đó thấy status đã đổi từ 'in_progress' → trả 409 cho request thứ 2
→ Client xử lý 409 bằng cách gọi GET /attempts/:id/result thay vì báo lỗi cho user
```

---

# 5. API Design — chi tiết với request/response mẫu

## 5.1 GET /api/lessons/:id (ẩn is_correct trước khi làm bài)

```json
// Response 200
{
  "id": "uuid",
  "title": "Logarit và tính chất",
  "estimatedMinutes": 12,
  "blocks": [
    { "id": "uuid", "blockType": "theory", "content": { "text": "..." } },
    { "id": "uuid", "blockType": "formula", "content": { "latex": "\\log_a(xy) = \\log_a x + \\log_a y" } },
    { "id": "uuid", "blockType": "mini_quiz", "content": {
        "questionId": "uuid",
        "options": [
          { "id": "opt-1", "text": "..." },
          { "id": "opt-2", "text": "..." }
        ]
        // is_correct KHÔNG có trong response — service tầng lesson.getById()
        // luôn map qua DTO loại bỏ field này trước khi trả về, dù query từ DB có select nó
    }}
  ]
}
```

## 5.2 POST /api/questions/:id/attempt

```json
// Request
{ "selectedOptionIds": ["opt-2"], "timeSpentSeconds": 34 }

// Response 200
{
  "isCorrect": false,
  "correctOptionIds": ["opt-1"],
  "explanation": { "text": "..." },
  "updatedMastery": [
    { "skillId": "uuid", "skillName": "Logarithm", "masteryScore": 0.503, "confidence": 0.625 }
  ]
}
```

## 5.3 POST /api/attempts/:id/submit

```json
// Request
{
  "answers": [
    { "questionId": "uuid", "selectedOptionIds": ["opt-1"], "timeSpentSeconds": 45 },
    { "questionId": "uuid", "selectedOptionIds": ["opt-3"], "timeSpentSeconds": 60 }
  ]
}

// Response 200
{
  "attemptId": "uuid",
  "status": "submitted",
  "score": 78.5,
  "breakdown": [
    { "skillId": "uuid", "skillName": "Logarithm", "correctCount": 3, "totalCount": 4 }
  ]
}

// Response 409 (đã submit rồi)
{ "error": "ATTEMPT_ALREADY_SUBMITTED", "message": "Attempt này đã được nộp trước đó." }
```

## 5.4 GET /api/me/mastery?courseId=

```json
// Response 200
{
  "skills": [
    {
      "skillId": "uuid", "skillName": "Logarithm",
      "masteryScore": 0.503, "confidence": 0.625,
      "label": "weak",              // weak | developing | strong | insufficient_data
      "totalAttempts": 5
    }
  ]
}
```
`label` tính ở service layer (không phải cột DB): `insufficient_data` nếu `confidence < 0.3`, còn lại `weak` (<0.6) / `developing` (0.6–0.8) / `strong` (>0.8).

---

# 6. Testing Strategy

```text
Domain service layer (mastery.ts, assessment.ts, recommendation.ts):
  → Vitest, unit test THUẦN (không cần DB thật, mock repository layer)
  → Ưu tiên tuyệt đối: mastery.test.ts với các case ở mục 3.2, và
    assessment.test.ts test transaction rollback path (mục 4.1 bước 2-3)

API layer (route handlers):
  → Integration test với Supabase test project riêng (không share với dev/prod)
  → Test race condition mục 4.2 bằng cách bắn 2 request song song trong test

Không viết E2E (Playwright) ở Phase 1 — effort không đáng so với 2-4 người MVP,
để Phase 2 khi đã ổn định UI.
```

---

# 7. Non-functional requirements (con số cụ thể cho MVP)

| Tiêu chí | Target MVP | Ghi chú |
|---|---|---|
| Concurrent learner (closed beta) | 50-100 | Supabase free/pro tier đủ dùng |
| API response time (p95) | < 500ms cho GET, < 1.5s cho submit assessment | Submit chậm hơn do transaction nhiều bước |
| Uptime | Best-effort, không cần SLA chính thức ở beta | |
| Mastery calculation | Đồng bộ trong transaction, không async | Volume nhỏ, chưa cần queue |
| Data backup | Supabase daily backup (built-in) | Đủ cho MVP, chưa cần point-in-time recovery riêng |

---

# 7.5 Content Entry — chốt dứt khoát: seed script, KHÔNG phải UI form

"Admin CMS thô" ở bản trước bị mơ hồ giữa 2 khả năng có effort rất khác nhau. Quyết định:

**Chọn: script + file cấu trúc (KHÔNG build web UI CRUD ở MVP.**

Lý do dựa trên khối lượng content thật của MVP: 1 course (Toán 12), ~10-15 lesson, 100-150 câu hỏi, 3-5 đề thi. Đây là khối lượng nhập **một lần** bởi chính team (không phải content editor không biết code), nên chi phí build 1 bộ form CRUD (course/module/lesson/question, có validate, có upload ảnh, có rich text editor cho LaTeX...) lớn hơn hẳn giá trị nhận lại ở quy mô này.

```text
Cách làm:
1. Nội dung soạn dưới dạng file .md/.json có cấu trúc quy ước trước
   (vd mỗi lesson 1 file markdown với frontmatter chứa metadata,
   mỗi question 1 object JSON trong file theo course)
2. Viết 1 script TypeScript (`scripts/seed-content.ts` ở root monorepo,
   chạy bằng `tsx scripts/seed-content.ts`) đọc các file này, validate
   cấu trúc, insert vào DB qua `import { curriculum, question } from
   '@study-platform/domain'` — KHÔNG insert thẳng SQL, để tái sử dụng
   validation logic đã có (và đây chính là code sẽ dùng lại nguyên vẹn
   khi `apps/cms` được build ở Phase 2, vì cùng gọi `packages/domain`)
3. Script chạy lại được nhiều lần (idempotent — upsert theo `code`/`slug`),
   để sửa nội dung = sửa file, chạy lại script, không cần UI

Khi nào MỚI cần build UI CMS thật: khi mở rộng sang nhiều môn học/nhiều
người nhập liệu không phải dev (Phase 2+, đúng lúc lượng content tăng
đủ để việc sửa file + chạy script trở nên bất tiện hơn UI).
```

Hệ quả cho execution plan: Sprint 1 **không có frontend task cho admin**, giảm đáng kể effort Sprint 1-2 so với ước lượng ban đầu (loại bỏ toàn bộ phần "CRUD form" khỏi track Frontend, chuyển thành 1 task nhỏ bên track Backend: viết seed script).

---

# 8. MVP Execution Plan (giữ nguyên 6 sprint từ v1, xem chi tiết task ở `docs/plan/mvp-execution-plan.md` do Claude Code sinh ra theo prompt riêng)

Tóm tắt mốc:
0. **Mới bổ sung — task đầu Sprint 1**: setup monorepo (pnpm workspace +
   Turborepo, `apps/client`, `packages/domain` rỗng, `packages/contracts`
   rỗng) TRƯỚC KHI viết feature đầu tiên — effort nhỏ (ước lượng <1 ngày)
   nhưng phải làm trước để mọi service viết từ đầu đã nằm đúng chỗ, không
   phải di chuyển file giữa sprint.
1. Foundation (auth, curriculum schema, seed script cho content — xem mục 7.5,
   KHÔNG có admin UI)
2. Content & Lesson Reader
3. Question Bank & Practice + Mastery calculation (mục 3)
4. Assessment (mục 4)
5. Mistake Bank & Weak Skill + Recommendation rule-based (file riêng)
6. Polish & Closed Beta

---

# 9. Rủi ro kỹ thuật cần chốt trước khi code (không đổi so với v1, nhắc lại vì quan trọng)

1. Công thức mastery (mục 3) — chốt trước Sprint 3.
2. Skill scope theo course, không global.
3. Grading essay để Phase 4 (AI), MVP chỉ single/multi choice + numeric.
4. Chống gian lận thời gian (mục 4.1 bước 3) — validate server-side bắt buộc từ Sprint 4.
5. **Mới bổ sung**: is_correct không bao giờ lộ ra client trước khi nộp bài — cần discipline ở DTO layer, dễ bị leak nếu dev mới join team query thẳng bảng và trả nguyên response.