-- system-design.md mục 2.4 — Question Bank (Sprint 3 #1)

create table question (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references course(id) on delete cascade,
  question_type text not null check (question_type in
    ('single_choice','multi_choice','numeric','essay')),
  difficulty text not null check (difficulty in ('easy','medium','hard')),
  content jsonb not null,
  explanation jsonb,
  source text,
  is_ai_generated boolean not null default false,
  review_status text not null default 'pending' check (review_status in
    ('pending','approved','rejected')),
  status text not null default 'draft' check (status in ('draft','published','archived'))
);
create index idx_question_course on question(course_id) where status = 'published';

create table question_option (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references question(id) on delete cascade,
  content jsonb not null,
  is_correct boolean not null default false,
  sort_order int not null
);
create index idx_option_question on question_option(question_id);

-- RLS: học theo đúng bài học S2-008/S2-014 (course/lesson RLS thiếu program
-- scope, phải vá sau) — viết đúng ngay từ đầu: join thẳng vào course (question
-- có FK trực tiếp course_id, không cần chuỗi join như lesson) + kiểm tra
-- program_membership, không chỉ status.
--
-- QUAN TRỌNG: is_correct KHÔNG bao giờ được service layer trả về client
-- trước khi nộp bài (mục 5.1) — RLS ở đây chỉ lọc ĐƯỢC row, KHÔNG lọc được
-- cột, nên discipline thật sự nằm ở packages/domain/src/question.ts (luôn
-- select danh sách cột tường minh, không bao giờ "select *" hay select
-- is_correct trong đường lấy câu hỏi để làm).
alter table question enable row level security;
create policy "any authenticated reads published question" on question
  for select using (
    auth.role() = 'authenticated'
    and status = 'published'
    and exists (
      select 1 from course c
      join program_membership pm on pm.learning_program_id = c.learning_program_id
      where c.id = question.course_id
        and c.status = 'published'
        and pm.learner_id = auth.uid()
        and pm.is_active
    )
  );

alter table question_option enable row level security;
create policy "any authenticated reads published question option" on question_option
  for select using (
    auth.role() = 'authenticated'
    and exists (
      select 1 from question q
      join course c on c.id = q.course_id
      join program_membership pm on pm.learning_program_id = c.learning_program_id
      where q.id = question_option.question_id
        and q.status = 'published'
        and c.status = 'published'
        and pm.learner_id = auth.uid()
        and pm.is_active
    )
  );
