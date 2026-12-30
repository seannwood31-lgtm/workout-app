import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { proteinFor, recentFoods, totals, type Food } from './food';
import { uid } from './logic';
import { useStore } from './store';
import { Button, C, F, Field, H, num, P, Sheet } from './ui';

const say = (n: number) => n.toLocaleString('en-US');
const about = (f: Pick<Food, 'calories' | 'protein'>) => `${say(f.calories)} calories, ${say(f.protein)} g protein`;

/** The food section on Today: the day's totals, what was eaten, and daily targets. */
export function FoodLog({ date }: { date: string }) {
  const { s, update } = useStore();
  const [sheet, setSheet] = useState<Food | 'new' | 'targets' | null>(null);
  const list = s.food[date] ?? [], sum = totals(list);
  const save = (next: Food[]) => { update((o) => ({ ...o, food: { ...o.food, [date]: next } })); setSheet(null); };
  return (
    <View style={{ padding: 20, gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}><H>Food</H></View>
        <Button small kind="quiet" label={s.foodGoals ? 'Change targets' : 'Set targets'} onPress={() => setSheet('targets')} />
      </View>
      <View style={{ flexDirection: 'row', gap: 20 }}>
        <Total name="Calories" value={sum.calories} target={s.foodGoals?.calories ?? 0} />
        <Total name="Protein" value={sum.protein} target={s.foodGoals?.protein ?? 0} unit=" g" />
      </View>
      {list.map((f) => (
        <Pressable key={f.id} accessibilityRole="button" accessibilityLabel={`Edit ${f.name || 'food'}`} onPress={() => setSheet(f)}
          style={{ flexDirection: 'row', alignItems: 'center', minHeight: 52, borderTopWidth: 1, borderColor: C.line, paddingTop: 8 }}>
          <View style={{ flex: 1 }}><P bold>{f.name || 'Food'}</P><P size={15} color={C.soft}>{about(f)}</P></View>
          <P size={15} color={C.link} bold>Edit</P>
        </Pressable>
      ))}
      <Button label="Add food" onPress={() => setSheet('new')} />
      {sheet === 'targets' && <Targets onClose={() => setSheet(null)} />}
      {sheet && sheet !== 'targets' && (
        <FoodSheet food={sheet === 'new' ? null : sheet} recent={sheet === 'new' ? recentFoods(s) : []} onClose={() => setSheet(null)}
          onSave={(f) => save(list.some((x) => x.id === f.id) ? list.map((x) => (x.id === f.id ? f : x)) : [...list, f])}
          onRemove={(id) => save(list.filter((x) => x.id !== id))} />
      )}
    </View>
  );
}

function Total({ name, value, target, unit = '' }: { name: string; value: number; target: number; unit?: string }) {
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <P size={15} color={C.soft}>{name}</P>
      <Text style={{ fontFamily: F.big, fontSize: 40, lineHeight: 44, color: C.ink }}>{say(value)}{unit}</Text>
      {target > 0 && (
        <>
          <View style={{ height: 10, borderRadius: 5, backgroundColor: C.line, overflow: 'hidden' }}>
            <View style={{ height: 10, width: `${Math.min(100, (value / target) * 100)}%`, backgroundColor: C.main }} />
          </View>
          <P size={14} color={C.soft}>of {say(target)}{unit}</P>
        </>
      )}
    </View>
  );
}

function FoodSheet({ food, recent, onClose, onSave, onRemove }: {
  food: Food | null; recent: Food[]; onClose: () => void; onSave: (f: Food) => void; onRemove: (id: string) => void;
}) {
  const [name, setName] = useState(food?.name ?? '');
  const [calories, setCalories] = useState(food?.calories ? String(food.calories) : '');
  const [protein, setProtein] = useState(food?.protein ? String(food.protein) : '');
  const [error, setError] = useState('');
  const save = () => {
    const c = calories.trim() ? num(calories) : 0, p = protein.trim() ? num(protein) : 0;
    if (c === null || p === null) return setError('Calories and protein must be numbers.');
    if (!c && !p) return setError('Enter the calories, the protein, or both.');
    onSave({ id: food?.id ?? uid(), name: name.trim(), calories: c, protein: p });
  };
  return (
    <Sheet title={food ? 'Edit food' : 'Add food'} onClose={onClose}>
      <Field label="Food" value={name} onChangeText={setName} placeholder="Chicken and rice" />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Field label="Calories" value={calories} onChangeText={setCalories} keyboardType="decimal-pad" placeholder="550" />
        <Field label="Protein (g)" value={protein} onChangeText={setProtein} keyboardType="decimal-pad" placeholder="45" />
      </View>
      {!!error && <P color={C.red} bold>{error}</P>}
      <Button label={food ? 'Save food' : 'Add to this day'} onPress={save} />
      {food && <Button kind="danger" label="Remove food" onPress={() => onRemove(food.id)} />}
      {recent.length > 0 && <H size={22}>Eat it again</H>}
      {recent.map((f) => (
        <View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}><P bold>{f.name}</P><P size={15} color={C.soft}>{about(f)}</P></View>
          <Button small kind="quiet" label="Add again" onPress={() => onSave({ ...f, id: uid() })} />
        </View>
      ))}
    </Sheet>
  );
}

function Targets({ onClose }: { onClose: () => void }) {
  const { s, update } = useStore();
  const [calories, setCalories] = useState(s.foodGoals?.calories ? String(s.foodGoals.calories) : '');
  const [protein, setProtein] = useState(s.foodGoals?.protein ? String(s.foodGoals.protein) : '');
  const [error, setError] = useState('');
  const own = s.profile && !s.profile.sample ? proteinFor(s.profile.weightLb) : 0;
  const save = () => {
    const c = calories.trim() ? num(calories) : 0, p = protein.trim() ? num(protein) : 0;
    if (c === null || p === null) return setError('Targets must be numbers.');
    update((o) => ({ ...o, foodGoals: c || p ? { calories: c, protein: p } : null }));
    onClose();
  };
  return (
    <Sheet title="Daily food targets" onClose={onClose}>
      <P size={15} color={C.soft}>Fill in one or both. Only you can see your food and targets.</P>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Field label="Calories" value={calories} onChangeText={setCalories} keyboardType="number-pad" placeholder="2400" />
        <Field label="Protein (g)" value={protein} onChangeText={setProtein} keyboardType="number-pad" placeholder="140" />
      </View>
      {own > 0
        ? <Button kind="quiet" label={`Use ${own} g protein for your weight`} onPress={() => setProtein(String(own))} />
        : <P size={15} color={C.soft}>Enter your weight on the Body tab to get a suggested protein target.</P>}
      {!!error && <P color={C.red} bold>{error}</P>}
      <Button label="Save targets" onPress={save} />
    </Sheet>
  );
}
