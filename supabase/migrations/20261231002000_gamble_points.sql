-- Blackjack and roulette for this week's leaderboard points. The server deals, spins and keeps score, because the result
-- counts against other people. Logs, streaks and Discipline Scores are never touched: this is a separate running total.

create table public.degen_weeks (
  user_id uuid not null references public.people (id) on delete cascade,
  -- The Monday it starts.
  week date not null,
  -- Points won minus points lost, with the stake of an unfinished hand counted as lost.
  net int not null default 0,
  primary key (user_id, week)
);
alter table public.degen_weeks enable row level security;
revoke all on public.degen_weeks from anon, authenticated;
grant select on public.degen_weeks to authenticated;
create policy "see group mates' winnings" on public.degen_weeks for select to authenticated using (private.can_see(user_id));

-- The hand being played, deck included. In the private schema, so nobody can read the next card.
create table private.degen_hands (
  user_id uuid primary key references public.people (id) on delete cascade,
  week date not null,
  bet int not null,
  -- Cards are 0 to 51: rank is card % 13, from ace, and suit is card / 13.
  deck int[] not null,
  you int[] not null,
  dealer int[] not null
);
alter table private.degen_hands enable row level security;
revoke all on private.degen_hands from anon, authenticated;

create function private.num(x jsonb) returns double precision
  language sql immutable set search_path = ''
  as $$ select case when jsonb_typeof(x) = 'number' then greatest(0, (x #>> '{}')::double precision) else 0 end $$;

-- The same sum as weekPoints() in src/logic.ts: each day's share of goals done out of 100, rounded down.
create function private.week_points(person uuid, week date, upto date) returns int
  language sql stable security definer set search_path = '' as $$
  select coalesce(sum(score), 0)::int from (
    select floor(avg(least(1, case when g -> 'workout' = 'true' then case when d.data -> 'finished' = 'true' then 1 else 0 end
      else private.num(d.data -> 'progress' -> (g ->> 'id')) end / coalesce(nullif(private.num(g -> 'target'), 0), 1))) * 100 + 1e-9) as score
    from generate_series(week, least(upto, week + 6), interval '1 day') t (day)
    cross join (select goals from public.people where id = person) p
    cross join lateral jsonb_array_elements(p.goals) g
    left join public.days d on d.user_id = person and d.date = t.day::date
    where g ->> 'from' <= to_char(t.day, 'YYYY-MM-DD') and (coalesce(g ->> 'until', '') = '' or g ->> 'until' >= to_char(t.day, 'YYYY-MM-DD'))
      and not (coalesce(g -> 'workout' = 'true', false) and coalesce(d.data -> 'rest' = 'true', false))
    group by t.day) s $$;

-- Checks who is playing and what day it is for them, and makes their plays wait for each other.
create function private.degen_enter(today date) returns uuid
  language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); born text;
begin
  if today is null or abs(today - (now() at time zone 'utc')::date) > 1 then raise exception 'check the date on your phone'; end if;
  perform 1 from public.people where id = me for update;
  if not found then raise exception 'no account'; end if;
  select data -> 'about' ->> 'birth' into born from public.private_details where id = me;
  if born is null or born !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'birth date needed'; end if;
  if born::date > current_date - interval '18 years' then raise exception 'adults only'; end if;
  return me;
end $$;
create function private.degen_add(person uuid, wk date, n int) returns void
  language sql security definer set search_path = '' as $$
  insert into public.degen_weeks as w (user_id, week, net) values (person, wk, n)
  on conflict (user_id, week) do update set net = w.net + n $$;
create function private.degen_net(person uuid, wk date) returns int
  language sql stable security definer set search_path = ''
  as $$ select coalesce((select net from public.degen_weeks where user_id = person and week = wk), 0) $$;
-- What is left to bet: a fifth of the points earned this week, plus winnings, minus losses.
create function private.degen_room(person uuid, wk date, today date) returns int
  language sql stable security definer set search_path = ''
  as $$ select greatest(0, private.week_points(person, wk, today) / 5 + private.degen_net(person, wk)) $$;
create function private.card_total(cards int[]) returns int
  language sql immutable set search_path = '' as $$
  select n + case when ace and n <= 11 then 10 else 0 end
  from (select sum(least(c % 13 + 1, 10))::int n, bool_or(c % 13 = 0) ace from unnest(cards) c) t $$;
-- An even draw from 0 to n - 1, from the database's secure random source.
create function private.draw(n int) returns int
  language sql volatile set search_path = ''
  as $$ select (('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))::bit(32)::bigint % n)::int $$;
create function private.degen_view(person uuid, today date, done jsonb) returns jsonb
  language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('earned', private.week_points(person, wk, today), 'net', private.degen_net(person, wk), 'room', private.degen_room(person, wk, today),
    'hand', coalesce(done, (select jsonb_build_object('you', to_jsonb(h.you), 'dealer', to_jsonb(h.dealer[1:1]), 'bet', h.bet,
      'canDouble', cardinality(h.you) = 2 and private.degen_room(person, h.week, today) >= h.bet) from private.degen_hands h where h.user_id = person)))
  from (select date_trunc('week', today)::date wk) w $$;

create function public.degen_state(today date) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare me uuid := private.degen_enter(today);
begin return private.degen_view(me, today, null); end $$;

create function public.degen_spin(today date, bets jsonb) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare me uuid := private.degen_enter(today); wk date := date_trunc('week', today)::date; k text; v jsonb; n int; stake bigint := 0; back bigint := 0; x int; times int;
begin
  if jsonb_typeof(bets) is distinct from 'object' or bets = '{}' then raise exception 'bad bet'; end if;
  n := private.draw(37);
  for k, v in select * from jsonb_each(bets) loop
    if jsonb_typeof(v) <> 'number' or v #>> '{}' !~ '^[1-9][0-9]{0,6}$' then raise exception 'bad bet'; end if;
    x := (v #>> '{}')::int;
    times := case
      when k ~ '^([0-9]|[12][0-9]|3[0-6])$' then case when k::int = n then 36 else 0 end
      when k = 'red' then case when n = any (array[1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]) then 2 else 0 end
      when k = 'black' then case when n > 0 and n <> all (array[1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]) then 2 else 0 end
      when k = 'odd' then case when n % 2 = 1 then 2 else 0 end
      when k = 'even' then case when n > 0 and n % 2 = 0 then 2 else 0 end
      when k = 'low' then case when n between 1 and 18 then 2 else 0 end
      when k = 'high' then case when n >= 19 then 2 else 0 end
      when k = 'd1' then case when n between 1 and 12 then 3 else 0 end
      when k = 'd2' then case when n between 13 and 24 then 3 else 0 end
      when k = 'd3' then case when n >= 25 then 3 else 0 end
    end;
    if times is null then raise exception 'bad bet'; end if;
    stake := stake + x; back := back + x::bigint * times;
  end loop;
  if stake > private.degen_room(me, wk, today) then raise exception 'not enough points'; end if;
  perform private.degen_add(me, wk, (back - stake)::int);
  return private.degen_view(me, today, null) || jsonb_build_object('n', n, 'won', back - stake);
end $$;

-- Ends a hand: pays it, forgets the deck, and shows the dealer's cards.
create function private.degen_finish(h private.degen_hands, today date, how text) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare back int := case how when 'blackjack' then h.bet + h.bet * 3 / 2 when 'win' then h.bet * 2 when 'push' then h.bet else 0 end;
begin
  perform private.degen_add(h.user_id, h.week, back);
  delete from private.degen_hands where user_id = h.user_id;
  return private.degen_view(h.user_id, today, jsonb_build_object('you', to_jsonb(h.you), 'dealer', to_jsonb(h.dealer), 'bet', h.bet, 'result', how, 'won', back - h.bet));
end $$;
create function private.degen_stand(h private.degen_hands, today date) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare you int := private.card_total(h.you); them int;
begin
  while private.card_total(h.dealer) < 17 loop h.dealer := h.dealer || h.deck[1]; h.deck := h.deck[2:]; end loop;
  them := private.card_total(h.dealer);
  return private.degen_finish(h, today, case when them > 21 or you > them then 'win' when you = them then 'push' else 'lose' end);
end $$;

create function public.degen_deal(today date, bet int) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare me uuid := private.degen_enter(today); wk date := date_trunc('week', today)::date; h private.degen_hands; d int[]; yes boolean; them boolean;
begin
  if exists (select 1 from private.degen_hands where user_id = me) then raise exception 'finish your hand first'; end if;
  if bet is null or bet < 1 then raise exception 'bad bet'; end if;
  if bet > private.degen_room(me, wk, today) then raise exception 'not enough points'; end if;
  select array_agg(c order by gen_random_uuid()) into d from generate_series(0, 51) c;
  insert into private.degen_hands (user_id, week, bet, deck, you, dealer) values (me, wk, bet, d[5:], array[d[1], d[3]], array[d[2], d[4]]) returning * into h;
  perform private.degen_add(me, wk, -bet);
  yes := private.card_total(h.you) = 21; them := private.card_total(h.dealer) = 21;
  if yes or them then return private.degen_finish(h, today, case when yes and them then 'push' when yes then 'blackjack' else 'lose' end); end if;
  return private.degen_view(me, today, null);
end $$;
create function public.degen_move(today date, move text) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare me uuid := private.degen_enter(today); h private.degen_hands; n int;
begin
  select * into h from private.degen_hands where user_id = me;
  if not found then raise exception 'no hand'; end if;
  if move = 'stand' then return private.degen_stand(h, today); end if;
  if move = 'double' then
    if cardinality(h.you) <> 2 then raise exception 'bad move'; end if;
    if h.bet > private.degen_room(me, h.week, today) then raise exception 'not enough points'; end if;
    perform private.degen_add(me, h.week, -h.bet);
    h.bet := h.bet * 2;
  elsif move is distinct from 'hit' then raise exception 'bad move'; end if;
  h.you := h.you || h.deck[1]; h.deck := h.deck[2:]; n := private.card_total(h.you);
  if n > 21 then return private.degen_finish(h, today, 'bust'); end if;
  if n = 21 or move = 'double' then return private.degen_stand(h, today); end if;
  update private.degen_hands set you = h.you, deck = h.deck where user_id = me;
  return private.degen_view(me, today, null);
end $$;

revoke all on all functions in schema private from public, anon;
revoke execute on function private.num(jsonb), private.week_points(uuid, date, date), private.degen_enter(date), private.degen_add(uuid, date, int),
  private.degen_net(uuid, date), private.degen_room(uuid, date, date), private.card_total(int[]), private.draw(int), private.degen_view(uuid, date, jsonb),
  private.degen_finish(private.degen_hands, date, text), private.degen_stand(private.degen_hands, date) from authenticated;
revoke all on function public.degen_state(date), public.degen_spin(date, jsonb), public.degen_deal(date, int), public.degen_move(date, text) from public, anon;
grant execute on function public.degen_state(date), public.degen_spin(date, jsonb), public.degen_deal(date, int), public.degen_move(date, text) to authenticated;
