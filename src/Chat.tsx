import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Share, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { keyOf, type Member, type Message } from './logic';
import { Badge } from './Face';
import { SentPhoto, SharePhoto } from './SharePhoto';
import { useStore } from './store';
import { Button, C, Field, H, Icon, P, Sheet, WIDTH } from './ui';
import { Problem, useAction } from './useAction';

const MAX = 500;
const time = (at: string) => new Date(at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const dayOf = (at: string) => new Date(at).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
const nameOf = (members: Member[], id?: string) => members.find((m) => m.id === id)?.name ?? 'Someone';

/** The part of a web page the keyboard leaves free. Safari slides the page under the keyboard instead of shrinking it. */
export function useFreeArea() {
  const [area, setArea] = useState<{ top: number; height: number } | null>(null);
  useEffect(() => {
    const v = Platform.OS === 'web' ? window.visualViewport : null;
    if (!v) return;
    const look = () => setArea(window.innerHeight - v.height > 120 && v.scale === 1 ? { top: v.offsetTop, height: v.height } : null);
    v.addEventListener('resize', look); v.addEventListener('scroll', look);
    return () => { v.removeEventListener('resize', look); v.removeEventListener('scroll', look); };
  }, []);
  return area;
}

/** Opens the chat from the Group tab, with the newest message and how many are unread. */
export function ChatRow({ chat, members, mine, unread, onPress }: { chat: Message[]; members: Member[]; mine: string; unread: number; onPress: () => void }) {
  const last = chat[chat.length - 1];
  const who = last && (last.member === mine ? 'You' : nameOf(members, last.member));
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={unread ? `Group chat, ${unread} new` : 'Group chat'} onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: C.fill, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ flex: 1 }}>
        <H size={24}>Group chat</H>
        <Text numberOfLines={1} style={{ fontSize: 15, lineHeight: 21, color: C.soft }}>
          {!last ? 'Say hi to everyone' : last.photo ? `${who} sent a progress pic` : last.nudged === mine ? `${who} nudged you: ${last.text}` : `${who}: ${last.text}`}
        </Text>
      </View>
      {unread > 0 && <Count n={unread} />}
      <Text style={{ fontSize: 26, color: C.soft }}>›</Text>
    </Pressable>
  );
}
export const Count = ({ n }: { n: number }) => (
  <View style={{ minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: C.red }}>
    <Text style={{ fontSize: 13, fontWeight: '700', color: C.white }}>{n > 99 ? '99+' : n}</Text>
  </View>
);

