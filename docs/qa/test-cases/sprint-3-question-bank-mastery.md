# Sprint 3 — Question Bank & Practice + Mastery Calculation — Test Cases

> Phạm vi: `docs/plan/mvp-execution-plan.md` §4 (Sprint 3). Bao gồm schema `question`/`question_option`/`skill`/`question_skill`, `mastery.ts` (công thức EMA có trọng số độ khó), `question.ts` (chấm điểm server-side), API `POST /api/questions/:id/attempt`, và hook auto-ghi `mistake_bank_review`.
>
> **Trọng tâm rủi ro**: công thức mastery khó sửa sau khi merge, ảnh hưởng toàn bộ recommendation engine (Sprint 5) — mọi thay đổi `mastery.ts` bắt buộc chạy lại đúng ví dụ số đã tính tay ở `docs/design/study-platform-system-design.md` §3.2. Transaction `mastery.update()` + `user_question_attempt` phải atomic (chống race condition §3.3).
>
> Ký hiệu mức độ: 🔴 Critical · 🟠 High · 🟡 Medium · 🟢 Low
> Loại: Functional / Security / Edge case / Performance / Regression

---

## A. Schema — `question`, `question_option` + RLS

| ID | Test case | Mức độ | Loại | Precondition & Steps | Kết quả mong đợi |
|---|---|---|---|---|---|
| S3-001 | Learner chỉ đọc được question đã published | 🔴 Critical | Security | Có question `status=draft` và `status=published`. Learner query question list/detail. | Chỉ question published trả về; draft bị chặn bởi RLS hoặc filter tầng service. |
| S3-002 | RLS chặn learner đọc trực tiếp `question_option.is_correct` | 🔴 Critical | Security | Learner cố query bảng `question_option` trực tiếp qua Supabase client (không qua API). | RLS policy chặn hoàn toàn cột `is_correct` lộ ra client, hoặc chặn truy cập bảng này từ client role — chỉ service layer (server) mới đọc được. |
| S3-003 | Question có nhiều option, đúng 1 (single_choice) hoặc nhiều (multi_choice) đáp án đúng | 🟠 High | Functional | Seed 1 câu `single_choice` và 1 câu `multi_choice`. | Schema lưu đúng số lượng `is_correct=true` tương ứng loại câu hỏi; không có câu `single_choice` với >1 đáp án đúng. |
| S3-004 | Index published hoạt động đúng cho query danh sách câu hỏi lớn | 🟢 Low | Performance | Seed ≥500 question. Query lấy danh sách published theo filter (course/skill). | Query dùng index, thời gian phản hồi ổn định không tăng tuyến tính theo tổng số row. |

---

## B. Schema — `skill`, `lesson_skill`, `question_skill` (N-N có `weight`)

