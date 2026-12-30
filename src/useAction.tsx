import { useState } from 'react';
import { View } from 'react-native';
import { explain } from './cloud';
import { C, P } from './ui';

export const Problem = ({ text }: { text: string }) => (text ? <View accessibilityRole="alert"><P color={C.red} bold>{text}</P></View> : null);

/** Runs one server action at a time and shows what went wrong. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const act = async (fn: () => Promise<string | void>) => {
    if (busy) return false;
    setBusy(true); setError('');
    let problem = '';
    try { problem = (await fn()) || ''; } catch (e) { problem = explain(e); }
    setBusy(false); setError(problem);
    return !problem;
  };
  return { busy, error, setError, act };
}
