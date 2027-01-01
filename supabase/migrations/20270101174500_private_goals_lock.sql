-- Closes the old ways to read goals, once the app no longer uses them. people.goals and days.data can still be written by their owner,
-- but only my_goals() and my_days() read them back. A column added to either table later needs its own grant here.
revoke select, insert, update on public.days from authenticated;
grant select (user_id, date, shared) on public.days to authenticated;
revoke select on public.people from authenticated;
grant select (id, name, partner, share_splits, splits, share_levels, levels) on public.people to authenticated;
