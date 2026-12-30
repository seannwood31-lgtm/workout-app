import { View } from 'react-native';
import { Field } from './ui';

export type BirthText = { m: string; d: string; y: string };
export const birthText = (key?: string): BirthText => {
  const [y, m, d] = key?.split('-').map((x) => String(Number(x))) ?? ['', '', ''];
  return { m, d, y };
};
export const BirthFields = ({ value: v, onChange }: { value: BirthText; onChange: (v: BirthText) => void }) => (
  <View style={{ flexDirection: 'row', gap: 10 }}>
    <Field label="Month" value={v.m} onChangeText={(m) => onChange({ ...v, m })} keyboardType="number-pad" maxLength={2} placeholder="4" />
    <Field label="Day" value={v.d} onChangeText={(d) => onChange({ ...v, d })} keyboardType="number-pad" maxLength={2} placeholder="27" />
    <Field label="Year" value={v.y} onChangeText={(y) => onChange({ ...v, y })} keyboardType="number-pad" maxLength={4} placeholder="2003" />
  </View>
);
