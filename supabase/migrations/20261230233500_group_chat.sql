-- A chat for each group. A nudge is a message with the person it was meant for.
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.people (id) on delete cascade,
  nudged uuid references public.people (id) on delete set null,
  text text not null check (char_length(trim(text)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index on public.messages (group_id, created_at);
create index on public.messages (user_id);
create index on public.messages (nudged);

alter table public.messages enable row level security;
revoke all on public.messages from anon, authenticated;
grant select, delete on public.messages to authenticated;
grant insert (group_id, nudged, text) on public.messages to authenticated;

create policy "see your group's chat" on public.messages for select to authenticated
  using (group_id = (select private.my_group()));
create policy "write to your group's chat" on public.messages for insert to authenticated
  with check (group_id = (select private.my_group()) and user_id = (select auth.uid())
    and (nudged is null or (nudged <> (select auth.uid()) and private.can_see(nudged))));
create policy "delete your own, or any in a group you own" on public.messages for delete to authenticated
  using (user_id = (select auth.uid()) or (group_id = (select private.my_group())
    and exists (select 1 from public.groups g where g.id = group_id and g.owner = (select auth.uid()))));

-- Like the wall, what someone wrote in the chat leaves with them.
create function private.clear_chat() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  delete from public.messages where group_id = old.group_id and user_id = old.user_id;
  return old;
end $$;
revoke all on function private.clear_chat() from public;
create trigger clear_chat after delete on public.group_members for each row execute function private.clear_chat();
