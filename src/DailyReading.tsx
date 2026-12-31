import { useState } from 'react';
import { Linking, View } from 'react-native';
import { officialUrl, opening, type Passage, type Reading } from './readings';
import { Button, C, H, P } from './ui';

const Words = ({ text }: { text: string }) => <View style={{ gap: 12 }}>{text.split('\n\n').map((p, i) => <P key={i} size={17}>{p}</P>)}</View>;
const open = (url: string) => { Linking.openURL(url).catch(() => {}); };

/** The day's Gospel, with the other readings and the official text one tap away. */
export function DailyReading({ date, today, reading, chapter }: { date: string; today: string; reading: Reading; /** Adds a link to the whole chapter. */ chapter?: boolean }) {
  const [whole, setWhole] = useState(false);
  const [more, setMore] = useState(false);
  const { gospel, others } = reading, start = opening(gospel.text), book = gospel.ref.replace(/:.*$/, '');
  const part = (p: Passage, title: string) => <View key={title} style={{ gap: 8 }}><P size={14} color={C.soft} bold>{title}</P><H size={24}>{p.ref}</H><Words text={p.text} /></View>;
  return (
    <>
      <P size={14} color={C.soft} bold>{date === today ? "Today's Gospel" : 'Gospel'}: {reading.name}</P>
      <H size={26}>{gospel.ref}</H>
      <Words text={whole ? gospel.text : start} />
      {start !== gospel.text && !whole && <View style={{ alignItems: 'flex-start' }}><Button small kind="light" label="Keep reading" onPress={() => setWhole(true)} /></View>}
      {more && others.map((o) => part(o, o.kind))}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {others.length > 0 && <Button small kind="light" label={more ? 'Hide other readings' : 'Other readings'} onPress={() => setMore(!more)} />}
        {chapter && <Button small kind="light" label={`Read all of ${book}`} onPress={() => open(`https://www.biblegateway.com/passage/?search=${encodeURIComponent(book)}&version=WEB`)} />}
        <Button small kind="light" label="Official text" onPress={() => open(officialUrl(date))} />
      </View>
      <P size={14} color={C.soft}>The Catholic Church's readings for the day, in the World English Bible. "Official text" opens the wording used at Mass, from the US bishops.</P>
    </>
  );
}
