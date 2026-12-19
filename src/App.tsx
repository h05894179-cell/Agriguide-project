import React, { useCallback, useEffect, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { AlertTriangle, ExternalLink, RotateCcw, X } from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
import {
  checkIsReviewer,
  createAdvisoryRecord,
  createCropRecord,
  createObservation,
  createSoilReport,
  fetchAdvisories,
  fetchApprovedProducts,
  fetchCropRecords,
  fetchKnowledgeArticles,
  fetchObservations,
  fetchSoilReports,
  fetchUserProfile,
  removeCropRecord,
  removeSoilReport,
  saveUserProfile,
  seedReviewedCatalogToFirestore,
  updateAdvisoryReview,
  upsertApprovedProduct,
  upsertKnowledgeArticle,
} from './lib/firestoreService';
import {
  REVIEWED_APPROVED_PRODUCTS,
  REVIEWED_KNOWLEDGE_ARTICLES,
  REVIEWED_KNOWLEDGE_VERSION,
} from './data/reviewedCatalog';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header, type NavTab } from './components/Header';
import { AdvisoryStudio } from './components/AdvisoryStudio';
import { SoilAndCropsView } from './components/SoilAndCropsView';
import { AwarenessView } from './components/AwarenessView';
import { RegistryView } from './components/RegistryView';
import { AuditTrailView } from './components/AuditTrailView';
import { UI_STRINGS, type UiLang } from './lib/i18n';
import type {
  AdvisoryRecord,
  ApprovedProduct,
  CropRecord,
  KnowledgeArticle,
  ObservationRecord,
  ReviewerStatus,
  SoilReport,
  UserProfile,
} from './types/krishi';

