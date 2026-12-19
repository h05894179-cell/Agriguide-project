import React, { useMemo, useState } from 'react';
import { BookOpen, Leaf, Loader2, ShieldCheck, Sprout } from 'lucide-react';
import type { User } from 'firebase/auth';
import { UI_STRINGS, type UiLang } from '../lib/i18n';
import type { AwarenessCardResult, KnowledgeArticle } from '../types/krishi';

interface AwarenessViewProps {
  user: User | null;
  onSignIn: () => void;
  articles: KnowledgeArticle[];
  uiLang: UiLang;
}

const IPM_IMG_PATH = '/src/assets/images/card_ipm_scouting_1797602521626.jpg';
const SOIL_IMG_PATH = '/src/assets/images/card_soil_testing_1797602521350.jpg';

export const AwarenessView: React.FC<AwarenessViewProps> = ({
  user,
  onSignIn,
  articles,
  uiLang,
}) => {
  const t = UI_STRINGS[uiLang];
  const [cropFilter, setCropFilter] = useState('All');
  const [langFilter, setLangFilter] = useState('All');

  // Interactive 250-word farmer learning card generator
  const [topic, setTopic] = useState('Jeevamrutha, Trichoderma & Neem Extract (NSKE 5%) Organic IPM');
  const [crop, setCrop] = useState('Ragi');
  const [language, setLanguage] = useState('Kannada');
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [generatedCard, setGeneratedCard] = useState<AwarenessCardResult | null>(null);

  const [ipmImgErr, setIpmImgErr] = useState(false);
  const [soilImgErr, setSoilImgErr] = useState(false);

  const reviewedArticles = useMemo(
    () => articles.filter((a) => a.status === 'reviewed'),
    [articles]
  );

  const cropsList = useMemo(
    () => ['All', ...Array.from(new Set(reviewedArticles.map((a) => a.crop)))],
    [reviewedArticles]
  );
  const langsList = useMemo(
    () => ['All', ...Array.from(new Set(reviewedArticles.map((a) => a.language)))],
    [reviewedArticles]
  );

  const filteredArticles = useMemo(() => {
    return reviewedArticles.filter((a) => {
      const cOk = cropFilter === 'All' || a.crop === cropFilter;
      const lOk = langFilter === 'All' || a.language === langFilter;
      return cOk && lOk;
    });
  }, [reviewedArticles, cropFilter, langFilter]);

  async function handleGenerateCard(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (!user) {
      onSignIn();
      return;
    }

    setGenerating(true);
    try {
      const idToken = await user.getIdToken();
      const resp = await fetch('/api/awareness', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ topic, crop, language, articles: reviewedArticles }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Could not generate learning card.');
      setGeneratedCard(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Learning card generation failed.');
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-8 animate-fade-rise">
      <section className="bg-white border border-[#dce5d8] rounded-2xl p-6 shadow-[0_6px_24px_-18px_rgba(20,67,42,0.2)]">
        <h1 className="font-display text-2xl font-semibold text-[#142419]">{t.learningPageTitle}</h1>
        <p className="mt-1 text-sm text-[#4a5b4f] max-w-2xl">{t.learningPageSub}</p>
      </section>

      {/* Two Visual Editorial Primers */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <article className="bg-white border border-[#dce5d8] rounded-2xl overflow-hidden flex flex-col crop-card-hover">
          <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
            {!ipmImgErr ? (
              <img
                src={IPM_IMG_PATH}
                alt="Agronomist inspecting tomato foliage for early pest scouting"
                referrerPolicy="no-referrer"
                onError={() => setIpmImgErr(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-emerald-50 text-emerald-900">
                <Leaf className="w-10 h-10" aria-hidden="true" />
              </div>
            )}
          </div>
          <div className="p-6 space-y-2">
            <div className="text-xs text-slate-500">
              <span>Preventive IPM</span>
              <span aria-hidden="true"> · </span>
              <span>Field Scouting</span>
            </div>
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Scout Thresholds Before Spraying
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Regular visual checks of leaf undersides, yellow sticky traps, and beneficial insects
              prevent unnecessary chemical applications and preserve natural predators.
            </p>
          </div>
        </article>

        <article className="bg-white border border-[#dce5d8] rounded-2xl overflow-hidden flex flex-col crop-card-hover">
          <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
            {!soilImgErr ? (
              <img
                src={SOIL_IMG_PATH}
                alt="Fertile dark soil sample beside a soil pH testing vial"
                referrerPolicy="no-referrer"
                onError={() => setSoilImgErr(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-700">
                <Sprout className="w-10 h-10" aria-hidden="true" />
              </div>
            )}
          </div>
          <div className="p-6 space-y-2">
            <div className="text-xs text-slate-500">
              <span>Soil Ecology</span>
              <span aria-hidden="true"> · </span>
              <span>Organic Matter</span>
            </div>
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Healthy Soil pH Builds Crop Resilience
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Balanced soil pH and 0.6%+ organic carbon improve nutrient uptake, root vigor, and
              microbial suppression of soil-borne wilt diseases without harsh fumigants.
            </p>
          </div>
        </article>
      </section>

      {/* Interactive 250-Word Farmer Learning Card Generator */}
      <section className="bg-white border border-[#dce5d8] rounded-2xl p-6 space-y-6 shadow-[0_6px_24px_-18px_rgba(20,67,42,0.18)]">
        <div className="border-b border-slate-100 pb-4">
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Generate Custom Farmer Learning Card
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Creates a simple 250-word field card strictly from human-reviewed sources with
            benefits, 3 practical steps, common mistakes, and 1 safety note.
          </p>
        </div>

        <form onSubmit={handleGenerateCard} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-5">
            <label className="block text-xs text-slate-600 mb-1" htmlFor="aw-topic">
              Organic / IPM Topic
            </label>
            <input
              id="aw-topic"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              required
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs text-slate-600 mb-1" htmlFor="aw-crop">
              Crop
            </label>
            <input
              id="aw-crop"
              type="text"
              value={crop}
              onChange={(e) => setCrop(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              required
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs text-slate-600 mb-1" htmlFor="aw-lang">
              Language
            </label>
            <select
              id="aw-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="Kannada">Kannada (ಕನ್ನಡ)</option>
              <option value="English">English</option>
              <option value="Hindi">Hindi</option>
              <option value="Marathi">Marathi</option>
              <option value="Spanish">Spanish</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={generating}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#14432a] rounded-xl hover:bg-[#1f6b3f] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              {generating && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{user ? 'Create Card' : 'Sign in'}</span>
            </button>
          </div>
        </form>

        {errorMsg && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 p-3 rounded-lg">
            {errorMsg}
          </p>
        )}

        {generatedCard && (
          <article className="border border-emerald-200 bg-emerald-50/30 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-800">
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              <span>Farmer Learning Card · {crop} · {language}</span>
            </div>
            <h3 className="font-display text-2xl font-semibold text-slate-900">
              {generatedCard.title}
            </h3>
            <p className="text-sm text-slate-700 leading-relaxed">{generatedCard.full_text}</p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <h4 className="text-xs font-semibold text-slate-900">Key Benefits</h4>
                <ul className="mt-2 space-y-1 text-xs text-slate-700 list-disc pl-4">
                  {generatedCard.benefits.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <h4 className="text-xs font-semibold text-slate-900">Three Practical Steps</h4>
                <ol className="mt-2 space-y-1 text-xs text-slate-700 list-decimal pl-4">
                  {generatedCard.steps.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ol>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <h4 className="text-xs font-semibold text-slate-900">Common Mistakes</h4>
                <ul className="mt-2 space-y-1 text-xs text-slate-700 list-disc pl-4">
                  {generatedCard.common_mistakes.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950">
              <span className="font-semibold">Safety Note: </span>
              {generatedCard.safety_note}
            </div>
            <p className="text-xs text-slate-500">
              Reviewed sources: {generatedCard.sources_used.join(' · ')}
            </p>
          </article>
        )}
      </section>

      {/* Human-Reviewed Knowledge Library */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-2xl font-semibold text-slate-900">
            Reviewed Organic &amp; IPM Knowledge Library
          </h2>
          <div className="flex items-center gap-3">
            <select
              aria-label="Filter articles by crop"
              value={cropFilter}
              onChange={(e) => setCropFilter(e.target.value)}
              className="text-xs border border-slate-200 rounded-lg px-3 py-1.5 bg-white"
            >
              {cropsList.map((c) => (
                <option key={c} value={c}>
                  Crop: {c}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter articles by language"
              value={langFilter}
              onChange={(e) => setLangFilter(e.target.value)}
              className="text-xs border border-slate-200 rounded-lg px-3 py-1.5 bg-white"
            >
              {langsList.map((l) => (
                <option key={l} value={l}>
                  Language: {l}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredArticles.map((art) => (
            <article
              key={art.id}
              className="bg-white border border-[#dce5d8] rounded-2xl p-6 space-y-3 crop-card-hover"
            >
              <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2">
                <span>{art.crop}</span>
                <span aria-hidden="true">·</span>
                <span>{art.language}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-emerald-800 font-medium">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  Reviewed {art.reviewedAt}
                </span>
              </div>
              <h3 className="font-display text-lg font-semibold text-slate-900">{art.title}</h3>
              <p className="text-sm text-slate-700 leading-relaxed">{art.content}</p>
              <div className="pt-2 border-t border-slate-100 text-xs text-slate-500 space-y-0.5">
                <p>Reviewer: {art.reviewedBy}</p>
                <p>Sources: {art.sources}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
