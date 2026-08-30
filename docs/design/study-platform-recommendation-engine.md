# Recommendation Engine — Chi tiết thiết kế v2

> Phụ lục của `study-platform-system-design.md`. Bản v2 thêm: SQL context-builder thật, ví dụ số cụ thể cho từng rule, UI component spec, test plan, và các edge case đã bỏ sót ở v1.

---

# 1. Nguyên tắc (không đổi so với v1)

Rule-based, không ML/LLM ở Phase 1-3. Lý do: cold start (chưa đủ data), cần giải thích được (yêu cầu bắt buộc cho sản phẩm giáo dục), và rule engine chính là bộ sinh training data cho Phase 4.

---

# 2. Kiến trúc & thời điểm chạy

```text
Event-driven (chạy ngay, trong vòng vài giây):
  - Sau assessment.submit (mục 4.1 file system-design)
  - Sau mỗi 3 câu practice sai liên tiếp cùng skill (check ngay trong progress.recordAttempt())

Batch nightly (Supabase Cron, 2h sáng):
  - Recompute cho mọi learner active trong 7 ngày qua
  - Bắt rule R6 (inactivity), R8 (regression) — không có event trigger tự nhiên
    (R5 tắt ở MVP, xem mục 3 — không cần batch job tính nó)
  - Dọn dẹp recommendation status='pending' đã quá expires_at → set 'dismissed'
```

---

# 3. Bộ Rule — đầy đủ 9 rule, kèm ví dụ số cụ thể

## R1 — Wrong Streak on Skill
```text
Điều kiện SQL:
  select skill_id, count(*) as wrong_count
  from user_question_attempt uqa
  join question_skill qs on qs.question_id = uqa.question_id
  where uqa.learner_id = :learnerId
    and uqa.is_correct = false
    and uqa.attempted_at >= now() - interval '7 days'
  group by skill_id
  having count(*) >= 3

Ví dụ: Learner B sai 3/4 câu Logarithm trong 5 ngày qua
→ { type: review_skill, ref: skill_id, reason: "wrong_streak",
    detail: { count: 3, window_days: 7 } }
priority_base = 80
```

## R2 — Low Mastery, Enough Confidence
```text
Điều kiện: đã có index idx_mastery_weak sẵn (system-design mục 2.6)
  select * from user_skill_mastery
  where learner_id = :learnerId and mastery_score < 0.6 and confidence >= 0.5

Ví dụ: mastery_score=0.45, confidence=0.625 (5 attempts, xem ví dụ mục 3.2 system-design)
→ { type: practice_set, ref: skill_id, reason: "low_mastery",
    detail: { mastery_score: 0.45 } }
priority_base = 70
```

## R3 — Stalled Lesson
```text
select * from lesson_progress
where learner_id = :learnerId and status = 'in_progress'
  and updated_at < now() - interval '3 days'
priority_base = 40
```

## R4 — Ready to Test
```text
Điều kiện: mastery_score vừa vượt 0.75 (so sánh giá trị TRƯỚC/SAU update trong
cùng lần gọi mastery.update() — không phải query lại DB, vì giá trị "trước" đã mất)
  AND chưa có assessment_attempt nào chứa skill này (join qua assessment_question→question_skill)
priority_base = 50
```

## R5 — Goal Deadline Approaching — ⚠️ TẮT Ở MVP (Phase 2+)

```text
select lg.id as goal_id, s.id as skill_id, usm.mastery_score
from learning_goal lg
join skill s on s.course_id = lg.course_id_scope
join user_skill_mastery usm on usm.skill_id = s.id and usm.learner_id = lg.learner_id
where lg.deadline - current_date <= 7
  and usm.mastery_score < 0.6
priority_base = 95
```

