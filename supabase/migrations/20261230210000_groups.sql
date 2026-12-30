-- Accounts, groups and shared logs. Every table has row level security:
-- group members can read each other's shared rows, and only the owner of a row can change it.

create table public.people (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 40),
  goals jsonb not null default '[]' check (jsonb_typeof(goals) = 'array' and octet_length(goals::text) < 50000)
);
-- Never shared: body weight, height, typed-in bests and notes.
create table public.private_details (
  id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and octet_length(data::text) < 1000000)
);
create table public.days (
  user_id uuid not null references public.people (id) on delete cascade,
  date date not null,
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) < 50000),
  primary key (user_id, date)
);
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 40),
  code text not null unique,
  owner uuid not null references public.people (id)
);
-- One group at a time, so user_id alone is the key.
create table public.group_members (
  user_id uuid primary key references public.people (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  joined_at timestamptz not null default now()
);
create index on public.group_members (group_id);
create table public.commitments (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  created_by uuid not null default auth.uid() references public.people (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  per_week int not null check (per_week between 1 and 7),
  source text not null check (source in ('workouts', 'goals', 'checkin')),
  created_at timestamptz not null default now()
);
create index on public.commitments (group_id);
create table public.check_ins (
  commitment_id uuid not null references public.commitments (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.people (id) on delete cascade,
  date date not null,
  primary key (commitment_id, user_id, date)
);
create index on public.check_ins (user_id);

-- Security definer, so the policies below can look at membership without looping through its own policy.
create schema private;
grant usage on schema private to authenticated;
create function private.my_group() returns uuid
  language sql stable security definer set search_path = ''
  as $$ select group_id from public.group_members where user_id = auth.uid() $$;
create function private.can_see(person uuid) returns boolean
  language sql stable security definer set search_path = ''
  as $$ select person = auth.uid() or exists (
    select 1 from public.group_members a join public.group_members b using (group_id)
    where a.user_id = auth.uid() and b.user_id = person) $$;
create function private.new_code() returns text
  language sql volatile set search_path = ''
  as $$ select substr(replace(gen_random_uuid()::text, '-', ''), 1, 12) $$;
revoke all on all functions in schema private from public;
grant execute on function private.my_group(), private.can_see(uuid) to authenticated;

alter table public.people enable row level security;
alter table public.private_details enable row level security;
alter table public.days enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.commitments enable row level security;
alter table public.check_ins enable row level security;

revoke all on public.people, public.private_details, public.days, public.groups, public.group_members,
  public.commitments, public.check_ins from anon, authenticated;
grant select, insert, update on public.people, public.private_details, public.days to authenticated;
grant select on public.groups, public.group_members to authenticated;
grant delete on public.group_members to authenticated;
grant select, insert, delete on public.commitments, public.check_ins to authenticated;

create policy "see group mates" on public.people for select to authenticated using (private.can_see(id));
create policy "add yourself" on public.people for insert to authenticated with check (id = (select auth.uid()));
create policy "edit yourself" on public.people for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "only you" on public.private_details for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "see group mates' days" on public.days for select to authenticated using (private.can_see(user_id));
create policy "add your days" on public.days for insert to authenticated with check (user_id = (select auth.uid()));
create policy "edit your days" on public.days for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "see your group" on public.groups for select to authenticated using (id = (select private.my_group()));
create policy "see members" on public.group_members for select to authenticated
  using (group_id = (select private.my_group()));
create policy "owner removes others" on public.group_members for delete to authenticated
  using (user_id <> (select auth.uid()) and exists (
    select 1 from public.groups g where g.id = group_id and g.owner = (select auth.uid())));

create policy "see group commitments" on public.commitments for select to authenticated
  using (group_id = (select private.my_group()));
create policy "add to your group" on public.commitments for insert to authenticated
  with check (group_id = (select private.my_group()) and created_by = (select auth.uid()));
create policy "drop your own" on public.commitments for delete to authenticated using (created_by = (select auth.uid()));

create policy "see group check-ins" on public.check_ins for select to authenticated
  using (exists (select 1 from public.commitments c where c.id = commitment_id and c.group_id = (select private.my_group())));
create policy "check yourself in" on public.check_ins for insert to authenticated
  with check (user_id = (select auth.uid())
    and exists (select 1 from public.commitments c where c.id = commitment_id and c.group_id = (select private.my_group())));
create policy "undo your check-in" on public.check_ins for delete to authenticated using (user_id = (select auth.uid()));

-- Joining goes through these, so nobody can add another person or enter a group without its code.
create function public.create_group(group_name text) returns uuid
  language plpgsql security definer set search_path = '' as $$
declare g uuid;
begin
  if private.my_group() is not null then raise exception 'already in a group'; end if;
  insert into public.groups (name, code, owner) values (trim(group_name), private.new_code(), auth.uid()) returning id into g;
  insert into public.group_members (user_id, group_id) values (auth.uid(), g);
  return g;
end $$;
create function public.group_for_code(invite text) returns text
  language sql stable security definer set search_path = ''
  as $$ select name from public.groups where code = lower(trim(invite)) $$;
create function public.join_group(invite text) returns uuid
  language plpgsql security definer set search_path = '' as $$
declare g uuid; mine uuid := private.my_group();
begin
  select id into g from public.groups where code = lower(trim(invite)) for update;
  if g is null then raise exception 'invite not found'; end if;
  if mine = g then return g; end if;
  if mine is not null then raise exception 'already in a group'; end if;
  if (select count(*) from public.group_members where group_id = g) >= 30 then raise exception 'group is full'; end if;
  insert into public.group_members (user_id, group_id) values (auth.uid(), g);
  return g;
end $$;
create function public.new_invite() returns text
  language sql volatile security definer set search_path = ''
  as $$ update public.groups set code = private.new_code() where owner = auth.uid() and id = private.my_group() returning code $$;
-- The longest-standing member takes over from an owner who leaves; an empty group is deleted.
create function public.leave_group() returns void
  language plpgsql security definer set search_path = '' as $$
declare g uuid := private.my_group(); heir uuid;
begin
  if g is null then return; end if;
  perform 1 from public.groups where id = g for update;
  delete from public.group_members where user_id = auth.uid();
  select user_id into heir from public.group_members where group_id = g order by joined_at, user_id limit 1;
  if heir is null then delete from public.groups where id = g;
  else update public.groups set owner = heir where id = g and owner = auth.uid(); end if;
end $$;
create function public.delete_account() returns void
  language plpgsql security definer set search_path = '' as $$
begin
  perform public.leave_group();
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.create_group(text), public.group_for_code(text), public.join_group(text),
  public.new_invite(), public.leave_group(), public.delete_account() from public, anon;
grant execute on function public.create_group(text), public.group_for_code(text), public.join_group(text),
  public.new_invite(), public.leave_group(), public.delete_account() to authenticated;
