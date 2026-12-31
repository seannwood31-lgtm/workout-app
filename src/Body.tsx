import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import Figure, { type Slug } from 'react-native-body-highlighter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LiftPicture } from './LiftMenu';
import { Library } from './Library';
import { uid } from './logic';
import { logWeight } from './progress';
import { Progress } from './ProgressTab';
import { ownBests } from './seed';
import { useStore } from './store';
import { levelName, LEVELS, LIFTS, PARTS, partRating, suggestWeight, type Move, type Part, type PartRating, type SharedLevels } from './strength';
import { shades } from './themes';
import { Button, C, Choice, F, Field, H, num, P, shade, Sheet, WIDTH } from './ui';

const SHORT = ['Beginner', 'Novice', 'Interm.', 'Advanced', 'Elite'];
/** Drawn, but not something you train here. */
const PLAIN: Slug[] = ['head', 'neck', 'hands', 'feet', 'knees', 'ankles'];

/** The front and back figure, colored by level. */
export function BodyMap({ level, sex, onPart, side = 14 }: { level: (part: string) => number | undefined; sex: 'male' | 'female'; onPart?: (p: Part) => void; /** Space left on each side. */ side?: number }) {
  const { width } = useWindowDimensions();
  const plain = PLAIN.map((slug) => ({ slug, styles: { fill: '#eceef2', stroke: C.white, strokeWidth: 3 } }));
  const rated = PARTS.flatMap((x) => x.slugs.map((slug) => ({ slug: slug as Slug, styles: { fill: shade(level(x.id)), stroke: C.white, strokeWidth: 3 } })));
  const figure = {
    data: [...rated, ...plain], gender: sex, scale: (Math.min(width, WIDTH) - side * 2) / 400, border: '#9aa1b0', defaultFill: '#eceef2',
    ...(onPart ? { onBodyPartPress: (b: { slug?: string }) => { const hit = PARTS.find((x) => x.slugs.includes(b.slug ?? '')); if (hit) onPart(hit); } } : {}),
  } as const;
  return <View style={{ flexDirection: 'row', justifyContent: 'center' }}><Figure side="front" {...figure} /><Figure side="back" {...figure} /></View>;
}
const LevelKey = () => (
  <View style={{ flexDirection: 'row', gap: 3 }}>
    {LEVELS.map((l, i) => (
      <View key={l} style={{ flex: 1, gap: 4 }}>
        <View style={{ height: 12, backgroundColor: shades(C.main)[i], borderRadius: 3 }} />
        <Text numberOfLines={1} style={{ fontSize: 13, color: C.soft, textAlign: 'center' }}>{SHORT[i]}</Text>
      </View>
    ))}
  </View>
);
/** Someone's levels as their group sees them. */
export function SharedBody({ of: v }: { of: SharedLevels }) {
  const rated = PARTS.filter((x) => v.parts[x.id] !== undefined);
  return (
    <View style={{ gap: 12 }}>
      <BodyMap level={(id) => v.parts[id]} sex={v.figure} side={20} />
      <LevelKey />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {rated.map((x) => (
          <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.fill, borderRadius: 12, paddingHorizontal: 12, minHeight: 54, flexBasis: '47%', flexGrow: 1 }}>
            <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: shade(v.parts[x.id]) }} />
            <View style={{ flex: 1 }}><P bold size={15}>{x.name}</P><P size={14} color={C.soft}>{levelName(v.parts[x.id])}</P></View>
          </View>
        ))}
      </View>
    </View>
  );
}

