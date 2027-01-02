import * as Clipboard from 'expo-clipboard';
import { useEffect, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, Share, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SharedBody } from './Body';
import { Calendar } from './Calendar';
import { db, explain, rpc, run, type Sharing } from './cloud';
import { APP_URL, DEMO } from './config';
import { addDays, dateOf, goalScore, ME, streak, uid, weekOf, weekStanding, type Commitment, type Crew, type Member, type Post } from './logic';
import type { Split } from './plan';
import { ownerOf, removeAllPhotos } from './photos';
import { AlertsCard, AlertsSetting, useAlerts } from './Alerts';
import { ChatRow, ChatScreen, NudgeSheet } from './Chat';
import { Badge, MyFace } from './Face';
import { Challenge, Leaderboard, NewChallenge, Wall, type WallActions } from './GroupExtras';
import { crew as startingCrew, freshState, iAm } from './seed';
import { useStore } from './store';
import { sharedLevels, type SharedLevels } from './strength';
import { inviteCode } from './sync';
import { Problem, useAction } from './useAction';
import { Button, C, Choice, F, Field, H, num, P, Sheet, Tick } from './ui';

const paceText = { done: 'Done for the week', 'on track': 'On track', 'at risk': 'No days to spare', missed: "Can't make it this week" };

export function Group() {
  const { me, group, synced, offline } = useStore();
  if (DEMO) return <DemoGroup />;
  if (!me) return null;
  if (group) return <LiveGroup />;
  return synced ? <NoGroup /> : (
    <Page title="Group"><P color={C.soft}>{offline || 'Loading your group.'}</P></Page>
  );
}

function Page({ title, children }: { title: string; children: ReactNode }) {
  const pad = useSafeAreaInsets();
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={{ backgroundColor: C.panel, paddingTop: pad.top + 16, paddingHorizontal: 20, paddingBottom: 22 }}><H color={C.white} size={42}>{title}</H></View>
      <View style={{ padding: 20, gap: 16 }}>{children}</View>
    </ScrollView>
  );
}
function NoGroup() {
  const { me, invite, setInvite, sync, signOut } = useStore();
  const [name, setName] = useState('');
  const [link, setLink] = useState('');
  const [found, setFound] = useState<string | null>(null);
  const join = useAction(), make = useAction(), out = useAction();
  useEffect(() => {
    if (!invite) return setFound(null);
    let live = true;
    rpc('group_for_code', { invite }).then((n) => {
      if (!live) return;
      if (n) setFound(String(n));
      else { join.setError('That invite no longer works. Ask your friend for a new link.'); setInvite(null); }
    }, (e) => live && join.setError(explain(e)));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invite]);
  return (
    <Page title={`Hi, ${me!.name}`}>
      {invite && found ? (
        <View style={{ backgroundColor: C.accent, borderRadius: 16, padding: 16, gap: 12 }}>
          <H>Join {found}?</H>
          <P>Members will see your workouts, splits, body levels and how many of your goals you finish, but not what the goals are. Only you can change them.</P>
          <Button disabled={join.busy} label={`Join ${found}`} onPress={() => join.act(async () => { await rpc('join_group', { invite }); setInvite(null); await sync(); })} />
          <Button kind="quiet" label="Not now" onPress={() => setInvite(null)} />
        </View>
      ) : (
        <>
          <H>Join a friend's group</H>
          <Field label="Invite link or code" value={link} onChangeText={setLink} autoCapitalize="none" autoCorrect={false} />
          <Button kind="quiet" label="Find the group" onPress={() => {
            const code = inviteCode(link);
            if (!code) return join.setError('Paste the whole invite link, or its 12-character code.');
            join.setError(''); setInvite(code);
          }} />
        </>
      )}
      <Problem text={join.error} />
      <View style={{ height: 1, backgroundColor: C.line }} />
      <H>Start a new group</H>
      <Field label="Group name" value={name} onChangeText={setName} maxLength={40} placeholder="Lift crew" />
      <Problem text={make.error} />
      <Button disabled={make.busy} label="Start group" onPress={() => {
        if (!name.trim()) return make.setError('Give the group a name.');
        make.act(async () => { await rpc('create_group', { group_name: name }); setInvite(null); await sync(); });
      }} />
      <Problem text={out.error} />
      <Button kind="quiet" label="Sign out" onPress={() => out.act(signOut)} />
    </Page>
  );
}

