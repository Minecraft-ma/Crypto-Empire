export const DEFAULT_PLAYER_NAME = 'Lead Miner';
export const MIN_USERNAME_LENGTH = 2;
export const MAX_USERNAME_LENGTH = 24; // Strictly within Firestore rule maxLength (40)

/**
 * Strips control characters, angle brackets, and excess whitespace from a player username.
 */
export function sanitizeUsername(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_USERNAME_LENGTH);
}

export interface UsernameValidationResult {
  ok: boolean;
  value: string;
  error?: 'too_short';
}

export function validateUsername(raw: string): UsernameValidationResult {
  const cleaned = sanitizeUsername(raw);
  if (cleaned.length < MIN_USERNAME_LENGTH) {
    return { ok: false, value: cleaned, error: 'too_short' };
  }
  return { ok: true, value: cleaned };
}

/**
 * Returns the custom player username when explicitly set (not the default placeholder),
 * otherwise falls back to the Google account display name and finally the default name.
 */
export function resolveLeaderboardName(
  playerName: string | null | undefined,
  googleDisplayName: string | null | undefined
): string {
  const custom = sanitizeUsername(playerName);
  if (custom.length >= MIN_USERNAME_LENGTH && custom !== DEFAULT_PLAYER_NAME) {
    return custom;
  }
  const google = sanitizeUsername(googleDisplayName);
  if (google.length >= 1) {
    return google;
  }
  return DEFAULT_PLAYER_NAME;
}
