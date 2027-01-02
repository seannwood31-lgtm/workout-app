// Every call to the online database.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { DEMO, SUPABASE_KEY, SUPABASE_URL } from './config';
import { addDays, weekOf, type CheckIn, type Commitment, type Day, type Log, type Message, type Post, type State } from './logic';
import type { FightBet } from './degen';
import type { Split } from './plan';
import type { SharedLevels } from './strength';
import { privateData, readDay, readGoals, readLevels, readMarks, readSplits, sharedDay, type PrivateData, type Remote } from './sync';

export const db: SupabaseClient | null = DEMO ? null : createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { storage: AsyncStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});
export type Group = {
  id: string; name: string; code: string; owner: string;
  /** splits or levels is null for someone who keeps theirs private. */
  members: { id: string; name: string; face?: string; partner?: string; splits: Split[] | null; levels: SharedLevels | null; gamble: number; base: number }[];
  commitments: Commitment[];
  checkIns: CheckIn[];
  posts: Post[];
  /** The newest messages, oldest first. */
  chat: Message[];
  /** This week's fights for points that you are part of, newest first. */
  fights: FightBet[];
  logs: Record<string, Log>;
};
/** What group mates can see besides the log. */
export type Sharing = { splits: boolean; levels: boolean };
const must = <T>(r: { data: T; error: { message: string } | null }): T => {
  if (r.error) throw r.error;
  return r.data;
};

const PAGE = 1000;
async function pages<T>(fetch: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const all: T[] = [];
  for (;;) {
    const got = must(await fetch(all.length, all.length + PAGE - 1)) ?? [];
    all.push(...got);
    if (got.length < PAGE) return all;
  }
}

export async function pullMine(id: string): Promise<Remote & { name: string | null; share: Sharing; copy: { splits: Split[]; levels: SharedLevels } }> {
  const [person, goals, priv, days] = await Promise.all([
    db!.from('people').select('name, splits, share_splits, levels, share_levels').eq('id', id).maybeSingle().then(must),
    db!.rpc('my_goals').then(must) as Promise<unknown[] | null>,
    db!.from('private_details').select('data').eq('id', id).maybeSingle().then(must),
    pages<{ date: string; data: unknown }>((a, b) => db!.rpc('my_days').order('date').range(a, b)),
  ]);
  const p = priv?.data as Partial<PrivateData> | undefined;
  return {
    name: person?.name ?? null,
    share: { splits: person?.share_splits !== false, levels: person?.share_levels !== false },
    copy: { splits: readSplits(person?.splits), levels: readLevels(person?.levels) },
    // A new account's row starts with an empty list, before this phone has sent its goals.
    goals: goals?.length ? readGoals(goals) : null,
    days: Object.fromEntries(days.map((d) => [d.date, readDay(d.data)])),
    priv: p ? { profile: p.profile ?? null, bests: p.bests ?? {}, notes: p.notes ?? {}, splits: p.splits ?? [], food: p.food ?? {}, foodGoals: p.foodGoals ?? null, prayers: p.prayers ?? {}, weights: p.weights ?? {}, measures: p.measures ?? {}, journal: p.journal ?? {}, ...(p.about ? { about: p.about } : {}) } : null,
  };
}

/** Sends the named changes. Safe to repeat. */
export async function push(id: string, s: State, keys: string[]) {
  const days = keys.filter((k) => k.startsWith('day:')).map((k) => k.slice(4)).filter((d) => s.days[d]);
  for (let i = 0; i < days.length; i += 200)
    must(await db!.rpc('save_days', { list: days.slice(i, i + 200).map((date) => ({ date, data: sharedDay(s.days[date]) })) }));
  if (keys.includes('goals')) must(await db!.from('people').update({ goals: s.goals }).eq('id', id));
  if (keys.includes('private')) must(await db!.from('private_details').upsert({ id, data: privateData(s) }));
}

