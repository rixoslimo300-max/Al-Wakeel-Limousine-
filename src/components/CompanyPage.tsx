import React, { useEffect } from 'react';
import { ArrowRight, ShieldCheck, Compass, Building2, FileText, Phone, ChevronLeft, ClipboardCheck, Wallet, CarFront, Luggage, MapPin, Clock3, CreditCard, UserCheck, MessageCircle, RefreshCw } from 'lucide-react';

export type CompanyPageSlug =
  | 'about' | 'vision' | 'privacy-policy' | 'company-policy'
  | 'booking-confirmation' | 'pricing-quotes' | 'service-category'
  | 'passengers-luggage' | 'schedule-pickup' | 'changes-cancellation'
  | 'waiting-emergencies' | 'payment' | 'customer-responsibilities'
  | 'communication-complaints' | 'terms-updates';

type PolicyDetailSlug = Exclude<CompanyPageSlug, 'about' | 'vision' | 'privacy-policy' | 'company-policy'>;

const policyItems: Array<{ number: string; title: string; summary: string; slug: PolicyDetailSlug; icon: React.ElementType }> = [
  { number: '01', title: 'طلب الحجز وتأكيده', summary: 'متى يتحول طلبك إلى حجز مؤكد؟ وما التفاصيل التي نعتمدها قبل تثبيت الرحلة؟', slug: 'booking-confirmation', icon: ClipboardCheck },
  { number: '02', title: 'السعر وعرض السعر', summary: 'كيف يظهر السعر، ومتى تحتاج الرحلة إلى عرض سعر مخصص؟', slug: 'pricing-quotes', icon: Wallet },
  { number: '03', title: 'فئة الخدمة والسيارة', summary: 'اختيار فئة الانتقال، وكيف نحدد السيارة الملائمة داخلها.', slug: 'service-category', icon: CarFront },
  { number: '04', title: 'الركاب والحقائب', summary: 'أهمية دقة بيانات الركاب والأمتعة في تحديد الفئة المناسبة.', slug: 'passengers-luggage', icon: Luggage },
  { number: '05', title: 'المواعيد ونقاط التحرك', summary: 'تفاصيل الموعد والعنوان والرحلات الجوية وأي تحديث يطرأ عليها.', slug: 'schedule-pickup', icon: MapPin },
  { number: '06', title: 'التعديل والإلغاء', summary: 'الطريقة المعتمدة لطلب التغيير أو إلغاء الحجز وأثر ذلك على الترتيبات.', slug: 'changes-cancellation', icon: RefreshCw },
  { number: '07', title: 'الانتظار والظروف الطارئة', summary: 'ترتيبات الانتظار والتعامل مع التأخير والظروف الخارجة عن السيطرة.', slug: 'waiting-emergencies', icon: Clock3 },
  { number: '08', title: 'الدفع', summary: 'وسائل السداد وتوقيتها، وما الذي لا يطلبه الموقع منك.', slug: 'payment', icon: CreditCard },
  { number: '09', title: 'مسؤوليات العميل', summary: 'المعلومات والتجهيزات التي تساعد على تنفيذ الرحلة وفق الاتفاق.', slug: 'customer-responsibilities', icon: UserCheck },
  { number: '10', title: 'التواصل والشكاوى', summary: 'قنوات التواصل للاستفسارات والتعديلات والملاحظات بعد الخدمة.', slug: 'communication-complaints', icon: MessageCircle },
  { number: '11', title: 'تحديث الشروط', summary: 'النسخة التي تنظم الطلب، وكيف نتعامل مع أي اتفاق خاص مكتوب.', slug: 'terms-updates', icon: FileText },
];

