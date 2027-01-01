import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { averageScore, dateOf, goalScore, goalsOn, monthGrid, progressOf, streak, summary, type Log } from './logic';
import { totals } from './food';
import { WeekReport, YearReview } from './ReportSheets';
import { useStore } from './store';
import { DailyReading } from './DailyReading';
import { useReading } from './readings';
import { verseFor } from './verses';
import { Button, C, F, H, P, Plate, Tick } from './ui';

/** Your own calendar, or with `log` a group mate's, which can only be read. */
export function Calendar({ openDay, log, start }: { openDay?: (d: string) => void; log?: Log; start?: string }) {
  const store = useStore();
  const { today } = store;
  const s: Log = log ?? store.s;
  const pad = useSafeAreaInsets();
  const [picked, setPicked] = useState(start ?? today);
  const [ym, setYm] = useState(() => [dateOf(start ?? today).getFullYear(), dateOf(start ?? today).getMonth()]);
  const first = new Date(ym[0], ym[1], 1, 12);
  const grid = monthGrid(first.getFullYear(), first.getMonth());
  const days = grid.flat().filter((d): d is string => !!d && d <= today);
  const hit = days.filter((d) => goalScore(s, d).all).length;
  const worked = days.filter((d) => s.days[d]?.finished).length;
  const run = streak(s, today), done = averageScore(s, days);
  const move = (n: number) => { const d = new Date(ym[0], ym[1] + n, 1, 12); setYm([d.getFullYear(), d.getMonth()]); };

  const [report, setReport] = useState<'week' | 'year' | null>(null);
  const [verseOn, setVerseOn] = useState('');
  const day = s.days[picked], verse = verseFor(picked, store.s.about?.strengthen);
  const reading = useReading(picked, picked <= today);
  // A group mate's goals come without names, so only how many were done can show.
  const goals = goalsOn(s, picked), shown = goalScore(s, picked);
  // Food is private, so a group mate's calendar never has any.
  const ate = totals(log ? undefined : store.s.food[picked]);
  return (
    <ScrollView scrollEnabled={!log} contentContainerStyle={{ paddingBottom: log ? 0 : 32 }}>
      <View style={{ paddingTop: log ? 0 : pad.top + 16, paddingHorizontal: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 8 }}>
          <View style={{ flex: 1 }}><H size={log ? 28 : 38}>{first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</H></View>
          <Nav label="Previous month" sign="‹" onPress={() => move(-1)} />
          <Nav label="Next month" sign="›" onPress={() => move(1)} />
        </View>
        <View style={{ flexDirection: 'row', marginTop: 14 }}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <Text key={i} style={{ flex: 1, textAlign: 'center', fontSize: 14, color: C.soft }}>{d}</Text>)}
        </View>
        {grid.map((week, w) => (
          <View key={w} style={{ flexDirection: 'row' }}>
            {week.map((d, i) => {
              if (!d) return <View key={i} style={{ flex: 1 }} />;
              const g = goalScore(s, d), future = d > today, title = s.days[d]?.title;
              return (
                <Pressable key={d} accessibilityRole="button" aria-selected={d === picked}
                  accessibilityLabel={`${dateOf(d).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}, ${future ? (title ? `planned: ${title}` : 'nothing planned') : `${g.met} of ${g.total} goals met`}`}
                  onPress={() => setPicked(d)}
                  style={{ flex: 1, alignItems: 'center', paddingVertical: 5, borderRadius: 14, backgroundColor: d === picked ? C.fill : 'transparent' }}>
                  <Plate size={42} part={future || !g.total ? 0 : g.met / g.total} label={String(dateOf(d).getDate())}
                    track={future || !g.total ? 'transparent' : C.line} ring={d === today} ink={future ? C.soft : C.ink} />
                  <View style={{ width: 6, height: 6, borderRadius: 3, marginTop: 3, backgroundColor: s.days[d]?.finished ? C.ink : future && title ? '#a4abba' : 'transparent' }} />
                </Pressable>
              );
            })}
          </View>
        ))}
        <P size={14} color={C.soft}>A full plate is a Perfect Day, a part-filled ring is a partial one. A dot is a workout, gray when it's still to come.</P>
      </View>

      <View style={{ flexDirection: 'row', backgroundColor: C.accent, marginTop: 18, paddingVertical: 16, paddingHorizontal: 20 }}>
        {[[done === null ? '–' : `${done}%`, 'done this month'], [hit, hit === 1 ? 'Perfect Day' : 'Perfect Days'], [worked, worked === 1 ? 'workout' : 'workouts'], [run, 'day streak']].map(([n, t]) => (
          <View key={t} style={{ flex: 1, paddingRight: 6 }}>
            <Text style={{ fontFamily: F.big, fontSize: 34, lineHeight: 38, color: C.onAccent }}>{n}</Text><P size={14} color={C.onAccent}>{t}</P>
          </View>
        ))}
      </View>

      {!log && (
        <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 20 }}>
          <View style={{ flex: 1 }}><Button label="Weekly report" onPress={() => setReport('week')} /></View>
          <View style={{ flex: 1 }}><Button kind="quiet" label="Year in review" onPress={() => setReport('year')} /></View>
        </View>
      )}
      {report === 'week' && <WeekReport onClose={() => setReport(null)} />}
      {report === 'year' && <YearReview onClose={() => setReport(null)} />}

      <View style={{ padding: 20, gap: 12 }}>
        <H>{dateOf(picked).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</H>
        <P bold>{day?.rest ? 'Rest day' : day?.exercises.length ? `${day.title || 'Workout'}, ${day.finished ? 'finished' : picked >= today ? 'planned' : 'not finished'}` : picked > today ? 'Nothing planned' : 'No workout logged'}</P>
        {day?.exercises.map((e) => (
          <View key={e.id} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
            <P>{e.name}</P><P color={C.soft}>{summary(e)}</P>
          </View>
        ))}
        {picked <= today && goals.map((g) => {
          const v = progressOf(day, g), met = v >= g.target;
          return (
            <View key={g.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: met ? C.main : C.line, alignItems: 'center', justifyContent: 'center' }}>{met && <Tick size={14} />}</View>
              <View style={{ flex: 1 }}><P>{g.name}</P></View>
              <P size={15} color={C.soft}>{g.target === 1 && !g.unit ? (met ? 'Done' : 'Not done') : `${v.toLocaleString('en-US')} of ${g.target.toLocaleString('en-US')}`}</P>
            </View>
          );
        })}
        {s.marks && picked <= today && shown.total > 0 && (
          <View style={{ gap: 8 }}>
            <P>{shown.met} of {shown.total} goals done</P>
            <View aria-hidden style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {Array.from({ length: shown.total }, (_, i) => (
                <View key={i} style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: i < shown.met ? C.main : C.line, alignItems: 'center', justifyContent: 'center' }}>{i < shown.met && <Tick size={14} />}</View>
              ))}
            </View>
          </View>
        )}
        {ate.items > 0 && <P>{ate.calories.toLocaleString('en-US')} calories, {ate.protein.toLocaleString('en-US')} g protein</P>}
        {!log && picked <= today && goals.some((g) => g.kind === 'scripture') && (
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}><P>{reading === undefined ? 'Daily reading' : reading ? `Gospel: ${reading.gospel.ref}` : `Verse: ${verse.ref}`}</P></View>
              <Button small kind="quiet" label={verseOn === picked ? 'Hide reading' : 'Read it'} onPress={() => setVerseOn(verseOn === picked ? '' : picked)} />
            </View>
            {verseOn === picked && reading && <DailyReading key={picked} date={picked} today={today} reading={reading} />}
            {verseOn === picked && reading === null && <><H size={24}>{verse.text}</H><P>{verse.thought}</P></>}
          </View>
        )}
        {!log && !!store.s.prayers[picked] && <P>Prayer: {store.s.prayers[picked]}</P>}
        {!log && !!store.s.journal[picked] && <P>Journal: {store.s.journal[picked]}</P>}
        {!!day?.note && <P color={C.soft}>{day.note}</P>}
        {openDay && <Button kind="quiet" label={picked > today ? 'Plan this day' : 'Open this day'} onPress={() => openDay(picked)} />}
      </View>
    </ScrollView>
  );
}
const Nav = ({ label, sign, onPress }: { label: string; sign: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: C.fill, alignItems: 'center', justifyContent: 'center' }}>
    <Text style={{ fontSize: 26, lineHeight: 30, color: C.ink }}>{sign}</Text>
  </Pressable>
);