export async function pullChat(group: string): Promise<Message[]> {
  const rows = must(await db!.from('messages').select('id, user_id, nudged, text, photo, created_at').eq('group_id', group).order('created_at', { ascending: false }).limit(200)) ?? [];
  return rows.reverse().map((m) => ({ id: m.id, member: m.user_id, text: m.text, at: m.created_at, ...(m.nudged ? { nudged: m.nudged } : {}), ...(m.photo ? { photo: true as const } : {}) }));
}
/** Photos already opened, so the chat doesn't fetch them again. Never saved on the phone. */
const opened = new Map<string, string>();
export const forgetPhotos = () => { opened.clear(); faces.clear(); };
/** Profile pictures already fetched, by person. Only a changed one is fetched again. */
const faces = new Map<string, { version: string; data: string }>();
async function pullFaces(ids: string[]) {
  const now = must(await db!.from('faces').select('id, version').in('id', ids)) ?? [];
  const fresh = now.filter((f) => faces.get(f.id)?.version !== f.version).map((f) => f.id as string);
  for (const f of fresh.length ? must(await db!.from('faces').select('id, version, data').in('id', fresh)) ?? [] : [])
    if (String(f.data).startsWith('data:image/jpeg;base64,')) faces.set(f.id, { version: f.version, data: f.data });
  for (const id of [...faces.keys()]) if (!now.some((f) => f.id === id)) faces.delete(id);
}
export async function pullPhoto(message: string): Promise<string | null> {
  const had = opened.get(message);
  if (had) return had;
  const row = must(await db!.from('message_photos').select('data').eq('message_id', message).maybeSingle());
  // It came from someone else's phone, so only a plain photo is shown.
  if (!row || !String(row.data).startsWith('data:image/jpeg;base64,')) return null;
  opened.set(message, row.data);
  return row.data;
}

/** Who answers support, and how many of the other side's messages are waiting. */
export type SupportStatus = { staff: boolean; unread: number };
export type SupportMessage = { id: string; text: string; fromSupport: boolean; seen: boolean; at: string; by?: string };
export type SupportChat = { person: string; name: string; text: string; fromSupport: boolean; at: string; unread: number };
export async function pullSupportStatus(): Promise<SupportStatus> {
  const r = must(await db!.rpc('support_status')) as SupportStatus | null;
  return { staff: r?.staff === true, unread: r?.unread ?? 0 };
}
/** One support chat, oldest first: your own, or someone's when support opens it. */
export async function pullSupport(who?: string): Promise<SupportMessage[]> {
  const rows = (must(await db!.rpc('support_chat', { who: who ?? null })) ?? []) as { id: string; text: string; from_support: boolean; seen: boolean; at: string; by_name: string | null }[];
  return rows.reverse().map((m) => ({ id: m.id, text: m.text, fromSupport: m.from_support, seen: m.seen, at: m.at, ...(m.by_name ? { by: m.by_name } : {}) }));
}
export async function pullSupportInbox(): Promise<SupportChat[]> {
  const rows = (must(await db!.rpc('support_inbox')) ?? []) as { person: string; name: string; text: string; from_support: boolean; at: string; unread: number }[];
  return rows.map((c) => ({ person: c.person, name: c.name, text: c.text, fromSupport: c.from_support, at: c.at, unread: c.unread }));
}

