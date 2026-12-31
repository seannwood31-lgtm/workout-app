export type Link = { access: string; refresh: string } | 'expired' | null;
/** Reads what follows the # when someone opens a password email. */
export const readLink = (hash: string): Link => {
  const q = new URLSearchParams(hash.replace(/^#/, ''));
  if (q.get('error_code') || q.get('error')) return 'expired';
  const access = q.get('access_token'), refresh = q.get('refresh_token');
  return q.get('type') === 'recovery' && access && refresh ? { access, refresh } : null;
};
