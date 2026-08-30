# Sprint 2 — Content & Lesson Reader — Kết quả test

> **Cập nhật 2026-08-31 (lần 10) — S2-058 đã xong.** Thêm
> `packages/domain/src/curriculum.test.ts` (vitest, 4 test) quét `getLessonById()`
> tìm field cấm (`correctOptionId`/`is_correct`/`answer_key`/`explanation`...) —
> tự động chạy trong CI qua `pnpm turbo run test` (đã có sẵn trong
> `.github/workflows/ci.yml`, không cần sửa CI config). **Không còn việc "bắt
> buộc phải làm tiếp" nào liên quan tới code** — chỉ còn phần cần browser thật
> (D/E/F) và xác nhận PM cho S2-027.

> **Cập nhật 2026-08-31 (lần 9)**: sửa lại test case S2-054/055/056
> (`docs/qa/test-cases/sprint-2-content-lesson-reader.md` mục H) theo quyết
> định của người dùng: **giữ nguyên** cơ chế nút bấm thủ công (không implement
> scroll-detection), sửa đặc tả test case cho khớp thiết kế thực tế thay vì
> sửa code. Không còn là "gap cần PM chốt" — coi như đã chốt theo hướng này.

> **Cập nhật 2026-08-31 (lần 8)**: đã fix S2-027 — tạm thời chặn đi lùi trạng
> thái progress (`completed → in_progress`/`not_started`), theo yêu cầu người
> dùng, trong lúc chờ PM chốt chính thức. Xem mục "✅ Đã fix — lần 8".

> **Cập nhật 2026-08-31 (lần 7) — S2-008 đã fix, không còn gap Critical nào.**
> Xem mục "✅ Đã fix — lần 7" ngay dưới "🚨 Xác nhận sống" để biết thiết kế đã
> được người dùng duyệt trước khi code (ghi lại theo yêu cầu) và bằng chứng
> test sống.

> **Cập nhật 2026-08-31 (lần 6)**: đã fix S2-041 (`DemoBlock` không đọc
> `mediaUrl`) — xem mục "✅ Đã fix — lần 6". S2-008 (program scoping) **vẫn CHƯA
> fix**, là gap duy nhất còn lại ảnh hưởng tới quyết định release.

> **Cập nhật 2026-08-31 (lần 5)**: đã fix S2-005/019/028 (proxy.ts redirect
> `/api/*` unauthenticated thành 307 HTML thay vì 401 JSON) — xem mục "✅ Đã fix
> — lần 5". S2-008 (program scoping) **vẫn CHƯA fix**.

> **Cập nhật 2026-08-31 (lần 4)**: đã fix S2-014 (RLS `lesson` không join lên
> `module`→`course`) — migration mới
> `supabase/migrations/20260831000000_fix_lesson_rls_parent_course_scope.sql`,
> xác nhận sống bằng `supabase db reset` + test lại. Xem mục "✅ Đã fix — lần 4".
> S2-008 (program scoping) **vẫn CHƯA fix** — chờ quyết định riêng.

> **Cập nhật 2026-08-30 (lần 3)**: đã fix S2-011/012/018/020 (content-field
> allowlist theo `block_type`, `packages/domain/src/curriculum.ts`) và xác nhận
> lại bằng test sống — xem mục "✅ Đã fix — lần 3" ngay dưới "🚨 Xác nhận sống".

> **Cập nhật 2026-08-30 (lần 2) — đã chạy test SỐNG.** Docker đã được cấp quyền,
> khởi động Supabase local (`supabase start`), seed dữ liệu (`pnpm seed`) + thêm
> fixture thủ công (draft course/lesson, block mini_quiz/demo/practice_ref, 2 tài
> khoản learner thật với `program_membership` khác nhau), chạy dev server trỏ vào
> DB local, và gọi API/DB thật (curl + PostgREST + psql) cho toàn bộ mục API (A/B/C)
> và một phần mục Cross-cutting. Mục FE thuần visual (D/E/F liên quan responsive/dark
> mode/scroll performance) vẫn **chưa** mở được browser thật — vẫn ở mức code review.
>
> **2 lỗ hổng Critical đã được XÁC NHẬN SỐNG (không còn là suy đoán từ code):**
> xem mục "🚨 Xác nhận sống" ngay dưới đây.

## 🚨 Xác nhận sống — 2 lỗ hổng Critical đã tìm thấy (cả 2 đã fix, xem "✅ Đã fix — lần 7" và "lần 3")

