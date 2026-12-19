export type AreaUnit = 'acres' | 'hectares' | 'bigha';
export type SeasonType = 'Kharif' | 'Rabi' | 'Zaid' | 'Perennial' | 'Year-round';
export type SeverityLevel = 'none' | 'low' | 'moderate' | 'high';
export type ConfidenceLevel = 'high' | 'medium' | 'low';
export type ExtractionConfidence = 'high' | 'medium' | 'low' | 'manual';
export type ArticleStatus = 'draft' | 'reviewed' | 'archived';
export type ProductStatus = 'reviewed' | 'pending_review' | 'suspended' | 'banned';
export type ReviewerStatus = 'auto_generated_from_reviewed' | 'flagged_for_expert' | 'expert_verified';

export interface UserProfile {
  uid: string;
  displayName: string;
  country: string;
  state: string;
  preferredLanguage: string;
  farmName?: string;
  totalArea?: number;
  areaUnit?: AreaUnit;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SoilReport {
  id?: string;
  userId: string;
  farmId: string;
  reportDate: string;
  ph?: number | null;
  organicCarbon?: number | null;
  nitrogen?: number | null;
  phosphorus?: number | null;
  potassium?: number | null;
  electricalConductivity?: number | null;
  micronutrients?: string;
  units?: string;
  laboratoryName?: string;
  extractionConfidence: ExtractionConfidence;
  unreadableFields?: string[];
  sourceType: 'manual' | 'image_ocr';
  createdAt?: unknown;
}

export interface CropRecord {
  id?: string;
  userId: string;
  farmId: string;
  cropName: string;
  variety?: string;
  season: SeasonType;
  growthStage: string;
  sowingDate?: string;
  area: number;
  areaUnit: AreaUnit;
  country: string;
  state: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ObservationRecord {
  id?: string;
  userId: string;
  cropId: string;
  symptom: string;
  pestName?: string;
  severity: SeverityLevel;
  photoUrl?: string;
  observedAt: string;
  confidence: ConfidenceLevel;
  createdAt?: unknown;
}

export interface KnowledgeArticle {
  id: string;
  topic: string;
  crop: string;
  language: string;
  title: string;
  content: string;
  sources: string;
  reviewedBy: string;
  reviewedAt: string;
  status: ArticleStatus;
  version: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ApprovedProduct {
  id: string;
  activeIngredient: string;
  targetPest: string;
  crop: string;
  country: string;
  state: string;
  growthStage?: string;
  formulation: string;
  labelDose: string;
  unit: string;
  ppe: string;
  reentryPrecautions?: string;
  firstAid: string;
  storage?: string;
  disposal?: string;
  preHarvestInterval: string;
  restrictions: string;
  source: string;
  reviewedAt: string;
  status: ProductStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdvisoryChemicalOption {
  productId: string;
  activeIngredient: string;
  formulation: string;
  targetPest: string;
  labelDose: string;
  unit: string;
  ppe: string;
  reentryPrecautions: string;
  firstAid: string;
  storage: string;
  disposal: string;
  preHarvestInterval: string;
  restrictions: string;
  source: string;
  labelComplianceNotice: string;
}

export interface AdvisoryActionPlan {
  today: string[];
  thisWeek: string[];
  monitoring: string[];
}

export interface AdvisoryRecommendationPayload {
  summary: string;
  soil_interpretation: string;
  immediate_actions: AdvisoryActionPlan | string[];
  organic_options: string[];
  ipm_options: string[];
  approved_chemical_options: AdvisoryChemicalOption[];
  warnings: string[];
  missing_information: string[];
  expert_referral: string;
  confidence: ConfidenceLevel;
  sources_used: string[];
}

export interface AdvisoryRecord {
  id?: string;
  userId: string;
  country: string;
  state: string;
  cropName: string;
  inputs: {
    variety?: string;
    season?: string;
    growthStage: string;
    area: number;
    areaUnit: AreaUnit;
    language: string;
    soilReportSummary: Record<string, unknown>;
    observationSummary: Record<string, unknown>;
  };
  recommendations: AdvisoryRecommendationPayload;
  warnings: string[];
  assumptions: string[];
  confidence: ConfidenceLevel;
  generatedAt?: unknown;
  reviewedKnowledgeVersion: string;
  reviewerStatus: ReviewerStatus;
  reviewerNotes?: string;
  updatedAt?: unknown;
}

export interface SoilExtractionResult {
  ph: number | null;
  organic_carbon: number | null;
  nitrogen: number | null;
  phosphorus: number | null;
  potassium: number | null;
  electrical_conductivity: number | null;
  micronutrients: string | null;
  units: string | null;
  test_date: string | null;
  laboratory_name: string | null;
  unreadable_fields: string[];
  extraction_confidence: ConfidenceLevel;
}

export interface AwarenessCardResult {
  title: string;
  benefits: string[];
  steps: string[];
  common_mistakes: string[];
  safety_note: string;
  full_text: string;
  sources_used: string[];
}
