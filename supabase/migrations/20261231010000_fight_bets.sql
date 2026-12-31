-- Fights for this week's leaderboard points. Someone offers a bet at the odds the server works out, the other person accepts
-- or turns it down, and the server picks the winner. What one loses the other gains, so no points are made or lost.

-- Other names for the same lift, cleaned up the way clean() in src/strength.ts does it. tests/fightbet.test.ts keeps the two the same.
create table private.lift_names (alias text primary key, name text not null);
alter table private.lift_names enable row level security;
revoke all on private.lift_names from anon, authenticated;
insert into private.lift_names (alias, name) values
  ('bench press', 'Bench press'), ('barbell bench press', 'Bench press'), ('bench', 'Bench press'),
  ('flat bench', 'Bench press'), ('shoulder press', 'Shoulder press'), ('overhead press', 'Shoulder press'),
  ('military press', 'Shoulder press'), ('ohp', 'Shoulder press'), ('barbell curl', 'Barbell curl'),
  ('bicep curl', 'Barbell curl'), ('curl', 'Barbell curl'), ('lying tricep extension', 'Lying triceps extension'),
  ('skull crusher', 'Lying triceps extension'), ('skullcrusher', 'Lying triceps extension'),
  ('wrist curl', 'Wrist curl'), ('cable crunch', 'Cable crunch'), ('cable crunche', 'Cable crunch'),
  ('cable woodchopper', 'Cable woodchopper'), ('woodchopper', 'Cable woodchopper'), ('wood chop', 'Cable woodchopper'),
  ('cable wood chop', 'Cable woodchopper'), ('barbell shrug', 'Barbell shrug'), ('shrug', 'Barbell shrug'),
  ('barbell row', 'Barbell row'), ('bent over row', 'Barbell row'), ('lat pulldown', 'Lat pulldown'),
  ('lat pull down', 'Lat pulldown'), ('pulldown', 'Lat pulldown'), ('deadlift', 'Deadlift'),
  ('barbell deadlift', 'Deadlift'), ('conventional deadlift', 'Deadlift'),
  ('machine back extension', 'Machine back extension'), ('back extension machine', 'Machine back extension'),
  ('hip thrust', 'Hip thrust'), ('barbell hip thrust', 'Hip thrust'), ('back squat', 'Back squat'),
  ('squat', 'Back squat'), ('barbell squat', 'Back squat'), ('romanian deadlift', 'Romanian deadlift'),
  ('rdl', 'Romanian deadlift'), ('hip adduction', 'Hip adduction'), ('hip adduction machine', 'Hip adduction'),
  ('barbell calf raise', 'Barbell calf raise'), ('calf raise', 'Barbell calf raise'),
  ('standing calf raise', 'Barbell calf raise'), ('incline bench press', 'Incline bench press'),
  ('incline press', 'Incline bench press'), ('incline barbell bench press', 'Incline bench press'),
  ('incline bench', 'Incline bench press'), ('dumbbell bench press', 'Dumbbell bench press'),
  ('dumbbell press', 'Dumbbell bench press'), ('dumbbell bench', 'Dumbbell bench press'),
  ('flat dumbbell press', 'Dumbbell bench press'), ('incline dumbbell press', 'Incline dumbbell press'),
  ('incline dumbbell bench press', 'Incline dumbbell press'), ('dumbbell incline press', 'Incline dumbbell press'),
  ('dumbbell incline bench press', 'Incline dumbbell press'), ('machine chest press', 'Machine chest press'),
  ('chest press', 'Machine chest press'), ('chest press machine', 'Machine chest press'), ('cable fly', 'Cable fly'),
  ('cable flye', 'Cable fly'), ('cable crossover', 'Cable fly'), ('cable chest fly', 'Cable fly'),
  ('pec deck', 'Pec deck'), ('machine chest fly', 'Pec deck'), ('machine fly', 'Pec deck'),
  ('chest fly machine', 'Pec deck'), ('chest fly', 'Pec deck'), ('pec fly', 'Pec deck'),
  ('dumbbell shoulder press', 'Dumbbell shoulder press'), ('dumbbell overhead press', 'Dumbbell shoulder press'),
  ('standing dumbbell press', 'Dumbbell shoulder press'), ('seated dumbbell press', 'Seated dumbbell press'),
  ('seated dumbbell shoulder press', 'Seated dumbbell press'), ('machine shoulder press', 'Machine shoulder press'),
  ('shoulder press machine', 'Machine shoulder press'), ('arnold press', 'Arnold press'),
  ('lateral raise', 'Lateral raise'), ('dumbbell lateral raise', 'Lateral raise'), ('side raise', 'Lateral raise'),
  ('side lateral raise', 'Lateral raise'), ('lat raise', 'Lateral raise'), ('face pull', 'Face pull'),
  ('cable face pull', 'Face pull'), ('reverse fly', 'Reverse fly'), ('dumbbell reverse fly', 'Reverse fly'),
  ('rear delt fly', 'Reverse fly'), ('dumbbell rear delt fly', 'Reverse fly'), ('dumbbell curl', 'Dumbbell curl'),
  ('dumbbell bicep curl', 'Dumbbell curl'), ('alternating dumbbell curl', 'Dumbbell curl'),
  ('incline dumbbell curl', 'Incline dumbbell curl'), ('incline curl', 'Incline dumbbell curl'),
  ('hammer curl', 'Hammer curl'), ('dumbbell hammer curl', 'Hammer curl'), ('ez bar curl', 'EZ-bar curl'),
  ('ez curl', 'EZ-bar curl'), ('preacher curl', 'Preacher curl'), ('cable curl', 'Cable curl'),
  ('cable bicep curl', 'Cable curl'), ('close grip bench press', 'Close-grip bench press'),
  ('close grip bench', 'Close-grip bench press'), ('tricep pushdown', 'Triceps pushdown'),
  ('tricep push down', 'Triceps pushdown'), ('cable pushdown', 'Triceps pushdown'), ('pushdown', 'Triceps pushdown'),
  ('rope pushdown', 'Rope pushdown'), ('tricep rope pushdown', 'Rope pushdown'),
  ('rope tricep pushdown', 'Rope pushdown'), ('overhead cable extension', 'Overhead cable extension'),
  ('cable overhead tricep extension', 'Overhead cable extension'),
  ('overhead cable tricep extension', 'Overhead cable extension'), ('dumbbell wrist curl', 'Dumbbell wrist curl'),
  ('zottman curl', 'Zottman curl'), ('dumbbell side bend', 'Dumbbell side bend'), ('side bend', 'Dumbbell side bend'),
  ('dumbbell shrug', 'Dumbbell shrug'), ('rack pull', 'Rack pull'), ('trap bar deadlift', 'Trap-bar deadlift'),
  ('hex bar deadlift', 'Trap-bar deadlift'), ('seated cable row', 'Seated cable row'),
  ('cable row', 'Seated cable row'), ('seated row', 'Seated cable row'), ('dumbbell row', 'Dumbbell row'),
  ('one arm dumbbell row', 'Dumbbell row'), ('single arm dumbbell row', 'Dumbbell row'), ('t bar row', 'T-bar row'),
  ('straight arm pulldown', 'Straight-arm pulldown'), ('good morning', 'Good morning'),
  ('bulgarian split squat', 'Bulgarian split squat'), ('dumbbell bulgarian split squat', 'Bulgarian split squat'),
  ('walking lunge', 'Walking lunge'), ('dumbbell lunge', 'Walking lunge'), ('dumbbell walking lunge', 'Walking lunge'),
  ('sumo deadlift', 'Sumo deadlift'), ('hip abduction', 'Hip abduction'), ('hip abduction machine', 'Hip abduction'),
  ('leg press', 'Leg press'), ('sled leg press', 'Leg press'), ('leg extension', 'Leg extension'),
  ('machine leg extension', 'Leg extension'), ('front squat', 'Front squat'), ('barbell front squat', 'Front squat'),
  ('hack squat', 'Hack squat'), ('hack squat machine', 'Hack squat'), ('goblet squat', 'Goblet squat'),
  ('seated leg curl', 'Seated leg curl'), ('leg curl', 'Seated leg curl'), ('hamstring curl', 'Seated leg curl'),
  ('lying leg curl', 'Lying leg curl'), ('stiff leg deadlift', 'Stiff-leg deadlift'),
  ('stiff legged deadlift', 'Stiff-leg deadlift'), ('straight leg deadlift', 'Stiff-leg deadlift'),
  ('dumbbell romanian deadlift', 'Dumbbell Romanian deadlift'), ('dumbbell rdl', 'Dumbbell Romanian deadlift'),
  ('seated calf raise', 'Seated calf raise'), ('leg press calf raise', 'Leg press calf raise'),
  ('calf press', 'Leg press calf raise'), ('machine calf raise', 'Machine calf raise'),
  ('calf raise machine', 'Machine calf raise'), ('standing machine calf raise', 'Machine calf raise'),
  ('dumbbell calf raise', 'Dumbbell calf raise'), ('push up', 'Push-up'), ('press up', 'Push-up'), ('dip', 'Dips'),
  ('chest dip', 'Dips'), ('tricep dip', 'Dips'), ('weighted dip', 'Dips'), ('bodyweight dip', 'Dips'),
  ('pull up', 'Pull-up'), ('weighted pull up', 'Pull-up'), ('pullup', 'Pull-up'), ('chin up', 'Chin-up'),
  ('weighted chin up', 'Chin-up'), ('chinup', 'Chin-up'), ('sit up', 'Sit-up'), ('situp', 'Sit-up');