### 1. S2-008 — Learner đọc được course/lesson của program mình KHÔNG tham gia — ✅ ĐÃ FIX (lần 7)

Test thật: tạo learner A với `program_membership` **chỉ** ở program `toan-1`
(không có membership `toan-12`). Gọi `GET /api/courses/{toan-12-id}` bằng session
thật của learner A:

```
HTTP 200
{"id":"4b476ee8-...","code":"toan-12","name":"Toán 12", ...toàn bộ module/lesson...}
```

Trả về **đầy đủ nội dung**, không lỗi, không thiếu field. Xác nhận đúng như phân
tích RLS tĩnh trước đó: 4 policy trên `course`/`module`/`lesson`/`lesson_block`
chỉ check `status='published'`, không join `program_membership`.

### 2. S2-011/S2-012/S2-020 — Cơ chế rò rỉ đáp án mini_quiz là CÓ THẬT, không phải "chưa phát sinh"

Lần đối chiếu trước kết luận "chưa có rủi ro vì Sprint 2 chưa có bảng câu hỏi" —
kết luận đó **chưa đủ**. Test thật: insert 1 block `mini_quiz` vào `lesson_block`
với content mô phỏng đúng shape 1 câu hỏi thật sẽ có (`correctOptionId`,
`explanation`) — đúng dạng field mà BE sẽ tự nhiên đặt tên khi làm Sprint 3. Gọi
`GET /api/lessons/{id}`:

```json
{"blockType":"mini_quiz","content":{
  "options":[...], "question":"...",
  "explanation":"vi opt1 dung",
  "correctOptionId":"opt1"
}}
```

**Trả về nguyên xi, không strip bất kỳ field nào.** Nguyên nhân gốc: `getLessonById`
(`packages/domain/src/curriculum.ts`) trả `content` (jsonb) thẳng ra API không qua
bất kỳ allowlist/filter nào theo `block_type`. An toàn hiện tại 100% phụ thuộc vào
việc **seed data Sprint 2 chưa có field đáp án** — đây là "an toàn nhờ may mắn",
không phải cơ chế phòng vệ. Khi Sprint 3 thêm bảng `question` thật và ai đó nhét
`correctOptionId`/`isCorrect` vào `content` (rất dễ xảy ra vì không có schema nào
ép), field đó **sẽ lộ ra ngay lập tức** qua API này — đúng kịch bản mà execution
plan gọi là rủi ro #5 nghiêm trọng nhất. **Khuyến nghị: cần thêm allowlist field
theo từng `block_type` ở tầng domain (strip trước khi trả JSON) NGAY, không đợi
Sprint 3, vì đây là thay đổi 1 chỗ nhưng chặn được cả lớp lỗi.**

---

## ✅ Đã fix — lần 8 (S2-027) — tạm thời, chờ PM chốt chính thức

**Lưu ý phạm vi**: đây là fix theo yêu cầu trực tiếp "tạm thời chặn đi" của
người dùng, **không phải quyết định cuối cùng của PM** — nếu PM sau này quyết
định cho phép đi lùi (vd tính năng "học lại"), cần revert/điều chỉnh fix này.

**Thay đổi**: `packages/domain/src/curriculum.ts` — `setLessonProgress()` giờ
đọc trạng thái hiện tại trước khi upsert, so theo thứ hạng
`not_started(0) < in_progress(1) < completed(2)`; nếu trạng thái mới có hạng
thấp hơn hạng hiện tại → throw `ProgressRegressionError` thay vì ghi đè.
`apps/client/src/app/api/lessons/[id]/progress/route.ts` bắt lỗi này, trả
`409 Conflict` (`{"error":"PROGRESS_REGRESSION","currentStatus":"..."}`) thay
vì âm thầm cho ghi đè.

**Xác nhận sống**:

| Chuyển trạng thái | Trước fix | Sau fix |
|---|---|---|
| `not_started`(chưa có row) → `in_progress` | 200 | ✅ vẫn 200 (không có gì để so sánh, không bị chặn) |
| `in_progress` → `completed` (đi lên) | 200 | ✅ vẫn 200 |
| `completed` → `in_progress` (đi lùi) | 200 (ghi đè) | ✅ **409**, DB giữ nguyên `completed` + `completed_at` cũ |
| `completed` → `not_started` (đi lùi) | 200 (ghi đè) | ✅ **409** |
| `completed` → `completed` (gọi lại y hệt, S2-026 idempotent) | 200 | ✅ vẫn 200, không bị chặn nhầm |

