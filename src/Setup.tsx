import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { rpc } from './cloud';
import { APP_URL } from './config';
import { ageOn, birthOf, finishSetup, habitsOn, lightest, MIN_AGE, setBody, stepsFor, suggestedHabits, type About, type Step } from './onboarding';
import { useStore } from './store';
import { inviteCode } from './sync';
import { Button, C, Choice, Field, H, num, P, WIDTH } from './ui';
import { Problem, useAction } from './useAction';
import { Night, NIGHT, PALE, Paper, useNight, White } from './Welcome';

type Options = [string, string][];
type Ask = { title: string; why: string; key: keyof About; options: Options; many?: true };
/** The questions with a list of answers. why says what the answer changes. */
const ASK: Partial<Record<Step, Ask>> = {
  goal: { title: 'What is your primary goal?', why: 'Sets your calorie and protein targets, and the habits we suggest.', key: 'goal', options: [
    ['muscle', 'Build muscle'], ['fat', 'Lose body fat'], ['discipline', 'Build discipline'], ['faith', 'Improve my faith'], ['health', 'Become healthier'], ['all', 'All of the above']] },
  level: { title: 'What is your fitness experience?', why: 'Sets how much work your first plan has. Your logged lifts take over from there.', key: 'level', options: [['0', 'Beginner'], ['2', 'Intermediate'], ['3', 'Advanced']] },
  days: { title: 'How often do you want to train?', why: 'Picks your workout split and training days.', key: 'days', options: [['3', '2–3 days a week'], ['4', '4 days a week'], ['5', '5 days a week'], ['6', '6 days a week']] },
  place: { title: 'Where do you work out?', why: 'You only get exercises you have the equipment for.', key: 'place', options: [['gym', 'Commercial gym'], ['home', 'Home gym'], ['none', 'At home without equipment']] },
  improve: { title: 'What do you want to improve?', why: 'Pick any. Strength means heavier sets, endurance means more reps, and appearance adds sets for single muscles.', key: 'improve', many: true, options: [
    ['strength', 'Strength'], ['looks', 'Physical appearance'], ['endurance', 'Endurance'], ['steady', 'Consistency'], ['mind', 'Mental well-being']] },
  faith: { title: 'Would you like to incorporate faith into your daily routine?', why: 'Yes adds a daily Bible verse and prayer to your day. You can change this any time.', key: 'faith', options: [['yes', 'Yes'], ['later', 'Maybe later'], ['no', 'No']] },
  scripture: { title: 'How often do you read Scripture?', why: 'Regular readers get a link to the whole chapter with each verse.', key: 'scripture', options: [['daily', 'Daily'], ['weekly', 'Weekly'], ['sometimes', 'Occasionally'], ['never', 'Never']] },
  strengthen: { title: 'What do you want to strengthen?', why: 'Pick any. We use it to choose your verses, journal question and habits.', key: 'strengthen', many: true, options: [['faith', 'Faith'], ['prayer', 'Prayer'], ['discipline', 'Discipline'], ['gratitude', 'Gratitude']] },
  habits: { title: 'What daily habits would you like to build?', why: 'These become your daily checklist. We picked some from your answers.', key: 'habits', many: true, options: [
    ['prayer', 'Prayer'], ['scripture', 'Bible reading'], ['water', 'Hydration'], ['exercise', 'Exercise'], ['journal', 'Journaling']] },
  blocker: { title: 'What holds you back the most?', why: 'Time gives you shorter workouts. Every answer changes the daily line on Today.', key: 'blocker', options: [['motivation', 'Motivation'], ['time', 'Time'], ['consistency', 'Consistency'], ['accountability', 'Accountability']] },
  remind: { title: 'When should we remind you?', why: 'At the end you can add a daily reminder to your phone\'s calendar for that time.', key: 'remind', options: [['morning', 'Morning'], ['afternoon', 'Afternoon'], ['evening', 'Evening']] },
};
const NUMBERS = ['level', 'days'];

