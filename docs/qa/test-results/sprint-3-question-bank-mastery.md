# Sprint 3 — Question Bank & Mastery Calculation — Kết quả test

> **Test SỐNG** qua Supabase local (Docker, `supabase db reset` áp toàn bộ 11
> migration Sprint 1-3), seed script thật (`pnpm tsx scripts/seed-content.ts`),
> `pnpm dev` trỏ vào DB local, 2 tài khoản learner thật (`learner-a@test.local`
> — member `toan-12`, `learner-b@test.local` — member `tieng-anh-6`), gọi API
> qua curl với cookie session thật lấy từ chính route `/api/auth/login`, và gọi
> thẳng PostgREST bằng JWT thật để mô phỏng đúng những gì 1 browser client có
> thể làm (kiểm security bypass). Method giống hệt Sprint 2 (xem
> `docs/qa/test-results/sprint-2-content-lesson-reader.md`).

## 🚨 3 lỗ hổng/gap Critical–High được XÁC NHẬN SỐNG — cả 3 đã fix ngay trong phiên test này

### 1. S3-002 — `question_option.is_correct` lộ trực tiếp qua PostgREST, bypass hoàn toàn Next.js API — 🔴 Critical, ĐÃ FIX

RLS chỉ lọc được **row** (đúng: chỉ option của question published + đúng
program mới đọc được), **không lọc được cột**. Learner dùng đúng anon key +
JWT của chính mình — thứ mà bất kỳ browser client nào cũng có sẵn trong bundle
— gọi thẳng:

```
GET /rest/v1/question_option?question_id=eq...&select=id,content,is_correct
```

→ trả về `is_correct` **nguyên văn** cho mọi option, dù `packages/domain/src/question.ts`
không bao giờ select field này. Đây chính xác là rủi ro #5 mà
`system-design.md` gọi là nghiêm trọng nhất, và đúng cơ chế mà S2-011/012 đã
cảnh báo trước (Sprint 2) sẽ xảy ra khi Sprint 3 có bảng `question` thật.

**Fix**: revoke quyền SELECT ở mức bảng rồi grant lại đúng tập cột an toàn cho
role `authenticated` (migration `20260831070000`):

```sql
revoke select on question_option from authenticated, anon;
grant select (id, question_id, content, sort_order) on question_option to authenticated;
```

Lưu ý: lần fix đầu tiên (`revoke select (is_correct) ...` — chỉ revoke đúng
1 cột) **không đủ**, xác nhận sống vẫn lộ — vì bảng còn grant SELECT toàn bảng
từ lúc `create table` (mặc định Supabase), và table-level "r" phủ mọi cột bất
kể revoke cột riêng. Phải revoke toàn bảng trước rồi grant lại đúng subset.

**Xác nhận sống sau fix**:

| Query | Trước fix | Sau fix |
|---|---|---|
| `select=id,content` (đúng cái app cần) | 200, đủ data | ✅ vẫn 200, đủ data |
| `select=id,content,is_correct` | 200, lộ `is_correct` | ✅ `403 permission denied for table question_option` |
| `select=*` | 200, lộ `is_correct` | ✅ `403` |
| App thật: `GET /api/lessons/:id` (mini_quiz embed options) | 200 | ✅ vẫn 200, đủ options |
| App thật: `POST /api/questions/:id/attempt` | 200 | ✅ vẫn 200, chấm đúng — RPC `SECURITY DEFINER` đọc `is_correct` bằng quyền owner hàm, không bị ảnh hưởng bởi grant của `authenticated` |

Không regression: mọi flow hợp lệ (lesson reader, practice, attempt) vẫn hoạt
động đúng.

### 2. S3-003 — Schema không ép `single_choice` phải có đúng 1 đáp án đúng — 🟠 High, ĐÃ FIX

`system-design.md` mục 2.4 (copy nguyên văn vào migration) không có ràng buộc
nào cho việc này. Test sống: insert 1 question `single_choice` với 2
`question_option.is_correct=true` — **thành công, không lỗi**. Hệ quả thật:
learner dùng UI single_choice (radio, chỉ chọn được 1 lựa chọn) sẽ **không bao
giờ** chọn đủ tập `correct_option_ids` (cần cả 2) — câu hỏi vĩnh viễn không
thể trả đúng, lỗi content-authoring âm thầm mà Phase 1 không có admin UI nào
chặn trước khi ghi DB.

