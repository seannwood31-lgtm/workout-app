import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useMemo, useRef, useState } from 'react';
import { Image, PanResponder, Platform, Text, View } from 'react-native';
import { db, explain, run } from './cloud';
import { DEMO } from './config';
import { fit, slide, square, type View as Look } from './crop';
import type { Member } from './logic';
import { useStore } from './store';
import { Button, C, F, P } from './ui';
import { Problem, useAction } from './useAction';

const COLORS = ['#1746d1', '#d3222a', '#f2b705', '#1d1f24', '#0f7b83', '#8a3fb0'];
/** Someone's picture, or their initial on a color when they haven't added one. */
export function Badge({ m, members, size = 40 }: { m?: Member; members: Member[]; size?: number }) {
  const i = Math.max(0, members.findIndex((x) => x.id === m?.id)) % COLORS.length, round = { width: size, height: size, borderRadius: size / 2 };
  // Names are always written next to it, so screen readers skip it.
  if (m?.face) return <Image source={{ uri: m.face }} aria-hidden style={{ ...round, backgroundColor: C.fill }} />;
  return (
    <View aria-hidden style={{ ...round, backgroundColor: m ? COLORS[i] : C.soft, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: F.big, fontSize: size / 2, color: m && i === 2 ? C.ink : C.white }}>{m ? [...m.name][0]?.toUpperCase() : '?'}</Text>
    </View>
  );
}

type Picked = { uri: string; width: number; height: number };
const FRAME = 240, SIZE = 256;
/** On your own page: add, change or remove your picture. */
export function MyFace({ m, members }: { m: Member; members: Member[] }) {
  const { me, sync, update } = useStore();
  const [pic, setPic] = useState<Picked | null>(null);
  const [look, setLook] = useState<Look>({ x: 0.5, y: 0.5, zoom: 1 });
  const { busy, error, setError, act } = useAction();
  const now = useRef({ pic, look, from: look });
  now.current.pic = pic; now.current.look = look;
  const drag = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { now.current.from = now.current.look; },
    onPanResponderMove: (_, g) => { const { pic: p, from } = now.current; if (p) setLook(slide(p, from, g.dx / FRAME, g.dy / FRAME)); },
  }), []);

  const save = (data: string | null) => act(async () => {
    if (DEMO) { update((o) => ({ ...o, face: data ?? undefined })); return; }
    try { await run(data ? db!.from('faces').upsert({ id: me!.id, data }) : db!.from('faces').delete().eq('id', me!.id)); } catch (e) { return explain(e); }
    return sync();
  });
  const pick = async () => {
    setError('');
    try {
      const got = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
      const a = got.assets?.[0];
      if (got.canceled || !a) return;
      // Reads the real size after turning the photo upright, which the picker doesn't always report.
      const up = await ImageManipulator.manipulate(a.uri).renderAsync(), big = Math.min(1, 1200 / Math.max(up.width, up.height));
      const small = await (await ImageManipulator.manipulate(up).resize({ width: Math.round(up.width * big) }).renderAsync()).saveAsync({ compress: 0.9, format: SaveFormat.JPEG });
      setLook({ x: 0.5, y: 0.5, zoom: 1 }); setPic({ uri: small.uri, width: small.width, height: small.height });
    } catch { setError("That photo couldn't be opened. Try another one."); }
  };
  const use = async () => {
    try {
      const out = await (await ImageManipulator.manipulate(pic!.uri).crop(square(pic!, look)).resize({ width: SIZE, height: SIZE }).renderAsync()).saveAsync({ base64: true, compress: 0.75, format: SaveFormat.JPEG });
      if (!out.base64) throw new Error('empty');
      if (await save(`data:image/jpeg;base64,${out.base64.replace(/^data:[^,]*,/, '')}`)) setPic(null);
    } catch { setError("That photo couldn't be saved. Try another one."); }
  };
  const zoom = (by: number) => setLook((l) => slide(pic!, { ...l, zoom: Math.min(4, Math.max(1, l.zoom * by)) }, 0, 0));

  if (pic) {
    const at = fit(pic, look, FRAME);
    return (
      <View style={{ gap: 12, alignItems: 'center' }}>
        <P size={15} color={C.soft}>Drag the photo to line up your face.</P>
        <View {...drag.panHandlers} accessibilityLabel="Your picture, drag to move it"
          style={{ width: FRAME, height: FRAME, borderRadius: FRAME / 2, overflow: 'hidden', backgroundColor: C.fill, ...(Platform.OS === 'web' ? { touchAction: 'none', cursor: 'grab', userSelect: 'none' } as object : {}) }}>
          <Image source={{ uri: pic.uri }} style={{ position: 'absolute', ...at, pointerEvents: 'none' }} />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button kind="quiet" disabled={look.zoom <= 1} label="Zoom out" onPress={() => zoom(1 / 1.25)} />
          <Button kind="quiet" disabled={look.zoom >= 4} label="Zoom in" onPress={() => zoom(1.25)} />
        </View>
        <Problem text={error} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button kind="quiet" disabled={busy} label="Cancel" onPress={() => { setPic(null); setError(''); }} />
          <Button disabled={busy} label={busy ? 'Saving' : 'Use this picture'} onPress={use} />
        </View>
      </View>
    );
  }
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Badge m={m} members={members} size={92} />
        <View style={{ flex: 1, gap: 8, alignItems: 'flex-start' }}>
          <Button small kind={m.face ? 'quiet' : 'main'} disabled={busy} label={m.face ? 'Change picture' : 'Add profile picture'} onPress={pick} />
          {!!m.face && <Button small kind="danger" disabled={busy} label="Remove picture" onPress={() => save(null)} />}
        </View>
      </View>
      <P size={15} color={C.soft}>{DEMO ? 'Your picture stays on this phone.' : 'Only people in your group can see it.'}</P>
      <Problem text={error} />
    </View>
  );
}
