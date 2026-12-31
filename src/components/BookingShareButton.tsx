import React, { useState } from 'react';
import { Check, Copy, Share2 } from 'lucide-react';
import { DEFAULT_PUBLIC_SITE_URL } from '../data/seoCatalog';

/**
 * The blank public booking form. It is the only thing this control ever
 * shares: no booking state, no customer details, no query string.
 */
const BOOKING_SHARE_URL = `${DEFAULT_PUBLIC_SITE_URL}/book`;
const BOOKING_SHARE_TITLE = 'احجز تجربتك مع Al Wakeel Limousine';
const BOOKING_SHARE_TEXT =
  'كل رحلة لها تفاصيلها... واختيار التجربة المناسبة يبدأ من هنا.\nاحجز رحلتك مع Al Wakeel Limousine من خلال استمارة الحجز المباشرة.';

interface BookingShareButtonProps {
  /** `inline` sits inside the quick booking panel; `footer` is the quiet footer control. */
  variant?: 'footer' | 'inline';
  className?: string;
}

export const BookingShareButton: React.FC<BookingShareButtonProps> = ({ variant = 'footer', className = '' }) => {
  const [feedback, setFeedback] = useState<'idle' | 'copied'>('idle');

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: BOOKING_SHARE_TITLE,
          text: BOOKING_SHARE_TEXT,
          url: BOOKING_SHARE_URL,
        });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return;
      }
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(BOOKING_SHARE_URL);
      } else {
        const input = document.createElement('textarea');
        input.value = BOOKING_SHARE_URL;
        input.setAttribute('readonly', '');
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.select();
        const copied = document.execCommand('copy');
        document.body.removeChild(input);
        if (!copied) throw new Error('Clipboard unavailable');
      }
      setFeedback('copied');
      window.setTimeout(() => setFeedback('idle'), 2400);
    } catch {
      window.prompt('انسخ رابط الاستمارة لمشاركته:', BOOKING_SHARE_URL);
    }
  };

  const sharedClass =
    'inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A96B] sm:w-auto';

  const variantClass = variant === 'inline'
    ? 'border border-[#C9A96B]/45 bg-[#171717]/80 text-[#E8D3A7] shadow-lg shadow-black/20 hover:border-[#D9BC82] hover:bg-[#202020] active:scale-[0.99]'
    : 'rounded-full border border-[#C9A96B]/45 bg-[#222222] text-[#E8D3A7] shadow-lg shadow-black/15 hover:-translate-y-0.5 hover:border-[#D9BC82] hover:bg-[#2A2A2A] active:translate-y-0';

  return (
    <div className={`flex flex-col items-stretch gap-1 ${className}`}>
      <button
        type="button"
        onClick={handleShare}
        aria-label="مشاركة رابط استمارة الحجز الفاضية"
        className={`${sharedClass} ${variantClass}`}
      >
        {feedback === 'copied' ? <Check className="h-4 w-4" aria-hidden="true" /> : <Share2 className="h-4 w-4" aria-hidden="true" />}
        <span>{feedback === 'copied' ? 'تم نسخ رابط الاستمارة' : 'مشاركة استمارة الحجز'}</span>
        {feedback !== 'copied' && <Copy className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />}
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {feedback === 'copied' ? 'تم نسخ رابط استمارة الحجز' : ''}
      </span>
    </div>
  );
};
