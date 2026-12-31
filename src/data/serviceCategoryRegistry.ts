import type { ServiceCategoryKey } from '../types';
import type { ServiceCategorySlug } from './serviceCategoryTypes';

export interface ServiceCategoryIdentity {
  key: ServiceCategoryKey;
  titleAr: string;
  titleEn: string;
}

/** Stable category identity used by routing, SEO metadata, and content parity tests. */
export const SERVICE_CATEGORY_REGISTRY: Record<ServiceCategorySlug, ServiceCategoryIdentity> = {
  'sedan-comfort': { key: 'sedan_comfort', titleAr: 'سيدان مريحة', titleEn: 'Comfort Sedan' },
  premium: { key: 'suv_premium', titleAr: 'بريميوم', titleEn: 'Premium' },
  'mini-van': { key: 'mini_van', titleAr: 'ميني فان', titleEn: 'Mini Van' },
  'mini-van-premium': { key: 'mini_van_premium', titleAr: 'ميني فان فخمة', titleEn: 'Premium Mini Van' },
  van: { key: 'van', titleAr: 'فان', titleEn: 'Van' },
};

export const ALL_SERVICE_SLUGS = Object.keys(SERVICE_CATEGORY_REGISTRY) as ServiceCategorySlug[];

export const CATEGORY_KEY_TO_SLUG: Record<ServiceCategoryKey, ServiceCategorySlug> = Object.fromEntries(
  ALL_SERVICE_SLUGS.map((slug) => [SERVICE_CATEGORY_REGISTRY[slug].key, slug])
) as Record<ServiceCategoryKey, ServiceCategorySlug>;
