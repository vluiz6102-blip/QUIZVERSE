-- QuizVerse question bank
-- Apply this migration in the Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  category_slug text not null,
  subcategory_slug text,
  difficulty smallint not null check (difficulty between 1 and 5),
  question text not null check (char_length(question) between 8 and 500),
  options jsonb not null,
  correct_index smallint not null check (correct_index between 0 and 3),
  explanation text not null default '' check (char_length(explanation) <= 1200),
  language text not null default 'pt-BR',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  source_name text,
  source_url text,
  license text,
  attribution text,
  fingerprint text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint questions_options_four check (
    jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 4
  ),
  constraint questions_options_strings check (
    not exists (
      select 1 from jsonb_array_elements(options) item
      where jsonb_typeof(item) <> 'string' or char_length(trim(item #>> '{}')) = 0
    )
  ),
  constraint questions_unique_fingerprint unique (fingerprint)
);

create index if not exists questions_category_difficulty_status_idx
  on public.questions (category_slug, difficulty, status, id);
create index if not exists questions_status_language_idx
  on public.questions (status, language, id);
create index if not exists questions_subcategory_idx
  on public.questions (category_slug, subcategory_slug);

alter table public.questions enable row level security;

drop policy if exists "Approved questions are readable by everyone" on public.questions;
create policy "Approved questions are readable by everyone"
  on public.questions for select
  using (status = 'approved');

-- No public insert/update/delete policies. Content ingestion and moderation
-- must use a trusted server-side process with a service-role secret.
