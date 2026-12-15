-- Content planner: tables, access rules and the team-code sign-up.
-- Every name starts with planner_ so it can live beside another app.

create schema if not exists planner_private;

create table public.planner_members (
  user_id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  role text not null default 'member' check (role in ('admin', 'member')),
  joined_at timestamptz not null default now()
);

create table public.planner_records (
  kind text not null check (kind in ('item', 'event', 'service', 'request', 'person', 'settings')),
  id text not null check (char_length(id) <= 64),
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 100000),
  updated_at timestamptz not null default now(),
  primary key (kind, id)
);

-- The team code. Kept out of the API; admins read it with planner_team_code().
create table planner_private.invite (
  only_one boolean primary key default true check (only_one),
  code text not null default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)
);
insert into planner_private.invite default values;

create function planner_private.my_role() returns text
language sql stable security definer set search_path = ''
as $$ select role from public.planner_members where user_id = (select auth.uid()) $$;

alter table planner_private.invite enable row level security;
alter table public.planner_members enable row level security;
alter table public.planner_records enable row level security;

create policy "team sees the team" on public.planner_members
  for select to authenticated using ((select planner_private.my_role()) is not null);
create policy "admins remove people" on public.planner_members
  for delete to authenticated using ((select planner_private.my_role()) = 'admin' and user_id <> (select auth.uid()));
create policy "team uses the planner" on public.planner_records
  for all to authenticated
  using ((select planner_private.my_role()) is not null)
  with check ((select planner_private.my_role()) is not null);

-- Signed-in person + right code = on the team. The first one in is the admin.
create function public.planner_join(team_code text, display_name text) returns text
language plpgsql security definer set search_path = ''
as $$
declare given_role text;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  perform 1 from planner_private.invite where code = lower(trim(team_code)) for update;
  if not found then
    perform pg_sleep(1);
    raise exception 'wrong code';
  end if;
  select case when exists (select 1 from public.planner_members) then 'member' else 'admin' end into given_role;
  insert into public.planner_members (user_id, name, role)
    values (auth.uid(), left(trim(display_name), 80), given_role)
    on conflict (user_id) do nothing;
  return given_role;
end $$;

create function public.planner_team_code() returns text
language sql stable security definer set search_path = ''
as $$ select code from planner_private.invite where planner_private.my_role() = 'admin' $$;

revoke all on schema planner_private from public, anon;
revoke all on all tables in schema planner_private from public, anon, authenticated;
revoke all on function planner_private.my_role() from public, anon;
grant usage on schema planner_private to authenticated;
grant execute on function planner_private.my_role() to authenticated;
revoke all on function public.planner_join(text, text), public.planner_team_code() from public, anon;
grant execute on function public.planner_join(text, text), public.planner_team_code() to authenticated;
revoke all on public.planner_members, public.planner_records from anon, authenticated;
grant select, delete on public.planner_members to authenticated;
grant select, insert, update, delete on public.planner_records to authenticated;

alter publication supabase_realtime add table public.planner_records;
