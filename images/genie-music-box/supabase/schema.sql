-- Enable anonymous sign-ins in Supabase Auth settings if using guest project saves.
create extension if not exists pgcrypto;
create table if not exists public.song_projects (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 title text not null check (length(title)<=200),
 mode text not null check(mode in ('create','change','improve')),
 provider text not null default 'Suno',
 master_lyrics text not null default '',
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.song_variations (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.song_projects(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 parent_id uuid null references public.song_variations(id) on delete set null,
 label text not null default 'Version',
 title text not null,
 lyrics text not null,
 style_prompt text not null,
 voice text not null default '',
 notes jsonb not null default '[]'::jsonb,
 provider text not null,
 created_at timestamptz not null default now()
);
create index if not exists song_projects_user_id_idx on public.song_projects(user_id);
create index if not exists song_variations_project_id_idx on public.song_variations(project_id);
alter table public.song_projects enable row level security;
alter table public.song_variations enable row level security;
create policy "own projects read" on public.song_projects for select to authenticated using(auth.uid()=user_id);
create policy "own projects create" on public.song_projects for insert to authenticated with check(auth.uid()=user_id);
create policy "own projects update" on public.song_projects for update to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);
create policy "own projects delete" on public.song_projects for delete to authenticated using(auth.uid()=user_id);
create policy "own variations read" on public.song_variations for select to authenticated using(auth.uid()=user_id AND exists(select 1 from public.song_projects p where p.id=project_id and p.user_id=auth.uid()));
create policy "own variations create" on public.song_variations for insert to authenticated with check(auth.uid()=user_id AND exists(select 1 from public.song_projects p where p.id=project_id and p.user_id=auth.uid()));
create policy "own variations delete" on public.song_variations for delete to authenticated using(auth.uid()=user_id);
-- v0.7 intentionally omits media uploads, audio analysis, and provider APIs.
