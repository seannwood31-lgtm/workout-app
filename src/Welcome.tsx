import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Image, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { sendReset } from './reset';
import { useStore } from './store';
import { Button, C, F, Field, H, P, WIDTH } from './ui';
import { Problem, useAction } from './useAction';

/** Setup keeps one black and white look, whatever colors the app is set to. */
export const NIGHT = '#111111', PALE = '#a8a8ad';

/** The logo. The mirrored letters are in the original. */
export const Mark = ({ size = 76 }: { size?: number }) => (
  <Image source={require('../assets/logo.jpg')} accessibilityLabel="S&J Fitness logo" style={{ width: size, height: size, borderRadius: size * 0.22 }} />
);
/** A full-width button for black screens. */
export const White = ({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) => (
  <Pressable accessibilityRole="button" aria-disabled={disabled} disabled={disabled} onPress={onPress}
    style={({ pressed }) => ({ minHeight: 56, borderRadius: 14, justifyContent: 'center', backgroundColor: '#fff', opacity: disabled ? 0.5 : pressed ? 0.8 : 1 })}>
    <Text style={{ textAlign: 'center', fontSize: 17, fontWeight: '600', color: NIGHT }}>{label}</Text>
  </Pressable>
);

/** Colors whatever shows below the app in a browser, so a black screen is black to the edge. */
export const useNight = (on: boolean) => useEffect(() => {
  if (Platform.OS !== 'web' || !on) return;
  document.body.style.backgroundColor = NIGHT;
  return () => { document.body.style.backgroundColor = ''; };
}, [on]);

/** The first screen, then the account. Nothing else opens until the person is signed in. */
export function Welcome({ onStart }: { onStart: (invited: boolean) => void }) {
  const { s, signIn, signUp, invite } = useStore();
  const pad = useSafeAreaInsets();
  const [page, setPage] = useState<'hello' | 'new' | 'old' | 'lost'>('hello');
  const [mailed, setMailed] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  useNight(page === 'hello');
  const { busy, error, setError, act } = useAction();
  const rise = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((still) => {
      if (!live) return;
      if (still) rise.setValue(1); else Animated.timing(rise, { toValue: 1, duration: 900, useNativeDriver: false }).start();
    });
    return () => { live = false; };
  }, [rise]);
  const logged = Object.values(s.days).some((d) => d.exercises.length);
  const open = (p: typeof page) => { setPage(p); setError(''); setMailed(false); };

  if (page === 'hello') return (
    <View style={{ flex: 1, alignItems: 'center', backgroundColor: NIGHT }}>
      <ScrollView style={{ width: '100%', maxWidth: WIDTH }} contentContainerStyle={{ flexGrow: 1, paddingTop: pad.top + 24, paddingBottom: pad.bottom + 20, paddingHorizontal: 24 }}>
        <Animated.View style={{ flex: 1, minHeight: 260, alignItems: 'center', justifyContent: 'center', gap: 18, opacity: rise, transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] }}>
          <Mark size={144} />
          <Text accessibilityRole="header" style={{ fontFamily: F.big, fontSize: 46, lineHeight: 52, letterSpacing: 5, textAlign: 'center', color: '#fff' }}>S&J FITNESS</Text>
          <Text style={{ fontSize: 18, color: PALE }}>Elevate Your Life.</Text>
          {!!invite && <P color="#fff" bold>A friend invited you to their group.</P>}
        </Animated.View>
        <White label="Get Started" onPress={() => open('new')} />
        <Pressable accessibilityRole="button" accessibilityLabel="Sign In" onPress={() => open('old')} style={{ minHeight: 52, justifyContent: 'center' }}>
          <Text style={{ textAlign: 'center', fontSize: 16, color: PALE }}>Already a member? <Text style={{ color: '#fff', fontWeight: '600' }}>Sign In</Text></Text>
        </Pressable>
      </ScrollView>
    </View>
  );

  if (page === 'lost') {
    const send = async () => {
      if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Check your email address.');
      if (await act(() => sendReset(email))) setMailed(true);
    };
    return (
      <Paper onBack={() => open('old')} foot={mailed ? <Night label="Back to sign in" onPress={() => open('old')} /> : <Night disabled={busy} label={busy ? 'One moment' : 'Email me a link'} onPress={send} />}>
        <H size={38}>{mailed ? 'Check your email' : 'Forgot your password?'}</H>
        {mailed ? <P>If {email.trim()} has an account, a link to pick a new password is on its way. It can take a few minutes. Look in spam too.</P> : (
          <>
            <P>Type the email you signed up with, and we'll send a link to pick a new password.</P>
            <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" onSubmitEditing={send} />
            <Problem text={error} />
          </>
        )}
      </Paper>
    );
  }

  const fresh = page === 'new';
  const go = () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Check your email address.');
    if (password.length < 6) return setError('Use a password with at least 6 characters.');
    onStart(!fresh && !!invite);
    act(() => (fresh ? signUp(email, password) : signIn(email, password)));
  };
  return (
    <Paper onBack={() => open('hello')}
      foot={<Night disabled={busy} label={busy ? 'One moment' : fresh ? 'Create account' : 'Sign in'} onPress={go} />}>
      <H size={38}>{fresh ? 'Create your account' : 'Welcome back'}</H>
      <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete={fresh ? 'new-password' : 'current-password'} onSubmitEditing={go} placeholder={fresh ? 'At least 6 characters' : undefined} />
      <Problem text={error} />
      {fresh && logged && <P size={15}>The workouts already on this phone will be saved to your account.</P>}
      {fresh && <P size={15} color={C.soft}>If you join a group, it sees your name, workouts, splits and body levels, and how many goals you finish. What your goals are stays private.</P>}
      <View style={{ alignItems: 'flex-start', gap: 10 }}>
        {!fresh && <Button small kind="quiet" label="Forgot password?" onPress={() => open('lost')} />}
        <Button small kind="quiet" label={fresh ? 'I already have an account' : 'Make a new account'} onPress={() => open(fresh ? 'old' : 'new')} />
      </View>
    </Paper>
  );
}

