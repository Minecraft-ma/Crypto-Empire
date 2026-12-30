import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PLAYER_NAME,
  MAX_USERNAME_LENGTH,
  resolveLeaderboardName,
  sanitizeUsername,
  validateUsername,
} from './username';

test('sanitizeUsername strips control chars, angle brackets, collapses whitespace, and caps length', () => {
  assert.equal(sanitizeUsername('  Crypto   King  '), 'Crypto King');
  assert.equal(sanitizeUsername('<script>Miner\nBoss</script>'), 'scriptMiner Boss/script');
  assert.equal(sanitizeUsername('A'.repeat(60)).length, MAX_USERNAME_LENGTH);
  assert.ok(MAX_USERNAME_LENGTH <= 40);
});

test('validateUsername enforces minimum 2 characters after sanitization', () => {
  assert.deepEqual(validateUsername(' '), { ok: false, value: '', error: 'too_short' });
  assert.deepEqual(validateUsername('A'), { ok: false, value: 'A', error: 'too_short' });
  assert.deepEqual(validateUsername('  Alexis_57  '), { ok: true, value: 'Alexis_57' });
});

test('resolveLeaderboardName prefers custom username over Google displayName', () => {
  assert.equal(resolveLeaderboardName('AlexMiner', 'Google Name'), 'AlexMiner');
  assert.equal(resolveLeaderboardName(DEFAULT_PLAYER_NAME, 'Google Name'), 'Google Name');
  assert.equal(resolveLeaderboardName('', 'Google Name'), 'Google Name');
  assert.equal(resolveLeaderboardName(DEFAULT_PLAYER_NAME, ''), DEFAULT_PLAYER_NAME);
});