export function ChatScreen({ title, chat, members, mine, owner, onSend, onRemove, onClose }: {
  title: string; chat: Message[]; members: Member[]; mine: string; owner: boolean;
  onSend: (text: string) => Promise<string>; onRemove: (m: Message) => Promise<string>; onClose: () => void;
}) {
  const { loadChat, readChat } = useStore();
  const pad = useSafeAreaInsets(), area = useFreeArea();
  const [text, setText] = useState('');
  const [picked, setPicked] = useState('');
  const [sending, setSending] = useState(false);
  const [view, setView] = useState<Message | null>(null);
  const { busy, error, act } = useAction();
  const list = useRef<ScrollViewInstance>(null), atEnd = useRef(true);
  const last = chat[chat.length - 1]?.at;
  useEffect(() => { if (last) readChat(last); }, [last, readChat]);
  // Checks often while the chat is open. The rest of the app syncs every 30 seconds.
  useEffect(() => {
    loadChat();
    const t = setInterval(loadChat, 4000);
    return () => clearInterval(t);
  }, [loadChat]);
  const toEnd = () => { if (atEnd.current) list.current?.scrollToEnd({ animated: false }); };
  useEffect(() => { const t = setTimeout(toEnd, 50); return () => clearTimeout(t); }, [area]);
  const send = async () => {
    if (!text.trim()) return;
    atEnd.current = true;
    if (await act(() => onSend(text.trim()))) setText('');
  };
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
          {!chat.length && <P color={C.soft}>No messages yet. Only people in this group can read what's here. Nudges show up here too.</P>}
          {chat.map((m, i) => {
            const own = m.member === mine, forMe = m.nudged === mine, before = chat[i - 1];
            const newDay = !before || keyOf(new Date(before.at)) !== keyOf(new Date(m.at));
            const ink = forMe ? C.onAccent : own ? C.onMain : C.ink;
            const who = own ? 'You' : nameOf(members, m.member);
            const line = m.nudged ? `${who} nudged ${forMe ? 'you' : nameOf(members, m.nudged)}` : own ? '' : who;
            return (
              <View key={m.id} style={{ gap: 6 }}>
                {newDay && <View style={{ alignItems: 'center', paddingVertical: 6 }}><P size={14} color={C.soft}>{dayOf(m.at)}</P></View>}
                <View style={{ alignSelf: own ? 'flex-end' : 'flex-start', maxWidth: '84%', gap: 4, alignItems: own ? 'flex-end' : 'flex-start' }}>
                  {!!line && (own ? <P size={14} color={C.soft} bold>{line}</P> : (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Badge m={members.find((x) => x.id === m.member)} members={members} size={28} />
                      <View style={{ flexShrink: 1 }}><P size={14} color={C.soft} bold>{line}</P></View>
                    </View>
                  ))}
                  {m.photo && (
                    <Pressable accessibilityRole="button" accessibilityLabel={`Progress pic from ${who}`} onPress={() => setView(m)} style={{ width: 210 }}><SentPhoto id={m.id} /></Pressable>
                  )}
                  {!!m.text && <Pressable disabled={!own && !owner} accessibilityLabel={`${who}: ${m.text}`} accessibilityHint={own || owner ? 'Shows Delete' : undefined} onPress={() => setPicked(picked === m.id ? '' : m.id)}
                    style={{ borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: forMe ? C.accent : own ? C.main : C.fill }}>
                    <Text style={{ fontSize: 17, lineHeight: 23, color: ink, ...(Platform.OS === 'web' ? { wordBreak: 'break-word' } as object : {}) }}>{m.text}</Text>
                  </Pressable>}
                  <P size={13} color={C.soft}>{time(m.at)}</P>
                  {picked === m.id && <Button small kind="danger" disabled={busy} label="Delete message" onPress={() => act(() => onRemove(m))} />}
                </View>
              </View>
            );
          })}
        </ScrollView>
        <View style={{ borderTopWidth: 1, borderColor: C.line, padding: 12, gap: 8, paddingBottom: 12 + (area ? 0 : pad.bottom) }}>
          <Problem text={error} />
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Send a progress pic" onPress={() => setSending(true)}
              style={({ pressed }) => ({ width: 46, height: 46, borderRadius: 12, backgroundColor: C.fill, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}><Icon name="photo" color={C.ink} /></Pressable>
            <TextInput accessibilityLabel="Message" placeholder="Message the group" placeholderTextColor="#6d7380" multiline numberOfLines={text.length > 32 || text.includes('\n') ? 3 : 1} maxLength={MAX}
              value={text} onChangeText={setText} style={{ flex: 1, minHeight: 46, borderRadius: 12, backgroundColor: C.fill, paddingHorizontal: 14, paddingVertical: 11, fontSize: 17, lineHeight: 24, color: C.ink }} />
            <Button disabled={busy || !text.trim()} label="Send" onPress={send} />
          </View>
        </View>
      </KeyboardAvoidingView>
      {sending && <SharePhoto onClose={() => setSending(false)} onSent={() => { atEnd.current = true; setSending(false); }} />}
      {view && (
        <Sheet title={view.member === mine ? 'Your progress pic' : `${nameOf(members, view.member)}'s progress pic`} onClose={() => setView(null)}>
          <SentPhoto id={view.id} whole />
          {!!view.text && <P>{view.text}</P>}
          <Problem text={error} />
          {(view.member === mine || owner) && <Button kind="danger" disabled={busy} label="Delete for everyone" onPress={async () => { if (await act(() => onRemove(view))) setView(null); }} />}
        </Sheet>
      )}
    </Modal>
  );
}

/** A nudge with its words filled in, to change before it goes to the chat. */
export function NudgeSheet({ to, start, onSend, onClose }: { to: Member; start: string; onSend: (text: string) => Promise<string>; onClose: () => void }) {
  const [text, setText] = useState(start);
  const { busy, error, setError, act } = useAction();
  const canShare = Platform.OS !== 'web' || !!navigator.share;
  return (
    <Sheet title={`Nudge ${to.name}`} onClose={onClose}>
      <Field multiline label="Your message" value={text} onChangeText={setText} maxLength={MAX} />
      <P size={15} color={C.soft}>This goes in the group chat, so everyone in the group will see it.</P>
      <Problem text={error} />
      <Button disabled={busy} label="Send to group chat" onPress={() => { if (!text.trim()) setError('Write a message first.'); else act(() => onSend(text.trim())); }} />
      {canShare && <Button kind="quiet" label="Send as a text instead" onPress={() => { if (!text.trim()) return setError('Write a message first.'); Share.share({ message: text.trim() }).catch(() => {}); }} />}
    </Sheet>
  );
}
