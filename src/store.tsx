import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { emptyDay, keyOf, type Day, type State } from './logic';
import { sampleState } from './seed';

const KEY = 'workout-app/v1';
type Ctx = {
  s: State;
  today: string;
  update: (fn: (s: State) => State) => void;
  updateDay: (date: string, fn: (d: Day) => Day) => void;
};
const StoreContext = createContext<Ctx | null>(null);
export const useStore = () => useContext(StoreContext)!;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<State | null>(null);
  const [today, setToday] = useState(() => keyOf(new Date()));
  const loaded = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => setS(raw ? (JSON.parse(raw) as State) : sampleState(keyOf(new Date()))))
      .catch(() => setS(sampleState(keyOf(new Date()))));
  }, []);

  useEffect(() => {
    if (!s) return;
    // The first value is what was just read, so there is nothing to save yet.
    if (!loaded.current) { loaded.current = true; return; }
    AsyncStorage.setItem(KEY, JSON.stringify(s)).catch(() => {});
  }, [s]);

  // The app can stay open past midnight.
  useEffect(() => {
    const tick = () => setToday(keyOf(new Date()));
    const timer = setInterval(tick, 60_000);
    const sub = AppState.addEventListener('change', tick);
    return () => { clearInterval(timer); sub.remove(); };
  }, []);

  if (!s) return null;
  const update: Ctx['update'] = (fn) => setS((old) => fn(old!));
  const updateDay: Ctx['updateDay'] = (date, fn) =>
    update((old) => ({ ...old, days: { ...old.days, [date]: fn(old.days[date] ?? emptyDay()) } }));
  return <StoreContext.Provider value={{ s, today, update, updateDay }}>{children}</StoreContext.Provider>;
}
