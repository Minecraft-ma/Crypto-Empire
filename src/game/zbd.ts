export type ZbdDestinationKind = 'gamertag' | 'ln_address';

export interface ZbdDestinationValidation {
  valid: boolean;
  kind: ZbdDestinationKind | null;
  normalized: string;
  hint: string;
}

const GAMERTAG_RE = /^[a-zA-Z0-9_.-]{2,32}$/;
const LN_ADDRESS_RE = /^[a-zA-Z0-9._%+-]{1,64}@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,24}$/;
const DISALLOWED_DOUBLE_DOT_RE = /\.\./;

/**
 * Strips leading whitespace, control characters, and an optional leading '@'
 * when the user enters a bare ZBD Gamertag (e.g. "@alexis" -> "alexis").
 */
export function normalizeZbdDestination(raw: string): string {
  const cleaned = String(raw || '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim();
  if (!cleaned) return '';
  if (cleaned.startsWith('@')) {
    return cleaned.slice(1).trim().toLowerCase();
  }
  return cleaned.toLowerCase();
}

/**
 * Detects and validates either a ZBD Gamertag (e.g. "alexis", "@alexis")
 * or a Lightning Address (e.g. "alexis@zbd.gg", "user@getalby.com").
 */
export function validateZbdDestination(raw: string): ZbdDestinationValidation {
  const normalized = normalizeZbdDestination(raw);
  if (!normalized) {
    return { valid: false, kind: null, normalized: '', hint: '' };
  }
  if (normalized.length > 120) {
    return {
      valid: false,
      kind: null,
      normalized: '',
      hint: 'ZBD destination is too long (max 120 chars).',
    };
  }

  if (normalized.includes('@')) {
    const parts = normalized.split('@');
    const valid =
      parts.length === 2 &&
      !DISALLOWED_DOUBLE_DOT_RE.test(parts[1]) &&
      !parts[1].startsWith('.') &&
      !parts[1].endsWith('.') &&
      LN_ADDRESS_RE.test(normalized);
    return {
      valid,
      kind: valid ? 'ln_address' : null,
      normalized: valid ? normalized : '',
      hint: valid
        ? `Valid Lightning Address (${normalized})`
        : 'Enter a valid Lightning Address (e.g. name@zbd.gg)',
    };
  }

  const valid =
    GAMERTAG_RE.test(normalized) &&
    !DISALLOWED_DOUBLE_DOT_RE.test(normalized) &&
    !normalized.startsWith('.') &&
    !normalized.endsWith('.');
  return {
    valid,
    kind: valid ? 'gamertag' : null,
    normalized: valid ? normalized : '',
    hint: valid
      ? `Valid ZBD Gamertag (@${normalized})`
      : 'Enter a ZBD Gamertag (2-32 chars) or Lightning Address (name@zbd.gg)',
  };
}

export interface ZbdPayoutQuote {
  amountSat: number;
  realSats: number;
  amountMsats: string;
  capped: boolean;
}

/**
 * Converts in-game SAT points into real BTC satoshis and millisatoshis (msats).
 * Defaults to whole-satoshi multiples of 1000 msats so Lightning routes never reject
 * sub-satoshi dust, and enforces a strict per-payout cap.
 */
export function computeZbdMsats(
  amountSat: number,
  msatsPerInGameSat: number,
  maxRealSats: number = 5_000
): ZbdPayoutQuote {
  const safeInGameSat = Number.isFinite(amountSat) && amountSat > 0 ? Math.floor(amountSat) : 0;
  const safeRate =
    Number.isFinite(msatsPerInGameSat) && msatsPerInGameSat > 0 ? msatsPerInGameSat : 0;
  const safeMaxRealSats =
    Number.isFinite(maxRealSats) && maxRealSats > 0 ? Math.floor(maxRealSats) : 0;

  const rawRealSats = Math.floor((safeInGameSat * safeRate) / 1000);
  const capped = safeMaxRealSats > 0 && rawRealSats > safeMaxRealSats;
  const realSats = safeMaxRealSats > 0 ? Math.min(rawRealSats, safeMaxRealSats) : rawRealSats;

  return {
    amountSat: safeInGameSat,
    realSats,
    amountMsats: String(realSats * 1000),
    capped,
  };
}

/**
 * Masks a ZBD destination lightly for display in compact ledger rows while keeping it recognizable.
 */
export function formatZbdDestinationLabel(destination: string): string {
  const clean = normalizeZbdDestination(destination);
  if (!clean) return '';
  if (clean.includes('@')) return clean;
  return `@${clean}`;
}
