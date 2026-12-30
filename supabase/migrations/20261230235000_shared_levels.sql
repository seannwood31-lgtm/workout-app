-- Group mates can see each other's level for each muscle, and which figure to draw it on. Never the height, weight or
-- lifts it came from. Sharing is on until the person turns it off, which also empties the copy.
alter table public.people
  add column share_levels boolean not null default true,
  add column levels jsonb not null default '{}'
    check (jsonb_typeof(levels) = 'object' and octet_length(levels::text) < 2000);