const policyDetails: Record<PolicyDetailSlug, { title: string; intro: string; sections: Array<[string, string]>; seo: string }> = {
  'booking-confirmation': {
    title: 'طلب الحجز وتأكيده',
    intro: 'نحرص على أن تكون لحظة تأكيد الرحلة واضحة للطرفين. إرسال البيانات هو بداية مراجعة الطلب، وليس إعلانًا تلقائيًا عن توافر السيارة أو تثبيت موعد التنفيذ.',
    seo: 'تعرف على خطوات طلب حجز ليموزين لدى الوكيل، ومتى يصبح الطلب مؤكدًا بعد مراجعة التفاصيل والاتفاق.',
    sections: [
      ['من الطلب إلى التأكيد', 'يمكن إرسال طلب الخدمة من خلال الموقع أو عبر قنوات التواصل المعتمدة. تستقبل الشركة البيانات لمراجعة المسار والموعد وفئة الخدمة والتوافر، ثم تتواصل مع العميل لتوضيح ما يمكن تقديمه.'],
      ['متى يصبح الحجز مؤكدًا؟', 'يصبح الحجز مؤكدًا بعد مراجعة الشركة للطلب، وإبلاغ العميل بقبوله، والاتفاق على بيانات التنفيذ الأساسية. لا يُعد ظهور رسالة استلام الطلب أو إرسالها عبر واتساب وحده تأكيدًا نهائيًا.'],
      ['ما البيانات التي نراجعها؟', 'تشمل المراجعة نقطة التحرك والوجهة وتاريخ الرحلة وموعدها وعدد الركاب والحقائب وفئة الخدمة وأي تفاصيل لازمة لطبيعة الانتقال. وقد نطلب استيضاحًا إذا كانت بعض البيانات غير مكتملة.'],
      ['الاتفاقات الخاصة', 'إذا تضمن الطلب ترتيبًا خاصًا، فينبغي توضيحه والاتفاق عليه كتابةً قبل اعتماد الحجز، حتى تكون تفاصيل الخدمة مفهومة للطرفين.']
    ]
  },
  'pricing-quotes': {
    title: 'السعر وعرض السعر',
    intro: 'وضوح التكلفة جزء أساسي من قرار الحجز. لذلك نميز بين المسارات التي لها سعر معتمد ظاهر، والطلبات التي تحتاج إلى مراجعة وعرض سعر مستقل.',
    seo: 'سياسة أسعار الليموزين وعروض الأسعار للمسارات غير المدرجة لدى الوكيل لخدمات الليموزين.',
    sections: [
      ['السعر المعروض على الموقع', 'يظهر السعر عندما يكون المسار وفئة الخدمة مدرجين ضمن الأسعار المعتمدة والمتاحة على الموقع. ويُقرأ السعر في ضوء تفاصيل الطلب والفئة المحددة والبيانات التي أدخلها العميل.'],
      ['المسارات غير المدرجة', 'إذا لم يكن للمسار أو لطبيعة الرحلة سعر مسجل، يُعامل الطلب باعتباره طلب عرض سعر. تراجع الشركة تفاصيله ثم توضح التكلفة المقترحة قبل طلب موافقة العميل.'],
      ['متى يصبح عرض السعر معتمدًا؟', 'لا يصبح عرض السعر ملزمًا بمجرد إرساله؛ بل بعد موافقة العميل عليه وتأكيد الشركة للطلب وفق التوافر والتفاصيل المتفق عليها.'],
      ['تغيير تفاصيل الرحلة', 'قد يستلزم تغيير نقطة التحرك أو الوجهة أو مدة الخدمة أو فئة الانتقال مراجعة السعر من جديد. ولا يُعتمد أي تعديل مالي قبل توضيحه للعميل والحصول على موافقته.']
    ]
  },
  'service-category': {
    title: 'فئة الخدمة والسيارة',
    intro: 'يعرض الموقع فئات خدمة مصممة لاحتياجات مختلفة؛ فالاختيار يكون لطبيعة التجربة والسعة المطلوبة، وليس لحجز موديل سيارة بعينه.',
    seo: 'تعرف على اختيار فئة الليموزين والسيارة المتاحة وفق احتياج الرحلة لدى الوكيل.',
    sections: [
      ['اختيار الفئة', 'يختار العميل فئة الخدمة التي تناسب طبيعة انتقاله وعدد الركاب والحقائب ومستوى الخدمة المطلوب. وتوضح صفحات الفئات نطاق الاستخدام والمعلومات المتاحة عنها.'],
      ['تحديد السيارة', 'تحدد الشركة السيارة المتاحة ضمن الفئة المختارة وفق السعة والتوافر وقت التنفيذ ومتطلبات الرحلة. عرض صورة سيارة ضمن صفحة الفئة يوضح طبيعة الفئة بصريًا، ولا يمثل في حد ذاته تعهدًا بتخصيص موديل بعينه.'],
      ['الاتفاق المحدد', 'إذا وافقت الشركة كتابةً على تخصيص سيارة أو ترتيب محدد بعينه، فيُعتد بما تم الاتفاق عليه صراحةً عند تأكيد الحجز.'],
      ['ملاءمة الفئة', 'إذا أظهرت بيانات الركاب أو الأمتعة أن الفئة المختارة لا تناسب الرحلة، فقد تقترح الشركة فئة أخرى أو بديلًا ملائمًا قبل التأكيد.']
    ]
  },
  'passengers-luggage': {
    title: 'الركاب والحقائب',
    intro: 'اختيار الفئة المناسبة لا يعتمد على عدد المقاعد وحده؛ فعدد الحقائب وأحجامها جزء من حساب السعة الفعلية للرحلة.',
    seo: 'سياسة عدد الركاب والحقائب وسعة سيارات الليموزين والفان لدى الوكيل.',
    sections: [
      ['إدخال العدد الفعلي', 'يرجى تسجيل العدد المتوقع للركاب والحقائب بدقة عند تقديم الطلب، مع توضيح الأمتعة كبيرة الحجم أو أي متطلبات غير معتادة.'],
      ['تقييم السعة', 'تراجع الشركة ملاءمة الفئة وفق عدد الركاب والحقائب معًا، لأن توافر المقاعد وحده لا يعني بالضرورة وجود مساحة كافية للأمتعة.'],
      ['إذا تغير العدد', 'إذا طرأ تغيير على عدد الركاب أو الحقائب بعد إرسال الطلب، يرجى إبلاغ الشركة قبل موعد التنفيذ. وقد يستلزم التغيير تعديل فئة الخدمة أو مراجعة السعر والتوافر.'],
      ['قبل تأكيد الرحلة', 'لا يتم اعتماد ترتيب غير ملائم للسعة. وتُوضح أي حاجة إلى فئة مختلفة للعميل قبل تثبيت الحجز.']
    ]
  },
  'schedule-pickup': {
    title: 'المواعيد ونقاط التحرك',
    intro: 'تبدأ دقة ترتيب الرحلة من صحة بياناتها. العنوان الواضح والموعد الصحيح ورقم الرحلة الجوية عند الحاجة تساعد على تنسيق عملية الاستقبال والتحرك.',
    seo: 'إرشادات مواعيد الليموزين ونقاط الالتقاء وبيانات رحلات الطيران.',
    sections: [
      ['بيانات الرحلة', 'يرجى إدخال تاريخ الرحلة وموعدها ونقطة التحرك والوجهة والعنوان بصورة واضحة، مع إضافة رقم الرحلة الجوية في خدمات الاستقبال من المطار عند انطباق ذلك.'],
      ['مسؤولية دقة البيانات', 'يعتمد تنسيق الخدمة على البيانات التي يقدمها العميل. لذلك تقع مسؤولية مراجعتها والتأكد من صحتها على مقدم الطلب قبل إرسال الحجز.'],
      ['تحديث أي تغيير', 'عند تغيير موعد الطيران أو العنوان أو الوجهة أو نقطة الالتقاء، يجب إبلاغ الشركة فور العلم بالتغيير حتى يمكن مراجعة إمكانية تعديل الترتيبات.'],
      ['تأكيد نقطة الالتقاء', 'تُراجع تفاصيل نقطة الالتقاء ضمن تأكيد الحجز، ويُرجى الالتزام بما يتم الاتفاق عليه في التواصل النهائي.']
    ]
  },
  'changes-cancellation': {
    title: 'التعديل والإلغاء',
    intro: 'قد تتغير الخطط؛ والأفضل أن يصلنا التغيير مبكرًا حتى نراجع أثره على توافر الخدمة وترتيبات التنفيذ.',
    seo: 'كيفية تعديل أو إلغاء حجز الليموزين لدى الوكيل، وشروط الاتفاق على أي رسوم.',
    sections: [
      ['قناة طلب التعديل أو الإلغاء', 'يتم طلب تعديل الحجز أو إلغائه من خلال التواصل المباشر مع الشركة على الرقم المنشور أو عبر واتساب من خلال الموقع. ويرجى ذكر بيانات الحجز لتحديد الطلب المقصود.'],
      ['التعديلات وتوافر الخدمة', 'يخضع قبول تعديل الموعد أو المسار أو فئة الخدمة لتوافر الإمكانات اللازمة وقت طلب التغيير، وقد تستلزم التفاصيل الجديدة إعادة مراجعة السعر.'],
      ['الرسوم والشروط المالية', 'أي رسوم أو شروط مالية خاصة بالإلغاء أو الانتظار أو تغيير المسار يجب توضيحها للعميل والاتفاق عليها قبل تأكيد الحجز. لا تفرض هذه الصفحة رسومًا تلقائية أو غير معلنة.'],
      ['التواصل المبكر', 'كلما وصل طلب التعديل أو الإلغاء مبكرًا، زادت فرصة مراجعة البدائل المتاحة. ولا يُعد إرسال طلب التغيير موافقة نهائية عليه إلا بعد رد الشركة.']
    ]
  },
  'waiting-emergencies': {
    title: 'الانتظار والظروف الطارئة',
    intro: 'تختلف ترتيبات الانتظار باختلاف نوع الرحلة ومكان التنفيذ. لذلك يتم توضيح المدة وأي تكلفة مرتبطة بها ضمن الاتفاق قبل تأكيد الحجز.',
    seo: 'سياسة انتظار سيارات الليموزين والتعامل مع تأخر الرحلات والظروف الطارئة.',
    sections: [
      ['ترتيبات الانتظار', 'تُحدد مدة الانتظار وطريقة احتسابها، إن وجدت، عند تأكيد الحجز بحسب طبيعة الرحلة ومكان التنفيذ. ولا تنشئ هذه الصفحة مدة مجانية أو رسومًا غير متفق عليها.'],
      ['تأخر الرحلات الجوية', 'في خدمات المطارات، يرجى إدخال رقم الرحلة الجوية بدقة وإبلاغ الشركة بأي تحديث متاح بشأن موعد الوصول. ويتم التعامل مع التأخير وفق الترتيبات التي تم الاتفاق عليها عند التأكيد.'],
      ['الازدحام وإغلاق الطرق', 'قد تؤثر حركة المرور أو التحويلات أو إغلاق الطرق أو الظروف الجوية أو الأحداث الطارئة على زمن الوصول. تتواصل الشركة مع العميل عند ظهور ما يؤثر جوهريًا على ترتيبات الرحلة.'],
      ['الإجراء الممكن', 'عند حدوث ظرف خارج عن السيطرة، يعمل الطرفان على تنسيق الإجراء الممكن وفق الوضع الفعلي والتوافر، مع توضيح أي تغيير في الخدمة أو التكلفة قبل اعتماده.']
    ]
  },
  payment: {
    title: 'الدفع',
    intro: 'تتم مناقشة وسيلة السداد وتوقيته مباشرة عند تأكيد تفاصيل الرحلة. الموقع مخصص حاليًا لإرسال طلب الخدمة ومراجعته، وليس لتحصيل دفعة إلكترونية مقدمة.',
    seo: 'طرق دفع خدمات الليموزين لدى الوكيل، وتوضيح عدم تحصيل الموقع مدفوعات إلكترونية مقدمة حاليًا.',
    sections: [
      ['الدفع عبر الموقع', 'لا يجمع الموقع مدفوعات إلكترونية مقدمة في الوقت الحالي، ولا يُطلب من العميل إدخال بيانات بطاقة بنكية أو بيانات مالية حساسة ضمن نموذج الحجز.'],
      ['الاتفاق على السداد', 'يتم الاتفاق مع العميل على وسيلة السداد وتوقيته عند تأكيد الحجز، وتُوضح التفاصيل ضمن التواصل المتعلق بالرحلة.'],
      ['تغيّر تفاصيل الخدمة', 'إذا تغير نطاق الخدمة أو المسار أو مدتها بما يؤثر على التكلفة، تتم مراجعة التفاصيل مع العميل والاتفاق على أي قيمة معدلة قبل تنفيذ التغيير.'],
      ['إثبات الاتفاق', 'يرجى الاحتفاظ برسائل تأكيد الحجز وأي اتفاق مكتوب متعلق بالسعر أو وسيلة السداد للرجوع إليه عند الحاجة.']
    ]
  },
  'customer-responsibilities': {
    title: 'مسؤوليات العميل',
    intro: 'نجاح الانتقال يبدأ بتعاون واضح بين العميل والشركة. وتساعد المعلومات الدقيقة والاستعداد في الموعد المتفق عليه على تنفيذ الخدمة بالصورة المحددة.',
    seo: 'مسؤوليات العميل قبل وأثناء رحلة الليموزين لضمان تنفيذ تفاصيل الحجز المتفق عليها.',
    sections: [
      ['صحة المعلومات', 'يلتزم العميل بتقديم بيانات صحيحة ومكتملة عن المسار والموعد وعدد الركاب والحقائب ووسائل التواصل وأي متطلبات خاصة مرتبطة بالرحلة.'],
      ['الاستعداد في نقطة التحرك', 'يرجى التواجد في نقطة التحرك المتفق عليها في الموعد المحدد، وإتاحة وسيلة اتصال فعالة لتنسيق الوصول أو الالتقاء عند الحاجة.'],
      ['السلامة داخل السيارة', 'يلتزم جميع الركاب بتعليمات السلامة المعمول بها داخل السيارة، واستخدام أحزمة الأمان، وعدم القيام بتصرفات تعرض الركاب أو السائق أو المركبة للخطر.'],
      ['الإبلاغ عن المستجدات', 'يجب إبلاغ الشركة بأي تغيير في البيانات أو أي احتياج خاص قد يؤثر على ملاءمة السيارة أو ترتيبات الرحلة، وذلك قبل التنفيذ كلما أمكن.']
    ]
  },
  'communication-complaints': {
    title: 'التواصل والشكاوى',
    intro: 'التواصل المباشر يتيح مراجعة التفاصيل من مصدرها، سواء كان الأمر استفسارًا قبل الحجز أو تعديلًا مطلوبًا أو ملاحظة بعد انتهاء الخدمة.',
    seo: 'طرق التواصل مع الوكيل لخدمات الليموزين للاستفسارات وتعديلات الحجز والشكاوى.',
    sections: [
      ['للاستفسارات والحجوزات', 'يمكن التواصل مع الشركة على الرقم +201000053774 أو عبر واتساب من خلال الموقع، مع توضيح الوجهة والموعد وفئة الخدمة المطلوبة.'],
      ['لطلب تعديل', 'يرجى إرسال بيانات الحجز والتفصيل المطلوب تغييره. ويظل التعديل معلقًا إلى أن تراجع الشركة إمكانية تنفيذه وتؤكده للعميل.'],
      ['للملاحظات والشكاوى', 'يمكن إرسال الملاحظة مع تاريخ الرحلة وبيانات الحجز ووصف واضح لما حدث، حتى تتمكن الشركة من مراجعتها والرد بشأنها.'],
      ['التواصل الواضح', 'نحرص على أن تكون المعلومات المتعلقة بالخدمة والسعر وأي تغيير جوهري واضحة قبل اعتمادها، ونشجع العميل على طلب التوضيح قبل تأكيد أي ترتيب غير مفهوم.']
    ]
  },
  'terms-updates': {
    title: 'تحديث الشروط',
    intro: 'قد تتطور الخدمات وإجراءات التشغيل بمرور الوقت. وتوضح هذه الصفحة كيفية التعامل مع النسخة المنشورة من الشروط والاتفاقات الخاصة المرتبطة بالحجز.',
    seo: 'النسخة السارية من سياسة الشركة وشروط خدمة الليموزين لدى الوكيل.',
    sections: [
      ['مراجعة السياسة', 'يجوز للشركة تحديث سياسة الشركة وشروط الخدمة عند تطوير الخدمات أو إجراءات التشغيل أو عند الحاجة إلى توضيح أحكامها.'],
      ['النسخة المرتبطة بالطلب', 'تسري النسخة المنشورة وقت تقديم طلب الحجز، مع مراعاة أي اتفاق خاص تم تأكيده كتابةً مع العميل.'],
      ['الاتفاقات الخاصة', 'إذا تضمن الحجز ترتيبًا خاصًا يختلف عن الوصف العام في هذه الصفحة، فينبغي أن يكون محددًا وواضحًا ومؤكدًا كتابةً من الشركة والعميل.'],
      ['الاستفسار قبل الإرسال', 'إذا كان أي بند غير واضح أو كانت طبيعة الرحلة تتطلب ترتيبًا مختلفًا، يمكن التواصل مع الشركة قبل إرسال الطلب للحصول على توضيح.']
    ]
  }
};

