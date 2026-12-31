-- Profile pictures. One small square JPEG each, seen only by you and your group.
create table public.faces (
  id uuid primary key default auth.uid() references public.people (id) on delete cascade,
  data text not null check (octet_length(data) < 80000 and data ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$'),
  -- Lets phones see whether a picture changed without downloading it again.
  version text generated always as (md5(data)) stored
);
alter table public.faces enable row level security;
revoke all on public.faces from anon, authenticated;
grant select, delete on public.faces to authenticated;
grant insert (id, data), update (id, data) on public.faces to authenticated;
create policy "see group mates' pictures" on public.faces for select to authenticated using (private.can_see(id));
create policy "add your picture" on public.faces for insert to authenticated with check (id = (select auth.uid()));
create policy "change your picture" on public.faces for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "remove your picture" on public.faces for delete to authenticated using (id = (select auth.uid()));