**Đã sửa lỗi phát hiện khi review**: rule này phụ thuộc bảng `learning_goal`, nhưng "đặt mục tiêu/deadline" không nằm trong learning loop MVP ("Học → Luyện → Làm đề → Xem yếu → Ôn"). Quyết định: **R5 không được implement ở Sprint 1-6**. Trong `recommendation_rule_config`, seed sẵn row `('R5', 95, false, 'Goal deadline — chờ Phase 2 có feature learning_goal')` — `is_active=false` để engine tự động bỏ qua rule này mà không cần sửa code khi bật lại sau này (chỉ cần build feature `learning_goal` ở Phase 2 rồi update `is_active=true`).

**Rule active thật sự cho MVP: R1, R2, R3, R4, R6, R7, R8, R9** (8 rule, không phải 9) — R5 chỉ tồn tại trong tài liệu để không phải thiết kế lại từ đầu khi tới Phase 2.

## R6 — Inactivity Nudge
```text
select 1 from user_question_attempt
where learner_id = :learnerId and attempted_at >= now() - interval '3 days'
-- Nếu KHÔNG có row nào → fire rule, recommend lesson tiếp theo chưa học
priority_base = 30
```

## R7 — Mistake Bank Threshold
```text
select count(*) from user_question_attempt
where learner_id = :learnerId and is_correct = false
  and question_id not in (
    select question_id from mistake_bank_review where learner_id = :learnerId
  )
-- >= 10 → fire
priority_base = 60
```

## R8 — Skill Regression (MỚI ở v2)
```text
Điều kiện: mastery_score GIẢM >= 0.15 so với lần cập nhật trước
  (cần lưu mastery_score_before trong log, xem mục 5 bảng mastery_history)
Ý nghĩa: learner từng giỏi skill này, giờ đang sai liên tục → có thể do quên
(spaced repetition decay) chứ không phải chưa học — recommend khác R1
(R1 = "chưa vững", R8 = "đã quên") để sau này UI hiển thị message khác nhau.
priority_base = 65
```

## R9 — New Learner Cold Start (MỚI ở v2)
```text
Điều kiện: learner mới tạo account < 24h, chưa có bất kỳ lesson_progress nào
Sinh ra: { type: lesson, ref: lesson đầu tiên của course đang active, reason: "onboarding" }
priority_base = 100  -- cao nhất, đảm bảo dashboard không trống rỗng cho user mới
```

**Edge case quan trọng ở v1 bị bỏ sót**: nếu KHÔNG rule nào fire (learner đã mastery tốt hết, không stalled, không goal nào) → dashboard không được để trống. Fallback: recommend lesson tiếp theo chưa học trong course đang active (cùng logic R9 nhưng priority thấp, `reason: "continue_learning"`, priority_base=20).

---

# 4. Scoring — ví dụ tính tay đầy đủ

```text
Learner C tại thời điểm t, có 3 candidate cùng fire:

Candidate 1 (R1, wrong_streak, skill=Logarithm):
  priority_base = 80
  trigger event cách đây 2 giờ → recency_boost = 20 × exp(-2/24) = 20 × 0.920 = 18.4
  chưa từng bị dismiss → repetition_penalty = 0
  skill KHÔNG nằm trong active goal → goal_alignment_bonus = 0
  final_score = 80 + 18.4 - 0 + 0 = 98.4

Candidate 2 (R2, low_mastery, skill=Derivative):
  priority_base = 70
  không có event cụ thể (batch job phát hiện) → recency_boost = 0
  đã bị dismiss 1 lần trong 14 ngày qua → repetition_penalty = 1 × 15 = 15
  skill NẰM TRONG active goal "Ôn thi giữa kỳ" → goal_alignment_bonus = 20
  final_score = 70 + 0 - 15 + 20 = 75

Candidate 3 (R6, inactivity):
  priority_base = 30, recency_boost=0, penalty=0, bonus=0
  final_score = 30

→ Ranking: [Candidate 1 (98.4), Candidate 2 (75), Candidate 3 (30)]
→ Top 3 → hiển thị cả 3, nhưng Candidate 1 hiện đầu tiên trên dashboard.
```

---

# 5. Data model đầy đủ (bổ sung so với v1)