// ---- The real group ---------------------------------------------------------------------------

function LiveGroup() {
  const { s, me, group: g, today, sync, offline, invite, setInvite, unread, loadChat, asked, ask, share, setShare } = useStore();
  const alerts = useAlerts();
  const [viewing, setViewing] = useState<Member | null>(null);
  const [sheet, setSheet] = useState<'add' | 'challenge' | 'invite' | 'settings' | 'chat' | null>(null);
  const [nudge, setNudge] = useState<{ to: Member; text: string } | null>(null);
  const { busy, error, act } = useAction();
  useEffect(() => {
    if (asked !== 'chat') return;
    setViewing(null); setNudge(null); setSheet('chat'); ask(null);
  }, [asked, ask]);
  // Your own log comes from this phone, so a set you just ticked shows at once.
  const crew: Crew = { logs: { ...g!.logs, [me!.id]: s }, checkIns: g!.checkIns };
  const partner = g!.members.find((m) => m.id === me!.id)?.partner;
  const addCommitment = async (c: Omit<Commitment, 'id'>) => {
    try {
      await run(db!.from('commitments').insert({ group_id: g!.id, name: c.name, per_week: c.perWeek, source: c.source, ...(c.days ? { starts: c.starts, days: c.days } : {}) }));
    } catch (e) { return explain(e); }
    await sync();
    return '';
  };
  const wall: WallActions = {
    add: async (kind, text) => {
      try { await run(db!.from('posts').insert({ group_id: g!.id, kind, text })); } catch (e) { return explain(e); }
      await sync();
      return '';
    },
    tap: (p, on) => act(async () => {
      await run(on ? db!.from('post_taps').delete().match({ post_id: p.id, user_id: me!.id }) : db!.from('post_taps').insert({ post_id: p.id, user_id: me!.id }));
      await sync();
    }),
    answer: (p) => act(async () => { await run(db!.from('posts').update({ answered: true }).eq('id', p.id)); await sync(); }),
    remove: (p) => act(async () => { await run(db!.from('posts').delete().eq('id', p.id)); await sync(); }),
  };
  const say = async (text: string, nudged?: string) => {
    try { await run(db!.from('messages').insert({ group_id: g!.id, text, ...(nudged ? { nudged } : {}) })); } catch (e) { return explain(e); }
    await loadChat();
    return '';
  };
  const setPartner = (id: string | null) => act(async () => { await run(db!.from('people').update({ partner: id }).eq('id', me!.id)); await sync(); });
  const members = g!.members.map((m) => (m.id === me!.id ? { ...m, name: `${m.name} (you)` } : m));
  return (
    <>
      <Board name={g!.name} crew={crew} members={members} mine={me!.id} commitments={g!.commitments}
        posts={g!.posts} wall={wall} owner={g!.owner === me!.id} partner={partner} onChallenge={() => setSheet('challenge')}
        note={offline ? `Not up to date. ${offline}` : ''} error={error} onMember={setViewing} onNudge={(to, text) => setNudge({ to, text })}
        chat={<><ChatRow chat={g!.chat} members={members} mine={me!.id} unread={unread} onPress={() => setSheet('chat')} /><AlertsCard alerts={alerts} /></>}
        header={<View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}><Button kind="yellow" label="Invite friends" onPress={() => setSheet('invite')} /></View>
          <Button kind="quiet" label="Settings" onPress={() => setSheet('settings')} />
        </View>}
        onCheckIn={(c, on) => act(async () => {
          if (busy) return;
          await run(on
            ? db!.from('check_ins').delete().match({ commitment_id: c.id, user_id: me!.id, date: today })
            : db!.from('check_ins').upsert({ commitment_id: c.id, date: today, user_id: me!.id }, { ignoreDuplicates: true }));
          await sync();
        })}
        onDrop={(c) => act(async () => { await run(db!.from('commitments').delete().eq('id', c.id)); await sync(); })}>
        {!!invite && (
          <View style={{ backgroundColor: C.fill, borderRadius: 14, padding: 16, gap: 10 }}>
            <P>You opened an invite, but you're already in {g!.name}. To join another group, leave this one in Settings first.</P>
            <Button small kind="quiet" label="Dismiss" onPress={() => setInvite(null)} />
          </View>
        )}
        <Button label="Add a commitment" onPress={() => setSheet('add')} />
      </Board>
      {viewing && <MemberSheet member={members.find((m) => m.id === viewing.id) ?? viewing} members={members} mine={me!.id} crew={crew} commitments={g!.commitments} onClose={() => setViewing(null)}
        splits={viewing.id === me!.id ? s.splits : g!.members.find((m) => m.id === viewing.id)?.splits ?? null}
        levels={viewing.id === me!.id ? sharedLevels(s) : g!.members.find((m) => m.id === viewing.id)?.levels ?? null}
        sharing={viewing.id === me!.id ? { ...share, set: (what, on) => act(() => setShare(what, on)) } : undefined}
        partner={partner} onPartner={setPartner} error={error} onNudge={() => { setNudge({ to: viewing, text: `Hey ${viewing.name}, just checking in. You've got this today!` }); setViewing(null); }} />}
      {nudge && <NudgeSheet to={nudge.to} start={nudge.text} onClose={() => setNudge(null)} onSend={async (text) => {
        const problem = await say(text, nudge.to.id);
        if (!problem) { setNudge(null); setSheet('chat'); }
        return problem;
      }} />}
      {sheet === 'chat' && (
        <ChatScreen title={g!.name} chat={g!.chat} members={g!.members} mine={me!.id} owner={g!.owner === me!.id} onSend={say} onClose={() => setSheet(null)}
          onRemove={async (m) => { try { await run(db!.from('messages').delete().eq('id', m.id)); } catch (e) { return explain(e); } await loadChat(); return ''; }} />
      )}
      {sheet === 'add' && (
        <AddCommitment onClose={() => setSheet(null)} onSave={addCommitment} />
      )}
      {sheet === 'challenge' && <NewChallenge onClose={() => setSheet(null)} onSave={addCommitment} />}
      {sheet === 'invite' && <InviteSheet onClose={() => setSheet(null)} />}
      {sheet === 'settings' && <SettingsSheet alerts={alerts} onClose={() => setSheet(null)} />}
    </>
  );
}

