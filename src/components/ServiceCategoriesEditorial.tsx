import React from 'react';
import { CategoryCapacity } from './CategoryCapacity';
import { LuggageIcon, PassengerIcon } from './icons/SiteIcons';
import type { CategoryCapacityDisplayAr } from '../data/serviceCategoriesContent';

const CATEGORIES: Array<{
  href: string;
  name: string;
  capacity: CategoryCapacityDisplayAr;
  use: string;
}> = [
  {href:'/services/sedan-comfort/',name:'سيدان مريحة',capacity:{kind:'single',lineAr:'حتى 3 ركاب و3 حقائب'},use:'للمسافر الفردي أو المجموعة الصغيرة عندما تكون الحمولة محدودة.'},
  {href:'/services/premium/',name:'بريميوم',capacity:{kind:'combinations',rows:[{passengersAr:'1–3 ركاب',luggageAr:'حتى 4 حقائب'},{passengersAr:'4 ركاب',luggageAr:'1–3 حقائب'},{passengersAr:'5 ركاب',luggageAr:'حقيبة واحدة'}]},use:'عندما تحتاج مساحة أوسع من السيدان ضمن تركيبات سعة محددة.'},
  {href:'/services/mini-van/',name:'ميني فان',capacity:{kind:'combinations',rows:[{passengersAr:'3 ركاب أو أقل',luggageAr:'5 حقائب'},{passengersAr:'5 ركاب',luggageAr:'حقيبة واحدة'}]},use:'للعائلات والرحلات التي تكون فيها مساحة الأمتعة عاملًا أساسيًا.'},
  {href:'/services/mini-van-premium/',name:'ميني فان فخمة',capacity:{kind:'combinations',rows:[{passengersAr:'3 ركاب أو أقل',luggageAr:'5 حقائب'},{passengersAr:'5 ركاب',luggageAr:'حقيبة واحدة'}]},use:'للاستقبال والضيافة الخاصة ضمن حدود الحمولة نفسها.'},
  {href:'/services/van/',name:'فان',capacity:{kind:'single',lineAr:'حتى 10 ركاب و10 حقائب'},use:'للمجموعات الأكبر عندما تسمح سعة المركبة وخط السير.'},
];

