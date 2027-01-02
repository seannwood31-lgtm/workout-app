import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertsCard, AlertsSetting, useAlerts } from './Alerts';
import { Count, useFreeArea } from './Chat';
import { explain, pullSupport, pullSupportInbox, rpc, type SupportChat, type SupportMessage } from './cloud';
import { keyOf } from './logic';
import { useStore } from './store';
import { Button, C, H, P, WIDTH } from './ui';
import { Problem, useAction } from './useAction';

const MAX = 1000;
const when = (at: string) => {
  const d = new Date(at);
  return keyOf(d) === keyOf(new Date()) ? d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    : d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
};

/** The support part of the Help tab: a chat with the people who run the app or, for them, everyone's chats. */
export function Support() {
  const { support, offline, asked, ask } = useStore();
  const alerts = useAlerts();
  const [open, setOpen] = useState(false);
  // An alert was tapped. Support goes to the list of chats, since the alert doesn't say whose it was.
  useEffect(() => {
    if (asked !== 'support' || !support) return;
    if (!support.staff) setOpen(true);
    ask(null);
  }, [asked, ask, support]);
  if (!support) return <View style={{ gap: 12 }}><H>Ask for help</H><P color={C.soft}>{offline || 'Connecting to support...'}</P></View>;
  if (support.staff) return <View style={{ gap: 24 }}><Inbox unread={support.unread} /><AlertsSetting alerts={alerts} /></View>;
  return (
    <View style={{ gap: 12 }}>
      <H>Ask for help</H>
      <P>Stuck, or something looks wrong? Message the people who run S&J Fitness and they'll answer here as soon as they can.</P>
      <Row title="Chat with support" line={support.unread ? 'You have a new answer' : 'Only you and support can read it'} unread={support.unread} onPress={() => setOpen(true)} />
      <AlertsCard alerts={alerts} />
      {open && <SupportScreen title="Support" onClose={() => setOpen(false)} />}
    </View>
  );
}

function Inbox({ unread }: { unread: number }) {
  const [chats, setChats] = useState<SupportChat[] | null>(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<SupportChat | null>(null);
  const load = useCallback(async () => {
    try { setChats(await pullSupportInbox()); setError(''); } catch (e) { setError(explain(e)); }
  }, []);
  // Checks often while this tab is open, and again when a chat closes or a message comes in.
  useEffect(() => {
    if (open) return;
    load();
    const t = setInterval(load, 10_000);
    return () => clearInterval(t);
  }, [load, open, unread]);
  return (
    <View style={{ gap: 12 }}>
      <H>Support messages</H>
      <P>Questions from people using the app. Everyone on support sees all of these.</P>
      <Problem text={error} />
      {chats?.length === 0 && <P color={C.soft}>No messages yet. New ones show up here, with a number on the Help tab.</P>}
      {chats?.map((c) => (
        <Row key={c.person} title={c.name} line={`${c.fromSupport ? 'Answered' : 'Needs an answer'}: ${c.text}`} unread={c.unread} onPress={() => setOpen(c)} />
      ))}
      {open && <SupportScreen title={open.name} who={open.person} onClose={() => setOpen(null)} />}
    </View>
  );
}

const Row = ({ title, line, unread, onPress }: { title: string; line: string; unread: number; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={unread ? `${title}, ${unread} new` : title} onPress={onPress}
    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: C.fill, opacity: pressed ? 0.7 : 1 })}>
    <View style={{ flex: 1 }}>
      <H size={24}>{title}</H>
      <Text numberOfLines={1} style={{ fontSize: 15, lineHeight: 21, color: C.soft }}>{line}</Text>
    </View>
    {unread > 0 && <Count n={unread} />}
    <Text style={{ fontSize: 26, color: C.soft }}>›</Text>
  </Pressable>
);

