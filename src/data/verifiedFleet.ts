import soueastS07Img from '../assets/images/fleet_soueast_s07.webp';
import kiaSportageImg from '../assets/images/fleet_kia_sportage_2027.webp';
import kiaCarnivalImg from '../assets/images/fleet_kia_carnival_2027.webp';
import xpanderGray2027Img from '../assets/images/fleet_mitsubishi_xpander_2027.webp';
import hiaceM55WhiteImg from '../assets/images/fleet_toyota_hiace_m55.webp';
import elantraGrey2027Img from '../assets/images/fleet_elantra_cn7.webp';
import corollaGrey2027Img from '../assets/images/fleet_toyota_corolla.webp';
import jetourX70Img from '../../assets_originals/fleet_jetour_x70_black_1795707505343.jpg';
import tucson2026Img from '../../assets_originals/fleet_tucson_2026_rep_1795707505957.jpg';

export type FleetGroupKey = 'suv-family' | 'mini-van-premium' | 'mini-van' | 'van' | 'luxury' | 'sedan';

export interface VerifiedFleetModel {
  id:
    | 'soueast-s07'
    | 'kia-sportage'
    | 'kia-carnival'
    | 'mitsubishi-xpander'
    | 'toyota-hiace-m55'
    | 'hyundai-elantra-cn7'
    | 'toyota-corolla'
    | 'kia-grand-cerato'
    | 'mercedes-s-class'
    | 'jetour-x70'
    | 'hyundai-tucson'
    | 'kia-k4';
  modelYear: 2026 | 2027 | null;
  bookingVehicleCategoryId: 'vip-suv' | 'premium-minivan' | 'family-van' | 'tourism-van' | 'luxury-sedan' | 'sedan-luxury';
  group: FleetGroupKey;
  nameAr: string;
  nameEn: string;
  passengers: number | null;
  luggage: number | null;
  colorConfirmed: boolean;
  colorLabelAr: 'أسود' | 'أبيض لؤلؤي' | 'فيراني (رمادي معدني)';
  colorLabelEn: 'Black' | 'Pearl White' | 'Metallic Grey';
  colorSwatchHex: string;
  descriptionAr: string;
  features: string[];
  imageUrl: string;
  imageUnavailableReasonAr?: string;
}

export const REPRESENTATIVE_IMAGES_BY_MODEL_ID: Record<
  'soueast-s07' | 'kia-sportage' | 'kia-carnival' | 'mitsubishi-xpander' | 'toyota-hiace-m55' | 'hyundai-elantra-cn7' | 'toyota-corolla' | 'mercedes-s-class' | 'jetour-x70' | 'hyundai-tucson' | 'kia-k4',
  string
> = {
  'soueast-s07': soueastS07Img,
  'kia-sportage': kiaSportageImg,
  'kia-carnival': kiaCarnivalImg,
  'mitsubishi-xpander': xpanderGray2027Img,
  'toyota-hiace-m55': hiaceM55WhiteImg,
  'hyundai-elantra-cn7': elantraGrey2027Img,
  'toyota-corolla': corollaGrey2027Img,
  'mercedes-s-class': '',
  'jetour-x70': jetourX70Img,
  'hyundai-tucson': tucson2026Img,
  'kia-k4': '',
} as const;

