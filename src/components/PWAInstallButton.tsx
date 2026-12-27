import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        data-testid="pwa-install-button"
        onClick={() => void install()}
        className={`game-btn btn-sky h-9 px-3 text-[10px] font-pixel font-bold flex items-center justify-center gap-1.5 whitespace-nowrap ${className}`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>INSTALL APP</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          data-testid="pwa-install-button"
          onClick={() => setShowIOSGuide(true)}
          className={`game-btn btn-sky h-9 px-3 text-[10px] font-pixel font-bold flex items-center justify-center gap-1.5 whitespace-nowrap ${className}`}
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
          <span>INSTALL ON IPHONE</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
            <div className="w-full max-w-sm pixel-panel-gold p-4 space-y-3 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-pixel font-bold text-[#FFE29A]">Install on iPhone / iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close iOS install instructions"
                  className="game-btn btn-cream w-7 h-7 flex items-center justify-center"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-[11px] font-pixel text-[#FFF9E6] leading-relaxed">
                1. Tap the Share button in Safari.<br />
                2. Scroll down and tap Add to Home Screen.
              </p>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
