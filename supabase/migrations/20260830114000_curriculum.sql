-- system-design.md mục 2.2 — Curriculum

create table course (
  id uuid primary key default gen_random_uuid(),
  learning_program_id uuid not null references learning_program(id) on delete cascade,
  code text unique not null,
  name text not null,
  display_label text,
  sort_order int not null default 0,
  status text not null default 'draft' check (status in ('draft','published','archived'))
);
create index idx_course_program on course(learning_program_id);

create table module (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references course(id) on delete cascade,
  code text not null,
  name text not null,
  sort_order int not null default 0,
  unique (course_id, code)
);
create index idx_module_course on module(course_id);

create table lesson (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references module(id) on delete cascade,
  slug text not null,
  title text not null,
  estimated_minutes int default 10,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  sort_order int not null default 0,
  unique (module_id, slug)
);
create index idx_lesson_module on lesson(module_id) where status = 'published';

create table lesson_block (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references lesson(id) on delete cascade,
  block_type text not null check (block_type in
    ('theory','example','formula','note','demo','mini_quiz','practice_ref')),
  sort_order int not null,
  content jsonb not null
);
create index idx_block_lesson on lesson_block(lesson_id, sort_order);

-- Curriculum là published content, đọc công khai cho learner đã đăng nhập
alter table course enable row level security;
create policy "any authenticated reads published course" on course
  for select using (auth.role() = 'authenticated' and status = 'published');

alter table module enable row level security;
create policy "any authenticated reads module of published course" on module
  for select using (
    auth.role() = 'authenticated'
    and exists (select 1 from course c where c.id = course_id and c.status = 'published')
  );

alter table lesson enable row level security;
create policy "any authenticated reads published lesson" on lesson
  for select using (auth.role() = 'authenticated' and status = 'published');

alter table lesson_block enable row level security;
create policy "any authenticated reads block of published lesson" on lesson_block
  for select using (
    auth.role() = 'authenticated'
    and exists (select 1 from lesson l where l.id = lesson_id and l.status = 'published')
  );
-- admin write: qua service role key trong admin route, KHÔNG qua RLS learner
