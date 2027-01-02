import React from 'react';
import {
  PIXEL_ICON_COIN,
  PIXEL_ICON_GEM,
  PIXEL_ICON_HUB,
  PIXEL_ICON_TOKEN,
} from '../game/pixelSprites';
import { PixelSprite } from './PixelSprite';

export function CoinIcon({ className = 'w-5 h-5' }: { className?: string }) {
  const px = className.includes('w-6') ? 24 : className.includes('w-3.5') ? 14 : className.includes('w-4') ? 16 : 20;
  return <PixelSprite sprite={PIXEL_ICON_COIN} size={px} className={className} />;
}

export function GemIcon({ className = 'w-5 h-5' }: { className?: string }) {
  const px = className.includes('w-6') ? 24 : className.includes('w-3.5') ? 14 : className.includes('w-4') ? 16 : 20;
  return <PixelSprite sprite={PIXEL_ICON_GEM} size={px} className={className} />;
}

export function HubIcon({ className = 'w-5 h-5' }: { className?: string }) {
  const px = className.includes('w-10') ? 36 : className.includes('w-6') ? 24 : className.includes('w-3.5') ? 14 : 20;
  return <PixelSprite sprite={PIXEL_ICON_HUB} size={px} className={className} />;
}

export function TokenIcon({ className = 'w-5 h-5' }: { className?: string }) {
  const px = className.includes('w-10') ? 36 : className.includes('w-6') ? 24 : className.includes('w-3.5') ? 14 : 20;
  return <PixelSprite sprite={PIXEL_ICON_TOKEN} size={px} className={className} />;
}

export function SatCoinIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 12 12" className={`pixelated shrink-0 ${className}`} aria-hidden="true">
      <rect x="3" y="0" width="6" height="12" fill="#2A1204" />
      <rect x="1" y="2" width="10" height="8" fill="#2A1204" />
      <rect x="0" y="3" width="12" height="6" fill="#2A1204" />
      <rect x="3" y="1" width="6" height="10" fill="#F97316" />
      <rect x="1" y="3" width="10" height="6" fill="#F97316" />
      <rect x="2" y="2" width="8" height="8" fill="#FB923C" />
      <rect x="3" y="2" width="4" height="2" fill="#FFEDD5" />
      <rect x="5" y="2" width="2" height="8" fill="#FFF7ED" />
      <rect x="4" y="4" width="4" height="1" fill="#FFF7ED" />
      <rect x="4" y="7" width="4" height="1" fill="#FFF7ED" />
      <rect x="3" y="9" width="6" height="1" fill="#C2410C" />
    </svg>
  );
}

