import React from 'react';
import { PhoneCall, MapPin } from 'lucide-react';
import { RevealBlock, LuxuryTiltCard } from './MotionCard';
import { COMPANY_WHATSAPP_URL, COMPANY_TEL_HREF } from '../lib/companyContact';
import { COMPANY_ADDRESS_AR, COMPANY_ADDRESS_HISTORY_NOTICE_AR } from '../lib/companyInfo';

const OFFICIAL_ADDRESS_AR = COMPANY_ADDRESS_AR;

const WhatsAppGlyph: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5.016l-1.406 5.141 5.266-1.375c1.484.813 3.141 1.234 4.766 1.234 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.813 14.125c-.25.703-1.438 1.344-2 1.422-.516.078-1.172.109-1.891-.125-.438-.141-1-.328-1.719-.641-3.031-1.313-5-4.375-5.156-4.578-.156-.203-1.234-1.641-1.234-3.125 0-1.484.781-2.219 1.063-2.516.281-.297.609-.375.813-.375.203 0 .406.016.578.016.188 0 .438-.078.688.531.25.609.859 2.094.938 2.25.078.156.125.344.031.547-.094.203-.141.328-.297.5-.156.172-.313.391-.453.531-.156.156-.313.328-.141.641.172.313.781 1.297 1.672 2.094 1.156 1.031 2.125 1.344 2.438 1.5.313.156.5.125.688-.094.188-.219.797-.938 1.016-1.25.219-.313.422-.266.719-.156.297.109 1.891.891 2.219 1.047.328.156.547.234.625.359.078.125.078.734-.172 1.438z" />
  </svg>
);

