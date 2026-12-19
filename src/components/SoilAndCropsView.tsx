import React, { useMemo, useState } from 'react';
import { AlertTriangle, FileUp, Loader2, Plus, Trash2 } from 'lucide-react';
import type { User } from 'firebase/auth';
import { validateSoilInput } from '../lib/validation';
import { UI_STRINGS, type UiLang } from '../lib/i18n';
import { KARNATAKA_CROPS } from '../data/karnatakaData';
import type {
  AreaUnit,
  ConfidenceLevel,
  CropRecord,
  ObservationRecord,
  SeasonType,
  SeverityLevel,
  SoilExtractionResult,
  SoilReport,
} from '../types/krishi';

interface SoilAndCropsViewProps {
  user: User | null;
  onSignIn: () => void;
  uiLang: UiLang;
  soilReports: SoilReport[];
  crops: CropRecord[];
  observations: ObservationRecord[];
  onAddSoilReport: (report: Omit<SoilReport, 'id' | 'userId' | 'createdAt'>) => Promise<void>;
  onDeleteSoilReport: (id: string) => Promise<void>;
  onAddCrop: (crop: Omit<CropRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteCrop: (id: string) => Promise<void>;
  onAddObservation: (obs: Omit<ObservationRecord, 'id' | 'userId' | 'createdAt'>) => Promise<void>;
}

const SAMPLE_MULTI_REPORT_HISTORY: SoilReport[] = [
  {
    id: 'sample_sr_1',
    userId: 'demo',
    farmId: 'north_plot',
    reportDate: '2026-06-15',
    ph: 5.4,
    organicCarbon: 0.42,
    nitrogen: 190,
    phosphorus: 14,
    potassium: 155,
    electricalConductivity: 0.48,
    laboratoryName: 'District Soil Health Lab (Pre-Kharif)',
    extractionConfidence: 'high',
    sourceType: 'manual',
  },
  {
    id: 'sample_sr_2',
    userId: 'demo',
    farmId: 'north_plot',
    reportDate: '2026-12-01',
    ph: 6.3,
    organicCarbon: 0.64,
    nitrogen: 245,
    phosphorus: 22,
    potassium: 195,
    electricalConductivity: 0.41,
    laboratoryName: 'District Soil Health Lab (Post-Compost Rabi)',
    extractionConfidence: 'high',
    sourceType: 'manual',
  },
];

export const SoilAndCropsView: React.FC<SoilAndCropsViewProps> = ({
  user,
  onSignIn,
  uiLang,
  soilReports,
  crops,
  observations,
  onAddSoilReport,
  onDeleteSoilReport,
  onAddCrop,
  onDeleteCrop,
  onAddObservation,
}) => {
  const t = UI_STRINGS[uiLang];
  // Soil form state
  const [reportDate, setReportDate] = useState('2026-12-18');
  const [labName, setLabName] = useState('');
  const [ph, setPh] = useState('');
  const [oc, setOc] = useState('');
  const [nVal, setNVal] = useState('');
  const [pVal, setPVal] = useState('');
  const [kVal, setKVal] = useState('');
  const [ecVal, setEcVal] = useState('');
  const [units, setUnits] = useState('kg/ha, %, dS/m');
  const [sourceType, setSourceType] = useState<'manual' | 'image_ocr'>('manual');
  const [extractionConf, setExtractionConf] = useState<'high' | 'medium' | 'low' | 'manual'>('manual');
  const [unreadableFields, setUnreadableFields] = useState<string[]>([]);
  const [confirmLowSoil, setConfirmLowSoil] = useState(false);

  const [extracting, setExtracting] = useState(false);
  const [soilError, setSoilError] = useState<string | null>(null);
  const [soilNotice, setSoilNotice] = useState<string | null>(null);
  const [savingSoil, setSavingSoil] = useState(false);

  // Crop form state
  const [cropName, setCropName] = useState('Ragi');
  const [variety, setVariety] = useState('GPU-28');
  const [season, setSeason] = useState<SeasonType>('Kharif');
  const [growthStage, setGrowthStage] = useState('Tillering');
  const [area, setArea] = useState('2.0');
  const [areaUnit, setAreaUnit] = useState<AreaUnit>('acres');
  const [country, setCountry] = useState('India');
  const [stateRegion, setStateRegion] = useState('Karnataka');
  const [savingCrop, setSavingCrop] = useState(false);

  // Observation form state
  const [obsCropId, setObsCropId] = useState('');
  const [obsPest, setObsPest] = useState('');
  const [obsSymptom, setObsSymptom] = useState('');
  const [obsSeverity, setObsSeverity] = useState<SeverityLevel>('low');
  const [obsConfidence, setObsConfidence] = useState<ConfidenceLevel>('medium');
  const [savingObs, setSavingObs] = useState(false);

  const displayedSoilReports = soilReports.length > 0 ? soilReports : SAMPLE_MULTI_REPORT_HISTORY;
  const sortedAsc = useMemo(
    () => [...displayedSoilReports].sort((a, b) => a.reportDate.localeCompare(b.reportDate)),
    [displayedSoilReports]
  );

  async function handleSoilImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setSoilError(null);
    setSoilNotice(null);

    if (!user) {
      setSoilError('Please sign in with Google to run AI soil report extraction.');
      return;
    }

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setSoilError('Only JPEG, PNG, or WEBP soil report images are supported.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setSoilError('Image must be smaller than 6 MB.');
      return;
    }

    setExtracting(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const res = String(reader.result || '');
          const commaIdx = res.indexOf(',');
          resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
        };
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });

      const idToken = await user.getIdToken();
      const resp = await fetch('/api/soil/extract', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ imageBase64: base64, mimeType: file.type }),
      });
      const data = (await resp.json()) as SoilExtractionResult & { error?: string };
      if (!resp.ok) throw new Error(data.error || 'Extraction failed');

      setPh(data.ph !== null ? String(data.ph) : '');
      setOc(data.organic_carbon !== null ? String(data.organic_carbon) : '');
      setNVal(data.nitrogen !== null ? String(data.nitrogen) : '');
      setPVal(data.phosphorus !== null ? String(data.phosphorus) : '');
      setKVal(data.potassium !== null ? String(data.potassium) : '');
      setEcVal(data.electrical_conductivity !== null ? String(data.electrical_conductivity) : '');
      if (data.units) setUnits(data.units);
      if (data.test_date) setReportDate(data.test_date);
      if (data.laboratory_name) setLabName(data.laboratory_name);
      setUnreadableFields(data.unreadable_fields || []);
      setExtractionConf(data.extraction_confidence || 'low');
      setSourceType('image_ocr');
      setConfirmLowSoil(false);

      setSoilNotice(
        data.extraction_confidence === 'low'
          ? 'Low extraction confidence detected: please verify unreadable or unclear values against your paper lab report before saving.'
          : 'Soil report extracted. Please review every number before saving.'
      );
    } catch (err) {
      setSoilError(err instanceof Error ? err.message : 'Unable to extract soil report.');
    } finally {
      setExtracting(false);
    }
  }

  async function handleSaveSoilReport(e: React.FormEvent) {
    e.preventDefault();
    setSoilError(null);
    setSoilNotice(null);

    if (!user) {
      onSignIn();
      return;
    }

    if (extractionConf === 'low' && !confirmLowSoil) {
      setSoilError('Please confirm that you reviewed the low-confidence values before saving.');
      return;
    }

    const toOptNum = (v: string) => (v.trim() === '' ? undefined : Number(v));
    const draft: Omit<SoilReport, 'id' | 'userId' | 'createdAt'> = {
      farmId: 'primary_farm',
      reportDate,
      ph: toOptNum(ph),
      organicCarbon: toOptNum(oc),
      nitrogen: toOptNum(nVal),
      phosphorus: toOptNum(pVal),
      potassium: toOptNum(kVal),
      electricalConductivity: toOptNum(ecVal),
      units,
      laboratoryName: labName,
      extractionConfidence: extractionConf,
      unreadableFields,
      sourceType,
    };

    const check = validateSoilInput(draft);
    if (!check.valid) {
      setSoilError(check.errors.join(' '));
      return;
    }

    setSavingSoil(true);
    try {
      await onAddSoilReport(draft);
      setSoilNotice('Soil report saved to history. Earlier reports remain preserved for trend comparison.');
      setPh('');
      setOc('');
      setNVal('');
      setPVal('');
      setKVal('');
      setEcVal('');
      setUnreadableFields([]);
    } catch (err) {
      setSoilError(err instanceof Error ? err.message : 'Could not save soil report.');
    } finally {
      setSavingSoil(false);
    }
  }

  async function handleSaveCrop(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }
    setSavingCrop(true);
    try {
      await onAddCrop({
        farmId: 'primary_farm',
        cropName,
        variety,
        season,
        growthStage,
        area: Number(area) || 1,
        areaUnit,
        country,
        state: stateRegion,
      });
    } finally {
      setSavingCrop(false);
    }
  }

  async function handleSaveObs(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !obsCropId || !obsSymptom.trim()) return;
    setSavingObs(true);
    try {
      await onAddObservation({
        cropId: obsCropId,
        pestName: obsPest,
        symptom: obsSymptom,
        severity: obsSeverity,
        observedAt: new Date().toISOString().slice(0, 10),
        confidence: obsConfidence,
      });
      setObsPest('');
      setObsSymptom('');
    } finally {
      setSavingObs(false);
    }
  }

  // SVG trend chart geometry for Test Case #7 (two or more dated soil reports)
  const chartWidth = 540;
  const chartHeight = 170;
  const padX = 44;
  const padY = 24;
  const phPoints = sortedAsc.filter((r) => typeof r.ph === 'number');
  const ocPoints = sortedAsc.filter((r) => typeof r.organicCarbon === 'number');

  const buildPolyline = (items: SoilReport[], accessor: (r: SoilReport) => number, maxVal: number) => {
    if (items.length < 2) return '';
    return items
      .map((r, idx) => {
        const x = padX + (idx / (items.length - 1)) * (chartWidth - padX * 2);
        const normY = Math.min(1, Math.max(0, accessor(r) / maxVal));
        const y = chartHeight - padY - normY * (chartHeight - padY * 2);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  };

  return (
    <div className="space-y-8 animate-fade-rise">
      <section className="bg-white border border-[#dce5d8] rounded-2xl p-6 shadow-[0_6px_24px_-18px_rgba(20,67,42,0.2)]">
        <h1 className="font-display text-2xl font-semibold text-[#142419]">{t.soilPageTitle}</h1>
        <p className="mt-1 text-sm text-[#4a5b4f] max-w-2xl">{t.soilPageSub}</p>
      </section>

      {/* Soil Reports & Trend Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Soil Lab OCR + Manual Form */}
        <section className="lg:col-span-5 bg-white border border-[#dce5d8] rounded-2xl p-6 space-y-5 shadow-[0_6px_24px_-18px_rgba(20,67,42,0.18)]">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Add Soil Test Report
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Extract values from a lab report photo or enter measurements manually. New reports are
              stored by date without overwriting past records.
            </p>
          </div>

          <label className="flex items-center justify-center gap-2.5 p-4 border border-dashed border-slate-300 rounded-lg bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer text-xs font-medium text-slate-700">
            {extracting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-emerald-700" aria-hidden="true" />
                <span>Extracting visible lab values...</span>
              </>
            ) : (
              <>
                <FileUp className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                <span>Upload Soil Lab Report Image (JPG / PNG)</span>
              </>
            )}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleSoilImageUpload}
              className="hidden"
              disabled={extracting}
            />
          </label>

          {unreadableFields.length > 0 && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
              Unreadable fields marked null (never guessed): {unreadableFields.join(', ')}
            </div>
          )}

          {extractionConf === 'low' && (
            <label className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmLowSoil}
                onChange={(e) => setConfirmLowSoil(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                Low-confidence scan detected. I have manually verified these extracted numbers
                against the lab sheet.
              </span>
            </label>
          )}

          <form onSubmit={handleSaveSoilReport} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-600 mb-1" htmlFor="sr-date">
                  Test Date
                </label>
                <input
                  id="sr-date"
                  type="date"
                  value={reportDate}
                  onChange={(e) => setReportDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1" htmlFor="sr-lab">
                  Laboratory Name
                </label>
                <input
                  id="sr-lab"
                  type="text"
                  value={labName}
                  onChange={(e) => setLabName(e.target.value)}
                  placeholder="District Soil Lab"
                  maxLength={160}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs text-slate-600 mb-1" htmlFor="sr-ph">
                  pH (0–14)
                </label>
                <input
                  id="sr-ph"
                  type="number"
                  step="0.1"
                  value={ph}
                  onChange={(e) => setPh(e.target.value)}
                  placeholder="6.5"
                  className="w-full px-2.5 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1" htmlFor="sr-oc">
                  Org. C (%)
                </label>
                <input
                  id="sr-oc"
                  type="number"
                  step="0.01"
                  value={oc}
                  onChange={(e) => setOc(e.target.value)}
                  placeholder="0.55"
                  className="w-full px-2.5 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1" htmlFor="sr-ec">
                  EC (dS/m)
                </label>
                <input
                  id="sr-ec"
                  type="number"
                  step="0.01"
                  value={ecVal}
                  onChange={(e) => setEcVal(e.target.value)}
                  placeholder="0.4"
                  className="w-full px-2.5 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1" htmlFor="sr-n">
                  N (kg/ha)
                </label>
                <input
                  id="sr-n"
                  type="number"
                  value={nVal}
                  onChange={(e) => setNVal(e.target.value)}
                  placeholder="220"
                  className="w-full px-2.5 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1" htmlFor="sr-p">
                  P (kg/ha)
                </label>
                <input
                  id="sr-p"
                  type="number"
                  value={pVal}
                  onChange={(e) => setPVal(e.target.value)}
                  placeholder="18"
                  className="w-full px-2.5 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1" htmlFor="sr-k">
                  K (kg/ha)
                </label>
                <input
                  id="sr-k"
                  type="number"
                  value={kVal}
                  onChange={(e) => setKVal(e.target.value)}
                  placeholder="180"
                  className="w-full px-2.5 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            {soilError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{soilError}</span>
              </div>
            )}
            {soilNotice && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                {soilNotice}
              </div>
            )}

            <button
              type="submit"
              disabled={savingSoil}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#14432a] rounded-xl hover:bg-[#1f6b3f] transition-colors cursor-pointer"
            >
              {savingSoil ? 'Saving Soil Report...' : user ? 'Save Soil Report' : 'Sign in to Save'}
            </button>
          </form>
        </section>

        {/* Right: Multi-Report History & Trend Chart */}
        <section className="lg:col-span-7 bg-white border border-[#dce5d8] rounded-2xl p-6 space-y-5 shadow-[0_6px_24px_-18px_rgba(20,67,42,0.18)]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-slate-900">
                Soil Health History &amp; Trends
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {soilReports.length === 0
                  ? 'Showing reference multi-date trend; save two or more reports to track your own plots.'
                  : `Tracking ${soilReports.length} dated soil report(s) without overwriting history.`}
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-emerald-700 inline-block" aria-hidden="true" />
                Soil pH (0–14)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-amber-600 inline-block" aria-hidden="true" />
                Org. Carbon (×10 %)
              </span>
            </div>
          </div>

          {/* Trend SVG */}
          <div className="border border-slate-100 rounded-lg bg-slate-50/70 p-3 overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              className="w-full min-w-[420px] h-44"
              role="img"
              aria-label="Soil pH and Organic Carbon trend across report dates"
            >
              {[3.5, 7, 10.5].map((tick) => {
                const y = chartHeight - padY - (tick / 14) * (chartHeight - padY * 2);
                return (
                  <g key={tick}>
                    <line
                      x1={padX}
                      y1={y}
                      x2={chartWidth - padX}
                      y2={y}
                      stroke="#e2e8f0"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={10}
                      y={y + 4}
                      fontSize="10"
                      fill="#64748b"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              {phPoints.length >= 2 && (
                <polyline
                  fill="none"
                  stroke="#15803d"
                  strokeWidth="2.5"
                  points={buildPolyline(phPoints, (r) => Number(r.ph || 0), 14)}
                />
              )}

              {ocPoints.length >= 2 && (
                <polyline
                  fill="none"
                  stroke="#d97706"
                  strokeWidth="2"
                  strokeDasharray="5 3"
                  points={buildPolyline(ocPoints, (r) => Number(r.organicCarbon || 0) * 10, 14)}
                />
              )}

              {sortedAsc.map((r, idx) => {
                const x =
                  sortedAsc.length === 1
                    ? chartWidth / 2
                    : padX + (idx / (sortedAsc.length - 1)) * (chartWidth - padX * 2);
                const yPh =
                  typeof r.ph === 'number'
                    ? chartHeight - padY - (r.ph / 14) * (chartHeight - padY * 2)
                    : null;
                return (
                  <g key={r.id || idx}>
                    {yPh !== null && (
                      <circle cx={x} cy={yPh} r="4.5" fill="#15803d" stroke="#ffffff" strokeWidth="1.5" />
                    )}
                    <text
                      x={x}
                      y={chartHeight - 6}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#475569"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {r.reportDate}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Dated Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-medium">Report Date</th>
                  <th className="py-2 px-2 font-medium text-right">pH</th>
                  <th className="py-2 px-2 font-medium text-right">OC %</th>
                  <th className="py-2 px-2 font-medium text-right">N</th>
                  <th className="py-2 px-2 font-medium text-right">P</th>
                  <th className="py-2 px-2 font-medium text-right">K</th>
                  <th className="py-2 pl-2 font-medium">Confidence</th>
                  {soilReports.length > 0 && <th className="py-2 pl-2 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayedSoilReports.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-900">
                      {r.reportDate}
                      {r.laboratoryName ? (
                        <span className="block font-sans text-[11px] text-slate-500 truncate max-w-[180px]">
                          {r.laboratoryName}
                        </span>
                      ) : null}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                      {r.ph ?? 'Missing'}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                      {r.organicCarbon ?? '—'}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                      {r.nitrogen ?? '—'}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                      {r.phosphorus ?? '—'}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                      {r.potassium ?? '—'}
                    </td>
                    <td className="py-2.5 pl-2 text-slate-600">{r.extractionConfidence}</td>
                    {soilReports.length > 0 && r.id && (
                      <td className="py-2.5 pl-2 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteSoilReport(r.id!)}
                          className="text-slate-400 hover:text-red-700 p-1 cursor-pointer"
                          aria-label={`Delete soil report ${r.reportDate}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Crop Records & Field Observations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-6 bg-white border border-[#dce5d8] rounded-2xl p-6 space-y-5 shadow-[0_6px_24px_-18px_rgba(20,67,42,0.18)]">
          <h2 className="font-display text-xl font-semibold text-[#142419]">Crop Plot Records</h2>

          <form onSubmit={handleSaveCrop} className="grid grid-cols-2 gap-3 pb-5 border-b border-[#edf2ea]">
            <input
              type="text"
              list="soil-karnataka-crops"
              value={cropName}
              onChange={(e) => setCropName(e.target.value)}
              placeholder="Crop Name"
              className="px-3 py-2 text-sm border border-[#d6e0d2] rounded-xl"
              required
            />
            <datalist id="soil-karnataka-crops">
              {KARNATAKA_CROPS.map((c) => (
                <option key={c.id} value={c.catalogCropName}>
                  {c.nameEn} · {c.nameKn}
                </option>
              ))}
            </datalist>
            <input
              type="text"
              value={variety}
              onChange={(e) => setVariety(e.target.value)}
              placeholder="Variety"
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <select
              value={season}
              onChange={(e) => setSeason(e.target.value as SeasonType)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="Kharif">Kharif</option>
              <option value="Rabi">Rabi</option>
              <option value="Zaid">Zaid</option>
              <option value="Perennial">Perennial</option>
              <option value="Year-round">Year-round</option>
            </select>
            <input
              type="text"
              value={growthStage}
              onChange={(e) => setGrowthStage(e.target.value)}
              placeholder="Growth Stage"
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
              placeholder="State"
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              required
            />
            <div className="flex gap-2">
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                required
              />
              <select
                value={areaUnit}
                onChange={(e) => setAreaUnit(e.target.value as AreaUnit)}
                className="px-2 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="acres">acres</option>
                <option value="hectares">ha</option>
                <option value="bigha">bigha</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={savingCrop}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#14432a] rounded-xl hover:bg-[#1f6b3f] cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{user ? 'Add Crop Plot' : 'Sign in to Add'}</span>
            </button>
          </form>

          {crops.length === 0 ? (
            <p className="text-xs text-slate-500">
              {user
                ? 'No saved crop plots yet. Add your active crop above.'
                : 'Sign in with Google to save crop plots and link field observations.'}
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {crops.map((c) => (
                <li key={c.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {c.cropName} {c.variety ? `(${c.variety})` : ''}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {c.season} · {c.growthStage} · {c.area} {c.areaUnit} · {c.state}, {c.country}
                    </p>
                  </div>
                  {c.id && (
                    <button
                      type="button"
                      onClick={() => onDeleteCrop(c.id!)}
                      className="text-slate-400 hover:text-red-700 p-1 cursor-pointer"
                      aria-label={`Remove ${c.cropName}`}
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Field Observations */}
        <section className="lg:col-span-6 bg-white border border-[#dce5d8] rounded-2xl p-6 space-y-5 shadow-[0_6px_24px_-18px_rgba(20,67,42,0.18)]">
          <h2 className="font-display text-xl font-semibold text-[#142419]">
            Field Pest Observations
          </h2>

          <form onSubmit={handleSaveObs} className="space-y-3 pb-5 border-b border-slate-100">
            <div className="grid grid-cols-2 gap-3">
              <select
                value={obsCropId}
                onChange={(e) => setObsCropId(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                required
              >
                <option value="">Select Crop Plot...</option>
                {crops.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.cropName} ({c.growthStage})
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={obsPest}
                onChange={(e) => setObsPest(e.target.value)}
                placeholder="Observed Pest (optional)"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <textarea
              rows={2}
              value={obsSymptom}
              onChange={(e) => setObsSymptom(e.target.value)}
              placeholder="Describe visible leaf, stem, or fruit symptoms..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              required
            />
            <div className="grid grid-cols-3 gap-3 items-center">
              <select
                value={obsSeverity}
                onChange={(e) => setObsSeverity(e.target.value as SeverityLevel)}
                className="px-2.5 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="none">No pest (preventive)</option>
                <option value="low">Low severity</option>
                <option value="moderate">Moderate severity</option>
                <option value="high">High severity</option>
              </select>
              <select
                value={obsConfidence}
                onChange={(e) => setObsConfidence(e.target.value as ConfidenceLevel)}
                className="px-2.5 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="high">High confidence</option>
                <option value="medium">Medium confidence</option>
                <option value="low">Low confidence</option>
              </select>
              <button
                type="submit"
                disabled={savingObs || !user || crops.length === 0}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#14432a] rounded-xl hover:bg-[#1f6b3f] disabled:bg-[#b5c2b7] cursor-pointer"
              >
                Log Observation
              </button>
            </div>
          </form>

          {observations.length === 0 ? (
            <p className="text-xs text-slate-500">
              Add a crop plot on the left, then log dated pest or symptom observations here.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {observations.map((obs) => (
                <li key={obs.id} className="py-3 space-y-1">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-mono tabular-nums">{obs.observedAt}</span>
                    <span>
                      Severity: {obs.severity} · Confidence: {obs.confidence}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-slate-900">
                    {obs.pestName ? `${obs.pestName} — ` : ''}
                    {obs.symptom}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
