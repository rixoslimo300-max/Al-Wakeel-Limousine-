import React, { useEffect, useState } from 'react';
import { auth } from '../lib/firebaseAuth';
import { db, doc, onSnapshot } from '../lib/firebaseFirestore';
import { commitAdminAuditBatch } from '../lib/adminAudit';
import { pageContent, policyDetails, type PolicyDetailSlug } from '../data/companyPageContent';
import type { CompanyPageSlug } from './CompanyPage';

type ContentSection = { heading: string; body: string };
type ContentForm = {
  eyebrow: string;
  title: string;
  intro: string;
  seo: string;
  sections: ContentSection[];
  published: boolean;
};

const contentSlugs = [
  ...Object.keys(pageContent),
  ...Object.keys(policyDetails),
] as CompanyPageSlug[];

const pageLabels: Record<string, string> = {
  about: 'من نحن',
  vision: 'رؤيتنا ورسالتنا',
  'privacy-policy': 'سياسة الخصوصية',
  'el-alamein-airport': 'مطار العلمين الدولي',
  'booking-confirmation': 'طلب الحجز وتأكيده',
  'pricing-quotes': 'السعر وعرض السعر',
  'service-category': 'فئة الخدمة والسيارة',
  'passengers-luggage': 'الركاب والحقائب',
  'schedule-pickup': 'المواعيد ونقاط التحرك',
  'changes-cancellation': 'التعديل والإلغاء',
  'waiting-emergencies': 'الانتظار والظروف الطارئة',
  payment: 'الدفع',
  'customer-responsibilities': 'مسؤوليات العميل',
  'communication-complaints': 'التواصل والشكاوى',
  'terms-updates': 'تحديث الشروط',
};

function getDefaultContent(slug: CompanyPageSlug): ContentForm {
  if (slug in pageContent) {
    const page = pageContent[slug as keyof typeof pageContent];
    return {
      eyebrow: page.eyebrow,
      title: page.title,
      intro: page.intro,
      seo: page.intro,
      sections: page.sections.map(([heading, body]) => ({ heading, body })),
      published: true,
    };
  }
  const page = policyDetails[slug as PolicyDetailSlug];
  return {
    eyebrow: 'SERVICE POLICY & CLIENT GUIDELINES',
    title: page.title,
    intro: page.intro,
    seo: page.seo,
    sections: page.sections.map(([heading, body]) => ({ heading, body })),
    published: true,
  };
}