/** A black button for white screens. */
export const Night = ({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) => (
  <Pressable accessibilityRole="button" aria-disabled={disabled} disabled={disabled} onPress={onPress}
    style={({ pressed }) => ({ minHeight: 56, borderRadius: 14, justifyContent: 'center', backgroundColor: NIGHT, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 })}>
    <Text style={{ textAlign: 'center', fontSize: 17, fontWeight: '600', color: '#fff' }}>{label}</Text>
  </Pressable>
);

/** A white screen with a back arrow, an optional progress bar and its button at the bottom. */
export function Paper({ onBack, onSkip, part, foot, children }: {
  onBack?: () => void; onSkip?: () => void; /** 0 to 1. */ part?: number; foot: ReactNode; children: ReactNode;
}) {
  const pad = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, alignItems: 'center', backgroundColor: C.bg }}>
      <View style={{ flex: 1, width: '100%', maxWidth: WIDTH, paddingTop: pad.top + 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 48 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back" disabled={!onBack} onPress={onBack} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: onBack ? 1 : 0 }}>
            <Svg width={24} height={24} viewBox="0 0 24 24"><Path d="M15 5l-7 7 7 7" stroke={C.ink} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>
          </Pressable>
          <View style={{ flex: 1 }}>
            {part !== undefined && (
              <View accessibilityRole="progressbar" accessibilityLabel="Setup" aria-valuenow={Math.round(part * 100)} aria-valuemin={0} aria-valuemax={100} style={{ height: 6, borderRadius: 3, backgroundColor: C.line, overflow: 'hidden' }}>
                <View style={{ width: `${Math.round(part * 100)}%`, height: 6, borderRadius: 3, backgroundColor: NIGHT }} />
              </View>
            )}
          </View>
          <View style={{ minWidth: 44 }}>
            {onSkip && <Pressable accessibilityRole="button" onPress={onSkip} style={{ minHeight: 44, justifyContent: 'center' }}><P color={C.soft} bold>Skip</P></Pressable>}
          </View>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={{ padding: 24, gap: 16 }}>{children}</ScrollView>
        <View style={{ paddingHorizontal: 24, paddingTop: 8, paddingBottom: pad.bottom + 20 }}>{foot}</View>
      </View>
    </View>
  );
}