Không regression: S2-021 (tạo progress lần đầu) và S2-026 (idempotent cùng
status) vẫn hoạt động đúng. `typecheck`/`lint`/`test` (contracts) pass.

## ✅ Đã fix — lần 7 (S2-008) — thiết kế đã được người dùng duyệt trước khi code

**Quyết định thiết kế (chốt với người dùng trước khi implement)**:

1. **RLS — chỉ sửa policy trên bảng `course`**, không sửa `module`/`lesson`/`lesson_block`.
   Lý do: Postgres RLS áp dụng cho *mọi* truy cập vào 1 bảng, kể cả khi bảng đó được
   truy vấn gián tiếp qua `exists(select ... from course ...)` trong policy của bảng
   khác. `module` đã `exists(select from course...)`, `lesson` (sau fix S2-014) đã
   join lên `module→course`, `lesson_block` đã join lên `lesson` — nên khi `course`
   bị lọc theo `program_membership`, cái lọc lan tự động qua toàn bộ chuỗi join có
   sẵn. Đây là giả định về hành vi Postgres, **đã verify sống** (không chỉ tin suông)
   — xem bằng chứng bên dưới.
2. **Path cache (`courses/[id]/page.tsx`, dùng service client bypass RLS)** cần fix
   riêng bằng code: thêm `isLearnerInProgram()` (không cache, đọc live, giống cách
   `getLessonProgressMap` đã làm cho progress) — check sau khi lấy content từ cache,
   trước khi render. Cache vẫn giữ nguyên program-agnostic (nội dung published dùng
   chung, không đưa `learnerId` vào cache key) — chỉ thêm 1 bước authorization sống
   bọc ngoài, không phá kiến trúc cache 300s hiện có.
3. **`/api/courses/:id` và `/api/lessons/:id`** (request-bound client, dựa RLS) —
   không cần sửa code, tự động được bảo vệ nhờ mục 1.

**Thay đổi**:
- Migration mới `20260831010000_fix_course_rls_program_scope.sql` — sửa policy
  `course` thêm `exists (select 1 from program_membership pm where
  pm.learning_program_id = course.learning_program_id and pm.learner_id = auth.uid()
  and pm.is_active)`.
- `packages/domain/src/curriculum.ts` — thêm `learningProgramId` vào `CourseContent`
  (nội bộ, không lộ ra `CourseTreeResponse` public — `attachProgressToCourseContent`
  map field tường minh, không spread), thêm hàm `isLearnerInProgram()`.
- `apps/client/src/app/courses/[id]/page.tsx` — gọi `isLearnerInProgram()` sau khi
  lấy content từ cache, treat như not-found nếu learner không có membership.

**Xác nhận sống** (learner chỉ có `program_membership` active với `toan-1`):

| Test | Trước fix | Sau fix |
|---|---|---|
| `GET /api/courses/{toan-1}` (trong program) | 200 | ✅ vẫn 200, đầy đủ data |
| `GET /api/courses/{toan-12}` (ngoài program) | 200 (lộ data) | ✅ **404** |
| `GET /api/courses/{tieng-anh-6}` (program khác, cũng không thuộc) | — | ✅ **404** |
| `GET /api/lessons/{lesson thuộc toan-12}` (bypass course tree, gọi thẳng lesson id) | — | ✅ **404** — xác nhận cascade RLS qua `lesson→module→course` hoạt động đúng như dự đoán, chỉ sửa 1 policy `course` |
| `GET /api/lessons/{lesson thuộc toan-1}` (đầy đủ block content) | — | ✅ vẫn 200, đủ block |
| Trang `/courses/{toan-1}` (cache + service client path) | — | ✅ 200, render đúng "Toán lớp 1" |
| Trang `/courses/{toan-12}` (cache + service client path, ngoài program) | 200 (lộ data) | ✅ notFound |
| Unauthenticated | 401 | ✅ vẫn 401, không đổi |

Không regression: learner trong program vẫn xem đầy đủ course/lesson/block như
cũ. `typecheck`/`test` (contracts) pass trên toàn bộ package bị ảnh hưởng.

**Còn lại sau fix này**: không còn gap Critical nào chưa fix trong 60 test case
Sprint 2. Các mục còn mở đều là gap thấp hơn (Deviation/PM-cần-chốt) hoặc cần
browser thật (xem thống kê cuối file).