const pageContent = {
  about: {
    eyebrow: 'AL WAKEEL · OUR STORY', title: 'من نحن',
    intro: 'الوكيل لخدمات الليموزين شركة متخصصة في خدمات الانتقال الخاص، تنطلق من الإسكندرية لتربط عملاءها بالمطارات والوجهات الرئيسية داخل مصر.',
    sections: [
      ['حضور يبدأ من الإسكندرية', 'نقدم خدمات انتقال خاصة من الإسكندرية إلى مطار برج العرب ومطاري القاهرة وسفنكس، إلى جانب الرحلات بين المدن والوجهات المتاحة وفق تفاصيل كل طلب.'],
      ['خدمات تُبنى حول الرحلة', 'نرتب فئات متنوعة من خدمات الليموزين، من سيارات السيدان إلى الفئات العائلية والفاخرة والفان، مع مراعاة عدد الركاب والحقائب وطبيعة المسار.'],
      ['خبرة في مجال النقل الخاص', 'نركز على وضوح تفاصيل الرحلة والتواصل المباشر قبل تأكيد الحجز، مع الاهتمام بتناسق مستوى الخدمة عبر مختلف فئات الانتقال.'],
      ['كيف نعمل؟', 'تبدأ الرحلة بتحديد نقطة التحرك والوجهة والموعد وعدد الركاب والحقائب. بعد مراجعة التفاصيل، نوضح الفئة المتاحة والسعر أو نقدم عرض سعر للمسارات التي تحتاج إلى مراجعة خاصة.']
    ]
  },
  vision: {
    eyebrow: 'OUR VISION & MISSION', title: 'رؤيتنا ورسالتنا',
    intro: 'نطمح إلى أن تكون تجربة الانتقال الخاص أكثر وضوحًا وسلاسة، وأن تصبح خدمات الليموزين امتدادًا منظمًا لرحلة العميل، لا مجرد وسيلة للوصول.',
    sections: [
      ['رؤيتنا', 'أن نرسخ مكانة الوكيل لخدمات الليموزين كاسم موثوق في خدمات النقل الخاص والانتقالات التنفيذية، وأن نوسع نطاق خدماتنا مع الحفاظ على مستوى متسق من العناية بالتفاصيل.'],
      ['رسالتنا', 'تقديم تجربة انتقال خاصة تبدأ بفهم احتياج العميل، واختيار فئة الخدمة الملائمة، وشرح تفاصيل الرحلة والتكلفة قبل تأكيدها.'],
      ['ما نؤمن به', 'الوضوح في الاتفاق، احترام وقت العميل، حسن التواصل، والعناية بتفاصيل الرحلة من لحظة طلب الخدمة وحتى انتهائها.'],
      ['طموحنا', 'تطوير خدماتنا وأدوات الحجز والتواصل باستمرار، وبناء علاقات طويلة الأمد مع الأفراد والعائلات وقطاع الأعمال.']
    ]
  },
  'privacy-policy': {
    eyebrow: 'PRIVACY & DATA', title: 'سياسة الخصوصية',
    intro: 'توضح هذه السياسة كيف يتعامل الوكيل لخدمات الليموزين مع البيانات التي يقدمها زوار الموقع والعملاء عند الاستفسار أو طلب الحجز أو استخدام حساب العميل.',
    sections: [
      ['البيانات التي قد نجمعها', 'قد تشمل الاسم ووسائل التواصل، وبيانات حساب Google عند اختيار تسجيل الدخول، وتفاصيل الرحلة مثل نقطة التحرك والوجهة والموعد وعدد الركاب والحقائب، وأي معلومات يختار العميل إرسالها ضمن الطلب.'],
      ['كيف نستخدم البيانات', 'نستخدم البيانات لمراجعة طلب الحجز، والتواصل بشأن تفاصيل الرحلة والسعر والتوافر، وإدارة الحجوزات وسجل العميل، والرد على الاستفسارات وتحسين تشغيل الموقع.'],
      ['مشاركة البيانات', 'لا نبيع البيانات الشخصية. وقد نشارك الحد الأدنى اللازم من تفاصيل الرحلة مع السائق أو مقدم الخدمة المكلف بتنفيذ الطلب، أو مع مزودي التقنية اللازمين لتشغيل الموقع وخدمات الحساب والحجز، أو عندما يفرض القانون ذلك.'],
      ['التخزين والحماية', 'نتخذ تدابير تقنية وتنظيمية معقولة لحماية البيانات، لكن لا توجد وسيلة نقل أو تخزين إلكتروني يمكن ضمان أمنها بصورة مطلقة. ويُرجى عدم إرسال بيانات بطاقات الدفع أو كلمات المرور أو معلومات شديدة الحساسية عبر نماذج الحجز أو المحادثات.'],
      ['الاحتفاظ بالبيانات', 'نحتفظ بالبيانات للمدة اللازمة لإدارة الطلبات والحسابات والالتزامات التشغيلية والقانونية، ثم نحذفها أو نحد من استخدامها عندما لا تعود هناك حاجة مشروعة للاحتفاظ بها، مع مراعاة النسخ الاحتياطية ومتطلبات القانون.'],
      ['حساب العميل', 'يمكن للعميل مراجعة بيانات الحساب الأساسية المتاحة له من صفحة بروفايل العميل. ولطلب تصحيح بيانات أو الاستفسار عن التعامل معها، يمكن التواصل مع الشركة على رقم الهاتف المنشور بالموقع.'],
      ['الخدمات الخارجية', 'قد يعتمد الموقع على خدمات تقنية خارجية لتسجيل الدخول والاستضافة وقواعد البيانات. ويخضع استخدام تلك الخدمات لشروط وسياسات مزوديها، إلى جانب هذه السياسة.'],
      ['التحديثات والتواصل', 'قد نحدث هذه السياسة عند تطوير الخدمات أو تغير المتطلبات القانونية. وتُنشر النسخة الأحدث على هذه الصفحة. للاستفسارات المتعلقة بالخصوصية: +201000053774.']
    ]
  }
} as const;

