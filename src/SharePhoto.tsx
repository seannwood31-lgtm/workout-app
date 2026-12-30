import { useEffect, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { BirthFields, birthText } from './BirthFields';
import { pullPhoto, rpc } from './cloud';
import { dateOf } from './logic';
import { ageOn, birthOf, MIN_AGE } from './onboarding';
import { addPhoto, ownerOf, photoData, photos, type Photo } from './photos';
import { useStore } from './store';
import { Button, C, Field, P, Sheet } from './ui';
import { Problem, useAction } from './useAction';

export const short = (d: string) => dateOf(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const Frame = ({ uri, ratio, whole }: { uri: string | null; ratio: number; whole?: boolean }) => (
  <View style={{ width: '100%', aspectRatio: ratio, borderRadius: 10, overflow: 'hidden', backgroundColor: C.fill }}>
    {uri && <Image source={{ uri }} accessibilityLabel="Progress photo" resizeMode={whole ? 'contain' : 'cover'} style={{ width: '100%', height: '100%' }} />}
  </View>
);
/** One of your own photos, from this phone. */
export function Shot({ id, ratio, whole }: { id: string; ratio: number; whole?: boolean }) {
  const [uri, setUri] = useState<string | null>(null);
  useEffect(() => { let live = true; photoData(id).then((x) => live && setUri(x)); return () => { live = false; }; }, [id]);
  return <Frame uri={uri} ratio={ratio} whole={whole} />;
}
/** A photo someone sent to the chat. */
export function SentPhoto({ id, whole }: { id: string; whole?: boolean }) {
  const [uri, setUri] = useState<string | null>(null);
  useEffect(() => { let live = true; pullPhoto(id).then((x) => live && setUri(x), () => {}); return () => { live = false; }; }, [id]);
  return <Frame uri={uri} ratio={3 / 4} whole={whole} />;
}

export const PhotoGrid = ({ list, onPick }: { list: Photo[]; onPick: (p: Photo) => void }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
    {list.map((p) => (
      <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`Photo from ${short(p.date)}`} onPress={() => onPick(p)} style={{ width: '31.5%', gap: 4 }}>
        <Shot id={p.id} ratio={3 / 4} /><P size={13} color={C.soft}>{short(p.date)}</P>
      </Pressable>
    ))}
  </View>
);

/** Sends one progress photo to the group chat: how old you are if we don't know, then which photo, then a last look. */
export function SharePhoto({ first, onSent, onClose }: { first?: Photo; onSent: () => void; onClose: () => void }) {
  const { s, me, group, today, update, sync, loadChat } = useStore();
  const owner = ownerOf(me), birth = s.about?.birth;
  const [born, setBorn] = useState(birthText());
  const [list, setList] = useState<Photo[]>([]);
  const [photo, setPhoto] = useState<Photo | null>(first ?? null);
  const [caption, setCaption] = useState('');
  const { busy, error, setError, act } = useAction();
  useEffect(() => { let live = true; photos(owner).then((x) => live && setList(x)); return () => { live = false; }; }, [owner]);
  const title = 'Send a progress pic';

  if (!birth) return (
    <Sheet title={title} onClose={onClose}>
      <P>First, when were you born? You need to be 18 or older to send progress pics. Only you can see your birth date.</P>
      <BirthFields value={born} onChange={setBorn} />
      <Problem text={error} />
      <Button label="Continue" onPress={() => {
        const key = birthOf(born.m, born.d, born.y, today);
        if (!key) return setError('Check the date, for example 4 / 27 / 2003.');
        if (ageOn(key, today) < MIN_AGE) return setError(`S&J Fitness is for people ${MIN_AGE} and up. Check the date.`);
        setError('');
        // done keeps someone who never saw the setup questions out of them.
        update((o) => ({ ...o, about: { ...o.about, birth: key, done: o.about?.done ?? today } }));
      }} />
    </Sheet>
  );
  if (ageOn(birth, today) < 18) return (
    <Sheet title={title} onClose={onClose}><P>You need to be 18 or older to send progress pics. Your photos still work as before, just for you.</P></Sheet>
  );
  if (!photo) return (
    <Sheet title={title} onClose={onClose}>
      <P color={C.soft}>{list.length ? 'Pick a photo. You get a last look before it sends.' : "You don't have any progress photos on this phone yet. Add one to send it."}</P>
      <PhotoGrid list={list} onPick={(p) => { setError(''); setPhoto(p); }} />
      <Problem text={error} />
      <Button kind={list.length ? 'quiet' : 'main'} disabled={busy} label="Add photo" onPress={() => act(async () => { const why = await addPhoto(owner, today); setList(await photos(owner)); return why; })} />
    </Sheet>
  );
  return (
    <Sheet title={`Send to ${group?.name ?? 'your group'}?`} onClose={onClose}>
      <View style={{ width: '60%', alignSelf: 'center' }}><Shot id={photo.id} ratio={3 / 4} whole /></View>
      <P>Everyone in the group will see this photo, and so will anyone who joins later. You can delete it from the chat, but someone could save it first.</P>
      <Field label="Caption (optional)" value={caption} onChangeText={setCaption} maxLength={500} />
      <Problem text={error} />
      <Button disabled={busy} label={busy ? 'Sending' : 'Send to group chat'} onPress={async () => {
        const sent = await act(async () => {
          const picture = await photoData(photo.id);
          if (!picture) return "That photo isn't on this phone anymore.";
          // The server checks the birth date, so it has to be there first.
          const why = await sync();
          if (why) return why;
          await rpc('send_photo', { caption: caption.trim(), picture });
          await loadChat();
        });
        if (sent) onSent();
      }} />
      <Button kind="quiet" disabled={busy} label="Pick another photo" onPress={() => setPhoto(null)} />
    </Sheet>
  );
}
