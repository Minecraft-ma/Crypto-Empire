import React, { useEffect, useState } from 'react';
import { Cloud } from 'lucide-react';
import { PIXEL_ART_ASSETS } from '../game/data';
import { EmpireLogoEmblem } from './CryptoIcons';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleScreenProps {
  hasSavedGame: boolean;
  userEmail: string | null;
  onStart: () => void;
  onSignIn: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasSavedGame,
  userEmail,
  onStart,
  onSignIn,
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onStart]);

  return (
    <div
      className="relative w-full h-full overflow-hidden bg-[#3B82B6] flex items-center justify-center sm:justify-start"
      role="region"
      aria-label="Crypto Empire Title Screen"
    >
      {!imgError && (
        <img
          src={PIXEL_ART_ASSETS.titleBanner}
          alt="Bright pixel-art Crypto Empire underground mine cross-section"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="pixelated absolute inset-0 w-full h-full object-cover object-center"
        />
      )}

      {imgError && (
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, #4CC3FF 0%, #7BE07B 32%, #8F6235 34%, #526377 65%, #1D7588 100%)',
          }}
        />
      )}

      <div
        className="absolute inset-0 pointer-events-none sm:hidden"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(20,14,8,0.62) 0%, rgba(20,14,8,0.22) 70%)',
        }}
      />
      <div
        className="hidden sm:block absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(22,16,10,0.72) 0%, rgba(22,16,10,0.42) 34%, rgba(22,16,10,0.04) 62%, rgba(22,16,10,0.12) 100%)',
        }}
      />

      <div className="relative z-10 flex flex-col items-center text-center sm:items-start sm:text-left px-5 sm:px-14 lg:px-20 max-w-xl w-full sm:w-auto gap-3">
        <EmpireLogoEmblem className="mb-4 items-center sm:items-start" />

        <button
          type="button"
          data-start="true"
          onClick={onStart}
          className="game-btn btn-lime w-full max-w-[270px] sm:w-auto px-8 py-4 font-display text-sm sm:text-base tracking-wider whitespace-nowrap min-h-[52px]"
        >
          {hasSavedGame ? 'RESUME EMPIRE' : 'START MINING'}
        </button>

        {userEmail ? (
          <div className="px-3 py-1.5 bg-[#16281A]/90 border border-[#8BF03B]/75 text-[10px] text-[#B8FF7A] font-pixel flex items-center gap-1.5">
            <Cloud className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate max-w-[230px]">CLOUD SYNCED · {userEmail}</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="game-btn btn-cream w-full max-w-[270px] sm:w-auto px-5 h-10 text-[10px] font-pixel font-bold flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Cloud className="w-3.5 h-3.5 shrink-0" />
            <span>SIGN IN FOR CLOUD SAVE</span>
          </button>
        )}

        <PWAInstallButton className="w-full max-w-[270px] sm:w-auto" />

        <p className="mt-1 px-3 py-1 bg-[#1A120A]/80 border border-[#F2B738]/75 text-[10px] text-[#FFF9E6] font-pixel">
          <span className="sm:hidden">TAP TO MINE · PIXEL TYCOON</span>
          <span className="hidden sm:inline">ENTER / SPACE START · TAP BAYS · PIXEL TYCOON</span>
        </p>
      </div>
    </div>
  );
};
