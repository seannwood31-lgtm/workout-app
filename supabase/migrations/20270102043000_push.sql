-- Phone alerts. private.send_alert() puts one in a queue and wakes the "push" edge function (supabase/functions/push),
-- which sends it to the people it is for who turned alerts on. Group chat messages and nudges use it.
create extension if not exists pg_net;

-- One row for each phone or browser with alerts on. Nobody can read it through the API.
-- Only real push services are allowed, so the sender can't be pointed at another address.
create table private.push_subs (
  endpoint text primary key check (char_length(endpoint) < 1000
    and endpoint ~ '^https://([a-z0-9-]+\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)/'),
  user_id uuid not null references public.people (id) on delete cascade,
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{87}=?$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{22}={0,2}$'),
  saved_at timestamptz not null default now()
);
create index on private.push_subs (user_id);
-- The pair of keys that proves alerts come from this app. The function makes them the first time it runs.
create table private.push_keys (one boolean primary key default true check (one), public text not null, secret text not null);
-- Alerts on their way out, for a second or two. page is what a tap opens in the app.
create table private.push_queue (
  id uuid primary key default gen_random_uuid(),
  people uuid[] not null, title text not null, body text not null, page text not null,
  at timestamptz not null default now()
);
alter table private.push_subs enable row level security;
alter table private.push_keys enable row level security;
alter table private.push_queue enable row level security;
revoke all on private.push_subs, private.push_keys, private.push_queue from public, anon, authenticated;

-- For the app.
create function public.push_key() returns text
  language sql stable security definer set search_path = '' as $$ select public from private.push_keys $$;
create function public.save_push(endpoint text, p256dh text, auth text) returns void
  language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  -- A phone belongs to whoever signed in on it last.
  insert into private.push_subs as s values (save_push.endpoint, me, save_push.p256dh, save_push.auth, now())
    on conflict on constraint push_subs_pkey do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, saved_at = excluded.saved_at;
  delete from private.push_subs s where s.user_id = me and s.endpoint not in (
    select k.endpoint from private.push_subs k where k.user_id = me order by k.saved_at desc limit 10);
end $$;
create function public.drop_push(endpoint text) returns void
  language sql volatile security definer set search_path = ''
  as $$ delete from private.push_subs s where s.endpoint = drop_push.endpoint and s.user_id = auth.uid() $$;
revoke all on function public.push_key(), public.save_push(text, text, text), public.drop_push(text) from public, anon;
grant execute on function public.push_key(), public.save_push(text, text, text), public.drop_push(text) to authenticated;

-- For the edge function only.
create function public.push_keys(new_public text default null, new_secret text default null) returns jsonb
  language plpgsql security definer set search_path = '' as $$
begin
  if new_public is not null and new_secret is not null then
    insert into private.push_keys (public, secret) values (new_public, new_secret) on conflict do nothing;
  end if;
  return (select jsonb_build_object('public', k.public, 'secret', k.secret) from private.push_keys k);
end $$;
-- Takes an alert off the queue, so each is sent once at most, whoever calls the function.
create function public.take_push(alert uuid) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare q private.push_queue;
begin
  delete from private.push_queue where id = alert returning * into q;
  if q.id is null then return null; end if;
  return jsonb_build_object('title', q.title, 'body', q.body, 'page', q.page, 'to', coalesce((
    select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth))
    from private.push_subs s where s.user_id = any (q.people)), '[]'));
end $$;
create function public.drop_dead_push(endpoints text[]) returns void
  language sql volatile security definer set search_path = ''
  as $$ delete from private.push_subs where endpoint = any (endpoints) $$;
revoke all on function public.push_keys(text, text), public.take_push(uuid), public.drop_dead_push(text[]) from public, anon, authenticated;
grant execute on function public.push_keys(text, text), public.take_push(uuid), public.drop_dead_push(text[]) to service_role;

-- Alerts these people on every phone where they turned alerts on. Callable only from other database functions,
-- which decide who may hear what. A problem here never stops what the caller was saving.
create function private.send_alert(people uuid[], title text, body text, page text) returns void
  language plpgsql security definer set search_path = '' as $$
declare q uuid;
begin
  if not exists (select 1 from private.push_subs s where s.user_id = any (people)) then return; end if;
  delete from private.push_queue where at < now() - interval '1 hour';
  insert into private.push_queue (people, title, body, page)
    values (people, left(title, 100), left(body, 300), page) returning id into q;
  -- Goes out after the caller's changes are saved, without making anyone wait.
  perform net.http_post(url := 'https://byadlysmbwmqmfuaujtv.supabase.co/functions/v1/push', body := jsonb_build_object('alert', q));
exception when others then
  raise warning 'push: %', sqlerrm;
end $$;

create function private.alert_group() returns trigger
  language plpgsql security definer set search_path = '' as $$
declare who text; target text; others uuid[]; body text := case when new.photo then trim('Sent a progress pic. ' || new.text) else new.text end;
begin
  select name into who from public.people where id = new.user_id;
  select name into target from public.people where id = new.nudged;
  select array_agg(user_id) into others from public.group_members
    where group_id = new.group_id and user_id <> new.user_id and user_id is distinct from new.nudged;
  if new.nudged is not null then perform private.send_alert(array[new.nudged], who || ' nudged you', body, 'chat'); end if;
  perform private.send_alert(others, who || coalesce(' nudged ' || target, ''), body, 'chat');
  return new;
end $$;
revoke all on function private.send_alert(uuid[], text, text, text), private.alert_group() from public;
create trigger alert_group after insert on public.messages for each row execute function private.alert_group();
