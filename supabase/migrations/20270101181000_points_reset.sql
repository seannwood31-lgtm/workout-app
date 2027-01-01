-- Lets this week's points start again from 0 without touching anyone's workouts, goals or streaks. base is how many
-- points someone had earned when they were reset, and only what they earn past it counts.
alter table public.degen_weeks add column base int not null default 0 check (base >= 0);

create or replace function private.week_points(person uuid, week date, upto date) returns int
  language sql stable security definer set search_path = '' as $$
  select greatest(0, private.points_between(person, week, least(upto, week + 6))
    - coalesce((select w.base from public.degen_weeks w where w.user_id = person and w.week = week_points.week), 0)) $$;

-- What everyone had before a reset, so it can be undone.
create table private.points_before_reset (
  at timestamptz not null default now(),
  user_id uuid not null references public.people (id) on delete cascade,
  week date not null,
  earned int not null,
  base int not null,
  net int not null,
  primary key (at, user_id)
);
alter table private.points_before_reset enable row level security;
revoke all on private.points_before_reset from anon, authenticated;

-- Run by hand. Starts everyone in a group over for the week today is in. Nobody can call it from the app.
create function private.reset_points(grp uuid, today date) returns void
  language plpgsql security definer set search_path = '' as $$
declare wk date := date_trunc('week', today)::date;
begin
  insert into private.points_before_reset (user_id, week, earned, base, net)
    select m.user_id, wk, private.points_between(m.user_id, wk, today), coalesce(w.base, 0), coalesce(w.net, 0)
    from public.group_members m left join public.degen_weeks w on w.user_id = m.user_id and w.week = wk where m.group_id = grp;
  insert into public.degen_weeks as d (user_id, week, net, base)
    select b.user_id, b.week, 0, b.earned from private.points_before_reset b where b.at = now() and b.week = wk
      and b.user_id in (select m.user_id from public.group_members m where m.group_id = grp)
    on conflict (user_id, week) do update set net = 0, base = excluded.base;
  -- A hand still open was bet with the old points.
  delete from private.degen_hands h where h.user_id in (select m.user_id from public.group_members m where m.group_id = grp);
end $$;
revoke execute on function private.reset_points(uuid, date) from public, anon, authenticated;
