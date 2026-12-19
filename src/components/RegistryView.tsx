import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Database, Plus, ShieldAlert } from 'lucide-react';
import type { ApprovedProduct, KnowledgeArticle, ProductStatus } from '../types/krishi';
import { REVIEWED_KNOWLEDGE_VERSION } from '../data/reviewedCatalog';
import { UI_STRINGS, type UiLang } from '../lib/i18n';

interface RegistryViewProps {
  isReviewer: boolean;
  products: ApprovedProduct[];
  articles: KnowledgeArticle[];
  uiLang: UiLang;
  onSeedCatalog: () => Promise<void>;
  onUpsertProduct: (prod: ApprovedProduct) => Promise<void>;
  onUpsertArticle: (art: KnowledgeArticle) => Promise<void>;
}

export const RegistryView: React.FC<RegistryViewProps> = ({
  isReviewer,
  products,
  articles,
  uiLang,
  onSeedCatalog,
  onUpsertProduct,
  onUpsertArticle,
}) => {
  const t = UI_STRINGS[uiLang];
  const [searchTerm, setSearchTerm] = useState('');
  const [seeding, setSeeding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Reviewer Add Product state
  const [activeIngredient, setActiveIngredient] = useState('');
  const [targetPest, setTargetPest] = useState('');
  const [crop, setCrop] = useState('');
  const [country, setCountry] = useState('India');
  const [stateRegion, setStateRegion] = useState('Karnataka');
  const [formulation, setFormulation] = useState('');
  const [labelDose, setLabelDose] = useState('');
  const [unit, setUnit] = useState('ml per liter');
  const [ppe, setPpe] = useState('');
  const [firstAid, setFirstAid] = useState('');
  const [phi, setPhi] = useState('');
  const [restrictions, setRestrictions] = useState('');
  const [source, setSource] = useState('');
  const [prodStatus, setProdStatus] = useState<ProductStatus>('reviewed');

  const filteredProducts = products.filter((p) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      p.activeIngredient.toLowerCase().includes(q) ||
      p.crop.toLowerCase().includes(q) ||
      p.targetPest.toLowerCase().includes(q) ||
      p.state.toLowerCase().includes(q)
    );
  });

  async function handleSeed() {
    setSeeding(true);
    setNotice(null);
    try {
      await onSeedCatalog();
      setNotice('Reviewed starter knowledge articles and regulatory products synced to Firestore.');
    } finally {
      setSeeding(false);
    }
  }

  async function handleAddProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!activeIngredient.trim() || !crop.trim()) return;
    const id = `prod_${Date.now()}`;
    await onUpsertProduct({
      id,
      activeIngredient,
      targetPest,
      crop,
      country,
      state: stateRegion,
      formulation,
      labelDose,
      unit,
      ppe,
      firstAid,
      preHarvestInterval: phi,
      restrictions,
      source: source || 'Reviewed Regional Registry',
      reviewedAt: new Date().toISOString().slice(0, 10),
      status: prodStatus,
    });
    setActiveIngredient('');
    setTargetPest('');
    setCrop('');
    setPpe('');
    setPhi('');
    setNotice('Product record saved to Approved Registry.');
  }

  async function handleQuickApproveArticle(art: KnowledgeArticle) {
    await onUpsertArticle({
      ...art,
      status: art.status === 'reviewed' ? 'archived' : 'reviewed',
      reviewedAt: new Date().toISOString().slice(0, 10),
      version: REVIEWED_KNOWLEDGE_VERSION,
    });
  }

  return (
    <div className="space-y-8 animate-fade-rise">
      <section className="bg-white border border-[#dce5d8] rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-[0_6px_24px_-18px_rgba(20,67,42,0.2)]">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#142419]">
            {t.registryPageTitle}
          </h1>
          <p className="mt-1 text-sm text-[#4a5b4f] max-w-2xl">{t.registryPageSub}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter by ingredient, crop, pest..."
            aria-label="Filter registry"
            className="px-3 py-2 text-xs border border-[#d6e0d2] rounded-xl w-56"
          />
          {isReviewer && (
            <button
              type="button"
              onClick={handleSeed}
              disabled={seeding}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#14432a] rounded-xl hover:bg-[#1f6b3f] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{seeding ? 'Syncing...' : 'Sync Starter Catalog'}</span>
            </button>
          )}
        </div>
      </section>

      {notice && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
          {notice}
        </div>
      )}

      {/* Registry Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {filteredProducts.map((p) => {
          const hasCompleteSafety =
            Boolean(p.ppe?.trim()) &&
            Boolean(p.preHarvestInterval?.trim()) &&
            Boolean(p.firstAid?.trim()) &&
            p.status === 'reviewed';

          return (
            <article
              key={p.id}
              className="bg-white border border-[#dce5d8] rounded-2xl p-6 space-y-3 crop-card-hover"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-500">
                    <span>{p.crop}</span>
                    <span aria-hidden="true"> · </span>
                    <span>
                      {p.state}, {p.country}
                    </span>
                  </div>
                  <h2 className="mt-1 text-base font-semibold text-slate-900">
                    {p.activeIngredient}
                  </h2>
                </div>

                {hasCompleteSafety ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 shrink-0">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    Eligible
                  </span>
                ) : p.status === 'banned' ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700 shrink-0">
                    <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                    Banned / Blocked
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 shrink-0">
                    <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                    Excluded (Incomplete Safety)
                  </span>
                )}
              </div>

              <div className="text-xs text-slate-700 space-y-1">
                <p>
                  <span className="font-medium text-slate-900">Target Pest:</span> {p.targetPest}
                </p>
                <p>
                  <span className="font-medium text-slate-900">Label Dose:</span>{' '}
                  <span className="font-mono tabular-nums">
                    {p.labelDose} {p.unit}
                  </span>{' '}
                  ({p.formulation})
                </p>
                <p>
                  <span className="font-medium text-slate-900">Pre-Harvest Interval:</span>{' '}
                  {p.preHarvestInterval || 'MISSING — blocked by safety gate'}
                </p>
                <p>
                  <span className="font-medium text-slate-900">PPE:</span>{' '}
                  {p.ppe || 'MISSING — blocked by safety gate'}
                </p>
                <p className="text-slate-600">
                  <span className="font-medium text-slate-800">Restrictions:</span> {p.restrictions}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between">
                <span className="truncate max-w-[280px]">{p.source}</span>
                <span>Reviewed {p.reviewedAt}</span>
              </div>
            </article>
          );
        })}
      </section>

      {/* Reviewer Console (Admin/Reviewer Only) */}
      {isReviewer && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Reviewer Console: Register Approved Product
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Authorized agricultural reviewers can publish or suspend product records and update
              knowledge article review status.
            </p>
          </div>

          <form onSubmit={handleAddProduct} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={activeIngredient}
              onChange={(e) => setActiveIngredient(e.target.value)}
              placeholder="Active Ingredient (e.g., Azadirachtin 1500 ppm)"
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              required
            />
            <input
              type="text"
              value={targetPest}
              onChange={(e) => setTargetPest(e.target.value)}
              placeholder="Target Pest"
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              required
            />
            <input
              type="text"
              value={crop}
              onChange={(e) => setCrop(e.target.value)}
              placeholder="Crop"
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              required
            />
            <input
              type="text"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              placeholder="Country"
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              required
            />
            <input
              type="text"
              value={stateRegion}
              onChange={(e) => setStateRegion(e.target.value)}
              placeholder="State / All States"
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              required
            />
            <input
              type="text"
              value={formulation}
              onChange={(e) => setFormulation(e.target.value)}
              placeholder="Formulation"
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              required
            />
            <input
              type="text"
              value={labelDose}
              onChange={(e) => setLabelDose(e.target.value)}
              placeholder="Label Dose"
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              required
            />
            <input
              type="text"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="Unit (e.g., ml/L)"
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              required
            />
            <input
              type="text"
              value={phi}
              onChange={(e) => setPhi(e.target.value)}
              placeholder="Pre-Harvest Interval (e.g., 3 days)"
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <input
              type="text"
              value={ppe}
              onChange={(e) => setPpe(e.target.value)}
              placeholder="Mandatory PPE"
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg sm:col-span-2"
            />
            <select
              value={prodStatus}
              onChange={(e) => setProdStatus(e.target.value as ProductStatus)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="reviewed">Status: reviewed</option>
              <option value="pending_review">Status: pending_review</option>
              <option value="suspended">Status: suspended</option>
              <option value="banned">Status: banned</option>
            </select>
            <input
              type="text"
              value={firstAid}
              onChange={(e) => setFirstAid(e.target.value)}
              placeholder="First Aid Instructions"
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg sm:col-span-2"
            />
            <input
              type="text"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="Official Label Source"
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <input
              type="text"
              value={restrictions}
              onChange={(e) => setRestrictions(e.target.value)}
              placeholder="Restrictions & Mixing Prohibitions"
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg sm:col-span-2"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Save Product Record</span>
            </button>
          </form>

          <div className="pt-4 border-t border-slate-100">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Knowledge Article Review Status
            </h3>
            <div className="divide-y divide-slate-100">
              {articles.map((art) => (
                <div key={art.id} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <p className="font-medium text-slate-900">{art.title}</p>
                    <p className="text-slate-500">
                      {art.crop} · {art.language} · Status: {art.status}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleQuickApproveArticle(art)}
                    className="px-3 py-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 font-medium cursor-pointer whitespace-nowrap"
                  >
                    {art.status === 'reviewed' ? 'Archive' : 'Mark Reviewed'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