function InviteSheet({ onClose }: { onClose: () => void }) {
  const { group: g, me, sync } = useStore();
  const { busy, error, act } = useAction();
  const base = Platform.OS === 'web' && window.location.hostname === 'localhost' ? window.location.origin + '/' : `${APP_URL}/`;
  const link = base ? `${base.replace(/\/$/, '')}/?join=${g!.code}` : g!.code;
  return (
    <Sheet title={`Invite to ${g!.name}`} onClose={onClose}>
      <P>Send this link to your friends. They make an account, then they're in.</P>
      <LinkBox link={link} message={`Join ${g!.name} on S&J Fitness`} />
      <P size={15} color={C.soft}>Anyone with the link can join and see everyone's workouts, splits, body levels, how many goals they finish and the chat, so only send it to people you want in.</P>
      {g!.owner === me!.id && <Button kind="quiet" disabled={busy} label="Make a new link and stop the old one" onPress={() => act(async () => { await rpc('new_invite'); await sync(); })} />}
      <Problem text={error} />
    </Sheet>
  );
}

/** A link with buttons to send or copy it. */
function LinkBox({ link, message }: { link: string; message: string }) {
  // The link that was copied, so a new link asks to be copied again.
  const [copied, setCopied] = useState('');
  const canShare = Platform.OS !== 'web' || !!navigator.share;
  return (
    <>
      <View style={{ backgroundColor: C.fill, borderRadius: 14, padding: 16 }}><Text selectable style={{ fontSize: 17, color: C.ink }}>{link}</Text></View>
      {canShare && <Button label="Send link" onPress={() => { Share.share({ message: `${message}: ${link}` }).catch(() => {}); }} />}
      <Button kind={canShare ? 'quiet' : 'main'} label={copied === link ? 'Copied' : 'Copy link'} onPress={async () => { try { if (await Clipboard.setStringAsync(link)) setCopied(link); } catch { setCopied(''); } }} />
    </>
  );
}