export const ContactSection: React.FC = () => {
  return (
    <section
      id="contact"
      className="section-shell aw-editorial-section aw-editorial-dark bg-[#252525]/45 border-t border-[#C9A96B]/15 text-[#F6F5F1]"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 sm:mb-10">
          <div className="space-y-2 max-w-2xl text-right">
            <div className="flex items-center gap-2 text-[#C9A96B] font-label">
              <span className="w-5 h-px bg-[#C9A96B]/70 shrink-0" aria-hidden="true" />
              <span>التواصل الرسمي · الوكيل لخدمات الليموزين</span>
            </div>
            <h2 className="font-section-heading text-white">
              تواصل لترتيب تفاصيل رحلتك
            </h2>
            <p className="font-body text-[#9A9A96]">
              لو محتاج سيارة خاصة من الإسكندرية إلى مطار برج العرب أو القاهرة، أو استقبالًا من المطار إلى عنوانك، أرسل اتجاه الرحلة والعنوان والموعد وعدد الركاب والحقائب إلى فريق الحجز لمراجعة الفئة والسعر.
            </p>
          </div>

        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
          
          {/* 1. Official Telephone */}
          <RevealBlock delayMs={0} className="h-full">
            <LuxuryTiltCard
              enableTilt={false}
              className="aw-editorial-card h-full bg-[#171717] border border-[#C9A96B]/25 hover:border-[#C9A96B]/55 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5 text-right"
            >
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-[#252525] border border-[#C9A96B]/30 flex items-center justify-center text-[#C9A96B]">
                  <PhoneCall className="w-5 h-5 stroke-[1.75]" />
                </div>
                <div>
                  <h3 className="font-card-heading text-white">استفسار عن الفئات أو عرض سعر</h3>
                  <p className="font-sub text-[#9A9A96] mt-1">
                    اسأل عن توصيل مطار برج العرب أو مطار القاهرة، أو استقبال مطار العلمين DBB، وسنراجع تفاصيل المسار والفئة والسعر قبل تأكيد الرحلة.
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-[#C9A96B]/15">
                <a
                  href={COMPANY_TEL_HREF}
                  className="inline-flex items-center gap-2 text-base sm:text-lg font-bold text-[#C9A96B] hover:text-[#DFC89B] transition-colors py-1"
                >
                  <span>اتصال مباشر بمكتب الحجز</span>
                </a>
              </div>
            </LuxuryTiltCard>
          </RevealBlock>

          {/* 2. Official WhatsApp */}
          <RevealBlock delayMs={70} className="h-full">
            <LuxuryTiltCard
              enableTilt={false}
              className="h-full bg-[#171717] border border-[#C9A96B]/25 hover:border-[#C9A96B]/55 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5 text-right"
            >
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-[#252525] border border-[#C9A96B]/30 flex items-center justify-center text-[#C9A96B]">
                  <WhatsAppGlyph className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-card-heading text-white">واتساب</h3>
                  <p className="font-sub text-[#9A9A96] mt-1">
                    أرسل تفاصيل نقطة التحرك والوجهة والموعد والركاب والحقائب، وسنراجع المسار والسعر معك.
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-[#C9A96B]/15">
                <a
                  href={COMPANY_WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="aw-premium-cta w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#C9A96B] hover:bg-[#d4b679] text-[#171717] font-bold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                >
                  <WhatsAppGlyph className="w-4 h-4 shrink-0" />
                  <span>تواصل لترتيب تفاصيل رحلتك عبر واتساب</span>
                </a>
              </div>
            </LuxuryTiltCard>
          </RevealBlock>

          {/* 3. Official Address */}
          <RevealBlock delayMs={140} className="h-full">
            <LuxuryTiltCard
              enableTilt={false}
              className="h-full bg-[#171717] border border-[#C9A96B]/25 hover:border-[#C9A96B]/55 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5 text-right"
            >
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-[#252525] border border-[#C9A96B]/30 flex items-center justify-center text-[#C9A96B]">
                  <MapPin className="w-5 h-5 stroke-[1.75]" />
                </div>
                <div>
                  <h3 className="font-card-heading text-white">عنواننا</h3>
                  <p className="font-sub text-[#9A9A96] mt-1">
                    مكتب الوكيل لخدمات الليموزين في منطقة رشدي بالإسكندرية.
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-[#C9A96B]/15">
                <p className="font-body text-[#F6F5F1] leading-relaxed select-text">
                  {OFFICIAL_ADDRESS_AR}
                </p>
                <p className="mt-2 text-xs leading-6 text-[#9A9A96]">{COMPANY_ADDRESS_HISTORY_NOTICE_AR}</p>
              </div>
            </LuxuryTiltCard>
          </RevealBlock>

        </div>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
          <article className="rounded-2xl border border-white/10 bg-[#171717] p-5 text-right">
            <h3 className="font-card-heading text-white">قبل إرسال الاستفسار</h3>
            <p className="mt-3 text-sm leading-7 text-[#9A9A96]">جهّز تاريخ الرحلة ووقت التحرك وعنوان البداية والنهاية وعدد الركاب والحقائب. إذا كان العنوان داخل حي أو قرية، اكتب اسم الشارع أو البوابة حتى نراجع المسار بدل الاعتماد على اسم المدينة وحده.</p>
          </article>
          <article className="rounded-2xl border border-white/10 bg-[#171717] p-5 text-right">
            <h3 className="font-card-heading text-white">في استقبال المطار</h3>
            <p className="mt-3 text-sm leading-7 text-[#9A9A96]">أرسل اسم المطار كما في التذكرة ورقم الرحلة وشركة الطيران وموعد الوصول ومبنى الركاب إن كان معلومًا، ثم حدد عنوان النزول النهائي. هذه التفاصيل تساعد على مراجعة نقطة الالتقاء والاتجاه الصحيح.</p>
          </article>
          <article className="rounded-2xl border border-white/10 bg-[#171717] p-5 text-right">
            <h3 className="font-card-heading text-white">متى يصبح الطلب حجزًا؟</h3>
            <p className="mt-3 text-sm leading-7 text-[#9A9A96]">إرسال رسالة أو نموذج يبدأ مراجعة الطلب ولا يثبت السيارة تلقائيًا. نراجع التوافر والفئة والسعر، ثم يصبح الحجز مؤكدًا بعد قبول الشركة والاتفاق على الموعد والعنوان وتفاصيل التنفيذ.</p>
          </article>
        </div>
      </div>
    </section>
  );
};
