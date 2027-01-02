import { useState } from 'react';
import { Linking, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GUIDE_URL } from './config';
import { useStore } from './store';
import { Support } from './Support';
import { Button, C, H, P } from './ui';

/** Opens the how-to slideshow, and the support chat once signed in. */
export function Help() {
  const { me } = useStore();
  const pad = useSafeAreaInsets();
  const [stuck, setStuck] = useState(false);
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={{ backgroundColor: C.panel, paddingTop: pad.top + 16, paddingHorizontal: 20, paddingBottom: 22 }}><H color={C.white} size={42}>Help</H></View>
      <View style={{ padding: 20, gap: 16 }}>
        <H>How to use the app</H>
        <P>The slideshow goes through every tab with pictures: logging a workout, planning your month, joining your group and the rest.</P>
        <Button label="Open the slideshow" onPress={() => { Linking.openURL(GUIDE_URL).then(() => setStuck(false), () => setStuck(true)); }} />
        <P size={15} color={C.soft}>It opens in a new page. Come back here when you're done.</P>
        {stuck && <P color={C.red} bold>It couldn't open. Check your connection and try again.</P>}
        {me && <View style={{ marginTop: 16 }}><Support /></View>}
      </View>
    </ScrollView>
  );
}
