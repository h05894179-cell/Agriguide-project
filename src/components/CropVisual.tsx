import React, { useState } from 'react';
import type { KarnatakaCropProfile } from '../data/karnatakaData';

interface CropVisualProps {
  crop: KarnatakaCropProfile;
  className?: string;
}

const VARIANT_PALETTES: Record<
  KarnatakaCropProfile['botanicalVariant'],
  { bg: string; accent: string; secondary: string; badge: string }
> = {
  ragi: { bg: 'from-[#f4ece3] to-[#e9dfd2]', accent: '#754a26', secondary: '#1f6b3f', badge: 'ರಾಗಿ' },
  paddy: { bg: 'from-[#eef6e8] to-[#dfeecd]', accent: '#1f6b3f', secondary: '#c89417', badge: 'ಭತ್ತ' },
  maize: { bg: 'from-[#fcf6e0] to-[#f2e8bd]', accent: '#b3800d', secondary: '#1f6b3f', badge: 'ಜೋಳ' },
  jowar: { bg: 'from-[#f6efe2] to-[#eadcc5]', accent: '#805328', secondary: '#2f6c44', badge: 'ಜೋಳ' },
  bajra: { bg: 'from-[#f0f3e6] to-[#e2e7d0]', accent: '#556b2f', secondary: '#b3800d', badge: 'ಸಜ್ಜೆ' },
  foxtail: { bg: 'from-[#fbf3dc] to-[#f0e2b8]', accent: '#b3800d', secondary: '#6b4721', badge: 'ನವಣೆ' },
  little: { bg: 'from-[#ecf3ea] to-[#d9e7d6]', accent: '#276741', secondary: '#9f761e', badge: 'ಸಾಮೆ' },
  groundnut: { bg: 'from-[#f6ece0] to-[#ead7c2]', accent: '#8a5a30', secondary: '#2a7243', badge: 'ಶೇಂಗಾ' },
  cotton: { bg: 'from-[#f3f6f2] to-[#e3ebe0]', accent: '#1f5a38', secondary: '#7a8a78', badge: 'ಹತ್ತಿ' },
  sugarcane: { bg: 'from-[#edf5e6] to-[#d7e8ca]', accent: '#1c633a', secondary: '#8c6b2f', badge: 'ಕಬ್ಬು' },
  tomato: { bg: 'from-[#fbece8] to-[#f2dcd6]', accent: '#b43c2a', secondary: '#1f6b3f', badge: 'ಟೊಮೆಟೊ' },
  chilli: { bg: 'from-[#edf5eb] to-[#d8e8d3]', accent: '#1c6838', secondary: '#b43c2a', badge: 'ಮೆಣಸಿನಕಾಯಿ' },
  onion: { bg: 'from-[#f6eef2] to-[#e9dce2]', accent: '#7c3f58', secondary: '#266840', badge: 'ಈರುಳ್ಳಿ' },
  turmeric: { bg: 'from-[#fcf2d9] to-[#f5e1ae]', accent: '#c0820a', secondary: '#1f6b3f', badge: 'ಅರಿಶಿನ' },
  arecanut: { bg: 'from-[#e9f2e9] to-[#d4e5d5]', accent: '#14432a', secondary: '#8a5a30', badge: 'ಅಡಿಕೆ' },
  coconut: { bg: 'from-[#e9f3ee] to-[#d3e6dc]', accent: '#1b5936', secondary: '#754a26', badge: 'ತೆಂಗು' },
};