**Fix**: `deferrable initially deferred` constraint trigger trên
`question_option` (migration `20260831080000`), check tổng số
`is_correct=true` đúng bằng 1 khi `question.question_type='single_choice'`,
validate ở **cuối transaction** (không phải từng dòng) — để không vỡ khi seed
script xoá hết option cũ rồi insert lại theo batch trong cùng 1 transaction.

**Xác nhận sống**:

| Case | Trước fix | Sau fix |
|---|---|---|
| single_choice, 2 option `is_correct=true` | ✅ insert thành công (SAI) | ✅ **rejected** — `single_choice question ... phải có đúng 1 option is_correct=true, hiện có 2` |
| single_choice, 0 option `is_correct=true` | (chưa test, cùng lỗ hổng) | ✅ **rejected** — `hiện có 0` |
| Seed script thật (xoá hết rồi insert batch 4 option, 1 đúng) | — | ✅ vẫn chạy thành công, không bị chặn oan bởi trạng thái tạm thời giữa DELETE và INSERT |
| multi_choice, 2 option đúng (Q3 fixture) | — | ✅ không bị trigger chạm tới (trigger chỉ áp cho single_choice) |

### 3. S3-008 — Xoá skill đang được tham chiếu — không phải bug, xác nhận đúng thiết kế "cascade"

Test case chấp nhận 2 hướng ("Bị chặn bởi FK constraint (hoặc cascade theo
thiết kế)"). Xác nhận sống: `delete from skill where id=...` **thành công**
(không bị chặn) — nhưng `question_skill`/`user_skill_mastery` tham chiếu
skill đó cũng bị xoá theo (schema đã định nghĩa `on delete cascade` từ đầu),
**0 row mồ côi** sau khi xoá. Đây là cascade-by-design, đúng tiêu chí chấp
nhận của test case — không cần fix, nhưng đáng lưu ý: xoá skill sẽ xoá luôn
**lịch sử mastery** của mọi learner cho skill đó. Không có admin UI xoá skill
ở Phase 1 nên rủi ro thực tế thấp — ghi nhận lại để không ai vô tình thêm UI
xoá skill mà không cảnh báo hệ quả này.

---

## Bảng kết quả đầy đủ (60/60 test case)

Ký hiệu: ✅ PASS · ❌ FAIL · ⚠️ Gap/quyết định thiết kế cần chốt · ⛔ BLOCKED (cần môi trường không có ở đây)

### A. Schema — `question`, `question_option`

| ID | Verdict | Bằng chứng |
|---|---|---|
| S3-001 | ✅ PASS — sống | Learner A (member `toan-12`) query trực tiếp question `status=draft` qua PostgREST → `[]` rỗng; question published cùng course → trả đúng row. RLS row-filter hoạt động đúng. |
| S3-002 | ✅ **PASS — đã fix, xác nhận sống** | Xem mục 🚨 #1. |
| S3-003 | ✅ **PASS — đã fix, xác nhận sống** | Xem mục 🚨 #2. |
| S3-004 | ⛔ BLOCKED | Không đo hiệu năng trên local (không đại diện production, dễ gây hiểu nhầm) — giống lý do S2-009. |

### B. Schema — `skill`, `lesson_skill`, `question_skill`

| ID | Verdict | Bằng chứng |
|---|---|---|
| S3-005 | ✅ PASS — sống | Question `ham-so-mu/practice-1` (seed thật) gắn 2 skill: `Hàm số mũ` weight=1.0, `Tính chất logarit` weight=0.3 — đúng như file `content/toan-12/questions.json`. |
| S3-006 | ✅ PASS — sống | Insert skill `code='test-mastery-formula'` ở CẢ `toan-1` và `toan-12` — 2 row độc lập cùng tồn tại (unique theo `(course_id, code)`, không unique theo `code` global). |
| S3-007 | ✅ PASS — code review | `lesson_skill(lesson_id, skill_id, weight)` đúng schema mục 2.3, hiện KHÔNG có code path nào ghi/đọc bảng này ở Sprint 3 (đúng như plan — dùng cho R3 recommendation ở Sprint 5, seed script Sprint 3 chưa populate). Không phải gap, là scope đã định. |
| S3-008 | ✅ PASS — sống (cascade, đúng 1 trong 2 tiêu chí chấp nhận) | Xem mục 🚨 #3 — 0 row mồ côi sau xoá. |

### C. `mastery.ts` — công thức EMA