## ✅ Đã fix — lần 6 (S2-041)

`apps/client/src/components/lesson/blocks/demo-block.tsx` — giờ đọc thêm
`content.mediaUrl`: nếu là URL hợp lệ (`isSafeHttpUrl` — chỉ chấp nhận
`http:`/`https:`, chặn `javascript:`/`data:`...), render `<video controls>`
(đuôi `.mp4`/`.webm`/`.ogg`/`.ogv`/`.mov`) hoặc `<img>` (còn lại), kèm
`w-full max-w-full` để không vỡ layout khi asset lớn. `text` (nếu có) vẫn hiển
thị bên dưới media như caption.

**Xác nhận sống**: seed block demo với `mediaUrl` video thật → trang render
đúng `<video src="..." controls>`. Đổi `mediaUrl` thành `javascript:alert(1)`
→ **không có thẻ `<video>`/`<img>` nào được render** (chuỗi độc chỉ còn nằm
trong payload hydrate dạng JSON string, không phải attribute DOM thật — không
thực thi được), text fallback vẫn hiển thị bình thường, không crash.
`typecheck`/`lint` pass.

## ✅ Đã fix — lần 5 (S2-005/019/028)

`apps/client/src/proxy.ts` — thêm `isApiPath` (`pathname.startsWith("/api/")`),
bỏ qua redirect `/login` cho path này khi chưa đăng nhập, để lọt xuống route
handler tự trả `401` JSON (code đã có sẵn, trước đây là dead code vì bị chặn ở
proxy trước). **Phát hiện thêm khi làm fix này**: `apps/client/src/app/api/education-levels/route.ts`
**không có auth check riêng** — nó đang dựa 100% vào proxy để chặn truy cập
chưa đăng nhập. Nếu chỉ sửa proxy mà không sửa route này, endpoint sẽ vô tình
trở thành **public** (education_level không có RLS ở DB, xem mục A/B code
review trước — không có phòng vệ tầng nào khác). Đã thêm auth check tường minh
vào route này cùng lúc để tránh regression.

**Xác nhận sống**: `GET /api/courses/:id`, `GET /api/lessons/:id`,
`POST /api/lessons/:id/progress`, `GET /api/education-levels` không có cookie
session → cả 4 đều trả **`401 Unauthorized`** JSON (`content-type:
application/json`), không còn `307 → /login`. Regression: các route này với
cookie session hợp lệ vẫn `200`/`400` (validation) như cũ, không bị 401 nhầm.
Trang `/` (chưa login) vẫn redirect `307 → /login` đúng như thiết kế (chỉ đổi
hành vi cho `/api/*`, không đụng page routes). Trang `/login` vẫn `200`, không
bị redirect loop. `typecheck`/`lint` pass.

## ✅ Đã fix — lần 4 (S2-014)

Migration mới `20260831000000_fix_lesson_rls_parent_course_scope.sql` —
`drop policy` + `create policy` lại trên `lesson`, thêm `exists (select 1 from
module m join course c on c.id=m.course_id where m.id=lesson.module_id and
c.status='published')`, cùng cách `lesson_block` đã join lên `lesson`. Không sửa
lại migration `20260830114000_curriculum.sql` gốc (đã áp dụng lên DB dev thật) —
thêm migration mới để forward-apply an toàn.

**Xác nhận sống**: `supabase db reset` (áp dụng migration mới từ đầu) → seed lại
→ tạo lại fixture (course `status=draft` chứa 1 lesson `status=published`) →
`GET /api/lessons/{lesson-id}` (gọi trực tiếp id, bypass course tree) → trước fix
`200` lộ data, sau fix **`404 NOT_FOUND`**. Regression: lesson/course published
bình thường (course tree + lesson detail) vẫn `200` đúng dữ liệu. `typecheck`/
`test` (contracts) pass.

## ✅ Đã fix — lần 3 (S2-011/012/018/020)

Thêm `ALLOWED_CONTENT_FIELDS` + `sanitizeBlockContent()` trong
`packages/domain/src/curriculum.ts`, áp dụng trong `getLessonById()` trước khi
trả `content` ra API. Allowlist theo từng `block_type`:

```
theory/example/note: ["text"]
demo:                ["text", "mediaUrl"]
formula:              ["latex"]
mini_quiz:            ["question", "options"]  — options chỉ giữ {id, text}
practice_ref:         ["questionId"]
block_type lạ:        {} (strip toàn bộ)
```

