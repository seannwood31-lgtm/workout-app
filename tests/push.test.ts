import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { after, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const [ann, bob, cat, out] = [1, 2, 3, 4].map(id);
const where = (n: string) => `https://web.push.apple.com/${n}`;
const p256dh = 'B'.repeat(87), auth = 'a'.repeat(22);

/** The real migrations on a throwaway database, with stand-ins for the parts Supabase adds. */
const open: PGlite[] = [];
after(() => Promise.all(open.map((db) => db.close())));
const built = (async () => {
  const db = new PGlite();
  open.push(db);
  await db.exec(`create role anon; create role authenticated; create role service_role;
    create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.me', true), '')::uuid $$;
    grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;
    create schema net; create table net.calls (body jsonb);
    create function net.http_post(url text, body jsonb) returns bigint language sql as $$ insert into net.calls values (body); select 1::bigint $$;`);
  const dir = new URL('../supabase/migrations/', import.meta.url);
  for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(new URL(f, dir), 'utf8').replace(/create extension[^;]*pg_net;/, ''));
  for (const [p, name] of [[ann, 'Ann'], [bob, 'Bob'], [cat, 'Cat'], [out, 'Out']])
    await db.exec(`insert into auth.users values ('${p}'); insert into public.people (id, name) values ('${p}', '${name}')`);
  return db;
})();
const make = async () => {
  const db = await (await built).clone() as PGlite;
  open.push(db);
  const as = async (who: string, sql: string, role = 'authenticated') => {
    await db.exec(`select set_config('test.me', '${who}', false); set role ${role}`);
    try { return (await db.query<Record<string, any>>(sql)).rows; } finally { await db.exec('reset role'); }
  };
  await as(ann, `select create_group('G')`);
  const { code, id: group } = (await db.query<{ code: string; id: string }>('select code, id from public.groups')).rows[0];
  for (const p of [bob, cat]) await as(p, `select join_group('${code}')`);
  const on = (who: string, n: string) => as(who, `select save_push('${where(n)}', '${p256dh}', '${auth}')`);
  const say = (who: string, text: string, nudged?: string) => as(who, `insert into messages (group_id, text, nudged) values ('${group}', '${text}', ${nudged ? `'${nudged}'` : 'null'})`);
  /** What the edge function would send, as [phone, title, body]. */
  const sent = async () => {
    const calls = (await db.query<{ body: { alert: string } }>('delete from net.calls returning body')).rows, all: string[][] = [];
    for (const c of calls) {
      const got = (await as('', `select take_push('${c.body.alert}') a`, 'service_role'))[0].a;
      for (const t of got.to) all.push([t.endpoint.split('/').pop(), got.title, got.body, got.page]);
      assert.equal((await as('', `select take_push('${c.body.alert}') a`, 'service_role'))[0].a, null);
    }
    return all.sort();
  };
  return { db, as, on, say, sent, group };
};

test('a message alerts everyone else in the group, and nobody outside it', async () => {
  const { on, say, sent, as } = await make();
  await say(ann, 'nobody has alerts on');
  assert.deepEqual(await sent(), []);
  await on(ann, 'a'); await on(bob, 'b1'); await on(bob, 'b2'); await on(cat, 'c'); await on(out, 'o');
  await say(ann, 'hi');
  assert.deepEqual(await sent(), [['b1', 'Ann', 'hi', 'chat'], ['b2', 'Ann', 'hi', 'chat'], ['c', 'Ann', 'hi', 'chat']]);
  await say(ann, 'go lift', cat);
  assert.deepEqual(await sent(), [['b1', 'Ann nudged Cat', 'go lift', 'chat'], ['b2', 'Ann nudged Cat', 'go lift', 'chat'], ['c', 'Ann nudged you', 'go lift', 'chat']]);
  await as(bob, `select drop_push('${where('b1')}')`);
  await as(ann, `select drop_push('${where('c')}')`);
  await as(bob, 'select leave_group()');
  await say(ann, 'again');
  assert.deepEqual(await sent(), [['c', 'Ann', 'again', 'chat']]);
});
test('a phone follows whoever signed in on it last', async () => {
  const { on, say, sent } = await make();
  await on(bob, 'shared'); await on(ann, 'shared');
  await say(ann, 'hi');
  assert.deepEqual(await sent(), []);
});
test('a broken sender never stops a message', async () => {
  const { db, on, say } = await make();
  await on(bob, 'b');
  await db.exec('drop function net.http_post(text, jsonb)');
  await say(ann, 'still saved');
  assert.equal((await db.query('select 1 from public.messages')).rows.length, 1);
});
test('people cannot read phones or keys, send alerts, or save an address that is not a push service', async () => {
  const { as } = await make();
  for (const sql of ['select * from private.push_subs', 'select * from private.push_keys', 'select * from private.push_queue', 'select push_keys()', `select take_push('${id(9)}')`, `select drop_dead_push('{}')`, `select private.send_alert(array['${bob}'::uuid], 'x', 'y', 'chat')`])
    await assert.rejects(as(ann, sql), /permission denied/, sql);
  for (const url of ['http://web.push.apple.com/x', 'https://evil.com/web.push.apple.com/', 'https://web.push.apple.com.evil.com/x', 'https://evil.com#.push.apple.com/x'])
    await assert.rejects(as(ann, `select save_push('${url}', '${p256dh}', '${auth}')`), /check constraint/, url);
});