export async function pullGroup(today: string): Promise<Group | null> {
  const g = must(await db!.from('groups').select('id, name, code, owner').maybeSingle());
  if (!g) return null;
  const since = addDays(today, -92);
  const members = must(await db!.from('group_members').select('user_id, people(name, partner, splits, share_splits, levels, share_levels)').eq('group_id', g.id).order('joined_at')) ?? [];
  const ids = members.map((m) => m.user_id as string);
  const [commitments, checks, days, posts, chat, gambled, fights, marks] = await Promise.all([
    db!.from('commitments').select('id, name, per_week, source, created_by, starts, days').eq('group_id', g.id).order('created_at').then(must),
    pages<{ commitment_id: string; user_id: string; date: string }>((a, b) =>
      db!.from('check_ins').select('commitment_id, user_id, date').gte('date', addDays(today, -92)).order('date').order('user_id').order('commitment_id').range(a, b)),
    pages<{ user_id: string; date: string; data: unknown }>((a, b) =>
      db!.from('days').select('user_id, date, data:shared').in('user_id', ids).gte('date', since).order('date').order('user_id').range(a, b)),
    db!.from('posts').select('id, user_id, kind, text, answered, created_at, post_taps(user_id)').eq('group_id', g.id).order('created_at', { ascending: false }).limit(100).then(must),
    pullChat(g.id),
    db!.from('degen_weeks').select('user_id, net, base').eq('week', weekOf(today)[0]).in('user_id', ids).then(must),
    db!.from('fight_bets').select('id, week, sender, rival, days, chance, odds, bet, win, state, sender_won, seed, seen').eq('week', weekOf(today)[0]).order('created_at', { ascending: false }).limit(50).then(must),
    db!.rpc('group_marks', { since }).then(must) as Promise<{ user_id: string; marks: unknown }[] | null>,
    pullFaces(ids),
  ]);
  const logs: Record<string, Log> = {}, list: Group['members'] = [];
  for (const m of members) {
    const p = m.people as unknown as { name: string; partner: string | null; splits: unknown; share_splits: boolean; levels: unknown; share_levels: boolean } | null;
    if (!p) continue;
    list.push({ gamble: gambled?.find((x) => x.user_id === m.user_id)?.net ?? 0, base: gambled?.find((x) => x.user_id === m.user_id)?.base ?? 0, id: m.user_id, name: p.name, face: faces.get(m.user_id)?.data, splits: p.share_splits ? readSplits(p.splits) : null, levels: p.share_levels ? readLevels(p.levels) : null, ...(p.partner && ids.includes(p.partner) ? { partner: p.partner } : {}) });
    logs[m.user_id] = { goals: [], marks: readMarks(marks?.find((x) => x.user_id === m.user_id)?.marks), days: {} as Record<string, Day> };
  }
  for (const d of days) if (logs[d.user_id]) logs[d.user_id].days[d.date] = readDay(d.data);
  return {
    ...g, members: list, logs, chat, fights: (fights ?? []) as FightBet[],
    commitments: (commitments ?? []).map((c) => ({ id: c.id, name: c.name, perWeek: c.per_week, source: c.source, by: c.created_by, ...(c.starts ? { starts: c.starts, days: c.days } : {}) })),
    posts: (posts ?? []).map((x) => ({ id: x.id, member: x.user_id, kind: x.kind, text: x.text, answered: x.answered, at: x.created_at, taps: x.post_taps.map((t) => t.user_id) })),
    checkIns: checks.map((c) => ({ commitment: c.commitment_id, member: c.user_id, date: c.date })),
  };
}

export const rpc = async (name: string, args?: Record<string, unknown>) => must(await db!.rpc(name, args));
export const run = async (q: PromiseLike<{ data: unknown; error: { message: string } | null }>) => { must(await q); };

/** Turns a database or network error into something a person can act on. */
export const explain = (e: unknown): string => {
  const m = String((e as { message?: string })?.message ?? e).toLowerCase();
  if (m.includes('fetch') || m.includes('network')) return "Can't reach the server. Check your connection and try again.";
  if (m.includes('not authorized')) return "Password emails aren't switched on yet. Ask the person who runs the app.";
  if (m.includes('rate limit') || m.includes('security purposes')) return 'Too many tries. Wait a few minutes and try again.';
  if (m.includes('invalid login')) return 'That email and password don\'t match. Check them, or make a new account.';
  if (m.includes('already registered')) return 'That email already has an account. Sign in instead.';
  if (m.includes('not confirmed')) return 'Open the email we sent you and confirm your address, then sign in.';
  if (m.includes('password')) return 'Use a password with at least 6 characters.';
  if (m.includes('email')) return 'Check your email address.';
  if (m.includes('invite not found')) return 'That invite no longer works. Ask your friend for a new link.';
  if (m.includes('already in a group')) return 'You can be in one group at a time. Leave your group first.';
  if (m.includes('group is full')) return 'That group is full. It already has 30 people.';
  if (m.includes('adults only')) return 'You need to be 18 or older for that.';
  if (m.includes('birth date needed')) return 'Close this and try again. We need your birth date first.';
  if (m.includes('not enough points')) return "You don't have that many points left to bet.";
  if (m.includes('finish your hand')) return 'You have a hand open already. Here it is.';
  if (m.includes('they have too few')) return "They don't have enough points left to cover that bet.";
  if (m.includes('odds moved')) return 'The odds just changed because one of you logged something. Check them and send it again.';
  if (m.includes('already asked')) return 'You already have a bet waiting on them.';
  if (m.includes('fight is gone')) return 'That bet was taken back or is already over.';
  if (m.includes('not in your group')) return "They're not in your group anymore.";
  if (m.includes('no hand')) return 'That hand is over. Deal a new one.';
  if (m.includes('date on your phone')) return "Your phone's date looks off. Fix it, then try again.";
  if (m.includes('no group')) return "You're not in a group anymore.";
  if (m.includes('faces_data')) return 'That picture is too big. Try another one.';
  if (m.includes('message_photos_data')) return 'That photo is too big. Try another one.';
  if (m.includes('too many')) return 'Too many tries. Wait a few minutes and try again.';
  return 'Something went wrong. Try again.';
};