export const VERIFIED_FLEET_MODELS: VerifiedFleetModel[] = [
  {
    id: 'soueast-s07',
    modelYear: 2027,
    bookingVehicleCategoryId: 'vip-suv',
    group: 'suv-family',
    nameAr: 'سوايست S07 2027',
    nameEn: 'Soueast S07 2027',
    passengers: 3,
    luggage: 4,
    colorConfirmed: true,
    colorLabelAr: 'أسود',
    colorLabelEn: 'Black',
    colorSwatchHex: '#111317',
    descriptionAr:
      'سيارة SUV ضمن فئة Premium باللون الأسود؛ مناسبة حتى 3 أفراد و4 حقائب أو أقل، أو 5 أفراد بحقيبة واحدة أو دون حقائب.',
    features: ['مساحة أوسع من السيدان', 'تخضع لمراجعة السعة', 'مقصورة فسيحة هادئة', 'تكييف ثنائي المناطق'],
    imageUrl: soueastS07Img,
  },
  {
    id: 'kia-sportage',
    modelYear: 2026,
    bookingVehicleCategoryId: 'vip-suv',
    group: 'suv-family',
    nameAr: 'كيا سبورتاج 2026',
    nameEn: 'Kia Sportage 2026',
    passengers: 3,
    luggage: 3,
    colorConfirmed: false,
    colorLabelAr: 'غير محدد',
    colorLabelEn: 'Unspecified',
    colorSwatchHex: '#6B7280',
    descriptionAr:
      'سيارة SUV ضمن فئة بريميوم؛ السعة المعتمدة حتى 3 أفراد و3 حقائب، واللون حسب السيارة المتاحة.',
    features: ['موديل 2026', 'حتى 3 أفراد و3 حقائب', 'عزل صوتي', 'إضاءة LED نهارية'],
    imageUrl: kiaSportageImg,
  },
  {
    id: 'kia-carnival',
    modelYear: 2026,
    bookingVehicleCategoryId: 'premium-minivan',
    group: 'mini-van-premium',
    nameAr: 'كيا كارنيفال 2026',
    nameEn: 'Kia Carnival 2026',
    passengers: 3,
    luggage: 5,
    colorConfirmed: false,
    colorLabelAr: 'غير محدد',
    colorLabelEn: 'Unspecified',
    colorSwatchHex: '#6B7280',
    descriptionAr:
      'سيارة فئة ميني فان بريميوم؛ تستوعب حتى 3 أفراد و5 حقائب، أو 5 أفراد بحقيبة واحدة أو دون حقائب. اللون حسب السيارة المتاحة.',
    features: ['حتى 3 أفراد و5 حقائب', 'أو 5 أفراد بحقيبة واحدة أو دون حقائب', 'أبواب منزلقة', 'السعر بعد مراجعة الرحلة'],
    imageUrl: kiaCarnivalImg,
  },
  {
    id: 'mitsubishi-xpander',
    modelYear: 2026,
    bookingVehicleCategoryId: 'family-van',
    group: 'mini-van',
    nameAr: 'ميتسوبيشي إكسباندر 2026',
    nameEn: 'Mitsubishi Xpander 2026',
    passengers: 4,
    luggage: 5,
    colorConfirmed: true,
    colorLabelAr: 'فيراني (رمادي معدني)',
    colorLabelEn: 'Metallic Grey',
    colorSwatchHex: '#596069',
    descriptionAr:
      'مركبة عائلية حديثة موديل 2027 باللون الفيراني (رمادي معدني)، ضمن أسطول ميني فان للتخصيص التشغيلي ومراجعة السعة.',
    features: ['ملائمة للعائلات والأمتعة', 'تخضع لمراجعة السعة', 'تكييف خلفي مستقل', 'منافذ شحن متعددة'],
    imageUrl: xpanderGray2027Img,
  },
  {
    id: 'toyota-hiace-m55',
    modelYear: null,
    bookingVehicleCategoryId: 'tourism-van',
    group: 'van',
    nameAr: 'تويوتا هاي إيس M55 2027',
    nameEn: 'Toyota Hiace M55 2027',
    passengers: 10,
    luggage: 10,
    colorConfirmed: false,
    colorLabelAr: 'غير محدد',
    colorLabelEn: 'Unspecified',
    colorSwatchHex: '#6B7280',
    descriptionAr:
      'سيارة فان للمجموعات بسعة تشغيلية تصل إلى 10 أفراد و10 حقائب؛ اللون غير محدد في بيانات الأسطول المعتمدة.',
    features: ['مساحة رحبة للمجموعات', 'مساحة أمتعة كبيرة', 'تكييف مركزي قوي', 'مقاعد سياحية مريحة'],
    imageUrl: hiaceM55WhiteImg,
  },
  {
    id: 'hyundai-elantra-cn7',
    modelYear: 2026,
    bookingVehicleCategoryId: 'sedan-luxury',
    group: 'sedan',
    nameAr: 'هيونداي إلنترا CN7 2026',
    nameEn: 'Hyundai Elantra CN7 2026',
    passengers: 3,
    luggage: 2,
    colorConfirmed: true,
    colorLabelAr: 'فيراني (رمادي معدني)',
    colorLabelEn: 'Metallic Grey',
    colorSwatchHex: '#596069',
    descriptionAr:
      'سيدان تنفيذية موديل 2026 ضمن فئة Comfort Sedan، بسعة تصل إلى 3 أفراد و3 حقائب؛ اللون حسب السيارة المتاحة.',
    features: ['مقصورة مريحة وهادئة', 'تكييف أوتوماتيكي', 'ثبات ممتاز بالسفر', 'منافذ شحن USB'],
    imageUrl: elantraGrey2027Img,
  },
  {
    id: 'toyota-corolla',
    modelYear: 2026,
    bookingVehicleCategoryId: 'sedan-luxury',
    group: 'sedan',
    nameAr: 'تويوتا كورولا 2026',
    nameEn: 'Toyota Corolla 2026',
    passengers: 3,
    luggage: 2,
    colorConfirmed: true,
    colorLabelAr: 'فيراني (رمادي معدني)',
    colorLabelEn: 'Metallic Grey',
    colorSwatchHex: '#596069',
    descriptionAr:
      'سيدان اعتمادية موديل 2026 ضمن فئة Comfort Sedan بسعة تصل إلى 3 أفراد و3 حقائب؛ اللون حسب السيارة المتاحة.',
    features: ['اعتمادية عالية في السفر', 'تعليق مريح للطرق', 'تكييف هواء قوي', 'مساحة خلفية مريحة'],
    imageUrl: corollaGrey2027Img,
  },
  {
    id: 'kia-k4', modelYear: 2026, bookingVehicleCategoryId: 'sedan-luxury', group: 'sedan',
    nameAr: 'كيا K4 2026', nameEn: 'Kia K4 2026', passengers: 3, luggage: 3,
    colorConfirmed: false, colorLabelAr: 'غير محدد', colorLabelEn: 'Unspecified', colorSwatchHex: '#6B7280',
    descriptionAr: 'سيدان موديل 2026 ضمن فئة Comfort Sedan بسعة تصل إلى 3 أفراد و3 حقائب. لا توجد صورة مستقلة موثقة لهذا الطراز في مكتبة الصور الحالية.',
    features: ['حتى 3 أفراد و3 حقائب', 'موديل 2026', 'اللون حسب السيارة المتاحة'],
    imageUrl: '', imageUnavailableReasonAr: 'لا توجد صورة مستقلة موثقة لكيا K4 ضمن مكتبة المشروع؛ لم تُستخدم صورة Grand Cerato بدلًا منها.',
  },
  {
    id: 'jetour-x70', modelYear: null, bookingVehicleCategoryId: 'vip-suv', group: 'suv-family',
    nameAr: 'جيتور X70', nameEn: 'Jetour X70', passengers: 3, luggage: 4,
    colorConfirmed: true, colorLabelAr: 'أسود', colorLabelEn: 'Black', colorSwatchHex: '#111317',
    descriptionAr: 'سيارة SUV ضمن فئة Premium؛ مناسبة حتى 3 أفراد و4 حقائب أو أقل، أو 5 أفراد بحقيبة واحدة أو دون حقائب.',
    features: ['حتى 3 أفراد و4 حقائب', 'أو 5 أفراد بحقيبة واحدة أو دون حقائب', 'اللون الأسود المعتمد'],
    imageUrl: jetourX70Img,
  },
  {
    id: 'hyundai-tucson', modelYear: 2026, bookingVehicleCategoryId: 'vip-suv', group: 'suv-family',
    nameAr: 'هيونداي توسان 2026', nameEn: 'Hyundai Tucson 2026', passengers: 3, luggage: 3,
    colorConfirmed: false, colorLabelAr: 'غير محدد', colorLabelEn: 'Unspecified', colorSwatchHex: '#6B7280',
    descriptionAr: 'سيارة SUV ضمن فئة Premium بسعة معتمدة حتى 3 أفراد و3 حقائب؛ اللون حسب السيارة المتاحة.',
    features: ['حتى 3 أفراد و3 حقائب', 'موديل 2026', 'اللون حسب السيارة المتاحة'],
    imageUrl: tucson2026Img,
  },

  {
    id: 'mercedes-s-class', modelYear: 2026, bookingVehicleCategoryId: 'luxury-sedan', group: 'luxury',
    nameAr: 'مرسيدس S-Class 2026', nameEn: 'Mercedes-Benz S-Class 2026',
    passengers: null, luggage: null, colorConfirmed: true, colorLabelAr: 'أسود', colorLabelEn: 'Black', colorSwatchHex: '#111317',
    descriptionAr: 'السيارة المرتبطة بفئة لاكجيري؛ يتم تأكيد سعة الركاب والحقائب وفق بيانات التشغيل قبل قبول الطلب.',
    features: ['فئة تنفيذية مستقلة', 'اللون الأسود المعتمد', 'السعة والسعر بعد مراجعة الإدارة'],
    imageUrl: '', imageUnavailableReasonAr: 'لا توجد صورة مستقلة موثقة لمرسيدس S-Class ضمن مكتبة الصور الحالية؛ لم تُستخدم صورة موديل آخر بدلًا منها.',
  },
];

export function getVerifiedFleetModelById(id: VerifiedFleetModel['id']): VerifiedFleetModel {
  return VERIFIED_FLEET_MODELS.find((m) => m.id === id) || VERIFIED_FLEET_MODELS[0];
}