function SettingsSheet({ alerts, onClose }: { alerts: ReturnType<typeof useAlerts>; onClose: () => void }) {
  const { group: g, me, sync, signOut, deleteAccount } = useStore();
  const [sure, setSure] = useState<{ text: string; label: string; go: () => Promise<string | void> } | null>(null);
  const { busy, error, act } = useAction();
  const owner = g!.owner === me!.id;
  if (sure) return (
    <Sheet title="Are you sure?" onClose={() => setSure(null)}>
      <P>{sure.text}</P>
      <Problem text={error} />
      <Button disabled={busy} label={sure.label} onPress={async () => { if (await act(sure.go)) setSure(null); }} />
    </Sheet>
  );
  return (
    <Sheet title="Settings" onClose={onClose}>
      <P>Signed in as {me!.name}.</P>
      <AlertsSetting alerts={alerts} />
      {owner && g!.members.filter((m) => m.id !== me!.id).map((m) => (
        <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}><P bold>{m.name}</P></View>
          <Button small kind="danger" label={`Remove ${m.name}`} onPress={() => setSure({
            text: `${m.name} will stop seeing the group, and the group will stop seeing them. Make a new invite link too if you don't want them back.`, label: `Remove ${m.name}`,
            go: async () => { await run(db!.from('group_members').delete().eq('user_id', m.id)); await sync(); },
          })} />
        </View>
      ))}
      <Problem text={error} />
      <Button kind="quiet" label="Leave group" onPress={() => setSure({
        text: `You'll stop seeing ${g!.name} and they'll stop seeing you. You keep your own log.`, label: 'Leave group',
        go: async () => { await rpc('leave_group'); await sync(); },
      })} />
      <Button kind="quiet" disabled={busy} label="Sign out" onPress={() => act(signOut)} />
      <Button kind="danger" label="Delete my account" onPress={() => setSure({
        text: 'This deletes your account and everything in it, here and online, including progress photos on this phone. It can\'t be undone.', label: 'Delete everything', go: deleteAccount,
      })} />
    </Sheet>
  );
}

// ---- Sample data, for the preview -------------------------------------------------------------

function DemoGroup() {
  const { s, today, update } = useStore();
  const [adding, setAdding] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [challenge, setChallenge] = useState(false);
  const setPosts = (fn: (p: Post[]) => Post[]) => update((o) => ({ ...o, posts: fn(o.posts ?? []) }));
  const [viewing, setViewing] = useState<Member | null>(null);
  const crew: Crew = { logs: { [ME]: s }, checkIns: s.checkIns };
  const members = s.members.map((m) => (m.id === ME ? { ...m, name: `${m.name} (you)`, face: s.face, gamble: s.wager?.week === weekOf(today)[0] ? s.wager.net : 0 } : m));
  const mineToday = (c: Commitment) => (x: { member: string; commitment: string; date: string }) => x.member === ME && x.commitment === c.id && x.date === today;
  return (
    <>
      <Board name={s.groupName} crew={crew} members={members} mine={ME} commitments={s.commitments} owner posts={s.posts ?? []} onChallenge={() => setChallenge(true)}
        wall={{
          add: async (kind, text) => { setPosts((l) => [{ id: uid(), member: ME, kind, text, answered: false, at: new Date().toISOString(), taps: [] }, ...l]); return ''; },
          tap: () => {},
          answer: (p) => setPosts((l) => l.map((x) => (x.id === p.id ? { ...x, answered: true } : x))),
          remove: (p) => setPosts((l) => l.filter((x) => x.id !== p.id)),
        }}
        note="" onMember={setViewing} footer={<View style={{ padding: 20 }}><Button kind="quiet" label="Erase my log and start over" onPress={() => setClearing(true)} /></View>}
        header={<Button kind="yellow" label="Invite friends" onPress={() => setInviting(true)} />}
        onCheckIn={(c, on) => update((o) => ({ ...o, checkIns: on ? o.checkIns.filter((x) => !mineToday(c)(x)) : [...o.checkIns, { member: ME, commitment: c.id, date: today }] }))}
        onDrop={(c) => update((o) => ({ ...o, commitments: o.commitments.filter((x) => x.id !== c.id) }))}>
        <Button label="Add a commitment" onPress={() => setAdding(true)} />
      </Board>
      {challenge && <NewChallenge onClose={() => setChallenge(false)} onSave={async (c) => { update((o) => ({ ...o, commitments: [...o.commitments, { ...c, id: uid() }] })); return ''; }} />}
      {adding && <AddCommitment onClose={() => setAdding(false)} onSave={async (c) => { update((o) => ({ ...o, commitments: [...o.commitments, { ...c, id: uid() }] })); return ''; }} />}
      {viewing && (
        <MemberSheet member={members.find((m) => m.id === viewing.id) ?? viewing} members={members} mine={ME} crew={crew} commitments={s.commitments} onClose={() => setViewing(null)}>
          <Button label="Invite friends" onPress={() => { setViewing(null); setInviting(true); }} />
          <Button kind="quiet" label={`I'm ${viewing.name}`} onPress={() => { update((o) => iAm(o, viewing.id)); setViewing(null); }} />
        </MemberSheet>
      )}
      {inviting && (
        <Sheet title="Invite friends" onClose={() => setInviting(false)}>
          <P>This page keeps everything on one phone, so it can't connect you. The full app can:</P>
          <P>1. Open the link below and tap Group.{'\n'}2. Make an account and start your group.{'\n'}3. Tap Invite friends to get your group's own invite link.</P>
          <LinkBox link={`${APP_URL}/`} message="Try S&J Fitness" />
        </Sheet>
      )}
      {clearing && (
        <Sheet title="Start over?" onClose={() => setClearing(false)}>
          <P>This deletes every workout, goal, photo and group entry on this phone, including anything you added.</P>
          <Button label="Delete and start fresh" onPress={() => { removeAllPhotos(ownerOf(null)).catch(() => {}); update(() => ({ ...freshState(today), members: startingCrew() })); setClearing(false); }} />
        </Sheet>
      )}
    </>
  );
}

