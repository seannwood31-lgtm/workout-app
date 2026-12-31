import { useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { DailyReading } from './DailyReading';
import { goalsOn, markHabit, progressOf, type Habit } from './logic';
import { useReading } from './readings';
import { useStore } from './store';
import { Button, C, Field, H, P, Sheet } from './ui';
import { verseFor } from './verses';

/** The day's reading and prayer. Each shows only while that habit is on the person's list. */
export function Devotion({ date, line }: { date: string; line: string }) {
  const { s, today, update } = useStore();
  const [praying, setPraying] = useState(false);
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState('');
  // Once read, it folds away until the person asks for it again.
  const [again, setAgain] = useState(false);
  const state = (kind: Habit) => {
    const g = goalsOn(s, date).find((x) => x.kind === kind);
    return g && { met: progressOf(s.days[date], g) >= g.target };
  };
  const read = state('scripture'), prayer = state('prayer'), journal = state('journal'), verse = verseFor(date, s.about?.strengthen), future = date > today;
  // Closed with the X: gone from Today, and still in the Calendar.
  const closed = !!read?.met && !!s.versesClosed?.includes(date);
  const close = (on: boolean) => update((o) => ({ ...o, versesClosed: [...(o.versesClosed ?? []).filter((d) => d !== date), ...(on ? [date] : [])].slice(-60) }));
  const reading = useReading(date, !!read && !closed), title = reading?.gospel.ref ?? (reading === null ? verse.ref : '');
  if ((!read || closed) && !prayer && !journal && !line) return null;
  // Regular readers get the whole chapter one tap away.
  const regular = s.about?.scripture === 'daily' || s.about?.scripture === 'weekly', chapter = regular ? verse.ref.replace(/:.*$/, '') : '';
  return (
    <View style={{ padding: 20, gap: 12, backgroundColor: C.fill }}>
      {!!line && <P bold>{line}</P>}
      {read?.met && !again && !closed && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}><P bold>{title || 'Daily reading'}</P><P size={14} color={C.soft}>{date === today ? (reading ? "You've read today's Gospel" : "You've read today's verse") : 'Read'}</P></View>
          <Button small kind="light" label="Read again" onPress={() => setAgain(true)} />
          <Pressable accessibilityRole="button" accessibilityLabel="Close reading" onPress={() => close(true)}
            style={({ pressed }) => ({ width: 46, height: 46, marginRight: -10, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.5 : 1 })}>
            <Text style={{ fontSize: 28, lineHeight: 32, color: C.soft }}>×</Text>
          </Pressable>
        </View>
      )}
      {read && (!read.met || again) && reading === undefined && <P color={C.soft}>Opening the reading.</P>}
      {read && (!read.met || again) && reading && <DailyReading key={date} date={date} today={today} reading={reading} chapter={regular} />}
      {read && (!read.met || again) && reading === null && (
        <>
          <P size={14} color={C.soft} bold>Verse of the day</P>
          <H size={24}>{verse.text}</H>
          <P size={15} color={C.soft}>{verse.ref}, World English Bible</P>
          <P>{verse.thought}</P>
          {!!chapter && <View style={{ alignItems: 'flex-start' }}><Button small kind="light" label={`Read all of ${chapter}`} onPress={() => { Linking.openURL(`https://www.biblegateway.com/passage/?search=${encodeURIComponent(chapter)}&version=WEB`).catch(() => {}); }} /></View>}
        </>
      )}
      {!future && (read || prayer || journal) && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {read && !read.met && <Button label="Mark as read" onPress={() => { setAgain(false); close(false); update((o) => markHabit(o, date, 'scripture', true)); }} />}
          {read?.met && again && <Button kind="light" label="Hide reading" onPress={() => setAgain(false)} />}
          {read?.met && again && <Button kind="light" label="Mark as not read" onPress={() => { setAgain(false); update((o) => markHabit(o, date, 'scripture', false)); }} />}
          {prayer && <Button kind={prayer.met ? 'yellow' : read && !read.met ? 'light' : 'main'} label={prayer.met ? 'Prayed' : 'Pray'} onPress={() => { setText(s.prayers[date] ?? ''); setPraying(true); }} />}
          {journal && <Button kind={journal.met ? 'yellow' : 'light'} label={journal.met ? 'Journaled' : 'Journal'} onPress={() => { setText(s.journal[date] ?? ''); setWriting(true); }} />}
        </View>
      )}
      {writing && (
        <Sheet title="Journal" onClose={() => setWriting(false)}>
          <P>{s.about?.strengthen?.includes('gratitude') ? 'What are three things you\'re grateful for today?' : 'What went well today? What would you do differently?'}</P>
          <Field multiline label="Journal entry" value={text} onChangeText={setText} placeholder="Only you can see this" />
          <Button label="Save entry" onPress={() => { update((o) => markHabit({ ...o, journal: { ...o.journal, [date]: text.trim() } }, date, 'journal', true)); setWriting(false); }} />
          {journal?.met && <Button kind="quiet" label="Mark as not done" onPress={() => { update((o) => markHabit(o, date, 'journal', false)); setWriting(false); }} />}
        </Sheet>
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