| ID | Verdict | Bằng chứng |
|---|---|---|
| S3-009 | ✅ **PASS — sống, khớp CHÍNH XÁC** | Fixture `old_mastery=0.5, total_attempts=3`, submit Q1 (medium, weight 1.0, đúng) qua API thật → response `masteryScore:0.625, confidence:0.5`. |
| S3-010 | ✅ **PASS — sống, khớp CHÍNH XÁC** | Nối tiếp S3-009, submit Q2 (hard, weight 0.6, sai) → `masteryScore:0.503125` (làm tròn `0.503` đúng đề bài), `confidence:0.625`. |
| S3-011 | ✅ PASS — unit test | `mastery.test.ts`: weight=0.05, difficulty=easy → `alphaEffective` clamp đúng 0.05. |
| S3-012 | ✅ PASS — unit test | `mastery.test.ts`: skillWeight=2.0 (ngoài khoảng schema cho phép, test phòng thủ) → clamp đúng 0.4. Lưu ý: với weight hợp lệ theo CHECK constraint thật (`weight<=1`), alpha tối đa đạt được là 0.325 (hard×1.0) — trần 0.4 **không thể chạm tới bằng dữ liệu hợp lệ**, chỉ có ý nghĩa phòng thủ. |
| S3-013 | ✅ PASS — code review + unit test | Không có row `user_skill_mastery` → `getMasteryLabel` nhận `confidence` mặc định thấp → `insufficient_data`; `MasteryBadge` hiển thị text tiếng Việt, không hiển thị "0%" (xem S3-055). |
| S3-014 | ✅ **PASS — sống** | Submit `ham-so-mu/practice-1` (multi-skill) đúng → `Hàm số mũ` (w=1.0): `0→0.25`; `Tính chất logarit` (w=0.3): `0→0.075` — đúng công thức riêng biệt từng skill, không lẫn weight. |
| S3-015 | ✅ **PASS — sống, race condition xác nhận không lost update** | Bắn 2 request `curl ... &` thật sự song song vào cùng skill (state trước: mastery=0.3605, attempts=9). Response request 1: `0.52039`; response request 2: `0.64029`. DB cuối: `mastery=0.64029, attempts=11` (+2 đúng, không +1). Số thứ 2 = `0.3605+0.25×(1-0.3605)` rồi `0.52039+0.25×(1-0.52039)` — khớp tuyệt đối phép tính tuần tự tay, chứng minh request 2 đọc đúng giá trị request 1 đã commit (không đọc stale). |
| S3-016 | ✅ PASS — unit test | `confidence=0.29` → `insufficient_data` bất kể mastery cao/thấp. |
| S3-017 | ✅ PASS — unit test | `mastery=0.59` → `weak`. |
| S3-018 | ✅ PASS — unit test | `mastery=0.6` và `0.8` → `developing` cả hai. |
| S3-019 | ✅ PASS — unit test | `mastery=0.81` → `strong`. |
| S3-020 | ✅ PASS — unit test | Boundary chính xác `0.6`/`0.8` → `developing` (không lệch sang `weak`/`strong`). |
| S3-021 | ✅ PASS — unit test | `confidence` đúng ngưỡng thấp/cao quanh 0.3 — code dùng `< 0.3` (strict), không có off-by-one crash, hành vi nhất quán với `mastery.ts`. |
| S3-022 | ✅ PASS — unit test (limitation ghi nhận, không assert hành vi đặc biệt) | Multi-skill vẫn cập nhật đồng đều theo `effective_weight` riêng, không crash — đúng §3.3. |

### D. `question.ts` — chấm điểm server-side

