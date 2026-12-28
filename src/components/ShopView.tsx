import React, { useState } from 'react';
import { Banknote, Check, Lock, PlaySquare, ShieldCheck, Tv, Wallet } from 'lucide-react';
import { canShowInterstitial, REWARDED_PLACEMENTS } from '../game/admob';
import { PIXEL_ART_ASSETS, SHOP_OFFERS } from '../game/data';
import { getSatValueEur, SAT_WITHDRAW_MIN } from '../game/engine';
import { formatClock, formatNumber } from '../game/format';
import { t } from '../game/i18n';
import type { GameState, RuntimeConfig } from '../game/types';
import { SatCoinIcon } from './CryptoIcons';

type ShopTab = 'all' | 'ads' | 'gems' | 'packs' | 'vip';

interface ShopViewProps {
  state: GameState;
  nowMs: number;
  sessionInterstitials: number;
  runtimeConfig: RuntimeConfig | null;
  onWatchRewardedAd: (
    placement:
      | 'double_production'
      | 'overdrive'
      | 'gem_drop'
      | 'sat_drop'
      | 'coin_vault'
      | 'lucky_chest'
  ) => void;
  onPurchaseOffer: (offerId: string) => void;
  onOpenCashOut: () => void;
}

function getOfferImage(offerId: string): string {
  if (offerId === 'gem_pouch' || offerId === 'gem_crate' || offerId === 'gem_vault') {
    return PIXEL_ART_ASSETS.shopGemCrate;
  }
  if (offerId === 'starter_bundle' || offerId === 'gem_boost_4h') {
    return PIXEL_ART_ASSETS.shopCoinVault;
  }
  if (offerId === 'theme_obsidian') return PIXEL_ART_ASSETS.wallCrystal;
  if (offerId === 'theme_brass') return PIXEL_ART_ASSETS.wallGilded;
  if (offerId === 'ad_free_pass') return PIXEL_ART_ASSETS.shopAdFreePass;
  return PIXEL_ART_ASSETS.shopBoost2x;
}

