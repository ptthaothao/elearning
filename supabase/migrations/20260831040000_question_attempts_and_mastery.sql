-- system-design.md mục 2.6 (phần còn lại) — Sprint 3 #3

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
create index idx_mastery_weak on user_skill_mastery(learner_id, mastery_score)
  where mastery_score < 0.6;

-- RLS: cả 2 bảng là KẾT QUẢ chấm/tính toán, không phải input trực tiếp của
-- user — learner chỉ SELECT own row, mọi INSERT/UPDATE đi qua hàm
-- apply_question_attempt() (SECURITY DEFINER, xem migration kế tiếp), không
-- có policy insert/update nào ở đây cho client.
alter table user_question_attempt enable row level security;
create policy "learner reads own question attempts" on user_question_attempt
  for select using (auth.uid() = learner_id);

alter table user_skill_mastery enable row level security;
create policy "learner reads own mastery" on user_skill_mastery
  for select using (auth.uid() = learner_id);