/** One question at a time. Answers are saved as they go, so closing the app doesn't lose them. */
export function Setup({ onDone }: { onDone: (tab: 'today' | 'group') => void }) {
  const { s, today, update, group } = useStore();
  const a = s.about ?? {}, steps = stepsFor(a, !!group);
  // Joining a group takes that question away, so whoever was on it is done.
  const at = steps.includes(a.at as Step) ? (a.at as Step) : a.at === 'group' ? 'finish' : steps[0], i = steps.indexOf(at);
  const save = (more: Partial<About>) => update((o) => ({ ...o, about: { ...o.about, ...more } }));
  const move = (n: number, more: Partial<About> = {}) => {
    const list = stepsFor({ ...a, ...more }, !!group);
    save({ ...more, at: list[Math.max(0, list.indexOf(at) + n)] ?? 'finish' });
  };
  const frame = { part: i / (steps.length - 1), onBack: i > 0 ? () => move(-1) : a.again ? () => save({ done: today, at: undefined, again: undefined }) : undefined };
  const props = { frame, next: (more?: Partial<About>) => move(1, more) };
  const ask = ASK[at];
  if (ask) return <Question key={at} ask={ask} {...props} />;
  if (at === 'name') return <Name {...props} />;
  if (at === 'birth') return <Birth {...props} />;
  if (at === 'body') return <BodySize {...props} />;
  if (at === 'group') return <GroupStep {...props} />;
  return <Finish onBack={() => move(-1)} onDone={(plan) => { onDone('today'); update((o) => finishSetup(o, today, plan)); }} />;
}
type StepProps = { frame: { part: number; onBack?: () => void }; next: (more?: Partial<About>) => void };

function Option({ label, on, many, onPress }: { label: string; on: boolean; many?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole={many ? 'checkbox' : 'radio'} aria-checked={on} accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 58, borderRadius: 14, paddingHorizontal: 16, borderWidth: 2, borderColor: on ? NIGHT : C.line, backgroundColor: on ? '#f4f4f5' : C.bg, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ width: 24, height: 24, borderRadius: many ? 7 : 12, borderWidth: on ? 0 : 2, borderColor: '#b9bdc7', backgroundColor: on ? NIGHT : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
        {on && <Svg width={14} height={14} viewBox="0 0 20 20"><Path d="M4 10.5l4 4 8-9" stroke="#fff" strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>}
      </View>
      <View style={{ flex: 1 }}><P bold size={17}>{label}</P></View>
    </Pressable>
  );
}

function Question({ ask, frame, next }: StepProps & { ask: Ask }) {
  const { s, today } = useStore();
  const a = s.about ?? {};
  const [picked, setPicked] = useState<string[]>(() => {
    const now = a[ask.key];
    if (ask.key === 'habits' && !now) return a.again ? habitsOn(s, today) : suggestedHabits(a);
    return Array.isArray(now) ? now : now === undefined ? [] : [String(now)];
  });
  const options = ask.key === 'strengthen' && a.faith === 'no' ? ask.options.filter(([k]) => k !== 'faith' && k !== 'prayer')
    : ask.key === 'habits' && a.faith === 'no' ? ask.options.filter(([k]) => k !== 'prayer' && k !== 'scripture') : ask.options;
  const chosen = picked.filter((x) => options.some(([k]) => k === x));
  const answer = ask.many ? chosen : NUMBERS.includes(ask.key) ? Number(chosen[0]) : chosen[0];
  return (
    <Paper {...frame} onSkip={() => next()} foot={<Night disabled={!ask.many && !chosen.length} label="Continue" onPress={() => next({ [ask.key]: answer })} />}>
      <H size={34}>{ask.title}</H>
      <P color={C.soft}>{ask.why}</P>
      <View accessibilityRole={ask.many ? undefined : 'radiogroup'} style={{ gap: 10 }}>
        {options.map(([k, label]) => (
          <Option key={k} label={label} many={ask.many} on={chosen.includes(k)}
            onPress={() => setPicked(ask.many ? (chosen.includes(k) ? chosen.filter((x) => x !== k) : [...chosen, k]) : [k])} />
        ))}
      </View>
    </Paper>
  );
}

