import { Service, Vehicle, PricingRule } from '../types';
import { OFFICIAL_ROUTE_PRICING, DAILY_RENTAL_PACKAGES } from '../lib/bookingEngine';

export const initialServices: Service[] = [
  {
    id: 'borg-el-arab-airport',
    titleAr: 'الانتقال من وإلى مطار برج العرب الدولي',
    titleEn: 'Borg El Arab Airport Transfers',
    descriptionAr: 'خدمة انتقال خاصة من نقطة إلى نقطة بين الإسكندرية ومطار برج العرب الدولي بأسعار ثابتة وواضحة.',
    descriptionEn: 'Private point-to-point pickup and drop-off service between Alexandria and Borg El Arab International Airport.',
    category: 'airport',
    basePrice: 850,
    imageUrl: '',
    popular: true
  },
  {
    id: 'cairo-airport',
    titleAr: 'انتقالات مطار القاهرة الدولي',
    titleEn: 'Cairo International Airport Transfers',
    descriptionAr: 'خدمة انتقال مباشرة بالاتجاهين بين الإسكندرية ومطار القاهرة الدولي بخصوصية كاملة وأسعار ثابتة.',
    descriptionEn: 'Direct private transfers between Alexandria and Cairo International Airport.',
    category: 'airport',
    basePrice: 1850,
    imageUrl: '',
    popular: true
  },
  {
    id: 'sphinx-airport',
    titleAr: 'انتقالات مطار سفنكس الدولي',
    titleEn: 'Sphinx International Airport Transfers',
    descriptionAr: 'رحلات مباشرة ومنظمة بالاتجاهين بين الإسكندرية ومطار سفنكس الدولي بأسعار ثابتة وواضحة.',
    descriptionEn: 'Organized direct transfers between Alexandria and Sphinx International Airport with fixed fares.',
    category: 'airport',
    basePrice: 1850,
    imageUrl: '',
    popular: true
  },
  {
    id: 'daily-rental-8h',
    titleAr: DAILY_RENTAL_PACKAGES[0].titleAr,
    titleEn: DAILY_RENTAL_PACKAGES[0].titleEn,
    descriptionAr: DAILY_RENTAL_PACKAGES[0].descriptionAr,
    descriptionEn: 'Daily private car rental inside Alexandria for up to 8 hours / 120 km.',
    category: 'daily_rental',
    basePrice: DAILY_RENTAL_PACKAGES[0].priceEgp,
    imageUrl: '',
    popular: true
  },
  {
    id: 'daily-rental-12h',
    titleAr: DAILY_RENTAL_PACKAGES[1].titleAr,
    titleEn: DAILY_RENTAL_PACKAGES[1].titleEn,
    descriptionAr: DAILY_RENTAL_PACKAGES[1].descriptionAr,
    descriptionEn: 'Daily private car rental inside Alexandria for up to 12 hours / 150 km.',
    category: 'daily_rental',
    basePrice: DAILY_RENTAL_PACKAGES[1].priceEgp,
    imageUrl: '',
    popular: true
  },
  {
    id: 'north-coast',
    titleAr: 'رحلات الساحل الشمالي والمدن الأخرى',
    titleEn: 'North Coast & Custom Intercity Trips',
    descriptionAr: 'تنقلات خاصة إلى الساحل الشمالي ومارينا والعلمين والمحافظات وفق عرض سعر خاص لكل مسار.',
    descriptionEn: 'Private transfers to North Coast, Marina, New Alamein, and other governorates with custom trip quotation.',
    category: 'tourism',
    basePrice: 0,
    imageUrl: '',
    popular: false
  }
];

export const initialVehicles: Vehicle[] = [
  {
    id: 'sedan-luxury',
    nameAr: 'سيدان مريحة (Comfort Sedan)',
    nameEn: 'Comfort Sedan',
    category: 'sedan',
    passengers: 3,
    luggage: 3,
    descriptionAr: 'خدمة انتقال خاصة للأفراد والرحلات الصغيرة، دون مشاركة السيارة مع ركاب آخرين.',
    descriptionEn: 'Comfortable practical sedan service for up to 3 passengers.',
    imageUrl: '',
    features: ['انتقال خاص دون مشاركة الركوب', 'حتى 3 أفراد', 'حتى 3 حقائب', 'مناسبة للرحلات الفردية والصغيرة']
  },
  {
    id: 'vip-suv',
    nameAr: 'SUV بريميوم (Premium SUV)',
    nameEn: 'Premium SUV',
    category: 'suv',
    passengers: 4,
    luggage: 4,
    descriptionAr: 'فئة بريميوم بمساحة أوسع من السيدان، مع مراجعة السعة وفق عدد الركاب والحقائب.',
    descriptionEn: 'Premium private transfer category with expanded space subject to passenger and luggage capacity review.',
    imageUrl: '',
    features: ['خيار بمساحة أوسع من السيدان', 'تخضع لمراجعة السعة', 'تحديد السيارة وفق التوافر', 'السعر وفق المسار وتفاصيل الرحلة']
  },
  {
    id: 'premium-minivan',
    nameAr: 'ميني فان بريميوم (Kia Carnival 2026)',
    nameEn: 'Premium Mini Van',
    category: 'van',
    passengers: 5,
    luggage: 1,
    descriptionAr: 'فئة Kia Carnival 2026؛ تناسب 3 أفراد مع 5 حقائب أو أقل، أو 5 أفراد مع حقيبة واحدة أو بدون.',
    descriptionEn: 'Kia Carnival 2026; fits up to 3 passengers with up to 5 bags, or up to 5 passengers with 1 bag or none.',
    imageUrl: '',
    features: ['3 أفراد مع 5 حقائب أو أقل', '5 أفراد مع حقيبة واحدة أو بدون', 'فئة ضيافة مستقلة', 'السعر بعد المراجعة']
  },
  {
    id: 'family-van',
    nameAr: 'ميني فان (Mitsubishi Xpander 2026)',
    nameEn: 'Mini Van',
    category: 'van',
    passengers: 5,
    luggage: 1,
    descriptionAr: 'فئة Mitsubishi Xpander 2026؛ تناسب 3 أفراد مع 5 حقائب أو أقل، أو 5 أفراد مع حقيبة واحدة أو بدون.',
    descriptionEn: 'Mitsubishi Xpander 2026; fits up to 3 passengers with up to 5 bags, or up to 5 passengers with 1 bag or none.',
    imageUrl: '',
    features: ['3 أفراد مع 5 حقائب أو أقل', '5 أفراد مع حقيبة واحدة أو بدون', 'فئة ميني فان مستقلة', 'السعر بعد المراجعة']
  }
];

export const initialPricingRules: PricingRule[] = OFFICIAL_ROUTE_PRICING;
