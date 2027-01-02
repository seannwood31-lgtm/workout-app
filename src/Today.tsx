import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DEMO } from './config';
import { Devotion } from './Devotion';
import {
  addDays, copyExercises, dateOf, dayScore, emptyDay, endGoal, goalScore, goalsOn, JOURNAL, ME, missingHabits, pastWorkouts, progressOf, setAmount, streak,
  summary, tickSet, uid, weekOf, workoutMinutes, type Exercise, type Kind, type SetRow,
} from './logic';
import { FoodLog } from './FoodLog';
import { findMove } from './liftList';
import { LiftCard, LiftMenu } from './LiftMenu';
import { useStore } from './store';
import { suggestWeight } from './strength';
import { THEMES, type ThemeId } from './themes';
import { greeting, lineFor } from './verses';
import { Button, C, Choice, F, Field, H, num, P, Plate, Sheet, Tick } from './ui';

const long = (k: string) => dateOf(k).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

export function Today({ date, setDate }: { date: string; setDate: (d: string) => void }) {
  const { s, today, me, updateDay } = useStore();
  const pad = useSafeAreaInsets();
  const [editing, setEditing] = useState<Exercise | 'new' | null>(null);
  const [sheet, setSheet] = useState<'goals' | 'repeat' | 'colors' | null>(null);
  const day = s.days[date] ?? emptyDay();
  const goals = goalsOn(s, date);
  const score = goalScore(s, date);
  const points = dayScore(s, date);
  const who = DEMO ? s.members.find((m) => m.id === ME)?.name : me?.name;
  const run = streak(s, today);
  const future = date > today;
  const past = pastWorkouts(s, date);
  const openSets = day.exercises.flatMap((e) => e.sets).filter((x) => !x.done).length;
  const name = date === today ? 'Today' : date === addDays(today, 1) ? 'Tomorrow' : date === addDays(today, -1) ? 'Yesterday' : long(date);

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={{ backgroundColor: C.head, paddingTop: pad.top + 16, paddingBottom: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, gap: 12 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ fontFamily: F.big, fontSize: 18, color: C.accent }}>S&J Fitness</Text>
            {date === today && <P color={C.onHead} bold>{greeting(new Date().getHours())}{who ? `, ${who.split(' ')[0]}` : ''}</P>}
            <H color={C.onHead} size={42}>{name}</H>
            <P color={C.headPale}>
              {future ? 'Plan ahead' : score.total === 0 ? 'No goals set for this day' : `${score.met} of ${score.total} goals met`}
              {run > 1 ? `. ${run}-day streak` : ''}
            </P>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Change colors" onPress={() => setSheet('colors')}
            style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.headTrack, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 }}>
            {[C.onHead, C.accent, C.headPale].map((x, i) => <View key={i} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: x }} />)}
          </Pressable>
          <View accessibilityLabel={`Discipline Score ${points ?? 0} out of 100`} style={{ alignItems: 'center', gap: 4 }}>
            <Plate size={88} part={(points ?? 0) / 100} label={String(points ?? 0)}
              ink={C.onHead} track={C.headTrack} color={C.accent} fullInk={C.onAccent} />
            <Text style={{ fontSize: 12, color: C.headPale }}>Discipline Score</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 18, paddingHorizontal: 8 }}>
          <Week label="Previous week" sign="‹" onPress={() => setDate(addDays(date, -7))} />
          {weekOf(date).map((d) => {
            const on = d === date, g = goalScore(s, d);
            return (
              <Pressable key={d} accessibilityRole="button" accessibilityLabel={long(d)} aria-selected={on} onPress={() => setDate(d)}
                style={{ flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 12, backgroundColor: on ? C.white : 'transparent' }}>
                <Text style={{ fontSize: 13, color: on ? C.ink : C.headPale }}>{dateOf(d).toLocaleDateString('en-US', { weekday: 'narrow' })}</Text>
                <Text style={{ fontFamily: F.big, fontSize: 22, color: on ? C.ink : C.onHead }}>{dateOf(d).getDate()}</Text>
                <View style={{ width: 7, height: 7, borderRadius: 4, marginTop: 2, backgroundColor: g.all ? C.accent : 'transparent', borderWidth: g.all && on ? 1 : 0, borderColor: C.ink }} />
              </Pressable>
            );
          })}
          <Week label="Next week" sign="›" onPress={() => setDate(addDays(date, 7))} />
        </View>
      </View>

      {score.all && (
        <View style={{ backgroundColor: C.accent, paddingVertical: 14, paddingHorizontal: 20 }}>
          <H color={C.onAccent}>Perfect Day</H><P color={C.onAccent}>You met every goal.</P>
        </View>
      )}
      <Devotion date={date} line={date === today ? lineFor(date, s.about?.blocker) : ''} />

      <View style={{ padding: 20, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}><H>{day.rest ? 'Rest day' : day.title || 'Workout'}</H>
            {!day.rest && day.exercises.length > 0 && <P size={15} color={C.soft}>{day.exercises.length} {day.exercises.length === 1 ? 'exercise' : 'exercises'}, about {workoutMinutes(day.exercises)} min</P>}
          </View>
          {!day.exercises.length && (
            <Button small kind="quiet" label={day.rest ? 'Plan a workout' : 'Make it a rest day'}
              onPress={() => updateDay(date, (d) => ({ ...d, plan: undefined, rest: !d.rest, finished: false }))} />
          )}
        </View>
        {day.rest ? <P color={C.soft}>No workout needed. Your other goals still count.</P> : (
          <>
            {!day.exercises.length && <P color={C.soft}>{future ? 'Nothing planned yet.' : 'Nothing logged yet.'} Add an exercise, or repeat a past workout.</P>}
            {day.exercises.map((e) => (
              <View key={e.id} style={{ borderTopWidth: 1, borderColor: C.line, paddingTop: 12, gap: 10 }}>
                <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${e.name}`} onPress={() => setEditing(e)}
                  style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44 }}>
                  <View style={{ flex: 1 }}><P size={18} bold>{e.name}</P><P size={15} color={C.soft}>{summary(e)}</P></View>
                  <P size={15} color={C.link} bold>Edit</P>
                </Pressable>
                {future ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {e.sets.map((x, i) => (
                      <View key={i} style={{ minWidth: 68, height: 50, borderRadius: 12, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: C.fill }}>
                        <Text style={{ fontFamily: F.big, fontSize: 21, color: C.ink }}>{e.kind === 'cardio' ? `${x.a} min` : x.b ? `${x.a} × ${x.b}` : `${x.a}`}</Text>
                      </View>
                    ))}
                  </View>
                ) : (
                  <View style={{ gap: 8 }}>
                    {e.sets.map((x, i) => (
                      <SetLine key={i} e={e} x={x} i={i} onTick={() => updateDay(date, (d) => tickSet(d, e.id, i))} onAmount={(a) => updateDay(date, (d) => setAmount(d, e.id, i, a))} />
                    ))}
                  </View>
                )}
              </View>
            ))}
            <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
              <Button kind="quiet" label="Add exercise" onPress={() => setEditing('new')} />
              {!day.exercises.length && past.length > 0 && <Button kind="quiet" label="Repeat a workout" onPress={() => setSheet('repeat')} />}
            </View>
            {day.exercises.length > 0 && (
              <Field label="Workout name" value={day.title} placeholder="Push day" onChangeText={(title) => updateDay(date, (d) => ({ ...d, plan: undefined, title }))} />
            )}
            {day.exercises.length > 0 && !future && (
              <Button kind={day.finished ? 'yellow' : 'main'}
                label={day.finished ? 'Workout finished. Tap to reopen' : openSets ? `Finish workout with ${openSets} ${openSets === 1 ? 'set' : 'sets'} left` : 'Finish workout'}
                onPress={() => updateDay(date, (d) => ({ ...d, finished: !d.finished }))} />
            )}
          </>
        )}
      </View>

      <View style={{ backgroundColor: C.fill, padding: 20, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}><H>Daily discipline</H></View>
          <Button small kind="main" label="Change goals" onPress={() => setSheet('goals')} />
        </View>
        {goals.map((g) => {
          const v = progressOf(day, g), met = v >= g.target;
          const move = (n: number) => updateDay(date, (d) => ({ ...d, progress: { ...d.progress, [g.id]: Math.max(0, (d.progress[g.id] ?? 0) + n) } }));
          // One tap habits. The workout and food logging tick themselves.
          if (g.target === 1 && !g.unit) {
            const auto = g.workout || g.kind === 'food';
            return (
              <Pressable key={g.id} disabled={auto || future} accessibilityRole="checkbox" aria-checked={met} aria-disabled={auto || future} accessibilityLabel={g.name}
                onPress={() => move(met ? -v : 1)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 }}>
                <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: met ? C.main : C.white, borderWidth: met ? 0 : 2, borderColor: '#d3d8e2' }}>{met && <Tick />}</View>
                <View style={{ flex: 1 }}>
                  <P bold>{g.name}</P>
                  {auto && !met && <P size={15} color={C.soft}>{g.workout ? 'Finish the workout above' : 'Ticks when you log food below'}</P>}
                </View>
              </Pressable>
            );
          }
          return (
            <View key={g.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 }}>
              <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ position: 'absolute' }}><Plate size={40} part={v / g.target} track="#d3d8e2" /></View>
                {met && <Tick />}
              </View>
              <View style={{ flex: 1 }}>
                <P bold>{g.name}</P>
                <P size={15} color={C.soft}>{`${v.toLocaleString('en-US')} of ${g.target.toLocaleString('en-US')} ${g.unit}`}</P>
              </View>
              {!future && (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Step label={`Less: ${g.name}`} sign="−" onPress={() => move(-g.step)} />
                  <Step label={`More: ${g.name}`} sign="+" onPress={() => move(g.step)} />
                </View>
              )}
            </View>
          );
        })}
        {!goals.length && <P color={C.soft}>No goals for this day. Add one with Change goals.</P>}
      </View>

      {!future && <FoodLog date={date} />}

      <View style={{ padding: 20, backgroundColor: C.fill }}>
        <Field multiline label="Notes" value={day.note} placeholder="How did it go?" onChangeText={(note) => updateDay(date, (d) => ({ ...d, note }))} />
      </View>

      {editing && (
        <ExerciseSheet exercise={editing === 'new' ? null : editing} onClose={() => setEditing(null)}
          onSave={(e) => {
            updateDay(date, (d) => {
              const has = d.exercises.some((x) => x.id === e.id);
              return { ...d, plan: undefined, rest: false, finished: has && d.finished && e.sets.every((x) => x.done), exercises: has ? d.exercises.map((x) => (x.id === e.id ? e : x)) : [...d.exercises, e] };
            });
            setEditing(null);
          }}
          onRemove={(id) => {
            updateDay(date, (d) => {
              const exercises = d.exercises.filter((x) => x.id !== id);
              return { ...d, plan: undefined, exercises, finished: d.finished && exercises.length > 0 };
            });
            setEditing(null);
          }} />
      )}
      {sheet === 'colors' && <Colors onClose={() => setSheet(null)} />}
      {sheet === 'goals' && <Goals onClose={() => setSheet(null)} />}
      {sheet === 'repeat' && (
        <Sheet title="Repeat a workout" onClose={() => setSheet(null)}>
          {past.slice(0, 8).map((w) => (
            <Pressable key={w.date} accessibilityRole="button" style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: C.line }}
              onPress={() => {
                updateDay(date, (d) => ({ ...d, plan: undefined, rest: false, title: w.day.title, exercises: copyExercises(w.day.exercises) }));
                setSheet(null);
              }}>
              <P size={18} bold>{w.day.title}</P>
              <P size={15} color={C.soft}>{w.day.exercises.map((e) => e.name).join(', ')}. Last done {long(w.date)}.</P>
            </Pressable>
          ))}
        </Sheet>
      )}
    </ScrollView>
  );
}

const Week = ({ label, sign, onPress }: { label: string; sign: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ width: 30, height: 60, alignItems: 'center', justifyContent: 'center' }}>
    <Text style={{ color: C.onHead, fontSize: 28 }}>{sign}</Text>
  </Pressable>
);
const Step = ({ label, sign, onPress }: { label: string; sign: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={({ pressed }) => ({ width: 46, height: 46, borderRadius: 23, backgroundColor: C.white, opacity: pressed ? 0.6 : 1, alignItems: 'center', justifyContent: 'center' })}>
    <Text style={{ fontSize: 24, lineHeight: 28, color: C.ink }}>{sign}</Text>
  </Pressable>
);

/** One set: change what you really did, then check it off. */
function SetLine({ e, x, i, onTick, onAmount }: { e: Exercise; x: SetRow; i: number; onTick: () => void; onAmount: (a: number) => void }) {
  // What is being typed. An empty or odd entry goes back to the last good number.
  const [draft, setDraft] = useState<string | null>(null);
  const cardio = e.kind === 'cardio', unit = cardio ? 'min' : findMove(e.name)?.move.reps === 1 ? (x.a === 1 ? 'round' : 'rounds') : x.a === 1 ? 'rep' : 'reps';
  const where = `${e.name} set ${i + 1}`, what = cardio ? 'minutes' : 'reps';
  const type = (t: string) => { setDraft(t); const n = num(t); if (n && n < 1000 && (cardio || n % 1 === 0)) onAmount(n); };
  const step = (by: number) => { setDraft(null); onAmount(Math.min(999, Math.max(1, x.a + by))); };
  const side = (by: number) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${by < 0 ? 'Fewer' : 'More'} ${what}: ${where}`} onPress={() => step(by)}
      style={({ pressed }) => ({ width: 44, height: 50, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.5 : 1 })}>
      <Text style={{ fontSize: 24, lineHeight: 28, color: C.ink }}>{by < 0 ? '−' : '+'}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: 12, backgroundColor: C.fill }}>
        {side(-1)}
        <TextInput accessibilityLabel={`${what === 'reps' ? 'Reps' : 'Minutes'} done: ${where}`} value={draft ?? String(x.a)} onChangeText={type} onBlur={() => setDraft(null)}
          selectTextOnFocus keyboardType={cardio ? 'decimal-pad' : 'number-pad'} maxLength={5}
          style={{ width: 50, height: 40, borderRadius: 8, backgroundColor: C.white, textAlign: 'center', fontFamily: F.big, fontSize: 21, color: C.ink }} />
        {side(1)}
      </View>
      <View style={{ flex: 1 }}><P size={15} color={C.soft}>{unit}{x.b ? (cardio ? `, ${x.b} mi` : ` at ${x.b} lb`) : ''}</P></View>
      <Pressable accessibilityRole="checkbox" aria-checked={x.done} accessibilityLabel={where} onPress={onTick}
        style={{ width: 60, height: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: x.done ? C.main : C.white, borderWidth: 2, borderColor: x.done ? C.main : C.soft }}>
        {x.done && <Tick />}
      </Pressable>
    </View>
  );
}

function ExerciseSheet({ exercise, onClose, onSave, onRemove }: {
  exercise: Exercise | null; onClose: () => void; onSave: (e: Exercise) => void; onRemove: (id: string) => void;
}) {
  const { s } = useStore();
  const first = exercise?.sets[0];
  const [name, setName] = useState(exercise?.name ?? '');
  const [kind, setKind] = useState<Kind>(exercise?.kind ?? 'strength');
  const [count, setCount] = useState(String(exercise?.sets.length ?? 3));
  const [a, setA] = useState(String(first?.a ?? ''));
  const [b, setB] = useState(first?.b ? String(first.b) : '');
  const [error, setError] = useState('');
  const save = () => {
    const n = kind === 'cardio' ? 1 : num(count), av = num(a), bv = b.trim() ? num(b) : 0;
    if (!name.trim()) return setError('Give the exercise a name.');
    if (!n || n > 20 || n % 1) return setError('Sets must be a whole number from 1 to 20.');
    if (!av) return setError(kind === 'cardio' ? 'Enter how many minutes.' : 'Enter how many reps.');
    if (bv === null) return setError(kind === 'cardio' ? 'Miles must be a number.' : 'Weight must be a number.');
    onSave({
      id: exercise?.id ?? uid(), name: name.trim(), kind,
      // Reps left alone here keep what was done on each set.
      sets: Array.from({ length: n }, (_, i) => ({ a: a === String(first?.a) && kind === exercise?.kind ? exercise.sets[i]?.a ?? av : av, b: bv, done: exercise?.sets[i]?.done ?? false })),
    });
  };
  return (
    <Sheet title={exercise ? 'Edit exercise' : 'Add exercise'} onClose={onClose}>
      <Choice options={[['strength', 'Strength'], ['cardio', 'Cardio']]} value={kind} onChange={setKind} />
      {kind === 'strength' && !exercise && (
        <LiftMenu onPick={(m) => {
          const w = suggestWeight(s, m);
          setName(m.name); setCount(String(m.sets)); setA(String(m.reps)); setB(w ? String(w) : ''); setError('');
        }} />
      )}
      {kind === 'strength' && <LiftCard name={name} />}
      <Field label="Exercise" value={name} onChangeText={setName} placeholder={kind === 'cardio' ? 'Run' : 'Bench press'} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {kind === 'strength' && <Field label="Sets" value={count} onChangeText={setCount} keyboardType="number-pad" />}
        <Field label={kind === 'cardio' ? 'Minutes' : 'Reps'} value={a} onChangeText={setA} keyboardType="decimal-pad" />
        <Field label={kind === 'cardio' ? 'Miles' : 'Weight (lb)'} value={b} onChangeText={setB} keyboardType="decimal-pad" placeholder="Optional" />
      </View>
      {!!error && <P color={C.red} bold>{error}</P>}
      <Button label={exercise ? 'Save' : 'Add to workout'} onPress={save} />
      {exercise && <Button kind="danger" label="Remove exercise" onPress={() => onRemove(exercise.id)} />}
    </Sheet>
  );
}

function Colors({ onClose }: { onClose: () => void }) {
  const { theme, setTheme } = useStore();
  return (
    <Sheet title="App colors" onClose={onClose}>
      {(Object.keys(THEMES) as ThemeId[]).map((id) => {
        const t = THEMES[id], on = id === theme;
        return (
          <Pressable key={id} accessibilityRole="radio" aria-checked={on} accessibilityLabel={t.name} onPress={() => setTheme(id)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, borderRadius: 14, padding: 10, borderWidth: 2, borderColor: on ? C.ink : C.line }}>
            <View style={{ flexDirection: 'row', borderRadius: 8, overflow: 'hidden' }}>
              {[t.head, t.main, t.accent].map((x, i) => <View key={i} style={{ width: 30, height: 38, backgroundColor: x }} />)}
            </View>
            <View style={{ flex: 1 }}><P size={18} bold>{t.name}</P></View>
            {on && <Tick color={C.ink} size={22} />}
          </Pressable>
        );
      })}
    </Sheet>
  );
}

