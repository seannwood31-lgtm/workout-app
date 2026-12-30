-- Group mates can see each other's splits. Sharing is on until the person turns it off, which also empties the copy.
alter table public.people
  add column share_splits boolean not null default true,
  add column splits jsonb not null default '[]'
    check (jsonb_typeof(splits) = 'array' and octet_length(splits::text) < 300000);

-- Progress photos someone chose to send to their group's chat. Kept as rows, not files with links, so the same
-- rules guard them and deleting the message, leaving the group or deleting the account really removes them.
alter table public.messages add column photo boolean not null default false;
alter table public.messages drop constraint messages_text_check;
alter table public.messages add constraint messages_text_check
  check (char_length(text) <= 500 and (photo or char_length(trim(text)) >= 1));

create table public.message_photos (
  message_id uuid primary key references public.messages (id) on delete cascade,
  data text not null check (octet_length(data) < 1500000 and data ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$')
);
alter table public.message_photos enable row level security;
revoke all on public.message_photos from anon, authenticated;
grant select on public.message_photos to authenticated;
create policy "see photos in your group's chat" on public.message_photos for select to authenticated
  using (exists (select 1 from public.messages m where m.id = message_id and m.group_id = (select private.my_group())));

-- The only way to send a photo. Adults only, by the birth date in their private answers.
create function public.send_photo(caption text, picture text) returns uuid
  language plpgsql security definer set search_path = '' as $$
declare g uuid := private.my_group(); born text; m uuid;
begin
  if g is null then raise exception 'no group'; end if;
  select data -> 'about' ->> 'birth' into born from public.private_details where id = auth.uid();
  if born is null or born !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'birth date needed'; end if;
  if born::date > current_date - interval '18 years' then raise exception 'adults only'; end if;
  insert into public.messages (group_id, user_id, text, photo) values (g, auth.uid(), trim(coalesce(caption, '')), true) returning id into m;
  insert into public.message_photos (message_id, data) values (m, picture);
  return m;
end $$;
revoke all on function public.send_photo(text, text) from public, anon;
grant execute on function public.send_photo(text, text) to authenticated;
