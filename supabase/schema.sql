-- Run once in Supabase: SQL Editor > New query > paste > Run.
create table if not exists public.scores (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 1 and 16),
  course text not null check (course in ('library','grounds','tour')),
  ms integer not null check (ms between 5000 and 3600000),
  created_at timestamptz not null default now()
);
create index if not exists scores_rank on public.scores (course, ms);
alter table public.scores enable row level security;
-- Anyone may read the board and add a time. Nobody may edit or delete from the game.
create policy "read scores" on public.scores for select to anon using (true);
create policy "add score" on public.scores for insert to anon with check (true);
grant select on public.scores to anon;
grant insert (name, course, ms) on public.scores to anon;