function Name({ frame, next }: StepProps) {
  const { me, rename, joinInvited, invite } = useStore();
  const was = me!.name === 'New member' ? [] : me!.name.split(' ');
  const [first, setFirst] = useState(was[0] ?? '');
  const [last, setLast] = useState(was.slice(1).join(' '));
  const { busy, error, setError, act } = useAction();
  const go = async () => {
    if (!first.trim()) return setError('Enter your first name.');
    if (!(await act(() => rename(`${first.trim()} ${last.trim()}`.trim().slice(0, 40))))) return;
    // The invite waits until they have a name, so the group never sees a blank newcomer. The group question says so if it fails.
    if (invite) await act(joinInvited);
    next();
  };
  return (
    <Paper {...frame} foot={<Night disabled={busy} label={busy ? 'One moment' : 'Continue'} onPress={go} />}>
      <H size={34}>What should we call you?</H>
      <P color={C.soft}>Your group sees this name.{invite ? " You'll join your friend's group when you continue." : ''}</P>
      <Field label="First name" value={first} onChangeText={setFirst} maxLength={20} autoComplete="given-name" />
      <Field label="Last name (optional)" value={last} onChangeText={setLast} maxLength={19} autoComplete="family-name" onSubmitEditing={go} />
      <Problem text={error} />
    </Paper>
  );
}

function Birth({ frame, next }: StepProps) {
  const { s, today, deleteAccount } = useStore();
  const old = s.about?.birth?.split('-').map(Number);
  const [m, setM] = useState(old ? String(old[1]) : '');
  const [d, setD] = useState(old ? String(old[2]) : '');
  const [y, setY] = useState(old ? String(old[0]) : '');
  const [young, setYoung] = useState(false);
  const { busy, error, setError, act } = useAction();
  if (young) return (
    <Paper onBack={() => setYoung(false)} foot={<Night disabled={busy} label="Delete my account" onPress={() => act(deleteAccount)} />}>
      <H size={34}>You need to be {MIN_AGE} or older</H>
      <P>S&J Fitness is for people {MIN_AGE} and up. If you typed the wrong date, go back and fix it. Otherwise, delete this account and come back when you're old enough.</P>
      <Problem text={error} />
    </Paper>
  );
  const go = () => {
    const birth = birthOf(m, d, y, today);
    if (!birth) return setError('Check the date, for example 4 / 27 / 2003.');
    setError('');
    if (ageOn(birth, today) < MIN_AGE) return setYoung(true);
    next({ birth });
  };
  return (
    <Paper {...frame} onSkip={() => next()} foot={<Night label="Continue" onPress={go} />}>
      <H size={34}>How old are you?</H>
      <P color={C.soft}>Used to work out your daily calories. Only you can see it.</P>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Field label="Month" value={m} onChangeText={setM} keyboardType="number-pad" maxLength={2} placeholder="4" />
        <Field label="Day" value={d} onChangeText={setD} keyboardType="number-pad" maxLength={2} placeholder="27" />
        <Field label="Year" value={y} onChangeText={setY} keyboardType="number-pad" maxLength={4} placeholder="2003" />
      </View>
      <Problem text={error} />
    </Paper>
  );
}