export const AdminContentPanel: React.FC = () => {
  const [slug, setSlug] = useState<CompanyPageSlug>('about');
  const [form, setForm] = useState<ContentForm>(() => getDefaultContent('about'));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const fallback = getDefaultContent(slug);
    setForm(fallback);
    setLoading(true);
    setError('');
    return onSnapshot(
      doc(db, 'siteContent', slug),
      (snapshot) => {
        if (!snapshot.exists()) {
          setForm(fallback);
        } else {
          const data = snapshot.data();
          const sections = Array.isArray(data.sections)
            ? data.sections.slice(0, 20).map((section: { heading?: unknown; body?: unknown }) => ({
                heading: String(section?.heading || '').slice(0, 120),
                body: String(section?.body || '').slice(0, 4000),
              }))
            : fallback.sections;
          setForm({
            eyebrow: String(data.eyebrow || fallback.eyebrow).slice(0, 100),
            title: String(data.title || fallback.title).slice(0, 160),
            intro: String(data.intro || fallback.intro).slice(0, 2000),
            seo: String(data.seo || fallback.seo).slice(0, 320),
            sections,
            published: data.published === true,
          });
        }
        setLoading(false);
      },
      () => {
        setLoading(false);
        setError('تعذر تحميل المحتوى. تحقق من صلاحية content.manage والاتصال.');
      },
    );
  }, [slug]);

  const updateSection = (index: number, key: keyof ContentSection, value: string) => {
    setForm((current) => ({
      ...current,
      sections: current.sections.map((section, i) => i === index ? { ...section, [key]: value } : section),
    }));
  };

  const save = async () => {
    const actor = auth.currentUser;
    if (!actor?.uid || !actor.email) {
      setError('تعذر تحديد هوية المسؤول. أعد تسجيل الدخول ثم حاول مرة أخرى.');
      return;
    }
    if (!form.title.trim() || !form.intro.trim() || form.sections.length < 1 || form.sections.length > 20) {
      setError('العنوان والمقدمة مطلوبان، ويجب أن تحتوي الصفحة على قسم واحد على الأقل وبحد أقصى 20 قسمًا.');
      return;
    }
    if (form.sections.some((section) => !section.heading.trim() || !section.body.trim())) {
      setError('أكمل عنوان ونص كل قسم أو احذف القسم الفارغ.');
      return;
    }

    setSaving(true);
    setError('');
    setNotice('');
    const updatedAt = new Date().toISOString();
    const sections = form.sections.map((section) => ({
      heading: section.heading.trim().slice(0, 120),
      body: section.body.trim().slice(0, 4000),
    }));
    const privateRecord = {
      slug,
      eyebrow: form.eyebrow.trim().slice(0, 100),
      title: form.title.trim().slice(0, 160),
      intro: form.intro.trim().slice(0, 2000),
      seo: form.seo.trim().slice(0, 320),
      sections,
      published: form.published,
      updatedAt,
      updatedByUid: actor.uid,
    };
    const publicRecord = {
      slug,
      eyebrow: privateRecord.eyebrow,
      title: privateRecord.title,
      intro: privateRecord.intro,
      seo: privateRecord.seo,
      sections,
      published: true,
      updatedAt,
    };

    try {
      await commitAdminAuditBatch(
        (batch) => {
          batch.set(doc(db, 'siteContent', slug), privateRecord);
          if (form.published) {
            batch.set(doc(db, 'publishedSiteContent', slug), publicRecord);
          } else {
            batch.delete(doc(db, 'publishedSiteContent', slug));
          }
        },
        {
          action: form.published ? 'siteContent.published' : 'siteContent.saved',
          entityType: 'siteContent',
          entityId: slug,
          summary: form.published ? 'Published a website content page' : 'Saved a website content draft',
          details: { title: privateRecord.title, sectionCount: sections.length, published: form.published },
        },
      );
      setNotice(form.published ? 'تم حفظ المحتوى ونشره.' : 'تم حفظ المسودة دون نشرها.');
    } catch (saveError) {
      console.error('Website content save failed:', saveError);
      setError('لم يتم حفظ التعديل. راجع صلاحية إدارة المحتوى ثم أعد المحاولة.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-4" dir="rtl">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">إدارة محتوى الموقع</h2>
          <p className="mt-1 text-sm text-zinc-400">تحرير النصوص والعناوين والوصف التعريفي مع الاحتفاظ بالمحتوى البرمجي كنسخة احتياطية</p>
        </div>
        <span className={form.published ? 'rounded-full border border-emerald-400/20 bg-emerald-400/5 px-3 py-1 text-xs text-emerald-200' : 'rounded-full border border-amber-300/20 bg-amber-300/5 px-3 py-1 text-xs text-amber-100'}>
          {form.published ? 'منشور' : 'مسودة'}
        </span>
      </header>

      <label className="block text-xs text-zinc-400">
        الصفحة
        <select value={slug} onChange={(event) => setSlug(event.target.value as CompanyPageSlug)} className="mt-2 min-h-11 w-full rounded-xl border border-[#C9A96B]/25 bg-[#101010] px-3 text-sm text-white">
          {contentSlugs.map((item) => <option key={item} value={item}>{pageLabels[item] || item}</option>)}
        </select>
      </label>

      {error && <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/5 p-3 text-sm text-red-200">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-3 text-sm text-emerald-200">{notice}</p>}

      {loading ? <p className="rounded-xl border border-white/10 bg-[#1b1b1b] p-6 text-center text-sm text-zinc-400">جارٍ تحميل المحتوى...</p> : (
        <div className="space-y-4 rounded-2xl border border-white/10 bg-[#1b1b1b] p-4 sm:p-5">
          {[
            ['eyebrow', 'العنوان التمهيدي', 100],
            ['title', 'عنوان الصفحة', 160],
            ['seo', 'الوصف التعريفي لمحركات البحث', 320],
          ].map(([key, label, max]) => (
            <label key={String(key)} className="block text-xs text-zinc-400">
              {label}
              <input
                value={form[key as 'eyebrow' | 'title' | 'seo']}
                maxLength={Number(max)}
                onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
                className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-[#101010] px-3 text-sm text-white outline-none focus:border-[#C9A96B]"
              />
            </label>
          ))}
          <label className="block text-xs text-zinc-400">
            مقدمة الصفحة
            <textarea value={form.intro} maxLength={2000} onChange={(event) => setForm((current) => ({ ...current, intro: event.target.value }))} rows={4} className="mt-2 w-full rounded-xl border border-white/10 bg-[#101010] p-3 text-sm leading-7 text-white outline-none focus:border-[#C9A96B]" />
          </label>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-white">أقسام الصفحة</h3>
              <button type="button" disabled={form.sections.length >= 20} onClick={() => setForm((current) => ({ ...current, sections: [...current.sections, { heading: '', body: '' }] }))} className="rounded-lg border border-[#C9A96B]/30 px-3 py-2 text-xs text-[#DFC89B] disabled:opacity-40">إضافة قسم</button>
            </div>
            {form.sections.map((section, index) => (
              <article key={index} className="rounded-xl border border-white/10 bg-[#101010] p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs text-[#DFC89B]">القسم {index + 1}</span>
                  <button type="button" onClick={() => setForm((current) => ({ ...current, sections: current.sections.filter((_, i) => i !== index) }))} className="text-xs text-red-300">حذف القسم</button>
                </div>
                <input value={section.heading} maxLength={120} onChange={(event) => updateSection(index, 'heading', event.target.value)} placeholder="عنوان القسم" className="min-h-10 w-full rounded-lg border border-white/10 bg-[#181818] px-3 text-sm text-white" />
                <textarea value={section.body} maxLength={4000} onChange={(event) => updateSection(index, 'body', event.target.value)} placeholder="نص القسم" rows={4} className="mt-2 w-full rounded-lg border border-white/10 bg-[#181818] p-3 text-sm leading-7 text-white" />
              </article>
            ))}
          </div>

          <label className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#101010] p-3 text-sm text-white">
            <input type="checkbox" checked={form.published} onChange={(event) => setForm((current) => ({ ...current, published: event.target.checked }))} className="accent-[#C9A96B]" />
            نشر المحتوى على الصفحة العامة
          </label>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/5 pt-4">
            <button type="button" onClick={() => setForm(getDefaultContent(slug))} className="rounded-xl border border-white/10 px-4 py-3 text-xs text-zinc-300">استعادة النص الأصلي</button>
            <button type="button" onClick={() => void save()} disabled={saving || loading} className="rounded-xl bg-[#C9A96B] px-5 py-3 text-sm font-bold text-[#171717] disabled:opacity-50">{saving ? 'جارٍ الحفظ...' : 'حفظ المحتوى'}</button>
          </div>
        </div>
      )}
    </section>
  );
};