export function Body() {
  const { s } = useStore();
  const pad = useSafeAreaInsets();
  const [open, setOpen] = useState<Part | null>(null);
  const [editing, setEditing] = useState(false);
  const [view, setView] = useState<'levels' | 'progress' | 'library'>('levels');
  const p = s.profile;
  const levels = new Map(PARTS.map((x) => [x.id, partRating(s, x)?.level]));

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={{ paddingTop: pad.top + 16, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <H size={38}>Your body</H>
          <P size={15} color={C.soft}>{p ? `${feet(p.heightIn)}, ${p.weightLb} lb${p.sample ? ' (sample)' : ''}` : 'Levels need your height and weight'}</P>
        </View>
        <Button small kind={p && !p.sample ? 'quiet' : 'main'} label={p && !p.sample ? 'Edit' : 'Enter yours'} onPress={() => setEditing(true)} />
      </View>

      <View style={{ paddingHorizontal: 20, marginTop: 14 }}>
        <Choice options={[['levels', 'Levels'], ['progress', 'Progress'], ['library', 'Exercises']]} value={view} onChange={setView} />
      </View>
      {view === 'progress' && <Progress />}
      {view === 'library' && <Library />}
      {view === 'levels' && (
        <>
          <View style={{ marginTop: 14 }}><BodyMap level={(id) => levels.get(id)} sex={p?.sex ?? 'male'} onPart={setOpen} /></View>
          <View style={{ paddingHorizontal: 20, marginTop: 10, gap: 6 }}>
            <LevelKey />
            <P size={14} color={C.soft}>Levels come from the sets you check off in your workouts. Tap a muscle to see which lifts count. Gray means none logged yet.</P>
          </View>

          <View style={{ backgroundColor: C.fill, marginTop: 18, padding: 20, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {PARTS.map((x) => {
              const l = levels.get(x.id);
              return (
                <Pressable key={x.id} accessibilityRole="button" onPress={() => setOpen(x)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.white, borderRadius: 12, paddingHorizontal: 12, minHeight: 56, flexBasis: '47%', flexGrow: 1 }}>
                  <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: shade(l) }} />
                  <View style={{ flex: 1 }}><P bold size={15}>{x.name}</P><P size={14} color={C.soft}>{l === undefined ? 'Not rated' : levelName(l)}</P></View>
                </Pressable>
              );
            })}
          </View>
        </>
      )}
      {open && <PartSheet part={open} onClose={() => setOpen(null)} onProfile={() => { setOpen(null); setEditing(true); }} />}
      {editing && <ProfileSheet onClose={() => setEditing(false)} />}
    </ScrollView>
  );
}
const feet = (inches: number) => `${Math.floor(inches / 12)}'${Math.round(inches % 12)}"`;