-- Discipline Scores added up over some days. Has to match dayScore() in src/logic.ts.
create function private.points_between(person uuid, since date, upto date) returns int
  language sql stable security definer set search_path = '' as $$
  select coalesce(sum(score), 0)::int from (
    select floor(avg(least(1, case when g -> 'workout' = 'true' then case when d.data -> 'finished' = 'true' then 1 else 0 end
      else private.num(d.data -> 'progress' -> (g ->> 'id')) end / coalesce(nullif(private.num(g -> 'target'), 0), 1))) * 100 + 1e-9) as score
    from generate_series(since, upto, interval '1 day') t (day)
    cross join (select goals from public.people where id = person) p
    cross join lateral jsonb_array_elements(p.goals) g
    left join public.days d on d.user_id = person and d.date = t.day::date
    where g ->> 'from' <= to_char(t.day, 'YYYY-MM-DD') and (coalesce(g ->> 'until', '') = '' or g ->> 'until' >= to_char(t.day, 'YYYY-MM-DD'))
      and not (coalesce(g -> 'workout' = 'true', false) and coalesce(d.data -> 'rest' = 'true', false))
    group by t.day) s $$;
create or replace function private.week_points(person uuid, week date, upto date) returns int
  language sql stable security definer set search_path = '' as $$ select private.points_between(person, week, least(upto, week + 6)) $$;

