import { useState } from 'react';
import { Image, Linking, Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { findMove, pictureOf, searchMoves } from './liftList';
import { PICTURES } from './pictures';
import { dose } from './plan';
import { useStore } from './store';
import { suggestWeight, type Move, type Part } from './strength';
import { Button, C, Field, H, P } from './ui';

/** The drawing of a lift. Nothing when there isn't one that fits. */
export function LiftPicture({ name, size }: { name: string; /** A small square. Left out, it fills the width. */ size?: number }) {
  const pic = pictureOf(name);
  if (!pic) return size ? <View style={{ width: size }} /> : null;
  return (
    <View style={[{ backgroundColor: C.fill, borderRadius: size ? 10 : 16, alignItems: 'center', justifyContent: 'center' }, size ? { width: size, height: size } : { padding: 12 }]}>
      <Image source={PICTURES[pic[0]]} accessibilityLabel={size ? '' : `${name}, how it looks`} resizeMode="contain" style={size ? { width: size - 6, height: size - 6 } : { width: '100%', height: 240 }} />
    </View>
  );
}
const Arrow = ({ up }: { up: boolean }) => (
  <Svg width={22} height={22} viewBox="0 0 24 24"><Path d={up ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} stroke={C.ink} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>
);

/** Every lift, folded up by body part, with a search. */
export function LiftList({ onPick, taken = [] }: { onPick: (m: Move, p: Part) => void; /** Already on the list being built. */ taken?: string[] }) {
  const [find, setFind] = useState('');
  const [open, setOpen] = useState('');
  const found = searchMoves(find), looking = !!find.trim();
  return (
    <View style={{ gap: 12 }}>
      <Field label="Find a lift" value={find} onChangeText={setFind} placeholder="Curl, chest, squat" autoCorrect={false} />
      {!found.length && <P color={C.soft}>Nothing matches. Try a body part or a simpler word.</P>}
      <View>
        {found.map(({ part, moves }) => {
          const on = looking || open === part.id;
          return (
            <View key={part.id}>
              <Pressable accessibilityRole="button" aria-expanded={on} accessibilityLabel={`${part.name} lifts`} disabled={looking} onPress={() => setOpen(on ? '' : part.id)}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 54, borderBottomWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
                <View style={{ flex: 1 }}><P size={18} bold>{part.name}</P></View>
                <P size={15} color={C.soft}>{moves.length}</P>
                {!looking && <Arrow up={on} />}
              </Pressable>
              {on && moves.map((x) => {
                const has = taken.includes(x.name.toLowerCase());
                return (
                  <Pressable key={x.name} accessibilityRole="button" accessibilityLabel={x.name} aria-disabled={has} disabled={has} onPress={() => onPick(x, part)}
                    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderColor: C.line, opacity: pressed || has ? 0.5 : 1 })}>
                    <LiftPicture name={x.name} size={68} />
                    <View style={{ flex: 1 }}><P bold>{x.name}</P><P size={14} color={C.soft}>{has ? 'Already added' : dose(x)}</P></View>
                  </Pressable>
                );
              })}
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** A dropdown for choosing one lift. */
export function LiftMenu({ value, onPick, taken, label = 'Choose a lift' }: { value?: string; onPick: (m: Move, p: Part) => void; taken?: string[]; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 12 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} aria-expanded={open} onPress={() => setOpen(!open)}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingHorizontal: 14, borderRadius: 12, borderWidth: 2, borderColor: open ? C.ink : C.line, backgroundColor: C.white, opacity: pressed ? 0.75 : 1 })}>
        <View style={{ flex: 1 }}><P size={17} bold>{value || label}</P></View>
        <Arrow up={open} />
      </Pressable>
      {open && <LiftList taken={taken} onPick={(m, p) => { setOpen(false); onPick(m, p); }} />}
    </View>
  );
}

/** The picture of a lift, how to do it and how much. */
export function LiftCard({ name, title }: { name: string; title?: boolean }) {
  const { s } = useStore();
  const hit = findMove(name), note = pictureOf(name)?.[1];
  if (!hit) return null;
  const w = suggestWeight(s, hit.move);
  return (
    <View style={{ gap: 10 }}>
      <LiftPicture name={hit.move.name} />
      {!!note && <P size={14} color={C.soft}>{note}</P>}
      {title && <H>{hit.move.name}</H>}
      <P>{hit.move.tip}</P>
      <P color={C.soft}>{hit.part.name}. {dose(hit.move)}{w ? ` at about ${w} lb` : ''}.</P>
      <View style={{ alignItems: 'flex-start' }}>
        <Button small kind="quiet" label="Watch how it's done" onPress={() => { Linking.openURL(`https://www.youtube.com/results?search_query=${encodeURIComponent(`how to do ${hit.move.name} proper form`)}`).catch(() => {}); }} />
      </View>
    </View>
  );
}
