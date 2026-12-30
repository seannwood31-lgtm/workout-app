import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { addToDay, dose } from './plan';
import { useStore } from './store';
import { PARTS, suggestWeight, type Move } from './strength';
import { Button, C, Field, H, P, Sheet } from './ui';

/** Every exercise the app knows, by body part, with how to do it. */
export function Library() {
  const { s, today, updateDay } = useStore();
  const [find, setFind] = useState('');
  const [open, setOpen] = useState<{ move: Move; part: string } | null>(null);
  const words = find.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const parts = PARTS.map((p) => ({ ...p, moves: [...p.moves, ...p.home.filter((x) => !p.moves.some((y) => y.name === x.name))].filter((m) => words.every((w) => `${m.name} ${p.name}`.toLowerCase().includes(w))) })).filter((p) => p.moves.length);
  const has = !!open && !!s.days[today]?.exercises.some((e) => e.name === open.move.name);
  const w = open ? suggestWeight(s, open.move) : 0;
  return (
    <View style={{ padding: 20, gap: 20 }}>
      <Field label="Find an exercise" value={find} onChangeText={setFind} placeholder="Curl, chest, squat" autoCorrect={false} />
      {!parts.length && <P color={C.soft}>Nothing matches. Try a body part or a simpler word.</P>}
      {parts.map((p) => (
        <View key={p.id} style={{ gap: 2 }}>
          <H size={22}>{p.name}</H>
          {p.moves.map((m) => (
            <Pressable key={m.name} accessibilityRole="button" accessibilityLabel={`How to do ${m.name}`} onPress={() => setOpen({ move: m, part: p.name })}
              style={({ pressed }) => ({ minHeight: 56, justifyContent: 'center', borderBottomWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
              <P bold>{m.name}</P><P size={14} color={C.soft}>{dose(m)}</P>
            </Pressable>
          ))}
        </View>
      ))}
      {open && (
        <Sheet title={open.move.name} onClose={() => setOpen(null)}>
          <P>{open.move.tip}</P>
          <P color={C.soft}>{open.part}. {dose(open.move)}{w ? ` at about ${w} lb` : ''}.</P>
          <Button kind="quiet" label="Watch how it's done" onPress={() => { Linking.openURL(`https://www.youtube.com/results?search_query=${encodeURIComponent(`how to do ${open.move.name} proper form`)}`).catch(() => {}); }} />
          <Button kind={has ? 'yellow' : 'main'} disabled={has} label={has ? 'In today' : 'Add to today'} onPress={() => updateDay(today, (d) => addToDay(s, d, `${open.part} day`, [open.move]))} />
        </Sheet>
      )}
    </View>
  );
}