function KrishiSurakshaWorkspace() {
  const [activeTab, setActiveTab] = useState<NavTab>('advisory');
  const [uiLang, setUiLang] = useState<UiLang>('en');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isReviewer, setIsReviewer] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [soilReports, setSoilReports] = useState<SoilReport[]>([]);
  const [crops, setCrops] = useState<CropRecord[]>([]);
  const [observations, setObservations] = useState<ObservationRecord[]>([]);
  const [advisories, setAdvisories] = useState<AdvisoryRecord[]>([]);
  const [articles, setArticles] = useState<KnowledgeArticle[]>(REVIEWED_KNOWLEDGE_ARTICLES);
  const [products, setProducts] = useState<ApprovedProduct[]>(REVIEWED_APPROVED_PRODUCTS);
  const [authError, setAuthError] = useState<{ code: string; message: string } | null>(null);
  const [signingIn, setSigningIn] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && window.sessionStorage.getItem('krishi_auth_redirect') === '1';
    } catch {
      return false;
    }
  });

  const loadWorkspaceData = useCallback(async (currentUser: User) => {
    const reviewer = await checkIsReviewer(currentUser.uid, currentUser.email);
    setIsReviewer(reviewer);

    let prof = await fetchUserProfile(currentUser.uid);
    if (!prof) {
      await saveUserProfile(currentUser.uid, {
        displayName: currentUser.displayName || 'Farmer',
        country: 'India',
        state: 'Karnataka',
        preferredLanguage: 'Kannada',
      });
      prof = await fetchUserProfile(currentUser.uid);
    }
    setProfile(prof);

    const [sr, cr, ob, adv, fsArticles, fsProducts] = await Promise.all([
      fetchSoilReports(currentUser.uid),
      fetchCropRecords(currentUser.uid),
      fetchObservations(currentUser.uid),
      fetchAdvisories(currentUser.uid, reviewer),
      fetchKnowledgeArticles(reviewer),
      fetchApprovedProducts(reviewer),
    ]);

    setSoilReports(sr);
    setCrops(cr);
    setObservations(ob);
    setAdvisories(adv);
    if (fsArticles.length > 0) setArticles(fsArticles);
    if (fsProducts.length > 0) setProducts(fsProducts);
  }, []);

  const getAuthErrorCode = (err: unknown): string => {
    if (typeof err === 'object' && err !== null && 'code' in err) {
      return String((err as { code: unknown }).code);
    }
    return 'auth/unknown';
  };

  const getAuthErrorCopy = (code: string, rawMessage: string, lang: UiLang) => {
    if (code === 'auth/popup-blocked') {
      return lang === 'kn'
        ? 'ಬ್ರೌಸರ್ ಸೈನ್-ಇನ್ ವಿಂಡೋವನ್ನು ತಡೆದಿದೆ. ದಯವಿಟ್ಟು ಪಾಪ್-ಅಪ್/ರೀಡೈರೆಕ್ಟ್‌ಗೆ ಅನುಮತಿ ನೀಡಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ಹೊಸ ಟ್ಯಾಬ್‌ನಲ್ಲಿ ತೆರೆಯಿರಿ.'
        : 'Your browser blocked the sign-in window. Allow pop-ups or redirects for this site and try again, or open the app in a new tab.';
    }
    if (code === 'auth/unauthorized-domain') {
      return lang === 'kn'
        ? 'ಈ ಡೊಮೇನ್ ಅಥವಾ IP ವಿಳಾಸವು Firebase Authentication ನಲ್ಲಿ ಅನುಮತಿಸಲಾಗಿಲ್ಲ. Firebase Console → Authentication → Settings → Authorized domains ನಲ್ಲಿ ಈ ಡೊಮೇನ್ ಸೇರಿಸಿ.'
        : 'This domain or IP address is not authorized in Firebase Authentication. Add it under Firebase Console → Authentication → Settings → Authorized domains.';
    }
    if (code === 'auth/network-request-failed') {
      return lang === 'kn'
        ? 'ನೆಟ್‌ವರ್ಕ್ ದೋಷ ಉಂಟಾಗಿದೆ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ಇಂಟರ್ನೆಟ್ ಸಂಪರ್ಕ ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
        : 'Network error during Google sign-in. Please check your internet connection and try again.';
    }
    if (
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request' ||
      code === 'auth/user-cancelled'
    ) {
      return lang === 'kn'
        ? 'ಗೂಗಲ್ ಸೈನ್-ಇನ್ ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ. ಮುಂದುವರಿಸಲು ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
        : 'Google sign-in was cancelled before finishing. Click Try Again whenever you are ready.';
    }
    return lang === 'kn'
      ? `ಗೂಗಲ್ ಸೈನ್-ಇನ್ ವಿಫಲವಾಗಿದೆ (${code}). ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.`
      : rawMessage || 'Google sign-in failed. Please try again.';
  };

  useEffect(() => {
    let active = true;

    getRedirectResult(auth)
      .then((result) => {
        if (!active) return;
        if (result?.user) {
          setAuthError(null);
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        const code = getAuthErrorCode(err);
        const rawMessage = err instanceof Error ? err.message : '';
        setAuthError({ code, message: rawMessage });
      })
      .finally(() => {
        try {
          window.sessionStorage.removeItem('krishi_auth_redirect');
        } catch {
          // Ignore storage access errors in restricted browsing modes
        }
        if (active) setSigningIn(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setAuthError(null);
        try {
          await loadWorkspaceData(nextUser);
        } catch (err) {
          console.error('Workspace load error:', err);
        }
      } else {
        setIsReviewer(false);
        setProfile(null);
        setSoilReports([]);
        setCrops([]);
        setObservations([]);
        setAdvisories([]);
        setArticles(REVIEWED_KNOWLEDGE_ARTICLES);
        setProducts(REVIEWED_APPROVED_PRODUCTS);
      }
    });
    return unsubscribe;
  }, [loadWorkspaceData]);

  async function handleSignIn() {
    if (signingIn) return;
    setAuthError(null);
    setSigningIn(true);
    try {
      try {
        window.sessionStorage.setItem('krishi_auth_redirect', '1');
      } catch {
        // Continue redirect even if sessionStorage is unavailable
      }
      await signInWithRedirect(auth, googleProvider);
    } catch (err: unknown) {
      try {
        window.sessionStorage.removeItem('krishi_auth_redirect');
      } catch {
        // Ignore storage access errors
      }
      const code = getAuthErrorCode(err);
      const rawMessage = err instanceof Error ? err.message : '';
      setAuthError({ code, message: rawMessage });
      setSigningIn(false);
    }
  }

  async function handleSignOut() {
    setAuthError(null);
    try {
      window.sessionStorage.removeItem('krishi_auth_redirect');
    } catch {
      // Ignore storage access errors
    }
    await signOut(auth);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f8f4] text-[#142419]">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        user={user}
        authReady={authReady}
        signingIn={signingIn}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        uiLang={uiLang}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {authError && (
          <div
            role="alert"
            className="mb-6 p-4 rounded-2xl bg-[#fefaf0] border border-[#e7d4a1] text-[#4d3706] flex flex-col sm:flex-row sm:items-start justify-between gap-4 shadow-sm"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#b3800d] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#3f2c04]">
                  {authError.code === 'auth/popup-blocked'
                    ? uiLang === 'kn'
                      ? 'ಪಾಪ್-ಅಪ್ ತಡೆಹಿಡಿಯಲಾಗಿದೆ (Pop-up Blocked)'
                      : 'Sign-In Pop-up Blocked by Browser'
                    : uiLang === 'kn'
                    ? 'ಸೈನ್-ಇನ್ ಪೂರ್ಣಗೊಂಡಿಲ್ಲ'
                    : 'Sign-In Could Not Complete'}
                </p>
                <p className="text-xs leading-relaxed text-[#5c4308]">
                  {getAuthErrorCopy(authError.code, authError.message, uiLang)}
                </p>
                {authError.code === 'auth/unauthorized-domain' && (
                  <p className="text-[11px] text-[#705411]">
                    {uiLang === 'kn'
                      ? 'Firebase Console ನಲ್ಲಿ ಈ ಡೊಮೇನ್ ಸೇರಿಸಿ: Authentication → Settings → Authorized domains.'
                      : 'Add your current hostname/domain (or local LAN IP) in Firebase Console → Authentication → Settings → Authorized domains.'}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 pl-8 sm:pl-0">
              <button
                type="button"
                onClick={handleSignIn}
                disabled={signingIn}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#14432a] rounded-xl hover:bg-[#1f6b3f] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {signingIn
                    ? uiLang === 'kn'
                      ? 'ಸೈನ್ ಇನ್ ಆಗುತ್ತಿದೆ…'
                      : 'Signing in…'
                    : uiLang === 'kn'
                    ? 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ'
                    : 'Try Again'}
                </span>
              </button>

              {(authError.code === 'auth/popup-blocked' ||
                authError.code === 'auth/unauthorized-domain') && (
                <a
                  href={typeof window !== 'undefined' ? window.location.href : '/'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#14432a] bg-white border border-[#cde0c9] rounded-xl hover:bg-[#f2f7f0] transition-colors whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{uiLang === 'kn' ? 'ಹೊಸ ಟ್ಯಾಬ್‌ನಲ್ಲಿ ತೆರೆಯಿರಿ' : 'Open in New Tab'}</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => setAuthError(null)}
                aria-label="Dismiss sign-in alert"
                className="p-1.5 rounded-lg text-[#705411] hover:bg-[#f5e7c1] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {activeTab === 'advisory' && (
          <AdvisoryStudio
            user={user}
            onSignIn={handleSignIn}
            articles={articles}
            products={products}
            savedCrops={crops}
            savedSoilReports={soilReports}
            defaultCountry={profile?.country || 'India'}
            defaultState={profile?.state || 'Karnataka'}
            defaultLanguage={profile?.preferredLanguage || 'Kannada'}
            uiLang={uiLang}
            onChangeUiLang={setUiLang}
            onNavigateTab={setActiveTab}
            onSaveAdvisory={async (payload) => {
              if (!user) return null;
              const newId = await createAdvisoryRecord(user.uid, {
                country: payload.country,
                state: payload.state,
                cropName: payload.cropName,
                inputs: {
                  variety: payload.variety,
                  season: payload.season,
                  growthStage: payload.growthStage,
                  area: payload.area,
                  areaUnit: payload.areaUnit,
                  language: payload.language,
                  soilReportSummary: payload.soilReport as Record<string, unknown>,
                  observationSummary: payload.observation as Record<string, unknown>,
                },
                recommendations: payload.recommendations,
                warnings: payload.recommendations.warnings,
                assumptions: payload.assumptions,
                confidence: payload.recommendations.confidence,
                reviewedKnowledgeVersion: REVIEWED_KNOWLEDGE_VERSION,
                reviewerStatus: payload.reviewerStatus,
              });
              const updated = await fetchAdvisories(user.uid, isReviewer);
              setAdvisories(updated);
              return newId;
            }}
            onFlagForExpert={async (advisoryId) => {
              await updateAdvisoryReview(advisoryId, 'flagged_for_expert');
              if (user) {
                const updated = await fetchAdvisories(user.uid, isReviewer);
                setAdvisories(updated);
              }
            }}
          />
        )}

        {activeTab === 'soil' && (
          <SoilAndCropsView
            user={user}
            onSignIn={handleSignIn}
            uiLang={uiLang}
            soilReports={soilReports}
            crops={crops}
            observations={observations}
            onAddSoilReport={async (rep) => {
              if (!user) return;
              await createSoilReport(user.uid, rep);
              setSoilReports(await fetchSoilReports(user.uid));
            }}
            onDeleteSoilReport={async (id) => {
              if (!user) return;
              await removeSoilReport(id);
              setSoilReports(await fetchSoilReports(user.uid));
            }}
            onAddCrop={async (crop) => {
              if (!user) return;
              await createCropRecord(user.uid, crop);
              setCrops(await fetchCropRecords(user.uid));
            }}
            onDeleteCrop={async (id) => {
              if (!user) return;
              await removeCropRecord(id);
              setCrops(await fetchCropRecords(user.uid));
            }}
            onAddObservation={async (obs) => {
              if (!user) return;
              await createObservation(user.uid, obs);
              setObservations(await fetchObservations(user.uid));
            }}
          />
        )}

        {activeTab === 'learning' && (
          <AwarenessView user={user} onSignIn={handleSignIn} articles={articles} uiLang={uiLang} />
        )}

        {activeTab === 'registry' && (
          <RegistryView
            isReviewer={isReviewer}
            products={products}
            articles={articles}
            uiLang={uiLang}
            onSeedCatalog={async () => {
              await seedReviewedCatalogToFirestore();
              setArticles(await fetchKnowledgeArticles(isReviewer));
              setProducts(await fetchApprovedProducts(isReviewer));
            }}
            onUpsertProduct={async (prod) => {
              await upsertApprovedProduct(prod);
              setProducts(await fetchApprovedProducts(isReviewer));
            }}
            onUpsertArticle={async (art) => {
              await upsertKnowledgeArticle(art);
              setArticles(await fetchKnowledgeArticles(isReviewer));
            }}
          />
        )}

        {activeTab === 'audit' && (
          <AuditTrailView
            user={user}
            isReviewer={isReviewer}
            advisories={advisories}
            uiLang={uiLang}
            onSignIn={handleSignIn}
            onUpdateReview={async (id: string, status: ReviewerStatus, notes?: string) => {
              await updateAdvisoryReview(id, status, notes);
              if (user) {
                setAdvisories(await fetchAdvisories(user.uid, isReviewer));
              }
            }}
          />
        )}
      </main>

      <footer className="border-t border-[#dce5d8] bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#4f6154]">
          <p className="max-w-2xl leading-relaxed">{UI_STRINGS[uiLang].footerDisclaimer}</p>
          <p className="shrink-0 font-medium text-[#14432a]">
            {UI_STRINGS[uiLang].footerPrivacy} · {UI_STRINGS[uiLang].kbLabel}{' '}
            <span className="font-mono tabular-nums">{REVIEWED_KNOWLEDGE_VERSION}</span>
          </p>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <KrishiSurakshaWorkspace />
    </ErrorBoundary>
  );
}
