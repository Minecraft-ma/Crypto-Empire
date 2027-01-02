const SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];

export function formatNumber(value: number, compact = true): string {
  if (!Number.isFinite(value)) return '0';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);

  if (!compact && abs < 1_000_000_000) {
    return sign + Math.floor(abs).toLocaleString('en-US');
  }

  if (abs < 1000) {
    return sign + Math.floor(abs).toString();
  }

  const tier = Math.min(Math.floor(Math.log10(abs) / 3), SUFFIXES.length - 1);
  if (tier === 0) return sign + Math.floor(abs).toString();

  const scaled = abs / Math.pow(1000, tier);
  const decimals = scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
  return `${sign}${scaled.toFixed(decimals)}${SUFFIXES[tier]}`;
}

export function formatRate(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0/s';
  if (value < 10) return `${value.toFixed(1)}/s`;
  return `${formatNumber(value)}/s`;
}

export function formatCrypto(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0.00';
  if (value < 1) return value.toFixed(4);
  if (value < 100) return value.toFixed(2);
  return formatNumber(value);
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rs = s % 60;
  if (m < 60) return rs > 0 ? `${m}m ${rs}s` : `${m}m`;
  const h = Math.floor(m / 60);
  const rm = m % 60;
  if (h < 24) return rm > 0 ? `${h}h ${rm}m` : `${h}h`;
  const d = Math.floor(h / 24);
  const rh = h % 24;
  return rh > 0 ? `${d}d ${rh}h` : `${d}d`;
}

export function formatClock(msRemaining: number): string {
  const totalSec = Math.max(0, Math.ceil(msRemaining / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const rm = m % 60;
    return `${h}:${String(rm).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
