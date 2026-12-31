import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readLink } from '../src/resetLink.ts';

test('only a password email opens the new password screen', () => {
  assert.deepEqual(readLink('#access_token=a.b.c&expires_in=3600&refresh_token=r&token_type=bearer&type=recovery'), { access: 'a.b.c', refresh: 'r' });
  assert.equal(readLink('#error=access_denied&error_code=otp_expired&error_description=x'), 'expired');
  for (const h of ['', '#', '#today', '#access_token=a&refresh_token=r&type=signup', '#access_token=a&type=recovery']) assert.equal(readLink(h), null);
});
