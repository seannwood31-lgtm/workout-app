-- Live support: a private chat between one person and the people who run the app, in any group or none.
-- Nothing here can be read or written directly. The functions below decide who sees what.

-- Who answers. Rows are added by hand in Supabase, never from the app:
--   insert into public.support_staff (user_id) values ('<their id in auth.users>');
create table public.support_staff (
  user_id uuid primary key references public.people (id) on delete cascade
);
create table public.support_messages (
  id uuid primary key default gen_random_uuid(),
  -- Whose chat it is. It goes with their account.
  person uuid not null references public.people (id) on delete cascade,
  author uuid references public.people (id) on delete set null,
  from_support boolean not null,
  text text not null check (char_length(trim(text)) between 1 and 1000),
  -- By the other side: support for the person's messages, the person for support's.
  seen boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.support_messages (person, created_at);
create index on public.support_messages (author);
create index on public.support_messages (from_support) where not seen;
alter table public.support_staff enable row level security;
alter table public.support_messages enable row level security;
revoke all on public.support_staff, public.support_messages from anon, authenticated;

create function private.is_support() returns boolean
  language sql stable security definer set search_path = ''
  as $$ select exists (select 1 from public.support_staff where user_id = auth.uid()) $$;
-- The chat someone asked for: their own, or anyone's for support.
create function private.support_chat_of(who uuid) returns uuid
  language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if who is null or who = auth.uid() then return auth.uid(); end if;
  if not private.is_support() then raise exception 'support only'; end if;
  return who;
end $$;

create function public.support_status() returns jsonb
  language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('staff', s.staff, 'unread', (select count(*) from public.support_messages m
    where not m.seen and case when s.staff then not m.from_support else m.from_support and m.person = auth.uid() end))
  from (select private.is_support() as staff) s $$;
-- One row per chat, for support. Gives a name and the newest message, and nothing else about the person.
create function public.support_inbox() returns table (person uuid, name text, text text, from_support boolean, at timestamptz, unread bigint)
  language sql stable security definer set search_path = '' as $$
  select l.person, p.name, l.text, l.from_support, l.created_at,
    (select count(*) from public.support_messages m where m.person = l.person and not m.from_support and not m.seen)
  from (select distinct on (m.person) m.* from public.support_messages m order by m.person, m.created_at desc, m.id desc) l
  join public.people p on p.id = l.person
  where private.is_support()
  order by l.created_at desc limit 200 $$;
-- The newest messages, newest first. Only support sees which of them wrote an answer.
create function public.support_chat(who uuid default null) returns table (id uuid, text text, from_support boolean, seen boolean, at timestamptz, by_name text)
  language sql stable security definer set search_path = '' as $$
  select m.id, m.text, m.from_support, m.seen, m.created_at,
    case when m.from_support and private.is_support() then (select p.name from public.people p where p.id = m.author) end
  from public.support_messages m
  where m.person = private.support_chat_of(who)
  order by m.created_at desc, m.id desc limit 200 $$;
create function public.send_support(message text, who uuid default null) returns uuid
  language plpgsql security definer set search_path = '' as $$
declare chat uuid := private.support_chat_of(who); made uuid;
begin
  if chat = auth.uid() and (select count(*) from public.support_messages m
    where m.person = chat and not m.from_support and m.created_at > now() - interval '10 minutes') >= 20
  then raise exception 'too many messages'; end if;
  insert into public.support_messages (person, author, from_support, text)
    values (chat, auth.uid(), chat <> auth.uid(), trim(message)) returning id into made;
  if chat = auth.uid() then
    perform private.send_alert((select array_agg(s.user_id) from public.support_staff s where s.user_id <> chat),
      (select p.name from public.people p where p.id = chat) || ' needs help', trim(message), 'support');
  else
    perform private.send_alert(array[chat], 'Support answered', trim(message), 'support');
  end if;
  return made;
end $$;
-- Marks the other side's messages seen, up to the newest one on the screen.
create function public.see_support(upto uuid, who uuid default null) returns void
  language plpgsql security definer set search_path = '' as $$
declare chat uuid := private.support_chat_of(who);
begin
  update public.support_messages m set seen = true
  where m.person = chat and not m.seen and m.from_support = (chat = auth.uid())
    and m.created_at <= (select x.created_at from public.support_messages x where x.id = upto and x.person = chat);
end $$;

revoke all on function private.is_support(), private.support_chat_of(uuid) from public;
revoke all on function public.support_status(), public.support_inbox(), public.support_chat(uuid), public.send_support(text, uuid), public.see_support(uuid, uuid) from public, anon;
grant execute on function public.support_status(), public.support_inbox(), public.support_chat(uuid), public.send_support(text, uuid), public.see_support(uuid, uuid) to authenticated;