create function private.lift_name(raw text) returns text
  language sql stable security definer set search_path = '' as $$
  select coalesce((select n.name from private.lift_names n where n.alias = (
    select string_agg(case when w = 'db' then 'dumbbell' when w = 'bb' then 'barbell' when w ~ '[^s]s$' then left(w, -1) else w end, ' ' order by i)
    from unnest(string_to_array(trim(regexp_replace(lower(raw), '[^a-z0-9]+', ' ', 'g')), ' ')) with ordinality t (w, i))), raw) $$;

-- Strength plus recent form: twice what edge() in src/degen.ts gives, so it stays a whole number.
create function private.fight_edge(person uuid, today date, span int) returns int
  language sql stable security definer set search_path = '' as $$
  with best as (
    select max(floor(b * case when a <= 1 then 1 else 1 + least(a, 12) / 30 end + 0.5)) as lb
    from (select private.lift_name(coalesce(nullif(left(e ->> 'name', 80), ''), 'Exercise')) as lift, private.num(s -> 'a') as a, private.num(s -> 'b') as b
      from public.days d
      cross join lateral (select e from jsonb_array_elements(case when jsonb_typeof(d.data -> 'exercises') = 'array' then d.data -> 'exercises' else '[]' end) with ordinality x (e, i) where i <= 50) x
      cross join lateral (select s from jsonb_array_elements(case when jsonb_typeof(e -> 'sets') = 'array' then e -> 'sets' else '[]' end) with ordinality y (s, i) where i <= 20) y
      where d.user_id = person and d.date between today - 92 and today and e ->> 'kind' is distinct from 'cardio' and s -> 'done' = 'true') z
    where a > 0 and b > 0 group by lift
  ), lifts as (select count(*) as n, least(1.3, coalesce(sum(lb), 0) / 1000) as v from (select lb from best order by lb desc limit 3) t),
  parts as (
    select count(*) as n, coalesce(sum(l + 1) / count(*) / 5, 0) as v
    from (select private.num(p.levels -> 'parts' -> k) + case when p.levels -> 'parts' -> k = '-1' then -1 else 0 end as l
      from public.people p, unnest('{chest,shoulders,biceps,triceps,forearms,abs,obliques,traps,back,lowerback,glutes,quads,hamstrings,inner,calves}'::text[]) k where p.id = person and p.share_levels and p.levels -> 'parts' ->> k ~ '^(-1|[0-4])$') t)
  select (floor(case when lifts.n > 0 and parts.n > 0 then (lifts.v + parts.v) / 2 else greatest(lifts.v, parts.v) end * 100 + 0.5)
    + floor(private.points_between(person, today - span + 1, today)::double precision / span + 0.5))::int from lifts, parts $$;

