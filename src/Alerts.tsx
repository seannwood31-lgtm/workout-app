import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import { alertsNow, turnOff, turnOn, type Alerts } from './push';
import { Button, C, H, P } from './ui';
import { Problem, useAction } from './useAction';

const LATER = 'workout-app/alerts-later';

export function useAlerts() {
  const [state, setState] = useState<Alerts>('none');
  // Hidden until it is known that "Not now" wasn't tapped before.
  const [later, setLater] = useState(true);
  const { busy, error, act } = useAction();
  const look = useCallback(() => alertsNow().then(setState, () => setState('none')), []);
  useEffect(() => {
    look();
    AsyncStorage.getItem(LATER).then((v) => setLater(!!v), () => {});
    // They may be back from changing it in the phone's settings.
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') look(); });
    return () => sub.remove();
  }, [look]);
  return {
    state, later, busy, error,
    on: () => act(async () => { try { return await turnOn(); } finally { await look(); } }),
    off: () => act(async () => { try { await turnOff(); } finally { await look(); } }),
    notNow: () => { setLater(true); AsyncStorage.setItem(LATER, '1').catch(() => {}); },
  };
}
type Props = { alerts: ReturnType<typeof useAlerts> };

const Steps = ({ state }: { state: Alerts }) => (
  <P size={15}>{{
    install: '1. In Safari, tap the Share button, then Add to Home Screen.\n2. Open S&J Fitness from your Home Screen and sign in.\n3. Come back to this tab and turn on notifications.',
    old: 'Your iPhone needs iOS 16.4 or newer for this. Update it in Settings, General, Software Update.',
    blocked: 'Notifications are blocked for S&J Fitness. On an iPhone, open Settings, Notifications, S&J Fitness, and allow them. In a browser, allow them in its settings for this site.',
    off: 'Know right away when someone writes in your group chat, nudges you or answers you in support.', on: 'This phone gets an alert for group chat messages, nudges and support.', none: '',
  }[state]}</P>
);

/** Offers alerts under the group chat and the support chat, until they are on or turned down. */
export function AlertsCard({ alerts: a }: Props) {
  if (a.later || !(a.state === 'off' || a.state === 'install')) return null;
  return (
    <View style={{ backgroundColor: C.fill, borderRadius: 16, padding: 16, gap: 12 }}>
      <H size={22}>Get notifications</H>
      <Steps state={a.state} />
      <Problem text={a.error} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {a.state === 'off' && <View style={{ flex: 1 }}><Button disabled={a.busy} label="Turn on" onPress={a.on} /></View>}
        <Button kind="light" label={a.state === 'off' ? 'Not now' : 'Got it'} onPress={a.notNow} />
      </View>
    </View>
  );
}
/** The same switch in Settings, where it always is. */
export function AlertsSetting({ alerts: a }: Props) {
  if (a.state === 'none') return null;
  return (
    <View style={{ gap: 10 }}>
      <H size={22}>Notifications</H>
      <Steps state={a.state} />
      <Problem text={a.error} />
      {a.state === 'off' && <Button disabled={a.busy} label="Turn on notifications" onPress={a.on} />}
      {a.state === 'on' && <Button kind="quiet" disabled={a.busy} label="Turn off notifications" onPress={a.off} />}
    </View>
  );
}