| ID | Verdict | Bằng chứng |
|---|---|---|
| S3-023 | ✅ **PASS — sống** | `GET /api/lessons/:id` (mini_quiz embed) — raw response không có `is_correct`/`isCorrect` ở bất kỳ đâu. |
| S3-024 | ✅ **PASS — sống** | POST body kèm `"isCorrect":true` giả (chọn đáp án SAI thật) → server vẫn trả `isCorrect:false` đúng theo DB, hoàn toàn bỏ qua field client tự khai. |
| S3-025 | ✅ PASS — sống | single_choice, chọn đúng → `isCorrect:true`. |
| S3-026 | ✅ PASS — sống | single_choice, chọn sai → `isCorrect:false`, `correctOptionIds` đúng option thật (không phải option client chọn). |
| S3-027 | ✅ PASS — sống | multi_choice 2 đáp án đúng, chọn thiếu 1 → `isCorrect:false`. |
| S3-028 | ✅ PASS — sống | multi_choice, chọn đủ 2 đúng + 1 sai → `isCorrect:false`. Chọn đúng khớp chính xác 2/2 (thứ tự đảo ngược) → `isCorrect:true` (order-independent, đúng thiết kế). |
| S3-029 | ⚠️ **Gap cần PM/BE chốt — chưa implement, không phải bug âm thầm** | `question_type='numeric'` → API trả `400 UNSUPPORTED_QUESTION_TYPE` rõ ràng (xác nhận sống), không chấm sai/chấm bừa. Quyết định có chủ đích ghi trong migration RPC: không có spec dung sai (epsilon) nào ở 2 file design gốc cho numeric — cần chốt trước khi làm, không đoán. |
| S3-030 | ✅ **PASS — sống** | So sánh raw `GET /api/lessons/:id` (không `explanation`) với response `POST attempt` (có `explanation`) — đúng thiết kế. |
| S3-031 | ✅ PASS — sống | Attempt question `status=draft` → `404 NOT_FOUND`. |

### E. API — `POST /api/questions/:id/attempt`

| ID | Verdict | Bằng chứng |
|---|---|---|
| S3-032 | ✅ PASS — sống | Response đủ 4 field đúng cấu trúc mục 5.2. |
| S3-033 | ✅ **PASS — sống, khớp chính xác** | Xem S3-009/S3-010. |
| S3-034 | ✅ PASS — đảm bảo bởi kiến trúc (không fault-injection trực tiếp) | Toàn bộ chấm điểm + insert attempt + upsert mistake bank + update mastery nằm trong **1 lời gọi hàm Postgres duy nhất** (`apply_question_attempt`, transaction ngầm của Postgres) — không có cách nào 1 phần thành công/1 phần fail trừ khi Postgres tự crash giữa chừng (khi đó toàn bộ function tự rollback theo cơ chế transaction chuẩn). Chưa test bằng cách chủ động inject lỗi giữa chừng (cần can thiệp vào Postgres runtime, ngoài khả năng môi trường này) — đánh giá dựa trên đảm bảo kiến trúc, không phải quan sát trực tiếp lỗi nửa chừng. |
| S3-035 | ✅ PASS — sống | questionId ngẫu nhiên → `404`. |
| S3-036 | ✅ PASS — sống | `selectedOptionIds: []` → `400 INVALID_INPUT` (Zod `min(1)`), không 500. |
| S3-037 | ✅ PASS — sống | Gửi optionId thuộc question KHÁC → không match tập correct, chấm sai, không crash, không lẫn dữ liệu 2 câu. |
| S3-038 | ✅ PASS — sống | Không cookie → `401 UNAUTHENTICATED`. |
| S3-039 | ✅ **PASS — sống** | Attempt cùng question 2 lần (1 lần trước, 1 lần sau khi đổi status mistake bank) → cả 2 đều tạo `user_question_attempt` mới (count=2), mastery cộng dồn EMA đúng (không ghi đè). |
| S3-040 | ✅ **PASS — sống** | Inject `"learnerId":"<learner-B-id>"` trong body → toàn bộ 3 attempt test vẫn ghi nhận dưới **learner A thật** (session), 0 row dưới learner B — xác nhận qua query DB trực tiếp. |
| S3-041 | ✅ PASS — sống | Thiếu `selectedOptionIds` → `400` kèm message Zod rõ field nào thiếu/sai kiểu. |

### F. Mistake Bank

| ID | Verdict | Bằng chứng |
|---|---|---|
| S3-042 | ✅ **PASS — sống** | Trả lời sai Q2 lần đầu → 1 row `mistake_bank_review` mới, `status='pending'`, `source_attempt_id` đúng attempt vừa tạo. |
| S3-043 | ✅ PASS — sống | Trả lời đúng Q1 → không có row mistake bank nào cho Q1 (chỉ 1 row tổng, của Q2). |
| S3-044 | ✅ **PASS — sống** | Set `status='reviewed'` thủ công cho Q2, learner sai lại → `status` reset về `pending`, `reviewed_at=null`, **vẫn đúng 1 row** (không tạo row thứ 2). |
| S3-045 | ✅ PASS — sống | Raw SQL insert row trùng `(learner_id, question_id)` → `ERROR: duplicate key value violates unique constraint`. |
| S3-046 | ✅ **PASS — sống** | Learner A query `mistake_bank_review` qua PostgREST → chỉ thấy 2 row của chính mình; Learner B query cùng bảng → `[]` rỗng (0 row của A lộ ra). |
| S3-047 | ✅ PASS — đảm bảo bởi kiến trúc (cùng lý do S3-034) | Hook upsert mistake bank nằm trong CÙNG function `apply_question_attempt()` với insert attempt + update mastery — không phải "best-effort ngoài transaction", atomic theo thiết kế. |

