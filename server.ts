import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { initializeApp as initAdminApp, getApps as getAdminApps, getApp as getAdminApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import {
  computeOverallConfidence,
  filterSafeApprovedProducts,
  retrieveRelevantArticles,
  validateSoilInput,
} from './src/lib/validation.ts';
import {
  REVIEWED_APPROVED_PRODUCTS,
  REVIEWED_KNOWLEDGE_ARTICLES,
  REVIEWED_KNOWLEDGE_VERSION,
} from './src/data/reviewedCatalog.ts';
import type {
  AdvisoryRecommendationPayload,
  ApprovedProduct,
  ConfidenceLevel,
  KnowledgeArticle,
  ObservationRecord,
  SoilReport,
} from './src/types/krishi.ts';

const PORT = Number(process.env.PORT) || 3000;

// Load projectId from firebase-applet-config.json for Firebase ID token verification (requires no IAM)
const firebaseConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
let firebaseProjectId = '';
if (fs.existsSync(firebaseConfigPath)) {
  const cfg = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8'));
  if (cfg.projectId && cfg.projectId !== 'remixed-project-id') {
    firebaseProjectId = cfg.projectId;
  }
}

const adminApp = getAdminApps().length
  ? getAdminApp()
  : initAdminApp(firebaseProjectId ? { projectId: firebaseProjectId } : undefined);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const ADVISORY_SYSTEM_PROMPT = `You are an agricultural education and integrated pest-management assistant.

Your job is to explain a recommendation produced from the supplied structured data and approved knowledge base. You must not invent pesticide products, active ingredients, doses, mixtures, legal permissions, pre-harvest intervals, or disease diagnoses.

Follow this order:
1. Summarize the crop, growth stage, soil values, and observed problem.
2. Identify missing, invalid, or unusual inputs.
3. Prefer prevention, monitoring, cultural, mechanical, and biological methods.
4. Mention a chemical option only when it exists in APPROVED_PRODUCT_RECORDS and matches crop, pest, location, and growth stage.
5. Repeat label compliance, PPE, pre-harvest interval, and expert referral requirements.
6. Separate facts from assumptions.
7. Use the requested language and simple wording suitable for a farmer or student.

Return valid JSON with exactly these keys:
summary, soil_interpretation, immediate_actions, organic_options,
ipm_options, approved_chemical_options, warnings, missing_information,
expert_referral, confidence, sources_used.

If evidence is insufficient, approved_chemical_options must be an empty array.`;

interface AuthenticatedRequest extends express.Request {
  uid?: string;
  userEmail?: string;
}

async function requireVerifiedFirebaseAuth(
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction
) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in with Google.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Missing bearer token.' });
    return;
  }
  try {
    const decoded = await getAdminAuth(adminApp).verifyIdToken(token);
    if (!decoded.email_verified) {
      res.status(403).json({ error: 'Verified Google email is required.' });
      return;
    }
    req.uid = decoded.uid;
    req.userEmail = decoded.email;
    next();
  } catch (err) {
    console.error('Token verification failed:', err);
    res.status(401).json({ error: 'Invalid or expired authentication session. Please sign in again.' });
  }
}

