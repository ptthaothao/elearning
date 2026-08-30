-- system-design.md mục 2.1 — Identity & Education Context

create table education_level (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  label text not null,
  sort_order int not null,
  created_at timestamptz not null default now()
);

create table learning_program (
  id uuid primary key default gen_random_uuid(),
  education_level_id uuid not null references education_level(id) on delete restrict,
  code text unique not null,
  name text not null,
  description text,
  created_at timestamptz not null default now()
);
create index idx_learning_program_level on learning_program(education_level_id);

create table learner_profile (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  education_level_id uuid references education_level(id),
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table program_membership (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references learner_profile(id) on delete cascade,
  learning_program_id uuid not null references learning_program(id) on delete cascade,
  joined_at timestamptz not null default now(),
  is_active boolean not null default true,
  unique (learner_id, learning_program_id)
);
create index idx_membership_learner on program_membership(learner_id) where is_active;

-- RLS
alter table learner_profile enable row level security;
create policy "learner reads own profile" on learner_profile
  for select using (auth.uid() = id);
create policy "learner updates own profile" on learner_profile
  for update using (auth.uid() = id);

alter table program_membership enable row level security;
create policy "learner manages own membership" on program_membership
  for all using (auth.uid() = learner_id);
