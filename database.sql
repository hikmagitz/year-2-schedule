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

-- Admins open and change every class, see the accounts and choose the leaders. Add the first one by hand.
create table public.schedule_admins (uid uuid primary key references auth.users(id) on delete cascade);
alter table public.schedule_admins enable row level security;
revoke all on public.schedule_admins from anon, authenticated;
grant select on public.schedule_admins to authenticated;
create policy "admin sees own row" on public.schedule_admins for select to authenticated using (uid = (select auth.uid()));

alter policy "signed in reads live classes, leader reads own" on public.schedule_classes
  using (live or exists (select 1 from public.schedule_leaders l where l.cls = schedule_classes.id) or exists (select 1 from public.schedule_admins));
alter policy "signed in reads class info, leader reads all of own class" on public.schedule_docs
  using (col in ('changes','exams','news','settings') or exists (select 1 from public.schedule_leaders l where l.cls = schedule_docs.cls) or exists (select 1 from public.schedule_admins));
alter policy "leader inserts in own class" on public.schedule_docs
  with check (exists (select 1 from public.schedule_leaders l where l.cls = schedule_docs.cls) or exists (select 1 from public.schedule_admins));
alter policy "leader updates own class" on public.schedule_docs
  using (exists (select 1 from public.schedule_leaders l where l.cls = schedule_docs.cls) or exists (select 1 from public.schedule_admins))
  with check (exists (select 1 from public.schedule_leaders l where l.cls = schedule_docs.cls) or exists (select 1 from public.schedule_admins));
alter policy "leader deletes in own class" on public.schedule_docs
  using (exists (select 1 from public.schedule_leaders l where l.cls = schedule_docs.cls) or exists (select 1 from public.schedule_admins));

-- Admin tools. Each one checks the caller first.
create function public.schedule_accounts() returns table (uid uuid, email text, cls text, grp text, leads text[], admin boolean, seen date)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.schedule_admins a where a.uid = auth.uid()) then raise exception 'admin only' using errcode = '42501'; end if;
  return query select u.id, u.email::text, left(s.data->>'cls',40), left(s.data->>'grp',20),
    array(select l.cls from public.schedule_leaders l where l.uid = u.id order by 1),
    exists (select 1 from public.schedule_admins a where a.uid = u.id), u.last_sign_in_at::date
    from auth.users u left join public.schedule_users s on s.uid = u.id order by u.email;
end $$;
create function public.schedule_set_leader(p_uid uuid, p_cls text, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.schedule_admins a where a.uid = auth.uid()) then raise exception 'admin only' using errcode = '42501'; end if;
  if p_on then insert into public.schedule_leaders(uid, cls) values (p_uid, p_cls) on conflict do nothing;
  else delete from public.schedule_leaders l where l.uid = p_uid and l.cls = p_cls; end if;
end $$;
create function public.schedule_delete_account(p_uid uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.schedule_admins a where a.uid = auth.uid()) then raise exception 'admin only' using errcode = '42501'; end if;
  if exists (select 1 from public.schedule_admins a where a.uid = p_uid) then raise exception 'an admin account cannot be deleted here'; end if;
  delete from auth.users u where u.id = p_uid;
end $$;
revoke execute on function public.schedule_accounts(), public.schedule_set_leader(uuid,text,boolean), public.schedule_delete_account(uuid) from public, anon;
grant execute on function public.schedule_accounts(), public.schedule_set_leader(uuid,text,boolean), public.schedule_delete_account(uuid) to authenticated;

-- The end of the school year. A year is named by the year it starts in and changes on 21 September (Bucharest).
create table public.schedule_year (one boolean primary key default true check (one), ay int not null);
insert into public.schedule_year(ay) values (2026);
alter table public.schedule_year enable row level security;
revoke all on public.schedule_year from anon, authenticated;
/* Runs every night.
   1. On the first night of a new school year: clears names, attendance, notices, tasks and changes, and ends every leader's access. Admins stay.
   2. Deletes the accounts whose 6th year ended more than 3 months ago (after 31 December). The year someone last chose is data.ay; choosing
      "still in Year VI" moves it on, and so keeps the account. Someone who stops visiting is counted as moving up each year. Admins stay. */
create function public.schedule_nightly(p_day date default (now() at time zone 'Europe/Bucharest')::date) returns void
language plpgsql security definer set search_path = '' as $$
declare cur int := extract(year from p_day)::int - case when to_char(p_day,'MM-DD') < '09-21' then 1 else 0 end; old int;
begin
  select y.ay into old from public.schedule_year y for update;
  if cur > old then
    delete from public.schedule_docs where true;
    delete from public.schedule_leaders where true;
    update public.schedule_year set ay = cur where true;
  end if;
  delete from auth.users u using public.schedule_users s
    where s.uid = u.id and s.data->>'cls' ~ '-[1-6]$'
      and not exists (select 1 from public.schedule_admins a where a.uid = u.id)
      and extract(year from p_day)::int >= 2 + 6 - right(s.data->>'cls',1)::int
        + case when s.data->>'ay' ~ '^20[0-9]{2}$' then (s.data->>'ay')::int else 2026 end;
end $$;
revoke execute on function public.schedule_nightly(date) from public, anon, authenticated;
create extension if not exists pg_cron;
select cron.schedule('schedule-nightly', '10 22 * * *', 'select public.schedule_nightly()');

insert into public.schedule_classes(id,name,short,groups,live) values
  ('medicine-en-1','Medicine in English, Year I','Year I','{E11,E12,E13,E14}',false),
  ('medicine-en-3','Medicine in English, Year III','Year III','{E31,E32,E33,E34,E35}',false),
  ('medicine-en-4','Medicine in English, Year IV','Year IV','{E41,E42,E43,E44,E45}',false),
  ('medicine-en-5','Medicine in English, Year V','Year V','{E51,E52,E53,E54,E55}',false),
  ('medicine-en-6','Medicine in English, Year VI','Year VI','{E61,E62,E63,E64,E65}',false)
  on conflict (id) do nothing;
