-- system-design.md mục 2.6 (phần lesson_progress) — Sprint 2 #1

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

-- Không có RLS text riêng cho bảng này trong system-design.md — theo cùng
-- pattern "learner manages own row" đã dùng cho program_membership (Sprint 1).
alter table lesson_progress enable row level security;
create policy "learner manages own lesson progress" on lesson_progress
  for all using (auth.uid() = learner_id);