const ShopImageFrame: React.FC<{
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  frameClassName?: string;
}> = ({
  src,
  alt,
  className = 'h-28 sm:h-32',
  imgClassName = 'object-cover',
  frameClassName = 'bg-[#161A20]',
}) => {
  const [err, setErr] = useState(false);
  if (err) {
    return (
      <div
        className={`w-full ${className} bg-[#222B36] border-b-2 border-[#120D08] flex items-center justify-center text-xs font-pixel text-[#FFE29A]`}
      >
        {alt}
      </div>
    );
  }
  return (
    <div className={`relative w-full ${className} overflow-hidden border-b-2 border-[#140E08] ${frameClassName}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setErr(true)}
        className={`pixelated w-full h-full ${imgClassName}`}
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-black/55 to-transparent" />
    </div>
  );
};

export const ShopView: React.FC<ShopViewProps> = ({
  state,
  nowMs,
  sessionInterstitials,
  runtimeConfig,
  onWatchRewardedAd,
  onPurchaseOffer,
  onOpenCashOut,
}) => {
  const [tab, setTab] = useState<ShopTab>('all');

  const gemCd = Math.max(0, state.boosts.gemDropCooldownUntil - nowMs);
  const satCd = Math.max(0, state.boosts.satDropCooldownUntil - nowMs);
  const vaultCd = Math.max(0, state.boosts.coinVaultCooldownUntil - nowMs);
  const chestCd = Math.max(0, state.boosts.luckyChestCooldownUntil - nowMs);
  const doubleLeft = Math.max(0, state.boosts.doubleProductionUntil - nowMs);
  const overdriveLeft = Math.max(0, state.boosts.overdriveUntil - nowMs);
  const interstitialEligible = canShowInterstitial(state, nowMs, sessionInterstitials);

  const satEur = getSatValueEur(state.satPoints);
  const satPct = Math.min(100, (state.satPoints / SAT_WITHDRAW_MIN) * 100);

  const adCards = [
    {
      id: 'double_production' as const,
      title: REWARDED_PLACEMENTS.double_production.label,
      desc: '+15m 2x coin output across all floors',
      image: PIXEL_ART_ASSETS.shopBoost2x,
      panel: 'pixel-panel-gold',
      btn: 'btn-lime',
      btnText: 'AD · +15M 2X',
      activeText: doubleLeft > 0 ? `ACTIVE · ${formatClock(doubleLeft)}` : null,
      cd: 0,
    },
    {
      id: 'overdrive' as const,
      title: REWARDED_PLACEMENTS.overdrive.label,
      desc: '+5m 3x rig turbine speed (stacks = 6x!)',
      image: PIXEL_ART_ASSETS.shopSurge3x,
      panel: 'pixel-panel-orange',
      btn: 'btn-gold',
      btnText: 'AD · +5M 3X',
      activeText: overdriveLeft > 0 ? `ACTIVE · ${formatClock(overdriveLeft)}` : null,
      cd: 0,
    },
    {
      id: 'sat_drop' as const,
      title: 'Piggy SAT Drop',
      desc: '+25 SAT (€0.0025 est. · 3m CD)',
      image: PIXEL_ART_ASSETS.shopSatDrop,
      panel: 'pixel-panel-green',
      btn: 'btn-lime',
      btnText: 'AD · +25 SAT',
      activeText: null,
      cd: satCd,
    },
    {
      id: 'gem_drop' as const,
      title: REWARDED_PLACEMENTS.gem_drop.label,
      desc: '+15 Premium Gems (10m CD)',
      image: PIXEL_ART_ASSETS.shopGemCrate,
      panel: 'pixel-panel-blue',
      btn: 'btn-sky',
      btnText: 'AD · +15 GEMS',
      activeText: null,
      cd: gemCd,
    },
    {
      id: 'coin_vault' as const,
      title: 'Gold Bank Vault',
      desc: 'Instant +10 min mining output (5m CD)',
      image: PIXEL_ART_ASSETS.shopCoinVault,
      panel: 'pixel-panel-gold',
      btn: 'btn-gold',
      btnText: 'AD · OPEN VAULT',
      activeText: null,
      cd: vaultCd,
    },
    {
      id: 'lucky_chest' as const,
      title: 'Lucky Mystery Chest',
      desc: '+15 SAT, +8 Gems & +250 Coins (8m CD)',
      image: PIXEL_ART_ASSETS.shopAdFreePass,
      panel: 'pixel-panel-green',
      btn: 'btn-lime',
      btnText: 'AD · OPEN CHEST',
      activeText: null,
      cd: chestCd,
    },
  ];

  const filteredOffers = SHOP_OFFERS.filter((o) => {
    if (tab === 'all') return true;
    if (tab === 'gems') return o.section === 'gems';
    if (tab === 'packs') return o.section === 'bundles' || o.section === 'cosmetics';
    if (tab === 'vip') return o.section === 'pass';
    return false;
  });

  const showAds = tab === 'all' || tab === 'ads';
  const showOffers = tab !== 'ads';

  const lang = state.settings.language;

  return (
    <div className="w-full h-full overflow-y-auto mine-scroll p-3 sm:p-5 pixel-stone-bg">
      <div className="max-w-6xl mx-auto space-y-5 pb-4">
        {/* Header + SAT Wallet Summary Bar */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display font-bold text-base sm:text-xl tracking-wide text-[#FFF9E6]">
              {t(lang, 'shop_title')}
            </h2>
            <p className="text-[11px] sm:text-xs text-[#E2D7C3] mt-1">
              {runtimeConfig?.billingLive ? 'Verified Store' : 'Digital Store'} ·{' '}
              {state.admob.rewardedAdsWatched} rewarded ads completed
            </p>
          </div>

          {/* Compact SAT Wallet Banner */}
          <div className="pixel-plaque px-3 py-2 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <SatCoinIcon className="w-6 h-6 shrink-0" />
              <div className="leading-tight min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono-num text-xl font-bold text-[#FFE899]">
                    {formatNumber(state.satPoints)} SAT
                  </span>
                  <span className="text-[10px] font-mono-num text-[#8BF03B]">
                    ≈ €{satEur.toFixed(4)}
                  </span>
                </div>
                <div className="w-32 sm:w-40 h-1.5 mt-0.5 bg-[#120C06] border border-[#6B4F20] overflow-hidden">
                  <div className="h-full bg-[#8BF03B]" style={{ width: `${Math.max(2, satPct)}%` }} />
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenCashOut}
              className="game-btn btn-lime px-3 h-9 text-[10px] font-pixel font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>CASH OUT</span>
            </button>
          </div>
        </div>

        {/* Organized Shop Filter Tabs */}
        <div
          className="grid grid-cols-5 gap-1 p-1 bg-[#221A12]/95 border-2 border-[#120B05] shadow-[inset_0_0_0_1px_#B88A38]"
          role="tablist"
          aria-label="Shop categories"
        >
          {([
            ['all', 'ALL'],
            ['ads', 'FREE ADS'],
            ['gems', 'GEMS'],
            ['packs', 'PACKS'],
            ['vip', 'VIP'],
          ] as [ShopTab, string][]).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`py-2 px-1 text-[9px] sm:text-xs font-pixel font-bold whitespace-nowrap transition-colors ${
                tab === id
                  ? 'bg-[#FFE066] text-[#221404]'
                  : 'text-[#F0E4CC] hover:text-[#FFE066]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Illustrated Free AdMob Reward Cards */}
        {showAds && (
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-pixel font-bold uppercase tracking-wider text-[#FFE29A]">
                Free Ad Rewards
              </h3>
              <span className="hidden sm:inline text-[10px] font-mono-num text-[#7DD3FC]">
                Unity Ads · ID 800562433
              </span>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3.5">
              {adCards.map((card) => (
                <div
                  key={card.id}
                  className={`${card.panel} flex flex-col overflow-hidden`}
                >
                  <ShopImageFrame
                    src={card.image}
                    alt={card.title}
                    className="h-24 sm:h-32"
                    imgClassName={
                      card.id === 'overdrive'
                        ? 'object-cover scale-[1.24]'
                        : card.id === 'lucky_chest'
                        ? 'object-contain py-1'
                        : 'object-cover'
                    }
                    frameClassName={
                      card.id === 'lucky_chest'
                        ? 'bg-[radial-gradient(circle_at_center,#10b981_0%,#064e3b_70%,#052e22_100%)]'
                        : 'bg-[#161A20]'
                    }
                  />
                  <div className="p-2.5 sm:p-3 flex flex-col flex-1 gap-2">
                    <div>
                      <div className="text-[10px] sm:text-xs font-pixel font-bold text-[#FFF9E6] leading-tight">
                        {card.title}
                      </div>
                      <p className="text-[9px] sm:text-[11px] text-[#E6DAC4] mt-1 leading-snug">
                        {card.desc}
                      </p>
                      {card.activeText && (
                        <div className="text-sm sm:text-base font-mono-num text-[#A3FF52] mt-1">
                          {card.activeText}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      data-testid={`admob-${card.id}`}
                      disabled={card.cd > 0}
                      onClick={() => onWatchRewardedAd(card.id)}
                      className={`game-btn mt-auto h-9 sm:h-10 px-2 text-[9px] sm:text-[10px] font-pixel font-bold flex items-center justify-center gap-1 whitespace-nowrap ${
                        card.cd > 0 ? 'bg-[#5A4E43] text-[#DFD5C7]' : card.btn
                      }`}
                    >
                      <PlaySquare className="w-3.5 h-3.5 shrink-0" />
                      <span>{card.cd > 0 ? `CD ${formatClock(card.cd)}` : card.btnText}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Interstitial Policy Bar */}
            <div className="p-3 pixel-panel-dark flex flex-wrap items-center justify-between gap-2.5 text-[10px] sm:text-xs">
              <div className="flex items-center gap-2 text-[#E2D7C3]">
                <Tv className="w-4 h-4 text-[#FFE066] shrink-0" />
                <span>
                  Break Ads: 3m cooldown · Max 4/session ·{' '}
                  {state.admob.adFreePassOwned
                    ? 'Disabled (VIP Owned)'
                    : interstitialEligible
                    ? 'Active'
                    : 'Cooling down'}
                </span>
              </div>
              <span className="text-[10px] font-pixel text-[#8BF03B]">
                {runtimeConfig?.ssvEnabled ? 'SSV PROTECTED' : 'READY'}
              </span>
            </div>
          </section>
        )}

        {/* Illustrated Store Packages */}
        {showOffers && (
          <section className="space-y-3">
            <h3 className="text-xs font-pixel font-bold uppercase tracking-wider text-[#FFE29A]">
              Store Packages
            </h3>

            {!runtimeConfig?.billingLive && (
              <div className="p-3 bg-[#241A12] border-2 border-[#B8700E] text-xs text-[#FFE29A] flex items-start gap-2 leading-snug">
                <Lock className="w-4 h-4 text-[#FB923C] shrink-0 mt-0.5" />
                <span>{t(lang, 'shop_billing_locked')}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-3.5">
              {filteredOffers.map((offer) => {
                const ownedCosmetic = Boolean(
                  offer.cosmeticId && state.ownedCosmetics.includes(offer.cosmeticId)
                );
                const equipped = offer.cosmeticId && state.settings.activeTheme === offer.cosmeticId;
                const ownedPass = Boolean(offer.grantsAdFree && state.admob.adFreePassOwned);
                const isPaymentLocked = Boolean(offer.requiresRealPayment);
                const gemCost = offer.gemsGrant && offer.gemsGrant < 0 ? Math.abs(offer.gemsGrant) : 0;
                const cannotAffordGems = gemCost > 0 && !ownedCosmetic && state.gems < gemCost;
                const imgSrc = getOfferImage(offer.id);

                if (offer.grantsAdFree) {
                  return (
                    <div
                      key={offer.id}
                      className={`sm:col-span-2 lg:col-span-3 pixel-panel-green overflow-hidden flex flex-col sm:flex-row ${
                        isPaymentLocked && !ownedPass ? 'opacity-80' : ''
                      }`}
                    >
                      <div className="sm:w-56 shrink-0">
                        <ShopImageFrame
                          src={imgSrc}
                          alt={offer.title}
                          className="h-32 sm:h-full"
                          imgClassName="object-contain py-1.5"
                          frameClassName="bg-[radial-gradient(circle_at_center,#10b981_0%,#064e3b_70%,#052e22_100%)]"
                        />
                      </div>
                      <div className="p-4 flex-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm sm:text-base font-pixel font-bold text-[#FFF9E6]">
                              {offer.title}
                            </span>
                            <ShieldCheck className="w-4 h-4 text-[#A3FF52] shrink-0" />
                          </div>
                          <p className="text-xs text-[#E2F5E6] leading-snug">{offer.description}</p>
                        </div>
                        <button
                          type="button"
                          disabled={ownedPass || isPaymentLocked}
                          onClick={() => onPurchaseOffer(offer.id)}
                          className={`game-btn h-11 px-5 text-xs font-pixel font-bold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                            ownedPass
                              ? 'bg-[#1D4025] text-[#A3FF52]'
                              : isPaymentLocked
                              ? 'bg-[#42382E] text-[#C8BCAE]'
                              : 'btn-gold'
                          }`}
                        >
                          {ownedPass ? (
                            <>
                              <Check className="w-4 h-4" />
                              <span>{t(lang, 'owned')}</span>
                            </>
                          ) : isPaymentLocked ? (
                            <>
                              <Lock className="w-3.5 h-3.5" />
                              <span>{t(lang, 'billing_soon')}</span>
                            </>
                          ) : (
                            <span>{offer.priceLabel}</span>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={offer.id}
                    className={`pixel-panel overflow-hidden flex flex-col ${
                      isPaymentLocked ? 'opacity-80' : ''
                    }`}
                  >
                    <ShopImageFrame src={imgSrc} alt={offer.title} className="h-28 sm:h-32" />
                    <div className="p-3 flex flex-col flex-1 gap-2">
                      <div>
                        <div className="text-xs font-pixel font-bold text-[#FFF9E6]">{offer.title}</div>
                        <p className="text-[11px] text-[#E2D7C3] leading-snug mt-1">
                          {offer.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isPaymentLocked || cannotAffordGems}
                        onClick={() => onPurchaseOffer(offer.id)}
                        className={`game-btn mt-auto h-9 px-3 text-[10px] font-pixel font-bold flex items-center justify-center gap-1.5 whitespace-nowrap ${
                          isPaymentLocked
                            ? 'bg-[#42382E] text-[#C8BCAE]'
                            : ownedCosmetic
                            ? 'btn-sky'
                            : cannotAffordGems
                            ? 'bg-[#4A4138] text-[#D4C8B8]'
                            : 'btn-gold'
                        }`}
                      >
                        {isPaymentLocked ? (
                          <Lock className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <Banknote className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>
                          {isPaymentLocked
                            ? `${offer.priceLabel} · ${t(lang, 'billing_soon')}`
                            : ownedCosmetic
                            ? equipped
                              ? t(lang, 'equipped')
                              : t(lang, 'equip_theme')
                            : offer.priceLabel}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
