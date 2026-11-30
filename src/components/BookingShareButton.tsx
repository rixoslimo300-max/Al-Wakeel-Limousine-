import React, { useState } from 'react';
import { Check, Copy, Share2 } from 'lucide-react';

const BOOKING_SHARE_URL = 'https://al-wakeel-limousine.pages.dev/book';
const BOOKING_SHARE_TITLE = 'احجز تجربتك مع Al Wakeel Limousine';
const BOOKING_SHARE_TEXT =
  'كل رحلة لها تفاصيلها... واختيار التجربة المناسبة يبدأ من هنا.\nاحجز رحلتك مع Al Wakeel Limousine من خلال استمارة الحجز المباشرة.';

export const BookingShareButton: React.FC = () => {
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
      window.prompt('انسخ رابط الحجز لمشاركته:', BOOKING_SHARE_URL);
    }
  };

  return (
    <button
      type="button"
      onClick={handleShare}
      aria-label="مشاركة رابط الحجز المباشر"
      className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-[#C9A96B]/45 bg-[#222222] px-4 py-2 text-xs font-bold text-[#E8D3A7] shadow-lg shadow-black/15 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D9BC82] hover:bg-[#2A2A2A] active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A96B]"
    >
      {feedback === 'copied' ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
      <span>{feedback === 'copied' ? 'تم نسخ رابط الحجز' : 'مشاركة الحجز'}</span>
      {feedback !== 'copied' && <Copy className="h-3.5 w-3.5 opacity-70" />}
    </button>
  );
};