**Xác nhận sống lại sau fix**: seed lại đúng mini_quiz block có
`correctOptionId`/`explanation` như lần test trước → response giờ chỉ còn
`{"question":"...","options":[{"id":"opt1","text":"A"},{"id":"opt2","text":"B"}]}`,
grep `correctOptionId`/`explanation`/`is_correct`/`answer_key` trên raw JSON
**không tìm thấy gì**. Regression check: lesson khác (theory/example/formula/note,
kể cả formula lỗi cú pháp và block `unknown_type`) vẫn trả đúng, cả 2 trang FE vẫn
`200`, không crash. `typecheck`/`lint`/`test` (contracts) đều pass.

## Đã fix (2026-08-30, xác nhận lại bằng test sống)

| ID | Thay đổi | Xác nhận sống |
|---|---|---|
| S2-007 | Validate `id` bằng `uuidSchema` trước khi query → 400 `INVALID_ID` thay vì 500. | ✅ `curl .../api/courses/abc-khong-hop-le` → `400 {"error":"INVALID_ID"}` |
| S2-024 | Thêm `lessonExists()` — check lesson tồn tại/published trước khi upsert progress → 404 thay vì 500. Bonus: bọc `request.json()` try/catch → 400 thay vì unhandled exception khi body không phải JSON. | ✅ `POST .../progress` lesson ngẫu nhiên → `404 NOT_FOUND`; body `not-json` → `400 INVALID_INPUT` |
| S2-034 | Empty-state message khi `course.modules.length === 0`. | ✅ Course published rỗng → render "Khóa học này chưa có bài học nào." |
| S2-035 | `loading.tsx` cho `app/courses/[id]` và `app/lessons/[id]`. | Code review (file đúng convention Next 16, chưa quan sát trực quan skeleton vì local quá nhanh để trigger Suspense) |
| S2-036 | `error.tsx` cho `app/courses/[id]` và `app/lessons/[id]`. | Code review (đúng convention Next 16 — Client Component, prop `retry`), chưa kích hoạt được lỗi thật để xem UI |

## Chưa fix — cần PM/BE xác nhận trước khi sửa (mục lịch sử, xem trạng thái mới nhất ở đầu file)

*(Ghi chú lần 9: cả 3 mục dưới đây, viết ở lần cập nhật đầu tiên, đã được xử lý —
S2-008 đã fix lần 7, S2-011/012/018/020 đã fix lần 3, S2-054 đã chốt hướng "giữ
nguyên nút bấm, sửa test case" ở lần 9. Giữ lại đoạn gốc bên dưới để lưu lịch sử
suy luận, không xoá.)*

- **S2-008**: giờ đã xác nhận sống — độ ưu tiên nên nâng lên khẩn cấp. Sửa cần đổi RLS ở 4 bảng + có thể ảnh hưởng cache (`getPublishedCourseContent` dùng service client bypass RLS, đang tự lọc `status='published'` — sẽ cần tự lọc thêm `program_membership` luôn, không dựa RLS được vì bypass).
- **S2-011/012/018/020 (mở rộng)**: cơ chế allowlist theo `block_type` — đây là thay đổi domain layer (`getLessonById`), rủi ro thấp hơn S2-008 vì không đụng RLS, nhưng nên làm sớm cùng đợt.
- **S2-054**: không có auto-complete khi cuộn hết — code cố tình không dùng scroll detection (có comment giải thích). Có thể là quyết định thiết kế đã chốt — cần hỏi lại trước khi đổi hành vi.

---

## A. API — `GET /api/courses/:id` — TEST SỐNG

