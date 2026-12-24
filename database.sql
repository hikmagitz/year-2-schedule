-- Shared data for the class schedules (Supabase). Every class has its own changes, leaders, tasks and names.
-- New class: insert a row into schedule_classes, then set live to true when it is ready to be shown.
-- New leader: the person makes an account on the site, then insert their id and class into schedule_leaders.
create table public.schedule_classes (
  id text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  name text not null check (length(name) between 1 and 80),
  short text not null check (length(short) between 1 and 30),
  groups text[] not null check (cardinality(groups) between 1 and 40),
  live boolean not null default false,
  created_at timestamptz not null default now());
insert into public.schedule_classes(id,name,short,groups,live)
  values ('medicine-en-2','Medicine in English, Year II','Year II',array['E21','E22','E23','E24'],true);

create table public.schedule_leaders (
  uid uuid references auth.users(id) on delete cascade,
  cls text not null default 'medicine-en-2' references public.schedule_classes(id),
  primary key (uid, cls));

create table public.schedule_docs (
  cls text not null default 'medicine-en-2' references public.schedule_classes(id),
  col text not null check (col in ('changes','exams','news','settings','tasks','roster','attendance')),
  id text not null check (length(id) between 1 and 200),
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 60000),
  updated_at timestamptz not null default now(),
  primary key (cls, col, id));

-- Optional accounts: each person's own class, group and choices, readable only by that person.
create table public.schedule_users (
  uid uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 20000),
  updated_at timestamptz not null default now());

alter table public.schedule_classes enable row level security;
alter table public.schedule_leaders enable row level security;
alter table public.schedule_docs enable row level security;
alter table public.schedule_users enable row level security;
revoke all on public.schedule_classes, public.schedule_leaders, public.schedule_docs, public.schedule_users from anon, authenticated;
grant select on public.schedule_classes to anon, authenticated;
grant select on public.schedule_leaders to authenticated;
grant select on public.schedule_docs to anon;
grant select, insert, update, delete on public.schedule_docs, public.schedule_users to authenticated;

create policy "everyone reads live classes" on public.schedule_classes for select to anon using (live);
create policy "signed in reads live classes, leader reads own" on public.schedule_classes for select to authenticated
  using (live or exists (select 1 from public.schedule_leaders l where l.cls = schedule_classes.id));
create policy "leader sees own row" on public.schedule_leaders for select to authenticated using (uid = (select auth.uid()));
create policy "everyone reads class info" on public.schedule_docs for select to anon using (col in ('changes','exams','news','settings'));
create policy "signed in reads class info, leader reads all of own class" on public.schedule_docs for select to authenticated
  using (col in ('changes','exams','news','settings') or exists (select 1 from public.schedule_leaders l where l.cls = schedule_docs.cls));
create policy "leader inserts in own class" on public.schedule_docs for insert to authenticated
  with check (exists (select 1 from public.schedule_leaders l where l.cls = schedule_docs.cls));
create policy "leader updates own class" on public.schedule_docs for update to authenticated
  using (exists (select 1 from public.schedule_leaders l where l.cls = schedule_docs.cls))
  with check (exists (select 1 from public.schedule_leaders l where l.cls = schedule_docs.cls));
create policy "leader deletes in own class" on public.schedule_docs for delete to authenticated
  using (exists (select 1 from public.schedule_leaders l where l.cls = schedule_docs.cls));
create policy "own row only" on public.schedule_users for all to authenticated
  using (uid = (select auth.uid())) with check (uid = (select auth.uid()));
