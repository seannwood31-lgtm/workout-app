import { useState } from 'react';
import { View } from 'react-native';
import { goalsOn, markHabit, progressOf, type Habit } from './logic';
import { useStore } from './store';
import { Button, C, Field, H, P, Sheet } from './ui';
import { verseFor } from './verses';

/** The day's verse and prayer. Each shows only while that habit is on the person's list. */
export function Devotion({ date, line }: { date: string; line: string }) {
  const { s, today, update } = useStore();
  const [praying, setPraying] = useState(false);
  const [text, setText] = useState('');
  const state = (kind: Habit) => {
    const g = goalsOn(s, date).find((x) => x.kind === kind);
    return g && { met: progressOf(s.days[date], g) >= g.target };
  };
  const read = state('scripture'), prayer = state('prayer'), verse = verseFor(date), future = date > today;
  if (!read && !line) return null;
  return (
    <View style={{ padding: 20, gap: 12, backgroundColor: C.fill }}>
      {!!line && <P bold>{line}</P>}
      {read && (
        <>
          <P size={14} color={C.soft} bold>Verse of the day</P>
          <H size={24}>{verse.text}</H>
          <P size={15} color={C.soft}>{verse.ref}, World English Bible</P>
          <P>{verse.thought}</P>
        </>
      )}
      {!future && (read || prayer) && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {read && <Button kind={read.met ? 'yellow' : 'main'} label={read.met ? 'Read' : 'Mark as read'} onPress={() => update((o) => markHabit(o, date, 'scripture', !read.met))} />}
          {prayer && <Button kind={prayer.met ? 'yellow' : read ? 'light' : 'main'} label={prayer.met ? 'Prayed' : 'Pray'} onPress={() => { setText(s.prayers[date] ?? ''); setPraying(true); }} />}
        </View>
      )}
      {praying && (
        <Sheet title="Daily prayer" onClose={() => setPraying(false)}>
          <P color={C.soft}>Take a quiet minute. You can write something down if it helps. Only you can see it.</P>
          <Field multiline label="Prayer or thoughts" value={text} onChangeText={setText} placeholder="Optional" />
          <Button label="Done praying" onPress={() => {
            update((o) => markHabit({ ...o, prayers: { ...o.prayers, [date]: text.trim() } }, date, 'prayer', true)); setPraying(false);
          }} />
          {prayer?.met && <Button kind="quiet" label="Mark as not prayed" onPress={() => { update((o) => markHabit(o, date, 'prayer', false)); setPraying(false); }} />}
        </Sheet>
      )}
    </View>
  );
}
