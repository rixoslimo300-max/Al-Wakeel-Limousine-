import { Service, Vehicle, PricingRule } from '../types';
import { OFFICIAL_ROUTE_PRICING, DAILY_RENTAL_PACKAGES } from '../lib/bookingEngine';
import { AIRPORT_ROUTE_FARES } from '../../shared/pricing-fares.js';

// The published airport fares live in shared/pricing-fares.js only; a service
// card reads the same figure the customer is quoted.
const airportFare = (routeId: string): number => {
  const fare = AIRPORT_ROUTE_FARES.find((candidate) => candidate.id === routeId);
  if (!fare || typeof fare.sedanPrice !== 'number') {
    throw new Error(`The shared fares are missing ${routeId}.`);
  }
  return fare.sedanPrice;
};

export const initialServices: Service[] = [
  {
    id: 'borg-el-arab-airport',
    titleAr: 'الانتقال من وإلى مطار الإسكندرية الدولي',
    titleEn: 'Borg El Arab Airport Transfers',
    descriptionAr: 'خدمة انتقال خاصة من نقطة إلى نقطة بين الإسكندرية ومطار الإسكندرية الدولي بأسعار ثابتة وواضحة.',
    descriptionEn: 'Private point-to-point pickup and drop-off service between Alexandria and Borg El Arab International Airport.',
    category: 'airport',
    basePrice: airportFare('route-alex-borg'),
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
    basePrice: airportFare('route-alex-cairo'),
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
    basePrice: airportFare('route-alex-sphinx'),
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
    descriptionAr: 'فئة سيدان خاصة حتى 3 ركاب و3 حقائب، للمسارات المعتمدة والانتقالات الخاصة.',
    descriptionEn: 'Comfortable practical sedan service for up to 3 passengers.',
    imageUrl: '',
    features: ['تكييف هواء ممتاز', 'صالون مريح وهادئ', 'ثبات على الطرق السريعة', 'حتى 3 ركاب']
  },
  {
    id: 'vip-suv',
    nameAr: 'SUV بريميوم (Premium SUV)',
    nameEn: 'Premium SUV',
    category: 'suv',
    passengers: 5,
    luggage: 4,
    descriptionAr: 'فئة بريميوم بمساحة أوسع، بسعة تصل إلى 3 ركاب مع 4 حقائب أو 5 ركاب مع حقيبة واحدة وفق التخصيص المتاح.',
    descriptionEn: 'Premium service category for up to 3 passengers with 4 bags or 5 passengers with 1 bag, subject to the allocated vehicle.',
    imageUrl: '',
    features: ['رحابة أكبر للأمتعة', 'تحكم مناخي مستقل', 'عزل صوتي متطور', 'سعة مرتبطة بعدد الركاب والحقائب']
  },
  {
    id: 'premium-minivan',
    nameAr: 'ميني فان فخمة (Premium Mini Van)',
    nameEn: 'Premium Mini Van',
    category: 'van',
    passengers: 5,
    luggage: 5,
    descriptionAr: 'فئة ميني فان فخمة مستقلة، بسعة 3 ركاب مع 5 حقائب أو 5 ركاب مع حقيبة واحدة.',
    descriptionEn: 'Independent Premium Mini Van category for 3 passengers with 5 bags or 5 passengers with 1 bag.',
    imageUrl: '',
    features: ['3 ركاب مع 5 حقائب أو 5 ركاب مع حقيبة واحدة', 'فئة مستقلة', 'السعر بعد المراجعة']
  },
  {
    id: 'family-van',
    nameAr: 'ميني فان (Mini Van)',
    nameEn: 'Mini Van',
    category: 'van',
    passengers: 5,
    luggage: 5,
    descriptionAr: 'فئة ميني فان للمجموعات الصغيرة، بسعة 3 ركاب مع 5 حقائب أو 5 ركاب مع حقيبة واحدة.',
    descriptionEn: 'Mini Van category for 3 passengers with 5 bags or 5 passengers with 1 bag.',
    imageUrl: '',
    features: ['3 ركاب مع 5 حقائب أو 5 ركاب مع حقيبة واحدة', 'مساحة عائلية مرنة', 'السعر بعد المراجعة']
  },
  {
    id: 'hiace-van',
    nameAr: 'فان للمجموعات (Van)',
    nameEn: 'Van',
    category: 'van',
    passengers: 10,
    luggage: 10,
    descriptionAr: 'فئة Van مستقلة للمجموعات والحمولات الكبيرة، بسعة تصل إلى 10 ركاب و10 حقائب.',
    descriptionEn: 'Dedicated Van category for groups and large luggage loads, up to 10 passengers and 10 bags.',
    imageUrl: '',
    features: ['حتى 10 ركاب', 'حتى 10 حقائب', 'ترتيب خاص للمجموعات الكبيرة', 'السعر بعد المراجعة']
  }
];

export const initialPricingRules: PricingRule[] = OFFICIAL_ROUTE_PRICING;
