import type {
  ApprovedProduct,
  ConfidenceLevel,
  KnowledgeArticle,
  ObservationRecord,
  SoilReport,
} from '../types/krishi';

export interface SoilValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  missingFields: string[];
  interpretationSummary: string;
}

export const BLUEPRINT_LIMITS = {
  displayNameMax: 120,
  countryMax: 80,
  stateMax: 80,
  cropNameMax: 100,
  varietyMax: 100,
  growthStageMax: 80,
  symptomMax: 600,
  pestNameMax: 120,
  laboratoryNameMax: 160,
  micronutrientsMax: 400,
  unitsMax: 200,
  idPattern: /^[a-zA-Z0-9_-]+$/,
} as const;

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned.length > 0 ? cleaned : 'default_farm';
}

export function validateSoilInput(soil: Partial<SoilReport> | null | undefined): SoilValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const missingFields: string[] = [];
  const notes: string[] = [];

  if (!soil) {
    return {
      valid: true,
      errors: [],
      warnings: ['No soil report provided. Soil nutrient and pH interpretation is limited.'],
      missingFields: ['soil_report', 'ph', 'organic_carbon', 'npk'],
      interpretationSummary: 'Soil report missing. Please upload or enter a recent lab soil report so pH and nutrient balance can be evaluated accurately.',
    };
  }

  if (soil.ph === undefined || soil.ph === null || Number.isNaN(soil.ph)) {
    missingFields.push('ph');
    warnings.push('Soil pH is missing; nutrient availability and amendment guidance are limited.');
    notes.push('pH: missing (interpretation limited)');
  } else if (typeof soil.ph !== 'number' || soil.ph < 0 || soil.ph > 14) {
    errors.push(`Impossible soil pH value (${soil.ph}). Soil pH must be between 0.0 and 14.0.`);
  } else if (soil.ph < 5.5) {
    notes.push(`pH ${soil.ph.toFixed(1)} (acidic — consider agricultural lime verification with local soil lab)`);
    if (soil.ph < 3.5) {
      warnings.push(`Extremely low pH (${soil.ph}) detected. Verify lab units before applying amendments.`);
    }
  } else if (soil.ph > 8.2) {
    notes.push(`pH ${soil.ph.toFixed(1)} (alkaline — micronutrient lockup risk; consider gypsum/organic matter review)`);
    if (soil.ph > 10.0) {
      warnings.push(`Extremely high pH (${soil.ph}) detected. Verify lab sample accuracy with an agronomist.`);
    }
  } else {
    notes.push(`pH ${soil.ph.toFixed(1)} (near-neutral to optimal range for most crops)`);
  }

  const numericChecks: Array<[keyof SoilReport, string, number]> = [
    ['organicCarbon', 'Organic Carbon', 100],
    ['nitrogen', 'Nitrogen (N)', 50000],
    ['phosphorus', 'Phosphorus (P)', 50000],
    ['potassium', 'Potassium (K)', 50000],
    ['electricalConductivity', 'Electrical Conductivity (EC)', 100],
  ];

  for (const [key, label, maxVal] of numericChecks) {
    const val = soil[key];
    if (val === undefined || val === null) {
      missingFields.push(String(key));
      continue;
    }
    if (typeof val !== 'number' || Number.isNaN(val) || val < 0 || val > maxVal) {
      errors.push(`${label} value (${String(val)}) is out of valid physical bounds (0 to ${maxVal}).`);
    } else {
      if (key === 'organicCarbon') {
        notes.push(
          val < 0.5
            ? `Organic Carbon ${val}% (low — compost/green manure recommended)`
            : `Organic Carbon ${val}% (adequate to rich)`
        );
      }
      if (key === 'electricalConductivity' && val > 2.0) {
        warnings.push(`Elevated soil salinity (EC ${val} dS/m). Prioritize leaching and salt-tolerant organic practices.`);
      }
    }
  }

  if (soil.extractionConfidence === 'low') {
    warnings.push('Soil report extraction confidence is low. Farmer or agricultural officer confirmation is required before acting on extracted numbers.');
  }

  if (soil.unreadableFields && soil.unreadableFields.length > 0) {
    warnings.push(`Unreadable soil report fields flagged: ${soil.unreadableFields.join(', ')}.`);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    missingFields,
    interpretationSummary: notes.length > 0
      ? notes.join('; ') + '.'
      : 'Soil report lacks core numeric metrics; interpretation is limited.',
  };
}

export interface ProductFilterInput {
  products: ApprovedProduct[];
  cropName: string;
  country: string;
  state: string;
  growthStage?: string;
  pestName?: string;
  symptom?: string;
  severity?: ObservationRecord['severity'];
}

export interface ProductFilterResult {
  approvedMatches: ApprovedProduct[];
  excludedReasons: Array<{ productId: string; activeIngredient: string; reason: string }>;
  blockedBySafetyGate: string | null;
}

function norm(val: string | undefined | null): string {
  return (val ?? '').trim().toLowerCase();
}

