import React, { useEffect, useState } from 'react';
import { Check, Crown, Pencil, Trophy, X } from 'lucide-react';
import { fetchLeaderboard, type CloudLeaderboardRow } from '../game/cloudRepository';
import { formatNumber } from '../game/format';
import {
  MAX_USERNAME_LENGTH,
  resolveLeaderboardName,
  validateUsername,
} from '../game/username';

interface LeaderboardModalProps {
  isSignedIn: boolean;
  currentUid: string | null;
  playerName: string;
  googleDisplayName?: string | null;
  onSaveUsername: (username: string) => Promise<void>;
  onSignIn: () => void;
  onClose: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  isSignedIn,
  currentUid,
  playerName,
  googleDisplayName,
  onSaveUsername,
  onSignIn,
  onClose,
}) => {
  const [rows, setRows] = useState<CloudLeaderboardRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftName, setDraftName] = useState(() =>
    resolveLeaderboardName(playerName, googleDisplayName)
  );
  const [savingName, setSavingName] = useState(false);
  const [nameFeedback, setNameFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setDraftName(resolveLeaderboardName(playerName, googleDisplayName));
  }, [playerName, googleDisplayName]);

  const loadRankings = () => {
    if (!isSignedIn) return;
    setLoading(true);
    setError(null);
    fetchLeaderboard(20)
      .then((data) => {
        setRows(data);
      })
      .catch(() => {
        setError('Could not load rankings right now.');
      })
      .finally(() => {
        setLoading(false);
      });
  };

  useEffect(() => {
    if (!isSignedIn) return;
    let active = true;
    setLoading(true);
    setError(null);
    fetchLeaderboard(20)
      .then((data) => {
        if (active) setRows(data);
      })
      .catch(() => {
        if (active) setError('Could not load rankings right now.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isSignedIn]);

  const handleSubmitName = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateUsername(draftName);
    if (!check.ok) {
      setNameFeedback({ type: 'err', text: 'Minimum 2 caractères.' });
      return;
    }
    setSavingName(true);
    setNameFeedback(null);
    try {
      await onSaveUsername(check.value);
      setDraftName(check.value);
      setNameFeedback({ type: 'ok', text: isSignedIn ? 'Pseudo mis à jour !' : 'Pseudo enregistré !' });
      if (isSignedIn) {
        loadRankings();
      }
    } catch {
      setNameFeedback({ type: 'err', text: 'Impossible de sauvegarder le pseudo.' });
    } finally {
      setSavingName(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Global Leaderboard"
    >
      <div className="w-full max-w-md max-h-[85dvh] overflow-y-auto pixel-panel-gold rounded-2xl p-4 sm:p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#FFE066]" />
            <h2 className="font-display font-bold text-sm sm:text-base text-[#FFE899] gui-text-outline">
              GLOBAL LEADERBOARD
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close leaderboard"
            onClick={onClose}
            className="game-btn btn-cream w-8 h-8 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Custom Username Editor */}
        <form
          onSubmit={(e) => void handleSubmitName(e)}
          className="p-3 rounded-xl bg-[#1A120A] border-2 border-[#8A6424] space-y-2"
        >
          <label
            htmlFor="leaderboard-username-input"
            className="flex items-center gap-1.5 text-[10px] font-pixel font-bold text-[#FFE29A]"
          >
            <Pencil className="w-3.5 h-3.5 text-[#FACC15]" />
            <span>PSEUDO CLASSEMENT</span>
          </label>
          <div className="flex items-center gap-2">
            <input
              id="leaderboard-username-input"
              data-testid="leaderboard-username-input"
              type="text"
              maxLength={MAX_USERNAME_LENGTH}
              value={draftName}
              onChange={(e) => {
                setDraftName(e.target.value);
                if (nameFeedback) setNameFeedback(null);
              }}
              placeholder="Ton pseudo..."
              className="flex-1 min-w-0 h-9 px-2.5 rounded-lg bg-[#2B2014] border-2 border-[#6B4E23] text-xs font-pixel text-[#FFF9E6] placeholder-[#9E8F78] focus:outline-none focus:border-[#FFE066]"
            />
            <button
              type="submit"
              data-testid="leaderboard-username-save"
              disabled={savingName}
              className="game-btn btn-lime h-9 px-3 text-[10px] font-pixel font-bold flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Check className="w-3.5 h-3.5" />
              <span className="text-[#FFF9E6] gui-text-outline">
                {savingName ? '...' : 'OK'}
              </span>
            </button>
          </div>
          {nameFeedback && (
            <p
              className={`text-[10px] font-pixel ${
                nameFeedback.type === 'ok' ? 'text-[#A3FF52]' : 'text-[#FCA5A5]'
              }`}
            >
              {nameFeedback.text}
            </p>
          )}
        </form>

        {!isSignedIn ? (
          <div className="p-4 rounded-xl pixel-panel-dark text-center space-y-3">
            <p className="text-xs text-[#E2D7C3] leading-relaxed">
              Sign in with Google to sync your mining empire to the cloud and compete on the live
              global leaderboard.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="game-btn btn-lime w-full h-10 text-xs font-pixel font-bold"
            >
              <span className="text-[#FFF9E6] gui-text-outline">SIGN IN WITH GOOGLE</span>
            </button>
          </div>
        ) : loading ? (
          <div className="py-8 text-center text-xs font-pixel text-[#FFE29A]">
            LOADING RANKINGS...
          </div>
        ) : error ? (
          <div className="p-3 rounded-xl bg-[#3B201E] border border-[#DC2626] text-xs text-[#FCA5A5]">
            {error}
          </div>
        ) : rows.length === 0 ? (
          <div className="py-6 text-center text-xs text-[#E2D7C3]">
            No public rankings yet. Keep mining to claim #1!
          </div>
        ) : (
          <div className="space-y-1.5">
            {rows.map((row, idx) => {
              const isMe = currentUid === row.ownerId;
              return (
                <div
                  key={row.ownerId}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border-2 ${
                    isMe
                      ? 'bg-[#2C3E22] border-[#8BF03B]'
                      : 'bg-[#1F1812] border-[#523F22]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-6 text-center font-mono-num text-lg font-bold shrink-0 ${
                        idx === 0
                          ? 'text-[#FFE066]'
                          : idx === 1
                          ? 'text-[#D8E2EB]'
                          : idx === 2
                          ? 'text-[#E39A54]'
                          : 'text-[#A89D8E]'
                      }`}
                    >
                      {idx === 0 ? <Crown className="w-4 h-4 mx-auto" /> : `#${idx + 1}`}
                    </span>
                    <div className="min-w-0 leading-tight">
                      <div className="text-xs font-pixel font-bold text-[#FFF9E6] truncate">
                        {row.displayName} {isMe ? '(YOU)' : ''}
                      </div>
                      <div className="text-[10px] text-[#B8AC99]">
                        Lv.{row.level} · {row.floorsUnlocked}/20 bays · {row.prestigeCount}★
                      </div>
                    </div>
                  </div>
                  <div className="font-mono-num text-lg font-bold text-[#FFE899] shrink-0">
                    {formatNumber(row.lifetimeCoins)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
