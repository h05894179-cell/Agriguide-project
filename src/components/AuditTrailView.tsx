import React, { useState } from 'react';
import { CheckCircle2, ClipboardList, Flag, ShieldCheck } from 'lucide-react';
import type { User } from 'firebase/auth';
import { UI_STRINGS, type UiLang } from '../lib/i18n';
import type { AdvisoryRecord, ReviewerStatus } from '../types/krishi';

interface AuditTrailViewProps {
  user: User | null;
  isReviewer: boolean;
  advisories: AdvisoryRecord[];
  uiLang: UiLang;
  onSignIn: () => void;
  onUpdateReview: (id: string, status: ReviewerStatus, notes?: string) => Promise<void>;
}

export const AuditTrailView: React.FC<AuditTrailViewProps> = ({
  user,
  isReviewer,
  advisories,
  uiLang,
  onSignIn,
  onUpdateReview,
}) => {
  const t = UI_STRINGS[uiLang];
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);

  if (!user) {
    return (
      <section className="bg-white border border-[#dce5d8] rounded-2xl p-10 text-center space-y-4 animate-fade-rise shadow-[0_6px_24px_-18px_rgba(20,67,42,0.2)]">
        <ClipboardList className="w-8 h-8 text-[#1f6b3f] mx-auto" aria-hidden="true" />
        <h1 className="font-display text-2xl font-semibold text-[#142419]">
          {t.auditPageTitle}
        </h1>
        <p className="text-sm text-[#4a5b4f] max-w-md mx-auto">{t.auditPageSub}</p>
        <button
          type="button"
          onClick={onSignIn}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#14432a] rounded-xl hover:bg-[#1f6b3f] cursor-pointer"
        >
          {t.signIn}
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-6 animate-fade-rise">
      <section className="bg-white border border-[#dce5d8] rounded-2xl p-6 shadow-[0_6px_24px_-18px_rgba(20,67,42,0.2)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-semibold text-[#142419]">
              {t.auditPageTitle}
            </h1>
            <p className="text-sm text-[#4a5b4f] mt-1">{t.auditPageSub}</p>
          </div>
          <span className="text-xs font-mono tabular-nums text-[#14432a] font-medium">
            {advisories.length} record(s)
          </span>
        </div>
      </section>

      {advisories.length === 0 ? (
        <section className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-900">No saved advisories yet</p>
          <p className="text-xs text-slate-600">
            Generate an advisory in the Advisory Studio to create an auditable record here.
          </p>
        </section>
      ) : (
        <div className="space-y-4">
          {advisories.map((adv) => {
            const expanded = selectedId === adv.id;
            return (
              <article
                key={adv.id}
                className="bg-white border border-[#dce5d8] rounded-2xl p-6 space-y-4 crop-card-hover"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2">
                      <span className="font-medium text-slate-900">{adv.cropName}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {adv.state}, {adv.country}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        Knowledge {adv.reviewedKnowledgeVersion}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Confidence: {adv.confidence}</span>
                    </div>
                    <p className="mt-1.5 text-sm text-slate-800 font-medium">
                      {adv.recommendations.summary}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {adv.reviewerStatus === 'expert_verified' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800">
                        <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                        Expert Verified
                      </span>
                    ) : adv.reviewerStatus === 'flagged_for_expert' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-800">
                        <Flag className="w-4 h-4" aria-hidden="true" />
                        Flagged for Expert
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600">
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        Reviewed KB Output
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => setSelectedId(expanded ? null : adv.id || null)}
                      className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      {expanded ? 'Hide Audit Details' : 'Inspect Audit'}
                    </button>
                  </div>
                </div>

                {adv.reviewerNotes && (
                  <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3">
                    <span className="font-semibold">Reviewer Note: </span>
                    {adv.reviewerNotes}
                  </p>
                )}

                {expanded && (
                  <div className="pt-4 border-t border-slate-100 space-y-4 text-xs">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
                        <h3 className="font-semibold text-slate-900 mb-2">Input Snapshot</h3>
                        <p className="text-slate-700">
                          Stage: {adv.inputs.growthStage} · Area: {adv.inputs.area}{' '}
                          {adv.inputs.areaUnit} · Language: {adv.inputs.language}
                        </p>
                        <pre className="mt-2 font-mono text-[11px] text-slate-600 whitespace-pre-wrap break-words">
                          {JSON.stringify(
                            {
                              soil: adv.inputs.soilReportSummary,
                              observation: adv.inputs.observationSummary,
                            },
                            null,
                            2
                          )}
                        </pre>
                      </div>

                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
                        <h3 className="font-semibold text-slate-900">Warnings &amp; Assumptions</h3>
                        <ul className="list-disc pl-4 text-slate-700 space-y-1">
                          {adv.warnings.map((w, i) => (
                            <li key={i}>{w}</li>
                          ))}
                          {adv.assumptions.map((a, i) => (
                            <li key={`a-${i}`}>Assumption: {a}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {isReviewer && adv.id && (
                      <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
                        <input
                          type="text"
                          value={reviewNotes}
                          onChange={(e) => setReviewNotes(e.target.value)}
                          placeholder="Add agronomist review note..."
                          className="flex-1 min-w-[220px] px-3 py-2 text-xs border border-slate-200 rounded-lg"
                        />
                        <button
                          type="button"
                          disabled={savingId === adv.id}
                          onClick={async () => {
                            setSavingId(adv.id!);
                            try {
                              await onUpdateReview(adv.id!, 'expert_verified', reviewNotes);
                              setReviewNotes('');
                            } finally {
                              setSavingId(null);
                            }
                          }}
                          className="px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer"
                        >
                          Mark Expert Verified
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
