// The link in a "forgot password" email comes back to the app with a short-lived sign-in after the #.
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import { APP_URL, DEMO, SUPABASE_KEY, SUPABASE_URL } from './config';
import { db, explain } from './cloud';
import { readLink, type Link } from './resetLink';

const read = (): Link => {
  if (DEMO || Platform.OS !== 'web' || typeof location === 'undefined') return null;
  const link = readLink(location.hash);
  // Out of the address bar and history, so it can't be shared or opened again by accident.
  if (link) history.replaceState(null, '', location.pathname + location.search);
  return link;
};
export const opened: Link = read();

export const sendReset = async (email: string): Promise<string> => {
  const { error } = await db!.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${APP_URL}/` });
  return error ? explain(error) : '';
};
/** Changes the password on a separate connection, so whoever is signed in on this phone stays signed in. */
export const changePassword = async (link: { access: string; refresh: string }, password: string): Promise<string> => {
  const once = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'reset' } });
  const old = await once.auth.setSession({ access_token: link.access, refresh_token: link.refresh });
  if (old.error) return /fetch|network/i.test(old.error.message) ? explain(old.error) : 'That link has expired. Go back and ask for a new one.';
  const { error } = await once.auth.updateUser({ password });
  if (error) return error.code === 'same_password' ? 'That is already your password. Go back and sign in with it.' : explain(error);
  await once.auth.signOut({ scope: 'local' }).catch(() => {});
  return '';
};