-- How often the first of the two wins, out of 1,000. The same as chance() in src/degen.ts.
create function private.fight_chance(a uuid, b uuid, today date, span int) returns int
  language sql stable security definer set search_path = '' as $$
  select case when gap = 0 then 500 when gap > 0 then least(920, 650 + 6 * gap) else 1000 - least(920, 650 - 6 * gap) end
  from (select private.fight_edge(a, today, span) - private.fight_edge(b, today, span) as gap) t $$;
-- American odds for a chance: +150 wins 150 on a bet of 100, -150 needs 150 to win 100. The other fighter gets the opposite.
create function private.american(chance int) returns int
  language sql immutable set search_path = ''
  as $$ select case when chance > 500 then -round(100.0 * chance / (1000 - chance)) else round(100.0 * (1000 - chance) / chance) end::int $$;
create function private.payout(bet int, odds int) returns int
  language sql immutable set search_path = ''
  as $$ select round(case when odds > 0 then bet::numeric * odds / 100 else bet::numeric * 100 / -odds end)::int $$;

create table public.fight_bets (
  id uuid primary key default gen_random_uuid(),
  week date not null,
  sender uuid not null references public.people (id) on delete cascade,
  rival uuid not null references public.people (id) on delete cascade,
  -- How many days of points the fight counts.
  days int not null check (days in (7, 14, 30)),
  -- The sender's side. Fixed when offered, so both people agree to the same deal and later logging can't change it.
  chance int not null,
  odds int not null,
  -- What the sender loses, and what the rival loses.
  bet int not null check (bet >= 1),
  win int not null check (win >= 1),
  state text not null default 'open' check (state in ('open', 'declined', 'done')),
  sender_won boolean,
  -- Makes both phones show the same fight.
  seed int,
  -- Whether the sender has seen how it ended.
  seen boolean not null default false,
  created_at timestamptz not null default now(),
  check (sender <> rival)
);
create unique index fight_bets_one_open on public.fight_bets (sender, rival) where state = 'open';
create index fight_bets_rival on public.fight_bets (rival);
alter table public.fight_bets enable row level security;
revoke all on public.fight_bets from anon, authenticated;
grant select on public.fight_bets to authenticated;
create policy "see your own fights" on public.fight_bets for select to authenticated using ((select auth.uid()) in (sender, rival));

create function private.check_rival(person uuid) returns void
  language plpgsql stable security definer set search_path = '' as $$
begin if person is null or person = auth.uid() or not private.can_see(person) then raise exception 'not in your group'; end if; end $$;

