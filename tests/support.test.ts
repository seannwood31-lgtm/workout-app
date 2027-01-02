import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const [boss, joey, ann, bob] = [1, 2, 3, 4].map((n) => `00000000-0000-0000-0000-00000000000${n}`);
test('only the person and support can read or write a support chat', async () => {
  const pg = new PGlite();
  // The real migrations, with stand-ins for the parts Supabase adds.
  await pg.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth to authenticated;
    create schema net; create function net.http_post(url text, body jsonb) returns bigint language sql as $$ select 1::bigint $$;`);
  const dir = new URL('../supabase/migrations/', import.meta.url);
  for (const f of readdirSync(dir).sort()) await pg.exec(readFileSync(new URL(f, dir), 'utf8').replace(/create extension[^;]*pg_net;/, ''));
  for (const [who, name] of [[boss, 'Boss'], [joey, 'Joey'], [ann, 'Ann'], [bob, 'Bob']])
    await pg.exec(`insert into auth.users values ('${who}'); insert into public.people (id, name) values ('${who}', '${name}');
      insert into private.push_subs values ('https://web.push.apple.com/${name}', '${who}', '${'B'.repeat(87)}', '${'a'.repeat(22)}')`);
  /** The alerts waiting to go out. */
  const alerts = async () => (await pg.query<Record<string, any>>('delete from private.push_queue returning people, title, body, page')).rows;
  await pg.exec(`insert into public.support_staff values ('${boss}'), ('${joey}')`);
  const as = async (who: string, sql: string, role = 'authenticated') => {
    await pg.exec(`set role ${role}; set test.uid = '${who}'`);
    try { return (await pg.query<Record<string, unknown>>(sql)).rows; } finally { await pg.exec('reset role'); }
  };
  const status = async (who: string) => (await as(who, 'select public.support_status() as s'))[0].s;
  const chat = (who: string, of?: string) => as(who, `select * from public.support_chat(${of ? `'${of}'` : ''})`);

  const [{ id }] = await as(ann, `select public.send_support(' My log is gone ') as id`);
  assert.deepEqual([await status(boss), await status(joey), await status(ann)], [{ staff: true, unread: 1 }, { staff: true, unread: 1 }, { staff: false, unread: 0 }]);
  assert.deepEqual(await alerts(), [{ people: [boss, joey], title: 'Ann needs help', body: 'My log is gone', page: 'support' }]);
  const box = await as(joey, 'select * from public.support_inbox()');
  assert.deepEqual(box.map((r) => [r.name, r.text, Number(r.unread)]), [['Ann', 'My log is gone', 1]]);

  // Someone else sees none of it, whichever way they try.
  assert.deepEqual([await chat(bob), await as(bob, 'select * from public.support_inbox()')], [[], []]);
  await assert.rejects(chat(bob, ann), /support only/);
  await assert.rejects(as(bob, `select public.send_support('hi', '${ann}')`), /support only/);
  await assert.rejects(as(bob, `select public.see_support('${id}', '${ann}')`), /support only/);
  await assert.rejects(as(bob, 'select * from public.support_messages'), /permission denied/);
  await assert.rejects(as(bob, `insert into public.support_staff values ('${bob}')`), /permission denied/);
  await assert.rejects(as('', 'select public.support_status()', 'anon'), /permission denied/);

  await as(joey, `select public.see_support('${id}', '${ann}')`);
  assert.deepEqual(await status(boss), { staff: true, unread: 0 });
  await as(joey, `select public.send_support('Looking now', '${ann}')`);
  assert.deepEqual(await alerts(), [{ people: [ann], title: 'Support answered', body: 'Looking now', page: 'support' }]);
  assert.deepEqual(await status(ann), { staff: false, unread: 1 });
  assert.deepEqual((await chat(ann)).map((r) => [r.text, r.from_support, r.seen, r.by_name]), [['Looking now', true, false, null], ['My log is gone', false, true, null]]);
  assert.equal((await chat(boss, ann))[0].by_name, 'Joey');

  await assert.rejects(as(ann, `select public.send_support('   ')`), /check constraint/);
  for (let i = 0; i < 19; i++) await as(ann, `select public.send_support('m')`);
  await assert.rejects(as(ann, `select public.send_support('m')`), /too many/);

  // Answers outlive a support person who leaves. A chat goes with the account it belongs to.
  await pg.exec(`delete from public.people where id = '${joey}'`);
  assert.equal((await chat(ann)).some((r) => r.text === 'Looking now'), true);
  await pg.exec(`delete from public.people where id = '${ann}'`);
  assert.equal((await pg.query('select 1 from public.support_messages')).rows.length, 0);
  await pg.close();
});
