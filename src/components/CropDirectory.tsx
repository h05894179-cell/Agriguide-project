import React, { useMemo, useState } from 'react';
import { ArrowRight, Leaf, MapPin, Search } from 'lucide-react';
import {
  KARNATAKA_CROPS,
  type CropCategory,
  type KarnatakaCropProfile,
  type KarnatakaDistrictInfo,
} from '../data/karnatakaData';
import { CropVisual } from './CropVisual';
import { UI_STRINGS, type UiLang } from '../lib/i18n';

interface CropDirectoryProps {
  uiLang: UiLang;
  selectedDistrict: KarnatakaDistrictInfo;
  activeCropName: string;
  onStartCropAdvisory: (crop: KarnatakaCropProfile) => void;
}

export const CropDirectory: React.FC<CropDirectoryProps> = ({
  uiLang,
  selectedDistrict,
  activeCropName,
  onStartCropAdvisory,
}) => {
  const t = UI_STRINGS[uiLang];
  const [category, setCategory] = useState<CropCategory>('all');
  const [query, setQuery] = useState('');

  const categories: Array<{ id: CropCategory; label: string }> = [
    { id: 'all', label: t.catAll },
    { id: 'millets', label: t.catMillets },
    { id: 'cereals', label: t.catCereals },
    { id: 'commercial', label: t.catCommercial },
    { id: 'vegetables', label: t.catVegetables },
    { id: 'plantation', label: t.catPlantation },
  ];

  const filteredCrops = useMemo(() => {
    const q = query.trim().toLowerCase();
    return KARNATAKA_CROPS.filter((crop) => {
      const catOk = category === 'all' || crop.category === category;
      if (!catOk) return false;
      if (!q) return true;
      return (
        crop.nameEn.toLowerCase().includes(q) ||
        crop.nameKn.toLowerCase().includes(q) ||
        crop.regionsEn.toLowerCase().includes(q) ||
        crop.commonPestsEn.toLowerCase().includes(q)
      );
    }).sort((a, b) => {
      const aMatch = selectedDistrict.primaryCropIds.includes(a.id) ? 1 : 0;
      const bMatch = selectedDistrict.primaryCropIds.includes(b.id) ? 1 : 0;
      return bMatch - aMatch;
    });
  }, [category, query, selectedDistrict]);

  return (
    <section
      id="karnataka-crops-section"
      className="space-y-6 scroll-mt-20"
      aria-labelledby="crops-heading"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h2 id="crops-heading" className="font-display text-2xl sm:text-3xl font-semibold text-[#142419]">
            {t.cropsSectionTitle}
          </h2>
          <p className="mt-1.5 text-sm text-[#4a5b4f] leading-relaxed">{t.cropsSectionSub}</p>
        </div>

        <div className="relative w-full lg:w-72 shrink-0">
          <Search
            className="w-4 h-4 text-[#5b7161] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchCropsPlaceholder}
            aria-label={t.searchCropsPlaceholder}
            className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-[#d6e0d2] rounded-xl text-[#142419] placeholder:text-[#75877a] focus:border-[#1f6b3f]"
          />
        </div>
      </div>

      {/* Category Filter Tabs (interactive buttons) */}
      <div
        className="flex items-center gap-1.5 p-1 bg-[#e8efe4] rounded-xl overflow-x-auto max-w-full"
        role="tablist"
        aria-label="Filter Karnataka crops by category"
      >
        {categories.map((cat) => {
          const isActive = category === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setCategory(cat.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-white text-[#14432a] shadow-sm'
                  : 'text-[#3f5445] hover:text-[#142419] hover:bg-white/50'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {filteredCrops.length === 0 ? (
        <div className="bg-white border border-[#dce5d8] rounded-2xl p-8 text-center space-y-2">
          <p className="text-sm font-medium text-[#142419]">
            {uiLang === 'kn' ? 'ಯಾವುದೇ ಬೆಳೆ ಕಂಡುಬಂದಿಲ್ಲ' : 'No matching crops found'}
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('all');
            }}
            className="text-xs font-medium text-[#1f6b3f] hover:underline cursor-pointer"
          >
            {uiLang === 'kn' ? 'ಎಲ್ಲಾ ಬೆಳೆಗಳನ್ನು ತೋರಿಸಿ' : 'Show all 16 Karnataka crops'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {filteredCrops.map((crop) => {
            const isDistrictKey = selectedDistrict.primaryCropIds.includes(crop.id);
            const isSelected = activeCropName.toLowerCase() === crop.catalogCropName.toLowerCase();

            return (
              <article
                key={crop.id}
                className={`group bg-white rounded-2xl border overflow-hidden flex flex-col crop-card-hover ${
                  isSelected
                    ? 'border-[#1f6b3f] ring-1 ring-[#1f6b3f]/30'
                    : 'border-[#dce5d8]'
                }`}
              >
                <CropVisual crop={crop} className="aspect-[4/3] w-full shrink-0" />

                <div className="p-4 flex-1 flex flex-col gap-3">
                  <div>
                    {isDistrictKey && (
                      <p className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1f6b3f] mb-1">
                        <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>
                          {t.districtMatchLabel} ·{' '}
                          {uiLang === 'kn' ? selectedDistrict.nameKn : selectedDistrict.nameEn}
                        </span>
                      </p>
                    )}
                    <h3 className="font-display text-lg font-semibold text-[#142419] leading-snug">
                      {uiLang === 'kn' ? crop.nameKn : crop.nameEn}
                    </h3>
                    <p className="text-xs text-[#5d6f62] mt-0.5">
                      {uiLang === 'kn' ? crop.nameEn : crop.nameKn}
                    </p>
                  </div>

                  <p className="text-xs text-[#3f5144] leading-relaxed">
                    {uiLang === 'kn' ? crop.descriptionKn : crop.descriptionEn}
                  </p>

                  <dl className="space-y-1.5 text-[11px] text-[#45564a] pt-2 border-t border-[#eef2eb]">
                    <div>
                      <dt className="inline font-semibold text-[#1f3425]">{t.regionsLabel}: </dt>
                      <dd className="inline">{uiLang === 'kn' ? crop.regionsKn : crop.regionsEn}</dd>
                    </div>
                    <div>
                      <dt className="inline font-semibold text-[#1f3425]">{t.pestsLabel}: </dt>
                      <dd className="inline">{uiLang === 'kn' ? crop.commonPestsKn : crop.commonPestsEn}</dd>
                    </div>
                    <div>
                      <dt className="inline font-semibold text-[#1f3425]">{t.stagesLabel}: </dt>
                      <dd className="inline">{crop.recommendedStages.join(', ')}</dd>
                    </div>
                    <div className="pt-1 flex items-start gap-1.5 text-[#14432a]">
                      <Leaf className="w-3.5 h-3.5 text-[#1f6b3f] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{uiLang === 'kn' ? crop.organicPracticesKn : crop.organicPracticesEn}</span>
                    </div>
                  </dl>

                  <div className="mt-auto pt-3">
                    <button
                      type="button"
                      onClick={() => onStartCropAdvisory(crop)}
                      className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#14432a] text-white hover:bg-[#0d2b1a]'
                          : 'bg-[#edf4ea] text-[#14432a] hover:bg-[#1f6b3f] hover:text-white'
                      }`}
                    >
                      <span>{t.startAdvisoryBtn}</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
