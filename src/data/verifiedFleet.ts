import soueastS07Img from '../assets/images/fleet_soueast_s07.webp';
import kiaSportageImg from '../assets/images/fleet_kia_sportage_2027.webp';
import kiaCarnivalImg from '../assets/images/fleet_kia_carnival_2027.webp';
import xpanderGray2027Img from '../assets/images/fleet_mitsubishi_xpander_2027.webp';
import hiaceM55WhiteImg from '../assets/images/fleet_toyota_hiace_m55.webp';
import elantraGrey2027Img from '../assets/images/fleet_elantra_cn7.webp';
import corollaGrey2027Img from '../assets/images/fleet_toyota_corolla.webp';

export type FleetGroupKey = 'suv-family' | 'mini-van-premium' | 'mini-van' | 'van' | 'sedan';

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
    | 'jetour-x70';
  modelYear: 2026 | 2027 | null;
  bookingVehicleCategoryId: 'vip-suv' | 'premium-minivan' | 'family-van' | 'hiace-van' | 'sedan-luxury';
  group: FleetGroupKey;
  nameAr: string;
  nameEn: string;
  passengers: number;
  luggage: number;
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
  'soueast-s07' | 'kia-sportage' | 'kia-carnival' | 'mitsubishi-xpander' | 'toyota-hiace-m55' | 'hyundai-elantra-cn7' | 'toyota-corolla',
  string
> = {
  'soueast-s07': soueastS07Img,
  'kia-sportage': kiaSportageImg,
  'kia-carnival': kiaCarnivalImg,
  'mitsubishi-xpander': xpanderGray2027Img,
  'toyota-hiace-m55': hiaceM55WhiteImg,
  'hyundai-elantra-cn7': elantraGrey2027Img,
  'toyota-corolla': corollaGrey2027Img,
} as const;

