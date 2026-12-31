import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { dateOf, monthGrid } from './logic';
import { useStore } from './store';
import { C, H } from './ui';

export const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
export const short = (d: string) => dateOf(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
type Cell = { fill?: boolean; dot?: boolean; off?: boolean; label?: string; press?: () => void };
/** A month to tap or to look at, up to a year ahead. */
export function Month({ start, onMonth, cell }: { start: string; onMonth?: (dates: string[]) => void; cell: (d: string) => Cell }) {
  const { today } = useStore();
  const [at, setAt] = useState(() => new Date(dateOf(start).getFullYear(), dateOf(start).getMonth(), 1, 12));
  const now = dateOf(today), ahead = (at.getFullYear() - now.getFullYear()) * 12 + at.getMonth() - now.getMonth();
  const move = (n: number) => {
    const next = new Date(at.getFullYear(), at.getMonth() + n, 1, 12);
    setAt(next); onMonth?.(datesOf(next));
  };
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1 }}><H size={22}>{at.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</H></View>
        <Turn label="Previous month" sign="‹" off={ahead <= 0} onPress={() => move(-1)} />
        <Turn label="Next month" sign="›" off={ahead >= 12} onPress={() => move(1)} />
      </View>
      <View style={{ flexDirection: 'row', marginTop: 8 }}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <Text key={i} style={{ flex: 1, textAlign: 'center', fontSize: 14, color: C.soft }}>{d}</Text>)}
      </View>
      {monthGrid(at.getFullYear(), at.getMonth()).map((week, w) => (
        <View key={w} style={{ flexDirection: 'row' }}>
          {week.map((d, i) => {
            if (!d) return <View key={i} style={{ flex: 1 }} />;
            const c = cell(d);
            return (
              <Pressable key={d} disabled={c.off || !c.press} accessibilityRole={c.press ? 'checkbox' : undefined} aria-checked={c.press ? !!c.fill : undefined} aria-disabled={c.off}
                accessibilityLabel={`${short(d)}${c.label ? `, ${c.label}` : ''}`} onPress={c.press} style={{ flex: 1, alignItems: 'center', paddingVertical: 3, minHeight: 56 }}>
                <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: c.fill ? C.main : 'transparent', borderWidth: d === today ? 2 : 0, borderColor: C.ink }}>
                  <Text style={{ fontSize: 16, fontWeight: '600', color: c.fill ? C.onMain : c.off ? '#a4abba' : C.ink }}>{dateOf(d).getDate()}</Text>
                </View>
                {c.label ? <Text numberOfLines={1} style={{ fontSize: 11, color: C.soft, maxWidth: '100%' }}>{c.label}</Text>
                  : <View style={{ width: 6, height: 6, borderRadius: 3, marginTop: 3, backgroundColor: c.dot ? C.ink : 'transparent' }} />}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
export const datesOf = (d: Date) => monthGrid(d.getFullYear(), d.getMonth()).flat().filter((x): x is string => !!x);
const Turn = ({ label, sign, off, onPress }: { label: string; sign: string; off: boolean; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} aria-disabled={off} disabled={off} onPress={onPress}
    style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.fill, opacity: off ? 0.4 : 1, alignItems: 'center', justifyContent: 'center' }}>
    <Text style={{ fontSize: 26, lineHeight: 30, color: C.ink }}>{sign}</Text>
  </Pressable>
);

export const Chip = ({ label, on, role, onPress }: { label: string; on: boolean; role: 'checkbox' | 'radio'; onPress: () => void }) => (
  <Pressable accessibilityRole={role} aria-checked={on} accessibilityLabel={label} onPress={onPress}
    style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 22, backgroundColor: on ? C.main : C.fill }}>
    <Text style={{ fontSize: 15, fontWeight: '600', color: on ? C.onMain : C.ink }}>{label}</Text>
  </Pressable>
);