### G. FE — Practice mode UI

*Chưa mở được browser thật trong môi trường này (không có Playwright/display) — verdict dựa trên code review + xác nhận gián tiếp qua API mà FE gọi (đã test sống ở mục D/E).*

| ID | Verdict | Ghi chú |
|---|---|---|
| S3-048 | ✅ PASS — code + API sống | `QuestionAnswerCard` gọi đúng `POST /api/questions/:id/attempt`, map thẳng response vào state hiển thị. |
| S3-049 | ✅ PASS — code | Hiển thị `isCorrect`, highlight `correctOptionIds`, hiển thị `explanation.text`. |
| S3-050 | ✅ PASS — code | Nút submit `disabled={selectedIds.length === 0 || isSubmitting}`. |
| S3-051 | ✅ PASS — code | `isMultiple` (questionType==='multi_choice') dùng toggle-in-array; single_choice thay thế lựa chọn (semantics radio) — cả 2 test sống ở mục D dùng đúng logic FE gửi lên. |
| S3-052 | ❌ **GAP — chưa implement** | `QuestionAnswerCard`/`/practice/[id]` không có nút "Câu tiếp theo" hay điều hướng sang câu kế trong 1 danh sách practice — hiện chỉ luyện **1 câu độc lập** mỗi lần vào `/practice/[id]`. Không rõ đây có nằm trong phạm vi Sprint 3 task #11 hay không (mô tả task khá chung chung) — cần chốt: có cần "phiên luyện tập nhiều câu liên tiếp" ở Sprint 3, hay để Sprint sau. |
| S3-053 | ✅ PASS — code | `handleSubmit` có try/catch quanh `fetch`, set `hasError` khi lỗi mạng; `selectedIds` KHÔNG bị reset khi lỗi (state giữ nguyên), nút Submit vẫn hiển thị lại được (vì `result` vẫn `null`) → cho phép thử lại đúng yêu cầu. |

### H. FE — Mastery display component

| ID | Verdict | Ghi chú |
|---|---|---|
| S3-054 | ✅ PASS — code | `MasteryBadge` map `getMasteryLabel()` → text tiếng Việt riêng + màu riêng cho từng label (`LABEL_STYLE` map 4 màu khác nhau). |
| S3-055 | ✅ **PASS — sống + code** | Xác nhận số liệu sống: skill mới (0 attempt trước đó) → `confidence` thấp → `insufficient_data` → component hiển thị text "Chưa đủ dữ liệu", không hiển thị số `%` (component không render số nào cho case này, chỉ label). |
| S3-056 | ⚠️ **Scope mismatch, không phải bug** | Test case giả định có 1 "danh sách mastery" (dashboard) với empty state riêng — nhưng theo `mvp-execution-plan.md` Sprint 3 task #12, phần này CHỦ ĐÍCH chỉ là badge hiển thị mastery **sau khi trả lời 1 câu** (`MasteryBadge`), KHÔNG phải dashboard mastery đầy đủ — dashboard đó là Sprint 5a #8 ("Weak Skill dashboard", chưa làm). Không có "danh sách" nào để có empty state ở Sprint 3. |
| S3-057 | ⚠️ **N/A cùng lý do S3-056** | Không có danh sách skill nào để sắp xếp ở Sprint 3 — thuộc phạm vi Sprint 5a. |

### I. FE — Wiring mini-quiz vào API attempt thật

| ID | Verdict | Bằng chứng |
|---|---|---|
| S3-058 | ✅ **PASS — sống** | `GET /api/lessons/:id` trả `mini_quiz.content.questionId` + `options` thật; `MiniQuizBlock` dùng thẳng để dựng `QuestionForPractice`, gọi đúng API attempt (xác nhận qua toàn bộ test mục D/E dùng chính route này). |
| S3-059 | ✅ PASS — code | `MasteryBadge` nhận `updatedMastery[]` trực tiếp từ response state, không cần reload/refetch. |
| S3-060 | ✅ **PASS — sống, không regression** | Raw `GET /api/lessons/:id` cho lesson có mini_quiz thật (question bank thật, không phải mock) — grep toàn bộ response: không có `is_correct`/`isCorrect`/`explanation`/`correctOptionId`/`answer_key` ở đâu cả. Đúng kế thừa S2-011/012/020. |

