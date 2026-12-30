import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addDays, uid } from './logic';
import {
  addToDay, dose, fromTemplate, generate, levelsOf, newDay, partById, rebuild, swap, TEMPLATES, tipFor, togglePart,
  type Planned, type Split, type SplitDay,
} from './plan';
import { useStore } from './store';
import { levelName, PARTS, suggestWeight } from './strength';
import { Button, C, Field, H, num, P, Sheet } from './ui';

type Open =
  | { at: 'part'; part: string }
  | { at: 'new' }
  | { at: 'split'; split: string }
  | { at: 'day'; split: string; day: string }
  /** Choosing which split a generated workout goes into. */
  | { at: 'choose'; day: SplitDay };

const partNames = (ids: string[]) => ids.map((id) => partById(id)?.name).filter(Boolean).join(', ');
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

export function Lifts({ openToday }: { openToday: () => void }) {
  const { s, update } = useStore();
  const pad = useSafeAreaInsets();
  const [open, setOpen] = useState<Open | null>(null);
  const levels = levelsOf(s);
  const close = () => setOpen(null);
  const setSplits = (fn: (list: Split[]) => Split[]) => update((o) => ({ ...o, splits: fn(o.splits) }));
  const setSplit = (id: string, fn: (x: Split) => Split) => setSplits((list) => list.map((x) => (x.id === id ? fn(x) : x)));
  const split = open && 'split' in open ? s.splits.find((x) => x.id === open.split) : undefined;
  const day = open?.at === 'day' ? split?.days.find((d) => d.id === open.day) : undefined;

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={{ paddingTop: pad.top + 16, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}><H size={38}>Lifts</H></View>
        <Pressable accessibilityRole="button" accessibilityLabel="New split" onPress={() => setOpen({ at: 'new' })}
          style={({ pressed }) => ({ width: 52, height: 52, borderRadius: 26, backgroundColor: C.main, opacity: pressed ? 0.75 : 1, alignItems: 'center', justifyContent: 'center' })}>
          <Text style={{ fontSize: 32, lineHeight: 36, color: C.onMain }}>+</Text>
        </Pressable>
      </View>

      <View style={{ padding: 20, gap: 14 }}>
        <H>My splits</H>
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
        <NewSplit onClose={close} onPick={(x) => { setSplits((list) => [...list, x]); setOpen({ at: 'split', split: x.id }); }} make={(t) => fromTemplate(t, levels)} />
      )}
      {open?.at === 'split' && split && (
        <SplitSheet split={split} onClose={close} onDay={(id) => setOpen({ at: 'day', split: split.id, day: id })}
          onName={(name) => setSplit(split.id, (o) => ({ ...o, name }))}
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

/** Puts a workout on today or tomorrow, and says so. */
function UseIt({ title, moves, openToday }: { title: string; moves: Planned[]; openToday: () => void }) {
  const { s, today, updateDay } = useStore();
  const on = (date: string) => moves.length > 0 && moves.every((m) => s.days[date]?.exercises.some((e) => e.name === m.name));
  const add = (date: string) => updateDay(date, (d) => addToDay(s, d, title, moves));
  const next = addDays(today, 1);
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {([[today, 'today'], [next, 'tomorrow']] as const).map(([date, name]) => (
          <View key={name} style={{ flex: 1 }}>
            <Button kind={on(date) ? 'yellow' : name === 'today' ? 'main' : 'quiet'} disabled={!moves.length || on(date)} label={on(date) ? `In ${name}` : `Add to ${name}`} onPress={() => add(date)} />
          </View>
        ))}
      </View>
      {on(today) && <Button kind="quiet" label="Go to today's workout" onPress={openToday} />}
    </View>
  );
}

function MoveText({ move }: { move: Planned }) {
  const { s } = useStore();
  const w = suggestWeight(s, move), tip = tipFor(move);
  return (
    <View style={{ flex: 1 }}>
      <P bold>{move.name}</P>
      <P size={15}>{dose(move)}{w ? ` at about ${w} lb` : ''}</P>
      {!!tip && <P size={15} color={C.soft}>{tip}</P>}
    </View>
  );
}

function PartWorkout({ part, level, onClose, onSplit, openToday }: {
  part: string; level: number | undefined; onClose: () => void; onSplit: (d: SplitDay) => void; openToday: () => void;
}) {
  const { s } = useStore();
  const [version, setVersion] = useState(0);
  const levels = levelsOf(s), moves = generate([part], levels, version), name = partById(part)!.name;
  return (
    <Sheet title={`${name} workout`} onClose={onClose}>
      <P size={15} color={C.soft}>
        {level === undefined ? 'You have no level here yet, so this is a starter amount. Log a best on the Body tab to tune it.' : `Built for your level: ${levelName(level)}.`}
        {' '}Do it twice a week, with a day or two between.
      </P>
      {moves.map((m) => <View key={m.name} style={{ flexDirection: 'row' }}><MoveText move={m} /></View>)}
      <Button kind="quiet" label="New version" onPress={() => setVersion(version + 1)} />
      <UseIt title={`${name} day`} moves={moves} openToday={openToday} />
      <Button kind="quiet" label="Add to a split" onPress={() => onSplit(newDay(name, [part], levels, version))} />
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

function SplitSheet({ split, onClose, onDay, onName, onAdd, onDelete }: {
  split: Split; onClose: () => void; onDay: (id: string) => void; onName: (n: string) => void; onAdd: () => void; onDelete: () => void;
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
  const levels = levelsOf(s);
  const [adding, setAdding] = useState(false);
  const setMoves = (fn: (m: Planned[]) => Planned[]) => onChange((d) => ({ ...d, moves: fn(d.moves) }));
  return (
    <Sheet title={day.name || 'Day'} onClose={onClose}>
      <Field label="Day name" value={day.name} onChangeText={(name) => onChange((d) => ({ ...d, name }))} maxLength={60} />
      <View style={{ gap: 8 }}>
        <P size={14} color={C.soft} bold>Body parts</P>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {PARTS.map((x) => {
            const on = day.parts.includes(x.id);
            return (
              <Pressable key={x.id} accessibilityRole="checkbox" aria-checked={on} accessibilityLabel={x.name}
                onPress={() => onChange((d) => togglePart(d, x.id, levels))}
                style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 22, backgroundColor: on ? C.main : C.fill }}>
                <Text style={{ fontSize: 15, fontWeight: '600', color: on ? C.onMain : C.ink }}>{x.name}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      {day.moves.map((m, i) => (
        <View key={m.name} style={{ borderTopWidth: 1, borderColor: C.line, paddingTop: 12, gap: 8 }}>
          <View style={{ flexDirection: 'row' }}><MoveText move={m} /></View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {!!m.part && <Button small kind="quiet" label="Swap" onPress={() => setMoves((list) => swap(list, i))} />}
            <Button small kind="danger" label="Remove" onPress={() => setMoves((list) => list.filter((_, j) => j !== i))} />
          </View>
        </View>
      ))}
      {adding
        ? <OwnMove taken={day.moves.map((m) => m.name.toLowerCase())} onAdd={(m) => { setMoves((list) => [...list, m]); setAdding(false); }} />
        : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            <Button kind="quiet" label="Add my own exercise" onPress={() => setAdding(true)} />
            {day.parts.length > 0 && <Button kind="quiet" label="New version" onPress={() => onChange((d) => rebuild(d, levels, d.version + 1))} />}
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