export const ServiceCategoriesEditorial: React.FC = () => (
  <section className="section-shell bg-[#171717] text-[#F6F5F1] border-t border-[#C9A96B]/20">
    <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8 space-y-8">
      <div className="max-w-3xl text-right">
        <p className="text-xs tracking-[0.18em] text-[#C9A96B]">CHOOSE YOUR CATEGORY</p>
        <h2 className="mt-3 text-2xl sm:text-3xl font-semibold text-white">اختيار سيارة الليموزين يبدأ من الركاب والحقائب</h2>
        <p className="mt-4 text-sm sm:text-base leading-8 text-[#B7B7B7]">
          لا تختَر الفئة من الصورة أو عدد المقاعد وحده. أدخل عدد الركاب والحقائب الفعلي، ثم قارن حدود السعة وطبيعة الاستخدام. حقيبة كبيرة أو عربة طفل قد تغير ملاءمة السيارة حتى لو ظل عدد القطع قليلًا.
        </p>
      </div>
      <p className="text-xs text-[#9A9A96] sm:hidden">اسحب الجدول أفقيًا لمشاهدة بقية الأعمدة.</p>
      <div className="overflow-x-auto rounded-2xl border border-white/10">
        <table className="w-full min-w-[680px] border-collapse text-right text-sm">
          <thead className="bg-[#242424] text-[#DFC89B]">
            <tr>
              <th className="p-4 font-semibold">الفئة</th>
              <th className="p-4 font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <PassengerIcon className="h-[18px] w-[18px] shrink-0 text-[#DFC89B]" />
                  <LuggageIcon className="h-[18px] w-[18px] shrink-0 text-[#DFC89B]" />
                  <span>السعة المعتمدة</span>
                </span>
              </th>
              <th className="p-4 font-semibold">متى تختارها؟</th>
            </tr>
          </thead>
          <tbody>
            {CATEGORIES.map((category) => (
              <tr key={category.href} className="border-t border-white/10 align-top">
                <td className="p-4"><a className="text-white underline decoration-[#C9A96B]/60 underline-offset-4 hover:text-[#DFC89B]" href={category.href}>{category.name}</a></td>
                <td className="p-4 leading-7 text-[#D1D1D1]"><CategoryCapacity display={category.capacity} variant="rows" /></td>
                <td className="p-4 leading-7 text-[#B7B7B7]">{category.use}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <article className="rounded-2xl border border-[#C9A96B]/20 bg-[#202020] p-5 text-right">
          <h3 className="font-semibold text-white">مثال: أربعة ركاب وأربع حقائب</h3>
          <p className="mt-3 text-sm leading-7 text-[#B7B7B7]">هذه التركيبة لا تدخل في حد بريميوم المنشور؛ فالحد لأربعة ركاب هو من حقيبة إلى ثلاث. راجع ميني فان أو فئة أخرى بعد توضيح أحجام الحقائب بدل الاعتماد على عدد المقاعد فقط.</p>
        </article>
        <article className="rounded-2xl border border-[#C9A96B]/20 bg-[#202020] p-5 text-right">
          <h3 className="font-semibold text-white">مثال: ثلاثة ركاب مع خمس حقائب</h3>
          <p className="mt-3 text-sm leading-7 text-[#B7B7B7]">هذه الحمولة تدخل ضمن الحد الأساسي للميني فان وميني فان فخمة. إذا كانت الحقائب كبيرة جدًا أو بينها معدات أو عربة طفل، اذكر ذلك عند الطلب لأن عدد القطع وحده لا يصف المساحة المطلوبة.</p>
        </article>
        <article className="rounded-2xl border border-[#C9A96B]/20 bg-[#202020] p-5 text-right">
          <h3 className="font-semibold text-white">متى تختار فئة فان؟</h3>
          <p className="mt-3 text-sm leading-7 text-[#B7B7B7]">عندما تكون المجموعة أكبر، يمكن مراجعة فئة فان حتى عشرة ركاب وعشر حقائب وفق الحد المنشور. لا يعني ذلك قبول حمولة تتجاوز الحد أو ضمان ترتيب خاص دون مراجعة مسبقة.</p>
        </article>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <article className="rounded-2xl border border-white/10 bg-[#202020] p-5">
          <h3 className="font-semibold text-white">السعر يتبع الفئة والمسار</h3>
          <p className="mt-3 text-sm leading-7 text-[#B7B7B7]">
            تظهر الأسعار المعتمدة عندما يكون المسار والفئة مدرجين في نظام الحجز. بعض فئات الميني فان والفان والوجهات غير المسعّرة تحتاج إلى عرض سعر بعد مراجعة التفاصيل. لا يُنقل سعر السيدان إلى فئة أخرى، ولا يُفترض أن سعر مطار برج العرب هو نفسه سعر القاهرة أو سفنكس.
          </p>
        </article>
        <article className="rounded-2xl border border-white/10 bg-[#202020] p-5">
          <h3 className="font-semibold text-white">الفئة لا تعني موديلًا مضمونًا</h3>
          <p className="mt-3 text-sm leading-7 text-[#B7B7B7]">
            تختار فئة الخدمة وسعتها، بينما يتحدد موديل السيارة الفعلي وفق التوافر ومتطلبات الرحلة. إذا كان لديك شرط خاص بموديل أو تجهيز محدد، اذكره قبل التأكيد حتى تتم مراجعة إمكانية توفيره والاتفاق عليه صراحة.
          </p>
        </article>
      </div>
      <p className="text-sm leading-7 text-[#B7B7B7] text-right">
        إذا كان احتياجك سيارة وسائق لعدة ساعات داخل الإسكندرية بدل انتقال من نقطة إلى أخرى، راجع <a className="text-[#DFC89B] underline underline-offset-4" href="/daily-rental/">باقات التأجير اليومي مع سائق</a>.
      </p>
    </div>
  </section>
);
