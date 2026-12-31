import { useState } from 'react';
import { View } from 'react-native';
import { LiftCard, LiftList } from './LiftMenu';
import { addToDay } from './plan';
import { useStore } from './store';
import type { Move } from './strength';
import { Button, P, C, Sheet } from './ui';

/** Every exercise the app knows, by body part, with how to do it. */
export function Library() {
  const { s, today, updateDay } = useStore();
  const [open, setOpen] = useState<{ move: Move; part: string } | null>(null);
  const has = !!open && !!s.days[today]?.exercises.some((e) => e.name === open.move.name);
  return (
    <View style={{ padding: 20, gap: 20 }}>
      <LiftList onPick={(move, p) => setOpen({ move, part: p.name })} />
      <P size={14} color={C.soft}>Drawings by Open Exercise Art / Alex Mollard, CC BY-SA 4.0, resized and recolored.</P>
      {open && (
        <Sheet title={open.move.name} onClose={() => setOpen(null)}>
          <LiftCard name={open.move.name} />
          <Button kind={has ? 'yellow' : 'main'} disabled={has} label={has ? 'In today' : 'Add to today'} onPress={() => updateDay(today, (d) => addToDay(s, d, `${open.part} day`, [open.move]))} />
        </Sheet>
      )}
    </View>
  );
}
