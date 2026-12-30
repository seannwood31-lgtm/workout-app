import { useState } from 'react';
import { Platform, Pressable, ScrollView, Share, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dateOf, ME, uid, weekOf, weekStanding, type Commitment, type Member } from './logic';
import { freshState } from './seed';
import { useStore } from './store';
import { Button, C, Choice, F, Field, H, num, P, Sheet, Tick } from './ui';

const paceText = { done: 'Done for the week', 'on track': 'On track', 'at risk': 'No days to spare', missed: "Can't make it this week" };

export function Group() {
  const { s, today, update } = useStore();
  const pad = useSafeAreaInsets();
  const [adding, setAdding] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [nudge, setNudge] = useState('');
  const samples = s.members.some((m) => m.sample);
  const need = s.members.length * s.commitments.reduce((n, c) => n + c.perWeek, 0);
  const got = s.members.flatMap((m) => s.commitments.map((c) => Math.min(c.perWeek, weekStanding(s, m.id, c, today).count))).reduce((a, b) => a + b, 0);
  const left = 7 - weekOf(today).indexOf(today);

  const toggle = (c: Commitment) => update((o) => {
    const has = o.checkIns.some((x) => x.member === ME && x.commitment === c.id && x.date === today);
    return { ...o, checkIns: has ? o.checkIns.filter((x) => !(x.member === ME && x.commitment === c.id && x.date === today)) : [...o.checkIns, { member: ME, commitment: c.id, date: today }] };
  });
  const send = (m: Member, c: Commitment, short: number) => {
    const text = `Hey ${m.name}, you have ${short} to go on "${c.name}" this week. You've got this!`;
    // On a phone this opens the share sheet, so the message goes out through their own texting app.
    if (Platform.OS === 'web') setNudge(text);
    else Share.share({ message: text }).catch(() => {});
  };

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={{ backgroundColor: C.ink, paddingTop: pad.top + 16, paddingHorizontal: 20, paddingBottom: 22, gap: 14 }}>
        <H color={C.white} size={42}>{s.groupName}</H>
        <View style={{ height: 22, borderRadius: 11, backgroundColor: '#3a3e48', overflow: 'hidden' }}>
          <View style={{ height: 22, width: `${need ? (got / need) * 100 : 0}%`, backgroundColor: C.yellow }} />
        </View>
        <P color="#d5d9e2">{got} of {need} done together this week. {left} {left === 1 ? 'day' : 'days'} left, counting today.</P>
        {samples && <P size={14} color="#d5d9e2">Maya, Dre and Theo are samples. Real friends will show here once the app has accounts.</P>}
      </View>

      {s.commitments.map((c, ci) => (
        <View key={c.id} style={{ padding: 20, gap: 16, backgroundColor: ci % 2 ? C.fill : C.bg }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <H>{c.name}</H>
              <P size={15} color={C.soft}>{c.perWeek} {c.perWeek === 1 ? 'day' : 'days'} a week each{c.source === 'checkin' ? '' : '. Yours fills in from your log'}</P>
            </View>
            {c.source === 'checkin' && (
              <Button small kind={s.checkIns.some((x) => x.member === ME && x.commitment === c.id && x.date === today) ? 'yellow' : 'main'}
                label={s.checkIns.some((x) => x.member === ME && x.commitment === c.id && x.date === today) ? 'Checked in' : 'Check in'} onPress={() => toggle(c)} />
            )}
          </View>
          {s.members.map((m) => {
            const w = weekStanding(s, m.id, c, today);
            const bad = w.pace === 'at risk' || w.pace === 'missed';
            return (
              <View key={m.id} style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: m.color, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontFamily: F.big, fontSize: 20, color: m.color === '#f2b705' ? C.ink : C.white }}>{m.name[0]}</Text>
                  </View>
                  <View style={{ flex: 1 }}><P bold>{m.name}</P><P size={15} color={bad ? C.red : C.soft}>{paceText[w.pace]}</P></View>
                  {m.id !== ME && w.need > 0 && <Button small kind="quiet" label="Nudge" onPress={() => send(m, c, w.need)} />}
                  <Text style={{ fontFamily: F.big, fontSize: 28, color: C.ink, minWidth: 40, textAlign: 'right' }}>{w.count}/{c.perWeek}</Text>
                </View>
                <View accessibilityLabel={`${m.name}: ${w.count} of ${c.perWeek}`} style={{ flexDirection: 'row', gap: 5 }}>
                  {weekOf(today).map((d, i) => (
                    <View key={d} style={{ flex: 1, height: 26, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: w.hits[i] ? C.blue : ci % 2 ? '#dbe0ea' : C.fill, borderWidth: d === today ? 2 : 0, borderColor: C.ink }}>
                      {w.hits[i] ? <Tick size={14} /> : <Text style={{ fontSize: 13, color: C.soft }}>{dateOf(d).toLocaleDateString('en-US', { weekday: 'narrow' })}</Text>}
                    </View>
                  ))}
                </View>
              </View>
            );
          })}
          <Pressable accessibilityRole="button" accessibilityLabel={`Drop ${c.name}`} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}
            onPress={() => update((o) => ({ ...o, commitments: o.commitments.filter((x) => x.id !== c.id) }))}>
            <P size={15} color={C.soft} bold>Drop this commitment</P>
          </Pressable>
        </View>
      ))}
      <View style={{ padding: 20, gap: 12 }}>
        {!s.commitments.length && <P color={C.soft}>Nothing agreed yet. Add the first thing you'll all hold each other to.</P>}
        <Button label="Add a commitment" onPress={() => setAdding(true)} />
        {samples && <Button kind="quiet" label="Clear samples and start my own" onPress={() => setClearing(true)} />}
      </View>

      {adding && <AddCommitment onClose={() => setAdding(false)} />}
      {clearing && (
        <Sheet title="Start your own log?" onClose={() => setClearing(false)}>
          <P>This deletes every workout, goal and group entry on this phone, including anything you added.</P>
          <Button label="Delete and start fresh" onPress={() => { update(() => freshState(today)); setClearing(false); }} />
        </Sheet>
      )}
      {!!nudge && (
        <Sheet title="Send a nudge" onClose={() => setNudge('')}>
          <P>On a phone, this opens your messages with the text filled in:</P>
          <View style={{ backgroundColor: C.fill, borderRadius: 14, padding: 16 }}><P size={18}>{nudge}</P></View>
        </Sheet>
      )}
    </ScrollView>
  );
}

