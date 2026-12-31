// The day's readings at Mass, one file a month from public/readings. scripts/readings.mjs makes them.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { APP_URL, DEMO } from './config';

export type Passage = { ref: string; text: string };
export type Reading = { name: string; gospel: Passage; others: (Passage & { kind: string })[] };
type Month = Record<string, Reading>;
/** The months there are files for. Past the last one, the app goes back to its own verses. */
const FIRST = '2026-12', LAST = '2027-12';
const KEY = 'readings-1:';
const have = new Map<string, Month>(), asking = new Map<string, Promise<Month>>();
const nextMonth = (m: string) => new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5)), 1)).toISOString().slice(0, 7);

async function fetchMonth(m: string): Promise<Month> {
  // The shared preview can't fetch, so it carries every month inside the page.
  if (DEMO) return (JSON.parse(document.getElementById('readings')!.textContent!) as Record<string, Month>)[m];
  const kept = await AsyncStorage.getItem(KEY + m).catch(() => null);
  if (kept) return JSON.parse(kept) as Month;
  const base = Platform.OS === 'web' ? document.baseURI : `${APP_URL}/`;
  const r = await fetch(new URL(`readings/${m}.json`, base).href);
  if (!r.ok) throw new Error(`readings ${r.status}`);
  const month = await r.json() as Month;
  // Kept for days without a connection. Two months is enough, and leaves room for the log.
  AsyncStorage.getAllKeys().then(async (keys) => {
    const now = new Date().toISOString().slice(0, 7);
    if (m !== now && m !== nextMonth(now)) return;
    await AsyncStorage.multiRemove(keys.filter((k) => k.startsWith('readings-') && k !== KEY + now && k !== KEY + nextMonth(now)));
    await AsyncStorage.setItem(KEY + m, JSON.stringify(month));
  }).catch(() => {});
  return month;
}
const load = (m: string) => {
  const p = asking.get(m) ?? fetchMonth(m).then((x) => { have.set(m, x); return x; }).finally(() => asking.delete(m));
  asking.set(m, p);
  return p;
};
const covers = (m: string) => m >= FIRST && m <= LAST;

/** The readings for a day. undefined while they load, null when there are none to show. */
export function useReading(date: string, on = true): Reading | null | undefined {
  const m = date.slice(0, 7), [, redraw] = useState(0), [failed, setFailed] = useState('');
  useEffect(() => {
    if (!on || !covers(m)) return;
    let live = true, again: ReturnType<typeof setTimeout>;
    const get = () => load(m).then(() => { if (live) { setFailed(''); redraw((n) => n + 1); } }, () => { if (live) { setFailed(m); again = setTimeout(get, 30_000); } });
    if (!have.has(m)) get();
    // Late in the month, fetch the next one ahead of time.
    const soon = nextMonth(m);
    if (date.slice(8) >= '24' && covers(soon) && !have.has(soon)) load(soon).catch(() => {});
    return () => { live = false; clearTimeout(again); };
  }, [date, m, on]);
  if (!on || !covers(m)) return null;
  return have.get(m)?.[date] ?? (have.has(m) || failed === m ? null : undefined);
}
/** That day's page from the US bishops, with the wording heard at Mass. */
export const officialUrl = (date: string) => `https://bible.usccb.org/bible/readings/${date.slice(5, 7)}${date.slice(8)}${date.slice(2, 4)}.cfm`;
/** The start of a long passage, ending with a whole paragraph. The same text when there is little to hide. */
export const opening = (text: string, about = 500) => {
  if (text.length < about * 1.5) return text;
  const at = text.indexOf('\n\n', about);
  if (at > 0 && at < about * 2) return text.slice(0, at);
  const cut = text.slice(0, about).lastIndexOf('. ');
  return cut > 0 ? text.slice(0, cut + 1) : text;
};
