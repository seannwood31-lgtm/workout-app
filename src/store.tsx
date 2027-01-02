import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { db, explain, pullChat, pullGroup, pullMine, pullSupportStatus, push, forgetPhotos, rpc, run, type Group, type Sharing, type SupportStatus } from './cloud';
import { DEMO } from './config';
import { emptyDay, keyOf, missingHabits, uid, type Day, type State } from './logic';
import { clearAlerts, keepAlerts, onAlertTap, turnOff } from './push';
import { ownerOf, removeAllPhotos } from './photos';
import { dropOldHistory, freshState, sampleState, withCrew } from './seed';
import { isTheme, type ThemeId } from './themes';
import { sharedLevels } from './strength';
import { setColors } from './ui';
import { changes, firstUpload, inviteCode, merge, readLevels, readSplits } from './sync';

const KEY = DEMO ? 'workout-app/v1' : 'workout-app/v2';
const SYNC = 'workout-app/sync', INVITE = 'workout-app/invite', THEME = 'workout-app/theme', CHAT = 'workout-app/chat-read';
/** Who this phone's data belongs to, and what they changed that hasn't been sent. */
type Saved = { user: string | null; name: string; unsent: string[] };
export type Me = { id: string; name: string };
type Ctx = {
  s: State;
  today: string;
  update: (fn: (s: State) => State) => void;
  updateDay: (date: string, fn: (d: Day) => Day) => void;
  theme: ThemeId;
  setTheme: (id: ThemeId) => void;
  /** null until signed in. Always null in the demo. */
  me: Me | null;
  group: Group | null;
  /** True once the server has answered, so an empty group really is empty. */
  synced: boolean;
  /** Why the last sync failed, or ''. */
  offline: string;
  /** Chat messages from others that haven't been seen on this phone. */
  unread: number;
  /** Fetches just the chat, for while it is open. */
  loadChat: () => Promise<void>;
  /** Marks the chat read up to a message's time. */
  readChat: (at: string) => void;
  /** Whether you answer support, and how many support messages wait for you. null until the server has said. */
  support: SupportStatus | null;
  loadSupport: () => Promise<void>;
  /** What a tapped alert asks to open, such as 'chat', until it is open. */
  asked: string | null;
  ask: (page: string | null) => void;
  /** Shows a gambling result on the leaderboard right away. */
  noteGamble: (net: number) => void;
  invite: string | null;
  setInvite: (code: string | null) => void;
  /** Sends what changed here, then reads what changed elsewhere. Resolves to the problem, or ''. */
  sync: () => Promise<string>;
  signUp: (email: string, password: string) => Promise<string>;
  /** Changes the name the group sees. */
  /** Whether group mates can see your splits and your body levels. */
  share: Sharing;
  setShare: (what: keyof Sharing, on: boolean) => Promise<string>;
  rename: (name: string) => Promise<string>;
  /** Joins the group whose invite was opened, if there was one. Resolves to the problem, or ''. */
  joinInvited: () => Promise<string>;
  signIn: (email: string, password: string) => Promise<string>;
  signOut: () => Promise<string>;
  deleteAccount: () => Promise<string>;
};
const StoreContext = createContext<Ctx | null>(null);
export const useStore = () => useContext(StoreContext)!;

/** Fills in what a save from an older version of the app doesn't have. */
const upgrade = (old: State, today: string): State => {
  const s = { ...old, splits: old.splits ?? [], food: old.food ?? {}, foodGoals: old.foodGoals ?? null, prayers: old.prayers ?? {}, journal: old.journal ?? {},
    weights: old.weights ?? {}, measures: old.measures ?? {},
    // The daily discipline list arrived with prayers.
    goals: old.prayers ? old.goals : [...old.goals, ...missingHabits(old.goals, today).map((h) => ({ ...h, id: uid(), from: today }))],
  };
  return DEMO ? withCrew(old.food ? s : dropOldHistory(s, today)) : s;
};
const start = (today: string) => (DEMO ? sampleState(today) : freshState(today));
const read = async <T,>(key: string): Promise<T | null> => {
  try { const raw = await AsyncStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : null; } catch { return null; }
};
const write = (key: string, v: unknown) => { AsyncStorage.setItem(key, JSON.stringify(v)).catch(() => {}); };

