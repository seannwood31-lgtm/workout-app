// Alerts from the group and support, on phones and browsers that allow them. On an iPhone that means the app on the Home Screen.
import { Platform } from 'react-native';
import { rpc } from './cloud';
import { DEMO } from './config';

/** install: an iPhone that first needs the app on its Home Screen. old: an iPhone that needs an update. none: can't have alerts. */
export type Alerts = 'on' | 'off' | 'blocked' | 'install' | 'old' | 'none';
const web = Platform.OS === 'web' && !DEMO && typeof navigator !== 'undefined';
const able = () => web && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const registered = async () => (able() ? (await navigator.serviceWorker.getRegistration()) ?? null : null);
const current = async () => (await registered())?.pushManager.getSubscription() ?? null;

export async function alertsNow(): Promise<Alerts> {
  if (!web) return 'none';
  if (!able()) {
    // An iPad says it is a Mac, but a Mac has no touch screen.
    const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    if (!apple) return 'none';
    return (navigator as { standalone?: boolean }).standalone ? 'old' : 'install';
  }
  if (Notification.permission === 'denied') return 'blocked';
  return Notification.permission === 'granted' && (await current()) ? 'on' : 'off';
}

const save = (sub: PushSubscription) => {
  const { endpoint, keys } = sub.toJSON();
  return rpc('save_push', { endpoint, p256dh: keys!.p256dh, auth: keys!.auth });
};
const bytes = (key: string) => Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** Call straight from a tap: the phone only asks for permission then. Resolves to the problem, or ''. */
export async function turnOn(): Promise<string> {
  if ((await Notification.requestPermission()) !== 'granted') return '';
  const key = bytes(String(await rpc('push_key')));
  await navigator.serviceWorker.register('sw.js');
  const { pushManager } = await navigator.serviceWorker.ready;
  let sub = await pushManager.getSubscription();
  const old = sub?.options.applicationServerKey;
  if (sub && old && String(new Uint8Array(old)) !== String(key)) { await sub.unsubscribe(); sub = null; }
  try {
    sub ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  } catch { return "Your phone couldn't turn on notifications. Check your connection and try again."; }
  try { await save(sub); } catch (e) { await sub.unsubscribe().catch(() => {}); throw e; }
  return '';
}
/** Stops alerts on this phone. The phone side goes even when the server can't be reached, and the server then notices. */
export async function turnOff() {
  const sub = await current();
  if (!sub) return;
  await Promise.race([rpc('drop_push', { endpoint: sub.endpoint }).catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
  await sub.unsubscribe();
}
/** Keeps the server's copy right: phones change their address now and then, and someone else may have signed in. */
export async function keepAlerts() {
  if (!able() || Notification.permission !== 'granted') return;
  const sub = await current();
  if (sub) await save(sub);
}
/** Takes a page's alerts off the lock screen once it has been read. */
export async function clearAlerts(page: string) {
  const reg = await registered();
  for (const n of (await reg?.getNotifications()) ?? []) if (n.data?.page === page) n.close();
}
/** Runs when an alert is tapped while the app is already open. */
export function onAlertTap(fn: (page: string) => void) {
  if (!able()) return () => {};
  const hear = (e: MessageEvent) => { if (typeof e.data?.open === 'string') fn(e.data.open); };
  navigator.serviceWorker.addEventListener('message', hear);
  return () => navigator.serviceWorker.removeEventListener('message', hear);
}