/** One support chat. who is set when support opens someone's. */
function SupportScreen({ title, who, onClose }: { title: string; who?: string; onClose: () => void }) {
  const { loadSupport } = useStore();
  const pad = useSafeAreaInsets(), area = useFreeArea();
  const [chat, setChat] = useState<SupportMessage[] | null>(null);
  const [offline, setOffline] = useState('');
  const [text, setText] = useState('');
  const { busy, error, act } = useAction();
  const list = useRef<ScrollViewInstance>(null), atEnd = useRef(true);
  const load = useCallback(async () => {
    try {
      const got = await pullSupport(who);
      setChat(got); setOffline('');
      const last = got[got.length - 1];
      if (last && got.some((m) => m.fromSupport !== !!who && !m.seen)) { await rpc('see_support', { upto: last.id, who: who ?? null }); await loadSupport(); }
    } catch (e) { setOffline(explain(e)); }
  }, [who, loadSupport]);
  useEffect(() => {
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [load]);
  const toEnd = () => { if (atEnd.current) list.current?.scrollToEnd({ animated: false }); };
  useEffect(() => { const t = setTimeout(toEnd, 50); return () => clearTimeout(t); }, [area]);
  const send = async () => {
    if (!text.trim()) return;
    atEnd.current = true;
    if (await act(async () => { await rpc('send_support', { message: text.trim(), who: who ?? null }); })) { setText(''); load(); }
  };
  const lastOwn = chat?.filter((m) => m.fromSupport === !!who).pop();
  return (
    <Modal animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[{ backgroundColor: C.bg, width: '100%', maxWidth: WIDTH, alignSelf: 'center' }, area ? { position: 'absolute', ...area } : { flex: 1 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.panel, paddingHorizontal: 20, paddingBottom: 14, paddingTop: pad.top + 14 }}>
          <View style={{ flex: 1 }}><H color={C.white}>{title}</H></View>
          <Button small kind="light" label="Close" onPress={onClose} />
        </View>
        <ScrollView ref={list} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', padding: 16, gap: 10 }}
          scrollEventThrottle={100} onContentSizeChange={toEnd}
          onScroll={({ nativeEvent: e }) => { atEnd.current = e.contentOffset.y + e.layoutMeasurement.height > e.contentSize.height - 80; }}>
          {chat?.length === 0 && <P color={C.soft}>What can we help with? Say what you were doing and what happened. Your group can't see this chat.</P>}
          {chat?.map((m) => {
            const own = m.fromSupport === !!who;
            return (
              <View key={m.id} style={{ alignSelf: own ? 'flex-end' : 'flex-start', maxWidth: '84%', gap: 4, alignItems: own ? 'flex-end' : 'flex-start' }}>
                {m.fromSupport && <P size={14} color={C.soft} bold>{m.by ?? 'Support'}</P>}
                <View style={{ borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: own ? C.main : C.fill }}>
                  <Text selectable style={{ fontSize: 17, lineHeight: 23, color: own ? C.onMain : C.ink, ...(Platform.OS === 'web' ? { wordBreak: 'break-word' } as object : {}) }}>{m.text}</Text>
                </View>
                <P size={13} color={C.soft}>{when(m.at)}{m === lastOwn && m.seen ? ' · Seen' : ''}</P>
              </View>
            );
          })}
        </ScrollView>
        <View style={{ borderTopWidth: 1, borderColor: C.line, padding: 12, gap: 8, paddingBottom: 12 + (area ? 0 : pad.bottom) }}>
          <Problem text={error || offline} />
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
            <TextInput accessibilityLabel="Message" placeholder={who ? 'Write an answer' : 'Message support'} placeholderTextColor="#6d7380" multiline numberOfLines={text.length > 32 || text.includes('\n') ? 3 : 1} maxLength={MAX}
              value={text} onChangeText={setText} style={{ flex: 1, minHeight: 46, borderRadius: 12, backgroundColor: C.fill, paddingHorizontal: 14, paddingVertical: 11, fontSize: 17, lineHeight: 24, color: C.ink }} />
            <Button disabled={busy || !text.trim()} label="Send" onPress={send} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
