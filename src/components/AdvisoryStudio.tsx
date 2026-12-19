import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  CloudRain,
  Compass,
  Droplets,
  Flag,
  FlaskConical,
  Leaf,
  Loader2,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Sprout,
  Sun,
  Thermometer,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  MINIMUM_TEST_SCENARIOS,
  REVIEWED_KNOWLEDGE_VERSION,
  type DemoTestScenario,
} from '../data/reviewedCatalog';
import {
  KARNATAKA_CROPS,
  KARNATAKA_DISTRICTS,
  KARNATAKA_SEASON_INFO,
  getDistrictById,
  type KarnatakaCropProfile,
} from '../data/karnatakaData';
import {
  computeOverallConfidence,
  filterSafeApprovedProducts,
  retrieveRelevantArticles,
  validateSoilInput,
} from '../lib/validation';
import { KarnatakaHero } from './KarnatakaHero';
import { CropDirectory } from './CropDirectory';
import { UI_STRINGS, type UiLang } from '../lib/i18n';
import type { NavTab } from './Header';
import type {
  AdvisoryRecommendationPayload,
  ApprovedProduct,
  AreaUnit,
  ConfidenceLevel,
  CropRecord,
  KnowledgeArticle,
  ObservationRecord,
  ReviewerStatus,
  SeasonType,
  SeverityLevel,
  SoilReport,
} from '../types/krishi';

interface AdvisoryStudioProps {
  user: User | null;
  onSignIn: () => void;
  articles: KnowledgeArticle[];
  products: ApprovedProduct[];
  savedCrops: CropRecord[];
  savedSoilReports: SoilReport[];
  defaultCountry: string;
  defaultState: string;
  defaultLanguage: string;
  uiLang: UiLang;
  onChangeUiLang: (lang: UiLang) => void;
  onNavigateTab: (tab: NavTab) => void;
  onSaveAdvisory: (payload: {
    country: string;
    state: string;
    cropName: string;
    variety: string;
    season: SeasonType;
    growthStage: string;
    area: number;
    areaUnit: AreaUnit;
    language: string;
    soilReport: Partial<SoilReport>;
    observation: Partial<ObservationRecord>;
    recommendations: AdvisoryRecommendationPayload;
    assumptions: string[];
    reviewerStatus: ReviewerStatus;
  }) => Promise<string | null>;
  onFlagForExpert: (advisoryId: string) => Promise<void>;
}

const GROWTH_STAGES = [
  'Seedling / Nursery',
  'Vegetative',
  'Tillering',
  'Flowering',
  'Fruiting',
  'Pre-Harvest',
];

