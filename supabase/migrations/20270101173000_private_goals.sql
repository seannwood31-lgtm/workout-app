-- What someone's goals are is private. Group mates get only how many were done each day and the day's score.
-- This part adds the new ways to read and save. 20270101174500 then closes the old ones.

-- A day as group mates see it: the workout, without progress on goals.
alter table public.days add column shared jsonb generated always as (data - 'progress') stored;

-- Your own goals and days, whole.
create function public.my_goals() returns jsonb
  language sql stable security definer set search_path = '' as $$ select goals from public.people where id = auth.uid() $$;
create function public.my_days() returns table (date date, data jsonb)
  language sql stable security definer set search_path = '' as $$ select d.date, d.data from public.days d where d.user_id = auth.uid() $$;
create function public.save_days(list jsonb) returns void
  language sql security definer set search_path = '' as $$
  insert into public.days as d (user_id, date, data)
  select auth.uid(), x.date, x.data from jsonb_to_recordset(list) as x (date date, data jsonb)
  on conflict (user_id, date) do update set data = excluded.data $$;

-- For each group mate, {date: [goals done, goals, score]}. The sums match goalScore() and dayScore() in src/logic.ts.
create function public.group_marks(since date) returns table (user_id uuid, marks jsonb)
  language sql stable security definer set search_path = '' as $$
  select person, jsonb_object_agg(day, jsonb_build_array(met, total, score)) from (
    select m.user_id as person, to_char(t.day, 'YYYY-MM-DD') as day, count(*) as total, count(*) filter (where v.done >= v.target) as met,
      floor(avg(least(1, v.done / v.target)) * 100 + 1e-9) as score
    from public.group_members m
    join public.people p on p.id = m.user_id
    cross join generate_series(greatest(since, current_date - 100), current_date + 1, interval '1 day') t (day)
    cross join lateral jsonb_array_elements(p.goals) g
    left join public.days d on d.user_id = m.user_id and d.date = t.day::date
    cross join lateral (select
      case when g -> 'workout' = 'true' then case when d.data -> 'finished' = 'true' then 1 else 0 end else private.num(d.data -> 'progress' -> (g ->> 'id')) end as done,
      coalesce(nullif(private.num(g -> 'target'), 0), 1) as target) v
    where m.group_id = (select private.my_group()) and m.user_id <> auth.uid()
      and g ->> 'from' <= to_char(t.day, 'YYYY-MM-DD') and (coalesce(g ->> 'until', '') = '' or g ->> 'until' >= to_char(t.day, 'YYYY-MM-DD'))
      and not (coalesce(g -> 'workout' = 'true', false) and coalesce(d.data -> 'rest' = 'true', false))
    group by 1, 2) x group by person $$;

revoke all on function public.my_goals(), public.my_days(), public.save_days(jsonb), public.group_marks(date) from public, anon;
grant execute on function public.my_goals(), public.my_days(), public.save_days(jsonb), public.group_marks(date) to authenticated;
