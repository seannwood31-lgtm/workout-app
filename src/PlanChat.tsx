import { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DAY, dayTitle, hear, isCardio, layout, monthOf, nameOf, newAsk, reply, sessions, type Ask, type Week } from './ask';
import { useFreeArea } from './Chat';
import { dateOf, uid } from './logic';
import { count, datesOf, Month } from './MonthGrid';
import { planWeeks, removable, removePlan, weekday } from './month';
import { levelsOf, styleOf } from './plan';
import { useStore } from './store';
import { Button, C, H, P, WIDTH } from './ui';

type Line = { id: string; own?: true; text: string; week?: Week };
/** Kept while the app is open, so closing the chat doesn't lose the plan. */
let kept: { who?: string; ask: Ask; log: Line[] } | null = null;

const FIRST = ['Chest, back and shoulders twice a week, abs 3 days a week, cardio daily', 'Push pull legs 6 days a week, Sundays off', 'Lift Monday, Wednesday and Friday, run on Saturday'];
const NEXT = ['Different exercises', 'Shorter workouts', 'Make it 4 days', 'Start over'];

/** Type how you want your month to look and get a workout for every day of it. Worked out in the app by src/ask.ts, with no AI service. */
export function PlanChat({ onClose, openCalendar }: { onClose: () => void; openCalendar: (date: string) => void }) {
  const { s, today, update, me } = useStore();
  const pad = useSafeAreaInsets(), area = useFreeArea();
  const old = kept?.who === me?.id ? kept : null;
  const [ask, setAsk] = useState<Ask>(() => old?.ask ?? newAsk());
  const [log, setLog] = useState<Line[]>(() => old?.log ?? []);
  const [text, setText] = useState('');
  const start = (a: Ask) => { const { year, month } = monthOf(a, today); return new Date(year, month, 1, 12); };
  const [dates, setDates] = useState(() => datesOf(start(ask)));
  const [saved, setSaved] = useState(false);
  const list = useRef<ScrollViewInstance>(null);
  useEffect(() => { kept = { who: me?.id, ask, log }; }, [me?.id, ask, log]);
  const week = useMemo(() => sessions(ask, layout(ask).week, levelsOf(s), styleOf(s)), [ask, s]);
  const ready = week.some(Boolean), keys = useMemo(() => layout(ask).week, [ask]);
  const plan = useMemo(() => planWeeks(s, week, dates, today), [s, week, dates, today]);
  const month = dateOf(dates[0]).toLocaleDateString('en-US', { month: 'long' }), planned = removable(s, dates, today).length;
  const busy = new Map(plan.workouts.map((w) => [w.date, keys[weekday(w.date)].keys]));

  const save = () => { update((o) => ({ ...o, days: { ...o.days, ...planWeeks(o, week, dates, today).days } })); setSaved(true); };
  const send = (said: string) => {
    const words = said.trim();
    if (!words) return;
    setText('');
    const h = hear(ask, words, today), own: Line = { id: uid(), own: true, text: words };
    if (h.yes && ready) { setLog([...log, own, { id: uid(), text: plan.workouts.length ? `${month} is planned.` : `There are no open days left in ${month}.` }]); if (plan.workouts.length) save(); return; }
    const next = layout(h.ask).week, some = next.some((d) => d.keys.length);
    setAsk(h.ask); setSaved(false); setLog([...log, own, { id: uid(), text: reply(h), ...(h.ok && some ? { week: next } : {}) }]);
    if (h.ok) setDates(datesOf(start(h.ask)));
  };
  // Shows the newest question and its answer, rather than the bottom of a long plan.
  const lines = useRef<Record<string, number>>({}), at = useRef(0), newest = log.findLast((x) => x.own)?.id;
  const toNewest = () => { if (newest && lines.current[newest] !== undefined) list.current?.scrollTo({ y: at.current + lines.current[newest] - 10, animated: false }); };
  useEffect(() => { const t = setTimeout(toNewest, 60); return () => clearTimeout(t); }, [newest, area]);

  return (
    <Modal animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[{ backgroundColor: C.bg, width: '100%', maxWidth: WIDTH, alignSelf: 'center' }, area ? { position: 'absolute', ...area } : { flex: 1 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.panel, paddingHorizontal: 20, paddingBottom: 14, paddingTop: pad.top + 14 }}>
          <View style={{ flex: 1 }}><H color={C.white}>Plan my month</H></View>
          <Button small kind="light" label="Close" onPress={onClose} />
        </View>
        <ScrollView ref={list} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 12 }}>
          <Bubble text="Tell me what you want your month to look like: body parts, days, and how often. I'll turn it into workouts for your level." />
          {!log.length && (
            <View style={{ gap: 8 }}>
              <P size={14} color={C.soft}>Tap one to try it, or type your own.</P>
              {FIRST.map((x) => <Idea key={x} text={x} onPress={() => send(x)} />)}
              <P size={14} color={C.soft}>This planner runs inside the app. It knows body parts, days, how often, minutes, home or gym, and changes like "move chest to Friday". It can't answer other questions.</P>
            </View>
          )}
          <View style={{ gap: 12 }} onLayout={(e) => { at.current = e.nativeEvent.layout.y; }}>
            {log.map((x) => (
              <View key={x.id} style={{ gap: 8 }} onLayout={(e) => { lines.current[x.id] = e.nativeEvent.layout.y; }}>
                <Bubble own={x.own} text={x.text} />
                {x.week && <WeekList week={x.week} />}
              </View>
            ))}
          </View>
          {ready && log.length > 0 && (
            <View style={{ gap: 12, borderTopWidth: 1, borderColor: C.line, paddingTop: 16 }}>
              <Month key={dates[0]} start={dates[0]} onMonth={(d) => { setDates(d); setSaved(false); }} cell={(d) => {
                const day = busy.get(d), lift = day?.find((k) => !isCardio(k));
                return { fill: !!day, label: day && nameOf(lift ?? day[0]), off: d < today, dot: !day && !!s.days[d]?.exercises.length };
              }} />
              <P>
                {plan.workouts.length ? `${count(plan.workouts.length, 'workout')} in ${month}.` : `There are no open days left in ${month}.`}
                {plan.kept ? ` ${count(plan.kept, 'day')} you already logged or planned ${plan.kept === 1 ? 'stays as it is' : 'stay as they are'}.` : ''}
              </P>
              <P size={15} color={C.soft}>Weights start from your logged bests and go up about 2.5% a week. Change any day later on Today.</P>
              {saved ? <><P bold>{month} is planned.</P><Button label="See it on the calendar" onPress={() => openCalendar(plan.workouts[0]?.date ?? dates[0])} /></>
                : <Button disabled={!plan.workouts.length} label={planned ? `Replace my ${month} plan` : `Plan ${month}`} onPress={save} />}
              {planned > 0 && <Button kind="danger" label={`Remove my ${month} plan`} onPress={() => { update((o) => removePlan(o, dates, today)); setSaved(false); }} />}
              <P size={14} color={C.soft}>Want changes? Type them, or tap one.</P>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{NEXT.map((x) => <Idea key={x} text={x} onPress={() => send(x)} />)}</View>
            </View>
          )}
        </ScrollView>
        <View style={{ borderTopWidth: 1, borderColor: C.line, padding: 12, flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingBottom: 12 + (area ? 0 : pad.bottom) }}>
          <TextInput accessibilityLabel="What you want to train" placeholder={log.length ? 'Move chest to Friday' : 'Chest twice a week'} placeholderTextColor="#6d7380" multiline
            numberOfLines={text.length > 32 || text.includes('\n') ? 3 : 1} maxLength={600} value={text} onChangeText={setText}
            style={{ flex: 1, minHeight: 46, borderRadius: 12, backgroundColor: C.fill, paddingHorizontal: 14, paddingVertical: 11, fontSize: 17, lineHeight: 24, color: C.ink }} />
          <Button disabled={!text.trim()} label="Send" onPress={() => send(text)} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const Bubble = ({ text, own }: { text: string; own?: boolean }) => (
  <View style={{ alignSelf: own ? 'flex-end' : 'flex-start', maxWidth: '88%', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: own ? C.main : C.fill }}>
    <Text style={{ fontSize: 17, lineHeight: 23, color: own ? C.onMain : C.ink, ...(Platform.OS === 'web' ? { wordBreak: 'break-word' } as object : {}) }}>{text}</Text>
  </View>
);
const Idea = ({ text, onPress }: { text: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" onPress={onPress}
    style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', borderWidth: 1, borderColor: C.line, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 9, opacity: pressed ? 0.6 : 1 })}>
    <Text style={{ fontSize: 15, lineHeight: 21, fontWeight: '600', color: C.link }}>{text}</Text>
  </Pressable>
);
const WeekList = ({ week }: { week: Week }) => (
  <View style={{ borderWidth: 1, borderColor: C.line, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 6 }}>
    {week.map((d, i) => (
      <View key={i} style={{ flexDirection: 'row', gap: 12, paddingVertical: 5 }}>
        <View style={{ width: 92 }}><P size={15} bold>{DAY[i]}</P></View>
        <View style={{ flex: 1 }}><P size={15} color={d.keys.length ? C.ink : C.soft}>{d.keys.length ? dayTitle(d.keys) : 'Rest'}</P></View>
      </View>
    ))}
  </View>
);
