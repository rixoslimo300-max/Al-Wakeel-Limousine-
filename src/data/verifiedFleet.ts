import soueastS07Img from '../assets/images/fleet_soueast_s07.webp';
import kiaSportageImg from '../assets/images/fleet_kia_sportage_2027.webp';
import kiaCarnivalImg from '../assets/images/fleet_kia_carnival_2027.webp';
import xpanderGray2027Img from '../assets/images/fleet_mitsubishi_xpander_2027.webp';
import hiaceM55WhiteImg from '../assets/images/fleet_toyota_hiace_m55.webp';
import elantraGrey2027Img from '../assets/images/fleet_elantra_cn7.webp';
import corollaGrey2027Img from '../assets/images/fleet_toyota_corolla.webp';

export type FleetGroupKey = 'suv-family' | 'mini-van-premium' | 'mini-van' | 'van' | 'sedan' | 'luxury';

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
  modelYear: 2026 | 2027;
  bookingVehicleCategoryId: 'vip-suv' | 'premium-minivan' | 'family-van' | 'sedan-luxury' | 'toyota-hiace-m55' | 'mercedes-s-class';
  group: FleetGroupKey;
  nameAr: string;
  nameEn: string;
  passengers: number;
  luggage: number;
  colorConfirmed: boolean;
  colorLabelAr: 'أسود' | 'أبيض لؤلؤي' | 'فيراني (رمادي معدني)' | 'غير محدد';
  colorLabelEn: 'Black' | 'Pearl White' | 'Metallic Grey' | 'Not specified';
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
  'mercedes-s-class': '',
} as const;