// ---- Shared by both ---------------------------------------------------------------------------

function Board({ name, crew, members, mine, commitments: agreed, posts, wall, owner, partner, onChallenge, note, error = '', header, footer, chat, onNudge, children, onMember, onCheckIn, onDrop }: {
  name: string; crew: Crew; members: Member[]; mine: string; commitments: Commitment[]; note: string;
  posts: Post[]; wall: WallActions; owner: boolean; partner?: string; onChallenge: () => void; error?: string;
  chat?: ReactNode; onNudge?: (to: Member, text: string) => void;
  header?: ReactNode; footer?: ReactNode; children: ReactNode; onMember: (m: Member) => void; onCheckIn: (c: Commitment, on: boolean) => void; onDrop: (c: Commitment) => void;
}) {
  const { today } = useStore();
  const pad = useSafeAreaInsets();
  const [view, setView] = useState<'members' | 'goals' | 'wall'>('members');
  const commitments = agreed.filter((c) => !c.days), challenges = agreed.filter((c) => c.days);
  const buddy = members.find((m) => m.id === partner);
  const joined = members.filter((m) => !m.waiting);
  const need = joined.length * commitments.reduce((n, c) => n + c.perWeek, 0);
  const got = joined.flatMap((m) => commitments.map((c) => Math.min(c.perWeek, weekStanding(crew, m.id, c, today).count))).reduce((a, b) => a + b, 0);
  const left = 7 - weekOf(today).indexOf(today);
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={{ backgroundColor: C.panel, paddingTop: pad.top + 16, paddingHorizontal: 20, paddingBottom: 22, gap: 14 }}>
        <H color={C.white} size={42}>{name}</H>
        {need > 0 && (
          <>
            <View style={{ height: 22, borderRadius: 11, backgroundColor: C.headTrack, overflow: 'hidden' }}>
              <View style={{ height: 22, width: `${(got / need) * 100}%`, backgroundColor: C.accent }} />
            </View>
            <P color="#d5d9e2">{got} of {need} done together this week. {left} {left === 1 ? 'day' : 'days'} left, counting today.</P>
          </>
        )}
        {!!note && <P size={14} color="#d5d9e2">{note}</P>}
        {header}
      </View>

      <View style={{ padding: 20, paddingBottom: 0, gap: 16 }}>
        {chat}
        <Choice options={[['members', 'Members'], ['goals', 'Challenges'], ['wall', 'Prayer & wins']]} value={view} onChange={setView} />
      </View>
      {!!error && <View style={{ padding: 20, paddingBottom: 0 }}><Problem text={error} /></View>}
      {view === 'members' && <>
      {buddy && (
        <View style={{ margin: 20, marginBottom: 0, borderRadius: 16, padding: 16, gap: 10, backgroundColor: C.fill }}>
          <P size={14} color={C.soft} bold>Your accountability partner</P>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Badge m={buddy} members={members} />
            <View style={{ flex: 1 }}><P size={18} bold>{buddy.name}</P><P size={15} color={C.soft}>{todayLine(crew, buddy.id, today)}</P></View>
            <Button small label="Check on them" onPress={() => onNudge?.(buddy, `Hey ${buddy.name}, how's today going? What's one thing I can hold you to?`)} />
          </View>
          {buddy.partner === mine && <P size={15}>You picked each other.</P>}
        </View>
      )}
      <View style={{ padding: 20 }}>
        <H>Members</H>
        {members.map((m) => (
          <Pressable key={m.id} accessibilityRole="button" accessibilityLabel={m.id === mine ? 'See your page' : `See ${m.name}'s page`} onPress={() => onMember(m)}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, borderBottomWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
            <Badge m={m} members={members} />
            <View style={{ flex: 1 }}><P size={18} bold>{m.name}</P><P size={15} color={C.soft}>{m.waiting ? "Hasn't joined yet" : `${todayLine(crew, m.id, today)}${m.id !== mine && m.partner === mine ? '. Picked you as partner' : ''}`}</P></View>
            <Text style={{ fontSize: 26, color: C.soft }}>›</Text>
          </Pressable>
        ))}
      </View>
      <Leaderboard crew={crew} members={joined} all={members} />
      {footer}
      </>}
      {view === 'wall' && <Wall posts={posts} members={members} mine={mine} owner={owner} actions={wall} />}
      {view === 'goals' && <>
      <View style={{ padding: 20, gap: 14 }}>
        {!challenges.length && <P color={C.soft}>No challenge running. Start one and everyone in the group is in it.</P>}
        {challenges.map((c) => <Challenge key={c.id} c={c} crew={crew} members={joined} mine={mine} canDrop={owner || !c.by || c.by === mine} onCheckIn={(on) => onCheckIn(c, on)} onDrop={() => onDrop(c)} />)}
        <Button kind={challenges.length ? 'quiet' : 'main'} label="Start a challenge" onPress={onChallenge} />
      </View>
      {commitments.map((c, ci) => {
        const on = crew.checkIns.some((x) => x.member === mine && x.commitment === c.id && x.date === today);
        return (
          <View key={c.id} style={{ padding: 20, gap: 16, backgroundColor: ci % 2 ? C.fill : C.bg }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <H>{c.name}</H>
                <P size={15} color={C.soft}>{c.perWeek} {c.perWeek === 1 ? 'day' : 'days'} a week each{c.source === 'checkin' ? '' : '. Fills in from your log'}</P>
              </View>
              {c.source === 'checkin' && <Button small kind={on ? 'yellow' : 'main'} label={on ? 'Checked in' : 'Check in'} onPress={() => onCheckIn(c, on)} />}
            </View>
            {joined.map((m) => {
              const w = weekStanding(crew, m.id, c, today);
              const bad = w.pace === 'at risk' || w.pace === 'missed';
              return (
                <View key={m.id} style={{ gap: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46 }}>
                    <Badge m={m} members={members} />
                    <View style={{ flex: 1 }}><P bold>{m.name}</P><P size={15} color={bad ? C.red : C.soft}>{paceText[w.pace]}</P></View>
                    {m.id !== mine && w.need > 0 && <Button small kind="quiet" label="Nudge" onPress={() => onNudge?.(m, `Hey ${m.name}, you have ${w.need} to go on "${c.name}" this week. You've got this!`)} />}
                    <Text style={{ fontFamily: F.big, fontSize: 28, color: C.ink, minWidth: 40, textAlign: 'right' }}>{w.count}/{c.perWeek}</Text>
                  </View>
                  <View accessibilityLabel={`${m.name}: ${w.count} of ${c.perWeek}`} style={{ flexDirection: 'row', gap: 5 }}>
                    {weekOf(today).map((d, j) => (
                      <View key={d} style={{ flex: 1, height: 26, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: w.hits[j] ? C.main : ci % 2 ? '#dbe0ea' : C.fill, borderWidth: d === today ? 2 : 0, borderColor: C.ink }}>
                        {w.hits[j] ? <Tick size={14} /> : <Text style={{ fontSize: 13, color: C.soft }}>{dateOf(d).toLocaleDateString('en-US', { weekday: 'narrow' })}</Text>}
                      </View>
                    ))}
                  </View>
                </View>
              );
            })}
            {(owner || !c.by || c.by === mine) && (
              <Pressable accessibilityRole="button" accessibilityLabel={`Drop ${c.name}`} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }} onPress={() => onDrop(c)}>
                <P size={15} color={C.soft} bold>Drop this commitment</P>
              </Pressable>
            )}
          </View>
        );
      })}
      <View style={{ padding: 20, gap: 12 }}>
        {!commitments.length && <P color={C.soft}>Nothing agreed yet. Add the first thing you'll all hold each other to.</P>}
        {children}
      </View>
      </>}
    </ScrollView>
  );
}

