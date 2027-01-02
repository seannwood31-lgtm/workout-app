import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Body } from './src/Body';
import { Calendar } from './src/Calendar';
import { useAdult } from './src/Adult';
import { fightsWaiting } from './src/degen';
import { Degen } from './src/Degen';
import { Group } from './src/Group';
import { Help } from './src/Help';
import { Lifts } from './src/Lifts';
import { Setup } from './src/Setup';
import { inSetup } from './src/onboarding';
import { StoreProvider, useStore } from './src/store';
import { Today } from './src/Today';
import { C, Icon, WIDTH } from './src/ui';
import { Count } from './src/Chat';
import { DEMO } from './src/config';
import { NewPassword } from './src/NewPassword';
import { opened } from './src/reset';
import { Welcome } from './src/Welcome';

const tabs = [['today', 'Today'], ['body', 'Body'], ['calendar', 'Calendar'], ['group', 'Group'], ['lifts', 'Lifts'], ['degen', 'Degen'], ['help', 'Help']] as const;

function Main() {
  const { s, today, me, group, unread, support, asked } = useStore();
  const adult = useAdult(), fights = me && group ? fightsWaiting(group.fights, me.id, adult === false) : 0;
  const waiting = support?.unread ?? 0;
  const pad = useSafeAreaInsets(), narrow = useWindowDimensions().width < 360;
  const [reset, setReset] = useState(!!opened);
  const [tab, setTab] = useState<(typeof tabs)[number][0]>('today');
  // null follows today, so the screen moves on at midnight.
  const [picked, setPicked] = useState<string | null>(null);
  // The day the calendar opens on, after planning a month.
  const [look, setLook] = useState<string | undefined>();
  const setDate = (d: string) => setPicked(d === today ? null : d);
  useEffect(() => { if (asked === 'chat') setTab('group'); if (asked === 'support') setTab('help'); }, [asked]);
  if (reset) return <><StatusBar style="dark" /><NewPassword onDone={() => setReset(false)} /></>;
  if (!me && !DEMO)
    return <><StatusBar style="light" /><Welcome onStart={(invited) => { setPicked(null); setLook(undefined); setTab(invited ? 'group' : 'today'); }} /></>;
  if (inSetup(s)) return <><StatusBar style={s.about?.at === 'finish' ? 'light' : 'dark'} /><Setup onDone={setTab} /></>;
  return (
    <View style={{ flex: 1, alignItems: 'center', backgroundColor: C.headTrack }}>
      <StatusBar style={tab === 'calendar' || tab === 'body' || tab === 'lifts' ? 'dark' : 'light'} />
      <View style={{ flex: 1, width: '100%', maxWidth: WIDTH, backgroundColor: C.bg }}>
        <View style={{ flex: 1 }}>
          {tab === 'today' && <Today key={picked ?? today} date={picked ?? today} setDate={setDate} />}
          {tab === 'body' && <Body />}
          {tab === 'calendar' && <Calendar start={look} openDay={(d) => { setDate(d); setTab('today'); }} />}
          {tab === 'group' && <Group />}
          {tab === 'degen' && <Degen />}
          {tab === 'help' && <Help />}
          {tab === 'lifts' && <Lifts openToday={() => { setPicked(null); setTab('today'); }} openCalendar={(d) => { setLook(d); setTab('calendar'); }} />}
        </View>
        <View accessibilityRole="tablist" style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: C.line, paddingBottom: pad.bottom, backgroundColor: C.bg }}>
          {tabs.map(([id, label]) => (
            <Pressable key={id} accessibilityRole="tab" aria-selected={tab === id}
              onPress={() => { if (id === 'today') setPicked(null); setLook(undefined); setTab(id); }}
              style={{ flex: 1, alignItems: 'center', paddingVertical: 9, gap: 2 }}>
              <Icon name={id} color={tab === id ? C.link : C.soft} />
              {id === 'degen' && fights > 0 && <View accessibilityLabel={`${fights} ${fights === 1 ? 'fight' : 'fights'} waiting`} style={{ position: 'absolute', top: 3, left: '56%' }}><Count n={fights} /></View>}
              {id === 'group' && unread > 0 && <View accessibilityLabel={`${unread} new in the chat`} style={{ position: 'absolute', top: 3, left: '56%' }}><Count n={unread} /></View>}
              {id === 'help' && waiting > 0 && <View accessibilityLabel={`${waiting} new in support`} style={{ position: 'absolute', top: 3, left: '56%' }}><Count n={waiting} /></View>}
              <Text numberOfLines={1} style={{ fontSize: narrow ? 10 : 11.5, fontWeight: '600', color: tab === id ? C.link : C.soft }}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

export default function App() {
  const [ready, error] = useFonts({ BarlowCondensed_700Bold });
  if (!ready && !error) return null;
  return <SafeAreaProvider><StoreProvider><Main /></StoreProvider></SafeAreaProvider>;
}
