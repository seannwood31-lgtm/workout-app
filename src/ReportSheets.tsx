import { useState } from 'react';
import { Text, View } from 'react-native';
import { addDays, dateOf, weekOf } from './logic';
import { weekReport, yearReview } from './reports';
import { ownBests } from './seed';
import { useStore } from './store';
import { Button, C, F, H, P, Sheet } from './ui';

const short = (d: string) => dateOf(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const say = (n: number) => n.toLocaleString('en-US');

export function WeekReport({ onClose }: { onClose: () => void }) {
  const { s, today } = useStore();
  const [day, setDay] = useState(today);
  const r = weekReport({ ...s, bests: ownBests(s) }, day, today), current = weekOf(day)[0] === weekOf(today)[0];
  const diff = r.score !== null && r.before !== null ? r.score - r.before : null;
  return (
    <Sheet title={current ? 'This week' : `${short(r.from)} to ${short(r.to)}`} onClose={onClose}>
      <View style={{ backgroundColor: C.head, borderRadius: 18, padding: 18, gap: 2 }}>
        <Text style={{ fontFamily: F.big, fontSize: 64, lineHeight: 68, color: C.onHead }}>{r.score === null ? '–' : r.score}</Text>
        <P color={C.headPale}>Average Discipline Score{diff === null ? '' : diff === 0 ? ', the same as the week before' : `, ${Math.abs(diff)} ${diff > 0 ? 'up' : 'down'} from the week before`}</P>
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Num n={r.workouts} text={r.workouts === 1 ? 'workout' : 'workouts'} />
        <Num n={r.perfect} text={r.perfect === 1 ? 'Perfect Day' : 'Perfect Days'} />
        <Num n={r.pounds} text="lb lifted" />
      </View>
      {r.habits.length > 0 && <H size={22}>Habits</H>}
      {r.habits.map((h) => (
        <View key={h.name} style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row' }}><View style={{ flex: 1 }}><P bold>{h.name}</P></View><P color={C.soft}>{h.met} of {h.of} {h.of === 1 ? 'day' : 'days'}</P></View>
          <View style={{ height: 10, borderRadius: 5, backgroundColor: C.line, overflow: 'hidden' }}><View style={{ height: 10, width: `${(h.met / h.of) * 100}%`, backgroundColor: C.main }} /></View>
        </View>
      ))}
      {(r.food || r.weight !== null) && <H size={22}>Food and weight</H>}
      {r.food && <P>About {say(r.food.calories)} calories and {say(r.food.protein)} g protein a day, over {r.food.days} logged {r.food.days === 1 ? 'day' : 'days'}.</P>}
      {r.weight !== null && <P>{r.weight === 0 ? 'Weight held steady.' : `Weight ${r.weight > 0 ? 'up' : 'down'} ${Math.abs(r.weight)} lb.`}</P>}
      {r.records.length > 0 && <H size={22}>New records</H>}
      {r.records.map((x) => <P key={x.key}>{x.name}: {x.best.weight} lb × {x.best.reps}</P>)}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><Button kind="quiet" label="Week before" onPress={() => setDay(addDays(weekOf(day)[0], -7))} /></View>
        <View style={{ flex: 1 }}><Button kind="quiet" disabled={current} label="Week after" onPress={() => setDay(addDays(weekOf(day)[0], 7))} /></View>
      </View>
      <P size={14} color={C.soft}>Only you can see this report.</P>
    </Sheet>
  );
}
const Num = ({ n, text }: { n: number; text: string }) => (
  <View style={{ flex: 1 }}><Text style={{ fontFamily: F.big, fontSize: 34, lineHeight: 38, color: C.ink }}>{say(n)}</Text><P size={14} color={C.soft}>{text}</P></View>
);

export function YearReview({ onClose }: { onClose: () => void }) {
  const { s, today } = useStore();
  const now = Number(today.slice(0, 4)), first = Number((Object.keys(s.days).sort()[0] ?? today).slice(0, 4));
  const [year, setYear] = useState(now);
  const r = yearReview({ ...s, bests: ownBests(s) }, year, today);
  const looks = [[C.main, C.onMain], [C.accent, C.onAccent], [C.panel, C.white]] as const;
  const all: [boolean, string, string][] = [
    [true, say(r.workouts), r.workouts === 1 ? 'workout finished' : 'workouts finished'],
    [r.pounds > 0, say(r.pounds), `pounds lifted over ${say(r.sets)} ${r.sets === 1 ? 'set' : 'sets'}`],
    [true, say(r.perfect), r.perfect === 1 ? 'Perfect Day' : 'Perfect Days'],
    [r.streak > 1, say(r.streak), 'Perfect Days in a row, your longest streak'],
    [r.score !== null, String(r.score), 'average Discipline Score'],
    [!!r.favorite, r.favorite ?? '', 'the exercise you did most'],
    [!!r.month, r.month ?? '', 'your busiest month'],
    [r.records > 0, say(r.records), r.records === 1 ? 'personal record' : 'personal records'],
    [r.scripture > 0, say(r.scripture), r.scripture === 1 ? 'day in Scripture' : 'days in Scripture'],
    [r.prayer > 0, say(r.prayer), r.prayer === 1 ? 'day of prayer' : 'days of prayer'],
  ];
  return (
    <Sheet title={`Your ${year}`} onClose={onClose}>
      {year === now && <P color={C.soft}>So far. It fills in as you log.</P>}
      {all.filter(([show]) => show).map(([, big, small], i) => {
        const [bg, ink] = looks[i % looks.length];
        return (
          <View key={small} style={{ backgroundColor: bg, borderRadius: 18, padding: 20, gap: 2 }}>
            <Text style={{ fontFamily: F.big, fontSize: 52, lineHeight: 56, color: ink }}>{big}</Text><P size={18} color={ink}>{small}</P>
          </View>
        );
      })}
      {year > first && <Button kind="quiet" label={`See ${year - 1}`} onPress={() => setYear(year - 1)} />}
      {year < now && <Button kind="quiet" label={`See ${year + 1}`} onPress={() => setYear(year + 1)} />}
    </Sheet>
  );
}
