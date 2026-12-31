import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LiftCard, LiftMenu, LiftPicture } from './LiftMenu';
import { addDays, dateOf, emptyDay, monthGrid, uid } from './logic';
import { findMove, pictureOf } from './liftList';
import { planMonth, removable, removePlan, usualDays } from './month';
import {
  addToDay, dose, fromTemplate, generate, levelsOf, newDay, partById, rebuild, styleOf, swap, TEMPLATES, tipFor, togglePart,
  type Planned, type Split, type SplitDay,
} from './plan';
import { useStore } from './store';
import { levelName, PARTS, suggestWeight } from './strength';
import { Button, C, Field, H, num, P, Sheet } from './ui';

type Open =
  | { at: 'part'; part: string }
  | { at: 'new' }
  | { at: 'month'; split?: string }
  | { at: 'split'; split: string }
  | { at: 'day'; split: string; day: string }
  /** Choosing which split a generated workout goes into. */
  | { at: 'choose'; day: SplitDay }
  /** Choosing which day of a split one lift goes into. The day holds just that lift. */
  | { at: 'lift'; day: SplitDay };

const partNames = (ids: string[]) => ids.map((id) => partById(id)?.name).filter(Boolean).join(', ');
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

export function Lifts({ openToday, openCalendar }: { openToday: () => void; openCalendar: (date: string) => void }) {
  const { s, update, group, share } = useStore();
  const pad = useSafeAreaInsets();
  const [open, setOpen] = useState<Open | null>(null);
  const [lift, setLift] = useState('Bench press');
  const page = useRef<ComponentRef<typeof ScrollView>>(null);
  const levels = levelsOf(s), how = styleOf(s);
  const close = () => setOpen(null);
  const setSplits = (fn: (list: Split[]) => Split[]) => update((o) => ({ ...o, splits: fn(o.splits) }));
  const setSplit = (id: string, fn: (x: Split) => Split) => setSplits((list) => list.map((x) => (x.id === id ? fn(x) : x)));
  const split = open && 'split' in open ? s.splits.find((x) => x.id === open.split) : undefined;
  const day = open?.at === 'day' ? split?.days.find((d) => d.id === open.day) : undefined;

  return (
    <ScrollView ref={page} contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={{ paddingTop: pad.top + 16, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}><H size={38}>Lifts</H></View>
        <Pressable accessibilityRole="button" accessibilityLabel="New split" onPress={() => setOpen({ at: 'new' })}
          style={({ pressed }) => ({ width: 52, height: 52, borderRadius: 26, backgroundColor: C.main, opacity: pressed ? 0.75 : 1, alignItems: 'center', justifyContent: 'center' })}>
          <Text style={{ fontSize: 32, lineHeight: 36, color: C.onMain }}>+</Text>
        </Pressable>
      </View>

      <View style={{ padding: 20, gap: 14 }}>
        <H>Popular lifts</H>
        <LiftMenu value={lift} onPick={(m) => { setLift(m.name); page.current?.scrollTo({ y: 0, animated: false }); }} />
        <LiftCard name={lift} />
        <AddLift key={lift} name={lift} onSplit={(d) => setOpen({ at: 'lift', day: d })} />
      </View>

      <View style={{ padding: 20, gap: 14 }}>
        <H>My splits</H>
        {!!s.splits.length && group && share.splits && <P size={15} color={C.soft}>Your group can see these. You can hide them on your page in the Group tab.</P>}
        {!s.splits.length && <P color={C.soft}>Tap the plus to design your own split, day by day.</P>}
        {s.splits.map((x) => (
          <View key={x.id} style={{ borderWidth: 1, borderColor: C.line, borderRadius: 16, overflow: 'hidden' }}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${x.name || 'My split'}`} onPress={() => setOpen({ at: 'split', split: x.id })}
              style={{ flexDirection: 'row', alignItems: 'center', minHeight: 54, paddingHorizontal: 16, backgroundColor: C.fill }}>
              <View style={{ flex: 1 }}><P size={18} bold>{x.name || 'My split'}</P></View>
              <P size={15} color={C.link} bold>Edit</P>
            </Pressable>
            {!x.days.length && <View style={{ padding: 16 }}><P color={C.soft}>No days yet.</P></View>}
            {x.days.map((d) => <DayRow key={d.id} day={d} onPress={() => setOpen({ at: 'day', split: x.id, day: d.id })} />)}
          </View>
        ))}
        <Button kind="yellow" label="Plan a whole month" onPress={() => setOpen({ at: 'month', split: s.splits.find((x) => x.days.some((d) => d.moves.length))?.id })} />
      </View>

      <View style={{ backgroundColor: C.fill, padding: 20, gap: 12 }}>
        <H>Build me a workout</H>
        <P size={15} color={C.soft}>Pick a body part. You get a full workout, set for your level.</P>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {PARTS.map((x) => (
            <Pressable key={x.id} accessibilityRole="button" accessibilityLabel={`${x.name} workout`} onPress={() => setOpen({ at: 'part', part: x.id })}
              style={({ pressed }) => ({ backgroundColor: C.white, opacity: pressed ? 0.75 : 1, borderRadius: 12, paddingHorizontal: 14, minHeight: 52, justifyContent: 'center', flexBasis: '47%', flexGrow: 1 })}>
              <P bold>{x.name}</P>
            </Pressable>
          ))}
        </View>
      </View>

      {open?.at === 'part' && (
        <PartWorkout key={open.part} part={open.part} level={levels[open.part]} onClose={close} openToday={openToday}
          onSplit={(d) => setOpen({ at: 'choose', day: d })} />
      )}
      {open?.at === 'lift' && (
        <Sheet title={`Add ${open.day.moves[0].name} to a split`} onClose={close}>
          {s.splits.map((x) => (
            <View key={x.id} style={{ gap: 8 }}>
              <P size={14} color={C.soft} bold>{x.name || 'My split'}</P>
              {x.days.map((d) => {
                const has = d.moves.some((m) => m.name === open.day.moves[0].name);
                return <Button key={d.id} kind="quiet" disabled={has} label={has ? `Already in ${d.name || 'Day'}` : d.name || 'Day'} onPress={() => {
                  setSplit(x.id, (o) => ({ ...o, days: o.days.map((y) => (y.id === d.id ? { ...y, moves: [...y.moves, ...open.day.moves] } : y)) })); setOpen({ at: 'day', split: x.id, day: d.id });
                }} />;
              })}
              <Button kind="quiet" label="New day" onPress={() => { setSplit(x.id, (o) => ({ ...o, days: [...o.days, open.day] })); setOpen({ at: 'day', split: x.id, day: open.day.id }); }} />
            </View>
          ))}
          <Button label="Start a new split with it" onPress={() => {
            const x = { id: uid(), name: 'My split', days: [open.day] };
            setSplits((list) => [...list, x]); setOpen({ at: 'day', split: x.id, day: open.day.id });
          }} />
        </Sheet>
      )}
      {open?.at === 'choose' && (
        <Sheet title={`Add ${open.day.name} to a split`} onClose={close}>
          {s.splits.map((x) => (
            <Button key={x.id} kind="quiet" label={x.name || 'My split'} onPress={() => {
              setSplit(x.id, (o) => ({ ...o, days: [...o.days, open.day] })); setOpen({ at: 'split', split: x.id });
            }} />
          ))}
          <Button label="Start a new split with it" onPress={() => {
            const x = { id: uid(), name: 'My split', days: [open.day] };
            setSplits((list) => [...list, x]); setOpen({ at: 'split', split: x.id });
          }} />
        </Sheet>
      )}
      {open?.at === 'new' && (
        <NewSplit onClose={close} onPick={(x) => { setSplits((list) => [...list, x]); setOpen({ at: 'split', split: x.id }); }} make={(t) => fromTemplate(t, levels, how)} />
      )}
      {open?.at === 'month' && <MonthSheet first={open.split} onClose={close} openCalendar={openCalendar} />}
      {open?.at === 'split' && split && (
        <SplitSheet split={split} onClose={close} onDay={(id) => setOpen({ at: 'day', split: split.id, day: id })}
          onName={(name) => setSplit(split.id, (o) => ({ ...o, name }))}
          onMonth={() => setOpen({ at: 'month', split: split.id })}
          onAdd={() => {
            const d = newDay(`Day ${split.days.length + 1}`, [], levels);
            setSplit(split.id, (o) => ({ ...o, days: [...o.days, d] })); setOpen({ at: 'day', split: split.id, day: d.id });
          }}
          onDelete={() => { setSplits((list) => list.filter((x) => x.id !== split.id)); close(); }} />
      )}
      {open?.at === 'day' && split && day && (
        <DaySheet day={day} onClose={close} onBack={() => setOpen({ at: 'split', split: split.id })} openToday={openToday}
          onChange={(fn) => setSplit(split.id, (o) => ({ ...o, days: o.days.map((d) => (d.id === day.id ? fn(d) : d)) }))}
          onRemove={() => { setSplit(split.id, (o) => ({ ...o, days: o.days.filter((d) => d.id !== day.id) })); setOpen({ at: 'split', split: split.id }); }} />
      )}
    </ScrollView>
  );
}

/** Puts one lift on today, or into a split. */
function AddLift({ name, onSplit }: { name: string; onSplit: (d: SplitDay) => void }) {
  const { s, today, updateDay } = useStore();
  const hit = findMove(name)!, has = !!s.days[today]?.exercises.some((e) => e.name === hit.move.name), { sets, reps } = hit.move;
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <View style={{ flex: 1 }}><Button kind={has ? 'yellow' : 'main'} disabled={has} label={has ? 'In today' : 'Add to today'} onPress={() => updateDay(today, (d) => addToDay(s, d, `${hit.part.name} day`, [hit.move]))} /></View>
      <View style={{ flex: 1 }}><Button kind="quiet" label="Add to a split" onPress={() => onSplit({ id: uid(), name: `${hit.part.name} day`, parts: [], version: 0, moves: [{ name: hit.move.name, sets, reps }] })} /></View>
    </View>
  );
}

const DayRow = ({ day, onPress }: { day: SplitDay; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={`Open ${day.name || 'day'}`} onPress={onPress}
    style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: 1, borderColor: C.line }}>
    <View style={{ flex: 1 }}>
      <P bold>{day.name || 'Day'}</P>
      <P size={14} color={C.soft}>{partNames(day.parts) || 'Pick body parts'}</P>
    </View>
    <P size={14} color={C.soft}>{count(day.moves.length, 'exercise')}</P>
  </Pressable>
);

/** Puts a workout on today, tomorrow or any days of a month, and says so. */
function UseIt({ title, moves, openToday }: { title: string; moves: Planned[]; openToday: () => void }) {
  const { s, today, update, updateDay } = useStore();
  const on = (date: string) => moves.length > 0 && moves.every((m) => s.days[date]?.exercises.some((e) => e.name === m.name));
  const add = (date: string) => updateDay(date, (d) => addToDay(s, d, title, moves));
  const next = addDays(today, 1);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [said, setSaid] = useState('');
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {([[today, 'today'], [next, 'tomorrow']] as const).map(([date, name]) => (
          <View key={name} style={{ flex: 1 }}>
            <Button kind={on(date) ? 'yellow' : name === 'today' ? 'main' : 'quiet'} disabled={!moves.length || on(date)} label={on(date) ? `In ${name}` : `Add to ${name}`} onPress={() => add(date)} />
          </View>
        ))}
      </View>
      {!!said && <P bold>{said}</P>}
      {!picking ? <Button kind="quiet" disabled={!moves.length} label="Pick other days" onPress={() => { setPicking(true); setSaid(''); }} /> : (
        <>
          <P size={15} color={C.soft}>Tap every day you want this workout on. A dot means that day already has one, and this goes after it.</P>
          <Month start={today} cell={(d) => {
            const has = on(d), chosen = picked.includes(d);
            return {
              fill: has || chosen, dot: !!s.days[d]?.exercises.length, off: d < today || has,
              press: () => setPicked(chosen ? picked.filter((x) => x !== d) : [...picked, d]),
            };
          }} />
          <Button disabled={!picked.length} label={picked.length ? `Add to ${count(picked.length, 'day')}` : 'Pick a day'} onPress={() => {
            update((o) => ({ ...o, days: { ...o.days, ...Object.fromEntries(picked.map((d) => [d, addToDay(o, o.days[d] ?? emptyDay(), title, moves)])) } }));
            setSaid(`Added to ${picked.sort().map(short).join(', ')}.`); setPicked([]); setPicking(false);
          }} />
        </>
      )}
      {on(today) && <Button kind="quiet" label="Go to today's workout" onPress={openToday} />}
    </View>
  );
}

const short = (d: string) => dateOf(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
type Cell = { fill?: boolean; dot?: boolean; off?: boolean; label?: string; press?: () => void };
/** A month to tap or to look at, up to a year ahead. */
function Month({ start, onMonth, cell }: { start: string; onMonth?: (dates: string[]) => void; cell: (d: string) => Cell }) {
  const { today } = useStore();
  const [at, setAt] = useState(() => new Date(dateOf(start).getFullYear(), dateOf(start).getMonth(), 1, 12));
  const now = dateOf(today), ahead = (at.getFullYear() - now.getFullYear()) * 12 + at.getMonth() - now.getMonth();
  const move = (n: number) => {
    const next = new Date(at.getFullYear(), at.getMonth() + n, 1, 12);
    setAt(next); onMonth?.(datesOf(next));
  };
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1 }}><H size={22}>{at.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</H></View>
        <Turn label="Previous month" sign="‹" off={ahead <= 0} onPress={() => move(-1)} />
        <Turn label="Next month" sign="›" off={ahead >= 12} onPress={() => move(1)} />
      </View>
      <View style={{ flexDirection: 'row', marginTop: 8 }}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <Text key={i} style={{ flex: 1, textAlign: 'center', fontSize: 14, color: C.soft }}>{d}</Text>)}
      </View>
      {monthGrid(at.getFullYear(), at.getMonth()).map((week, w) => (
        <View key={w} style={{ flexDirection: 'row' }}>
          {week.map((d, i) => {
            if (!d) return <View key={i} style={{ flex: 1 }} />;
            const c = cell(d);
            return (
              <Pressable key={d} disabled={c.off || !c.press} accessibilityRole={c.press ? 'checkbox' : undefined} aria-checked={c.press ? !!c.fill : undefined} aria-disabled={c.off}
                accessibilityLabel={`${short(d)}${c.label ? `, ${c.label}` : ''}`} onPress={c.press} style={{ flex: 1, alignItems: 'center', paddingVertical: 3, minHeight: 56 }}>
                <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: c.fill ? C.main : 'transparent', borderWidth: d === today ? 2 : 0, borderColor: C.ink }}>
                  <Text style={{ fontSize: 16, fontWeight: '600', color: c.fill ? C.onMain : c.off ? '#a4abba' : C.ink }}>{dateOf(d).getDate()}</Text>
                </View>
                {c.label ? <Text numberOfLines={1} style={{ fontSize: 11, color: C.soft, maxWidth: '100%' }}>{c.label}</Text>
                  : <View style={{ width: 6, height: 6, borderRadius: 3, marginTop: 3, backgroundColor: c.dot ? C.ink : 'transparent' }} />}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
const datesOf = (d: Date) => monthGrid(d.getFullYear(), d.getMonth()).flat().filter((x): x is string => !!x);
const Turn = ({ label, sign, off, onPress }: { label: string; sign: string; off: boolean; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} aria-disabled={off} disabled={off} onPress={onPress}
    style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.fill, opacity: off ? 0.4 : 1, alignItems: 'center', justifyContent: 'center' }}>
    <Text style={{ fontSize: 26, lineHeight: 30, color: C.ink }}>{sign}</Text>
  </Pressable>
);

const Chip = ({ label, on, role, onPress }: { label: string; on: boolean; role: 'checkbox' | 'radio'; onPress: () => void }) => (
  <Pressable accessibilityRole={role} aria-checked={on} accessibilityLabel={label} onPress={onPress}
    style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 22, backgroundColor: on ? C.main : C.fill }}>
    <Text style={{ fontSize: 15, fontWeight: '600', color: on ? C.onMain : C.ink }}>{label}</Text>
  </Pressable>
);

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** Lays a split out over a whole month, and shows it before anything is saved. */
function MonthSheet({ first, onClose, openCalendar }: { first?: string; onClose: () => void; openCalendar: (date: string) => void }) {
  const { s, today, update } = useStore();
  // Made once, so the choices keep their ids while the sheet is open.
  const [choices] = useState<Split[]>(() => {
    const levels = levelsOf(s), how = styleOf(s);
    return [...s.splits.filter((x) => x.days.some((d) => d.moves.length)), ...TEMPLATES.map((t) => fromTemplate(t, levels, how))];
  });
  const [split, setSplit] = useState(() => choices.find((x) => x.id === first) ?? choices[0]);
  const [weekdays, setWeekdays] = useState(() => usualDays(split.days.length));
  // With under a week left, next month is the one worth planning.
  const [start] = useState(() => (addDays(today, 7).slice(0, 7) === today.slice(0, 7) ? today : addDays(today, 7)));
  const [dates, setDates] = useState(() => datesOf(dateOf(start)));
  const [saved, setSaved] = useState(false);
  const plan = useMemo(() => planMonth(s, split, dates, weekdays, today), [s, split, dates, weekdays, today]);
  const name = dateOf(dates[0]).toLocaleDateString('en-US', { month: 'long' });
  const names = new Map(plan.workouts.map((w) => [w.date, w.name]));
  const planned = removable(s, dates, today).length;
  const change = <T,>(set: (v: T) => void) => (v: T) => { set(v); setSaved(false); };
  return (
    <Sheet title="Plan a whole month" onClose={onClose}>
      <P size={14} color={C.soft} bold>Split</P>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {choices.map((x) => <Chip key={x.id} role="radio" label={x.name || 'My split'} on={x.id === split.id} onPress={() => { change(setSplit)(x); setWeekdays(usualDays(x.days.length)); }} />)}
      </View>
      <P size={14} color={C.soft} bold>Training days</P>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {WEEK.map((d, i) => <Chip key={d} role="checkbox" label={d} on={weekdays.includes(i)} onPress={() => change(setWeekdays)(weekdays.includes(i) ? weekdays.filter((x) => x !== i) : [...weekdays, i])} />)}
      </View>
      <Month start={start} onMonth={change(setDates)} cell={(d) => ({ fill: names.has(d), label: names.get(d), off: d < today, dot: !names.has(d) && !!s.days[d]?.exercises.length })} />
      <P>
        {weekdays.length ? `${count(plan.workouts.length, 'workout')} in ${name}. The other days are rest days.` : 'Pick at least one training day.'}
        {plan.kept ? ` ${count(plan.kept, 'day')} you already logged or planned ${plan.kept === 1 ? 'stays' : 'stay'} as ${plan.kept === 1 ? 'it is' : 'they are'}.` : ''}
      </P>
      <P size={15} color={C.soft}>Weights start from your logged bests and go up about 2.5% a week. Change any day later on Today.</P>
      {saved ? (
        <>
          <P bold>{name} is planned.</P>
          <Button label="See it on the calendar" onPress={() => openCalendar(plan.workouts[0]?.date ?? dates[0])} />
        </>
      ) : <Button disabled={!plan.workouts.length} label={planned ? `Replace my ${name} plan` : `Plan ${name}`} onPress={() => { update((o) => ({ ...o, days: { ...o.days, ...planMonth(o, split, dates, weekdays, today).days } })); setSaved(true); }} />}
      {planned > 0 && <Button kind="danger" label={`Remove my ${name} plan`} onPress={() => { update((o) => removePlan(o, dates, today)); setSaved(false); }} />}
    </Sheet>
  );
}

function MoveText({ move }: { move: Planned }) {
  const { s } = useStore();
  const w = suggestWeight(s, move), tip = tipFor(move);
  return (
    <View style={{ flex: 1, flexDirection: 'row', gap: 12 }}>
      {pictureOf(move.name) && <LiftPicture name={move.name} size={84} />}
      <View style={{ flex: 1 }}>
        <P bold>{move.name}</P>
        <P size={15}>{dose(move)}{w ? ` at about ${w} lb` : ''}</P>
        {!!tip && <P size={15} color={C.soft}>{tip}</P>}
      </View>
    </View>
  );
}

function PartWorkout({ part, level, onClose, onSplit, openToday }: {
  part: string; level: number | undefined; onClose: () => void; onSplit: (d: SplitDay) => void; openToday: () => void;
}) {
  const { s } = useStore();
  const [version, setVersion] = useState(0);
  const levels = levelsOf(s), how = styleOf(s), moves = generate([part], levels, version, how), name = partById(part)!.name;
  return (
    <Sheet title={`${name} workout`} onClose={onClose}>
      <P size={15} color={C.soft}>
        {level === undefined ? 'You have no level here yet, so this is a starter amount. Check off a few sets to tune it.' : `Built for your level: ${levelName(level)}.`}
        {' '}Do it twice a week, with a day or two between.
      </P>
      {moves.map((m) => <View key={m.name} style={{ flexDirection: 'row' }}><MoveText move={m} /></View>)}
      <Button kind="quiet" label="New version" onPress={() => setVersion(version + 1)} />
      <UseIt title={`${name} day`} moves={moves} openToday={openToday} />
      <Button kind="quiet" label="Add to a split" onPress={() => onSplit(newDay(name, [part], levels, version, how))} />
    </Sheet>
  );
}

function NewSplit({ onClose, onPick, make }: { onClose: () => void; onPick: (x: Split) => void; make: (t: (typeof TEMPLATES)[number]) => Split }) {
  return (
    <Sheet title="New split" onClose={onClose}>
      <Button label="Design my own" onPress={() => onPick({ id: uid(), name: 'My split', days: [] })} />
      <P color={C.soft}>Or start from one of these and change anything.</P>
      {TEMPLATES.map((t) => (
        <Pressable key={t.id} accessibilityRole="button" accessibilityLabel={t.name} onPress={() => onPick(make(t))}
          style={({ pressed }) => ({ backgroundColor: C.fill, opacity: pressed ? 0.75 : 1, borderRadius: 14, padding: 14 })}>
          <P size={18} bold>{t.name}</P>
          <P size={15} color={C.soft}>{t.about}</P>
        </Pressable>
      ))}
    </Sheet>
  );
}

function SplitSheet({ split, onClose, onDay, onName, onAdd, onMonth, onDelete }: {
  split: Split; onClose: () => void; onDay: (id: string) => void; onName: (n: string) => void; onAdd: () => void; onMonth: () => void; onDelete: () => void;
}) {
  const [sure, setSure] = useState(false);
  return (
    <Sheet title={split.name || 'My split'} onClose={onClose}>
      <Field label="Split name" value={split.name} onChangeText={onName} maxLength={60} />
      {!split.days.length && <P color={C.soft}>Add your first day, then pick the body parts to train on it.</P>}
      {split.days.length > 0 && (
        <View style={{ borderWidth: 1, borderTopWidth: 0, borderColor: C.line, borderRadius: 14 }}>
          {split.days.map((d) => <DayRow key={d.id} day={d} onPress={() => onDay(d.id)} />)}
        </View>
      )}
      <Button label="Add a day" onPress={onAdd} />
      {split.days.some((d) => d.moves.length) && <Button kind="yellow" label="Plan a month with this" onPress={onMonth} />}
      {sure ? (
        <>
          <P>Delete this split? Workouts you already logged stay.</P>
          <Button kind="danger" label="Yes, delete it" onPress={onDelete} />
        </>
      ) : <Button kind="danger" label="Delete split" onPress={() => setSure(true)} />}
    </Sheet>
  );
}

function DaySheet({ day, onClose, onBack, onChange, onRemove, openToday }: {
  day: SplitDay; onClose: () => void; onBack: () => void; onChange: (fn: (d: SplitDay) => SplitDay) => void; onRemove: () => void; openToday: () => void;
}) {
  const { s } = useStore();
  const levels = levelsOf(s), how = styleOf(s);
  const [adding, setAdding] = useState(false);
  const setMoves = (fn: (m: Planned[]) => Planned[]) => onChange((d) => ({ ...d, moves: fn(d.moves) }));
  return (
    <Sheet title={day.name || 'Day'} onClose={onClose}>
      <Field label="Day name" value={day.name} onChangeText={(name) => onChange((d) => ({ ...d, name }))} maxLength={60} />
      <View style={{ gap: 8 }}>
        <P size={14} color={C.soft} bold>Body parts</P>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {PARTS.map((x) => <Chip key={x.id} role="checkbox" label={x.name} on={day.parts.includes(x.id)} onPress={() => onChange((d) => togglePart(d, x.id, levels, how))} />)}
        </View>
      </View>
      {day.moves.map((m, i) => (
        <View key={m.name} style={{ borderTopWidth: 1, borderColor: C.line, paddingTop: 12, gap: 8 }}>
          <View style={{ flexDirection: 'row' }}><MoveText move={m} /></View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {!!m.part && <Button small kind="quiet" label="Swap" onPress={() => setMoves((list) => swap(list, i, how))} />}
            <Button small kind="danger" label="Remove" onPress={() => setMoves((list) => list.filter((_, j) => j !== i))} />
          </View>
        </View>
      ))}
      <LiftMenu label="Add a lift" taken={day.moves.map((m) => m.name.toLowerCase())} onPick={({ name, sets, reps }) => setMoves((list) => [...list, { name, sets, reps }])} />
      {adding
        ? <OwnMove taken={day.moves.map((m) => m.name.toLowerCase())} onAdd={(m) => { setMoves((list) => [...list, m]); setAdding(false); }} />
        : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            <Button kind="quiet" label="Add my own exercise" onPress={() => setAdding(true)} />
            {day.parts.length > 0 && <Button kind="quiet" label="New version" onPress={() => onChange((d) => rebuild(d, levels, d.version + 1, how))} />}
          </View>
        )}
      <UseIt title={day.name || 'Workout'} moves={day.moves} openToday={openToday} />
      <Button kind="quiet" label="Back to the split" onPress={onBack} />
      <Button kind="danger" label="Remove this day" onPress={onRemove} />
    </Sheet>
  );
}

function OwnMove({ taken, onAdd }: { taken: string[]; onAdd: (m: Planned) => void }) {
  const [name, setName] = useState('');
  const [sets, setSets] = useState('3');
  const [reps, setReps] = useState('10');
  const [error, setError] = useState('');
  const add = () => {
    const n = num(sets), r = num(reps);
    if (!name.trim()) return setError('Give the exercise a name.');
    if (taken.includes(name.trim().toLowerCase())) return setError('That exercise is already in this day.');
    if (!n || n > 20 || n % 1) return setError('Sets must be a whole number from 1 to 20.');
    if (!r || r % 1) return setError('Reps must be a whole number.');
    onAdd({ name: name.trim(), sets: n, reps: r });
  };
  return (
    <View style={{ gap: 12 }}>
      <Field label="Exercise" value={name} onChangeText={setName} placeholder="Machine chest press" maxLength={80} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Field label="Sets" value={sets} onChangeText={setSets} keyboardType="number-pad" />
        <Field label="Reps" value={reps} onChangeText={setReps} keyboardType="number-pad" />
      </View>
      {!!error && <P color={C.red} bold>{error}</P>}
      <Button label="Add exercise" onPress={add} />
    </View>
  );
}
