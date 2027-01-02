import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeZbdMsats,
  formatZbdDestinationLabel,
  normalizeZbdDestination,
  validateZbdDestination,
} from './zbd';

test('normalizeZbdDestination strips control chars, spaces, and leading @', () => {
  assert.equal(normalizeZbdDestination('  @Alexis  '), 'alexis');
  assert.equal(normalizeZbdDestination('User@ZBD.GG\n'), 'user@zbd.gg');
  assert.equal(normalizeZbdDestination('   '), '');
});

test('validateZbdDestination accepts valid ZBD gamertags', () => {
  const bare = validateZbdDestination('Alexis_42');
  assert.equal(bare.valid, true);
  assert.equal(bare.kind, 'gamertag');
  assert.equal(bare.normalized, 'alexis_42');

  const withAt = validateZbdDestination('@crypto.king-1');
  assert.equal(withAt.valid, true);
  assert.equal(withAt.kind, 'gamertag');
  assert.equal(withAt.normalized, 'crypto.king-1');
});

test('validateZbdDestination rejects invalid gamertags', () => {
  assert.equal(validateZbdDestination('a').valid, false);
  assert.equal(validateZbdDestination('bad tag').valid, false);
  assert.equal(validateZbdDestination('bad..tag').valid, false);
  assert.equal(validateZbdDestination('.leading').valid, false);
  assert.equal(validateZbdDestination('trailing.').valid, false);
  assert.equal(validateZbdDestination('a'.repeat(33)).valid, false);
});

test('validateZbdDestination accepts valid Lightning Addresses', () => {
  const zbd = validateZbdDestination('Alexis@zbd.gg');
  assert.equal(zbd.valid, true);
  assert.equal(zbd.kind, 'ln_address');
  assert.equal(zbd.normalized, 'alexis@zbd.gg');

  const alby = validateZbdDestination('satoshi.nakamoto+game@getalby.com');
  assert.equal(alby.valid, true);
  assert.equal(alby.kind, 'ln_address');
  assert.equal(alby.normalized, 'satoshi.nakamoto+game@getalby.com');
});

test('validateZbdDestination rejects invalid Lightning Addresses', () => {
  assert.equal(validateZbdDestination('user@localhost').valid, false);
  assert.equal(validateZbdDestination('user@bad..domain.com').valid, false);
  assert.equal(validateZbdDestination('a@b@c.com').valid, false);
  assert.equal(validateZbdDestination('user@.zbd.gg').valid, false);
  assert.equal(validateZbdDestination('user@zbd.gg.').valid, false);
  assert.equal(validateZbdDestination(`${'x'.repeat(115)}@zbd.gg`).valid, false);
});

test('computeZbdMsats converts safely to whole satoshi msats and enforces caps', () => {
  const defaultRate = computeZbdMsats(50_000, 1, 5_000);
  assert.equal(defaultRate.realSats, 50);
  assert.equal(defaultRate.amountMsats, '50000');
  assert.equal(defaultRate.capped, false);

  const customRate = computeZbdMsats(50_000, 100, 5_000);
  assert.equal(customRate.realSats, 5_000);
  assert.equal(customRate.amountMsats, '5000000');
  assert.equal(customRate.capped, false);

  const capped = computeZbdMsats(100_000, 100, 5_000);
  assert.equal(capped.realSats, 5_000);
  assert.equal(capped.amountMsats, '5000000');
  assert.equal(capped.capped, true);

  const badInput = computeZbdMsats(-100, Number.NaN, 5_000);
  assert.equal(badInput.realSats, 0);
  assert.equal(badInput.amountMsats, '0');
  assert.equal(badInput.capped, false);
});

test('formatZbdDestinationLabel formats gamertags with @ and keeps lightning addresses', () => {
  assert.equal(formatZbdDestinationLabel('alexis'), '@alexis');
  assert.equal(formatZbdDestinationLabel('@alexis'), '@alexis');
  assert.equal(formatZbdDestinationLabel('alexis@zbd.gg'), 'alexis@zbd.gg');
});
