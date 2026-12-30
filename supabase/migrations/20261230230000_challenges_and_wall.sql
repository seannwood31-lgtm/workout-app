-- Challenges, accountability partners, and a wall of prayer requests and wins.

-- A challenge is a commitment that runs every day from a start date for a set number of days.
alter table public.commitments
  add column starts date,
  add column days int check (days between 7 and 90),
  add constraint starts_with_days check ((starts is null) = (days is null));

-- Who someone picked to keep them accountable. Group mates can see it; only they can change it.
alter table public.people add column partner uuid references public.people (id) on delete set null;
create index on public.people (partner);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.people (id) on delete cascade,
  kind text not null check (kind in ('prayer', 'win')),
  text text not null check (char_length(trim(text)) between 1 and 500),
  answered boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.posts (group_id, created_at);
create index on public.posts (user_id);
create table public.post_taps (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.people (id) on delete cascade,
  primary key (post_id, user_id)
);
create index on public.post_taps (user_id);

alter table public.posts enable row level security;
alter table public.post_taps enable row level security;
revoke all on public.posts, public.post_taps from anon, authenticated;
grant select, delete on public.posts, public.post_taps to authenticated;
grant insert (group_id, kind, text) on public.posts to authenticated;
grant update (answered) on public.posts to authenticated;
grant insert (post_id, user_id) on public.post_taps to authenticated;

create policy "see your group's wall" on public.posts for select to authenticated
  using (group_id = (select private.my_group()));
create policy "post to your group" on public.posts for insert to authenticated
  with check (group_id = (select private.my_group()) and user_id = (select auth.uid()));
create policy "mark your own answered" on public.posts for update to authenticated
  using (user_id = (select auth.uid()) and group_id = (select private.my_group()))
  with check (user_id = (select auth.uid()) and group_id = (select private.my_group()));
create policy "delete your own, or any in a group you own" on public.posts for delete to authenticated
  using (user_id = (select auth.uid()) or (group_id = (select private.my_group())
    and exists (select 1 from public.groups g where g.id = group_id and g.owner = (select auth.uid()))));

create policy "see taps on your group's wall" on public.post_taps for select to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id and p.group_id = (select private.my_group())));
create policy "tap for yourself" on public.post_taps for insert to authenticated
  with check (user_id = (select auth.uid())
    and exists (select 1 from public.posts p where p.id = post_id and p.group_id = (select private.my_group())));
create policy "undo your tap" on public.post_taps for delete to authenticated using (user_id = (select auth.uid()));

-- The owner can also drop commitments, so one from someone who left doesn't stay forever.
drop policy "drop your own" on public.commitments;
create policy "drop your own, or any in a group you own" on public.commitments for delete to authenticated
  using (created_by = (select auth.uid()) or (group_id = (select private.my_group())
    and exists (select 1 from public.groups g where g.id = group_id and g.owner = (select auth.uid()))));

-- What someone wrote on a group's wall leaves with them, however they leave.
create function private.clear_wall() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  delete from public.posts where group_id = old.group_id and user_id = old.user_id;
  delete from public.post_taps t using public.posts p where t.post_id = p.id and p.group_id = old.group_id and t.user_id = old.user_id;
  return old;
end $$;
revoke all on function private.clear_wall() from public;
create trigger clear_wall after delete on public.group_members for each row execute function private.clear_wall();