export function CryptoCoinImage({
  symbol,
  size = 24,
  className = '',
}: {
  symbol: string;
  size?: number;
  className?: string;
}) {
  const sym = symbol.toUpperCase();
  const palette: Record<string, { bg: string; ring: string; fg: string }> = {
    BTC: { bg: '#F7931A', ring: '#B45309', fg: '#FFFBEB' },
    DOGE: { bg: '#D4A843', ring: '#854D0E', fg: '#FEF9C3' },
    ETH: { bg: '#627EEA', ring: '#312E81', fg: '#EEF2FF' },
    LTC: { bg: '#94A3B8', ring: '#334155', fg: '#F8FAFC' },
    VOLT: { bg: '#10B981', ring: '#065F46', fg: '#ECFDF5' },
    QBIT: { bg: '#0EA5E9', ring: '#075985', fg: '#F0F9FF' },
    NEXO: { bg: '#14B8A6', ring: '#115E59', fg: '#F0FDFA' },
    AURA: { bg: '#EC4899', ring: '#831843', fg: '#FDF2F8' },
  };
  const c = palette[sym] || palette.BTC;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={`shrink-0 drop-shadow-[0_1.5px_0_rgba(0,0,0,0.65)] ${className}`}
      role="img"
      aria-label={`${sym} icon`}
    >
      <circle cx="12" cy="12" r="11" fill={c.ring} stroke="#140C05" strokeWidth="1.5" />
      <circle cx="12" cy="11.5" r="9.2" fill={c.bg} />
      <path d="M5 8.5A8 8 0 0 1 19 8.5" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.6" strokeLinecap="round" />

      {sym === 'BTC' && (
        <g fill={c.fg}>
          <rect x="9.5" y="5.5" width="1.8" height="13" rx="0.6" />
          <rect x="12.7" y="5.5" width="1.8" height="13" rx="0.6" />
          <path d="M8.5 7.4h5.3a2.6 2.6 0 0 1 0 5.2H8.5V7.4zm0 4.4h5.9a2.7 2.7 0 0 1 0 5.4H8.5v-5.4z" />
          <rect x="10.2" y="9" width="3.2" height="2" rx="0.5" fill={c.bg} />
          <rect x="10.2" y="13.4" width="3.7" height="2" rx="0.5" fill={c.bg} />
        </g>
      )}
      {sym === 'DOGE' && (
        <g>
          <path d="M7.5 8.5L9.5 6l2 2.4h1L14.5 6l2 2.5v5.2a4.5 4.5 0 0 1-9 0V8.5z" fill={c.fg} />
          <circle cx="10.2" cy="11.4" r="1" fill="#422006" />
          <circle cx="13.8" cy="11.4" r="1" fill="#422006" />
          <ellipse cx="12" cy="13.6" rx="1.6" ry="1.1" fill="#78350F" />
          <circle cx="12" cy="13.2" r="0.6" fill="#1C1917" />
        </g>
      )}
      {sym === 'ETH' && (
        <g fill={c.fg}>
          <polygon points="12,4.5 16.8,12 12,14.8 7.2,12" />
          <polygon points="12,15.8 16.8,13 12,19.3 7.2,13" opacity="0.88" />
        </g>
      )}
      {sym === 'LTC' && (
        <g fill={c.fg}>
          <path d="M10.4 6.2h2.8l-1.4 6.2 2.4-1-.4 2-2.5 1-.7 2.8H16l-.5 2H7.6l1.1-4.3-1.6.6.4-2 1.7-.7 1.2-6.6z" />
        </g>
      )}
      {sym === 'VOLT' && (
        <polygon points="13.4,4.5 7,13 11.4,13 10.4,19.5 17,10.8 12.6,10.8" fill={c.fg} />
      )}
      {sym === 'QBIT' && (
        <g fill="none" stroke={c.fg} strokeWidth="1.5">
          <ellipse cx="12" cy="12" rx="6.5" ry="2.8" transform="rotate(-35 12 12)" />
          <ellipse cx="12" cy="12" rx="6.5" ry="2.8" transform="rotate(35 12 12)" />
          <circle cx="12" cy="12" r="1.8" fill={c.fg} />
        </g>
      )}
      {sym === 'NEXO' && (
        <polygon points="12,5 17.5,8.3 17.5,14.9 12,18.2 6.5,14.9 6.5,8.3" fill="none" stroke={c.fg} strokeWidth="2.1" />
      )}
      {sym === 'AURA' && (
        <polygon points="12,4.8 13.8,9.6 18.8,11.6 13.8,13.6 12,18.4 10.2,13.6 5.2,11.6 10.2,9.6" fill={c.fg} />
      )}
    </svg>
  );
}

export function CryptoBadgeGlyph({
  symbol,
  color,
  size = 32,
}: {
  symbol: string;
  color: string;
  size?: number;
}) {
  return (
    <div style={{ color, width: size, height: size }} className="shrink-0 flex items-center justify-center">
      <CryptoCoinImage symbol={symbol} size={size} />
    </div>
  );
}

export function EmpireLogoEmblem({ className = 'w-80' }: { className?: string }) {
  return (
    <div className={`${className} flex flex-col gap-2.5 sm:gap-3`} aria-label="Crypto Empire">
      <div className="flex items-center gap-2.5 sm:gap-3">
        <img
          src="/logo.png"
          alt="Crypto Empire Logo"
          referrerPolicy="no-referrer"
          className="w-14 h-14 sm:w-20 sm:h-20 rounded-md border-2 sm:border-3 border-[#140C05] shadow-[0_4px_0_#140C05,0_0_16px_rgba(255,214,70,0.45)] object-cover shrink-0 pixelated"
        />
        <div className="font-display text-2xl sm:text-5xl text-[#FFF9E6] leading-none drop-shadow-[3px_3px_0_#1A1006]">
          CRYPTO
        </div>
      </div>
      <div className="font-display text-2xl sm:text-5xl text-[#FFE066] leading-none drop-shadow-[3px_3px_0_#1A1006]">
        EMPIRE
      </div>
      <div className="flex gap-1.5">
        <div className="h-2 w-28 sm:w-40 bg-[#FFE066] border-2 border-[#1A1006]" />
        <div className="h-2 w-7 sm:w-8 bg-[#6CE02B] border-2 border-[#1A1006]" />
        <div className="h-2 w-4 bg-[#38BDF8] border-2 border-[#1A1006]" />
      </div>
    </div>
  );
}