| ID | Verdict | Bằng chứng sống |
|---|---|---|
| S2-001 | ✅ PASS | `GET` course `toan-1` (published, 1 module, 3 lesson) bằng session learner A → 200, đúng cấu trúc, đúng thứ tự `sort_order`, lesson draft cùng module (`lesson-draft`) **bị lọc đúng** (chỉ 3/4 lesson trả về). |
| S2-002 | ✅ PASS | id ngẫu nhiên hợp lệ format → `404 {"error":"NOT_FOUND"}`, không lộ chi tiết DB. |
| S2-003 | ✅ PASS | Course `status=draft` → `404 NOT_FOUND` giống hệt "không tồn tại". |
| S2-004 | ✅ PASS | Xác nhận trong S2-001 — lesson draft trong module published bị lọc khỏi course tree. |
| S2-005 | ✅ **PASS — đã fix, xác nhận sống lại** | `proxy.ts` giờ bỏ qua redirect cho `/api/*`, để route handler tự trả 401 JSON. Request không cookie → `401 Unauthorized`, `content-type: application/json`, không còn `307`. |
| S2-006 | ✅ PASS | Đã xác nhận qua thứ tự trả về ở S2-001 khớp `sort_order` (1,2,3), seed data test cố tình có `sort_order` khác `created_at`. |
| S2-007 | ✅ PASS (đã fix) | `id="abc-khong-hop-le"` → `400 INVALID_ID`. |
| S2-008 | ✅ **PASS — đã fix, xác nhận sống lại (lần 7)** | Xem mục "✅ Đã fix — lần 7" — RLS `course` + `isLearnerInProgram()` cho path cache. |
| S2-009 | ⛔ BLOCKED | Không đo hiệu năng trên local (không đại diện điều kiện production/network thật, kết quả sẽ gây hiểu nhầm). |

## B. API — `GET /api/lessons/:id` — TEST SỐNG

| ID | Verdict | Bằng chứng sống |
|---|---|---|
| S2-010 | ✅ PASS | Lesson `family-vocabulary` (7 block, đủ loại kể cả seed thêm) → 200, đúng thứ tự `sort_order`. |
| S2-011 | ✅ **PASS — đã fix, xác nhận sống lại** | Trước fix: grep raw response thấy `"explanation"`/`"correctOptionId"`. Sau fix (allowlist theo `block_type`): field này không còn xuất hiện, kể cả khi DB vẫn còn dữ liệu test chứa chúng. |
| S2-012 | ✅ **PASS — đã fix, xác nhận sống lại** | mini_quiz giờ chỉ trả `question` + `options` (mỗi option chỉ `{id,text}`), không còn `explanation`/đáp án đúng. |
| S2-013 | ✅ PASS | id ngẫu nhiên → `404 NOT_FOUND`. |
| S2-014 | ✅ **PASS — đã fix, xác nhận sống lại** | Migration mới join RLS `lesson` lên `module`→`course`. Cùng fixture (course draft chứa lesson published) → giờ trả `404 NOT_FOUND` thay vì lộ data. Regression: lesson/course published bình thường không đổi hành vi. |
| S2-015 | ✅ PASS | Lesson test có đủ theory/example/note/formula (ở lesson khác)/demo(`mediaUrl`)/mini_quiz/practice_ref, mỗi block đúng field theo loại. |
| S2-016 | ✅ PASS | Bypass CHECK constraint tạm thời, insert `block_type='unknown_type'` → API vẫn `200`, trả block nguyên xi (không validate/strip block_type lạ, nhưng không 500). FE (`GET /lessons/:id`) vẫn `200`, không crash trang. |
| S2-017 | ✅ PASS | Formula `\log_a(xy) = \log_a x + \log_a y` — backslash giữ nguyên, không double-escape, khớp 100% giá trị gốc. |
| S2-018 | ✅ **PASS — đã fix** | Allowlist `practice_ref` chỉ cho `questionId` đi qua — dù seed/admin lỡ nhét question text/option vào `content`, giờ bị strip trước khi ra API, không phụ thuộc "kỷ luật seed data" nữa. |
| S2-019 | ✅ **PASS — đã fix** | Giống S2-005 — xác nhận `401` JSON, không còn `307`. |
| S2-020 | ✅ **PASS — đã fix + đã có CI gate (lần 10)** | Regression scan (grep `correctOptionId`/`explanation`/...) trên lesson từng leak trước đây → sau fix không còn tìm thấy gì. `packages/domain/src/curriculum.test.ts` giờ tự động chạy scan này trong CI mỗi lần `curriculum.ts` đổi (S2-058 xong). |

## C. API — `POST /api/lessons/:id/progress` — TEST SỐNG

