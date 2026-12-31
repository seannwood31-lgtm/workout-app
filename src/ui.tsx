import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type TextInputProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { mix, shades, THEMES, type Theme, type ThemeId } from './themes';

/** Every color in the app. setColors swaps the themed ones in place, then the store redraws. */
export const C = {
  ...(THEMES.plates as Theme), red: '#d3222a', ink: '#15171c',
  soft: '#585e6b', line: '#dfe2e8', bg: '#ffffff', fill: '#eef1f6', white: '#ffffff',
};
export const setColors = (id: ThemeId) => { Object.assign(C, THEMES[id]); };
/** A muscle's color on the body figure. Gray isn't rated yet. */
export const shade = (level?: number | null) => (level == null ? '#d9dce3' : level < 0 ? mix(C.main, C.white, 0.9) : shades(C.main)[level]);
export const F = { big: 'BarlowCondensed_700Bold' };
export const WIDTH = 480;

/** A weight plate that fills around its rim as goals are met. */
export function Plate({ size, part, label, ink = C.ink, track = C.line, color = C.main, full = color, fullInk = C.onMain, ring }: {
  size: number; part: number; label?: string; ink?: string; track?: string; color?: string; full?: string; fullInk?: string; ring?: boolean;
}) {
  const w = size * 0.13, r = size / 2 - w / 2 - 1, len = 2 * Math.PI * r, all = part >= 1;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        {all ? <Circle cx={size / 2} cy={size / 2} r={size / 2 - 1} fill={full} /> : (
          <>
            <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={w} fill="none" />
            {part > 0 && (
              <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={w} fill="none"
                strokeDasharray={`${len * part} ${len}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
            )}
          </>
        )}
        {ring && <Circle cx={size / 2} cy={size / 2} r={size / 2 - 1} stroke={C.ink} strokeWidth={2} fill="none" />}
      </Svg>
      {label !== undefined && (
        <Text style={{ fontFamily: F.big, fontSize: size * 0.4, color: all ? fullInk : ink }}>{label}</Text>
      )}
    </View>
  );
}

export const Tick = ({ color = C.onMain, size = 18 }) => (
  <Svg width={size} height={size} viewBox="0 0 20 20"><Path d="M4 10.5l4 4 8-9" stroke={color} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>
);
const icons = {
  today: 'M12 3a9 9 0 100 18 9 9 0 000-18zM8 12.5l3 3 5-6',
  lifts: 'M2 12h3M19 12h3M5 7v10M8 5v14M16 5v14M19 7v10M8 12h8',
  body: 'M12 7a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM4 10l5-1h6l5 1M9 9v13M15 9v13M9 15h6',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  degen: 'M6 3h12a3 3 0 013 3v12a3 3 0 01-3 3H6a3 3 0 01-3-3V6a3 3 0 013-3zM8.2 8.2h.01M15.8 8.2h.01M12 12h.01M8.2 15.8h.01M15.8 15.8h.01',
  help: 'M12 3a9 9 0 100 18 9 9 0 000-18zM9.3 9.3a2.8 2.8 0 115 1.9c-.9 1-2.3 1.4-2.3 3M12 17.2h.01',
  photo: 'M4 8h3l2-3h6l2 3h3v11H4zM12 16.5a3.2 3.2 0 100-6.4 3.2 3.2 0 000 6.4z',
  group: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 4.5a3.5 3.5 0 010 6.5M18 14.5c2.2.8 3.5 2.7 3.5 5.5',
};
export const Icon = ({ name, color }: { name: keyof typeof icons; color: string }) => (
  <Svg width={26} height={26} viewBox="0 0 24 24"><Path d={icons[name]} stroke={color} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>
);

export const H = ({ children, color = C.ink, size = 26 }: { children: ReactNode; color?: string; size?: number }) => (
  <Text accessibilityRole="header" style={{ fontFamily: F.big, fontSize: size, lineHeight: size * 1.1, color }}>{children}</Text>
);
export const P = ({ children, color = C.ink, size = 16, bold }: { children: ReactNode; color?: string; size?: number; bold?: boolean }) => (
  <Text style={{ fontSize: size, lineHeight: size * 1.4, color, fontWeight: bold ? '600' : '400' }}>{children}</Text>
);

export function Button({ label, onPress, kind = 'main', small, disabled }: {
  label: string; onPress: () => void; kind?: 'main' | 'quiet' | 'light' | 'yellow' | 'danger'; small?: boolean; disabled?: boolean;
}) {
  const bg = { main: C.main, quiet: C.fill, light: C.white, yellow: C.accent, danger: C.fill }[kind];
  const ink = { main: C.onMain, quiet: C.ink, light: C.ink, yellow: C.onAccent, danger: C.red }[kind];
  return (
    <Pressable accessibilityRole="button" aria-disabled={disabled} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [ui.button, { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.75 : 1 }, small && { paddingHorizontal: 14 }]}>
      <Text style={{ color: ink, fontSize: small ? 15 : 17, fontWeight: '600', textAlign: 'center' }}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6, flexGrow: props.multiline ? 0 : 1, flexShrink: 1, flexBasis: 'auto' }}>
      <P size={14} color={C.soft} bold>{label}</P>
      <TextInput accessibilityLabel={label} placeholderTextColor="#6d7380" {...props} style={[ui.input, props.multiline && { minHeight: 80, textAlignVertical: 'top' }]} />
    </View>
  );
}

export function Choice<T extends string>({ options, value, onChange }: { options: [T, string][]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={{ flexDirection: 'row', backgroundColor: C.fill, borderRadius: 12, padding: 4 }}>
      {options.map(([k, label]) => (
        <Pressable key={k} accessibilityRole="button" aria-selected={k === value} onPress={() => onChange(k)}
          style={{ flex: 1, minHeight: 44, justifyContent: 'center', borderRadius: 9, backgroundColor: k === value ? C.ink : 'transparent' }}>
          <Text style={{ textAlign: 'center', fontSize: 15, fontWeight: '600', color: k === value ? C.white : C.ink }}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const pad = useSafeAreaInsets();
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={ui.shade}>
        <Pressable accessibilityLabel="Close" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[ui.sheet, { paddingBottom: pad.bottom + 20 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <View style={{ flex: 1 }}><H>{title}</H></View>
            <Button small kind="quiet" label="Close" onPress={onClose} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 16 }}>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Reads a typed number, or null when it isn't a sensible one. */
export const num = (t: string) => {
  const n = Number(t.trim().replace(',', '.'));
  return t.trim() !== '' && Number.isFinite(n) && n >= 0 && n < 1_000_000 ? n : null;
};

const ui = StyleSheet.create({
  button: { minHeight: 46, paddingHorizontal: 18, borderRadius: 12, justifyContent: 'center' },
  input: { minHeight: 48, borderRadius: 12, backgroundColor: C.fill, paddingHorizontal: 14, paddingVertical: 10, fontSize: 17, color: C.ink },
  shade: { flex: 1, backgroundColor: 'rgba(10,14,28,.6)', justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: WIDTH, maxHeight: '90%', backgroundColor: C.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20 },
});