function BodySize({ frame, next }: StepProps) {
  const { s, today, update } = useStore();
  const p = s.profile && !s.profile.sample ? s.profile : null;
  const [sex, setSex] = useState<'male' | 'female'>(p?.sex ?? 'male');
  const [ft, setFt] = useState(p ? String(Math.floor(p.heightIn / 12)) : '');
  const [inch, setInch] = useState(p ? String(p.heightIn % 12) : '');
  const [lb, setLb] = useState(p ? String(p.weightLb) : '');
  const [goal, setGoal] = useState(s.about?.goalWeight ? String(s.about.goalWeight) : '');
  const [error, setError] = useState('');
  const go = () => {
    const f = num(ft), i = inch.trim() ? num(inch) : 0, w = num(lb), g = goal.trim() ? num(goal) : undefined;
    if (!f || i === null || i >= 12 || f * 12 + i < 48 || f * 12 + i > 90) return setError('Check your height, for example 5 ft 10 in.');
    if (!w || w < 70 || w > 600) return setError('Check your weight. It should be in pounds.');
    if (g === null || (g !== undefined && g > 600)) return setError('Check your goal weight. It should be in pounds.');
    if (g !== undefined && g < lightest(f * 12 + i)) return setError(`For your height, a healthy weight starts at about ${lightest(f * 12 + i)} lb. Pick a goal at or above that.`);
    if (!p || p.sex !== sex || p.heightIn !== f * 12 + i || p.weightLb !== w) update((o) => setBody(o, today, sex, f * 12 + i, w));
    next({ goalWeight: g });
  };
  return (
    <Paper {...frame} onSkip={() => next()} foot={<Night label="Continue" onPress={go} />}>
      <H size={34}>What is your current height and weight?</H>
      <P color={C.soft}>Used for your strength levels, food targets and weight chart. Only you can see it.</P>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Field label="Height (feet)" value={ft} onChangeText={setFt} keyboardType="number-pad" placeholder="5" />
        <Field label="Inches" value={inch} onChangeText={setInch} keyboardType="decimal-pad" placeholder="10" />
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Field label="Current weight (lb)" value={lb} onChangeText={setLb} keyboardType="decimal-pad" placeholder="180" />
        <Field label="Goal weight (optional)" value={goal} onChangeText={setGoal} keyboardType="decimal-pad" placeholder="175" />
      </View>
      <View style={{ gap: 6 }}>
        <P size={14} color={C.soft} bold>Compare my lifts with</P>
        <Choice options={[['male', 'Men'], ['female', 'Women']]} value={sex} onChange={setSex} />
      </View>
      <Problem text={error} />
    </Paper>
  );
}

function GroupStep({ frame, next }: StepProps) {
  const { s, invite, setInvite, joinInvited, sync } = useStore();
  const [mode, setMode] = useState<'new' | 'join' | 'solo' | null>(invite ? 'join' : s.about?.blocker === 'accountability' ? 'new' : null);
  const [name, setName] = useState('');
  const [link, setLink] = useState(invite ?? '');
  const { busy, error, setError, act } = useAction();
  // Still holding an invite means joining didn't work, so try once more and say why.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (invite) act(joinInvited); }, []);
  const go = async () => {
    if (mode === 'solo') { setInvite(null); return next(); }
    if (mode === 'new') {
      if (!name.trim()) return setError('Give the group a name.');
      if (await act(async () => { await rpc('create_group', { group_name: name }); setInvite(null); return sync(); })) next();
      return;
    }
    const code = inviteCode(link);
    if (!code) return setError('Paste the whole invite link, or its 12-character code.');
    if (await act(async () => { await rpc('join_group', { invite: code }); setInvite(null); return sync(); })) next();
  };
  const pick = (m: typeof mode) => { setMode(m); setError(''); };
  return (
    <Paper {...frame} foot={<Night disabled={busy || !mode} label={busy ? 'One moment' : 'Continue'} onPress={go} />}>
      <H size={34}>Who's coming with you?</H>
      <P color={C.soft}>{s.about?.blocker === 'accountability' ? 'You said accountability holds you back, so a group is a good place to start. ' : ''}Members see each other's workouts, goals and habits. Nobody can change anyone else's.</P>
      <Option label="Create an accountability group" on={mode === 'new'} onPress={() => pick('new')} />
      {mode === 'new' && <Field label="Group name" value={name} onChangeText={setName} maxLength={40} placeholder="Lift crew" />}
      <Option label="Join a friend's group" on={mode === 'join'} onPress={() => pick('join')} />
      {mode === 'join' && <Field label="Invite link or code" value={link} onChangeText={setLink} autoCapitalize="none" autoCorrect={false} />}
      <Option label="Begin my journey individually" on={mode === 'solo'} onPress={() => pick('solo')} />
      <Problem text={error} />
    </Paper>
  );
}

/** Opens a calendar file, which an iPhone offers to add. It repeats every day with an alert. */
export const addReminder = (when: string) => { Linking.openURL(`${APP_URL}/remind-${when}.ics`).catch(() => {}); };