interface CompanyPageProps { slug: CompanyPageSlug; onBack: () => void; }

export const CompanyPage: React.FC<CompanyPageProps> = ({ slug, onBack }) => {
  const isPolicyIndex = slug === 'company-policy';
  const detail = !isPolicyIndex && slug in policyDetails ? policyDetails[slug as PolicyDetailSlug] : null;
  const general = slug === 'about' || slug === 'vision' || slug === 'privacy-policy' ? pageContent[slug] : null;
  const pageTitle = isPolicyIndex ? 'سياسة الشركة وشروط الخدمة' : detail?.title || general?.title || 'سياسة الشركة وشروط الخدمة';
  const intro = isPolicyIndex
    ? 'وضوح التفاصيل هو بداية كل تجربة مميزة. تعرّف على الإطار الذي ينظم طلب الخدمة وتأكيد الرحلة والتعامل مع مختلف تفاصيلها.'
    : detail?.intro || general?.intro || '';
  const description = detail?.seo || intro;
  const sections = detail?.sections || general?.sections || [];
  const Icon = slug === 'about' ? Building2 : slug === 'vision' ? Compass : slug === 'privacy-policy' ? ShieldCheck : FileText;

  useEffect(() => {
    const origin = 'https://al-wakeel-limousine.pages.dev';
    const pageUrl = `${origin}/${slug}`;
    const previousTitle = document.title;

    const managedMeta = [
      ['name', 'description', description],
      ['property', 'og:type', 'website'],
      ['property', 'og:locale', 'ar_EG'],
      ['property', 'og:site_name', 'Al Wakeel Limousine'],
      ['property', 'og:title', `${pageTitle} | Al Wakeel Limousine`],
      ['property', 'og:description', description],
      ['property', 'og:url', pageUrl],
      ['property', 'og:image', `${origin}/og/al-wakeel-home.jpg`],
      ['property', 'og:image:alt', 'الوكيل لخدمات الليموزين والنقل الخاص'],
      ['name', 'twitter:card', 'summary_large_image'],
      ['name', 'twitter:title', `${pageTitle} | Al Wakeel Limousine`],
      ['name', 'twitter:description', description],
      ['name', 'twitter:image', `${origin}/og/al-wakeel-home.jpg`],
    ] as const;

    const previousMeta = managedMeta.map(([attribute, key]) => {
      const selector = `meta[${attribute}="${key}"]`;
      const element = document.head.querySelector(selector) as HTMLMetaElement | null;
      return { selector, element, existed: Boolean(element), content: element?.content ?? '' };
    });

    const descriptionTag = document.head.querySelector('meta[name="description"]') as HTMLMetaElement | null;
    const canonical = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    const previousCanonical = canonical?.href || '';
    const canonicalLink = canonical || document.createElement('link');
    canonicalLink.rel = 'canonical';
    canonicalLink.href = pageUrl;
    if (!canonicalLink.parentNode) document.head.appendChild(canonicalLink);

    document.title = `${pageTitle} | Al Wakeel Limousine`;
    managedMeta.forEach(([attribute, key, content]) => {
      let element = document.head.querySelector(`meta[${attribute}="${key}"]`) as HTMLMetaElement | null;
      if (!element) {
        element = document.createElement('meta');
        element.setAttribute(attribute, key);
        document.head.appendChild(element);
      }
      element.content = content;
    });

    // Replace the static prerendered WebPage schema during hydration, avoiding duplicate graph nodes.\n    document.head.querySelector('#aw-company-prerender-schema')?.remove();\n\n    const schemaScript = document.createElement('script');
    schemaScript.type = 'application/ld+json';
    schemaScript.dataset.companyPolicySchema = 'true';
    const breadcrumbItems = [
      { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: `${origin}/` },
      { '@type': 'ListItem', position: 2, name: 'سياسة الشركة وشروط الخدمة', item: `${origin}/company-policy` },
    ];
    if (!isPolicyIndex && detail) breadcrumbItems.push({ '@type': 'ListItem', position: 3, name: pageTitle, item: pageUrl });
    const pageNode: Record<string, unknown> = {
      '@type': 'WebPage',
      '@id': `${pageUrl}#webpage`,
      url: pageUrl,
      name: `${pageTitle} | Al Wakeel Limousine`,
      description,
      inLanguage: 'ar-EG',
      isPartOf: { '@id': `${origin}/#website` },
      about: { '@id': `${origin}/#organization` },
      breadcrumb: { '@id': `${pageUrl}#breadcrumb` },
    };
    if (isPolicyIndex) {
      pageNode.mainEntity = {
        '@type': 'ItemList',
        name: 'بنود سياسة الشركة وشروط الخدمة',
        numberOfItems: policyItems.length,
        itemListElement: policyItems.map((item, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: item.title,
          url: `${origin}/${item.slug}`,
        })),
      };
    }
    schemaScript.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        pageNode,
        { '@type': 'BreadcrumbList', '@id': `${pageUrl}#breadcrumb`, itemListElement: breadcrumbItems },
      ],
    });
    document.head.appendChild(schemaScript);

    return () => {
      schemaScript.remove();
      document.title = previousTitle;
      previousMeta.forEach(({ selector, element, existed, content }) => {
        const current = document.head.querySelector(selector) as HTMLMetaElement | null;
        if (existed && current) current.content = content;
        else current?.remove();
      });
      if (previousCanonical) canonicalLink.href = previousCanonical;
      else canonicalLink.remove();
      if (descriptionTag && !previousMeta.some((item) => item.selector === 'meta[name="description"]' && item.existed)) descriptionTag.remove();
    };
  }, [pageTitle, description, slug, isPolicyIndex, detail]);

  return (
    <main className="min-h-[70vh] bg-[#171717] text-[#F6F5F1]">
      <section className="relative overflow-hidden border-b border-[#C9A96B]/20 bg-[radial-gradient(ellipse_at_85%_0%,rgba(201,169,107,.18),transparent_45%),linear-gradient(145deg,#222222,#171717_65%)]">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-16 text-right">
          <button onClick={onBack} className="inline-flex items-center gap-2 text-sm text-[#C9A96B] hover:text-[#DFC89B] mb-8">
            <ArrowRight className="w-4 h-4" /> العودة للرئيسية
          </button>
          <div className="flex items-center gap-2 text-[#C9A96B] text-xs tracking-widest mb-4" dir="ltr">
            <Icon className="w-4 h-4" /> {isPolicyIndex || detail ? 'SERVICE POLICY & CLIENT GUIDELINES' : general && slug === 'about' ? 'AL WAKEEL · OUR STORY' : general && slug === 'vision' ? 'OUR VISION & MISSION' : 'PRIVACY & DATA'}
          </div>
          <h1 className="font-page-title text-white mb-4">{pageTitle}</h1>
          <p className="font-body text-[#C6C6C0] max-w-3xl leading-8">{intro}</p>
          {isPolicyIndex && <p className="font-body text-[#C9A96B] text-sm mt-5">11 بندًا توضح إطار التعامل مع رحلتك، من أول طلب وحتى ما بعد التنفيذ.</p>}
        </div>
      </section>

      {isPolicyIndex ? (
        <section className="max-w-5xl mx-auto px-5 sm:px-8 py-9 sm:py-12">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            {policyItems.map((item) => {
              const ItemIcon = item.icon;
              return (
                <a key={item.slug} href={`/${item.slug}`} className="group relative flex min-h-[150px] items-start gap-4 rounded-2xl border border-[#C9A96B]/20 bg-gradient-to-br from-[#252525] to-[#1C1C1C] p-5 sm:p-6 text-right transition duration-300 hover:-translate-y-1 hover:border-[#C9A96B]/55 hover:shadow-[0_18px_42px_rgba(0,0,0,.22)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A96B]">
                  <span className="font-latin text-xs tracking-widest text-[#C9A96B] pt-1">{item.number}</span>
                  <span className="flex-1">
                    <span className="flex items-center gap-2 text-white font-card-heading mb-2"><ItemIcon className="w-4 h-4 text-[#C9A96B]" />{item.title}</span>
                    <span className="block font-body text-sm leading-7 text-[#B7B7B7]">{item.summary}</span>
                    <span className="inline-flex items-center gap-1 mt-3 text-xs text-[#C9A96B]">اقرأ التفاصيل <ChevronLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" /></span>
                  </span>
                </a>
              );
            })}
          </div>
          <p className="font-body text-xs text-[#9A9A96] leading-7 mt-7">هذه الصفحة تعرض الإطار العام للخدمة. وتُراجع التفاصيل الخاصة بكل رحلة وتُعتمد عند تأكيد الحجز.</p>
        </section>
      ) : (
        <section className="max-w-5xl mx-auto px-5 sm:px-8 py-9 sm:py-12">
          <div className="space-y-4">
            {sections.map(([heading, body], index) => (
              <article key={heading} className="rounded-2xl border border-[#C9A96B]/20 bg-[#222222]/65 p-5 sm:p-7 text-right">
                <div className="flex items-start gap-3">
                  <span className="font-latin text-xs text-[#C9A96B] pt-1">{String(index + 1).padStart(2, '0')}</span>
                  <div><h2 className="font-card-heading text-white mb-2">{heading}</h2><p className="font-body text-[#B7B7B7] leading-8">{body}</p></div>
                </div>
              </article>
            ))}
          </div>
          {detail && (
            <a href="/company-policy" className="inline-flex items-center gap-2 mt-7 text-sm text-[#C9A96B] hover:text-[#DFC89B]"><ArrowRight className="w-4 h-4" /> العودة إلى جميع بنود السياسة</a>
          )}
        </section>
      )}

      <section className="max-w-5xl mx-auto px-5 sm:px-8 pb-10">
        <div className="rounded-2xl border border-[#C9A96B]/25 bg-[#101010] p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="text-right"><p className="font-card-heading text-white">الوكيل لخدمات الليموزين</p><p className="font-sub text-[#9A9A96] mt-1">للاستفسارات والتواصل المباشر</p></div>
          <a href="tel:+201000053774" className="inline-flex items-center gap-2 rounded-xl bg-[#C9A96B] text-[#171717] font-bold px-5 py-3"><Phone className="w-4 h-4" /> +201000053774</a>
        </div>
      </section>
    </main>
  );
};