/** One person's page: today, this week, then their calendar. children shows only for someone who hasn't joined. */
function MemberSheet({ member: m, members, mine, crew, commitments, onClose, children, partner, onPartner, onNudge, splits, levels, sharing, error = '' }: {
  member: Member; members: Member[]; mine: string; crew: Crew; commitments: Commitment[]; onClose: () => void; children?: ReactNode;
  partner?: string; onPartner?: (id: string | null) => void; onNudge?: () => void; error?: string;
  /** null when they keep them private. Left out in the preview. */
  splits?: Split[] | null; levels?: SharedLevels | null; sharing?: Sharing & { set: (what: keyof Sharing, on: boolean) => void };
}) {
  const { today } = useStore();
  const log = crew.logs[m.id];
  if (!log) return (
    <Sheet title={m.name} onClose={onClose}>
      <P>{m.name} hasn't joined yet. Once they do, their workouts and calendar show up here.</P>
      {children}
    </Sheet>
  );
  const day = log.days[today], goals = goalScore(log, today), run = streak(log, today);
  return (
    <Sheet title={m.name} onClose={onClose}>
      {m.id === mine ? <MyFace m={m} members={members} /> : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Badge m={m} members={members} size={92} />
          <View style={{ flex: 1 }}><P size={15} color={C.soft}>Only {m.name} can change this page.</P></View>
        </View>
      )}
      <View style={{ backgroundColor: C.fill, borderRadius: 16, padding: 16, gap: 8 }}>
        <P size={15} color={C.soft}>Today</P>
        <H>{todayLine(crew, m.id, today)}</H>
        {!day?.rest && day?.exercises.map((e) => (
          <View key={e.id} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
            <View style={{ flexShrink: 1 }}><P>{e.name}</P></View>
            <P color={C.soft}>{e.sets.filter((x) => x.done).length} of {e.sets.length} {e.kind === 'cardio' ? 'done' : 'sets'}</P>
          </View>
        ))}
        {goals.total > 0 && <P>{goals.met} of {goals.total} daily goals met{run > 1 ? `. ${run}-day streak` : ''}</P>}
      </View>
      {onNudge && m.id !== mine && <Button label={`Nudge ${m.name}`} onPress={onNudge} />}
      {onPartner && m.id !== mine && (
        <Button kind={partner === m.id ? 'yellow' : 'quiet'} label={partner === m.id ? 'Your partner. Tap to stop' : 'Make them my accountability partner'} onPress={() => onPartner(partner === m.id ? null : m.id)} />
      )}
      <Problem text={error} />
      {commitments.some((c) => !c.days) && (
        <View style={{ gap: 6 }}>
          <H size={22}>This week</H>
          {commitments.filter((c) => !c.days).map((c) => {
            const w = weekStanding(crew, m.id, c, today);
            return (
              <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ flex: 1 }}><P bold>{c.name}</P><P size={15} color={C.soft}>{paceText[w.pace]}</P></View>
                <Text style={{ fontFamily: F.big, fontSize: 28, color: C.ink }}>{w.count}/{c.perWeek}</Text>
              </View>
            );
          })}
        </View>
      )}
      {levels !== undefined && (
        <View style={{ gap: 10 }}>
          <H size={22}>Body levels</H>
          {levels === null ? <P color={C.soft}>{m.name} keeps their body levels private.</P>
            : !Object.keys(levels.parts).length ? <P color={C.soft}>{sharing ? 'Nothing rated yet. Enter your height and weight on the Body tab, then log some lifts.' : `${m.name} has no levels yet. They show up once ${m.name} logs some lifts.`}</P>
              : <SharedBody of={levels} />}
          {sharing && <P size={15} color={C.soft}>{sharing.levels ? 'Your group sees this figure and your levels, never your height, weight or measurements.' : 'Hidden from your group.'}</P>}
          {sharing && <Button kind="quiet" label={sharing.levels ? 'Hide my levels from the group' : 'Show my levels to the group'} onPress={() => sharing.set('levels', !sharing.levels)} />}
        </View>
      )}
      {splits !== undefined && (
        <View style={{ gap: 10 }}>
          <H size={22}>Splits</H>
          {splits === null ? <P color={C.soft}>{m.name} keeps their splits private.</P>
            : !splits.length ? <P color={C.soft}>{sharing ? 'You have no splits yet. Make one on the Lifts tab.' : `${m.name} hasn't made a split yet.`}</P>
              : splits.map((x) => <SplitView key={x.id} split={x} />)}
          {sharing && <Button kind="quiet" label={sharing.splits ? 'Hide my splits from the group' : 'Show my splits to the group'} onPress={() => sharing.set('splits', !sharing.splits)} />}
        </View>
      )}
      <Calendar log={log} />
    </Sheet>
  );
}
/** A split that can only be read. Tap a day for its exercises. */
function SplitView({ split }: { split: Split }) {
  const [open, setOpen] = useState('');
  return (
    <View style={{ borderWidth: 1, borderColor: C.line, borderRadius: 16, overflow: 'hidden' }}>
      <View style={{ backgroundColor: C.fill, paddingHorizontal: 16, minHeight: 50, justifyContent: 'center' }}><P size={18} bold>{split.name || 'Split'}</P></View>
      {!split.days.length && <View style={{ padding: 16 }}><P color={C.soft}>No days yet.</P></View>}
      {split.days.map((d) => (
        <View key={d.id} style={{ paddingHorizontal: 16, borderTopWidth: 1, borderColor: C.line }}>
          <Pressable accessibilityRole="button" aria-expanded={open === d.id} onPress={() => setOpen(open === d.id ? '' : d.id)} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 54, gap: 10 }}>
            <View style={{ flex: 1 }}><P bold>{d.name || 'Day'}</P></View>
            <P size={15} color={C.soft}>{d.moves.length} {d.moves.length === 1 ? 'exercise' : 'exercises'}</P>
            <Text style={{ fontSize: 22, color: C.soft }}>{open === d.id ? '–' : '+'}</Text>
          </Pressable>
          {open === d.id && (
            <View style={{ gap: 8, paddingBottom: 14 }}>
              {d.moves.map((x, i) => (
                <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                  <View style={{ flexShrink: 1 }}><P>{x.name}</P></View><P color={C.soft}>{x.sets} × {x.reps}</P>
                </View>
              ))}
            </View>
          )}
        </View>
      ))}
    </View>
  );
}
/** The most useful line about someone's day. */
const todayLine = (crew: Crew, id: string, today: string) => {
  const d = crew.logs[id]?.days[today];
  if (d?.finished) return `${d.title || 'Workout'} done`;
  if (d?.rest) return 'Rest day';
  if (d?.exercises.some((e) => e.sets.some((x) => x.done))) return `${d.title || 'Workout'} under way`;
  if (d?.exercises.length) return `${d.title || 'Workout'} planned`;
  return crew.logs[id]?.days[addDays(today, -1)]?.finished ? 'Worked out yesterday' : 'Nothing yet today';
};

