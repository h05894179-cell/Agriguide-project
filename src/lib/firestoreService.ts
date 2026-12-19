import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  REVIEWED_APPROVED_PRODUCTS,
  REVIEWED_KNOWLEDGE_ARTICLES,
  REVIEWED_KNOWLEDGE_VERSION,
} from '../data/reviewedCatalog';
import { sanitizeId, validateSoilInput } from './validation';
import type {
  AdvisoryRecord,
  ApprovedProduct,
  CropRecord,
  KnowledgeArticle,
  ObservationRecord,
  ReviewerStatus,
  SoilReport,
  UserProfile,
} from '../types/krishi';

const BOOTSTRAP_REVIEWER_EMAIL = 'h05894179@gmail.com';

export async function checkIsReviewer(uid: string, email: string | null | undefined): Promise<boolean> {
  if (email && email.toLowerCase() === BOOTSTRAP_REVIEWER_EMAIL) {
    return true;
  }
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    // Non-admins receive permission denied or missing doc; treat as standard farmer role
    return false;
  }
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfile(
  uid: string,
  profile: Omit<UserProfile, 'uid' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const existing = await getDoc(ref);
    const payload = {
      uid,
      displayName: profile.displayName.trim().slice(0, 120) || 'Farmer',
      country: profile.country.trim().slice(0, 80),
      state: profile.state.trim().slice(0, 80),
      preferredLanguage: profile.preferredLanguage.trim().slice(0, 40) || 'English',
      ...(profile.farmName ? { farmName: profile.farmName.trim().slice(0, 120) } : {}),
      ...(typeof profile.totalArea === 'number' && profile.totalArea >= 0
        ? { totalArea: profile.totalArea }
        : {}),
      ...(profile.areaUnit ? { areaUnit: profile.areaUnit } : {}),
      updatedAt: serverTimestamp(),
    };

    if (existing.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchSoilReports(uid: string): Promise<SoilReport[]> {
  const path = 'soilReports';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      orderBy('reportDate', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SoilReport, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSoilReport(
  uid: string,
  report: Omit<SoilReport, 'id' | 'userId' | 'createdAt'>
): Promise<string> {
  const check = validateSoilInput(report);
  if (!check.valid) {
    throw new Error(check.errors.join(' '));
  }
  const path = 'soilReports';
  try {
    const docPayload: Record<string, unknown> = {
      userId: uid,
      farmId: sanitizeId(report.farmId || 'primary_farm'),
      reportDate: report.reportDate.slice(0, 32),
      extractionConfidence: report.extractionConfidence,
      sourceType: report.sourceType,
      createdAt: serverTimestamp(),
    };
    if (typeof report.ph === 'number' && !Number.isNaN(report.ph)) docPayload.ph = report.ph;
    if (typeof report.organicCarbon === 'number' && !Number.isNaN(report.organicCarbon))
      docPayload.organicCarbon = report.organicCarbon;
    if (typeof report.nitrogen === 'number' && !Number.isNaN(report.nitrogen))
      docPayload.nitrogen = report.nitrogen;
    if (typeof report.phosphorus === 'number' && !Number.isNaN(report.phosphorus))
      docPayload.phosphorus = report.phosphorus;
    if (typeof report.potassium === 'number' && !Number.isNaN(report.potassium))
      docPayload.potassium = report.potassium;
    if (
      typeof report.electricalConductivity === 'number' &&
      !Number.isNaN(report.electricalConductivity)
    ) {
      docPayload.electricalConductivity = report.electricalConductivity;
    }
    if (report.micronutrients?.trim())
      docPayload.micronutrients = report.micronutrients.trim().slice(0, 400);
    if (report.units?.trim()) docPayload.units = report.units.trim().slice(0, 200);
    if (report.laboratoryName?.trim())
      docPayload.laboratoryName = report.laboratoryName.trim().slice(0, 160);
    if (report.unreadableFields && report.unreadableFields.length > 0) {
      docPayload.unreadableFields = report.unreadableFields.slice(0, 20).map((f) => f.slice(0, 64));
    }

    const ref = await addDoc(collection(db, path), docPayload);
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeSoilReport(id: string): Promise<void> {
  const path = `soilReports/${id}`;
  try {
    await deleteDoc(doc(db, 'soilReports', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchCropRecords(uid: string): Promise<CropRecord[]> {
  const path = 'cropRecords';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CropRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCropRecord(
  uid: string,
  crop: Omit<CropRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const path = 'cropRecords';
  try {
    const payload: Record<string, unknown> = {
      userId: uid,
      farmId: sanitizeId(crop.farmId || 'primary_farm'),
      cropName: crop.cropName.trim().slice(0, 100),
      season: crop.season,
      growthStage: crop.growthStage.trim().slice(0, 80),
      area: crop.area,
      areaUnit: crop.areaUnit,
      country: crop.country.trim().slice(0, 80),
      state: crop.state.trim().slice(0, 80),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (crop.variety?.trim()) payload.variety = crop.variety.trim().slice(0, 100);
    if (crop.sowingDate?.trim()) payload.sowingDate = crop.sowingDate.trim().slice(0, 32);

    const ref = await addDoc(collection(db, path), payload);
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeCropRecord(id: string): Promise<void> {
  const path = `cropRecords/${id}`;
  try {
    await deleteDoc(doc(db, 'cropRecords', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchObservations(uid: string): Promise<ObservationRecord[]> {
  const path = 'observations';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      orderBy('observedAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ObservationRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createObservation(
  uid: string,
  obs: Omit<ObservationRecord, 'id' | 'userId' | 'createdAt'>
): Promise<string> {
  const path = 'observations';
  try {
    const payload: Record<string, unknown> = {
      userId: uid,
      cropId: obs.cropId,
      symptom: obs.symptom.trim().slice(0, 600),
      severity: obs.severity,
      observedAt: obs.observedAt.slice(0, 32),
      confidence: obs.confidence,
      createdAt: serverTimestamp(),
    };
    if (obs.pestName?.trim()) payload.pestName = obs.pestName.trim().slice(0, 120);
    if (obs.photoUrl?.trim() && !obs.photoUrl.startsWith('data:')) {
      payload.photoUrl = obs.photoUrl.trim().slice(0, 500);
    }
    const ref = await addDoc(collection(db, path), payload);
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchAdvisories(uid: string, isReviewer: boolean): Promise<AdvisoryRecord[]> {
  const path = 'advisories';
  try {
    const q = isReviewer
      ? query(collection(db, path), orderBy('generatedAt', 'desc'), limit(50))
      : query(
          collection(db, path),
          where('userId', '==', uid),
          orderBy('generatedAt', 'desc'),
          limit(50)
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdvisoryRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createAdvisoryRecord(
  uid: string,
  record: Omit<AdvisoryRecord, 'id' | 'userId' | 'generatedAt' | 'updatedAt'>
): Promise<string> {
  const path = 'advisories';
  try {
    const payload = {
      userId: uid,
      country: record.country.trim().slice(0, 80),
      state: record.state.trim().slice(0, 80),
      cropName: record.cropName.trim().slice(0, 100),
      inputs: record.inputs,
      recommendations: record.recommendations,
      warnings: record.warnings.slice(0, 20).map((w) => w.slice(0, 500)),
      assumptions: record.assumptions.slice(0, 20).map((a) => a.slice(0, 500)),
      confidence: record.confidence,
      reviewedKnowledgeVersion: record.reviewedKnowledgeVersion || REVIEWED_KNOWLEDGE_VERSION,
      reviewerStatus: record.reviewerStatus,
      generatedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const ref = await addDoc(collection(db, path), payload);
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAdvisoryReview(
  advisoryId: string,
  reviewerStatus: ReviewerStatus,
  reviewerNotes?: string
): Promise<void> {
  const path = `advisories/${advisoryId}`;
  try {
    const payload: Record<string, unknown> = {
      reviewerStatus,
      updatedAt: serverTimestamp(),
    };
    if (reviewerNotes !== undefined) {
      payload.reviewerNotes = reviewerNotes.trim().slice(0, 600);
    }
    await updateDoc(doc(db, 'advisories', advisoryId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchKnowledgeArticles(isReviewer: boolean): Promise<KnowledgeArticle[]> {
  const path = 'knowledgeArticles';
  try {
    const q = isReviewer
      ? query(collection(db, path), limit(50))
      : query(collection(db, path), where('status', '==', 'reviewed'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<KnowledgeArticle, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertKnowledgeArticle(article: KnowledgeArticle): Promise<void> {
  const id = sanitizeId(article.id);
  const path = `knowledgeArticles/${id}`;
  try {
    const ref = doc(db, 'knowledgeArticles', id);
    const snap = await getDoc(ref);
    const payload = {
      topic: article.topic.trim().slice(0, 160),
      crop: article.crop.trim().slice(0, 100),
      language: article.language.trim().slice(0, 40),
      title: article.title.trim().slice(0, 180),
      content: article.content.trim().slice(0, 4000),
      sources: article.sources.trim().slice(0, 500),
      reviewedBy: article.reviewedBy.trim().slice(0, 160),
      reviewedAt: article.reviewedAt.trim().slice(0, 40),
      status: article.status,
      version: article.version.trim().slice(0, 40),
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchApprovedProducts(isReviewer: boolean): Promise<ApprovedProduct[]> {
  const path = 'approvedProducts';
  try {
    const q = isReviewer
      ? query(collection(db, path), limit(50))
      : query(collection(db, path), where('status', '==', 'reviewed'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ApprovedProduct, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertApprovedProduct(product: ApprovedProduct): Promise<void> {
  const id = sanitizeId(product.id);
  const path = `approvedProducts/${id}`;
  try {
    const ref = doc(db, 'approvedProducts', id);
    const snap = await getDoc(ref);
    const payload: Record<string, unknown> = {
      activeIngredient: product.activeIngredient.trim().slice(0, 140),
      targetPest: product.targetPest.trim().slice(0, 140),
      crop: product.crop.trim().slice(0, 100),
      country: product.country.trim().slice(0, 80),
      state: product.state.trim().slice(0, 80),
      formulation: product.formulation.trim().slice(0, 100),
      labelDose: product.labelDose.trim().slice(0, 80),
      unit: product.unit.trim().slice(0, 60),
      ppe: product.ppe.trim().slice(0, 400),
      firstAid: product.firstAid.trim().slice(0, 500),
      preHarvestInterval: product.preHarvestInterval.trim().slice(0, 100),
      restrictions: product.restrictions.trim().slice(0, 500),
      source: product.source.trim().slice(0, 300),
      reviewedAt: product.reviewedAt.trim().slice(0, 40),
      status: product.status,
      updatedAt: serverTimestamp(),
    };
    if (product.growthStage?.trim()) payload.growthStage = product.growthStage.trim().slice(0, 80);
    if (product.reentryPrecautions?.trim())
      payload.reentryPrecautions = product.reentryPrecautions.trim().slice(0, 400);
    if (product.storage?.trim()) payload.storage = product.storage.trim().slice(0, 300);
    if (product.disposal?.trim()) payload.disposal = product.disposal.trim().slice(0, 300);

    if (snap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedReviewedCatalogToFirestore(): Promise<void> {
  const path = 'knowledgeArticles+approvedProducts';
  try {
    const batch = writeBatch(db);
    for (const article of REVIEWED_KNOWLEDGE_ARTICLES) {
      const ref = doc(db, 'knowledgeArticles', sanitizeId(article.id));
      batch.set(ref, {
        topic: article.topic,
        crop: article.crop,
        language: article.language,
        title: article.title,
        content: article.content,
        sources: article.sources,
        reviewedBy: article.reviewedBy,
        reviewedAt: article.reviewedAt,
        status: article.status,
        version: article.version,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const product of REVIEWED_APPROVED_PRODUCTS) {
      const ref = doc(db, 'approvedProducts', sanitizeId(product.id));
      batch.set(ref, {
        activeIngredient: product.activeIngredient,
        targetPest: product.targetPest,
        crop: product.crop,
        country: product.country,
        state: product.state,
        growthStage: product.growthStage ?? '',
        formulation: product.formulation,
        labelDose: product.labelDose,
        unit: product.unit,
        ppe: product.ppe,
        reentryPrecautions: product.reentryPrecautions ?? '',
        firstAid: product.firstAid,
        storage: product.storage ?? '',
        disposal: product.disposal ?? '',
        preHarvestInterval: product.preHarvestInterval,
        restrictions: product.restrictions,
        source: product.source,
        reviewedAt: product.reviewedAt,
        status: product.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