function Finish({ onBack, onDone }: { onBack: () => void; onDone: (plan: boolean) => void }) {
  const { s, today, group } = useStore();
  const pad = useSafeAreaInsets();
  useNight(true);
  const a = s.about ?? {}, [plan, setPlan] = useState(!a.again);
  // Worked out ahead, so this screen shows exactly what the button will do.
  const [next, setNext] = useState(s);
  useEffect(() => setNext(finishSetup(s, today, plan)), [s, today, plan]);
  const food = next.foodGoals, habits = next.goals.filter((g) => !g.until).length, split = plan ? next.splits.at(-1) : undefined;
  const faith = next.goals.some((g) => !g.until && (g.kind === 'scripture' || g.kind === 'prayer'));
  const got: [string, string][] = [
    ...(split ? [['Personalized workout plan', `${split.days.length === 3 && a.days === 6 ? 6 : split.days.length} days a week for the next 4 weeks`] as [string, string]] : []),
    ['Daily habit tracker', `${habits} ${habits === 1 ? 'thing' : 'things'} to check off each day`],
    ...(food && (food.calories || food.protein) ? [['Food targets', `About ${food.calories ? `${food.calories.toLocaleString('en-US')} calories and ` : ''}${food.protein} g of protein a day. An estimate you can change.`] as [string, string]] : []),
    ...(faith ? [['Spiritual growth journey', next.goals.some((g) => !g.until && g.kind === 'scripture') ? 'A Bible verse and prayer each day' : 'Time to pray each day'] as [string, string]] : []),
    ['Accountability system', group ? `You're in ${group.name}` : 'Start or join a group any time in the Group tab'],
  ];
  return (
    <View style={{ flex: 1, alignItems: 'center', backgroundColor: NIGHT }}>
      <ScrollView style={{ width: '100%', maxWidth: WIDTH }} contentContainerStyle={{ flexGrow: 1, paddingTop: pad.top + 40, paddingBottom: pad.bottom + 20, paddingHorizontal: 24, gap: 18 }}>
        <View style={{ alignItems: 'center', gap: 12 }}>
          <Svg width={56} height={56} viewBox="0 0 24 24"><Circle cx={12} cy={12} r={10} stroke="#fff" strokeWidth={1.8} fill="none" /><Path d="M8 12.5l3 3 5-6.5" stroke="#fff" strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>
          <H size={42} color="#fff">Your journey starts now.</H>
          <P color={PALE}>A stronger body. A stronger mind. A greater purpose.</P>
        </View>
        <View style={{ height: 1, backgroundColor: '#3a3a3d' }} />
        {got.map(([name, about]) => (
          <View key={name} style={{ flexDirection: 'row', gap: 14 }}>
            <View style={{ paddingTop: 4 }}><Svg width={18} height={18} viewBox="0 0 20 20"><Path d="M4 10.5l4 4 8-9" stroke="#fff" strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg></View>
            <View style={{ flex: 1 }}><P color="#fff" bold size={17}>{name}</P><P size={15} color={PALE}>{about}</P></View>
          </View>
        ))}
        <View style={{ flexGrow: 1 }} />
        {a.again && (
          <Pressable accessibilityRole="checkbox" aria-checked={plan} accessibilityLabel="Make me a new 4-week plan" onPress={() => setPlan(!plan)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}>
            <View style={{ width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: '#fff', backgroundColor: plan ? '#fff' : 'transparent' }} />
            <View style={{ flex: 1 }}><P color="#fff" bold>Make me a new 4-week plan</P><P size={14} color={PALE}>Replaces planned workouts you haven't touched. Anything you logged stays.</P></View>
          </Pressable>
        )}
        {!!a.remind && <Button kind="quiet" label={`Add a daily ${a.remind} reminder`} onPress={() => addReminder(a.remind!)} />}
        <White label="Begin My Journey" onPress={() => onDone(plan)} />
        <Pressable accessibilityRole="button" onPress={onBack} style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center' }}><P color={PALE}>Go back</P></Pressable>
      </ScrollView>
    </View>
  );
}
