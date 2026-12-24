-- Shared data for the Year II schedule. To make someone a group leader: create their account under
-- Authentication > Users, then insert its id into schedule_leaders.
create table public.schedule_leaders (uid uuid primary key references auth.users(id) on delete cascade);
create table public.schedule_docs (
  col text not null check (col in ('changes','exams','news','settings','tasks','roster','attendance')),
  id text not null check (length(id) between 1 and 200),
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 60000),
  updated_at timestamptz not null default now(),
  primary key (col, id));
alter table public.schedule_leaders enable row level security;
alter table public.schedule_docs enable row level security;
revoke all on public.schedule_leaders, public.schedule_docs from anon, authenticated;
grant select on public.schedule_leaders to authenticated;
grant select on public.schedule_docs to anon;
grant select, insert, update, delete on public.schedule_docs to authenticated;
create policy "leader sees own row" on public.schedule_leaders for select to authenticated using (uid = (select auth.uid()));
create policy "everyone reads class info" on public.schedule_docs for select to anon using (col in ('changes','exams','news','settings'));
create policy "signed in reads class info, leader reads all" on public.schedule_docs for select to authenticated
  using (col in ('changes','exams','news','settings') or exists (select 1 from public.schedule_leaders));
create policy "leader inserts" on public.schedule_docs for insert to authenticated with check (exists (select 1 from public.schedule_leaders));
create policy "leader updates" on public.schedule_docs for update to authenticated using (exists (select 1 from public.schedule_leaders)) with check (exists (select 1 from public.schedule_leaders));
create policy "leader deletes" on public.schedule_docs for delete to authenticated using (exists (select 1 from public.schedule_leaders));

-- Optional accounts: each person's own group and choices, readable only by that person.
create table public.schedule_users (
  uid uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 20000),
  updated_at timestamptz not null default now());
alter table public.schedule_users enable row level security;
revoke all on public.schedule_users from anon, authenticated;
grant select, insert, update, delete on public.schedule_users to authenticated;
create policy "own row only" on public.schedule_users for all to authenticated
  using (uid = (select auth.uid())) with check (uid = (select auth.uid()));
