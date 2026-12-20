/**
 * The questions and answers shown on each service category page.
 *
 * They live here, apart from the category content, because the same text is also
 * published as FAQPage structured data at build time: the prerender and the SEO
 * schema read this module, which imports nothing (no images), while the page
 * content module stays free to import its images.
 *
 * The visible text and the structured data are the same strings by construction:
 * the page renders these items and the schema serializes these items.
 */
import { OBJECTION_FAQ_ITEMS } from './objectionFaqs';

export interface CategoryFaqItem {
  questionAr: string;
  answerAr: string;
}

// Every category also answers the three pre-booking questions, from the same
// approved policy text the pages link to.
const withObjections = (items: CategoryFaqItem[]): CategoryFaqItem[] => [
  ...items,
  ...OBJECTION_FAQ_ITEMS.map((item) => ({ questionAr: item.question, answerAr: item.answer })),
];

export const SERVICE_FAQ_ITEMS: Record<string, CategoryFaqItem[]> = {
  'sedan-comfort': withObjections([
      {
        questionAr: 'كم راكبًا وحقيبة تستوعب فئة سيدان مريحة؟',
        answerAr:
          'تناسب فئة سيدان مريحة من راكب واحد حتى 3 ركاب و3 حقائب كحد أقصى. وعند تجاوز أي من الحدين، تظهر الفئة المناسبة وفق قواعد السعة.',
      },
      {
        questionAr: 'ما الفرق بين فئة سيدان مريحة وفئة بريميوم؟',
        answerAr:
          'فئة سيدان مريحة عملية ومناسبة حتى 3 ركاب و3 حقائب بسعر المسار المعتمد للمطارات، بينما تمنحك فئة بريميوم مساحة أوسع بسعة حتى 3 ركاب و4 حقائب، أو 4 ركاب و1–3 حقائب، أو 5 ركاب وحقيبة واحدة كحد أقصى.',
      },
      {
        questionAr: 'هل يتم تحديد موديل سيارة معين عند حجز فئة سيدان مريحة؟',
        answerAr:
          'يختار العميل فئة الخدمة (سيدان مريحة)، وتتولى شركة الوكيل لخدمات الليموزين تخصيص السيارة الفعلية الأحدث والمتاحة من نفس المستوى وفق تفاصيل الرحلة.',
      },
    ]),
  'premium': withObjections([
      {
        questionAr: 'متى أختار فئة بريميوم لرحلتي؟',
        answerAr:
          'تناسب فئة بريميوم من يحتاج مساحة أوسع؛ ويعرض النظام الفئة عندما تتوافق مع عدد الركاب والحقائب وفق قواعد السعة المعتمدة.',
      },
      {
        questionAr: 'ما السعة المعتمدة لفئة بريميوم؟',
        answerAr:
          'تتاح فئة بريميوم حتى 3 ركاب مع 4 حقائب، أو 4 ركاب مع 1–3 حقائب، أو 5 ركاب مع حقيبة واحدة كحد أقصى. ويحدد التخصيص وفق القواعد المعتمدة والتوافر.',
      },
      {
        questionAr: 'هل أسعار فئة بريميوم تشمل رسوم المطار والطريق؟',
        answerAr:
          'يعرض التطبيق السعر المعتمد للمسار المختار قبل إرسال الحجز. رحلة العودة تُسعّر بصورة مستقلة، وأي مسار غير مدرج يظهر له طلب عرض سعر.',
      },
    ]),
  'mini-van': withObjections([
      {
        questionAr: 'ما السعة المعتمدة لفئة Mini Van؟',
        answerAr:
          'تستوعب 3 ركاب أو أقل مع 5 حقائب، أو 5 ركاب مع حقيبة واحدة كحد أقصى. ويعرض النظام الفئة عند توافق بيانات الرحلة مع هذه الحدود.',
      },
      {
        questionAr: 'ما الفرق بين فئة Mini Van وفئة Van؟',
        answerAr:
          'Mini Van فئة مستقلة للمجموعات الصغيرة، وتناسب 3 ركاب أو أقل مع 5 حقائب أو 5 ركاب مع حقيبة واحدة كحد أقصى. أما Van فهي فئة للمجموعات الأكبر بسعة تصل إلى 10 ركاب و10 حقائب.',
      },
      {
        questionAr: 'كيف أعرف السعر؟',
        answerAr:
          'يُحدد السعر بعد مراجعة تفاصيل المسار والموعد والحمولة، ثم يظهر لك قبل تأكيد الحجز.',
      },
    ]),
  'van': withObjections([
      {
        questionAr: 'ما الفرق بين Van وMini Van؟',
        answerAr:
          'Van فئة مستقلة للمجموعات حتى 10 ركاب و10 حقائب، أما Mini Van فهي فئة للمجموعات الصغيرة 3 ركاب أو أقل و5 حقائب أو 5 ركاب وحقيبة واحدة كحد أقصى.',
      },
      {
        questionAr: 'هل يمكن حجز Van لأكثر من 10 ركاب أو 10 حقائب؟',
        answerAr:
          'الحد الأقصى المعتمد هو 10 ركاب و10 حقائب. أي زيادة تحتاج إلى مراجعة وترتيب خاص قبل التأكيد.',
      },
      {
        questionAr: 'كيف يتم تحديد سعر رحلة Van؟',
        answerAr:
          'يظهر السعر بعد مراجعة المسار والموعد وعدد الركاب والحقائب، ولا يتم افتراض سعر غير مسجل.',
      },
    ]),
  'mini-van-premium': withObjections([
      {
        questionAr: 'ما شروط أهلية حجز فئة ميني فان فخمة؟',
        answerAr:
          'تتاح فئة ميني فان فخمة 3 ركاب أو أقل مع 5 حقائب، أو 5 ركاب مع حقيبة واحدة كحد أقصى. التركيبات الأخرى لا تُعتمد تلقائيًا.',
      },
      {
        questionAr: 'هل يظهر سعر ثابت لفئة ميني فان فخمة؟',
        answerAr:
          'نظرًا للطبيعة الفاخرة والمخصصة لهذه الفئة، يتم تحديد السعر بدقة وفق المسار والتوقيت وتعرض حالة التسعير عبارة «السعر بعد مراجعة تفاصيل الرحلة».',
      },
      {
        questionAr: 'كيف أطلب ميني فان فخمة من الإسكندرية أو المطارات؟',
        answerAr:
          'أدخل نقطة التحرك والوجهة والتاريخ والوقت، ثم عدد الركاب والحقائب ضمن الحد الأقصى للفئة. راجع السعر الذي يظهر بعد مراجعة التفاصيل، ثم أرسل طلب الحجز لتأكيده مع الإدارة.',
      },
    ]),
};
