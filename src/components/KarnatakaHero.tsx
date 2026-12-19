import React, { useState } from 'react';
import { ArrowDownRight, Leaf, ShieldCheck, Sprout } from 'lucide-react';
import type { UiLang } from '../lib/i18n';
import { UI_STRINGS } from '../lib/i18n';
import { REVIEWED_KNOWLEDGE_VERSION } from '../data/reviewedCatalog';

interface KarnatakaHeroProps {
  uiLang: UiLang;
  onChangeUiLang: (lang: UiLang) => void;
  onStartAdvisoryClick: () => void;
  onExploreCropsClick: () => void;
}

const KARNATAKA_HERO_PHOTO = '/src/assets/images/karnataka_hero_farmland_1797655103851.jpg';

export const KarnatakaHero: React.FC<KarnatakaHeroProps> = ({
  uiLang,
  onChangeUiLang,
  onStartAdvisoryClick,
  onExploreCropsClick,
}) => {
  const [imgErr, setImgErr] = useState(false);
  const t = UI_STRINGS[uiLang];

  return (
    <section
      className="relative overflow-hidden rounded-2xl bg-[#10301e] text-white shadow-[0_20px_50px_-24px_rgba(16,48,30,0.45)] animate-fade-rise"
      aria-label="Krishi Suraksha Karnataka Farming Hero"
    >
      {/* Slowly moving hero farmland background */}
      {!imgErr ? (
        <img
          src={KARNATAKA_HERO_PHOTO}
          alt="Morning sunlight over Karnataka paddy fields, golden ragi crops, and coconut palms"
          referrerPolicy="no-referrer"
          onError={() => setImgErr(true)}
          className="absolute inset-0 w-full h-full object-cover animate-hero-bg"
        />
      ) : (
        <div
          className="absolute inset-0 bg-gradient-to-br from-[#0d2b1a] via-[#1b5936] to-[#6f4726]"
          aria-hidden="true"
        />
      )}

      {/* Measured contrast scrim ensuring >4.5:1 legibility */}
      <div
        className="absolute inset-0 bg-gradient-to-r from-[#0a2214]/92 via-[#0f331f]/74 to-[#0f331f]/32"
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 bg-gradient-to-t from-[#0a2214]/70 via-transparent to-[#0a2214]/25"
        aria-hidden="true"
      />

      {/* Gentle morning sunlight sweep */}
      <div
        className="pointer-events-none absolute -top-24 right-1/4 w-[38rem] h-[22rem] rounded-full bg-[#f5c542]/20 blur-3xl animate-sun-sweep"
        aria-hidden="true"
      />

      {/* Subtle floating leaf accents (decorative, pointer-events-none, disabled on reduced motion) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <Leaf className="absolute top-6 left-[58%] w-5 h-5 text-[#d9f0a3]/50 animate-leaf-1" />
        <Leaf className="absolute top-14 left-[78%] w-4 h-4 text-[#f5d061]/45 animate-leaf-2" />
        <Leaf className="absolute top-4 left-[44%] w-3.5 h-3.5 text-[#c7eab9]/45 animate-leaf-3" />
      </div>

      {/* Hero Foreground Content */}
      <div className="relative z-10 p-6 sm:p-10 lg:p-12 flex flex-col justify-between min-h-[360px] lg:min-h-[410px] gap-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="inline-flex items-center gap-2 text-xs font-medium tracking-wide text-[#e6f3d8]">
            <Sprout className="w-4 h-4 text-[#f1c44d] shrink-0" aria-hidden="true" />
            <span>{t.heroKicker}</span>
          </p>

          {/* Segmented English | ಕನ್ನಡ switcher placed cleanly in hero below <header> */}
          <div
            className="inline-flex items-center gap-1 p-1 rounded-lg hero-glass shrink-0"
            role="group"
            aria-label="Language switcher"
          >
            <button
              type="button"
              onClick={() => onChangeUiLang('en')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                uiLang === 'en'
                  ? 'bg-white text-[#14432a] shadow-sm'
                  : 'text-white/90 hover:text-white'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => onChangeUiLang('kn')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                uiLang === 'kn'
                  ? 'bg-white text-[#14432a] shadow-sm'
                  : 'text-white/90 hover:text-white'
              }`}
            >
              ಕನ್ನಡ
            </button>
          </div>
        </div>

        <div className="max-w-2xl space-y-4">
          <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-semibold leading-[1.12] text-white [text-wrap:balance]">
            {t.heroTitle}
          </h1>
          <p className="text-sm sm:text-base text-[#edf5e9]/92 leading-relaxed max-w-xl">
            {t.heroBody}
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onStartAdvisoryClick}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#f1c44d] text-[#142419] text-sm font-semibold hover:bg-[#f7d06b] active:scale-[0.99] transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
            >
              <span>{t.heroPrimaryCta}</span>
              <ArrowDownRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onExploreCropsClick}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl hero-glass text-white text-sm font-medium hover:bg-white/22 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Leaf className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.heroSecondaryCta}</span>
            </button>
          </div>
        </div>

        {/* Clean unboxed trust strip (zero static pills) */}
        <div className="pt-4 border-t border-white/18 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#e6f2e2]/90">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#f1c44d] shrink-0" aria-hidden="true" />
            <span>
              {t.kbLabel} <span className="font-mono tabular-nums">{REVIEWED_KNOWLEDGE_VERSION}</span>
            </span>
          </span>
          <span aria-hidden="true">·</span>
          <span>{t.soilGuardLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{t.labelGuardLabel}</span>
        </div>
      </div>
    </section>
  );
};
