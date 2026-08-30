# Sprint 2 — Content & Lesson Reader — Test Cases

> Phạm vi: `docs/plan/mvp-execution-plan.md` §3 (Sprint 2). Bao gồm course tree API, lesson detail API, progress tracking, và lesson reader UI (7 loại block: theory/example/formula/note/demo/mini_quiz/practice_ref).
>
> **Trọng tâm rủi ro**: field `is_correct` tuyệt đối không được lộ ra ở `GET /api/lessons/:id` — kể cả trong block `mini_quiz` — trước khi learner nộp bài (mục 5.1 và mục 8 #5 của execution plan). Đây là hạng mục **Critical**, test bằng cách soi raw JSON response, không chỉ nhìn UI.
>
> Ký hiệu mức độ: 🔴 Critical · 🟠 High · 🟡 Medium · 🟢 Low
> Loại: Functional / Security / Edge case / Performance / Regression

---

## A. API — `GET /api/courses/:id`

Course tree: module → lesson, chỉ published.

| ID | Test case | Mức độ | Loại | Precondition & Steps | Kết quả mong đợi |
|---|---|---|---|---|---|
| S2-001 | Lấy course tree hợp lệ đã published | 🔴 Critical | Functional | Course published, ≥2 module, mỗi module ≥2 lesson. Gọi `GET /api/courses/:id` với id hợp lệ, đăng nhập learner hợp lệ. | 200 OK, trả đúng cấu trúc course → module[] → lesson[], đầy đủ mọi module/lesson published. |
| S2-002 | `courseId` không tồn tại | 🟠 High | Functional | UUID hợp lệ format nhưng không có trong DB. | 404, message rõ ràng, không lộ stack trace/chi tiết DB. |
| S2-003 | Course tồn tại nhưng chưa published | 🔴 Critical | Security | Course có `status=draft`. Gọi API với id course draft. | 404 (ẩn như không tồn tại) — learner không được biết course draft có tồn tại. |
| S2-004 | Module/lesson con chưa published bị lọc dù course published | 🟠 High | Functional | Course published, có 1 module draft và 1 lesson draft trong module published. | Module draft không xuất hiện trong response; lesson draft trong module published cũng bị lọc. |
| S2-005 | Unauthenticated request | 🟠 High | Security | Không có session/cookie. | 401, không trả bất kỳ dữ liệu course nào. |
| S2-006 | Thứ tự module/lesson đúng theo `order_index` | 🟡 Medium | Functional | Seed dữ liệu với `order_index` không trùng thứ tự `created_at`. | Thứ tự trả về khớp `order_index`, không phải `created_at`. |
| S2-007 | `courseId` sai định dạng (không phải UUID) | 🟡 Medium | Edge case | Gọi `GET /api/courses/abc-khong-hop-le`. | 400 Bad Request, không 500. |
| S2-008 | RLS — learner ngoài chương trình không xem được course thuộc program khác | 🔴 Critical | Security | Learner A chỉ có `program_membership` với program X; course thuộc program Y. Đăng nhập A, gọi API course Y. | 404 hoặc 403 — không lộ nội dung course ngoài phạm vi program của learner. |
| S2-009 | Hiệu năng response time | 🟡 Medium | Performance | Course kích thước trung bình (~10 module, ~50 lesson). Đo p95 qua 50 request liên tiếp. | p95 < 500ms theo NFR mục 7 system-design. |

---

## B. API — `GET /api/lessons/:id`

Không bao giờ lộ `is_correct` trước khi nộp bài.

| ID | Test case | Mức độ | Loại | Precondition & Steps | Kết quả mong đợi |
|---|---|---|---|---|---|
| S2-010 | Lấy lesson hợp lệ, đủ block đúng thứ tự | 🟠 High | Functional | Lesson có ≥5 block đủ loại, published. Gọi API. | 200 OK, trả đủ block theo đúng `order_index`, đúng `block_type`. |
| S2-011 | 🔴 Raw JSON tuyệt đối không chứa key `is_correct` | 🔴 Critical | Security | Lesson có block `mini_quiz` với option đúng/sai. Gọi API, lấy raw response body (không qua UI); grep toàn bộ response text tìm `"is_correct"`, `"correct"`, `"answer"`. | Không tìm thấy field `is_correct` hay bất kỳ field nào tiết lộ đáp án đúng ở bất kỳ cấp độ nested nào. |
| S2-012 | Mini_quiz không trả đáp án/giải thích trước khi trả lời | 🔴 Critical | Security | Lesson có block `mini_quiz`. Gọi API lấy lesson chứa mini_quiz. | Trả về option list (id + text) nhưng không có `explanation` hay chỉ báo option nào đúng. |
| S2-013 | `lessonId` không tồn tại | 🟠 High | Functional | Gọi `GET /api/lessons/:id` với id ngẫu nhiên. | 404, không lộ chi tiết lỗi hệ thống. |
| S2-014 | Lesson thuộc module/course chưa published | 🔴 Critical | Security | Lesson published nhưng module cha ở trạng thái draft. Gọi API trực tiếp bằng id (bypass course tree). | 404 — không thể truy cập lesson qua id trực tiếp nếu module/course cha chưa published. |
| S2-015 | Lesson đủ 7 loại block: theory/example/formula/note/demo/mini_quiz/practice_ref | 🟠 High | Functional | Lesson seed có đủ 7 loại block. Gọi API, kiểm tra từng block đúng `block_type` và đúng payload theo loại. | Mỗi block trả đúng cấu trúc dữ liệu tương ứng (VD `formula` có field `latex`, `demo` có field `media_url`). |
| S2-016 | `block_type` không xác định (dữ liệu seed lỗi) | 🟡 Medium | Edge case | Chèn thủ công 1 row `lesson_block` có `block_type='unknown_type'`. Gọi API. | API không crash (không 500); bỏ qua block lạ hoặc trả kèm cảnh báo log phía server — hành vi cụ thể cần chốt với BE, nhưng bắt buộc không 500. |
| S2-017 | Formula block trả đúng raw LaTeX, không sai encoding | 🟡 Medium | Functional | Formula chứa ký tự đặc biệt (`\frac`, `\sum`, dấu ngoặc nhọn). So sánh chuỗi `latex` trả về với giá trị gốc trong DB. | Chuỗi khớp 100%, không bị escape kép hay mất ký tự backslash. |
| S2-018 | `practice_ref` chỉ trả reference id, không trả nội dung câu hỏi | 🟠 High | Security | Block `practice_ref` trỏ tới 1 question thật. Gọi API. | Response chỉ có `question_id`/`ref_id`, không kèm question text, option, hay `is_correct` — nội dung câu hỏi thật lấy qua endpoint riêng ở Sprint 3. |
| S2-019 | Unauthenticated request | 🟠 High | Security | Không có session. | 401. |
| S2-020 | Automated regression scan `is_correct` trên toàn bộ lesson trong DB test | 🔴 Critical | Regression | Test DB có toàn bộ lesson mẫu. Viết script tự động: loop mọi `lesson_id`, gọi API, đệ quy quét mọi key trong JSON, assert không có key thuộc danh sách cấm: `is_correct`, `correct_option_id`, `answer_key`. | Script pass 100%; đưa vào CI, chạy lại mỗi khi `curriculum.ts` thay đổi (checklist rủi ro #5 mục 9 system-design). |

---

## C. API — `POST /api/lessons/:id/progress`

`not_started` → `in_progress` → `completed`.

| ID | Test case | Mức độ | Loại | Precondition & Steps | Kết quả mong đợi |
|---|---|---|---|---|---|
| S2-021 | Đổi trạng thái `not_started` → `in_progress` | 🟠 High | Functional | Learner chưa có progress record cho lesson này. POST progress với `status=in_progress`. | 200/201, record được tạo/cập nhật đúng trạng thái. |
| S2-022 | Đổi trạng thái `in_progress` → `completed` | 🟠 High | Functional | Progress hiện tại = `in_progress`. POST progress với `status=completed`. | 200, trạng thái cập nhật thành `completed`, có timestamp `completed_at` nếu có field này. |
| S2-023 | Gửi status không hợp lệ | 🟡 Medium | Edge case | POST progress với `status="done"` (giá trị không nằm trong enum). | 400 Bad Request, không ghi vào DB. |
| S2-024 | Progress cho lesson không tồn tại | 🟡 Medium | Functional | POST `/api/lessons/:id/progress` với id ngẫu nhiên. | 404. |
| S2-025 | Không thể set progress hộ learner khác | 🔴 Critical | Security | Learner A đăng nhập; chèn `learner_id` của learner B vào body request. | API bỏ qua `learner_id` trong body, luôn lấy từ session — progress chỉ được ghi cho learner đang đăng nhập. |
| S2-026 | Gọi lại nhiều lần cùng status — idempotent | 🟡 Medium | Edge case | Progress đã ở `completed`. POST progress `status=completed` 3 lần liên tiếp. | Không lỗi, không tạo duplicate row (unique theo `learner_id`+`lesson_id`), kết quả cuối cùng nhất quán. |
| S2-027 | Đi lùi trạng thái `completed` → `in_progress` | 🟢 Low | Edge case | Progress = `completed`. POST progress `status=in_progress`. | Cần chốt hành vi mong muốn với PM (cho phép lùi hay từ chối) — ghi nhận là gap cần confirm, không giả định. |
| S2-028 | Unauthenticated request | 🟠 High | Security | POST progress không auth. | 401. |
| S2-029 | RLS chặn cross-learner update ở tầng DB | 🔴 Critical | Security | Thử update trực tiếp bằng service role/raw SQL giả lập learner khác (test riêng ở tầng DB, không qua API). | RLS policy chặn UPDATE nếu `learner_id` không khớp `auth.uid()`. |
| S2-030 | Concurrent request cùng lesson không gây lỗi/deadlock | 🟢 Low | Edge case | Bắn 2 request POST progress song song cho cùng learner+lesson với status khác nhau. | Không deadlock, không 500; kết quả cuối cùng là 1 trong 2 giá trị hợp lệ (last-write-wins hoặc theo thứ tự xử lý), không có race gây dữ liệu rác. |

---

## D. FE — Course overview page

Danh sách module/lesson + chỉ báo tiến độ.

| ID | Test case | Mức độ | Loại | Precondition & Steps | Kết quả mong đợi |
|---|---|---|---|---|---|
| S2-031 | Hiển thị đúng danh sách module/lesson theo thứ tự | 🟠 High | Functional | Course có dữ liệu đầy đủ. Mở trang course overview. | Module/lesson hiển thị đúng thứ tự khớp API, tên/mô tả đúng. |
| S2-032 | Chỉ báo tiến độ đúng theo trạng thái | 🟠 High | Functional | 3 lesson ở 3 trạng thái `not_started`/`in_progress`/`completed`. Mở trang, quan sát icon/màu từng lesson. | Mỗi lesson hiển thị đúng icon/màu tương ứng trạng thái thật. |
| S2-033 | Click lesson điều hướng đúng route | 🟡 Medium | Functional | Click vào 1 lesson bất kỳ. | Điều hướng tới đúng URL lesson reader của lesson đó. |
| S2-034 | Course rỗng (chưa có module) | 🟡 Medium | Edge case | Course published nhưng 0 module. Mở trang course overview. | Hiển thị empty state rõ ràng, không crash, không loading vô hạn. |
| S2-035 | Loading state khi đang fetch | 🟢 Low | Functional | Throttle network chậm. Mở trang, quan sát trong lúc chờ API. | Có skeleton/spinner, không hiển thị layout trống hoặc giật (layout shift). |
| S2-036 | Lỗi API (500/network) hiển thị thông báo thân thiện | 🟠 High | Functional | Mock API trả 500 hoặc ngắt mạng. Mở trang course overview trong điều kiện lỗi. | Hiển thị thông báo lỗi tiếng Việt rõ ràng kèm nút thử lại, không màn hình trắng. |
| S2-037 | Responsive trên mobile viewport | 🟡 Medium | Functional | Viewport 375px. Mở trang trên viewport nhỏ nhất theo design. | Layout không vỡ, không tràn ngang, text/nút vẫn thao tác được. |

---

## E. FE — Lesson reader component

Render 7 loại block theo đúng thứ tự.

| ID | Test case | Mức độ | Loại | Precondition & Steps | Kết quả mong đợi |
|---|---|---|---|---|---|
| S2-038 | Render đúng block `theory` | 🟠 High | Functional | Lesson có block theory với rich text. Mở lesson. | Nội dung theory hiển thị đúng định dạng (heading, list, bold...). |
| S2-039 | Render đúng block `example` | 🟡 Medium | Functional | Mở lesson có block example. | Hiển thị đúng nội dung, style phân biệt rõ với theory. |
| S2-040 | Render đúng block `note` (highlight box) | 🟡 Medium | Functional | Mở lesson có block note. | Note hiển thị trong box nổi bật, khác biệt trực quan với các block khác. |
| S2-041 | Render đúng block `demo` (media/interactive) | 🟡 Medium | Functional | Block demo trỏ tới 1 video/asset hợp lệ. Mở lesson có block demo. | Asset load và phát/hiển thị đúng, không vỡ layout khi asset lớn. |
| S2-042 | Thứ tự tất cả block đúng `order_index` | 🟠 High | Functional | Lesson có đủ 7 loại block xen kẽ `order_index` không tuần tự theo loại. Đối chiếu thứ tự hiển thị với DB. | Thứ tự hiển thị khớp chính xác `order_index`, không nhóm theo `block_type`. |
| S2-043 | `block_type` không được component xử lý | 🟡 Medium | Edge case | Lesson chứa 1 block với `block_type` lạ. Mở lesson. | Component fallback (ẩn block hoặc placeholder nhẹ), không crash toàn trang React. |
| S2-044 | Lesson rất dài — hiệu năng scroll | 🟢 Low | Performance | Lesson có 50+ block. Scroll nhanh từ đầu đến cuối. | Scroll mượt, không giật, không re-render toàn bộ cây component mỗi lần scroll (kiểm tra qua React DevTools profiler). |
| S2-045 | Chống XSS trong nội dung block | 🔴 Critical | Security | Chèn nội dung theory chứa `<script>alert(1)</script>` hoặc `onerror=` vào seed test. Mở lesson chứa nội dung độc hại. | Script không thực thi; nội dung được sanitize hoặc escape đúng cách trước khi render. |
| S2-046 | Ảnh lỗi link trong block | 🟢 Low | Edge case | Block chứa ảnh với URL không tồn tại. Mở lesson. | Hiển thị placeholder/alt text, không vỡ layout xung quanh. |

---

## F. FE — Formula rendering (KaTeX)

| ID | Test case | Mức độ | Loại | Precondition & Steps | Kết quả mong đợi |
|---|---|---|---|---|---|
| S2-047 | Công thức hợp lệ render đúng (inline & block) | 🟠 High | Functional | Lesson có cả formula inline và display mode. Mở lesson. | Công thức hiển thị đúng ký hiệu toán học, đúng vị trí inline/block. |
| S2-048 | Công thức sai cú pháp LaTeX | 🟡 Medium | Edge case | Seed 1 formula cố tình lỗi cú pháp (thiếu dấu đóng ngoặc). Mở lesson chứa formula lỗi. | Trang không crash; hiển thị fallback (raw text hoặc thông báo lỗi nhỏ khoanh vùng đúng vị trí block đó). |
| S2-049 | Công thức phức tạp (ma trận, tích phân nhiều tầng) | 🟡 Medium | Functional | Mở lesson có formula phức tạp. | Render đúng, không tràn layout, không bị cắt chữ. |
| S2-050 | Formula responsive trên màn hình nhỏ | 🟡 Medium | Functional | Viewport mobile, formula rộng. Mở lesson trên mobile. | Formula quá rộng có scroll ngang riêng trong container của nó, không làm tràn ngang cả trang. |
| S2-051 | Formula hiển thị đúng cả 2 theme sáng/tối | 🟢 Low | Functional | App hỗ trợ dark mode. Chuyển theme, quan sát formula. | Màu chữ công thức đủ tương phản ở cả 2 theme, không bị chữ đen trên nền đen. |

---

## G. FE — Mini-quiz block (placeholder Sprint 2)

Chưa wiring API thật — chỉ đặt chỗ UI.

| ID | Test case | Mức độ | Loại | Precondition & Steps | Kết quả mong đợi |
|---|---|---|---|---|---|
| S2-052 | Hiển thị đúng câu hỏi + option (chưa submit thật) | 🟡 Medium | Functional | Lesson có block mini_quiz. Mở lesson, cuộn tới mini-quiz. | Câu hỏi và các option hiển thị đúng; UI cho phép chọn nhưng chưa gọi API chấm điểm thật (theo scope Sprint 2). |
| S2-053 | Không lộ đáp án đúng qua DOM/network ở giai đoạn placeholder | 🔴 Critical | Security | Mở DevTools → Elements, tìm attribute nào đánh dấu option đúng. Mở tab Network, kiểm tra response chứa mini_quiz. | Không có attribute/data ẩn nào (`data-correct`, class đặc biệt...) tiết lộ đáp án đúng trong DOM hay response. |

---

## H. FE — Progress tracking integration

> **Cập nhật 2026-08-31**: sửa lại theo thiết kế thực tế đã implement (xem
> `docs/qa/test-results/sprint-2-content-lesson-reader.md` mục "Xác nhận sống"
> S2-054/055/056). Đặc tả gốc giả định cơ chế "cuộn hết trang → tự động
> completed" (scroll detection qua IntersectionObserver). Code Sprint 2 **cố
> tình** không làm vậy — comment trong `lesson-reader.tsx` giải thích: scroll
> detection không đáng tin cậy (bài dài/ngắn khác nhau, dễ false positive) và
> khó test hơn hẳn 1 nút bấm tường minh. Cơ chế thật: `in_progress` tự POST
> khi mở trang (không phải khi cuộn); `completed` chỉ xảy ra khi learner **bấm
> nút "Đánh dấu hoàn thành"** thủ công. Test case dưới đây đã sửa lại để khớp
> thiết kế đã chốt, không còn giả định scroll-trigger.

Tự động gọi API `in_progress` khi mở bài; `completed` khi learner bấm nút xác nhận.

| ID | Test case | Mức độ | Loại | Precondition & Steps | Kết quả mong đợi |
|---|---|---|---|---|---|
| S2-054 | Bấm nút "Đánh dấu hoàn thành" → `completed` | 🟠 High | Functional | Mở lesson bất kỳ (không cần cuộn hết). Bấm nút "Đánh dấu hoàn thành" ở cuối bài. | API `POST /api/lessons/:id/progress` với `status=completed` được gọi; nút đổi thành trạng thái "Đã hoàn thành ✓", disabled. |
| S2-055 | Không bấm nút — không tự set completed dù đã đọc/cuộn hết | 🟡 Medium | Functional | Mở lesson, cuộn xem hết nội dung nhưng **không** bấm nút "Đánh dấu hoàn thành", rồi rời trang. | Trạng thái dừng ở `in_progress` (đã set tự động lúc mở trang), không tự nhảy lên `completed` — vì không có cơ chế theo dõi cuộn trang. |
| S2-056 | Mất mạng khi bấm nút "Đánh dấu hoàn thành" | 🟢 Low | Edge case | Ngắt mạng, sau đó bấm nút "Đánh dấu hoàn thành". | Không crash UI; không hiện lỗi gây hoảng cho learner. Lưu ý hành vi hiện tại: nút không có xử lý lỗi mạng (`handleMarkComplete` không có try/catch quanh `fetch`), nên nút có thể **kẹt ở trạng thái "Đang lưu..."** không quay lại trạng thái ban đầu — cần xác nhận UX có chấp nhận được không hay cần fix riêng. |
| S2-057 | Tiến độ cập nhật đúng khi quay lại course overview | 🟡 Medium | Functional | Vừa hoàn thành 1 lesson. Điều hướng (client-side, không F5) về course overview. | Chỉ báo tiến độ của lesson đó cập nhật thành `completed` ngay, không cần reload thủ công. |

---

## I. Cross-cutting / Non-functional

Bảo mật hồi quy, cache, theo quyết định §8 execution plan.

| ID | Test case | Mức độ | Loại | Precondition & Steps | Kết quả mong đợi |
|---|---|---|---|---|---|
| S2-058 | Security regression `is_correct` sau mỗi lần sửa `curriculum.ts` | 🔴 Critical | Regression | Bất kỳ PR nào chạm `curriculum.ts` hoặc thêm endpoint trả lesson/question. Chạy lại toàn bộ suite S2-011, S2-012, S2-018, S2-020. | 100% pass trước khi merge — checklist rủi ro #5 mục 9 system-design, không được bỏ qua dù chỉ 1 lần. |
| S2-059 | Cache tầng fetch reflect đúng sau khi seed lại nội dung | 🟡 Medium | Functional | Course/lesson dùng `unstable_cache`/revalidate. Gọi API/mở trang lần 1 (cache warm), cập nhật nội dung lesson qua seed script, chờ qua revalidate window, gọi lại. | Nội dung mới xuất hiện sau revalidate window, không stale vĩnh viễn; trong revalidate window được phép trả bản cache cũ theo thiết kế (đã chốt mục 8 #12). |
| S2-060 | Cache course/lesson không lẫn dữ liệu giữa các learner khác nhau | 🟠 High | Security | 2 learner khác nhau cùng xem 1 course published. Learner A tải course overview (cache warm theo `courseId`), learner B (khác program/quyền truy cập) gọi cùng course. | Cache chia theo nội dung published giống nhau cho mọi user hợp lệ (đúng thiết kế), nhưng không được bypass kiểm tra quyền truy cập (RLS/program scoping) của learner B — cache không thay thế authorization check. |

---

**Tổng: 60 test case** · Nguồn phạm vi: `docs/plan/mvp-execution-plan.md` §3 (Sprint 2). Test case bám theo quyết định kỹ thuật §8 #5, #12, #13.