```sql
alter table recommendation
  add column priority_score numeric not null default 0,
  add column rule_code text not null,
  add column expires_at timestamptz not null default now() + interval '7 days';

create index idx_reco_learner_status on recommendation(learner_id, status, priority_score desc);

create table recommendation_rule_config (
  rule_code text primary key,
  priority_base numeric not null,
  is_active boolean not null default true,
  description text
);

-- MỚI v2: cần lưu lịch sử mastery để tính R8 (Skill Regression)
create table mastery_history (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references learner_profile(id) on delete cascade,
  skill_id uuid not null references skill(id) on delete cascade,
  mastery_score numeric not null,
  recorded_at timestamptz not null default now()
);
create index idx_mastery_history_lookup on mastery_history(learner_id, skill_id, recorded_at desc);
-- Ghi 1 row mỗi lần mastery.update() chạy — dùng để so sánh "trước/sau" cho R8
-- và cũng hữu ích để vẽ biểu đồ tiến bộ theo thời gian cho learner (feature UI sau này)
```

---

# 6. Pseudocode engine — chi tiết đầy đủ context builder

> Đường dẫn file dưới đây đã cập nhật theo monorepo (`packages/domain/src/recommendation/`) thay vì `services/` như bản trước — xem `study-platform-monorepo-setup.md`.

```ts
// packages/domain/src/recommendation/context.ts
async function buildLearnerContext(learnerId: string): Promise<LearnerContext> {
  // 1 query tổng hợp, tránh N+1 khi chạy batch cho hàng trăm learner
  const [mastery, recentWrongBySkill, stalledLessons, activeGoals,
         lastActivityAt, mistakeBankCount, recentMasteryDrops] = await Promise.all([
    db.query(`select * from user_skill_mastery where learner_id = $1`, [learnerId]),
    db.query(`/* SQL của R1, mục 3 */`, [learnerId]),
    db.query(`/* SQL của R3 */`, [learnerId]),
    db.query(`select * from learning_goal where learner_id = $1`, [learnerId]),
    db.query(`select max(attempted_at) from user_question_attempt where learner_id = $1`, [learnerId]),
    db.query(`/* SQL của R7 */`, [learnerId]),
    db.query(`/* so sánh mastery_history mới nhất vs trước đó, R8 */`, [learnerId]),
  ]);
  return { mastery, recentWrongBySkill, stalledLessons, activeGoals,
           lastActivityAt, mistakeBankCount, recentMasteryDrops };
}

// services/recommendation/engine.ts
async function generateRecommendations(learnerId: string) {
  const ctx = await buildLearnerContext(learnerId);
  const configs = await getActiveRuleConfigs(); // từ recommendation_rule_config

  const candidates = (await Promise.all(
    rules.filter(r => configs[r.code]?.is_active)
         .map(r => r.evaluate(ctx, configs[r.code].priority_base))
  )).flat();

  if (candidates.length === 0) {
    candidates.push(await fallbackContinueLearning(ctx)); // edge case mục 3
  }

  const scored = candidates.map(c => ({ ...c, finalScore: score(c, ctx) })); // mục 4
  const deduped = await dedupeAgainstExisting(learnerId, scored);
  const top = deduped.sort((a, b) => b.finalScore - a.finalScore).slice(0, 3);

  await db.transaction(async (tx) => {
    await persistRecommendations(tx, learnerId, top);
  });
}
```

---

# 7. UI Presentation Spec (thiếu ở v1 — cần cho Sprint 5)

