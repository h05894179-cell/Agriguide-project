import React from 'react';
import { Loader2, LogIn, LogOut } from 'lucide-react';
import type { User } from 'firebase/auth';
import { UI_STRINGS, type UiLang } from '../lib/i18n';

export type NavTab = 'advisory' | 'soil' | 'learning' | 'registry' | 'audit';

interface HeaderProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  user: User | null;
  authReady: boolean;
  signingIn?: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  uiLang: UiLang;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  user,
  authReady,
  signingIn = false,
  onSignIn,
  onSignOut,
  uiLang,
}) => {
  const t = UI_STRINGS[uiLang];
  const navItems: Array<{ id: NavTab; label: string }> = [
    { id: 'advisory', label: t.navAdvisory },
    { id: 'soil', label: t.navSoil },
    { id: 'learning', label: t.navLearning },
    { id: 'registry', label: t.navRegistry },
    { id: 'audit', label: t.navAudit },
  ];

  return (
    <header className="sticky top-0 z-30 bg-white/92 backdrop-blur-md border-b border-[#dce5d8]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand wordmark (single text element, no descriptor/pill) */}
        <button
          type="button"
          onClick={() => onSelectTab('advisory')}
          className="font-display text-xl font-semibold tracking-tight text-[#14432a] whitespace-nowrap shrink-0 hover:text-[#1f6b3f] transition-colors text-left cursor-pointer"
        >
          {t.brand}
        </button>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav className="hidden md:flex items-center gap-6" aria-label="Primary navigation">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`py-2 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'border-[#1f6b3f] text-[#14432a]'
                    : 'border-transparent text-[#4b5d50] hover:text-[#142419] hover:border-[#b9cbb6]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary Action */}
        <div className="flex items-center shrink-0">
          {!authReady ? (
            <span className="text-xs text-[#5d6f62] whitespace-nowrap shrink-0">Loading...</span>
          ) : user ? (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#1c3222] bg-[#eef4eb] border border-[#d6e0d2] rounded-xl hover:bg-[#e1ece0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title={`Signed in as ${user.email || user.displayName || 'Farmer'}`}
            >
              <span className="max-w-[140px] truncate">{user.displayName || user.email}</span>
              <LogOut className="w-3.5 h-3.5 text-[#4b5d50] shrink-0" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#14432a] rounded-xl hover:bg-[#1f6b3f] disabled:opacity-75 disabled:cursor-wait transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {signingIn ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
              ) : (
                <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>
                {signingIn ? (uiLang === 'kn' ? 'ಸೈನ್ ಇನ್ ಆಗುತ್ತಿದೆ…' : 'Signing in…') : t.signIn}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Compact Mobile navigation strip (keeps sticky header concise on small screens) */}
      <nav
        className="md:hidden border-t border-[#ebf0e8] px-4 py-1.5 flex items-center gap-4 overflow-x-auto"
        aria-label="Mobile navigation"
      >
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`py-1 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                isActive
                  ? 'border-[#1f6b3f] text-[#14432a]'
                  : 'border-transparent text-[#4b5d50]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
