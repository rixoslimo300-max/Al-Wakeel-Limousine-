import React, { useEffect, useState } from 'react';
import { COMPANY_WHATSAPP_URL } from '../lib/companyContact';


/**
 * The floating bubble owns the bottom-left corner of the screen. The booking
 * form now sits inside the home page, so on phones the bubble steps aside
 * while that form reaches the corner instead of covering its buttons.
 */
export const WhatsAppFab: React.FC = () => {
  const [yieldsToForm, setYieldsToForm] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const phone = window.matchMedia('(max-width: 639px)');
    let frame = 0;

    const update = () => {
      frame = 0;
      // Two places the bubble must never cover: the hero's booking button and
      // the booking form itself. Both are taller than the bubble, so any part
      // of them on screen is enough to make it step aside.
      // The whole hero, not just its button: the bubble must never sit over
      // readable copy. The form is the same case further down the page.
      const blockers = [document.querySelector('.aw-home-hero')];
      if (phone.matches) blockers.push(document.querySelector('#home-booking'));
      const overlaps = blockers.some((element) => {
        if (!element) return false;
        const rect = element.getBoundingClientRect();
        return rect.top < window.innerHeight && rect.bottom > 0;
      });
      setYieldsToForm(overlaps);
    };

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    phone.addEventListener('change', schedule);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      phone.removeEventListener('change', schedule);
    };
  }, []);

  return (
    <div role="region" aria-label="تواصل سريع">
      <a
            href={COMPANY_WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="تواصل معنا عبر واتساب"
            aria-hidden={yieldsToForm || undefined}
            tabIndex={yieldsToForm ? -1 : undefined}
            title="تواصل معنا عبر واتساب"
            className={`fixed bottom-5 left-4 sm:bottom-6 sm:left-6 z-30 w-14 h-14 rounded-full bg-[#C9A96B] hover:bg-[#d4b679] text-[#101010] border border-[#DFC89B]/60 shadow-xl shadow-black/45 flex items-center justify-center transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F6F5F1] ${
              yieldsToForm ? 'pointer-events-none opacity-0 translate-y-3' : 'opacity-100 translate-y-0'
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              className="w-7 h-7"
              aria-hidden="true"
            >
              <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5.016l-1.406 5.141 5.266-1.375c1.484.813 3.141 1.234 4.766 1.234 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.813 14.125c-.25.703-1.438 1.344-2 1.422-.516.078-1.172.109-1.891-.125-.438-.141-1-.328-1.719-.641-3.031-1.313-5-4.375-5.156-4.578-.156-.203-1.234-1.641-1.234-3.125 0-1.484.781-2.219 1.063-2.516.281-.297.609-.375.813-.375.203 0 .406.016.578.016.188 0 .438-.078.688.531.25.609.859 2.094.938 2.25.078.156.125.344.031.547-.094.203-.141.328-.297.5-.156.172-.313.391-.453.531-.156.156-.313.328-.141.641.172.313.781 1.297 1.672 2.094 1.156 1.031 2.125 1.344 2.438 1.5.313.156.5.125.688-.094.188-.219.797-.938 1.016-1.25.219-.313.422-.266.719-.156.297.109 1.891.891 2.219 1.047.328.156.547.234.625.359.078.125.078.734-.172 1.438z" />
            </svg>
          </a>
    </div>
  );
};
