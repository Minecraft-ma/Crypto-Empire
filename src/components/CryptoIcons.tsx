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
    <div
      style={{
        width: size,
        height: size,
        borderColor: color,
        color,
      }}
      className="shrink-0 bg-[#1B222C] border-2 flex items-center justify-center font-display text-[8px] leading-none shadow-[inset_2px_2px_0_rgba(255,255,255,0.2),inset_-2px_-2px_0_rgba(0,0,0,0.45)]"
      aria-hidden="true"
    >
      {symbol.slice(0, 3)}
    </div>
  );
}

export function EmpireLogoEmblem({ className = 'w-80' }: { className?: string }) {
  return (
    <div className={`${className} flex flex-col gap-2.5 sm:gap-3`} aria-label="Crypto Empire">
      <div className="flex items-center gap-2.5 sm:gap-3">
        <div className="w-11 h-11 sm:w-14 sm:h-14 bg-[#2C2014] border-2 sm:border-3 border-[#140C05] shadow-[inset_2px_2px_0_#FFE380,inset_-2px_-2px_0_#A66D14] flex items-center justify-center shrink-0">
          <svg viewBox="0 0 12 12" className="w-8 h-8 sm:w-10 sm:h-10 pixelated" aria-hidden="true">
            <rect x="2" y="8" width="2" height="2" fill="#8C6239" />
            <rect x="4" y="6" width="2" height="2" fill="#8C6239" />
            <rect x="6" y="4" width="2" height="2" fill="#B88E56" />
            <rect x="4" y="2" width="5" height="2" fill="#FFE066" />
            <rect x="8" y="3" width="2" height="5" fill="#F2A922" />
            <rect x="7" y="2" width="2" height="1" fill="#FFF9D6" />
            <rect x="2" y="2" width="2" height="1" fill="#F2A922" />
          </svg>
        </div>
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