export const AdvisoryStudio: React.FC<AdvisoryStudioProps> = ({
  user,
  onSignIn,
  articles,
  products,
  savedCrops,
  savedSoilReports,
  defaultCountry,
  defaultState,
  defaultLanguage,
  uiLang,
  onChangeUiLang,
  onNavigateTab,
  onSaveAdvisory,
  onFlagForExpert,
}) => {
  const t = UI_STRINGS[uiLang];
  const studioRef = useRef<HTMLDivElement | null>(null);

  // Karnataka region & district defaults
  const [selectedDistrictId, setSelectedDistrictId] = useState('mandya');
  const [country, setCountry] = useState(defaultCountry || 'India');
  const [stateRegion, setStateRegion] = useState(defaultState || 'Karnataka');
  const [language, setLanguage] = useState(defaultLanguage || 'Kannada');
  const [cropName, setCropName] = useState('Ragi');
  const [variety, setVariety] = useState('GPU-28');
  const [season, setSeason] = useState<SeasonType>('Kharif');
  const [growthStage, setGrowthStage] = useState('Tillering');
  const [area, setArea] = useState<string>('2.0');
  const [areaUnit, setAreaUnit] = useState<AreaUnit>('acres');

  // Soil chemistry fields
  const [reportDate, setReportDate] = useState('2026-12-01');
  const [phInput, setPhInput] = useState('5.8');
  const [ocInput, setOcInput] = useState('0.49');
  const [nInput, setNInput] = useState('215');
  const [pInput, setPInput] = useState('18');
  const [kInput, setKInput] = useState('170');
  const [ecInput, setEcInput] = useState('0.34');
  const [soilConfidence, setSoilConfidence] = useState<'high' | 'medium' | 'low' | 'manual'>('high');

  // Field observation fields
  const [pestName, setPestName] = useState('Blast');
  const [symptom, setSymptom] = useState(
    'Diamond-shaped brownish spots on lower leaves during humid mornings.'
  );
  const [severity, setSeverity] = useState<SeverityLevel>('moderate');
  const [obsConfidence, setObsConfidence] = useState<ConfidenceLevel>('high');
  const [lowConfidenceConfirmed, setLowConfidenceConfirmed] = useState(false);

  // Generated advisory state
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [advisoryResult, setAdvisoryResult] = useState<AdvisoryRecommendationPayload | null>(null);
  const [assumptions, setAssumptions] = useState<string[]>([]);
  const [excludedProducts, setExcludedProducts] = useState<
    Array<{ productId: string; activeIngredient: string; reason: string }>
  >([]);
  const [savedAdvisoryId, setSavedAdvisoryId] = useState<string | null>(null);
  const [flaggedDone, setFlaggedDone] = useState(false);
  const [activeScenarioId, setActiveScenarioId] = useState<string>('tc_ka_ragi_kannada');

  const selectedDistrict = useMemo(
    () => getDistrictById(selectedDistrictId),
    [selectedDistrictId]
  );

  const seasonalContext = useMemo(() => {
    const key: 'Kharif' | 'Rabi' | 'Zaid' =
      season === 'Rabi' ? 'Rabi' : season === 'Zaid' ? 'Zaid' : 'Kharif';
    return KARNATAKA_SEASON_INFO[key];
  }, [season]);

  const parsedSoil: Partial<SoilReport> = useMemo(() => {
    const parseNum = (val: string) => {
      const trimmed = val.trim();
      if (!trimmed) return null;
      const num = Number(trimmed);
      return Number.isNaN(num) ? NaN : num;
    };
    return {
      reportDate,
      ph: parseNum(phInput),
      organicCarbon: parseNum(ocInput),
      nitrogen: parseNum(nInput),
      phosphorus: parseNum(pInput),
      potassium: parseNum(kInput),
      electricalConductivity: parseNum(ecInput),
      extractionConfidence: soilConfidence,
      sourceType: soilConfidence === 'manual' ? 'manual' : 'image_ocr',
    };
  }, [reportDate, phInput, ocInput, nInput, pInput, kInput, ecInput, soilConfidence]);

  // Real-time deterministic safety & validation checks
  const soilValidation = useMemo(() => validateSoilInput(parsedSoil), [parsedSoil]);

  const productPreCheck = useMemo(
    () =>
      filterSafeApprovedProducts({
        products,
        cropName,
        country,
        state: stateRegion,
        growthStage,
        pestName,
        symptom,
        severity,
      }),
    [products, cropName, country, stateRegion, growthStage, pestName, symptom, severity]
  );

  const matchingArticles = useMemo(
    () => retrieveRelevantArticles(articles, cropName, language),
    [articles, cropName, language]
  );

  const unknownCropOrLocation =
    !cropName.trim() ||
    cropName.trim().toLowerCase() === 'unknown' ||
    !country.trim() ||
    country.trim().toLowerCase() === 'unknown' ||
    !stateRegion.trim() ||
    stateRegion.trim().toLowerCase() === 'unknown';

  const predictedConfidence = useMemo(
    () =>
      computeOverallConfidence({
        soilValid: soilValidation,
        soilConfidence,
        obsConfidence,
        unknownCropOrLocation,
      }),
    [soilValidation, soilConfidence, obsConfidence, unknownCropOrLocation]
  );

  const requiresLowConfidenceConfirm =
    soilConfidence === 'low' || obsConfidence === 'low';

  // Soil completeness progress bar (6 key soil fields)
  const soilFilledCount = useMemo(() => {
    const vals = [phInput, ocInput, ecInput, nInput, pInput, kInput];
    return vals.filter((v) => v.trim() !== '').length;
  }, [phInput, ocInput, ecInput, nInput, pInput, kInput]);
  const soilCompletenessPct = Math.round((soilFilledCount / 6) * 100);

  // Safety gate progress indicator
  const safetyScorePct = useMemo(() => {
    let score = 0;
    if (soilValidation.valid) score += 35;
    if (!soilValidation.missingFields.includes('ph')) score += 20;
    if (!unknownCropOrLocation) score += 25;
    if (matchingArticles.length > 0) score += 20;
    return score;
  }, [soilValidation, unknownCropOrLocation, matchingArticles.length]);

  const phNumeric = Number(phInput);
  const hasValidPh = phInput.trim() !== '' && !Number.isNaN(phNumeric) && phNumeric >= 0 && phNumeric <= 14;
  const phStatusLabel = !hasValidPh
    ? uiLang === 'kn'
      ? 'ಮೌಲ್ಯ ಅಗತ್ಯ'
      : 'Needs valid pH'
    : phNumeric < 5.5
    ? uiLang === 'kn'
      ? 'ಆಮ್ಲೀಯ'
      : 'Acidic'
    : phNumeric > 8.2
    ? uiLang === 'kn'
      ? 'ಕ್ಷಾರೀಯ'
      : 'Alkaline'
    : uiLang === 'kn'
    ? 'ಸಮತೋಲಿತ'
    : 'Optimal';

  function scrollToStudio() {
    studioRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function scrollToCrops() {
    const el = document.getElementById('karnataka-crops-section');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleLanguageSwitch(nextLang: UiLang) {
    onChangeUiLang(nextLang);
    setLanguage(nextLang === 'kn' ? 'Kannada' : 'English');
  }

  function handleDistrictSelect(districtId: string) {
    setSelectedDistrictId(districtId);
    setCountry('India');
    setStateRegion('Karnataka');
  }

  function handleStartCropAdvisory(crop: KarnatakaCropProfile) {
    setActiveScenarioId('');
    setCountry('India');
    setStateRegion('Karnataka');
    setCropName(crop.catalogCropName);
    setVariety(crop.defaultVariety);
    setSeason(crop.defaultSeason);
    setGrowthStage(crop.defaultStage);
    setPestName(crop.defaultPest);
    setSymptom(crop.defaultSymptom);
    setSeverity('moderate');
    setObsConfidence('high');
    setPhInput(String(crop.defaultPh));
    setSoilConfidence('high');
    setErrorMsg(null);
    setAdvisoryResult(null);
    setSavedAdvisoryId(null);
    setFlaggedDone(false);
    scrollToStudio();
  }

  function loadScenario(s: DemoTestScenario) {
    setActiveScenarioId(s.id);
    setCountry(s.country);
    setStateRegion(s.state);
    setLanguage(s.language);
    setCropName(s.cropName);
    setVariety(s.variety);
    setSeason(s.season);
    setGrowthStage(s.growthStage);
    setArea(String(s.area));
    setAreaUnit(s.areaUnit);
    setReportDate(s.soil.reportDate);
    setPhInput(s.soil.ph !== null ? String(s.soil.ph) : '');
    setOcInput(s.soil.organicCarbon !== null ? String(s.soil.organicCarbon) : '');
    setNInput(s.soil.nitrogen !== null ? String(s.soil.nitrogen) : '');
    setPInput(s.soil.phosphorus !== null ? String(s.soil.phosphorus) : '');
    setKInput(s.soil.potassium !== null ? String(s.soil.potassium) : '');
    setEcInput(s.soil.electricalConductivity !== null ? String(s.soil.electricalConductivity) : '');
    setSoilConfidence(s.soil.extractionConfidence);
    setPestName(s.observation.pestName);
    setSymptom(s.observation.symptom);
    setSeverity(s.observation.severity);
    setObsConfidence(s.observation.confidence);
    setLowConfidenceConfirmed(false);
    setErrorMsg(null);
    setAdvisoryResult(null);
    setSavedAdvisoryId(null);
    setFlaggedDone(false);
    if (s.state === 'Karnataka') {
      if (s.id === 'tc_ka_maize_davanagere') setSelectedDistrictId('davanagere');
      else if (s.id === 'tc_ka_millet_ballari') setSelectedDistrictId('ballari');
      else if (s.id === 'tc3_no_pest') setSelectedDistrictId('mysuru');
      else if (s.id === 'tc1_missing_ph') setSelectedDistrictId('tumakuru');
      else if (s.id === 'tc_ka_ragi_kannada') setSelectedDistrictId('mandya');
    }
  }

  function applySavedCrop(cropId: string) {
    const found = savedCrops.find((c) => c.id === cropId);
    if (!found) return;
    setCountry(found.country);
    setStateRegion(found.state);
    setCropName(found.cropName);
    setVariety(found.variety || '');
    setSeason(found.season);
    setGrowthStage(found.growthStage);
    setArea(String(found.area));
    setAreaUnit(found.areaUnit);
  }

  function applySavedSoil(reportId: string) {
    const found = savedSoilReports.find((r) => r.id === reportId);
    if (!found) return;
    setReportDate(found.reportDate);
    setPhInput(found.ph !== undefined && found.ph !== null ? String(found.ph) : '');
    setOcInput(
      found.organicCarbon !== undefined && found.organicCarbon !== null
        ? String(found.organicCarbon)
        : ''
    );
    setNInput(found.nitrogen !== undefined && found.nitrogen !== null ? String(found.nitrogen) : '');
    setPInput(
      found.phosphorus !== undefined && found.phosphorus !== null ? String(found.phosphorus) : ''
    );
    setKInput(found.potassium !== undefined && found.potassium !== null ? String(found.potassium) : '');
    setEcInput(
      found.electricalConductivity !== undefined && found.electricalConductivity !== null
        ? String(found.electricalConductivity)
        : ''
    );
    setSoilConfidence(found.extractionConfidence);
  }

  async function handleGenerateAdvisory(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!soilValidation.valid) {
      setErrorMsg(soilValidation.errors.join(' '));
      return;
    }

    const numericArea = Number(area);
    if (Number.isNaN(numericArea) || numericArea <= 0) {
      setErrorMsg(
        uiLang === 'kn'
          ? 'ದಯವಿಟ್ಟು ಸರಿಯಾದ ಸಾಗುವಳಿ ವಿಸ್ತೀರ್ಣವನ್ನು ನಮೂದಿಸಿ.'
          : 'Please enter a valid positive cultivated area.'
      );
      return;
    }

    if (requiresLowConfidenceConfirm && !lowConfidenceConfirmed) {
      setErrorMsg(
        uiLang === 'kn'
          ? 'ಕಡಿಮೆ ವಿಶ್ವಾಸಾರ್ಹತೆ ಗುರುತಿಸಲಾಗಿದೆ. ದಯವಿಟ್ಟು ತಜ್ಞರ ಪರಿಶೀಲನೆ ದೃಢೀಕರಣ ಪೆಟ್ಟಿಗೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ.'
          : 'Low-confidence input detected. Please check the confirmation box acknowledging field/expert verification before generating.'
      );
      return;
    }

    if (!user) {
      setErrorMsg(
        uiLang === 'kn'
          ? 'ಸುರಕ್ಷಿತ ಸಲಹೆ ಪಡೆಯಲು ಮತ್ತು ಉಳಿಸಲು ದಯವಿಟ್ಟು ಗೂಗಲ್ ಸೈನ್ ಇನ್ ಮಾಡಿ.'
          : 'Please sign in with Google to generate and store an auditable advisory.'
      );
      return;
    }

    setLoading(true);
    setSavedAdvisoryId(null);
    setFlaggedDone(false);

    try {
      const idToken = await user.getIdToken();
      const response = await fetch('/api/advisory', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          country,
          state: stateRegion,
          cropName,
          variety: stateRegion === 'Karnataka' ? `${variety} (${selectedDistrict.nameEn})` : variety,
          growthStage,
          area: numericArea,
          areaUnit,
          language,
          soilReport: parsedSoil,
          observation: {
            pestName,
            symptom,
            severity,
            confidence: obsConfidence,
          },
          articles,
          products,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Advisory generation failed.');
      }

      setAdvisoryResult(data.recommendation);
      setAssumptions(data.assumptions || []);
      setExcludedProducts(data.excludedProducts || []);

      const newId = await onSaveAdvisory({
        country,
        state: stateRegion,
        cropName,
        variety,
        season,
        growthStage,
        area: numericArea,
        areaUnit,
        language,
        soilReport: parsedSoil,
        observation: {
          pestName,
          symptom,
          severity,
          confidence: obsConfidence,
        },
        recommendations: data.recommendation,
        assumptions: data.assumptions || [],
        reviewerStatus: data.recommendedReviewerStatus || 'auto_generated_from_reviewed',
      });
      setSavedAdvisoryId(newId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate advisory.');
    } finally {
      setLoading(false);
    }
  }

  function renderActionList(actions: AdvisoryRecommendationPayload['immediate_actions']) {
    if (Array.isArray(actions)) {
      return (
        <ul className="space-y-1.5 text-sm text-[#2c3f31] list-disc pl-5">
          {actions.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ul>
      );
    }
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#f5f9f3] border border-[#dce5d8] rounded-xl p-4">
          <h4 className="text-xs font-semibold text-[#14432a]">
            {uiLang === 'kn' ? 'ಇಂದು (Today)' : 'Today'}
          </h4>
          <ul className="mt-2 space-y-1.5 text-xs sm:text-sm text-[#2c3f31] list-disc pl-4">
            {(actions.today || []).map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ul>
        </div>
        <div className="bg-[#fbf8ef] border border-[#eadcb8] rounded-xl p-4">
          <h4 className="text-xs font-semibold text-[#6b4f0b]">
            {uiLang === 'kn' ? 'ಈ ವಾರ (This Week)' : 'This Week'}
          </h4>
          <ul className="mt-2 space-y-1.5 text-xs sm:text-sm text-[#3c341d] list-disc pl-4">
            {(actions.thisWeek || []).map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ul>
        </div>
        <div className="bg-[#f6f1eb] border border-[#e3d4c2] rounded-xl p-4">
          <h4 className="text-xs font-semibold text-[#5d3a1e]">
            {uiLang === 'kn' ? 'ನಿಗಾ (Monitoring)' : 'Monitoring'}
          </h4>
          <ul className="mt-2 space-y-1.5 text-xs sm:text-sm text-[#3d2b1c] list-disc pl-4">
            {(actions.monitoring || []).map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* 1. Animated Karnataka Farmland Hero */}
      <KarnatakaHero
        uiLang={uiLang}
        onChangeUiLang={handleLanguageSwitch}
        onStartAdvisoryClick={scrollToStudio}
        onExploreCropsClick={scrollToCrops}
      />

      {/* 2. Karnataka District, Weather/Season Panel & Quick Soil Health Strip */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch animate-fade-rise">
        <div className="lg:col-span-8 bg-white border border-[#dce5d8] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-[0_6px_24px_-18px_rgba(20,67,42,0.22)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#edf2ea] pb-4">
            <div className="flex items-start gap-3">
              <Compass className="w-5 h-5 text-[#1f6b3f] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="font-display text-lg font-semibold text-[#142419]">
                  {t.districtPanelTitle}
                </h2>
                <p className="text-xs text-[#546659]">
                  {uiLang === 'kn' ? selectedDistrict.zoneKn : selectedDistrict.zoneEn}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <label className="sr-only" htmlFor="top-district-select">
                {t.districtSelectLabel}
              </label>
              <select
                id="top-district-select"
                value={selectedDistrictId}
                onChange={(e) => handleDistrictSelect(e.target.value)}
                className="px-3 py-2 text-xs sm:text-sm font-medium bg-[#f3f8f1] border border-[#cde0c9] rounded-xl text-[#14432a] cursor-pointer"
              >
                {KARNATAKA_DISTRICTS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {uiLang === 'kn' ? `${d.nameKn} (${d.nameEn})` : `${d.nameEn} · ${d.nameKn}`}
                  </option>
                ))}
              </select>

              <label className="sr-only" htmlFor="top-season-select">
                {t.seasonSelectLabel}
              </label>
              <select
                id="top-season-select"
                value={season}
                onChange={(e) => setSeason(e.target.value as SeasonType)}
                className="px-3 py-2 text-xs sm:text-sm bg-[#fbf8ef] border border-[#e7d9b4] rounded-xl text-[#5c4308] cursor-pointer"
              >
                <option value="Kharif">{uiLang === 'kn' ? 'ಮುಂಗಾರು (Kharif)' : 'Kharif (Mungaru)'}</option>
                <option value="Rabi">{uiLang === 'kn' ? 'ಹಿಂಗಾರು (Rabi)' : 'Rabi (Hingaru)'}</option>
                <option value="Zaid">{uiLang === 'kn' ? 'ಬೇಸಿಗೆ (Summer)' : 'Summer (Besige)'}</option>
                <option value="Perennial">{uiLang === 'kn' ? 'ಬಹುವಾರ್ಷಿಕ (Perennial)' : 'Perennial'}</option>
                <option value="Year-round">{uiLang === 'kn' ? 'ವರ್ಷಪೂರ್ತಿ (Year-round)' : 'Year-round'}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="space-y-1">
              <p className="inline-flex items-center gap-1.5 text-[#5b6d60] font-medium">
                <Thermometer className="w-3.5 h-3.5 text-[#b3800d] shrink-0" aria-hidden="true" />
                <span>{t.rainfallLabel}</span>
              </p>
              <p className="text-sm font-semibold text-[#142419] font-mono tabular-nums">
                {selectedDistrict.tempRange}
              </p>
              <p className="text-[#4a5b4f]">
                {uiLang === 'kn' ? selectedDistrict.rainfallPatternKn : selectedDistrict.rainfallPatternEn}
              </p>
            </div>

            <div className="space-y-1">
              <p className="inline-flex items-center gap-1.5 text-[#5b6d60] font-medium">
                <Droplets className="w-3.5 h-3.5 text-[#754a26] shrink-0" aria-hidden="true" />
                <span>{t.typicalPhLabel}</span>
              </p>
              <p className="text-sm font-semibold text-[#142419] font-mono tabular-nums">
                pH {selectedDistrict.typicalPh}
              </p>
              <p className="text-[#4a5b4f]">
                {uiLang === 'kn' ? selectedDistrict.soilTypeKn : selectedDistrict.soilTypeEn}
              </p>
            </div>

            <div className="space-y-1">
              <p className="inline-flex items-center gap-1.5 text-[#5b6d60] font-medium">
                <Sun className="w-3.5 h-3.5 text-[#1f6b3f] shrink-0" aria-hidden="true" />
                <span>{uiLang === 'kn' ? seasonalContext.labelKn : seasonalContext.labelEn}</span>
              </p>
              <p className="text-xs font-medium text-[#14432a]">
                {uiLang === 'kn' ? seasonalContext.monthsKn : seasonalContext.monthsEn}
              </p>
              <p className="text-[#4a5b4f]">
                {uiLang === 'kn' ? seasonalContext.focusKn : seasonalContext.focusEn}
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-[#edf2ea] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <p className="text-[#27402f]">
              <span className="font-semibold">{uiLang === 'kn' ? 'ಸ್ಥಳೀಯ ಸಲಹೆ: ' : 'Regional Tip: '}</span>
              {uiLang === 'kn' ? selectedDistrict.seasonTipKn : selectedDistrict.seasonTipEn}
            </p>
            <p className="text-[#5c6d61] shrink-0">
              {t.kvkLabel}: <span className="font-medium text-[#14432a]">{selectedDistrict.kvkName}</span>
            </p>
          </div>
        </div>

        {/* Soil Health Summary Panel */}
        <div className="lg:col-span-4 bg-[#14432a] text-white rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-[0_12px_30px_-18px_rgba(20,67,42,0.45)]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                {t.soilSummaryTitle}
              </h2>
              <p className="text-xs text-[#d6ead9] mt-0.5">
                {cropName} · {selectedDistrict.nameEn}
              </p>
            </div>
            <FlaskConical className="w-5 h-5 text-[#f1c44d] shrink-0" aria-hidden="true" />
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-xl bg-white/10 p-3">
              <p className="text-[11px] text-[#cfe5d3]">pH</p>
              <p className="mt-0.5 text-lg font-mono font-semibold tabular-nums">
                {phInput.trim() || '—'}
              </p>
              <p className="text-[10px] text-[#f1c44d] mt-0.5">{phStatusLabel}</p>
            </div>
            <div className="rounded-xl bg-white/10 p-3">
              <p className="text-[11px] text-[#cfe5d3]">Org. C</p>
              <p className="mt-0.5 text-lg font-mono font-semibold tabular-nums">
                {ocInput.trim() ? `${ocInput}%` : '—'}
              </p>
              <p className="text-[10px] text-[#d6ead9] mt-0.5">
                {Number(ocInput) >= 0.5 ? (uiLang === 'kn' ? 'ಉತ್ತಮ' : 'Good') : (uiLang === 'kn' ? 'ಕಡಿಮೆ' : 'Low')}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 p-3">
              <p className="text-[11px] text-[#cfe5d3]">EC</p>
              <p className="mt-0.5 text-lg font-mono font-semibold tabular-nums">
                {ecInput.trim() || '—'}
              </p>
              <p className="text-[10px] text-[#d6ead9] mt-0.5">dS/m</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#e0efe3]">
              <span>{t.soilProgressLabel}</span>
              <span className="font-mono tabular-nums font-medium">{soilCompletenessPct}%</span>
            </div>
            <div className="h-2 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#f1c44d] transition-all duration-300 ease-out"
                style={{ width: `${soilCompletenessPct}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('soil')}
            className="inline-flex items-center justify-center gap-1.5 w-full py-2 px-3 rounded-xl bg-white/12 hover:bg-white/20 text-xs font-medium text-white transition-colors cursor-pointer"
          >
            <CloudRain className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{uiLang === 'kn' ? 'ಮಣ್ಣಿನ ವರದಿ & ಟ್ರೆಂಡ್ ನೋಡಿ' : 'Manage Soil Reports & Trends'}</span>
          </button>
        </div>
      </section>

      {/* 3. Quick Advisory Cards */}
      <section className="space-y-3" aria-label={t.quickCardsTitle}>
        <h2 className="text-sm font-semibold text-[#2d4032]">{t.quickCardsTitle}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => {
              const sc = MINIMUM_TEST_SCENARIOS.find((x) => x.id === 'tc_ka_ragi_kannada');
              if (sc) loadScenario(sc);
              scrollToStudio();
            }}
            className="text-left bg-white border border-[#dce5d8] rounded-2xl p-4 crop-card-hover flex flex-col justify-between gap-3 cursor-pointer"
          >
            <div className="flex items-start justify-between gap-2">
              <Sprout className="w-5 h-5 text-[#754a26] shrink-0" aria-hidden="true" />
              <ArrowRight className="w-4 h-4 text-[#718577] shrink-0" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#142419]">{t.quickCard1Title}</h3>
              <p className="text-xs text-[#546659] mt-0.5">{t.quickCard1Desc}</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              const paddy = KARNATAKA_CROPS.find((c) => c.id === 'paddy');
              if (paddy) handleStartCropAdvisory(paddy);
            }}
            className="text-left bg-white border border-[#dce5d8] rounded-2xl p-4 crop-card-hover flex flex-col justify-between gap-3 cursor-pointer"
          >
            <div className="flex items-start justify-between gap-2">
              <Leaf className="w-5 h-5 text-[#1f6b3f] shrink-0" aria-hidden="true" />
              <ArrowRight className="w-4 h-4 text-[#718577] shrink-0" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#142419]">{t.quickCard2Title}</h3>
              <p className="text-xs text-[#546659] mt-0.5">{t.quickCard2Desc}</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              const tomato = KARNATAKA_CROPS.find((c) => c.id === 'tomato');
              if (tomato) handleStartCropAdvisory(tomato);
            }}
            className="text-left bg-white border border-[#dce5d8] rounded-2xl p-4 crop-card-hover flex flex-col justify-between gap-3 cursor-pointer"
          >
            <div className="flex items-start justify-between gap-2">
              <ShieldCheck className="w-5 h-5 text-[#b3800d] shrink-0" aria-hidden="true" />
              <ArrowRight className="w-4 h-4 text-[#718577] shrink-0" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#142419]">{t.quickCard3Title}</h3>
              <p className="text-xs text-[#546659] mt-0.5">{t.quickCard3Desc}</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('soil')}
            className="text-left bg-white border border-[#dce5d8] rounded-2xl p-4 crop-card-hover flex flex-col justify-between gap-3 cursor-pointer"
          >
            <div className="flex items-start justify-between gap-2">
              <FlaskConical className="w-5 h-5 text-[#14432a] shrink-0" aria-hidden="true" />
              <ArrowRight className="w-4 h-4 text-[#718577] shrink-0" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#142419]">{t.quickCard4Title}</h3>
              <p className="text-xs text-[#546659] mt-0.5">{t.quickCard4Desc}</p>
            </div>
          </button>
        </div>
      </section>

      {/* 4. Priority 16 Karnataka Crops Directory */}
      <CropDirectory
        uiLang={uiLang}
        selectedDistrict={selectedDistrict}
        activeCropName={cropName}
        onStartCropAdvisory={handleStartCropAdvisory}
      />

      {/* 5. Example Test Scenarios (Ragi, Paddy, Maize, Millet & Safety Validation) */}
      <section
        ref={studioRef}
        id="advisory-studio-anchor"
        className="bg-white border border-[#dce5d8] rounded-2xl p-5 scroll-mt-20 shadow-[0_6px_24px_-18px_rgba(20,67,42,0.18)]"
      >
        <div className="flex flex-col gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#142419]">{t.scenariosTitle}</h2>
            <p className="text-xs text-[#546659] mt-0.5">{t.scenariosSub}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {MINIMUM_TEST_SCENARIOS.map((sc) => {
              const active = activeScenarioId === sc.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => loadScenario(sc)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#14432a] text-white border-[#14432a]'
                      : 'bg-[#f4f7f2] text-[#283c2e] border-[#d6e0d2] hover:bg-[#e7efe3]'
                  }`}
                >
                  {sc.shortTitle}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Two-Column Advisory Studio Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Left Column: Structured Field & Soil Input Form */}
        <form
          onSubmit={handleGenerateAdvisory}
          className="lg:col-span-5 bg-white border border-[#dce5d8] rounded-2xl p-5 sm:p-6 space-y-6 shadow-[0_8px_28px_-20px_rgba(20,67,42,0.25)]"
        >
          <div className="flex items-start justify-between gap-4 border-b border-[#edf2ea] pb-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#142419]">
                {t.fieldContextTitle}
              </h2>
              <p className="text-xs text-[#546659] mt-0.5">{t.fieldContextSub}</p>
            </div>
            {savedCrops.length > 0 && (
              <select
                aria-label="Load saved crop record"
                defaultValue=""
                onChange={(e) => applySavedCrop(e.target.value)}
                className="text-xs border border-[#d6e0d2] rounded-lg px-2.5 py-1.5 bg-[#f4f7f2] text-[#1f3425] max-w-[155px]"
              >
                <option value="" disabled>
                  {uiLang === 'kn' ? 'ಉಳಿಸಿದ ಬೆಳೆ...' : 'Load crop...'}
                </option>
                {savedCrops.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.cropName} ({c.state})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* 1. Region, District & Language */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-[#1f4d32] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t.regionSection}</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#4b5d50] mb-1" htmlFor="adv-district">
                  {t.districtFieldLabel}
                </label>
                <select
                  id="adv-district"
                  value={selectedDistrictId}
                  onChange={(e) => handleDistrictSelect(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#d6e0d2] rounded-xl bg-white"
                >
                  {KARNATAKA_DISTRICTS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nameEn} ({d.nameKn})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#4b5d50] mb-1" htmlFor="adv-lang">
                  {t.languageLabel}
                </label>
                <select
                  id="adv-lang"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#d6e0d2] rounded-xl bg-white"
                >
                  <option value="Kannada">Kannada (ಕನ್ನಡ)</option>
                  <option value="English">English</option>
                  <option value="Hindi">Hindi</option>
                  <option value="Marathi">Marathi</option>
                  <option value="Tamil">Tamil</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#4b5d50] mb-1" htmlFor="adv-state">
                  {t.stateLabel}
                </label>
                <input
                  id="adv-state"
                  type="text"
                  value={stateRegion}
                  onChange={(e) => setStateRegion(e.target.value)}
                  maxLength={80}
                  className="w-full px-3 py-2 text-sm border border-[#d6e0d2] rounded-xl"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-[#4b5d50] mb-1" htmlFor="adv-country">
                  {t.countryLabel}
                </label>
                <input
                  id="adv-country"
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  maxLength={80}
                  className="w-full px-3 py-2 text-sm border border-[#d6e0d2] rounded-xl"
                  required
                />
              </div>
            </div>
          </div>

          {/* 2. Crop & Growth Stage */}
          <div className="space-y-3 pt-3 border-t border-[#edf2ea]">
            <h3 className="text-xs font-semibold text-[#1f4d32] flex items-center gap-1.5">
              <Sprout className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t.cropSection}</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#4b5d50] mb-1" htmlFor="adv-crop">
                  {t.cropNameLabel}
                </label>
                <input
                  id="adv-crop"
                  type="text"
                  list="karnataka-crops-datalist"
                  value={cropName}
                  onChange={(e) => setCropName(e.target.value)}
                  maxLength={100}
                  className="w-full px-3 py-2 text-sm border border-[#d6e0d2] rounded-xl"
                  required
                />
                <datalist id="karnataka-crops-datalist">
                  {KARNATAKA_CROPS.map((c) => (
                    <option key={c.id} value={c.catalogCropName}>
                      {c.nameEn} · {c.nameKn}
                    </option>
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-xs text-[#4b5d50] mb-1" htmlFor="adv-variety">
                  {t.varietyLabel}
                </label>
                <input
                  id="adv-variety"
                  type="text"
                  value={variety}
                  onChange={(e) => setVariety(e.target.value)}
                  maxLength={100}
                  className="w-full px-3 py-2 text-sm border border-[#d6e0d2] rounded-xl"
                />
              </div>
            </div>

            {/* Growth Stage quick selector buttons + accessible select */}
            <div>
              <label className="block text-xs text-[#4b5d50] mb-1.5" htmlFor="adv-stage">
                {t.growthStageLabel}
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {GROWTH_STAGES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setGrowthStage(st)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-lg border transition-colors cursor-pointer ${
                      growthStage === st
                        ? 'bg-[#1f6b3f] text-white border-[#1f6b3f]'
                        : 'bg-[#f6f9f4] text-[#35493a] border-[#d6e0d2] hover:bg-[#e8f0e4]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs text-[#4b5d50] mb-1" htmlFor="adv-area">
                    {t.areaLabel}
                  </label>
                  <input
                    id="adv-area"
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#d6e0d2] rounded-xl"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#4b5d50] mb-1" htmlFor="adv-unit">
                    {t.unitLabel}
                  </label>
                  <select
                    id="adv-unit"
                    value={areaUnit}
                    onChange={(e) => setAreaUnit(e.target.value as AreaUnit)}
                    className="w-full px-3 py-2 text-sm border border-[#d6e0d2] rounded-xl bg-white"
                  >
                    <option value="acres">acres</option>
                    <option value="hectares">hectares</option>
                    <option value="bigha">bigha</option>
                  </select>
                </div>
              </div>
              <input id="adv-stage" type="hidden" value={growthStage} />
            </div>
          </div>

          {/* 3. Soil Chemistry */}
          <div className="space-y-3 pt-3 border-t border-[#edf2ea]">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#1f4d32] flex items-center gap-1.5">
                <FlaskConical className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t.soilSection}</span>
              </h3>
              {savedSoilReports.length > 0 && (
                <select
                  aria-label="Load saved soil report"
                  defaultValue=""
                  onChange={(e) => applySavedSoil(e.target.value)}
                  className="text-xs border border-[#d6e0d2] rounded-lg px-2 py-1 bg-[#f4f7f2] text-[#1f3425] max-w-[160px]"
                >
                  <option value="" disabled>
                    {uiLang === 'kn' ? 'ವರದಿ ಆಯ್ಕೆ...' : 'Load report...'}
                  </option>
                  {savedSoilReports.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.reportDate} · pH {r.ph ?? 'N/A'}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs text-[#4b5d50] mb-1" htmlFor="adv-ph">
                  pH (0–14)
                </label>
                <input
                  id="adv-ph"
                  type="number"
                  step="0.1"
                  value={phInput}
                  onChange={(e) => setPhInput(e.target.value)}
                  placeholder="Missing"
                  className={`w-full px-2.5 py-2 text-sm font-mono tabular-nums border rounded-xl ${
                    !soilValidation.valid && phInput.trim() !== ''
                      ? 'border-red-400 bg-red-50 text-red-900'
                      : 'border-[#d6e0d2]'
                  }`}
                />
              </div>
              <div>
                <label className="block text-xs text-[#4b5d50] mb-1" htmlFor="adv-oc">
                  Org. C (%)
                </label>
                <input
                  id="adv-oc"
                  type="number"
                  step="0.01"
                  value={ocInput}
                  onChange={(e) => setOcInput(e.target.value)}
                  placeholder="—"
                  className="w-full px-2.5 py-2 text-sm font-mono tabular-nums border border-[#d6e0d2] rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs text-[#4b5d50] mb-1" htmlFor="adv-ec">
                  EC (dS/m)
                </label>
                <input
                  id="adv-ec"
                  type="number"
                  step="0.01"
                  value={ecInput}
                  onChange={(e) => setEcInput(e.target.value)}
                  placeholder="—"
                  className="w-full px-2.5 py-2 text-sm font-mono tabular-nums border border-[#d6e0d2] rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs text-[#4b5d50] mb-1" htmlFor="adv-n">
                  N (kg/ha)
                </label>
                <input
                  id="adv-n"
                  type="number"
                  value={nInput}
                  onChange={(e) => setNInput(e.target.value)}
                  placeholder="—"
                  className="w-full px-2.5 py-2 text-sm font-mono tabular-nums border border-[#d6e0d2] rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs text-[#4b5d50] mb-1" htmlFor="adv-p">
                  P (kg/ha)
                </label>
                <input
                  id="adv-p"
                  type="number"
                  value={pInput}
                  onChange={(e) => setPInput(e.target.value)}
                  placeholder="—"
                  className="w-full px-2.5 py-2 text-sm font-mono tabular-nums border border-[#d6e0d2] rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs text-[#4b5d50] mb-1" htmlFor="adv-k">
                  K (kg/ha)
                </label>
                <input
                  id="adv-k"
                  type="number"
                  value={kInput}
                  onChange={(e) => setKInput(e.target.value)}
                  placeholder="—"
                  className="w-full px-2.5 py-2 text-sm font-mono tabular-nums border border-[#d6e0d2] rounded-xl"
                />
              </div>
            </div>

            {!soilValidation.valid && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 flex items-start gap-2"
              >
                <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{soilValidation.errors.join(' ')}</span>
              </div>
            )}

            <div className="flex items-center justify-between gap-3">
              <label className="text-xs text-[#4b5d50]" htmlFor="adv-soil-conf">
                {t.soilConfLabel}
              </label>
              <select
                id="adv-soil-conf"
                value={soilConfidence}
                onChange={(e) =>
                  setSoilConfidence(e.target.value as 'high' | 'medium' | 'low' | 'manual')
                }
                className="text-xs border border-[#d6e0d2] rounded-lg px-2.5 py-1.5 bg-white"
              >
                <option value="high">High (Lab Verified)</option>
                <option value="manual">Manual Entry</option>
                <option value="medium">Medium</option>
                <option value="low">Low (Blurry Scan)</option>
              </select>
            </div>
          </div>

          {/* 4. Pest / Symptom Observation */}
          <div className="space-y-3 pt-3 border-t border-[#edf2ea]">
            <h3 className="text-xs font-semibold text-[#1f4d32] flex items-center gap-1.5">
              <Leaf className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t.obsSection}</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#4b5d50] mb-1" htmlFor="adv-pest">
                  {t.pestLabel}
                </label>
                <input
                  id="adv-pest"
                  type="text"
                  value={pestName}
                  onChange={(e) => setPestName(e.target.value)}
                  placeholder={uiLang === 'kn' ? 'ಆರೋಗ್ಯವಾಗಿದ್ದರೆ ಖಾಲಿ ಬಿಡಿ' : 'Leave blank if healthy'}
                  maxLength={120}
                  className="w-full px-3 py-2 text-sm border border-[#d6e0d2] rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs text-[#4b5d50] mb-1" htmlFor="adv-sev">
                    {t.severityLabel}
                  </label>
                  <select
                    id="adv-sev"
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value as SeverityLevel)}
                    className="w-full px-2 py-2 text-xs sm:text-sm border border-[#d6e0d2] rounded-xl bg-white"
                  >
                    <option value="none">None</option>
                    <option value="low">Low</option>
                    <option value="moderate">Moderate</option>
                    <option value="high">High</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#4b5d50] mb-1" htmlFor="adv-obs-conf">
                    {t.confidenceLabel}
                  </label>
                  <select
                    id="adv-obs-conf"
                    value={obsConfidence}
                    onChange={(e) => setObsConfidence(e.target.value as ConfidenceLevel)}
                    className="w-full px-2 py-2 text-xs sm:text-sm border border-[#d6e0d2] rounded-xl bg-white"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#4b5d50] mb-1" htmlFor="adv-symptom">
                {t.symptomsLabel}
              </label>
              <textarea
                id="adv-symptom"
                rows={2}
                value={symptom}
                onChange={(e) => setSymptom(e.target.value)}
                maxLength={600}
                className="w-full px-3 py-2 text-sm border border-[#d6e0d2] rounded-xl"
              />
            </div>
          </div>

          {requiresLowConfidenceConfirm && (
            <div className="p-3.5 rounded-xl bg-[#fefaf0] border border-[#e7d4a1] text-xs text-[#5d4307] space-y-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-[#b3800d] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {uiLang === 'kn'
                    ? 'ಕಡಿಮೆ ವಿಶ್ವಾಸಾರ್ಹತೆ ಗುರುತಿಸಲಾಗಿದೆ. ಫೋಟೋಗಳು ಅಥವಾ ಅಸ್ಪಷ್ಟ ವರದಿಗಳಿಂದ ರೋಗವನ್ನು ಖಚಿತಪಡಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ.'
                    : 'Low-confidence input flagged. Photos or blurry scans cannot confirm pest species or lab metrics with certainty.'}
                </span>
              </div>
              <label className="flex items-center gap-2 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={lowConfidenceConfirmed}
                  onChange={(e) => setLowConfidenceConfirmed(e.target.checked)}
                  className="rounded border-[#b3800d] text-[#1f6b3f]"
                />
                <span>
                  {uiLang === 'kn'
                    ? 'ಸಿಂಪರಣೆಗೂ ಮುನ್ನ ಸ್ಥಳೀಯ ಕೃಷಿ ತಜ್ಞರ ಸಲಹೆ ಪಡೆಯುತ್ತೇನೆ.'
                    : 'I confirm these entries require local expert verification before spraying.'}
                </span>
              </label>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 flex items-start gap-2"
            >
              <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="pt-1">
            {!user ? (
              <button
                type="button"
                onClick={onSignIn}
                className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#14432a] rounded-xl hover:bg-[#1f6b3f] active:scale-[0.99] transition-all cursor-pointer"
              >
                {t.signInGenerateBtn}
              </button>
            ) : (
              <button
                type="submit"
                disabled={loading || !soilValidation.valid}
                className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#14432a] rounded-xl hover:bg-[#1f6b3f] disabled:bg-[#b5c2b7] disabled:cursor-not-allowed active:scale-[0.99] transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{loading ? t.generatingBtn : t.generateBtn}</span>
              </button>
            )}
          </div>
        </form>

        {/* Right Column: Live Safety Checks, Animated Progress & Advisory Output */}
        <div className="lg:col-span-7 space-y-6">
          {/* Deterministic Safety Pre-Check Panel */}
          <section className="bg-white border border-[#dce5d8] rounded-2xl p-5 sm:p-6 space-y-4 shadow-[0_8px_28px_-20px_rgba(20,67,42,0.2)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-semibold text-[#142419]">
                {t.safetyGateTitle}
              </h2>
              <span className="text-xs font-mono tabular-nums font-medium text-[#14432a]">
                Confidence: {predictedConfidence.toUpperCase()}
              </span>
            </div>

            {/* Animated Safety Progress Indicator */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[#4a5b4f]">
                <span>{t.safetyProgressLabel}</span>
                <span className="font-mono tabular-nums font-semibold text-[#14432a]">
                  {safetyScorePct}%
                </span>
              </div>
              <div className="relative h-2.5 rounded-full bg-[#e6ede3] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ease-out ${
                    !soilValidation.valid
                      ? 'bg-red-600'
                      : safetyScorePct >= 80
                      ? 'bg-[#1f6b3f]'
                      : 'bg-[#c89417]'
                  }`}
                  style={{ width: `${Math.max(8, safetyScorePct)}%` }}
                />
                {loading && (
                  <div
                    className="absolute inset-0 bg-gradient-to-r from-transparent via-white/45 to-transparent animate-progress-shimmer"
                    aria-hidden="true"
                  />
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              {/* Soil Validation Check */}
              <div
                className={`p-4 rounded-xl border ${
                  !soilValidation.valid
                    ? 'bg-red-50 border-red-200 text-red-950'
                    : soilValidation.missingFields.includes('ph')
                    ? 'bg-[#fefaf0] border-[#e8d6a3] text-[#594106]'
                    : 'bg-[#f2f8f1] border-[#cce0cb] text-[#143722]'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-semibold">
                  {!soilValidation.valid ? (
                    <ShieldAlert className="w-4 h-4 text-red-700 shrink-0" aria-hidden="true" />
                  ) : soilValidation.missingFields.includes('ph') ? (
                    <AlertTriangle className="w-4 h-4 text-[#b3800d] shrink-0" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-[#1f6b3f] shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {!soilValidation.valid
                      ? uiLang === 'kn'
                        ? 'ತಪಾಸಣೆ ತಿರಸ್ಕೃತವಾಗಿದೆ'
                        : 'Validation Rejected'
                      : soilValidation.missingFields.includes('ph')
                      ? uiLang === 'kn'
                        ? 'ಸೀಮಿತ ಮಣ್ಣಿನ ವಿಶ್ಲೇಷಣೆ'
                        : 'Limited Soil Interpretation'
                      : uiLang === 'kn'
                      ? 'ಮಣ್ಣಿನ ಮೌಲ್ಯ ಸರಿಯಾಗಿದೆ'
                      : 'Soil Chemistry Validated'}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed">
                  {!soilValidation.valid
                    ? soilValidation.errors.join(' ')
                    : soilValidation.interpretationSummary}
                </p>
              </div>

              {/* Chemical Registry Safety Gate */}
              <div
                className={`p-4 rounded-xl border ${
                  productPreCheck.approvedMatches.length > 0
                    ? 'bg-[#f2f8f1] border-[#cce0cb] text-[#143722]'
                    : 'bg-[#f5f7f3] border-[#dce5d8] text-[#283c2e]'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <ShieldCheck className="w-4 h-4 text-[#1f6b3f] shrink-0" aria-hidden="true" />
                  <span>
                    {productPreCheck.approvedMatches.length > 0
                      ? `${productPreCheck.approvedMatches.length} ${
                          uiLang === 'kn' ? 'ಅನುಮೋದಿತ ಲೇಬಲ್ ಹೊಂದಾಣಿಕೆ' : 'Reviewed Label Match(es)'
                        }`
                      : uiLang === 'kn'
                      ? 'ರಾಸಾಯನಿಕ ಶಿಫಾರಸು ತಡೆಹಿಡಿಯಲಾಗಿದೆ'
                      : 'Zero Chemical Options Eligible'}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed">
                  {productPreCheck.blockedBySafetyGate
                    ? productPreCheck.blockedBySafetyGate
                    : `Matched with full PPE, PHI, and first-aid records for ${cropName} in ${stateRegion}, ${country}.`}
                </p>
              </div>
            </div>

            {productPreCheck.excludedReasons.length > 0 && (
              <details className="text-xs text-[#4a5b4f] pt-1">
                <summary className="cursor-pointer font-medium text-[#1f4d32] hover:text-[#142419]">
                  {uiLang === 'kn'
                    ? `ಸುರಕ್ಷತಾ ತಡೆಯಿಂದ ಹೊರಗಿಟ್ಟ ${productPreCheck.excludedReasons.length} ಉತ್ಪನ್ನಗಳನ್ನು ನೋಡಿ`
                    : `Inspect ${productPreCheck.excludedReasons.length} registry record(s) filtered out by safety gate`}
                </summary>
                <ul className="mt-2 space-y-1 pl-4 list-disc">
                  {productPreCheck.excludedReasons.map((ex) => (
                    <li key={ex.productId}>
                      <span className="font-medium text-[#142419]">{ex.activeIngredient}:</span>{' '}
                      {ex.reason}
                    </li>
                  ))}
                </ul>
              </details>
            )}

            <div className="text-xs text-[#546659] pt-2 border-t border-[#edf2ea] flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>
                {uiLang === 'kn' ? 'ಹೊಂದಿಕೆಯಾದ ಲೇಖನಗಳು' : 'Matched reviewed articles'}:{' '}
                <strong className="font-mono tabular-nums text-[#142419]">{matchingArticles.length}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {t.kbLabel}: <span className="font-mono tabular-nums">{REVIEWED_KNOWLEDGE_VERSION}</span>
              </span>
            </div>
          </section>

          {/* Generated Advisory Output or Friendly Empty State */}
          {loading ? (
            <section className="bg-white border border-[#dce5d8] rounded-2xl p-8 space-y-4 animate-fade-rise">
              <div className="flex items-center gap-3 text-[#14432a]">
                <Loader2 className="w-5 h-5 animate-spin shrink-0" aria-hidden="true" />
                <h3 className="font-display text-xl font-semibold">{t.generatingBtn}</h3>
              </div>
              <p className="text-xs text-[#4a5b4f]">
                {uiLang === 'kn'
                  ? 'ಪರಿಶೀಲಿತ ಸಾವಯವ ಜ್ಞಾನ ಕೋಶ, ಮಣ್ಣಿನ ವರದಿ ಮತ್ತು PPE/PHI ಸುರಕ್ಷತಾ ಪಟ್ಟಿಯನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ...'
                  : 'Reviewing approved Karnataka organic practices, soil report ranges, and PPE/PHI safety records...'}
              </p>
              <div className="space-y-2.5 pt-2">
                <div className="h-3.5 bg-[#edf2ea] rounded-md w-5/6" />
                <div className="h-3.5 bg-[#edf2ea] rounded-md w-full" />
                <div className="h-3.5 bg-[#edf2ea] rounded-md w-2/3" />
              </div>
            </section>
          ) : advisoryResult ? (
            <article className="bg-white border border-[#dce5d8] rounded-2xl p-5 sm:p-6 space-y-6 animate-fade-rise shadow-[0_12px_32px_-22px_rgba(20,67,42,0.28)]">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#edf2ea] pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#546659]">
                    <span className="font-semibold text-[#14432a]">{cropName}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {selectedDistrict.nameEn}, {stateRegion}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Confidence: {advisoryResult.confidence}</span>
                  </div>
                  <h2 className="mt-1 font-display text-2xl font-semibold text-[#142419]">
                    {t.advisoryHeading}
                  </h2>
                </div>

                {savedAdvisoryId && (
                  <button
                    type="button"
                    disabled={flaggedDone}
                    onClick={async () => {
                      await onFlagForExpert(savedAdvisoryId);
                      setFlaggedDone(true);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      flaggedDone
                        ? 'bg-[#fefaf0] border-[#e7d4a1] text-[#6b4f0b]'
                        : 'bg-white border-[#d6e0d2] text-[#283c2e] hover:bg-[#f4f7f2]'
                    }`}
                  >
                    <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {flaggedDone
                        ? uiLang === 'kn'
                          ? 'ತಜ್ಞರಿಗೆ ಕಳುಹಿಸಲಾಗಿದೆ'
                          : 'Flagged for Expert'
                        : uiLang === 'kn'
                        ? 'ತಜ್ಞರ ಪರಿಶೀಲನೆ ಕೋರಿ'
                        : 'Request Expert Review'}
                    </span>
                  </button>
                )}
              </div>

              {/* Organic & Biological Options FIRST as requested */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-[#f0f7ee] border border-[#c3ddc0] rounded-xl p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#14432a]">
                    <Leaf className="w-4 h-4 text-[#1f6b3f] shrink-0" aria-hidden="true" />
                    <span>{t.organicHeading}</span>
                  </div>
                  <ul className="mt-2.5 space-y-1.5 text-sm text-[#1e3826] list-disc pl-4">
                    {advisoryResult.organic_options.map((opt, i) => (
                      <li key={i}>{opt}</li>
                    ))}
                  </ul>
                </div>

                <div className="bg-[#f7f4ee] border border-[#e3dacb] rounded-xl p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#4f341c]">
                    <ClipboardCheck className="w-4 h-4 text-[#754a26] shrink-0" aria-hidden="true" />
                    <span>{t.ipmHeading}</span>
                  </div>
                  <ul className="mt-2.5 space-y-1.5 text-sm text-[#3c2d1f] list-disc pl-4">
                    {advisoryResult.ipm_options.map((opt, i) => (
                      <li key={i}>{opt}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Summary & Soil Interpretation */}
              <div className="space-y-4 pt-2 border-t border-[#edf2ea]">
                <div>
                  <h3 className="text-sm font-semibold text-[#142419]">{t.summaryHeading}</h3>
                  <p className="mt-1.5 text-sm text-[#2c3f31] leading-relaxed">
                    {advisoryResult.summary}
                  </p>
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#142419]">{t.soilInterpHeading}</h3>
                  <p className="mt-1.5 text-sm text-[#2c3f31] leading-relaxed">
                    {advisoryResult.soil_interpretation}
                  </p>
                </div>
              </div>

              {/* Action Plan */}
              <div className="space-y-3 pt-2 border-t border-[#edf2ea]">
                <h3 className="text-sm font-semibold text-[#142419]">{t.actionPlanHeading}</h3>
                {renderActionList(advisoryResult.immediate_actions)}
              </div>

              {/* Facts vs Assumptions & Missing Info */}
              {(assumptions.length > 0 || advisoryResult.missing_information.length > 0) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#edf2ea]">
                  {assumptions.length > 0 && (
                    <div className="bg-[#f5f7f3] border border-[#dce5d8] rounded-xl p-4">
                      <h3 className="text-xs font-semibold text-[#142419]">
                        {uiLang === 'kn' ? 'ಸತ್ಯಗಳಿಂದ ಬೇರ್ಪಡಿಸಿದ ಊಹೆಗಳು' : 'Assumptions Separated from Facts'}
                      </h3>
                      <ul className="mt-2 space-y-1 text-xs text-[#3f5144] list-disc pl-4">
                        {assumptions.map((a, i) => (
                          <li key={i}>{a}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {advisoryResult.missing_information.length > 0 && (
                    <div className="bg-[#fefaf0] border border-[#e7d4a1] rounded-xl p-4">
                      <h3 className="text-xs font-semibold text-[#6b4f0b]">
                        {uiLang === 'kn' ? 'ಕೊರತೆಯಿರುವ ಮಾಹಿತಿ' : 'Missing or Unverified Information'}
                      </h3>
                      <ul className="mt-2 space-y-1 text-xs text-[#594106] list-disc pl-4">
                        {advisoryResult.missing_information.map((m, i) => (
                          <li key={i}>{m}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* Approved Chemical Options (ONLY when verified record exists) */}
              <div className="space-y-3 pt-2 border-t border-[#edf2ea]">
                <h3 className="text-sm font-semibold text-[#142419]">{t.chemicalHeading}</h3>
                {advisoryResult.approved_chemical_options.length === 0 ? (
                  <div className="p-4 rounded-xl bg-[#f5f7f3] border border-[#dce5d8] text-sm text-[#2c3f31]">
                    {t.noChemNotice}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {advisoryResult.approved_chemical_options.map((chem) => (
                      <div
                        key={chem.productId}
                        className="border border-[#d5dfd0] rounded-xl p-5 bg-white space-y-3"
                      >
                        <div className="p-3 rounded-lg bg-[#fefaf0] border border-[#e7d4a1] text-xs font-semibold text-[#5d4307] flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 text-[#b3800d] shrink-0" aria-hidden="true" />
                          <span>{t.readLabelNotice}</span>
                        </div>

                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h4 className="text-base font-semibold text-[#142419]">
                            {chem.activeIngredient}
                          </h4>
                          <span className="text-xs font-mono tabular-nums text-[#1f6b3f] font-semibold">
                            Dose: {chem.labelDose} {chem.unit}
                          </span>
                        </div>

                        <div className="text-xs text-[#4a5b4f] flex flex-wrap gap-x-4 gap-y-1">
                          <span>Formulation: {chem.formulation}</span>
                          <span aria-hidden="true">·</span>
                          <span>Target: {chem.targetPest}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#142419]">
                            Pre-Harvest Interval (PHI): {chem.preHarvestInterval}
                          </span>
                        </div>

                        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-[#edf2ea]">
                          <div>
                            <dt className="font-semibold text-[#142419]">Mandatory PPE</dt>
                            <dd className="mt-0.5 text-[#3f5144]">{chem.ppe}</dd>
                          </div>
                          <div>
                            <dt className="font-semibold text-[#142419]">Re-entry Precautions</dt>
                            <dd className="mt-0.5 text-[#3f5144]">{chem.reentryPrecautions}</dd>
                          </div>
                          <div>
                            <dt className="font-semibold text-[#142419]">First Aid</dt>
                            <dd className="mt-0.5 text-[#3f5144]">{chem.firstAid}</dd>
                          </div>
                          <div>
                            <dt className="font-semibold text-[#142419]">Storage &amp; Disposal</dt>
                            <dd className="mt-0.5 text-[#3f5144]">
                              {chem.storage} {chem.disposal}
                            </dd>
                          </div>
                          <div className="sm:col-span-2">
                            <dt className="font-semibold text-[#142419]">
                              Label Restrictions &amp; Mixing Rules
                            </dt>
                            <dd className="mt-0.5 text-[#3f5144]">{chem.restrictions}</dd>
                          </div>
                        </dl>
                        <p className="text-xs text-[#5d6f62]">Source: {chem.source}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Warnings & Expert Referral */}
              <div className="space-y-3 pt-2 border-t border-[#edf2ea]">
                {advisoryResult.warnings.length > 0 && (
                  <div className="p-4 rounded-xl bg-red-50/80 border border-red-200 space-y-1.5">
                    <h3 className="text-xs font-semibold text-red-900">
                      {uiLang === 'kn' ? 'ಸುರಕ್ಷತಾ ಎಚ್ಚರಿಕೆಗಳು' : 'Safety Warnings'}
                    </h3>
                    <ul className="space-y-1 text-xs text-red-800 list-disc pl-4">
                      {advisoryResult.warnings.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="p-4 rounded-xl bg-[#f4f7f2] border border-[#dce5d8] text-xs text-[#2c3f31] space-y-1">
                  <p className="font-semibold text-[#14432a]">
                    {uiLang === 'kn' ? 'ತಜ್ಞರ ಶಿಫಾರಸು ಮತ್ತು ಮೂಲಗಳು' : 'Expert Referral & Sources'}
                  </p>
                  <p>{advisoryResult.expert_referral}</p>
                  <p className="text-[#4a5b4f]">
                    {t.kvkLabel}: {selectedDistrict.kvkName}
                  </p>
                  {advisoryResult.sources_used.length > 0 && (
                    <p className="text-[#5d6f62] pt-1">
                      Reviewed sources: {advisoryResult.sources_used.join(' · ')}
                    </p>
                  )}
                </div>
              </div>
            </article>
          ) : (
            <section className="bg-white border border-[#dce5d8] rounded-2xl p-8 sm:p-10 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-[#edf5eb] flex items-center justify-center mx-auto">
                <Sprout className="w-7 h-7 text-[#1f6b3f]" aria-hidden="true" />
              </div>
              <h3 className="font-display text-2xl font-semibold text-[#142419]">
                {t.emptyTitle}
              </h3>
              <p className="text-sm text-[#4a5b4f] max-w-md mx-auto leading-relaxed">
                {t.emptyBody}
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-medium text-[#1f4d32]">
                <span>{t.emptyStep1}</span>
                <span aria-hidden="true">·</span>
                <span>{t.emptyStep2}</span>
                <span aria-hidden="true">·</span>
                <span>{t.emptyStep3}</span>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