```text
Dashboard section "Bạn nên làm gì bây giờ":

┌────────────────────────────────────────────┐
│ 🔴 Ôn lại Logarithm                          │  ← rule R1, priority cao nhất → màu đỏ/cam
│ Bạn đã sai 3/4 câu về Logarithm trong        │  ← reason được convert thành text
│ 5 ngày qua                                    │      (mapping rule_code → template string,
│ [ Ôn ngay ]  [ Bỏ qua ]                       │       KHÔNG dùng AI generate ở Phase 1-3)
└────────────────────────────────────────────┘
┌────────────────────────────────────────────┐
│ 🟡 Luyện thêm: Đạo hàm                        │  ← R2, màu vàng (ưu tiên vừa)
│ Độ thành thạo hiện tại: 45%                    │
│ [ Luyện tập ]  [ Bỏ qua ]                      │
└────────────────────────────────────────────┘

Bấm [Ôn ngay]/[Luyện tập] → status='clicked', điều hướng tới skill/lesson tương ứng
Bấm [Bỏ qua]              → status='dismissed', ẩn khỏi dashboard ngay,
                             ghi nhận cho repetition_penalty lần sau (mục 4)
Khi learner hoàn thành hoạt động được recommend → status='completed' (webhook
từ progress.recordAttempt()/lesson.complete() check xem có recommendation nào
đang pending trỏ tới skill/lesson này không, nếu có thì update status)

Mapping rule_code → text template (đơn giản, KHÔNG dùng AI ở Phase 1-3):
  wrong_streak  → "Bạn đã sai {count}/{total} câu về {skillName} trong {window_days} ngày qua"
  low_mastery   → "Độ thành thạo hiện tại: {mastery_score * 100}%"
  goal_deadline → "Còn {days_left} ngày tới hạn mục tiêu của bạn"
  regression    → "Bạn từng làm tốt {skillName}, có vẻ cần ôn lại"
```

---

# 8. Testing Strategy cho Rule Engine

```text
Mỗi rule = 1 pure function (input: LearnerContext, output: candidates[])
→ Unit test độc lập từng rule với fixture context giả:

test('R1 fires when 3+ wrong answers on same skill in 7 days', () => {
  const ctx = mockContext({ recentWrongBySkill: [{ skillId: 'logarithm', count: 3 }] });
  const result = wrongStreakRule.evaluate(ctx, 80);
  expect(result).toHaveLength(1);
  expect(result[0].reason).toBe('wrong_streak');
});

test('R1 does NOT fire when only 2 wrong answers', () => { ... count: 2, expect length 0 });

test('scoring: dismissed recommendation gets penalized', () => {
  // dựng lại đúng ví dụ tính tay ở mục 4, assert final_score === 75
});

test('fallback fires when no rule matches', () => {
  const ctx = mockContext({}); // context rỗng hoàn toàn
  const candidates = evaluateAllRules(ctx);
  expect(candidates).toHaveLength(0);
  // → generateRecommendations() phải tự thêm fallbackContinueLearning()
});
```

Ưu tiên viết test cho R1, R2 (dùng nhiều nhất), scoring function, và fallback case trước — các rule còn lại (R5, R8, R9) có thể test sau khi UI đã chạy được.

---

# 9. Feedback Loop & Effectiveness Tracking (giữ nguyên v1, bổ sung query cụ thể)

```sql
-- Dashboard nội bộ để tune priority_base (dùng ở Sprint 5+, không cần UI đẹp)
select
  rule_code,
  count(*) filter (where status in ('clicked','completed')) as clicked,
  count(*) filter (where status = 'completed') as completed,
  count(*) as shown,
  round(count(*) filter (where status = 'completed')::numeric /
        nullif(count(*) filter (where status in ('clicked','completed')), 0), 2) as effectiveness
from recommendation
where created_at >= now() - interval '30 days'
group by rule_code
order by effectiveness desc nulls last;
```

Chạy query này thủ công mỗi 2 tuần trong giai đoạn beta, điều chỉnh `priority_base` trong `recommendation_rule_config` nếu thấy rule nào có effectiveness quá thấp (<0.2) hoặc click-through quá thấp — không cần tự động hóa việc này ở Phase 1-3.

---

# 10. Đường tiến hóa sau Phase 3 (không đổi so với v1)

```text
Phase 1-3: Rule-based, priority tune thủ công qua query mục 9
Phase 4a: Multi-armed bandit trên priority_base (tự học thay vì tune tay)
Phase 4b: LLM chỉ viết lại reason → text tự nhiên hơn, KHÔNG quyết định recommend gì
Phase 5+: Learned ranking model dùng rule_code làm feature, không bỏ rule engine
```