export const VERIFIED_FLEET_MODELS: VerifiedFleetModel[] = [
  {
    id: 'soueast-s07',
    modelYear: 2027,
    bookingVehicleCategoryId: 'vip-suv',
    group: 'suv-family',
    nameAr: 'سوايست S07 2027',
    nameEn: 'Soueast S07 2027',
    passengers: 5,
    luggage: 4,
    colorConfirmed: true,
    colorLabelAr: 'أسود',
    colorLabelEn: 'Black',
    colorSwatchHex: '#111317',
    descriptionAr:
      'السيارة الرئيسية لفئة بريميوم SUV موديل 2027 باللون الأسود الفاخر؛ ضمن حدود السعة المعتمدة حتى 3 ركاب مع 4 حقائب أو 5 ركاب مع حقيبة واحدة.',
    features: ['حتى 3 ركاب مع 4 حقائب', '5 ركاب مع حقيبة واحدة', 'مقصورة فسيحة هادئة', 'تكييف ثنائي المناطق'],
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
    colorConfirmed: true,
    colorLabelAr: 'أسود',
    colorLabelEn: 'Black',
    colorSwatchHex: '#111317',
    descriptionAr:
      'سيارة SUV رياضية فاخرة باللون الأسود المعتمد ضمن أسطول الشركة، وتُخصَّص تشغيليًا وفق حدود السعة المعتمدة لفئة Premium.',
    features: ['تصميم رياضي حديث', 'حتى 3 ركاب و3 حقائب', 'عزل صوتي متطور', 'إضاءة LED نهارية'],
    imageUrl: kiaSportageImg,
  },
  {
    id: 'jetour-x70',
    modelYear: null,
    bookingVehicleCategoryId: 'vip-suv',
    group: 'suv-family',
    nameAr: 'جيتور X70',
    nameEn: 'Jetour X70',
    passengers: 3,
    luggage: 4,
    colorConfirmed: true,
    colorLabelAr: 'أسود',
    colorLabelEn: 'Black',
    colorSwatchHex: '#111317',
    descriptionAr:
      'بديل تشغيلي ضمن فئة Premium SUV، معتمد في مصفوفة التخصيص لرحلات حتى 3 ركاب و4 حقائب. سنة الموديل والصورة التمثيلية لم تُعتمدا بعد.',
    features: ['حتى 3 ركاب و4 حقائب وفق مصفوفة التخصيص', 'لون أسود', 'فئة SUV', 'يخضع للتوافر وقت التنفيذ'],
    imageUrl: '',
    imageUnavailableReasonAr:
      'لم تُعتمد بعد صورة مرجعية مستقلة أو سنة موديل لهذا الطراز؛ لذلك لا نعرض صورة أو سنة غير موثقة.',
  },
  {
    id: 'kia-carnival',
    modelYear: 2027,
    bookingVehicleCategoryId: 'premium-minivan',
    group: 'mini-van-premium',
    nameAr: 'كيا كارنيفال 2027',
    nameEn: 'Kia Carnival 2027',
    passengers: 5,
    luggage: 5,
    colorConfirmed: true,
    colorLabelAr: 'أسود',
    colorLabelEn: 'Black',
    colorSwatchHex: '#111317',
    descriptionAr:
      'فئة «ميني فان بريميوم» المستقلة موديل 2027 باللون الأسود الفاخر، ضمن السعة المعتمدة حتى 3 ركاب و5 حقائب أو 5 ركاب وحقيبة واحدة.',
    features: ['3 ركاب و5 حقائب أو 5 ركاب وحقيبة واحدة', 'أبواب منزلقة فاخرة', 'مقصورة واسعة', 'سعر بعد مراجعة الرحلة'],
    imageUrl: kiaCarnivalImg,
  },
  {
    id: 'mitsubishi-xpander',
    modelYear: 2027,
    bookingVehicleCategoryId: 'family-van',
    group: 'mini-van',
    nameAr: 'ميتسوبيشي إكسباندر 2027',
    nameEn: 'Mitsubishi Xpander 2027',
    passengers: 4,
    luggage: 5,
    colorConfirmed: true,
    colorLabelAr: 'فيراني (رمادي معدني)',
    colorLabelEn: 'Metallic Grey',
    colorSwatchHex: '#596069',
    descriptionAr:
      'مركبة Mini Van عائلية موديل 2027 باللون الفيراني (رمادي معدني)، ضمن السعة المعتمدة حتى 3 ركاب و5 حقائب أو 5 ركاب وحقيبة واحدة.',
    features: ['3 ركاب و5 حقائب أو 5 ركاب وحقيبة واحدة', 'تكييف خلفي مستقل', 'منافذ شحن متعددة', 'مساحة مرنة للأمتعة'],
    imageUrl: xpanderGray2027Img,
  },
  {
    id: 'toyota-hiace-m55',
    modelYear: 2027,
    bookingVehicleCategoryId: 'hiace-van',
    group: 'van',
    nameAr: 'تويوتا هاي إيس M55 2027',
    nameEn: 'Toyota Hiace M55 2027',
    passengers: 10,
    luggage: 10,
    colorConfirmed: true,
    colorLabelAr: 'أبيض لؤلؤي',
    colorLabelEn: 'Pearl White',
    colorSwatchHex: '#F4F5F7',
    descriptionAr:
      'فان Toyota Hiace M55 موديل 2027 باللون الأبيض اللؤلؤي المعتمد، مخصصة للمجموعات والحمولات الكبيرة حتى 10 ركاب و10 حقائب.',
    features: ['سعة حتى 10 ركاب', 'سعة حتى 10 حقائب', 'تكييف مركزي قوي', 'مقاعد سياحية مريحة'],
    imageUrl: hiaceM55WhiteImg,
  },
  {
    id: 'hyundai-elantra-cn7',
    modelYear: 2027,
    bookingVehicleCategoryId: 'sedan-luxury',
    group: 'sedan',
    nameAr: 'هيونداي إلنترا CN7 2027',
    nameEn: 'Hyundai Elantra CN7 2027',
    passengers: 3,
    luggage: 3,
    colorConfirmed: true,
    colorLabelAr: 'فيراني (رمادي معدني)',
    colorLabelEn: 'Metallic Grey',
    colorSwatchHex: '#596069',
    descriptionAr:
      'سيدان تنفيذية حديثة موديل 2027 باللون الفيراني (رمادي معدني) بتصميم عصري وقيادة سلسة لرحلات العمل واستقبال المطار حتى 3 ركاب و3 حقائب.',
    features: ['مقصورة مريحة وهادئة', 'تكييف أوتوماتيكي', 'ثبات ممتاز بالسفر', 'منافذ شحن USB'],
    imageUrl: elantraGrey2027Img,
  },
  {
    id: 'toyota-corolla',
    modelYear: 2027,
    bookingVehicleCategoryId: 'sedan-luxury',
    group: 'sedan',
    nameAr: 'تويوتا كورولا 2027',
    nameEn: 'Toyota Corolla 2027',
    passengers: 3,
    luggage: 3,
    colorConfirmed: true,
    colorLabelAr: 'فيراني (رمادي معدني)',
    colorLabelEn: 'Metallic Grey',
    colorSwatchHex: '#596069',
    descriptionAr:
      'سيدان اعتمادية موديل 2027 باللون الفيراني (رمادي معدني) للانتقالات الخاصة وخطوط الإسكندرية والقاهرة، بسعة تصل إلى 3 ركاب و3 حقائب.',
    features: ['اعتمادية عالية في السفر', 'تعليق مريح للطرق', 'تكييف هواء قوي', 'مساحة خلفية مريحة'],
    imageUrl: corollaGrey2027Img,
  },
  {
    id: 'kia-grand-cerato',
    modelYear: 2027,
    bookingVehicleCategoryId: 'sedan-luxury',
    group: 'sedan',
    nameAr: 'كيا جراند سيراتو 2027',
    nameEn: 'Kia Grand Cerato 2027',
    passengers: 3,
    luggage: 3,
    colorConfirmed: true,
    colorLabelAr: 'فيراني (رمادي معدني)',
    colorLabelEn: 'Metallic Grey',
    colorSwatchHex: '#596069',
    descriptionAr:
      'سيدان تنفيذية ضمن فئة السيدان باللون الفيراني (رمادي معدني)، بسعة تصل إلى 3 ركاب و3 حقائب، وتخضع للتخصيص الداخلي عند التوافر.',
    features: ['صالون داخلي أنيق', 'سلاسة في القيادة', 'تكييف خلفي مريح', 'صندوق أمتعة مناسب'],
    imageUrl: '',
    imageUnavailableReasonAr:
      'لم يتم إنشاء صورة 2027 لهذا الطراز لعدم توفر مرجع بصري رسمي مستقل لموديل 2027 (تم استبدال الاسم تجاريًا قبل 2027).',
  },
];

export function getVerifiedFleetModelById(id: VerifiedFleetModel['id']): VerifiedFleetModel {
  return VERIFIED_FLEET_MODELS.find((m) => m.id === id) || VERIFIED_FLEET_MODELS[0];
}

export function describeVerifiedFleetImageAlt(id: VerifiedFleetModel['id']): string {
  const model = getVerifiedFleetModelById(id);
  const color = model.colorConfirmed ? ` باللون ${model.colorLabelAr}` : '';
  return `${model.nameAr}${color} ضمن أسطول الوكيل لخدمات الليموزين`;
}