export function filterSafeApprovedProducts(input: ProductFilterInput): ProductFilterResult {
  const excludedReasons: Array<{ productId: string; activeIngredient: string; reason: string }> = [];
  const cropNorm = norm(input.cropName);
  const countryNorm = norm(input.country);
  const stateNorm = norm(input.state);
  const pestNorm = norm(input.pestName);
  const symptomNorm = norm(input.symptom);

  // Rule 3: No pest observation -> prevention & monitoring only, zero chemical options
  const hasObservation =
    input.severity !== 'none' &&
    (pestNorm.length > 0 || (symptomNorm.length > 0 && symptomNorm !== 'none' && symptomNorm !== 'no symptoms'));

  if (!hasObservation) {
    return {
      approvedMatches: [],
      excludedReasons,
      blockedBySafetyGate: 'No active pest or disease observation reported — chemical options suppressed in favor of prevention and monitoring.',
    };
  }

  // Rule 4: Unknown crop or missing country/state -> zero chemical recommendation
  if (!cropNorm || cropNorm === 'unknown' || !countryNorm || !stateNorm || countryNorm === 'unknown' || stateNorm === 'unknown') {
    return {
      approvedMatches: [],
      excludedReasons,
      blockedBySafetyGate: 'Crop or country/state location is missing or unknown — chemical recommendations are withheld because pesticide labels are location-specific.',
    };
  }

  const approvedMatches: ApprovedProduct[] = [];

  for (const prod of input.products) {
    // Rule: Never recommend banned, suspended, or unreviewed products
    if (prod.status !== 'reviewed') {
      excludedReasons.push({
        productId: prod.id,
        activeIngredient: prod.activeIngredient,
        reason: `Status is '${prod.status}' (only 'reviewed' records are eligible).`,
      });
      continue;
    }

    // Rule 5: Product record missing PPE or pre-harvest interval -> never display as approved option
    if (!prod.ppe?.trim() || !prod.preHarvestInterval?.trim() || !prod.firstAid?.trim() || !prod.labelDose?.trim()) {
      excludedReasons.push({
        productId: prod.id,
        activeIngredient: prod.activeIngredient,
        reason: 'Excluded by safety gate: missing mandatory PPE, pre-harvest interval (PHI), first aid, or label dose.',
      });
      continue;
    }

    // Country & State match
    const prodCountry = norm(prod.country);
    const prodState = norm(prod.state);
    const locationMatch =
      prodCountry === countryNorm &&
      (prodState === stateNorm || prodState === 'all states' || prodState === 'national');

    if (!locationMatch) {
      excludedReasons.push({
        productId: prod.id,
        activeIngredient: prod.activeIngredient,
        reason: `Registered for ${prod.state}, ${prod.country} (does not match ${input.state}, ${input.country}).`,
      });
      continue;
    }

    // Crop match (supports multi-crop lists like "Ragi, Paddy, Tomato" and parenthetical aliases like "Ragi (Finger Millet)")
    const prodCropTokens = norm(prod.crop)
      .split(/[,/]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    const cropBase = cropNorm.split('(')[0].trim();
    const cropMatch =
      prodCropTokens.includes('all crops') ||
      prodCropTokens.some(
        (tok) => tok === cropNorm || tok === cropBase || tok.includes(cropBase) || cropBase.includes(tok)
      );
    if (!cropMatch) {
      excludedReasons.push({
        productId: prod.id,
        activeIngredient: prod.activeIngredient,
        reason: `Label covers '${prod.crop}', not '${input.cropName}'.`,
      });
      continue;
    }

    // Target pest / symptom relevance
    const prodPest = norm(prod.targetPest);
    const pestMatch =
      (pestNorm.length > 0 && (prodPest.includes(pestNorm) || pestNorm.includes(prodPest))) ||
      (symptomNorm.length > 0 && prodPest.split(/[,\s/]+/).some((tok) => tok.length > 3 && symptomNorm.includes(tok)));

    if (!pestMatch) {
      excludedReasons.push({
        productId: prod.id,
        activeIngredient: prod.activeIngredient,
        reason: `Target pest '${prod.targetPest}' does not match observed pest/symptom.`,
      });
      continue;
    }

    // Growth stage check if product restricts growth stage
    const prodStage = norm(prod.growthStage);
    const inputStage = norm(input.growthStage);
    if (prodStage && prodStage !== 'all stages' && inputStage && !prodStage.includes(inputStage) && !inputStage.includes(prodStage)) {
      excludedReasons.push({
        productId: prod.id,
        activeIngredient: prod.activeIngredient,
        reason: `Approved for growth stage '${prod.growthStage}', not '${input.growthStage}'.`,
      });
      continue;
    }

    approvedMatches.push(prod);
  }

  return {
    approvedMatches,
    excludedReasons,
    blockedBySafetyGate:
      approvedMatches.length === 0
        ? 'No reviewed product record matched crop, state/country registration, target pest, growth stage, and complete PPE/PHI safety fields.'
        : null,
  };
}

export function retrieveRelevantArticles(
  articles: KnowledgeArticle[],
  cropName: string,
  language: string
): KnowledgeArticle[] {
  const cropNorm = norm(cropName);
  const cropBase = cropNorm.split('(')[0].trim();
  const langNorm = norm(language);
  const reviewed = articles.filter((a) => a.status === 'reviewed');

  const scored = reviewed.map((a) => {
    let score = 0;
    const aCropTokens = norm(a.crop)
      .split(/[,/]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    const aLang = norm(a.language);
    if (
      cropBase &&
      aCropTokens.some((tok) => tok === cropNorm || tok === cropBase || tok.includes(cropBase) || cropBase.includes(tok))
    ) {
      score += 3;
    } else if (aCropTokens.includes('all crops') || aCropTokens.includes('general')) {
      score += 1;
    }
    if (langNorm && aLang === langNorm) score += 2;
    return { article: a, score };
  });

  return scored
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((item) => item.article);
}

export function computeOverallConfidence(params: {
  soilValid: SoilValidationResult;
  soilConfidence?: string;
  obsConfidence?: ConfidenceLevel;
  unknownCropOrLocation: boolean;
}): ConfidenceLevel {
  if (
    params.unknownCropOrLocation ||
    params.soilConfidence === 'low' ||
    params.obsConfidence === 'low'
  ) {
    return 'low';
  }
  if (
    params.soilValid.missingFields.length > 2 ||
    params.soilConfidence === 'medium' ||
    params.obsConfidence === 'medium'
  ) {
    return 'medium';
  }
  return 'high';
}