export function StoreProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<State | null>(null);
  const [today, setToday] = useState(() => keyOf(new Date()));
  const [me, setMe] = useState<Me | null>(null);
  const [group, setGroup] = useState<Group | null>(null);
  const [synced, setSynced] = useState(false);
  const [theme, setThemeState] = useState<ThemeId>('plates');
  const [offline, setOffline] = useState('');
  const [invite, setInviteState] = useState<string | null>(null);
  const [share, putShare] = useState<Sharing>({ splits: true, levels: true });
  const [support, setSupport] = useState<SupportStatus | null>(null);
  const [chatRead, setChatRead] = useState('');
  const [asked, ask] = useState<string | null>(null);
  const groupId = useRef<string | null>(null);
  groupId.current = group?.id ?? null;
  // The latest values, for code that runs after an await.
  const now = useRef<State | null>(null);
  const saved = useRef<Saved>({ user: null, name: '', unsent: [] });
  const queue = useRef<Promise<string>>(Promise.resolve(''));
  /** Signed in, so keep trying even if the first sync failed. */
  const active = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const put = useCallback((next: State) => { now.current = next; setS(next); write(KEY, next); }, []);
  const keep = useCallback((next: Saved) => { saved.current = next; write(SYNC, next); }, []);
  const setTheme = useCallback((id: ThemeId) => { setColors(id); setThemeState(id); write(THEME, id); }, []);
  const readChat = useCallback((at: string) => { setChatRead(at); write(CHAT, at); clearAlerts('chat').catch(() => {}); }, []);
  const loadChat = useCallback(async () => {
    const id = groupId.current;
    if (!id) return;
    try {
      const chat = await pullChat(id);
      const same = (g: Group) => g.chat.length === chat.length && g.chat.every((m, i) => m.id === chat[i].id);
      setGroup((g) => (g?.id === id && !same(g) ? { ...g, chat } : g));
    } catch { /* The next check tries again, and the 30-second sync reports a lost connection. */ }
  }, []);
  // Kept apart from the main sync, so trouble here never holds up someone's workouts.
  const loadSupport = useCallback(async () => {
    const id = saved.current.user;
    try {
      const got = await pullSupportStatus();
      if (saved.current.user !== id) return;
      if (!got.unread) clearAlerts('support').catch(() => {});
      setSupport((old) => (old?.staff === got.staff && old.unread === got.unread ? old : got));
    } catch { /* The next sync tries again. */ }
  }, []);
  const noteGamble = useCallback((net: number) => {
    const id = saved.current.user;
    setGroup((g) => g && { ...g, members: g.members.map((m) => (m.id === id ? { ...m, gamble: net } : m)) });
  }, []);
  const setInvite = useCallback((code: string | null) => { setInviteState(code); write(INVITE, code); }, []);

  const once = useCallback(async () => {
    const { data: { session }, error } = await db!.auth.getSession();
    if (error) throw error;
    if (!session || !now.current) { setMe(null); active.current = false; return; }
    active.current = true;
    const id = session.user.id;
    // A different person signed in: their account replaces what was on the phone.
    if (saved.current.user && saved.current.user !== id) {
      put(freshState(keyOf(new Date()))); keep({ user: null, name: '', unsent: [] }); setGroup(null); setSupport(null);
    }
    let mine = await pullMine(id);
    if (mine.name === null) {
      const name = String(session.user.user_metadata?.name ?? '').trim().slice(0, 40) || 'New member';
      const made = await db!.from('people').upsert({ id, name });
      if (made.error) throw made.error;
      mine = { ...mine, name };
      // A brand-new account goes through setup. Older accounts have no answers and are never sent there.
      put({ ...now.current, about: now.current.about ?? {} });
    }
    keep({ user: id, name: mine.name!, unsent: saved.current.user === id ? saved.current.unsent : firstUpload(now.current, mine) });
    put(merge(now.current, mine, saved.current.unsent));
    setMe({ id, name: mine.name! });
    const sending = saved.current.unsent, was = now.current;
    if (sending.length) {
      await push(id, was, sending);
      // Anything edited while that was on its way still has to go.
      keep({ ...saved.current, unsent: [...new Set([...saved.current.unsent.filter((k) => !sending.includes(k)), ...changes(was, now.current!)])] });
    }
    // The group sees a copy of your splits and levels. This puts right anything that differs, whatever changed it.
    const st = now.current!, copy = {
      splits: mine.share.splits ? readSplits(st.splits) : [], levels: mine.share.levels ? readLevels(sharedLevels(st)) : readLevels({}),
    };
    if (JSON.stringify(copy) !== JSON.stringify(mine.copy)) await run(db!.from('people').update(copy).eq('id', id));
    putShare(mine.share);
    setGroup(await pullGroup(keyOf(new Date())));
    setSynced(true); setOffline('');
    loadSupport();
  }, [keep, put, loadSupport]);

  /** One at a time, in order. */
  const sync = useCallback(() => {
    if (!db) return Promise.resolve('');
    const attempt = async () => {
      try { await once(); return ''; } catch (e) {
        // A brand-new session can reach the database before its clock accepts it.
        if (!/jwt/i.test(String((e as { message?: string }).message))) throw e;
        await new Promise((r) => setTimeout(r, 1500));
        await once();
        return '';
      }
    };
    queue.current = queue.current.then(attempt).catch((e) => { const why = explain(e); setOffline(why); return why; });
    return queue.current;
  }, [once]);

  useEffect(() => {
    (async () => {
      const [state, old, code, look, seen] = await Promise.all([read<State>(KEY), read<Saved>(SYNC), read<string>(INVITE), read<string>(THEME), read<string>(CHAT)]);
      if (seen) setChatRead(seen);
      if (isTheme(look)) { setColors(look); setThemeState(look); }
      // Signed in last time: show that at once, even with no connection.
      if (old) { saved.current = old; if (old.user) setMe({ id: old.user, name: old.name }); }
      if (code) setInviteState(code);
      if (Platform.OS === 'web' && db) {
        const linked = inviteCode(window.location.search);
        const page = new URLSearchParams(window.location.search).get('open');
        if (page) { ask(page); window.history.replaceState(null, '', window.location.pathname); }
        if (linked) { setInvite(linked); window.history.replaceState(null, '', window.location.pathname); }
      }
      const day = keyOf(new Date());
      if (state) put(upgrade(state, day));
      else { now.current = start(day); setS(now.current); }
      sync();
    })();
  }, [put, setInvite, sync]);

  const myId = me?.id;
  useEffect(() => { if (myId && synced) keepAlerts().catch(() => {}); }, [myId, synced]);
  useEffect(() => onAlertTap((page) => { ask(page); sync(); }), [sync]);

  // The app can stay open past midnight, and group mates log while it is open.
  useEffect(() => {
    const tick = () => setToday(keyOf(new Date()));
    const clock = setInterval(tick, 60_000);
    const poll = setInterval(() => { if (AppState.currentState === 'active' && active.current) sync(); }, 30_000);
    const sub = AppState.addEventListener('change', (st) => {
      tick();
      if (!db) return;
      if (st === 'active') { db.auth.startAutoRefresh(); if (active.current) sync(); }
      else if (Platform.OS !== 'web') db.auth.stopAutoRefresh();
    });
    return () => { clearInterval(clock); clearInterval(poll); sub.remove(); };
  }, [sync]);

  if (!s) return null;

  const update: Ctx['update'] = (fn) => {
    const before = now.current!, next = fn(before);
    put(next);
    if (!saved.current.user) return;
    keep({ ...saved.current, unsent: [...new Set([...saved.current.unsent, ...changes(before, next)])] });
    clearTimeout(timer.current);
    timer.current = setTimeout(sync, 1500);
  };
  const updateDay: Ctx['updateDay'] = (date, fn) =>
    update((old) => ({ ...old, days: { ...old.days, [date]: fn(old.days[date] ?? emptyDay()) } }));

  const forget = () => {
    clearTimeout(timer.current);
    keep({ user: null, name: '', unsent: [] });
    put(freshState(today)); setMe(null); setGroup(null); setSupport(null); setSynced(false); setOffline(''); readChat(''); putShare({ splits: true, levels: true }); forgetPhotos();
  };
  const unread = me && group ? group.chat.filter((m) => m.member !== me.id && m.at > chatRead).length : 0;
  const joinInvited: Ctx['joinInvited'] = async () => {
    if (!invite) return '';
    try { await rpc('join_group', { invite }); } catch (e) { return explain(e); }
    setInvite(null);
    return sync();
  };
  /** Someone signing in from an invite goes straight in. If that fails, the Group tab still has the invite and says why. */
  const enter = async () => {
    const problem = await sync();
    if (!problem) await joinInvited();
    return problem;
  };
  const setShare: Ctx['setShare'] = async (what, on) => {
    const { error } = await db!.from('people').update({ [`share_${what}`]: on, ...(on ? {} : { [what]: what === 'splits' ? [] : {} }) }).eq('id', me!.id);
    if (error) return explain(error);
    return sync();
  };
  const rename: Ctx['rename'] = async (name) => {
    const { error } = await db!.from('people').update({ name }).eq('id', me!.id);
    if (error) return explain(error);
    keep({ ...saved.current, name }); setMe({ ...me!, name });
    return '';
  };
  const signIn: Ctx['signIn'] = async (email, password) => {
    const { error } = await db!.auth.signInWithPassword({ email: email.trim(), password });
    if (error) return explain(error);
    return enter();
  };
  const signUp: Ctx['signUp'] = async (email, password) => {
    const { data, error } = await db!.auth.signUp({ email: email.trim(), password });
    if (error) return explain(error);
    if (!data.session) return 'Open the email we sent you and confirm your address, then sign in.';
    return sync();
  };
  const signOut: Ctx['signOut'] = async () => {
    await sync();
    if (saved.current.unsent.length) return "Some changes haven't been saved online yet. Connect to the internet, then sign out.";
    await turnOff().catch(() => {});
    await db!.auth.signOut({ scope: 'local' });
    forget();
    return '';
  };
  const deleteAccount: Ctx['deleteAccount'] = async () => {
    try { await rpc('delete_account'); } catch (e) { return explain(e); }
    await turnOff().catch(() => {});
    await db!.auth.signOut({ scope: 'local' }).catch(() => {});
    await removeAllPhotos(ownerOf(me)).catch(() => {});
    forget();
    return '';
  };
  return (
    <StoreContext.Provider value={{ theme, setTheme, s, today, update, updateDay, me, group, synced, offline, unread, loadChat, readChat, support, loadSupport, asked, ask, noteGamble, invite, setInvite, sync, share, setShare, rename, joinInvited, signUp, signIn, signOut, deleteAccount }}>
      {children}
    </StoreContext.Provider>
  );
}
