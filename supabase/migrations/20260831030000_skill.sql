-- system-design.md mục 2.3 — Skill (N-N) (Sprint 3 #2)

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

-- RLS: skill cần đọc được từ client để hiển thị skillName (mastery display,
-- mục 5.4) — cùng pattern published+program-scope như question. lesson_skill
-- và question_skill KHÔNG có use case đọc trực tiếp từ learner (chỉ dùng nội
-- bộ bởi apply_question_attempt() và domain layer qua service/RPC) — bật RLS
-- nhưng không tạo policy nào, tức chặn hoàn toàn truy cập qua PostgREST
-- (service_role và SECURITY DEFINER function vẫn bypass được).
alter table skill enable row level security;
create policy "any authenticated reads published skill" on skill
  for select using (
    auth.role() = 'authenticated'
    and exists (
      select 1 from course c
      join program_membership pm on pm.learning_program_id = c.learning_program_id
      where c.id = skill.course_id
        and c.status = 'published'
        and pm.learner_id = auth.uid()
        and pm.is_active
    )
  );

alter table lesson_skill enable row level security;
alter table question_skill enable row level security;
