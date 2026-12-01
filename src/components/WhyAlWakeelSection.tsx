import React from 'react';
import { UserCheck, Clock, ShieldCheck, Route, ClipboardCheck } from 'lucide-react';
import { RevealBlock, CinematicSectionIntro } from './MotionCard';

const PILLARS = [
  {
    id: 'drivers',
    icon: UserCheck,
    titleAr: 'تنسيق استقبال يناسب رحلتك',
    descriptionAr: 'من استقبال المطار إلى نقطة الانطلاق، تُرتب تفاصيل الرحلة وفق بيانات الحجز وطبيعة الخدمة.',
  },
  {
    id: 'punctuality',
    icon: Clock,
    titleAr: 'تنسيق الرحلة وفق موعدك',
    descriptionAr: 'تُستخدم بيانات الموعد والوصول لتنسيق نقطة الاستقبال وتوقيت التحرك بما يناسب تفاصيل رحلتك.',
  },
  {
    id: 'privacy',
    icon: ShieldCheck,
    titleAr: 'رحلة خاصة بك وبمرافقيك',
    descriptionAr: 'تنتقل أنت ومرافقوك في رحلة خاصة لا يشارككم فيها ركاب آخرون.',
  },
  {
    id: 'coordination',
    icon: Route,
    titleAr: 'كل تفاصيل انتقالك واضحة قبل التنفيذ',
    descriptionAr: 'تتحدد تفاصيل الانتقال من نقطة الانطلاق إلى الوجهة، بما في ذلك أي توقفات يتم الاتفاق عليها مسبقًا.',
  },
  {
    id: 'management',
    icon: ClipboardCheck,
    titleAr: 'السعر واضح قبل إرسال الطلب',
    descriptionAr: 'راجع سعر المسار المعتمد أو اطلب عرض سعر، ثم استكمل تفاصيلك مع فريق الحجز دون دفع إلكتروني مسبق.',
  },
];

export const WhyAlWakeelSection: React.FC = () => {
  return (
    <section
      id="why-al-wakeel"
      className="section-shell aw-editorial-section aw-editorial-paper bg-[#171717] border-t border-[#C9A96B]/15 text-[#F6F5F1]"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          
          {/* Editorial Intro Column */}
          <CinematicSectionIntro className="lg:col-span-4 space-y-3 text-right">
            <div className="flex items-center gap-2 text-[#C9A96B] font-label">
              <span className="w-5 h-px bg-[#C9A96B]/70 shrink-0" aria-hidden="true" />
              <span>لماذا الوكيل لخدمات الليموزين</span>
            </div>
            <h2 className="font-section-heading text-white">
              من اختيار الفئة إلى تفاصيل رحلة واضحة
            </h2>
            <p className="font-body text-[#9A9A96] leading-relaxed">
              اختيارك يبدأ من طبيعة الرحلة: عدد الركاب، والحقائب، والوجهة. حدّد فئة الليموزين الأقرب لاحتياجك، ثم راجع السعر المعروض أو اطلب عرض سعر إذا لم يكن المسار مدرجًا. السيارة الفعلية تُحدد وفق الفئة والتوافر، دون وعد بموديل بعينه.
            </p>
          </CinematicSectionIntro>

          {/* Minimal Line-Icon Pillars Grid */}
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
            {PILLARS.map((pillar, idx) => {
              const Icon = pillar.icon;
              return (
                <RevealBlock
                  key={pillar.id}
                  delayMs={idx * 55}
                  className={idx === PILLARS.length - 1 ? 'sm:col-span-2' : ''}
                >
                  <div className="aw-editorial-card h-full bg-[#252525]/80 border border-[#C9A96B]/20 rounded-2xl p-5 sm:p-6 flex items-start gap-4 text-right hover:border-[#C9A96B]/45 transition-colors">
                    <div className="w-10 h-10 rounded-xl bg-[#171717] border border-[#C9A96B]/30 flex items-center justify-center text-[#C9A96B] shrink-0 mt-0.5">
                      <Icon className="w-5 h-5 stroke-[1.75]" />
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="font-subheading text-white">{pillar.titleAr}</h3>
                      <p className="font-sub text-[#9A9A96] leading-relaxed">{pillar.descriptionAr}</p>
                    </div>
                  </div>
                </RevealBlock>
              );
            })}
          </div>

        </div>
      </div>
    </section>
  );
};