export const VERIFIED_FLEET_MODELS: VerifiedFleetModel[] = [
  {
    id: 'soueast-s07',
    modelYear: 2027,
    bookingVehicleCategoryId: 'vip-suv',
    group: 'suv-family',
    nameAr: 'سوايست S07 Premium 2027',
    nameEn: 'Soueast S07 Premium 2027',
    passengers: 5,
    luggage: 4,
    colorConfirmed: true,
    colorLabelAr: 'أسود',
    colorLabelEn: 'Black',
    colorSwatchHex: '#111317',
    descriptionAr:
      'السيارة التمثيلية لفئة SUV Premium موديل 2027 باللون الأسود؛ تناسب 3 أفراد مع 4 حقائب أو أقل، أو 5 أفراد مع حقيبة واحدة أو بدون.',
    features: ['3 أفراد مع 4 حقائب أو أقل', '5 أفراد مع حقيبة واحدة أو بدون', 'فئة SUV Premium', 'التخصيص وفق التوافر'],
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
    colorLabelEn: 'Not specified',
    colorSwatchHex: '#475569',
    descriptionAr:
      'سيارة Kia Sportage 2026 ضمن فئة SUV Premium، وتناسب حتى 3 أفراد و3 حقائب. اللون غير معتمد في بيانات الأسطول.',
    features: ['حتى 3 أفراد', 'حتى 3 حقائب', 'فئة SUV Premium', 'التخصيص وفق التوافر'],
    imageUrl: kiaSportageImg,
  },
  {
    id: 'kia-carnival',
    modelYear: 2026,
    bookingVehicleCategoryId: 'premium-minivan',
    group: 'mini-van-premium',
    nameAr: 'كيا كارنيفال 2026',
    nameEn: 'Kia Carnival 2026',
    passengers: 5,
    luggage: 5,
    colorConfirmed: false,
    colorLabelAr: 'غير محدد',
    colorLabelEn: 'Not specified',
    colorSwatchHex: '#475569',
    descriptionAr:
      'فئة «ميني فان بريميوم» المستقلة بسيارة Kia Carnival 2026؛ تناسب 3 أفراد مع 5 حقائب أو أقل، أو 5 أفراد مع حقيبة واحدة أو بدون.',
    features: ['3 أفراد مع 5 حقائب أو أقل', '5 أفراد مع حقيبة واحدة أو بدون', 'فئة ضيافة مستقلة', 'سعر بعد مراجعة الرحلة'],
    imageUrl: kiaCarnivalImg,
  },
  {
    id: 'mitsubishi-xpander',
    modelYear: 2026,
    bookingVehicleCategoryId: 'family-van',
    group: 'mini-van',
    nameAr: 'ميتسوبيشي إكسباندر 2026',
    nameEn: 'Mitsubishi Xpander 2026',
    passengers: 5,
    luggage: 5,
    colorConfirmed: true,
    colorLabelAr: 'فيراني (رمادي معدني)',
    colorLabelEn: 'Metallic Grey',
    colorSwatchHex: '#596069',
    descriptionAr:
      'سيارة Mitsubishi Xpander 2026 باللون الفيراني (رمادي معدني)؛ تناسب 3 أفراد مع 5 حقائب أو أقل، أو 5 أفراد مع حقيبة واحدة أو بدون.',
    features: ['3 أفراد مع 5 حقائب أو أقل', '5 أفراد مع حقيبة واحدة أو بدون', 'فئة Mini Van', 'التخصيص وفق التوافر'],
    imageUrl: xpanderGray2027Img,
  },
  {
    id: 'toyota-hiace-m55',
    modelYear: 2026,
    bookingVehicleCategoryId: 'toyota-hiace-m55',
    group: 'van',
    nameAr: 'تويوتا هاي إيس M55 2026',
    nameEn: 'Toyota Hiace M55 2026',
    passengers: 10,
    luggage: 10,
    colorConfirmed: false,
    colorLabelAr: 'غير محدد',
    colorLabelEn: 'Not specified',
    colorSwatchHex: '#475569',
    descriptionAr:
      'فئة Toyota Hiace M55 2026 للمجموعات حتى 10 أفراد و10 حقائب أو أقل. لم يُعتمد لون محدد في بيانات الأسطول.',
    features: ['حتى 10 أفراد', 'حتى 10 حقائب', 'فئة Van مستقلة', 'السعة تخص Hiace وحدها'],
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
    luggage: 3,
    colorConfirmed: false,
    colorLabelAr: 'غير محدد',
    colorLabelEn: 'Not specified',
    colorSwatchHex: '#596069',
    descriptionAr:
      'سيارة تمثيلية لفئة السيدان، Hyundai Elantra CN7 2026، بسعة حتى 3 أفراد و3 حقائب. اللون غير معتمد في بيانات الأسطول.',
    features: ['حتى 3 أفراد', 'حتى 3 حقائب', 'فئة Sedan', 'التخصيص وفق التوافر'],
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
    luggage: 2,
    colorConfirmed: true,
    colorLabelAr: 'فيراني (رمادي معدني)',
    colorLabelEn: 'Metallic Grey',
    colorSwatchHex: '#596069',
    descriptionAr:
      'سيدان اعتمادية موديل 2027 باللون الفيراني (رمادي معدني) للتنقلات الخاصة وخطوط الإسكندرية والقاهرة بأعلى درجات الراحة.',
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
    luggage: 2,
    colorConfirmed: true,
    colorLabelAr: 'فيراني (رمادي معدني)',
    colorLabelEn: 'Metallic Grey',
    colorSwatchHex: '#596069',
    descriptionAr:
      'سيدان تنفيذية ضمن فئة السيدان المريحة باللون الفيراني (رمادي معدني)، تخضع للتخصيص الداخلي للشركة عند التوافر.',
    features: ['صالون داخلي أنيق', 'سلاسة في القيادة', 'تكييف خلفي مريح', 'صندوق أمتعة مناسب'],
    imageUrl: '',
    imageUnavailableReasonAr:
      'لم يتم إنشاء صورة 2027 لهذا الطراز لعدم توفر مرجع بصري رسمي مستقل لموديل 2027 (تم استبدال الاسم تجاريًا قبل 2027).',
  },,
  {
    id: 'jetour-x70',
    modelYear: 2027,
    bookingVehicleCategoryId: 'vip-suv',
    group: 'suv-family',
    nameAr: 'جيتور X70 2027',
    nameEn: 'Jetour X70 2027',
    passengers: 5,
    luggage: 4,
    colorConfirmed: true,
    colorLabelAr: 'أسود',
    colorLabelEn: 'Black',
    colorSwatchHex: '#111317',
    descriptionAr: 'سيارة Jetour X70 2027 باللون الأسود ضمن فئة SUV Premium؛ تناسب 3 أفراد مع 4 حقائب أو أقل، أو 5 أفراد مع حقيبة واحدة أو بدون.',
    features: ['3 أفراد مع 4 حقائب أو أقل', '5 أفراد مع حقيبة واحدة أو بدون', 'فئة SUV Premium', 'التخصيص وفق التوافر'],
    imageUrl: '',
    imageUnavailableReasonAr: 'لم تُضف صورة معتمدة مستقلة لهذا الطراز إلى مكتبة المشروع بعد.',
  },
  {
    id: 'hyundai-tucson',
    modelYear: 2026,
    bookingVehicleCategoryId: 'vip-suv',
    group: 'suv-family',
    nameAr: 'هيونداي توسان 2026',
    nameEn: 'Hyundai Tucson 2026',
    passengers: 3,
    luggage: 3,
    colorConfirmed: false,
    colorLabelAr: 'غير محدد',
    colorLabelEn: 'Not specified',
    colorSwatchHex: '#475569',
    descriptionAr: 'سيارة Hyundai Tucson 2026 ضمن فئة SUV Premium، وتناسب حتى 3 أفراد و3 حقائب.',
    features: ['حتى 3 أفراد', 'حتى 3 حقائب', 'فئة SUV Premium', 'التخصيص وفق التوافر'],
    imageUrl: '',
    imageUnavailableReasonAr: 'لم تُضف صورة معتمدة مستقلة لهذا الطراز إلى مكتبة المشروع بعد.',
  },
  {
    id: 'kia-k4',
    modelYear: 2026,
    bookingVehicleCategoryId: 'sedan-luxury',
    group: 'sedan',
    nameAr: 'كيا K4 2026',
    nameEn: 'Kia K4 2026',
    passengers: 3,
    luggage: 3,
    colorConfirmed: false,
    colorLabelAr: 'غير محدد',
    colorLabelEn: 'Not specified',
    colorSwatchHex: '#475569',
    descriptionAr: 'سيارة Kia K4 2026 ضمن فئة السيدان، بسعة حتى 3 أفراد و3 حقائب.',
    features: ['حتى 3 أفراد', 'حتى 3 حقائب', 'فئة Sedan', 'التخصيص وفق التوافر'],
    imageUrl: '',
    imageUnavailableReasonAr: 'لم تُضف صورة معتمدة مستقلة لهذا الطراز إلى مكتبة المشروع بعد.',
  },
  {
    id: 'mercedes-s-class',
    modelYear: 2026,
    bookingVehicleCategoryId: 'mercedes-s-class',
    group: 'luxury',
    nameAr: 'مرسيدس-بنز S-Class 2026',
    nameEn: 'Mercedes-Benz S-Class 2026',
    passengers: 0,
    luggage: 0,
    colorConfirmed: true,
    colorLabelAr: 'أسود',
    colorLabelEn: 'Black',
    colorSwatchHex: '#111317',
    descriptionAr: 'السيارة التمثيلية لفئة Luxury، Mercedes-Benz S-Class 2026 باللون الأسود. تُراجع ملاءمة السعة والتوافر قبل قبول الطلب.',
    features: ['فئة Luxury مستقلة', 'Mercedes-Benz S-Class 2026', 'اللون الأسود', 'السعة والسعر بعد المراجعة'],
    imageUrl: '',
    imageUnavailableReasonAr: 'لم تُضف صورة معتمدة للسيارة إلى مكتبة صور المشروع بعد.',
  }
];

export function getVerifiedFleetModelById(id: VerifiedFleetModel['id']): VerifiedFleetModel {
  return VERIFIED_FLEET_MODELS.find((m) => m.id === id) || VERIFIED_FLEET_MODELS[0];
}