function AddCommitment({ onClose, onSave }: { onClose: () => void; onSave: (c: Omit<Commitment, 'id'>) => Promise<string> }) {
  const [source, setSource] = useState<Commitment['source']>('checkin');
  const [name, setName] = useState('');
  const [times, setTimes] = useState('3');
  const { busy, error, setError, act } = useAction();
  const fallback = { workouts: 'Workouts', goals: 'Hit all daily goals', checkin: '' }[source];
  const save = async () => {
    const n = num(times), title = name.trim() || fallback;
    if (!title) return setError('Say what everyone is committing to.');
    if (!n || n > 7 || n % 1) return setError('Days a week must be a whole number from 1 to 7.');
    if (await act(() => onSave({ name: title, perWeek: n, source }))) onClose();
  };
  return (
    <Sheet title="Add a commitment" onClose={onClose}>
      <Choice options={[['checkin', 'Check in'], ['workouts', 'Workouts'], ['goals', 'Daily goals']]} value={source} onChange={setSource} />
      <P size={15} color={C.soft}>{{ checkin: 'Each person taps Check in on the days they do it.', workouts: 'Counts the days each person finishes a workout.', goals: 'Counts the days each person meets every daily goal.' }[source]}</P>
      <Field label="What are you all committing to?" value={name} onChangeText={setName} placeholder={fallback || 'No soda'} maxLength={80} />
      <Field label="Days a week" value={times} onChangeText={setTimes} keyboardType="number-pad" />
      <Problem text={error} />
      <Button disabled={busy} label="Add for the group" onPress={save} />
    </Sheet>
  );
}
