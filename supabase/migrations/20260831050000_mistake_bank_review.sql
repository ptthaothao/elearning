-- mvp-execution-plan.md mục 8 quyết định #6 — Sprint 3 #9
--
-- Tự động thêm MỌI câu sai vào mistake bank ngay khi chấm (practice ở
-- Sprint 3, assessment ở Sprint 4), không cần learner bấm nút thêm. Learner
-- chỉ hành động ở bước "review" (Đã ôn — Sprint 5a #7), không phải bước
-- "thu thập". Unique theo (learner_id, question_id) — sai lại thì reset về
-- 'pending'. Ghi qua hàm apply_question_attempt() (migration kế tiếp), không
-- qua RLS trực tiếp.

create table mistake_bank_review (
  learner_id uuid not null references learner_profile(id) on delete cascade,
  question_id uuid not null references question(id) on delete cascade,
  source_attempt_id uuid references user_question_attempt(id) on delete set null,
  status text not null default 'pending' check (status in ('pending','reviewed')),
  added_at timestamptz not null default now(),
  reviewed_at timestamptz,
  unique (learner_id, question_id)
);
create index idx_mistake_bank_pending on mistake_bank_review(learner_id, status)
  where status = 'pending';

alter table mistake_bank_review enable row level security;
create policy "learner reads own mistake bank" on mistake_bank_review
  for select using (auth.uid() = learner_id);