| ID | Verdict | Bằng chứng sống |
|---|---|---|
| S2-021 | ✅ PASS | `not_started → in_progress`: `200 {"status":"in_progress"}`. |
| S2-022 | ✅ PASS | `in_progress → completed`: `200 {"status":"completed"}`; DB xác nhận `completed_at` được set. |
| S2-023 | ✅ PASS | `status="done"` → `400 INVALID_INPUT` (Zod enum error message rõ ràng), không chạm DB. |
| S2-024 | ✅ PASS (đã fix) | lesson ngẫu nhiên → `404 NOT_FOUND`. |
| S2-025 | ✅ PASS | Gửi kèm `"learnerId":"<learner-B-id>"` trong body → API bỏ qua field lạ, `200`; DB xác nhận row được ghi cho **learner A** (không phải B) — không có IDOR. |
| S2-026 | ✅ PASS | POST `completed` 3 lần liên tiếp → 3× `200`, DB xác nhận **chỉ 1 row** (upsert đúng theo PK composite), không duplicate. |
| S2-027 | ✅ **PASS — đã fix tạm thời (lần 8), chờ PM chốt chính thức** | `completed → in_progress`/`not_started` giờ trả `409 PROGRESS_REGRESSION`, không ghi đè. Xem mục "✅ Đã fix — lần 8". |
| S2-028 | ✅ **PASS — đã fix** | Giống S2-005 — xác nhận `401` JSON, không còn `307`. |
| S2-029 | ✅ **PASS — xác nhận sống ở tầng DB** | Dùng JWT thật của learner A gọi thẳng PostgREST (`POST /rest/v1/lesson_progress`, bypass hoàn toàn Next.js app) với `learner_id` = learner B → **`403`**, `"new row violates row-level security policy for table lesson_progress"`. RLS chặn đúng như suy luận tĩnh (USING tái dùng làm WITH CHECK ngầm định) — **đã xác minh, không còn là giả định**. |
| S2-030 | ✅ PASS | 2 request `in_progress`/`completed` bắn đồng thời cùng learner+lesson → cả 2 đều `200`, không lỗi, không deadlock; kết quả cuối cùng nhất quán là 1 trong 2 giá trị (`completed` — request nào chạy sau thắng). |

## D–I — Vẫn ở mức code review (chưa mở được browser thật)

Các mục sau **không đổi kết luận** so với lần đối chiếu code-review trước — môi
trường này chưa có browser thật (Playwright/manual) để xác nhận trực quan
(responsive, dark mode, scroll performance, DOM/devtools inspection). Xem chi
tiết đầy đủ từng ID trong lịch sử file này (git blame) hoặc mục tóm tắt bên dưới;
tóm tắt lại các phát hiện chưa đổi:

- **S2-031/032/033/037**: PASS theo code (data thật + progressStatus đúng, Link route đúng), chưa xác nhận visual.
- **S2-038**: `TheoryBlock` chỉ render plain text, không có rich text (heading/list/bold) — gap tính năng, không phải bug.
- **S2-041**: ✅ Đã fix ở lần 6 — xem mục "✅ Đã fix — lần 6" phía trên.
- **S2-042/043/045/048**: ✅ PASS xác nhận sống — S2-045 (XSS) đã test trực tiếp: seed `<script>alert(1)</script>` + `onerror=alert(2)` vào block theory, tải trang → HTML thật **không chứa `<script>alert` sống** (0 match), chỉ chứa bản đã escape `&lt;script&gt;` trong dữ liệu hydrate — không thực thi được. S2-048 (formula lỗi cú pháp `\frac{1}{`) → trang vẫn `200`, không crash.
- **S2-047/050/051**: chưa đổi — cần browser thật cho responsive/dark mode; `displayMode:true` cứng (không có inline) đã xác nhận qua code.
- **S2-044/046/049/057**: vẫn BLOCKED, cần browser/profiler thật.
- **S2-052/053**: chưa đổi — mini_quiz Sprint 2 chỉ là placeholder tĩnh phía FE (`ComingSoonBlock`), nhưng lưu ý mục 🚨 #2 ở trên: dù FE chưa hiển thị, **API đã lộ đáp án** nếu content có field đó — S2-053 test case chỉ nhìn DOM/Network qua browser sẽ **bỏ sót** phát hiện này vì cần soi đúng raw JSON của `/api/lessons/:id`, không chỉ Elements tab.
- **S2-054/055/056**: ✅ Đã chốt ở lần 9 — giữ nguyên cơ chế nút bấm thủ công, test case đã sửa lại để khớp (xem `docs/qa/test-cases/sprint-2-content-lesson-reader.md` mục H). Không còn là gap mở. Riêng S2-056 vẫn còn 1 quan sát chưa fix: `handleMarkComplete` không có try/catch quanh `fetch`, nên mất mạng lúc bấm nút có thể khiến nút kẹt ở "Đang lưu..." — đã ghi rõ trong test case, để tuỳ chọn fix sau nếu cần.
- **S2-058**: ✅ Đã xong ở lần 10 — xem mục đầu file.
- **S2-059**: ✅ PASS xác nhận thiết kế (revalidate:300s) — chưa test full 300s window (tốn thời gian, không ưu tiên).
- **S2-060**: ✅ PASS xác nhận sống — gọi liên tiếp `/courses/{toan-1}` → `/courses/{toan-12}` → `/courses/{toan-1}` lại, nội dung trả về đúng course tương ứng mỗi lần, **không lẫn cache** dù cache key array là hằng số `["course-content"]` (Next.js tự đưa arguments vào key). S2-008 đã fix ở lần 7 bằng `isLearnerInProgram()` bọc ngoài cache (không đưa `learnerId` vào cache key, giữ nguyên kiến trúc cache).

