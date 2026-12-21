import React from 'react';

const AIRPORT_PAGES = [
  {
    href: '/destinations/alexandria-borg-el-arab-airport/',
    title: 'مطار برج العرب · مطار الإسكندرية الدولي',
    detail: 'سيارة خاصة من الإسكندرية إلى مطار برج العرب، أو استقبال من المطار إلى عنوانك. نوضح الاسم والرمز حتى لا تختلط عليك بيانات التذكرة.',
    phrase: 'توصيل واستقبال مطار برج العرب',
  },
  {
    href: '/destinations/alexandria-cairo-airport/',
    title: 'مطار القاهرة الدولي',
    detail: 'توصيل مطار القاهرة من الإسكندرية أو استقبال مطار القاهرة والتوصيل للإسكندرية. حدد مبنى الركاب ورقم الرحلة والعنوان النهائي.',
    phrase: 'ليموزين مطار القاهرة ذهابًا أو عودة',
  },
  {
    href: '/destinations/alexandria-sphinx-airport/',
    title: 'مطار سفنكس الدولي · SPX',
    detail: 'مسار مستقل عن مطار القاهرة، مناسب لمن تحمل تذكرته رمز SPX. راجع الوجهة النهائية في غرب القاهرة أو الجيزة قبل طلب السيارة.',
    phrase: 'سيارة خاصة من الإسكندرية إلى سفنكس',
  },
  {
    href: '/destinations/alexandria-alamein-airport/',
    title: 'مطار العلمين الدولي · الضبعة · DBB',
    detail: 'المقصود بمطار العلمين ومطار الضبعة هو المطار نفسه في مدينة الضبعة. هذا المسار يحتاج إلى عرض سعر بعد مراجعة العنوان والموعد والحمولة.',
    phrase: 'ليموزين مطار العلمين والضبعة',
  },
];

export const AirportTransfersEditorial: React.FC = () => (
  <section className="section-shell bg-[#171717] text-[#F6F5F1] border-t border-[#C9A96B]/20">
    <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8 space-y-10">
      <div className="max-w-3xl text-right">
        <p className="text-xs tracking-[0.18em] text-[#C9A96B]">AIRPORT TRANSFERS FROM ALEXANDRIA</p>
        <h2 className="mt-3 text-2xl sm:text-3xl font-semibold text-white">اختَر المطار الصحيح قبل حجز السيارة</h2>
        <p className="mt-4 text-sm sm:text-base leading-8 text-[#B7B7B7]">
          خدمة انتقالات المطارات تبدأ من تحديد المطار والاتجاه، لا من اختيار السيارة فقط. هل تريد التوصيل من الإسكندرية إلى المطار قبل السفر، أم استقبالًا بعد الوصول إلى عنوانك؟ راجع صفحات الوجهات التالية؛ كل صفحة تشرح المطار ومساره والبيانات التي تحتاج إلى تجهيزها قبل طلب السعر.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {AIRPORT_PAGES.map((airport) => (
          <a
            key={airport.href}
            href={airport.href}
            className="group rounded-2xl border border-[#C9A96B]/20 bg-[#222222] p-5 sm:p-6 text-right transition-colors hover:border-[#C9A96B]/55"
          >
            <p className="text-xs text-[#C9A96B]">{airport.phrase}</p>
            <h3 className="mt-2 text-lg font-semibold text-white">{airport.title}</h3>
            <p className="mt-3 text-sm leading-7 text-[#B7B7B7]">{airport.detail}</p>
            <span className="mt-4 inline-flex text-sm text-[#DFC89B]">تفاصيل المسار والحجز ←</span>
          </a>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <article className="rounded-2xl border border-white/10 bg-[#202020] p-5">
          <h3 className="text-base font-semibold text-white">لو رحلتك توصيل إلى المطار</h3>
          <p className="mt-3 text-sm leading-7 text-[#B7B7B7]">
            اكتب عنوان الاستلام في الإسكندرية والوقت الذي تريد التحرك فيه، وحدد المطار كما يظهر في التذكرة. وقت التحرك ليس هو وقت إقلاع الطائرة؛ اترك هامشًا للطريق والوصول إلى مبنى الركاب وإجراءات السفر.
          </p>
        </article>
        <article className="rounded-2xl border border-white/10 bg-[#202020] p-5">
          <h3 className="text-base font-semibold text-white">لو تحتاج استقبالًا من المطار</h3>
          <p className="mt-3 text-sm leading-7 text-[#B7B7B7]">
            أرسل رقم الرحلة وشركة الطيران وموعد الوصول ومبنى الركاب عند وجوده، ثم حدد عنوان النزول النهائي. لا تكتفِ باسم المدينة إذا كان الفندق أو المنزل في حي أو قرية محددة.
          </p>
        </article>
        <article className="rounded-2xl border border-white/10 bg-[#202020] p-5">
          <h3 className="text-base font-semibold text-white">لو تريد الذهاب والعودة</h3>
          <p className="mt-3 text-sm leading-7 text-[#B7B7B7]">
            أرسل موعد وبيانات كل اتجاه بصورة مستقلة. تُراجع كل رحلة وتُعتمد على حدة؛ ولا يُفترض وجود باقة أو خصم ذهاب وعودة ما لم يتم الاتفاق عليه صراحة.
          </p>
        </article>
      </div>

      <div className="max-w-4xl space-y-3 text-right">
        <h2 className="text-xl font-semibold text-white">كيف نحدد الفئة والسعر؟</h2>
        <p className="text-sm leading-8 text-[#B7B7B7]">
          اختر الفئة وفق عدد الركاب والحقائب معًا، لا عدد المقاعد فقط. يعرض نموذج الحجز السعر عندما يكون المسار والفئة مدرجين في قائمة الأسعار المعتمدة؛ أما الفئات الأكبر أو الوجهات التي لا يظهر لها سعر، مثل مطار العلمين DBB حاليًا، فتحتاج إلى مراجعة وعرض سعر قبل التأكيد. لا يُنقل سعر مطار برج العرب إلى مطار القاهرة أو سفنكس أو العلمين.
        </p>
        <p className="text-sm leading-8 text-[#B7B7B7]">
          يقبل نموذج الحجز طلبات المطارات قبل موعد التحرك بأربع ساعات على الأقل. إرسال الطلب يبدأ المراجعة ولا يثبت السيارة تلقائيًا؛ يصبح الحجز مؤكدًا بعد قبول الشركة والاتفاق على السعر وتفاصيل التنفيذ.
        </p>
        <p className="text-sm leading-8 text-[#B7B7B7]">
          إذا كانت وجهتك القاهرة المدينة وليست المطار، راجع صفحة <a className="text-[#DFC89B] underline underline-offset-4" href="/destinations/alexandria-cairo-city/">سيارة خاصة من الإسكندرية إلى القاهرة</a>؛ لأن عنوان الفندق أو الشركة داخل المدينة مسار مختلف عن مطار القاهرة الدولي.
        </p>
      </div>
    </div>
  </section>
);
