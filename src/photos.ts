// Progress photos. They stay on this phone unless the person sends one to their group's chat.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { uid } from './logic';

export type Photo = { id: string; date: string };
const list = (owner: string) => `workout-app/photos/${owner}`;
const one = (id: string) => `workout-app/photo/${id}`;
/** Small enough that a phone's browser can keep dozens. */
const WIDTH = 720;

/** Whoever is signed in, so one person never sees another's photos on a shared phone. */
export const ownerOf = (me: { id: string } | null) => me?.id ?? 'local';
const read = async (owner: string): Promise<Photo[]> => {
  try { return JSON.parse((await AsyncStorage.getItem(list(owner))) ?? '[]') as Photo[]; } catch { return []; }
};
/** Newest first. Photos taken before signing in move to the account that signs in. */
export const photos = async (owner: string): Promise<Photo[]> => {
  let mine = await read(owner);
  if (owner !== 'local') {
    const loose = await read('local');
    if (loose.length) {
      mine = [...mine, ...loose];
      await AsyncStorage.setItem(list(owner), JSON.stringify(mine));
      await AsyncStorage.removeItem(list('local'));
    }
  }
  return mine.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
};
export const photoData = (id: string) => AsyncStorage.getItem(one(id));

/** Resolves to a problem to show, or ''. Closing the picker is not a problem. */
export const addPhoto = async (owner: string, date: string): Promise<string> => {
  try {
    const got = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (got.canceled || !got.assets[0]) return '';
    const a = got.assets[0];
    let work = ImageManipulator.manipulate(a.uri);
    if (!a.width || a.width > WIDTH) work = work.resize({ width: WIDTH });
    const small = await (await work.renderAsync()).saveAsync({ base64: true, compress: 0.7, format: SaveFormat.JPEG });
    if (!small.base64) return "That photo couldn't be read. Try another one.";
    const id = uid();
    await AsyncStorage.setItem(one(id), `data:image/jpeg;base64,${small.base64.replace(/^data:[^,]*,/, '')}`);
    try { await AsyncStorage.setItem(list(owner), JSON.stringify([...(await read(owner)), { id, date }])); } catch (e) { await AsyncStorage.removeItem(one(id)); throw e; }
    return '';
  } catch (e) {
    return /quota/i.test(String(e)) ? 'This phone is out of room for photos in the app. Delete an older one first.' : "That photo couldn't be added. Try another one.";
  }
};
export const removePhoto = async (owner: string, id: string) => {
  await AsyncStorage.setItem(list(owner), JSON.stringify((await read(owner)).filter((p) => p.id !== id)));
  await AsyncStorage.removeItem(one(id));
};
export const removeAllPhotos = async (owner: string) => {
  const all = await read(owner);
  await Promise.all(all.map((p) => AsyncStorage.removeItem(one(p.id))));
  await AsyncStorage.removeItem(list(owner));
};