-- The odds against someone, and how much each of the two can still lose this week.
create function public.fight_odds(today date, rival uuid, days int) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare me uuid := private.degen_enter(today); wk date := date_trunc('week', today)::date;
begin
  perform private.check_rival(rival);
  if days is null or days not in (7, 14, 30) then raise exception 'bad bet'; end if;
  return jsonb_build_object('odds', private.american(private.fight_chance(me, rival, today, days)), 'room', private.degen_room(me, wk, today), 'theirs', private.degen_room(rival, wk, today));
end $$;

-- odds is what the sender was shown. If something was logged since, they get to look again first.
create function public.fight_offer(today date, rival uuid, days int, bet int, odds int) returns void
  language plpgsql security definer set search_path = '' as $$
declare me uuid := private.degen_enter(today); wk date := date_trunc('week', today)::date; p int; line int; pays int;
begin
  perform private.check_rival(rival);
  if days is null or days not in (7, 14, 30) or bet is null or bet < 1 then raise exception 'bad bet'; end if;
  p := private.fight_chance(me, rival, today, days); line := private.american(p);
  if odds is distinct from line then raise exception 'odds moved'; end if;
  if bet > private.degen_room(me, wk, today) then raise exception 'not enough points'; end if;
  pays := private.payout(bet, line);
  if pays < 1 then raise exception 'bad bet'; end if;
  if pays > private.degen_room(rival, wk, today) then raise exception 'they have too few'; end if;
  delete from public.fight_bets f where f.sender = me and f.week < wk;
  if exists (select 1 from public.fight_bets f where f.sender = me and f.rival = fight_offer.rival and f.state = 'open') then raise exception 'already asked'; end if;
  insert into public.fight_bets (week, sender, rival, days, chance, odds, bet, win) values (wk, me, fight_offer.rival, fight_offer.days, p, line, fight_offer.bet, pays);
end $$;

create function public.fight_accept(today date, fight uuid) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); f public.fight_bets; wk date := date_trunc('week', today)::date; yes boolean;
begin
  select * into f from public.fight_bets b where b.id = fight and b.rival = me;
  if not found then raise exception 'fight is gone'; end if;
  -- Always in the same order, so two people accepting each other's fights can't block one another.
  perform 1 from public.people p where p.id in (f.sender, f.rival) order by p.id for update;
  perform private.degen_enter(today);
  select * into f from public.fight_bets b where b.id = fight and b.state = 'open' for update;
  if not found or f.week <> wk then raise exception 'fight is gone'; end if;
  perform private.check_rival(f.sender);
  if f.win > private.degen_room(me, wk, today) then raise exception 'not enough points'; end if;
  if f.bet > private.degen_room(f.sender, wk, today) then raise exception 'they have too few'; end if;
  yes := private.draw(1000) < f.chance;
  update public.fight_bets b set state = 'done', sender_won = yes, seed = private.draw(1000000000) where b.id = f.id returning * into f;
  perform private.degen_add(f.sender, wk, case when yes then f.win else -f.bet end);
  perform private.degen_add(me, wk, case when yes then -f.win else f.bet end);
  return jsonb_build_object('sender_won', f.sender_won, 'seed', f.seed);
end $$;

-- Takes an offer back or turns it down. After the fight, it marks the result as seen by the sender.
create function public.fight_close(fight uuid) returns void
  language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  delete from public.fight_bets b where b.id = fight and b.sender = me and b.state <> 'done';
  update public.fight_bets b set state = 'declined' where b.id = fight and b.rival = me and b.state = 'open';
  update public.fight_bets b set seen = true where b.id = fight and b.sender = me and b.state = 'done';
end $$;

revoke all on function private.points_between(uuid, date, date), private.lift_name(text), private.fight_edge(uuid, date, int), private.fight_chance(uuid, uuid, date, int),
  private.american(int), private.payout(int, int), private.check_rival(uuid) from public, anon, authenticated;
revoke all on function public.fight_odds(date, uuid, int), public.fight_offer(date, uuid, int, int, int), public.fight_accept(date, uuid), public.fight_close(uuid) from public, anon;
grant execute on function public.fight_odds(date, uuid, int), public.fight_offer(date, uuid, int, int, int), public.fight_accept(date, uuid), public.fight_close(uuid) to authenticated;