function renderBotanicalArt(variant: KarnatakaCropProfile['botanicalVariant'], accent: string, secondary: string) {
  switch (variant) {
    case 'jowar':
    case 'bajra':
    case 'foxtail':
    case 'little':
    case 'ragi':
      return (
        <svg viewBox="0 0 180 120" className="w-full h-full" aria-hidden="true">
          <path d="M90 112 C90 80 86 58 92 26" stroke={secondary} strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <path d="M89 88 C68 78 54 68 48 56" stroke={secondary} strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <path d="M91 74 C112 64 126 54 134 42" stroke={secondary} strokeWidth="2.5" fill="none" strokeLinecap="round" />
          {variant === 'foxtail' ? (
            <path d="M92 26 C110 24 122 36 124 52 C110 52 98 44 92 26 Z" fill={accent} opacity="0.88" />
          ) : variant === 'bajra' ? (
            <ellipse cx="92" cy="36" rx="11" ry="26" fill={accent} opacity="0.88" />
          ) : variant === 'little' ? (
            <g fill={accent} opacity="0.85">
              <circle cx="80" cy="34" r="4" /><circle cx="92" cy="24" r="4.5" />
              <circle cx="105" cy="32" r="4" /><circle cx="72" cy="46" r="3.5" />
              <circle cx="90" cy="40" r="4" /><circle cx="110" cy="46" r="3.5" />
              <circle cx="84" cy="54" r="3.5" /><circle cx="100" cy="54" r="3.5" />
            </g>
          ) : (
            <g fill={accent} opacity="0.9">
              <ellipse cx="92" cy="32" rx="15" ry="21" />
              <circle cx="84" cy="26" r="3.2" fill="#fbf3db" opacity="0.55" />
              <circle cx="98" cy="34" r="3.2" fill="#fbf3db" opacity="0.55" />
              <circle cx="88" cy="42" r="3" fill="#fbf3db" opacity="0.45" />
            </g>
          )}
          <path d="M58 112 Q90 98 122 112" stroke={accent} strokeWidth="1.5" opacity="0.3" fill="none" />
        </svg>
      );
    case 'groundnut':
      return (
        <svg viewBox="0 0 180 120" className="w-full h-full" aria-hidden="true">
          <path d="M40 80 Q90 68 140 80" stroke={accent} strokeWidth="1.5" opacity="0.3" fill="none" strokeDasharray="3 4" />
          <g transform="translate(60, 44) rotate(-18)">
            <rect x="0" y="10" width="58" height="24" rx="12" fill={accent} opacity="0.9" />
            <circle cx="16" cy="22" r="8.5" fill={accent} />
            <circle cx="42" cy="22" r="8.5" fill={accent} />
            <path d="M10 18 Q28 12 48 18" stroke="#fbf3db" strokeWidth="1.2" opacity="0.45" fill="none" />
          </g>
          <g fill={secondary} opacity="0.88">
            <ellipse cx="116" cy="34" rx="12" ry="6" transform="rotate(-24 116 34)" />
            <ellipse cx="132" cy="44" rx="12" ry="6" transform="rotate(16 132 44)" />
            <ellipse cx="116" cy="52" rx="11" ry="5.5" transform="rotate(30 116 52)" />
          </g>
        </svg>
      );
    case 'cotton':
      return (
        <svg viewBox="0 0 180 120" className="w-full h-full" aria-hidden="true">
          <path d="M90 112 L90 70" stroke={accent} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M90 74 L68 58 L76 74 L90 80 L104 74 L112 58 Z" fill={accent} opacity="0.9" />
          <g fill="#ffffff" stroke="#d5dfd1" strokeWidth="1.5">
            <circle cx="76" cy="48" r="17" />
            <circle cx="104" cy="48" r="17" />
            <circle cx="90" cy="34" r="18" />
          </g>
          <path d="M62 96 Q90 84 118 96" stroke={accent} strokeWidth="2" opacity="0.25" fill="none" />
        </svg>
      );
    case 'sugarcane':
      return (
        <svg viewBox="0 0 180 120" className="w-full h-full" aria-hidden="true">
          {[68, 90, 112].map((x, idx) => (
            <g key={x}>
              <rect x={x - 5} y={24 + idx * 4} width="10" height={88 - idx * 4} rx="4" fill={accent} opacity={0.9 - idx * 0.12} />
              <line x1={x - 6} y1={48} x2={x + 6} y2={48} stroke="#e7f3ea" strokeWidth="2" />
              <line x1={x - 6} y1={72} x2={x + 6} y2={72} stroke="#e7f3ea" strokeWidth="2" />
              <line x1={x - 6} y1={94} x2={x + 6} y2={94} stroke="#e7f3ea" strokeWidth="2" />
            </g>
          ))}
          <path d="M68 28 Q42 18 28 38" stroke={accent} strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M90 28 Q120 12 146 28" stroke={accent} strokeWidth="3" fill="none" strokeLinecap="round" />
        </svg>
      );
    case 'onion':
      return (
        <svg viewBox="0 0 180 120" className="w-full h-full" aria-hidden="true">
          <path d="M84 48 C82 28 74 20 66 12" stroke={secondary} strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M90 46 C90 24 92 16 96 8" stroke={secondary} strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <path d="M96 48 C100 30 108 22 118 16" stroke={secondary} strokeWidth="2.8" fill="none" strokeLinecap="round" />
          <path d="M90 42 C66 48 56 68 62 86 C68 100 84 106 90 106 C96 106 112 100 118 86 C124 68 114 48 90 42 Z" fill={accent} opacity="0.88" />
          <path d="M90 44 C78 58 78 86 90 104" stroke="#f9e9f0" strokeWidth="1.5" opacity="0.55" fill="none" />
          <path d="M90 44 C102 58 102 86 90 104" stroke="#f9e9f0" strokeWidth="1.5" opacity="0.55" fill="none" />
        </svg>
      );
    case 'turmeric':
      return (
        <svg viewBox="0 0 180 120" className="w-full h-full" aria-hidden="true">
          <path d="M126 30 C112 18 92 22 86 42 C106 48 122 44 126 30 Z" fill={secondary} opacity="0.86" />
          <g transform="translate(52, 52)">
            <rect x="0" y="10" width="76" height="22" rx="11" fill={accent} opacity="0.92" />
            <rect x="18" y="28" width="44" height="18" rx="9" fill="#d99714" opacity="0.92" />
            <line x1="20" y1="12" x2="20" y2="30" stroke="#fefaf0" strokeWidth="1.5" opacity="0.45" />
            <line x1="40" y1="12" x2="40" y2="30" stroke="#fefaf0" strokeWidth="1.5" opacity="0.45" />
            <line x1="58" y1="12" x2="58" y2="30" stroke="#fefaf0" strokeWidth="1.5" opacity="0.45" />
          </g>
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 180 120" className="w-full h-full" aria-hidden="true">
          <circle cx="90" cy="60" r="28" fill={accent} opacity="0.82" />
          <path d="M90 32 C108 16 122 28 96 48" fill={secondary} />
        </svg>
      );
  }
}

export const CropVisual: React.FC<CropVisualProps> = ({ crop, className = '' }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const palette = VARIANT_PALETTES[crop.botanicalVariant];

  if (crop.photoSrc && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-[#eaf0e6] ${className}`}>
        <img
          src={crop.photoSrc}
          alt={crop.photoAlt || crop.nameEn}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#0d2b1a]/45 via-transparent to-transparent pointer-events-none"
          aria-hidden="true"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${palette.bg} botanical-grid-surface flex items-center justify-center p-4 ${className}`}
    >
      <div className="w-full h-full max-w-[200px] max-h-[126px] transition-transform duration-300 ease-out group-hover:scale-105">
        {renderBotanicalArt(crop.botanicalVariant, palette.accent, palette.secondary)}
      </div>
    </div>
  );
};