function PartSheet({ part, onClose, onProfile }: { part: Part; onClose: () => void; onProfile: () => void }) {
  const { s, today, updateDay } = useStore();
  const planned = s.days[today]?.exercises.map((e) => e.name) ?? [];
  const add = (mv: Move) => updateDay(today, (d) => ({
    ...d, plan: undefined, rest: false, finished: false, title: d.title || `${part.name} day`,
    exercises: [...d.exercises, {
      id: uid(), name: mv.name, kind: 'strength',
      sets: Array.from({ length: mv.sets }, () => ({ a: mv.reps, b: suggestWeight(s, mv), done: false })),
    }],
  }));
  return (
    <Sheet title={part.name} onClose={onClose}>
      {!s.profile && <Button label="Enter height and weight to see your level" onPress={onProfile} />}
      {s.profile && <PartLevel part={part} />}
      <H size={22}>Best exercises</H>
      {part.moves.slice(0, 3).map((mv) => {
        const w = suggestWeight(s, mv), on = planned.includes(mv.name);
        return (
          <View key={mv.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <LiftPicture name={mv.name} size={76} />
            <View style={{ flex: 1 }}>
              <P bold>{mv.name}</P>
              <P size={15}>{mv.reps === 1 ? `${mv.sets} rounds` : `${mv.sets} × ${mv.reps}`}{w ? ` at about ${w} lb` : ''}</P>
              <P size={15} color={C.soft}>{mv.tip}</P>
            </View>
            <Button small kind={on ? 'yellow' : 'quiet'} disabled={on} label={on ? 'In today' : 'Add to today'} onPress={() => add(mv)} />
          </View>
        );
      })}
    </Sheet>
  );
}

const say = (words: string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} or ${words.at(-1)}`);

/** The part's level and every lift behind it. */
function PartLevel({ part }: { part: Part }) {
  const { s } = useStore();
  const r = partRating(s, part);
  const [typing, setTyping] = useState(false);
  return (
    <>
      <View style={{ backgroundColor: C.fill, borderRadius: 16, padding: 16, gap: 12 }}>
        <H size={36}>{r ? levelName(r.level) : 'Not rated yet'}</H>
        {r ? (
          <>
            <View style={{ flexDirection: 'row', gap: 3 }}>
              {LEVELS.map((l, i) => (
                <View key={l} style={{ flex: 1, gap: 4 }}>
                  <View style={{ height: 14, borderRadius: 3, backgroundColor: '#d3d8e2', overflow: 'hidden' }}>
                    <View style={{ height: 14, width: `${Math.round(Math.max(0, Math.min(1, r.score + 1 - i)) * 100)}%`, backgroundColor: C.main }} />
                  </View>
                  <Text numberOfLines={1} style={{ fontSize: 13, letterSpacing: -0.3, textAlign: 'center', color: C.soft }}>{SHORT[i]}</Text>
                </View>
              ))}
            </View>
            <P size={15}>{r.level >= 0 ? `Stronger than about ${r.beats}% of lifters your size. ` : ''}{r.lifts.length > 1 ? `Averaged from ${r.lifts.length} lifts, and the big ones count more.` : 'Based on one lift so far. Log more for a truer level.'}</P>
          </>
        ) : <P size={15}>Check off sets in a workout and your level shows up here. You can use any weight and reps. {say(part.lifts.slice(0, 4).map((id) => LIFTS[id].name))} all count.</P>}
      </View>
      {r && (
        <View>
          <H size={22}>Lifts that count</H>
          {r.lifts.map((x) => <LiftRow key={x.id} r={x} />)}
        </View>
      )}
      {typing ? <PastSet part={part} onDone={() => setTyping(false)} /> : <Button small kind="quiet" label="Add a past set" onPress={() => setTyping(true)} />}
    </>
  );
}

/** One lift. Tapping it shows what each level takes. */
function LiftRow({ r }: { r: PartRating['lifts'][number] }) {
  const [open, setOpen] = useState(false);
  const { name, reps } = LIFTS[r.id], unit = reps ? 'reps' : 'lb';
  const set = r.best.weight ? `${r.best.weight} lb × ${r.best.reps}` : `${r.best.reps} reps`;
  return (
    <Pressable accessibilityRole="button" aria-expanded={open} accessibilityLabel={`${name}, ${levelName(r.level)}`} onPress={() => setOpen(!open)}
      style={{ paddingVertical: 12, gap: 10, borderBottomWidth: 1, borderColor: C.line }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <P bold>{name}</P>
          <P size={15} color={C.soft}>{r.workouts ? `Best set ${set}, from ${r.workouts === 1 ? '1 workout' : `your best ${r.workouts} workouts`}` : `${set}, typed in`}</P>
        </View>
        <P bold size={15}>{levelName(r.level)}</P>
      </View>
      {open && (
        <>
          <View style={{ flexDirection: 'row', gap: 3 }}>
            {r.targets.map((t, i) => (
              <View key={i} style={{ flex: 1, gap: 4 }}>
                <View style={{ height: 8, borderRadius: 3, backgroundColor: i <= r.level ? C.main : '#d3d8e2' }} />
                <Text style={{ fontFamily: F.big, fontSize: 19, textAlign: 'center', color: C.ink }}>{Math.ceil(t)}</Text>
                <Text numberOfLines={1} style={{ fontSize: 13, letterSpacing: -0.3, textAlign: 'center', color: C.soft }}>{SHORT[i]}</Text>
              </View>
            ))}
          </View>
          <P size={15}>{reps ? `Your sets are worth about ${r.max} reps at body weight.` : `Your sets point to about ${r.max} lb for one rep.`}{r.next ? ` ${Math.max(1, Math.ceil(r.next - r.max))} ${unit} more for ${LEVELS[r.level + 1]}.` : ''}</P>
        </>
      )}
    </Pressable>
  );
}

/** For people who lifted before they had the app. */
function PastSet({ part, onDone }: { part: Part; onDone: () => void }) {
  const { update } = useStore();
  const choices = part.lifts.filter((x) => !LIFTS[x].reps);
  const [id, setId] = useState(choices[0]);
  const [weight, setWeight] = useState('');
  const [reps, setReps] = useState('');
  const [error, setError] = useState('');
  const save = () => {
    const w = num(weight), n = num(reps);
    if (!w) return setError('Enter the weight you lifted.');
    if (!n || n % 1) return setError('Enter how many reps, as a whole number.');
    update((o) => ({ ...o, bests: { ...o.bests, [id]: { weight: w, reps: n } } }));
    onDone();
  };
  return (
    <View style={{ backgroundColor: C.fill, borderRadius: 16, padding: 16, gap: 12 }}>
      <P size={15}>Add a hard set you did before using the app. Your logged workouts replace it after three workouts of that lift. For dumbbells, enter the weight of one.</P>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {choices.map((x) => <Button key={x} small kind={x === id ? 'main' : 'light'} label={LIFTS[x].name} onPress={() => setId(x)} />)}
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Light><Field label="Weight (lb)" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" placeholder="185" /></Light>
        <Light><Field label="Reps" value={reps} onChangeText={setReps} keyboardType="number-pad" placeholder="5" /></Light>
      </View>
      {!!error && <P color={C.red} bold>{error}</P>}
      <Button label="Save set" onPress={save} />
    </View>
  );
}
const Light = ({ children }: { children: ReactNode }) => <View style={{ flex: 1, backgroundColor: C.white, borderRadius: 12, padding: 8 }}>{children}</View>;

function ProfileSheet({ onClose }: { onClose: () => void }) {
  const { s, today, update } = useStore();
  const p = s.profile && !s.profile.sample ? s.profile : null;
  const [sex, setSex] = useState<'male' | 'female'>(p?.sex ?? s.profile?.sex ?? 'male');
  const [ft, setFt] = useState(p ? String(Math.floor(p.heightIn / 12)) : '');
  const [inch, setInch] = useState(p ? String(p.heightIn % 12) : '');
  const [lb, setLb] = useState(p ? String(p.weightLb) : '');
  const [error, setError] = useState('');
  const save = () => {
    const f = num(ft), i = inch.trim() ? num(inch) : 0, w = num(lb);
    if (!f || i === null || i >= 12 || f * 12 + i < 48 || f * 12 + i > 90) return setError('Check your height, for example 5 ft 10 in.');
    if (!w || w < 70 || w > 600) return setError('Check your weight. It should be in pounds.');
    update((o) => logWeight({ ...o, bests: ownBests(o), profile: { sex, heightIn: f * 12 + i, weightLb: w } }, today, w));
    onClose();
  };
  return (
    <Sheet title="Height and weight" onClose={onClose}>
      <P size={15} color={C.soft}>Your levels are set for your size. Heavier lifters need more weight for each level. At the same weight, taller lifters need a little less.</P>
      <View style={{ gap: 6 }}>
        <P size={14} color={C.soft} bold>Compare me with</P>
        <Choice options={[['male', 'Men'], ['female', 'Women']]} value={sex} onChange={setSex} />
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Field label="Feet" value={ft} onChangeText={setFt} keyboardType="number-pad" placeholder="5" />
        <Field label="Inches" value={inch} onChangeText={setInch} keyboardType="decimal-pad" placeholder="10" />
        <Field label="Weight (lb)" value={lb} onChangeText={setLb} keyboardType="decimal-pad" placeholder="180" />
      </View>
      {!!error && <P color={C.red} bold>{error}</P>}
      <Button label="Save" onPress={save} />
      <P size={14} color={C.soft}>Levels are estimates based on Strength Level's published averages, not medical advice.</P>
    </Sheet>
  );
}
