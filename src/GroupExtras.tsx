import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { addDays, challengeStanding, dateOf, leaderboard, weekOf, type Commitment, type Crew, type Member, type Post } from './logic';
import { Badge } from './Face';
import { useStore } from './store';
import { Button, C, Choice, F, Field, H, num, P, Sheet, Tick } from './ui';

const short = (d: string) => dateOf(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

/** all is everyone in the group's order, so colors match the member list. */
export function Leaderboard({ crew, members, all }: { crew: Crew; members: Member[]; all: Member[] }) {
  const { today } = useStore();
  const rows = leaderboard(crew, members, today);
  return (
    <View style={{ padding: 20, gap: 10, backgroundColor: C.fill }}>
      <H>This week's points</H>
      <P size={15} color={C.soft}>Everyone's daily Discipline Scores added up, Monday to Sunday, plus what they won or lost on the Degen tab.</P>
      {rows.map(({ member: m, points, place, earned, gamble }) => (
        <View key={m.id} accessibilityLabel={`${place}. ${m.name}, ${points} points${gamble ? `, ${earned} earned and ${Math.abs(gamble)} ${gamble > 0 ? 'won' : 'lost'} gambling` : ''}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: place === 1 && points > 0 ? C.accent : C.white, borderRadius: 12, paddingHorizontal: 14, minHeight: 54 }}>
          <Text style={{ fontFamily: F.big, fontSize: 26, minWidth: 20, color: place === 1 && points > 0 ? C.onAccent : C.ink }}>{place}</Text>
          <Badge m={m} members={all} size={36} />
          <View style={{ flex: 1 }}><P bold color={place === 1 && points > 0 ? C.onAccent : C.ink}>{m.name}</P>{gamble !== 0 && <P size={14} color={place === 1 && points > 0 ? C.onAccent : C.soft}>{earned} earned, {gamble > 0 ? `+${gamble}` : `−${-gamble}`} gambling</P>}</View>
          <Text style={{ fontFamily: F.big, fontSize: 26, color: place === 1 && points > 0 ? C.onAccent : C.ink }}>{points}</Text>
        </View>
      ))}
    </View>
  );
}

export function Challenge({ c, crew, members, mine, canDrop, onCheckIn, onDrop }: {
  c: Commitment; crew: Crew; members: Member[]; mine: string; canDrop: boolean; onCheckIn: (on: boolean) => void; onDrop: () => void;
}) {
  const { today } = useStore();
  const [sure, setSure] = useState(false);
  const all = members.map((m) => ({ m, ...challengeStanding(crew, m.id, c, today) })).sort((a, b) => b.count - a.count);
  const { day, over } = all[0] ?? { day: 0, over: false };
  const on = crew.checkIns.some((x) => x.member === mine && x.commitment === c.id && x.date === today);
  return (
    <View style={{ borderWidth: 1, borderColor: C.line, borderRadius: 16, padding: 16, gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <H>{c.name}</H>
          <P size={15} color={C.soft}>{over ? 'Finished' : day ? `Day ${day} of ${c.days}` : `${c.days} days, starts ${short(c.starts!)}`}. {{ goals: 'Counts Perfect Days', workouts: 'Counts finished workouts', checkin: 'Check in each day' }[c.source]}</P>
        </View>
        {c.source === 'checkin' && day > 0 && !over && <Button small kind={on ? 'yellow' : 'main'} label={on ? 'Checked in' : 'Check in'} onPress={() => onCheckIn(on)} />}
      </View>
      {all.map(({ m, hits, count }) => (
        <View key={m.id} accessibilityLabel={`${m.name}: ${count} of ${c.days} days`} style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}><P bold>{m.name}</P></View>
            <Text style={{ fontFamily: F.big, fontSize: 24, color: C.ink }}>{count}/{c.days}</Text>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 3 }}>
            {hits.map((h, i) => {
              const d = addDays(c.starts!, i);
              return <View key={i} style={{ width: 16, height: 16, borderRadius: 4, backgroundColor: h ? C.main : d < today ? '#d3d8e2' : C.fill, borderWidth: d === today ? 2 : 0, borderColor: C.ink }} />;
            })}
          </View>
        </View>
      ))}
      {canDrop && <Button small kind="danger" label={sure ? `Yes, end ${c.name}` : 'End challenge'} onPress={() => (sure ? onDrop() : setSure(true))} />}
    </View>
  );
}

const IDEAS: [string, Commitment['source'], string][] = [
  ['30 Days of Discipline', 'goals', 'Meet every daily goal'],
  ['30 Days of Prayer', 'checkin', 'Pray every day'],
  ['30 Days of Scripture', 'checkin', 'Read every day'],
  ['30 Days of Movement', 'checkin', 'Move for 30 minutes, any way you like'],
];
export function NewChallenge({ onClose, onSave }: { onClose: () => void; onSave: (c: Omit<Commitment, 'id'>) => Promise<string> }) {
  const { today } = useStore();
  const [name, setName] = useState('');
  const [source, setSource] = useState<Commitment['source']>('checkin');
  const [days, setDays] = useState('30');
  const [when, setWhen] = useState<'today' | 'tomorrow' | 'monday'>('today');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const n = num(days);
    if (!name.trim()) return setError('Give the challenge a name.');
    if (!n || n % 1 || n < 7 || n > 90) return setError('A challenge runs from 7 to 90 days.');
    setBusy(true);
    const problem = await onSave({ name: name.trim(), perWeek: 7, source, days: n, starts: { today, tomorrow: addDays(today, 1), monday: addDays(weekOf(today)[0], 7) }[when] });
    setBusy(false);
    if (problem) setError(problem); else onClose();
  };
  return (
    <Sheet title="Start a challenge" onClose={onClose}>
      {IDEAS.map(([n, src, about]) => (
        <Pressable key={n} accessibilityRole="button" accessibilityLabel={n} onPress={() => { setName(n); setSource(src); setDays('30'); setError(''); }}
          style={({ pressed }) => ({ backgroundColor: C.fill, borderRadius: 14, padding: 14, borderWidth: 2, borderColor: name === n ? C.ink : C.fill, opacity: pressed ? 0.75 : 1 })}>
          <P bold>{n}</P><P size={15} color={C.soft}>{about}</P>
        </Pressable>
      ))}
      <Field label="Challenge name" value={name} onChangeText={setName} placeholder="Or make your own" maxLength={80} />
      <Choice options={[['checkin', 'Check in'], ['goals', 'Perfect Days'], ['workouts', 'Workouts']]} value={source} onChange={setSource} />
      <Field label="How many days" value={days} onChangeText={setDays} keyboardType="number-pad" />
      <Choice options={[['today', 'Today'], ['tomorrow', 'Tomorrow'], ['monday', 'Monday']]} value={when} onChange={setWhen} />
      {!!error && <P color={C.red} bold>{error}</P>}
      <Button disabled={busy} label="Start for the group" onPress={save} />
    </Sheet>
  );
}

export type WallActions = {
  add: (kind: Post['kind'], text: string) => Promise<string>;
  tap: (p: Post, on: boolean) => void;
  answer: (p: Post) => void;
  remove: (p: Post) => void;
};
export function Wall({ posts, members, mine, owner, actions }: { posts: Post[]; members: Member[]; mine: string; owner: boolean; actions: WallActions }) {
  const [kind, setKind] = useState<Post['kind']>('prayer');
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState('');
  const send = async () => {
    if (!text.trim()) return setError(kind === 'prayer' ? 'Write what you want prayer for.' : 'Write what went well.');
    setBusy(true);
    const problem = await actions.add(kind, text.trim());
    setBusy(false); setError(problem);
    if (!problem) setText('');
  };
  return (
    <View style={{ padding: 20, gap: 16 }}>
      <Choice options={[['prayer', 'Prayer request'], ['win', 'Win']]} value={kind} onChange={setKind} />
      <Field multiline label={kind === 'prayer' ? 'What can the group pray for?' : 'What went well?'} value={text} onChangeText={setText} maxLength={500} />
      {!!error && <P color={C.red} bold>{error}</P>}
      <Button disabled={busy} label="Share with the group" onPress={send} />
      {!posts.length && <P color={C.soft}>Nothing shared yet. Everyone in the group can see what goes here.</P>}
      {posts.map((p) => {
        const own = p.member === mine, on = p.taps.includes(mine), prayer = p.kind === 'prayer', n = p.taps.length;
        return (
          <View key={p.id} style={{ borderTopWidth: 1, borderColor: C.line, paddingTop: 14, gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Badge m={members.find((m) => m.id === p.member)} members={members} size={32} />
              <View style={{ flex: 1 }}><P size={14} color={C.soft} bold>{members.find((m) => m.id === p.member)?.name ?? 'Someone'} · {prayer ? 'Prayer request' : 'Win'} · {new Date(p.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</P></View>
            </View>
            <P size={18}>{p.text}</P>
            {p.answered && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Tick color={C.ink} /><P bold>Answered</P></View>}
            {n > 0 && <P size={15} color={C.soft}>{n} {n === 1 ? 'person' : 'people'} {prayer ? 'prayed' : 'cheered'}</P>}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {!own && <Button small kind={on ? 'yellow' : 'quiet'} label={prayer ? (on ? 'Prayed' : 'I prayed') : (on ? 'Cheered' : 'Cheer')} onPress={() => actions.tap(p, on)} />}
              {own && prayer && !p.answered && <Button small kind="quiet" label="Mark answered" onPress={() => actions.answer(p)} />}
              {(own || owner) && <Button small kind="danger" label={sure === p.id ? 'Yes, delete it' : 'Delete'} onPress={() => (sure === p.id ? actions.remove(p) : setSure(p.id))} />}
            </View>
          </View>
        );
      })}
    </View>
  );
}
