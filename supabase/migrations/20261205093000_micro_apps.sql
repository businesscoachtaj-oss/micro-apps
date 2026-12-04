-- Micro apps (5 Dec 2026, Taj). Same Supabase as Totality, Training and Nutrition.
-- 1. micro_app_signups: which micro app a person signed up from. They can add and see their own row only.
create table if not exists public.micro_app_signups (
  user_id uuid not null references auth.users(id) on delete cascade,
  app_id text not null,
  platform text,
  created_at timestamptz not null default now(),
  primary key (user_id, app_id)
);
alter table public.micro_app_signups enable row level security;
drop policy if exists "micro_app_signups insert own" on public.micro_app_signups;
create policy "micro_app_signups insert own" on public.micro_app_signups for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "micro_app_signups read own" on public.micro_app_signups;
create policy "micro_app_signups read own" on public.micro_app_signups for select to authenticated using (user_id = auth.uid());

-- 2. micro_exercise_media: demo video and picture for library exercises by name, readable without an account.
-- Library exercises only (is_global, the same as the main apps), never a trainer's own exercises. At most 60 names a call.
create or replace function public.micro_exercise_media(p_names text[])
returns table(name text, id uuid, video_url text, thumbnail_url text)
language sql stable security definer set search_path = public as $$
  select e.name, e.id, e.video_url, e.thumbnail_url
  from public.exercises e
  where e.is_global and e.name = any(p_names[1:60])
$$;
revoke all on function public.micro_exercise_media(text[]) from public;
grant execute on function public.micro_exercise_media(text[]) to anon, authenticated;