| ID | Test case | Mức độ | Loại | Precondition & Steps | Kết quả mong đợi |
|---|---|---|---|---|---|
| S3-005 | 1 question gắn nhiều skill với `weight` khác nhau | 🟠 High | Functional | Seed question Q2 gắn 2 skill: Logarithm (weight 0.6), skill khác (weight 0.4). | `question_skill` lưu đúng 2 row với đúng giá trị weight, tổng weight không bắt buộc = 1 nhưng phải >0. |
| S3-006 | Skill scope theo `course_id`, không global | 🔴 Critical | Functional | 2 course khác nhau cùng có skill tên giống nhau (VD "Logarithm" ở Toán 10 và Toán 12). | Đây là 2 row `skill` độc lập theo `course_id`, mastery tính riêng biệt cho từng course — không gộp chung (quyết định §8 #2 execution plan). |
| S3-007 | `lesson_skill` dùng để liên kết lesson với skill liên quan | 🟡 Medium | Functional | Lesson có mini_quiz test skill X. | `lesson_skill` có row (lesson_id, skill_id) tương ứng, dùng được cho recommendation R3 sau này (Sprint 5). |
| S3-008 | Xoá skill đang được `question_skill` tham chiếu | 🟡 Medium | Edge case | Thử xoá 1 skill đã có question gắn vào. | Bị chặn bởi FK constraint (hoặc cascade theo thiết kế) — không để `question_skill` mồ côi tham chiếu skill không tồn tại. |

---

## C. `mastery.ts` — domain service (công thức EMA)

Nguồn công thức: `docs/design/study-platform-system-design.md` §3.1–3.3.

```
difficulty_weight = { easy: 0.8, medium: 1.0, hard: 1.3 }[difficulty]
effective_weight  = difficulty_weight × question_skill.weight
α_effective       = clamp(0.25 × effective_weight, 0.05, 0.4)
new_mastery       = old_mastery + α_effective × (observed_score − old_mastery)
new_confidence    = min(1.0, new_total_attempts / 8)
label             = confidence < 0.3 ? insufficient_data
                     : mastery < 0.6 ? weak
                     : mastery <= 0.8 ? developing
                     : strong
```

| ID | Test case | Mức độ | Loại | Precondition & Steps | Kết quả mong đợi |
|---|---|---|---|---|---|
| S3-009 | 🔴 Ví dụ số Q1 — trả lời ĐÚNG, difficulty medium, weight 1.0 | 🔴 Critical | Regression | `old_mastery=0.5`, `total_attempts=3`, difficulty=medium, `question_skill.weight=1.0`, `is_correct=true`. Gọi `mastery.update()`. | `α_effective=0.25`; `new_mastery=0.625` (chính xác, không sai số làm tròn); `new_confidence=min(1.0, 4/8)=0.5`. |
| S3-010 | 🔴 Ví dụ số Q2 — trả lời SAI, difficulty hard, weight 0.6 (nối tiếp Q1) | 🔴 Critical | Regression | `old_mastery=0.625` (kết quả từ S3-009), `total_attempts=4`, difficulty=hard, `question_skill.weight=0.6`, `is_correct=false`. Gọi `mastery.update()`. | `effective_weight=1.3×0.6=0.78`; `α_effective=0.195`; `new_mastery=0.625+0.195×(0−0.625)=0.503`; `new_confidence=min(1.0, 5/8)=0.625`. |
| S3-011 | `α_effective` bị clamp ở biên dưới 0.05 | 🟠 High | Edge case | Chọn difficulty/weight sao cho `0.25×effective_weight < 0.05` (VD weight rất thấp, difficulty easy). Gọi `mastery.update()`. | `α_effective` được ép về đúng 0.05, không cho phép nhỏ hơn — 1 câu hỏi trọng số quá thấp vẫn có tác động tối thiểu. |
| S3-012 | `α_effective` bị clamp ở biên trên 0.4 | 🟠 High | Edge case | Chọn difficulty/weight sao cho `0.25×effective_weight > 0.4` (VD difficulty hard, weight cao bất thường >1 nếu schema cho phép). Gọi `mastery.update()`. | `α_effective` được ép về đúng 0.4 — không cho phép 1 câu hỏi làm mastery nhảy quá mạnh. |
| S3-013 | `total_attempts = 0` — chưa có dữ liệu mastery | 🟠 High | Edge case | Skill chưa từng được đo (`total_attempts=0`, không có row `user_skill_mastery`). Gọi API lấy mastery. | Service trả `confidence` rất thấp (`0/8=0` → label `insufficient_data`); domain/service KHÔNG trả "0%" như một con số mastery hợp lệ để tránh hiểu nhầm "kém" thay vì "chưa học" (§3.3). |
| S3-014 | Multi-skill: 1 câu hỏi cập nhật đúng nhiều skill với weight khác nhau trong cùng transaction | 🔴 Critical | Functional | Question Q2 gắn 2 skill (weight 0.6 và 0.4), learner trả lời. Gọi `mastery.update()`. | Cả 2 skill đều được cập nhật `mastery`/`confidence` riêng biệt theo đúng `effective_weight` của từng skill; không skill nào bị bỏ sót hoặc dùng nhầm weight của skill kia. |
| S3-015 | Race condition — 2 request cập nhật mastery cùng skill cùng lúc | 🔴 Critical | Security | Learner mở 2 tab, trả lời 2 câu hỏi cùng skill gần như đồng thời (bắn 2 request song song trong test). | `SELECT ... FOR UPDATE` khi đọc `old_mastery` đảm bảo request thứ 2 chờ request 1 commit xong mới đọc giá trị mới nhất — không có lost update (kết quả cuối phải phản ánh CẢ 2 lần cập nhật tuần tự, không phải chỉ 1). |
| S3-016 | Label = `insufficient_data` khi `confidence < 0.3` | 🟠 High | Functional | Dựng mastery với `total_attempts` tương ứng `confidence < 0.3` (VD 2/8=0.25) dù `mastery` có giá trị bất kỳ. | Label trả về `insufficient_data`, bất kể giá trị `mastery_score` cao hay thấp. |
| S3-017 | Label = `weak` khi `mastery < 0.6` và đủ confidence | 🟡 Medium | Functional | `confidence ≥ 0.3`, `mastery=0.503` (kết quả S3-010). | Label = `weak`. |
| S3-018 | Label = `developing` khi `0.6 ≤ mastery ≤ 0.8` | 🟡 Medium | Functional | `confidence ≥ 0.3`, `mastery=0.7`. | Label = `developing`. |
| S3-019 | Label = `strong` khi `mastery > 0.8` | 🟡 Medium | Functional | `confidence ≥ 0.3`, `mastery=0.85`. | Label = `strong`. |
| S3-020 | Boundary chính xác tại `mastery = 0.6` và `mastery = 0.8` | 🟠 High | Edge case | Test riêng 2 giá trị biên `mastery=0.6` và `mastery=0.8` với `confidence` đủ cao. | `0.6` → `developing` (không phải `weak`); `0.8` → `developing` (không phải `strong`) — đúng theo định nghĩa `weak(<0.6)/developing(0.6–0.8)/strong(>0.8)`. |
| S3-021 | Boundary chính xác tại `confidence = 0.3` | 🟠 High | Edge case | `total_attempts` cho `confidence` đúng bằng 0.3 (VD `2.4/8` — dùng giá trị `total_attempts` cho confidence sát 0.3 nhất có thể theo công thức). | Xác nhận rule dùng `<` hay `≤` tại biên 0.3 khớp đúng với triển khai thực tế của service (test này tồn tại để bắt off-by-one, giá trị kỳ vọng cụ thể lấy theo code, không giả định trước). |
| S3-022 | Limitation đã biết: multi-skill không "phân bổ đóng góp" khi 1 skill đúng nhờ skill khác | 🟢 Low | Edge case | Question multi-skill, learner trả lời đúng nhờ hiểu skill A dù yếu skill B. | Không cần assert hành vi đặc biệt — ghi nhận đây là limitation đã biết ở Phase 1 (§3.3), test chỉ xác nhận cả 2 skill vẫn được cập nhật đồng đều theo `effective_weight`, không crash. |

---

## D. `question.ts` — domain service (chấm điểm server-side)

| ID | Test case | Mức độ | Loại | Precondition & Steps | Kết quả mong đợi |
|---|---|---|---|---|---|
| S3-023 | Lấy câu hỏi để làm — `is_correct` bị strip khỏi DTO | 🔴 Critical | Security | Gọi hàm lấy question cho learner làm bài. | DTO trả về option list nhưng không có field `is_correct`/`is_correct` ở bất kỳ option nào. |
| S3-024 | Chấm điểm dựa vào `is_correct` đọc từ DB, không tin client | 🔴 Critical | Security | Client gửi `selectedOptionIds` kèm cố tình gửi thêm field `isCorrect: true` giả trong body request (nếu request schema không strict). | Service bỏ qua hoàn toàn field client tự khai; luôn tự so sánh `selectedOptionIds` với `is_correct=true` đọc từ DB để tính kết quả thật. |
| S3-025 | Chấm đúng cho `single_choice` | 🟠 High | Functional | Question single_choice có đúng 1 option đúng. Learner chọn đúng option đó. | Trả `isCorrect=true`. |
| S3-026 | Chấm sai cho `single_choice` | 🟠 High | Functional | Learner chọn option sai. | Trả `isCorrect=false`, kèm `correctOptionIds` đúng option đúng thật. |
| S3-027 | Chấm đúng cho `multi_choice` — chọn thiếu 1 đáp án đúng | 🟠 High | Functional | Question multi_choice có 2 đáp án đúng, learner chỉ chọn 1. | Trả `isCorrect=false` (phải chọn đủ và đúng tất cả option đúng, không thừa không thiếu). |
| S3-028 | Chấm đúng cho `multi_choice` — chọn thừa 1 đáp án sai kèm đáp án đúng | 🟠 High | Functional | Learner chọn đủ đáp án đúng + thêm 1 đáp án sai. | Trả `isCorrect=false`. |
| S3-029 | Chấm câu `numeric` (nếu có sai số cho phép) | 🟡 Medium | Functional | Question dạng `numeric` có đáp án số, learner nhập giá trị gần đúng trong sai số cho phép (nếu spec có dung sai) hoặc chính xác tuyệt đối. | Kết quả chấm khớp đúng logic dung sai đã định nghĩa trong domain — cần xác nhận với BE có áp dụng epsilon hay so khớp tuyệt đối. |
| S3-030 | `explanation` chỉ trả về sau khi đã chấm (không lộ trước) | 🟠 High | Security | So sánh response của "lấy câu hỏi để làm" (không có explanation) với response của "sau khi attempt" (có explanation). | `explanation` chỉ xuất hiện trong response attempt, không xuất hiện ở bước lấy câu hỏi ban đầu. |
| S3-031 | Câu hỏi không thuộc phạm vi cho phép của learner (VD chưa published) | 🟠 High | Security | Gọi attempt với `questionId` của câu draft. | 404, không cho phép chấm điểm câu hỏi chưa published. |

---

## E. API — `POST /api/questions/:id/attempt`

Response mẫu: `{ isCorrect, correctOptionIds, explanation, updatedMastery[] }`.

| ID | Test case | Mức độ | Loại | Precondition & Steps | Kết quả mong đợi |
|---|---|---|---|---|---|
| S3-032 | Submit attempt hợp lệ, trả đủ 4 field response | 🔴 Critical | Functional | POST với `selectedOptionIds` hợp lệ, `timeSpentSeconds`. | 200, response có đủ `isCorrect`, `correctOptionIds`, `explanation`, `updatedMastery` đúng cấu trúc mục 5.2 design doc. |
| S3-033 | `updatedMastery` phản ánh đúng giá trị mới sau `mastery.update()` | 🔴 Critical | Regression | Dùng đúng input ví dụ Q1/Q2 (S3-009, S3-010). | `updatedMastery[].masteryScore` khớp chính xác `0.625` (Q1) / `0.503` (Q2), `confidence` khớp `0.5`/`0.625`. |
| S3-034 | `user_question_attempt` và `mastery.update()` cùng 1 transaction | 🔴 Critical | Functional | Giả lập lỗi giữa chừng (VD mastery.update ném exception sau khi đã ghi attempt — dùng mock/fault injection). | Toàn bộ transaction rollback — không được để xảy ra trạng thái "đã ghi `user_question_attempt` nhưng mastery chưa cập nhật" hoặc ngược lại. |
| S3-035 | `questionId` không tồn tại | 🟡 Medium | Functional | POST attempt với id ngẫu nhiên. | 404. |
| S3-036 | Gửi `selectedOptionIds` rỗng | 🟡 Medium | Edge case | POST với `selectedOptionIds: []`. | 400, hoặc xử lý như "chọn sai hoàn toàn" tuỳ theo spec — không được 500. |
| S3-037 | Gửi `optionId` không thuộc question đó (option của câu khác) | 🟠 High | Security | POST attempt questionId=A nhưng `selectedOptionIds` chứa option thuộc questionId=B. | 400, hoặc bị coi là sai — không crash, không đối chiếu nhầm dữ liệu giữa 2 câu hỏi. |
| S3-038 | Unauthenticated request | 🟠 High | Security | Không có session. | 401. |
| S3-039 | Attempt cho câu hỏi đã làm trước đó (làm lại nhiều lần khi practice) | 🟡 Medium | Functional | Learner đã attempt questionId=X 1 lần, attempt lại lần 2. | Cho phép (practice mode không giới hạn số lần); mỗi lần đều tạo `user_question_attempt` mới và cập nhật mastery theo state mới nhất (EMA cộng dồn, không ghi đè). |
| S3-040 | Không thể attempt hộ learner khác | 🔴 Critical | Security | Thử inject `learner_id` khác trong request body. | API luôn lấy learner từ session, bỏ qua giá trị client gửi. |
| S3-041 | `packages/contracts` DTO validate đúng shape request/response | 🟡 Medium | Functional | Gửi request thiếu field bắt buộc (VD thiếu `selectedOptionIds`). | Zod schema reject với 400 kèm thông báo lỗi rõ field nào thiếu/sai kiểu. |

---

## F. Mistake Bank — schema + hook auto-upsert

Schema: `mistake_bank_review(learner_id, question_id, source_attempt_id, status, added_at, reviewed_at)`, `unique(learner_id, question_id)`.

| ID | Test case | Mức độ | Loại | Precondition & Steps | Kết quả mong đợi |
|---|---|---|---|---|---|
| S3-042 | Trả lời sai lần đầu → tự động thêm vào mistake bank | 🔴 Critical | Functional | Learner chưa từng làm sai câu hỏi Q. Attempt Q, trả lời sai. | 1 row mới trong `mistake_bank_review` với `status='pending'`, `source_attempt_id` trỏ đúng attempt vừa tạo, không cần learner bấm nút thêm thủ công. |
| S3-043 | Trả lời đúng → KHÔNG thêm vào mistake bank | 🟠 High | Functional | Learner attempt Q, trả lời đúng. | Không có row mới trong `mistake_bank_review` cho question này. |
| S3-044 | Sai lại câu đã từng sai trước đó (đã có row `pending` hoặc `reviewed`) | 🔴 Critical | Functional | Question Q đã có row `mistake_bank_review` với `status='reviewed'` (learner đã ôn trước đó). Learner làm lại Q và sai lần nữa. | `ON CONFLICT (learner_id, question_id) DO UPDATE` reset `status='pending'`, cập nhật `added_at`; KHÔNG tạo row thứ 2 (unique constraint giữ đúng 1 row/câu). |
| S3-045 | `unique(learner_id, question_id)` được enforce ở tầng DB | 🟡 Medium | Edge case | Thử insert trực tiếp 2 row trùng `(learner_id, question_id)` bằng raw SQL (bỏ qua service layer). | DB từ chối do vi phạm unique constraint — đảm bảo tính toàn vẹn ngay cả khi có bug ở tầng service. |
| S3-046 | RLS — learner chỉ thấy mistake bank của chính mình | 🔴 Critical | Security | 2 learner khác nhau đều có row trong `mistake_bank_review`. | Learner A query chỉ thấy row của mình, không thấy row của learner B. |
| S3-047 | Hook chạy trong cùng transaction với `user_question_attempt`/`mastery.update()` | 🟠 High | Functional | Giả lập lỗi hook upsert mistake bank (fault injection). | Nếu hook lỗi, toàn bộ transaction (attempt + mastery) rollback theo — hoặc xác nhận với BE nếu hook được thiết kế "best-effort" ngoài transaction chính (cần chốt rõ, ghi nhận là điểm cần xác nhận thiết kế). |

---

## G. FE — Practice mode UI

| ID | Test case | Mức độ | Loại | Precondition & Steps | Kết quả mong đợi |
|---|---|---|---|---|---|
| S3-048 | Hiển thị câu hỏi + option, chọn đáp án, submit | 🟠 High | Functional | Mở practice mode với 1 câu hỏi single_choice. Chọn 1 option, bấm nộp. | Gọi đúng API attempt, hiển thị kết quả đúng/sai ngay sau khi có response. |
| S3-049 | Hiển thị đúng/sai + giải thích sau khi submit | 🟠 High | Functional | Sau khi submit câu sai. | Hiển thị `isCorrect=false`, highlight đúng `correctOptionIds`, hiển thị `explanation`. |
| S3-050 | Không cho submit khi chưa chọn đáp án nào | 🟡 Medium | Edge case | Bấm nút nộp khi chưa chọn option nào. | Nút bị disable hoặc hiển thị cảnh báo, không gọi API với payload rỗng không hợp lệ. |
| S3-051 | Multi-choice cho chọn nhiều option cùng lúc | 🟡 Medium | Functional | Question multi_choice. Chọn 2 option. | UI cho phép chọn nhiều (checkbox, không phải radio), submit đúng cả 2 `optionId` đã chọn. |
| S3-052 | Chuyển sang câu tiếp theo sau khi xem kết quả | 🟡 Medium | Functional | Sau khi xem đúng/sai + giải thích. | Có nút "Câu tiếp theo", chuyển đúng câu kế trong danh sách practice. |
| S3-053 | Lỗi mạng khi submit | 🟢 Low | Edge case | Ngắt mạng lúc bấm nộp. | Hiển thị lỗi thân thiện tiếng Việt, không mất lựa chọn đã chọn, cho phép thử lại. |

---

## H. FE — Mastery display component

Nhãn: `weak` / `developing` / `strong` / `insufficient_data` theo ngưỡng §5.4.

| ID | Test case | Mức độ | Loại | Precondition & Steps | Kết quả mong đợi |
|---|---|---|---|---|---|
| S3-054 | Hiển thị đúng nhãn theo từng mức mastery | 🟠 High | Functional | Mock 4 skill với label khác nhau: `weak`, `developing`, `strong`, `insufficient_data`. | Mỗi skill hiển thị đúng nhãn tiếng Việt + màu sắc/icon tương ứng, không lẫn lộn. |
| S3-055 | Skill `insufficient_data` không hiển thị số % gây hiểu nhầm | 🟠 High | Functional | Skill có `total_attempts=0` hoặc rất thấp. | UI hiển thị "Chưa có dữ liệu" (hoặc tương đương), KHÔNG hiển thị "0%" (đúng yêu cầu §3.3 tránh hiểu nhầm "kém"). |
| S3-056 | Danh sách rỗng (learner chưa làm bài nào) | 🟡 Medium | Edge case | Learner mới, chưa có `user_skill_mastery` nào. | Empty state rõ ràng, gợi ý learner bắt đầu luyện tập, không crash. |
| S3-057 | Sắp xếp/nổi bật skill `weak` lên đầu (nếu UX yêu cầu) | 🟢 Low | Functional | Có đủ 4 loại label trong danh sách. | Nếu spec yêu cầu ưu tiên hiển thị skill yếu trước — xác nhận đúng thứ tự; nếu không có yêu cầu này thì bỏ qua test (cần đối chiếu UX spec thực tế). |

---

## I. FE — Wiring mini-quiz vào API attempt thật

| ID | Test case | Mức độ | Loại | Precondition & Steps | Kết quả mong đợi |
|---|---|---|---|---|---|
| S3-058 | Mini-quiz trong lesson reader gọi đúng API attempt thật (thay vì placeholder Sprint 2) | 🟠 High | Functional | Mở lesson có block mini_quiz, chọn đáp án, submit. | Gọi đúng `POST /api/questions/:id/attempt`, hiển thị kết quả đúng/sai ngay trong lesson reader, không rời trang. |
| S3-059 | `updatedMastery` từ mini-quiz cập nhật đúng vào state mastery hiển thị (nếu có hiển thị mastery ngay trong lesson) | 🟡 Medium | Functional | Sau khi trả lời mini-quiz. | Nếu UI có hiển thị mastery inline, giá trị cập nhật khớp với response API, không cần reload trang. |
| S3-060 | Regression: mini-quiz vẫn không lộ `is_correct` trong response trước khi trả lời (kế thừa từ Sprint 2) | 🔴 Critical | Regression | Mở lesson chứa mini_quiz, kiểm tra raw response `GET /api/lessons/:id`. | Vẫn pass đúng như S2-011/S2-012 — việc wiring API attempt thật ở Sprint 3 không được vô tình làm lộ `is_correct` ở bước lấy nội dung lesson. |

---

**Tổng: 60 test case** · Nguồn phạm vi: `docs/plan/mvp-execution-plan.md` §4 (Sprint 3); công thức mastery và ví dụ số từ `docs/design/study-platform-system-design.md` §3.1–3.3, §5.2, §5.4.