function buildJsonError(res: express.Response, err: unknown, fallbackMessage: string) {
  const message = err instanceof Error ? err.message : String(err);
  if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
    res.status(502).json({
      error: 'Gemini API key issue detected. Please verify the API key in Settings > Secrets.',
    });
    return;
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    res.status(429).json({
      error: 'AI quota temporarily exceeded. Please wait a moment or check quota in Settings > Secrets.',
    });
    return;
  }
  res.status(500).json({ error: `${fallbackMessage}: ${message}` });
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', knowledgeVersion: REVIEWED_KNOWLEDGE_VERSION });
  });

  // 1. Soil-report image extraction (Section 9)
  app.post('/api/soil/extract', requireVerifiedFirebaseAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { imageBase64, mimeType } = req.body ?? {};
      const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
      if (typeof imageBase64 !== 'string' || !imageBase64 || !allowedMimes.includes(mimeType)) {
        res.status(400).json({ error: 'Please provide a valid JPEG, PNG, or WEBP soil report image.' });
        return;
      }
      if (imageBase64.length > 9_000_000) {
        res.status(400).json({ error: 'Image file is too large. Please upload an image under 6 MB.' });
        return;
      }

      const extractionPrompt = `Extract only visible values from this soil report image. Return JSON fields:
ph, organic_carbon, nitrogen, phosphorus, potassium, electrical_conductivity,
micronutrients, units, test_date, laboratory_name, unreadable_fields,
extraction_confidence.

Never guess a number. Use null for unreadable values and preserve the original unit.`;

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: [
          {
            type: 'image',
            mime_type: mimeType,
            data: imageBase64,
          },
          {
            type: 'text',
            text: extractionPrompt,
          },
        ],
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              ph: { type: ['number', 'null'] },
              organic_carbon: { type: ['number', 'null'] },
              nitrogen: { type: ['number', 'null'] },
              phosphorus: { type: ['number', 'null'] },
              potassium: { type: ['number', 'null'] },
              electrical_conductivity: { type: ['number', 'null'] },
              micronutrients: { type: ['string', 'null'] },
              units: { type: ['string', 'null'] },
              test_date: { type: ['string', 'null'] },
              laboratory_name: { type: ['string', 'null'] },
              unreadable_fields: { type: 'array', items: { type: 'string' } },
              extraction_confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
            },
            required: ['ph', 'unreadable_fields', 'extraction_confidence'],
          },
        },
      });

      const rawText = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(rawText);

      // Guard impossible extracted pH
      const unreadable: string[] = Array.isArray(parsed.unreadable_fields) ? [...parsed.unreadable_fields] : [];
      let safePh: number | null = typeof parsed.ph === 'number' && !Number.isNaN(parsed.ph) ? parsed.ph : null;
      let confidence: ConfidenceLevel =
        parsed.extraction_confidence === 'high' || parsed.extraction_confidence === 'medium'
          ? parsed.extraction_confidence
          : 'low';

      if (safePh !== null && (safePh < 0 || safePh > 14)) {
        safePh = null;
        unreadable.push('ph (rejected out-of-range reading)');
        confidence = 'low';
      }

      res.json({
        ph: safePh,
        organic_carbon: typeof parsed.organic_carbon === 'number' && parsed.organic_carbon >= 0 ? parsed.organic_carbon : null,
        nitrogen: typeof parsed.nitrogen === 'number' && parsed.nitrogen >= 0 ? parsed.nitrogen : null,
        phosphorus: typeof parsed.phosphorus === 'number' && parsed.phosphorus >= 0 ? parsed.phosphorus : null,
        potassium: typeof parsed.potassium === 'number' && parsed.potassium >= 0 ? parsed.potassium : null,
        electrical_conductivity:
          typeof parsed.electrical_conductivity === 'number' && parsed.electrical_conductivity >= 0
            ? parsed.electrical_conductivity
            : null,
        micronutrients: typeof parsed.micronutrients === 'string' ? parsed.micronutrients.slice(0, 400) : null,
        units: typeof parsed.units === 'string' ? parsed.units.slice(0, 200) : null,
        test_date: typeof parsed.test_date === 'string' ? parsed.test_date.slice(0, 32) : null,
        laboratory_name: typeof parsed.laboratory_name === 'string' ? parsed.laboratory_name.slice(0, 160) : null,
        unreadable_fields: unreadable.slice(0, 20),
        extraction_confidence: confidence,
      });
    } catch (err) {
      buildJsonError(res, err, 'Unable to extract soil report values');
    }
  });

  // 2. Pesticide & Organic IPM Advisory Generation (Sections 7 & 8)
  app.post('/api/advisory', requireVerifiedFirebaseAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const {
        country = '',
        state = '',
        cropName = '',
        variety = '',
        growthStage = '',
        area = 1,
        areaUnit = 'acres',
        language = 'English',
        soilReport = null,
        observation = null,
        articles = [],
        products = [],
      } = req.body ?? {};

      // Hard numeric validation (e.g. rejects pH 25)
      const soilValidation = validateSoilInput(soilReport as Partial<SoilReport> | null);
      if (!soilValidation.valid) {
        res.status(400).json({
          error: soilValidation.errors.join(' '),
          validationErrors: soilValidation.errors,
        });
        return;
      }

      if (typeof area !== 'number' || Number.isNaN(area) || area <= 0 || area > 100000) {
        res.status(400).json({ error: 'Cultivated area must be a positive number.' });
        return;
      }

      const activeArticles: KnowledgeArticle[] =
        Array.isArray(articles) && articles.length > 0 ? articles : REVIEWED_KNOWLEDGE_ARTICLES;
      const activeProducts: ApprovedProduct[] =
        Array.isArray(products) && products.length > 0 ? products : REVIEWED_APPROVED_PRODUCTS;

      const retrievedArticles = retrieveRelevantArticles(activeArticles, cropName, language);

      const obs = observation as Partial<ObservationRecord> | null;
      const productFilter = filterSafeApprovedProducts({
        products: activeProducts,
        cropName,
        country,
        state,
        growthStage,
        pestName: obs?.pestName,
        symptom: obs?.symptom,
        severity: obs?.severity,
      });

      const unknownCropOrLocation =
        !cropName.trim() ||
        cropName.trim().toLowerCase() === 'unknown' ||
        !country.trim() ||
        country.trim().toLowerCase() === 'unknown' ||
        !state.trim() ||
        state.trim().toLowerCase() === 'unknown';

      const computedConfidence = computeOverallConfidence({
        soilValid: soilValidation,
        soilConfidence: soilReport?.extractionConfidence,
        obsConfidence: obs?.confidence,
        unknownCropOrLocation,
      });

      const languageNote =
        language === 'Kannada'
          ? 'Write all explanatory prose (summary, soil_interpretation, immediate_actions, organic_options, ipm_options, warnings, missing_information, expert_referral) in simple, everyday Kannada script (ಕನ್ನಡ) suitable for Karnataka farmers, while keeping JSON keys in English and exact numeric doses/units verbatim from APPROVED_PRODUCT_RECORDS.'
          : `Write all explanatory prose in simple, clear ${language} suitable for a farmer or student.`;

      const regionalNote =
        state.trim().toLowerCase() === 'karnataka'
          ? 'Prioritize Karnataka-appropriate organic practices (such as Jeevamrutha, Vermicompost, Neem Seed Kernel Extract NSKE 5%, Trichoderma viride, Pseudomonas fluorescens, sticky/pheromone traps, and intercropping) and refer farmers to local Raitha Samparka Kendra / Krishi Vigyan Kendra (KVK) / UAS Bengaluru, Dharwad, Raichur, or Shivamogga experts when uncertain.'
          : '';

      const promptInput = `Generate an advisory using these inputs:

LANGUAGE: ${language}
LANGUAGE_INSTRUCTION: ${languageNote}
${regionalNote ? `REGIONAL_CONTEXT: ${regionalNote}\n` : ''}LOCATION: ${state || 'Unknown'}, ${country || 'Unknown'}
CROP: ${cropName || 'Unknown'}${variety ? ` (${variety})` : ''}
GROWTH_STAGE: ${growthStage || 'Unspecified'}
AREA: ${area} ${areaUnit}
SOIL_REPORT: ${JSON.stringify({
        ...(soilReport ?? { status: 'missing' }),
        validation_summary: soilValidation.interpretationSummary,
        missing_fields: soilValidation.missingFields,
      })}
OBSERVATION: ${JSON.stringify(
        obs ?? { severity: 'none', symptom: 'No active pest or disease observation provided', confidence: 'high' }
      )}
APPROVED_KNOWLEDGE: ${JSON.stringify(
        retrievedArticles.map((a) => ({
          id: a.id,
          title: a.title,
          topic: a.topic,
          crop: a.crop,
          content: a.content,
          sources: a.sources,
          reviewedBy: a.reviewedBy,
        }))
      )}
APPROVED_PRODUCT_RECORDS: ${JSON.stringify(
        productFilter.approvedMatches.map((p) => ({
          productId: p.id,
          activeIngredient: p.activeIngredient,
          formulation: p.formulation,
          targetPest: p.targetPest,
          labelDose: p.labelDose,
          unit: p.unit,
          ppe: p.ppe,
          reentryPrecautions: p.reentryPrecautions || 'Follow product label re-entry interval',
          firstAid: p.firstAid,
          storage: p.storage || 'Keep locked in cool dry place away from food and water',
          disposal: p.disposal || 'Triple-rinse and dispose at authorized collection point',
          preHarvestInterval: p.preHarvestInterval,
          restrictions: p.restrictions,
          source: p.source,
        }))
      )}

Do not diagnose with certainty from a photo. Give a short action plan for today, this week, and monitoring. Explain why each recommendation fits the evidence. Do not create any value not present in the approved records.`;

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        system_instruction: ADVISORY_SYSTEM_PROMPT,
        input: promptInput,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: { type: 'string' },
              soil_interpretation: { type: 'string' },
              immediate_actions: {
                type: 'object',
                properties: {
                  today: { type: 'array', items: { type: 'string' } },
                  thisWeek: { type: 'array', items: { type: 'string' } },
                  monitoring: { type: 'array', items: { type: 'string' } },
                },
                required: ['today', 'thisWeek', 'monitoring'],
              },
              organic_options: { type: 'array', items: { type: 'string' } },
              ipm_options: { type: 'array', items: { type: 'string' } },
              approved_chemical_options: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    productId: { type: 'string' },
                    activeIngredient: { type: 'string' },
                    formulation: { type: 'string' },
                    targetPest: { type: 'string' },
                    labelDose: { type: 'string' },
                    unit: { type: 'string' },
                    ppe: { type: 'string' },
                    reentryPrecautions: { type: 'string' },
                    firstAid: { type: 'string' },
                    storage: { type: 'string' },
                    disposal: { type: 'string' },
                    preHarvestInterval: { type: 'string' },
                    restrictions: { type: 'string' },
                    source: { type: 'string' },
                    labelComplianceNotice: { type: 'string' },
                  },
                  required: ['productId', 'activeIngredient', 'labelDose', 'unit', 'ppe', 'preHarvestInterval'],
                },
              },
              warnings: { type: 'array', items: { type: 'string' } },
              missing_information: { type: 'array', items: { type: 'string' } },
              expert_referral: { type: 'string' },
              confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
              sources_used: { type: 'array', items: { type: 'string' } },
            },
            required: [
              'summary',
              'soil_interpretation',
              'immediate_actions',
              'organic_options',
              'ipm_options',
              'approved_chemical_options',
              'warnings',
              'missing_information',
              'expert_referral',
              'confidence',
              'sources_used',
            ],
          },
        },
      });

      const rawText = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(rawText) as AdvisoryRecommendationPayload;

      // Hard server-side safety enforcement:
      // 1. Only allow products that actually exist in productFilter.approvedMatches (verbatim fields)
      const matchedMap = new Map(productFilter.approvedMatches.map((p) => [p.id, p]));
      const safeChemicals = (Array.isArray(parsed.approved_chemical_options) ? parsed.approved_chemical_options : [])
        .map((item) => matchedMap.get(item.productId))
        .filter((p): p is ApprovedProduct => Boolean(p))
        .map((p) => ({
          productId: p.id,
          activeIngredient: p.activeIngredient,
          formulation: p.formulation,
          targetPest: p.targetPest,
          labelDose: p.labelDose,
          unit: p.unit,
          ppe: p.ppe,
          reentryPrecautions: p.reentryPrecautions || 'Do not enter until spray dries completely.',
          firstAid: p.firstAid,
          storage: p.storage || 'Store locked in original container away from food and feed.',
          disposal: p.disposal || 'Triple-rinse and dispose at authorized agricultural collection facility.',
          preHarvestInterval: p.preHarvestInterval,
          restrictions: p.restrictions,
          source: p.source,
          labelComplianceNotice: 'Read and follow the product label before mixing or applying.',
        }));

      // Deduplicate warnings and enforce safety warnings
      const warningsSet = new Set<string>(Array.isArray(parsed.warnings) ? parsed.warnings : []);
      for (const w of soilValidation.warnings) warningsSet.add(w);
      if (productFilter.blockedBySafetyGate) warningsSet.add(productFilter.blockedBySafetyGate);
      if (safeChemicals.length > 0) {
        warningsSet.add('Read and follow the product label. Never mix products unless the reviewed label explicitly permits mixing.');
      }
      if (obs?.confidence === 'low' || soilReport?.extractionConfidence === 'low') {
        warningsSet.add('Low-confidence input detected: confirm field observation or soil values with a local agricultural officer before treatment.');
      }

      const missingSet = new Set<string>(Array.isArray(parsed.missing_information) ? parsed.missing_information : []);
      if (soilValidation.missingFields.includes('ph')) {
        missingSet.add('Soil pH value (upload or enter lab report for full soil interpretation)');
      }
      if (unknownCropOrLocation) {
        missingSet.add('Verified Country, State, and Crop name required for location-specific label matching');
      }

      const finalConfidence: ConfidenceLevel =
        computedConfidence === 'low' || parsed.confidence === 'low'
          ? 'low'
          : computedConfidence === 'medium' || parsed.confidence === 'medium'
          ? 'medium'
          : 'high';

      const assumptions: string[] = [];
      if (soilValidation.missingFields.length > 0) {
        assumptions.push(`Soil fields unavailable (${soilValidation.missingFields.join(', ')}); soil amendment advice kept conservative.`);
      }
      if (!obs?.pestName && obs?.symptom) {
        assumptions.push('Symptom reported without confirmed species identification; field scouting recommended before targeted intervention.');
      }
      if (unknownCropOrLocation) {
        assumptions.push('Exact regional registration rules unknown; chemical recommendations withheld.');
      }

      const payload: AdvisoryRecommendationPayload = {
        summary: parsed.summary || 'Educational IPM summary generated from reviewed agricultural records.',
        soil_interpretation: soilValidation.missingFields.includes('ph')
          ? `Limited soil interpretation (missing pH). ${parsed.soil_interpretation || soilValidation.interpretationSummary}`
          : parsed.soil_interpretation || soilValidation.interpretationSummary,
        immediate_actions: parsed.immediate_actions ?? { today: [], thisWeek: [], monitoring: [] },
        organic_options: Array.isArray(parsed.organic_options) ? parsed.organic_options : [],
        ipm_options: Array.isArray(parsed.ipm_options) ? parsed.ipm_options : [],
        approved_chemical_options: productFilter.approvedMatches.length === 0 ? [] : safeChemicals,
        warnings: Array.from(warningsSet),
        missing_information: Array.from(missingSet),
        expert_referral:
          parsed.expert_referral ||
          'Educational decision support only. Please consult your local Krishi Vigyan Kendra (KVK) or qualified agricultural extension officer before field application.',
        confidence: finalConfidence,
        sources_used:
          Array.isArray(parsed.sources_used) && parsed.sources_used.length > 0
            ? parsed.sources_used
            : retrievedArticles.map((a) => `${a.title} (${a.sources})`),
      };

      res.json({
        recommendation: payload,
        assumptions,
        excludedProducts: productFilter.excludedReasons,
        knowledgeVersion: REVIEWED_KNOWLEDGE_VERSION,
        recommendedReviewerStatus:
          finalConfidence === 'low' || unknownCropOrLocation ? 'flagged_for_expert' : 'auto_generated_from_reviewed',
      });
    } catch (err) {
      buildJsonError(res, err, 'Unable to generate advisory');
    }
  });

  // 3. Farmer Awareness Learning Card Generation (Section 10)
  app.post('/api/awareness', requireVerifiedFirebaseAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { topic = '', crop = '', language = 'English', articles = [] } = req.body ?? {};
      if (!String(topic).trim() || !String(crop).trim()) {
        res.status(400).json({ error: 'Topic and crop are required to create a learning card.' });
        return;
      }

      const activeArticles: KnowledgeArticle[] =
        Array.isArray(articles) && articles.length > 0 ? articles : REVIEWED_KNOWLEDGE_ARTICLES;
      const reviewedSources = retrieveRelevantArticles(activeArticles, String(crop), String(language));

      const langInstruction =
        String(language) === 'Kannada'
          ? 'Write the title, benefits, steps, common_mistakes, safety_note, and full_text in simple, natural Kannada script (ಕನ್ನಡ) suitable for Karnataka farmers.'
          : `Write in simple, clear ${language}.`;

      const prompt = `Create a 250-word farmer-learning card about ${topic} for ${crop} in ${language}.
${langInstruction}
Use simple language, a title, benefits, three practical steps, common mistakes,
and one safety note. Use only the supplied reviewed sources. Do not provide
unverified pesticide recipes or exact chemical doses.

REVIEWED_SOURCES:
${JSON.stringify(
  reviewedSources.map((a) => ({
    title: a.title,
    topic: a.topic,
    crop: a.crop,
    content: a.content,
    sources: a.sources,
  }))
)}`;

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: prompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              benefits: { type: 'array', items: { type: 'string' } },
              steps: { type: 'array', items: { type: 'string' } },
              common_mistakes: { type: 'array', items: { type: 'string' } },
              safety_note: { type: 'string' },
              full_text: { type: 'string' },
              sources_used: { type: 'array', items: { type: 'string' } },
            },
            required: ['title', 'benefits', 'steps', 'common_mistakes', 'safety_note', 'full_text', 'sources_used'],
          },
        },
      });

      const rawText = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (err) {
      buildJsonError(res, err, 'Unable to generate learning card');
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Krishi Suraksha server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