---

## Thống kê (sau khi có test sống + fix lần 3–10)

- ✅ PASS xác nhận sống: 32 (toàn bộ mục A/B/C, gồm S2-005/008/011/012/014/018/019/020/028/041 sau fix, cộng S2-045/048/060)
- ❌ FAIL Critical xác nhận sống, **CHƯA fix**: **0** — không còn gap Critical nào.
- ⚠️ Gap cần PM chốt (không phải bug): 0 — S2-054/055/056 đã chốt ở lần 9 (giữ nguyên nút bấm), S2-027 đã fix tạm ở lần 8 (vẫn nên xin PM xác nhận chính thức nhưng không còn chặn gì).
- Còn lại (D/E/F phần lớn, S2-009/044/046/049/057): vẫn ở mức code-review/BLOCKED, cần browser thật + đo hiệu năng thật.

## Việc bắt buộc phải làm tiếp

1. Mở browser thật (Playwright) để chạy các mục D/E/F còn lại (responsive, dark
   mode, scroll performance, ảnh lỗi, DOM/devtools cho S2-053).
2. Xác nhận với PM/BE: S2-027 (đã tạm chặn đi lùi ở lần 8, cần PM xác nhận đúng
   hướng — hay cần cho phép lại kèm điều kiện khác), S2-038 (rich text theory),
   S2-047 (formula inline mode), S2-052 (mini_quiz UI thật hay vẫn placeholder ở
   Sprint 2). S2-054/055/056 đã tự chốt xong ở lần 9 (giữ nút bấm), không cần hỏi
   thêm trừ khi PM muốn đổi lại.

~~1. Viết script quét field cấm trong `lesson_block.content` và gắn vào CI (S2-058)~~
— ✅ đã xong ở lần 10.
4. ✅ **Đã xong** — `supabase db push` đã áp 2 migration mới
   (`20260831000000_fix_lesson_rls_parent_course_scope.sql`,
   `20260831010000_fix_course_rls_program_scope.sql`) lên DB dev thật
   (`bkmukufpavfmuhakyrad`). `supabase migration list` xác nhận local = remote cho
   toàn bộ 6 migration.

## Ghi chú môi trường test

- Supabase local qua Docker (`sg docker -c "supabase start"` — user chưa ở group
  `docker`, cần `newgrp docker`/session mới để hết phải dùng `sg`).
- `.env` gốc (trỏ DB dev từ xa) đã backup tại `.env.remote-backup` — **cần khôi phục
  lại trước khi dùng `pnpm dev` cho việc khác**, tránh nhầm lẫn ghi dữ liệu test vào
  local thay vì dev thật hoặc ngược lại.
- Learner test: `learner-a@test.local` (member `toan-1`), `learner-b@test.local`
  (member `tieng-anh-6`) — tồn tại trong Supabase Auth **local** only, không ảnh
  hưởng DB dev thật.
- Fixture thêm vào DB local (không có trong seed script chính thức): course draft
  `toan-1-draft`, course published rỗng `toan-1-empty`, lesson draft trong module
  published, block `mini_quiz`/`demo`/`practice_ref` thêm vào lesson
  `family-vocabulary`, 1 block `unknown_type` (tạm bypass constraint), 1 block
  `formula` lỗi cú pháp trong lesson `logarit-va-tinh-chat`, nội dung XSS test trong
  1 block theory. **Toàn bộ chỉ tồn tại trên Supabase local**, không đụng DB dev thật.