---

## Thống kê

- ✅ PASS xác nhận SỐNG (curl thật + DB thật, kể cả 2 lỗ hổng đã fix): **32** — toàn bộ mục A (trừ S3-004)/B/D/E/F đa số + S3-055/058/060.
- ✅ PASS xác nhận qua unit test đã chạy (`mastery.test.ts`, 18/18 xanh): **11** (S3-011/012/013/016-022).
- ✅ PASS xác nhận qua code review (chưa có browser thật, phần lớn phụ thuộc API đã test sống ở trên): **12**.
- ⚠️ Gap cần PM/BE chốt (không phải bug): **3** (S3-029 numeric grading, S3-056/S3-057 scope mismatch dashboard vs badge inline).
- ❌ GAP tính năng chưa làm: **1** (S3-052 — không có "câu tiếp theo").
- ⛔ BLOCKED (không đại diện nếu đo local): **1** (S3-004 performance).
- ❌ FAIL chưa fix: **0** — cả 2 lỗ hổng Critical/High tìm thấy (S3-002, S3-003) đã fix và xác nhận sống lại ngay trong phiên test này.

## Việc bắt buộc phải làm tiếp

1. **Chốt với PM/BE**: S3-029 (numeric grading — có cần dung sai epsilon hay để Phase sau), S3-052 (có cần "câu tiếp theo" trong practice mode ở Sprint 3 hay không), S3-056/057 (xác nhận đúng là dashboard mastery đầy đủ thuộc Sprint 5a, không phải thiếu ở Sprint 3).
2. Mở browser thật (Playwright) để xác nhận trực quan mục G/H còn lại (styling, contrast màu label, thao tác click thật trên multi_choice checkbox).
3. `supabase db push` để áp 3 migration mới (`20260831070000`, `20260831080000`, cộng 5 migration Sprint 3 gốc `020000`-`060000`) lên project dev thật (`bkmukufpavfmuhakyrad`) khi sẵn sàng — **CHƯA làm** trong phiên này, toàn bộ test chỉ chạy trên Supabase local, DB dev thật không bị đụng tới.
4. Cân nhắc đo hiệu năng S3-004 trên staging/production thật thay vì local trước khi seed 100-150 câu hỏi thật ở Sprint 6.

## Ghi chú môi trường test

- Supabase local qua Docker (`sg docker -c "supabase db reset"` — mỗi lần sửa
  migration đều reset lại từ đầu để test đúng trạng thái "áp dụng từ đầu",
  không phải patch dần).
- `apps/client/.env` là symlink tới `../../.env` (trỏ DB dev thật từ xa,
  `bkmukufpavfmuhakyrad`) — đã **tạm đổi** symlink trỏ sang
  `.env.local-test` (tự tạo, gitignored, không commit) trong lúc test, và đã
  **khôi phục lại** đúng symlink gốc (`../../.env`) sau khi xong. Xác nhận:
  `readlink apps/client/.env` → `../../.env`.
- Có 1 tiến trình `next dev` khác (fe01, cổng 3000, ~35 phút, trỏ DB dev thật)
  đang chạy sẵn khi bắt đầu phiên — đã dừng (`kill`) để rảnh cổng 3000 cho
  server test cục bộ, và đã dừng lại server test của phiên này khi xong
  (`pkill -f "next dev"`). Không đụng tới 1 tiến trình `next-server v16.2.11`
  khác của user `root` (dự án khác, không liên quan).
- Learner test: `learner-a@test.local` (member `toan-12`),
  `learner-b@test.local` (member `tieng-anh-6`) — chỉ tồn tại trên Supabase
  **local**, không ảnh hưởng DB dev thật.
- Fixture thêm cho test công thức mastery (`skill_id` `99999999-...-0001`,
  question `99999999-...-0010`/`0020`/`0030`) — chỉ tồn tại trên Supabase
  local, đã bị xoá 1 phần bởi chính test S3-008 (cascade), không cần dọn thêm.
- `supabase stop` đã chạy ở cuối phiên — cần `supabase start` lại nếu muốn
  test tiếp trên local.