function AddCommitment({ onClose }: { onClose: () => void }) {
  const { update } = useStore();
  const [source, setSource] = useState<Commitment['source']>('checkin');
  const [name, setName] = useState('');
  const [times, setTimes] = useState('3');
  const [error, setError] = useState('');
  const fallback = { workouts: 'Workouts', goals: 'Hit all daily goals', checkin: '' }[source];
  const save = () => {
    const n = num(times), title = name.trim() || fallback;
    if (!title) return setError('Say what everyone is committing to.');
    if (!n || n > 7 || n % 1) return setError('Days a week must be a whole number from 1 to 7.');
    update((o) => ({ ...o, commitments: [...o.commitments, { id: uid(), name: title, perWeek: n, source }] }));
    onClose();
  };
  return (
    <Sheet title="Add a commitment" onClose={onClose}>
      <Choice options={[['checkin', 'Check in'], ['workouts', 'Workouts'], ['goals', 'Daily goals']]} value={source} onChange={setSource} />
      <P size={15} color={C.soft}>{{ checkin: 'Each person taps Check in on the days they do it.', workouts: 'Counts the days you finish a workout.', goals: 'Counts the days you meet every daily goal.' }[source]}</P>
      <Field label="What are you all committing to?" value={name} onChangeText={setName} placeholder={fallback || 'No soda'} />
      <Field label="Days a week" value={times} onChangeText={setTimes} keyboardType="number-pad" />
      {!!error && <P color={C.red} bold>{error}</P>}
      <Button label="Add for the group" onPress={save} />
    </Sheet>
  );
}