function Goals({ onClose }: { onClose: () => void }) {
  const { s, today, update } = useStore();
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [unit, setUnit] = useState('');
  const [error, setError] = useState('');
  const active = s.goals.filter((g) => !g.until || g.until >= today);
  const add = () => {
    const t = num(target);
    if (!name.trim()) return setError('Give the goal a name.');
    if (!t) return setError('Enter a daily target above zero.');
    // Big targets move in tenths, so 8,000 steps doesn't take 8,000 taps.
    const step = t >= 20 ? Math.max(1, Math.round(t / 10)) : t < 1 ? t : 1;
    update((o) => ({ ...o, goals: [...o.goals, { id: uid(), name: name.trim(), target: t, unit: unit.trim(), step, from: today }] }));
    setName(''); setTarget(''); setUnit(''); setError('');
  };
  return (
    <Sheet title="Daily goals" onClose={onClose}>
      <P color={C.soft}>Changes start today. Past days keep the goals they had.{DEMO ? '' : ' Your group sees how many you finish, never what they are.'}</P>
      {active.map((g) => (
        <View key={g.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <P bold>{g.name}</P>
            <P size={15} color={C.soft}>{g.workout ? 'Skipped on rest days' : g.kind === 'scripture' ? 'Removing it hides the daily Gospel' : g.kind === 'food' ? 'Ticks when you log food' : g.target === 1 && !g.unit ? 'Once a day' : `${g.target.toLocaleString('en-US')} ${g.unit} a day`}</P>
          </View>
          <Button small kind="danger" label="Remove" onPress={() => update((o) => ({ ...o, goals: endGoal(o.goals, g.id, today) }))} />
        </View>
      ))}
      {[...missingHabits(s.goals, today), ...(active.some((g) => g.kind === 'journal') ? [] : [JOURNAL])].map((h) => (
        <Button key={h.name} kind="quiet" label={`Add "${h.name}"`} onPress={() => update((o) => ({ ...o, goals: [...o.goals, { ...h, id: uid(), from: today }] }))} />
      ))}
      <H size={22}>Add a goal</H>
      <Field label="Goal" value={name} onChangeText={setName} placeholder="Eat protein" />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Field label="Daily target" value={target} onChangeText={setTarget} placeholder="150" keyboardType="decimal-pad" />
        <Field label="Unit" value={unit} onChangeText={setUnit} placeholder="grams" autoCapitalize="none" />
      </View>
      {!!error && <P color={C.red} bold>{error}</P>}
      <Button label="Add goal" onPress={add} />
      {!DEMO && <Button kind="quiet" label="Answer the setup questions" onPress={() => { onClose(); update((o) => ({ ...o, about: { ...o.about, at: undefined, done: undefined, habits: undefined, again: true } })); }} />}
    </Sheet>
  );
}
