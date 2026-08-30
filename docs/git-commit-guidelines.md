# Git Commit & Feature Guidelines — Elearning Platform

> Tài liệu này định nghĩa chuẩn commit và cách chia nhỏ thay đổi trong dự án Elearning —
> nhằm đảm bảo code dễ review, dễ rollback, dễ scale và dễ bảo trì lâu dài.

---

## Mục lục

1. [Commit Convention](#1-commit-convention)
2. [Commit Description chi tiết](#2-commit-description-chi-tiết)
3. [Chia commit cho 1 feature](#3-chia-commit-cho-1-feature)
4. [Rule tư duy khi commit](#4-rule-tư-duy-khi-commit)
5. [Feature grouping](#5-feature-grouping)
6. [Branch naming](#6-branch-naming)
7. [Pull Request guideline](#7-pull-request-guideline)
8. [Tư duy hệ thống](#8-tư-duy-hệ-thống)

---

## 1. Commit Convention

Dự án tuân theo chuẩn [Conventional Commits](https://www.conventionalcommits.org/).

### Format

```
<type>(<scope>): <short description>

<body — optional, giải thích chi tiết>

<footer — optional: BREAKING CHANGE, Closes #123>
```

**Ví dụ:**

```
feat(course): add course creation form
fix(quiz): fix score calculation for multiple-choice
refactor(payment): simplify checkout adapter
```

---

### 1.1 Commit types

#### Core types

| Type       | Mô tả                                  |
| ---------- | --------------------------------------- |
| `feat`     | Thêm tính năng mới                     |
| `fix`      | Sửa lỗi                                |
| `refactor` | Thay đổi code không ảnh hưởng behavior |
| `chore`    | Việc phụ trợ (config, deps, tooling)   |
| `docs`     | Cập nhật tài liệu                      |
| `style`    | Format code (không ảnh hưởng logic)    |
| `test`     | Thêm hoặc sửa test                     |

#### Advanced types

| Type     | Mô tả                  |
| -------- | ---------------------- |
| `perf`   | Tối ưu hiệu năng       |
| `build`  | Thay đổi build system  |
| `ci`     | CI/CD pipeline changes |
| `revert` | Hoàn tác commit        |

---

### 1.2 Scope (theo module Elearning)

Scope xác định **phạm vi / module** bị ảnh hưởng. Luôn ưu tiên dùng scope để phân vùng hệ thống rõ ràng.

| Scope         | Phạm vi                                       |
| ------------- | ---------------------------------------------- |
| `auth`        | Đăng nhập, đăng ký, phân quyền (student/teacher/admin) |
| `course`      | Khóa học — CRUD, danh mục, chương trình học    |
| `lesson`      | Bài học — nội dung, video, tài liệu đính kèm    |
| `quiz`        | Bài kiểm tra, câu hỏi, chấm điểm               |
| `enrollment`  | Ghi danh, tiến độ học tập (progress tracking)  |
| `payment`     | Thanh toán, giỏ hàng, mã giảm giá              |
| `certificate` | Chứng chỉ hoàn thành khóa học                  |
| `video`       | Video player, streaming, upload video          |
| `discussion`  | Bình luận, hỏi đáp, forum trong khóa học        |
| `notification`| Thông báo (email, in-app)                      |
| `dashboard`   | Giao diện dashboard (student/teacher/admin)     |
| `ui`          | Component / design system dùng chung           |

> Có thể mở rộng thêm scope khi hệ thống phát triển (vd: `live-class`, `chat`, `analytics`...).

---

## 2. Commit Description chi tiết

Ngoài dòng tiêu đề, khuyến khích viết thêm **body** khi thay đổi không tự giải thích được chỉ qua tiêu đề.

### Khi nào cần body?

- Logic nghiệp vụ phức tạp (vd: cách tính điểm quiz, cách tính tiến độ khóa học)
- Fix bug — nên nêu rõ **nguyên nhân** và **cách sửa**
- Thay đổi ảnh hưởng nhiều module khác

### Cấu trúc body gợi ý

```
<type>(<scope>): <short description>

Why:
- Lý do cần thay đổi này

What:
- Những gì đã thay đổi cụ thể

Note (nếu có):
- Ảnh hưởng, rủi ro, hoặc việc cần làm tiếp theo
```

**Ví dụ:**

```
fix(quiz): fix score not saving when user submits offline

Why:
- Khi mất mạng giữa lúc submit, điểm không được lưu vào local cache
  nên user bị mất kết quả làm bài.

What:
- Thêm cơ chế lưu tạm kết quả vào localStorage trước khi gọi API.
- Retry gửi lên server khi có mạng trở lại.

Note:
- Cần theo dõi thêm case user đổi thiết bị giữa chừng.
```

### Footer

Dùng để đánh dấu breaking change hoặc liên kết issue:

```
BREAKING CHANGE: đổi cấu trúc response API /courses, FE cần cập nhật lại type
Closes #128
```

---

## 3. Chia commit cho 1 feature

### ❌ Sai — gộp hết vào 1 commit

```
feat: build course detail page + api + payment + ui + fix bug
```

Commit kiểu này **không thể rollback từng phần**, khó review, khó trace lỗi.

---

### ✅ Đúng — tách theo layer thay đổi

Lấy ví dụ feature **Mua khóa học (Course Checkout)**, nên chia thành các commit độc lập:

```
feat(payment): add checkout schema with zod           # Step 1 — Schema / Domain
feat(payment): build checkout form UI                 # Step 2 — UI
feat(payment): integrate zod validation with form      # Step 3 — Validation
feat(payment): connect payment gateway API             # Step 4 — API integration
feat(enrollment): auto-enroll course after payment success  # Step 5 — Side effect logic
```

> **Nguyên tắc:** Mỗi commit = 1 layer rõ ràng → có thể rollback độc lập từng bước.

---

## 4. Rule tư duy khi commit

Mỗi commit phải đảm bảo:

- **1 commit = 1 mục đích rõ ràng** — không trộn nhiều logic
- **Có thể rollback độc lập** — không kéo theo commit khác
- **Dễ review trong PR** — reviewer hiểu ngay commit làm gì
- **Không mix layer** — không trộn UI + API + logic trong cùng 1 commit
- **Không mix domain** — không trộn `course` với `payment` trong cùng 1 commit trừ khi thực sự là 1 thay đổi liên kết chặt

### Commit theo change unit, không theo UI screen

| ❌ Sai                             | ✅ Đúng                                                                    |
| ----------------------------------- | ---------------------------------------------------------------------------- |
| Commit theo "màn hình Course Detail"| Commit theo từng layer: schema / ui / api / logic                            |
| `feat: complete course detail page` | `feat(course): add course detail schema`, `feat(course): build course detail UI`, ... |

---

## 5. Feature grouping

Một feature lớn nên được nhóm theo scope / module:

```
feat(auth)          — login, register, refresh token, phân quyền role
feat(course)        — CRUD khóa học, danh mục, tìm kiếm
feat(lesson)        — quản lý bài học, upload video, tài liệu
feat(quiz)          — tạo quiz, chấm điểm, thống kê kết quả
feat(payment)       — checkout, mã giảm giá, lịch sử giao dịch
feat(certificate)   — tạo và cấp chứng chỉ
```

Trong mỗi nhóm, tiếp tục chia theo layer như mục 3.

---

## 6. Branch naming

```
feature/course-checkout
feature/quiz-auto-grading
fix/payment-gateway-timeout
refactor/lesson-video-player
perf/course-list-lazy-loading
```

**Convention:** `<type>/<scope>-<short-description>`

---

## 7. Pull Request guideline

Một PR nên:

- Chứa **đúng 1 feature** hoặc **đúng 1 bug fix**
- Không mix nhiều feature khác nhau (vd: không mix `quiz` với `certificate` trong cùng 1 PR)
- Có **mô tả rõ ràng**: context, những gì thay đổi, cách test
- Có **scope cụ thể** trong tiêu đề

**PR description template gợi ý:**

```markdown
## Context
Vì sao cần thay đổi này?

## Changes
- Thay đổi 1
- Thay đổi 2

## How to test
1. Bước test 1
2. Bước test 2

## Screenshots (nếu có UI)
```

**PR title format:**

```
feat(quiz): add auto-grading for multiple-choice quiz
fix(payment): fix checkout not redirecting after success
```

---

## 8. Tư duy hệ thống

Dự án hướng tới scale hệ thống Elearning nhiều module (khóa học, quiz, thanh toán, chứng chỉ...). Commit không chỉ là lịch sử code — mà là:

> **"Bản ghi tiến hóa của kiến trúc hệ thống"**

Commit tốt giúp:

- **Trace lỗi nhanh hơn** — `git bisect` hoặc `git log --oneline` dễ đọc
- **Rollback an toàn** — revert đúng commit, không kéo theo side effects
- **Onboard team mới dễ hơn** — lịch sử commit = tài liệu sống của hệ thống
- **Scale team không bị chaos** — nhiều người làm cùng lúc (course team, payment team, quiz team...) ít conflict hơn
