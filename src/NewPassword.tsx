import { useState } from 'react';
import { changePassword, opened } from './reset';
import { Button, Field, H, P } from './ui';
import { Problem, useAction } from './useAction';
import { Night, Paper } from './Welcome';

/** Where the link in a password email lands. */
export function NewPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [saved, setSaved] = useState(false);
  const { busy, error, setError, act } = useAction();
  if (saved || !opened || opened === 'expired') return (
    <Paper foot={<Night label="Continue" onPress={onDone} />}>
      <H size={38}>{saved ? 'Password changed' : 'That link has expired'}</H>
      <P>{saved ? 'Sign in with your new password.' : 'Links work once, and only for a short time. On the sign-in screen, tap "Forgot password?" to get a new one.'}</P>
      {saved && <P size={15}>If S&J Fitness is on your Home Screen, open it there and sign in.</P>}
    </Paper>
  );
  const link = opened;
  const go = async () => {
    if (password.length < 6) return setError('Use a password with at least 6 characters.');
    if (await act(() => changePassword(link, password))) setSaved(true);
  };
  return (
    <Paper foot={<Night disabled={busy} label={busy ? 'One moment' : 'Save password'} onPress={go} />}>
      <H size={38}>Pick a new password</H>
      <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="new-password" onSubmitEditing={go} placeholder="At least 6 characters" />
      <Problem text={error} />
      <Button small kind="quiet" label="Never mind" onPress={onDone} />
    </Paper>
  );
}
