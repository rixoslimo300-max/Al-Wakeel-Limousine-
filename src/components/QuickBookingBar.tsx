import React, { useState, useMemo } from 'react';
import { PricingRule, Service, ServiceCategoryKey } from '../types';
import { Calendar, MapPin, Users, ArrowLeft, ArrowLeftRight } from 'lucide-react';
import {
  STANDARD_JOURNEY_LOCATIONS,
  UNLISTED_ROUTE_QUOTE_MESSAGE_AR,
  calculateTripQuote,
  evaluateVehicleCapacity,
  getLocalDateInputValue,
  SERVICE_CATEGORIES,
} from '../lib/bookingEngine';
import { CatalogRefreshBar, CatalogRefreshNotice } from './CatalogRefreshNotice';

export interface QuickBookingPreset {
  origin?: string;
  destination?: string;
  travelDate?: string;
  travelTime?: string;
  passengersCount?: number;
  luggageCount?: number;
  serviceCategory?: ServiceCategoryKey | null;
  service?: Service | null;
}

interface QuickBookingBarProps {
  pricingRules: PricingRule[];
  isPricingLoading?: boolean;
  isPricingRefreshing?: boolean;
  onStartBooking: (preset: QuickBookingPreset) => void;
}

const CUSTOM_VALUE = '__custom__';
const PASSENGER_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
const LUGGAGE_OPTIONS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

export const QuickBookingBar: React.FC<QuickBookingBarProps> = ({
  pricingRules,
  isPricingLoading = false,
  isPricingRefreshing = false,
  onStartBooking,
}) => {
  const isPricingSyncBusy = isPricingRefreshing || isPricingLoading;
  const [originSelect, setOriginSelect] = useState<string>('الإسكندرية');
  const [customOrigin, setCustomOrigin] = useState<string>('');
  const [destSelect, setDestSelect] = useState<string>('مطار برج العرب الدولي');
  const [customDest, setCustomDest] = useState<string>('');
  const [travelDate, setTravelDate] = useState<string>('');
  const [passengersCount, setPassengersCount] = useState<number>(2);
  const [luggageCount, setLuggageCount] = useState<number>(0);

  const effectiveOrigin = originSelect === CUSTOM_VALUE ? customOrigin.trim() : originSelect;
  const effectiveDestination = destSelect === CUSTOM_VALUE ? customDest.trim() : destSelect;

  const livePreview = useMemo(() => {
    if (!effectiveOrigin || !effectiveDestination) return null;
    const allocation = evaluateVehicleCapacity({ passengersCount, luggageCount });
    const quote = calculateTripQuote({
      origin: effectiveOrigin,
      destination: effectiveDestination,
      passengersCount,
      luggageCount,
      serviceCategory: allocation.effectiveCategory,
      pricingRules,
    });
    if (!quote.valid && quote.quoteReason === 'same_location') {
      return { type: 'error' as const, text: quote.messageAr || '' };
    }
    if (!allocation.allocation.selectedCategoryEligible) {
      return { type: 'quote' as const, text: 'تفاصيل الحمولة تتطلب مراجعة خاصة قبل اعتماد الفئة والسعر.' };
    }
    return {
      type: quote.fixedPrice !== null ? ('fixed' as const) : ('quote' as const),
      text: quote.fixedPrice !== null
        ? `${SERVICE_CATEGORIES[allocation.effectiveCategory].titleAr}: ${quote.fixedPrice.toLocaleString('en-US')} جنيه — اتجاه واحد`
        : `${SERVICE_CATEGORIES[allocation.effectiveCategory].titleAr}: السعر بعد مراجعة تفاصيل الرحلة`,
    };
  }, [effectiveOrigin, effectiveDestination, passengersCount, luggageCount, pricingRules]);

  const handleSwapDirection = () => {
    const prevOriginSelect = originSelect;
    const prevCustomOrigin = customOrigin;
    setOriginSelect(destSelect);
    setCustomOrigin(customDest);
    setDestSelect(prevOriginSelect);
    setCustomDest(prevCustomOrigin);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStartBooking({
      origin: effectiveOrigin || 'الإسكندرية',
      destination: effectiveDestination || 'مطار برج العرب الدولي',
      travelDate,
      passengersCount,
      luggageCount,
      serviceCategory: null,
    });
  };

  return (
    <section id="quick-booking-bar" aria-label="حجز الرحلة السريع" className="relative z-20 lg:-mt-8 pb-10 sm:pb-14 bg-transparent">
      <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8">
        <form
          onSubmit={handleSubmit}
          className="aw-booking-panel aw-quick-booking-metal bg-[#252525]/95 backdrop-blur-md border border-[#C9A96B]/30 rounded-2xl p-4 sm:p-5 lg:p-6 shadow-2xl shadow-black/40 space-y-3.5"
        >
          <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-12 gap-3.5 lg:gap-4 items-end text-right">

            {/* Pickup Origin */}
            <div className="col-span-2 md:col-span-1 lg:col-span-3">
              <label htmlFor="qb-origin" className="block font-label text-[#B7B7B7] mb-1.5">
                نقطة الانطلاق
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-[#C9A96B] absolute right-3.5 top-3.5 pointer-events-none" />
                <select
                  id="qb-origin"
                  value={originSelect}
                  onChange={(e) => setOriginSelect(e.target.value)}
                  className="w-full min-h-[46px] bg-[#171717] border border-[#C9A96B]/25 focus:border-[#C9A96B] rounded-xl pr-10 pl-3.5 py-2.5 text-sm text-white focus:outline-none"
                >
                  {STANDARD_JOURNEY_LOCATIONS.map((loc) => (
                    <option key={loc.id} value={loc.labelAr}>
                      {loc.labelAr}
                    </option>
                  ))}
                  <option value={CUSTOM_VALUE}>موقع آخر (تحديد يدوي)</option>
                </select>
              </div>
              {originSelect === CUSTOM_VALUE && (
                <input
                  type="text"
                  placeholder="أدخل نقطة الانطلاق..."
                  value={customOrigin}
                  onChange={(e) => setCustomOrigin(e.target.value)}
                  className="mt-2 w-full min-h-[42px] bg-[#171717] border border-[#C9A96B]/25 focus:border-[#C9A96B] rounded-xl px-3.5 py-2 text-sm text-white placeholder:text-[#9A9A96]/70 focus:outline-none"
                />
              )}
            </div>

            {/* Destination + Quick Swap */}
            <div className="col-span-2 md:col-span-1 lg:col-span-3">
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="qb-destination" className="block font-label text-[#B7B7B7]">
                  الوجهة المقصودة
                </label>
                <button
                  type="button"
                  onClick={handleSwapDirection}
                  aria-label="عكس اتجاه الرحلة"
                  className="inline-flex items-center gap-1 text-[11px] text-[#C9A96B] hover:text-[#DFC89B] transition-colors"
                >
                  <ArrowLeftRight className="w-3 h-3" />
                  <span>عكس الاتجاه</span>
                </button>
              </div>
              <div className="relative">
                <MapPin className="w-4 h-4 text-[#C9A96B] absolute right-3.5 top-3.5 pointer-events-none" />
                <select
                  id="qb-destination"
                  value={destSelect}
                  onChange={(e) => setDestSelect(e.target.value)}
                  className="w-full min-h-[46px] bg-[#171717] border border-[#C9A96B]/25 focus:border-[#C9A96B] rounded-xl pr-10 pl-3.5 py-2.5 text-sm text-white focus:outline-none"
                >
                  {STANDARD_JOURNEY_LOCATIONS.map((loc) => (
                    <option key={loc.id} value={loc.labelAr}>
                      {loc.labelAr}
                    </option>
                  ))}
                  <option value={CUSTOM_VALUE}>وجهة أخرى (تحديد يدوي)</option>
                </select>
              </div>
              {destSelect === CUSTOM_VALUE && (
                <input
                  type="text"
                  placeholder="مثال: الساحل الشمالي / مارينا..."
                  value={customDest}
                  onChange={(e) => setCustomDest(e.target.value)}
                  className="mt-2 w-full min-h-[42px] bg-[#171717] border border-[#C9A96B]/25 focus:border-[#C9A96B] rounded-xl px-3.5 py-2 text-sm text-white placeholder:text-[#9A9A96]/70 focus:outline-none"
                />
              )}
            </div>

            {/* Passengers Count (1..10) */}
            <div className="col-span-1 lg:col-span-1">
              <label htmlFor="qb-passengers" className="block font-label text-[#B7B7B7] mb-1.5">
                عدد الركاب
              </label>
              <div className="relative">
                <Users className="w-4 h-4 text-[#C9A96B] absolute right-3.5 top-3.5 pointer-events-none" />
                <select
                  id="qb-passengers"
                  value={passengersCount}
                  onChange={(e) => setPassengersCount(Number(e.target.value))}
                  className="w-full min-h-[46px] bg-[#171717] border border-[#C9A96B]/25 focus:border-[#C9A96B] rounded-xl pr-10 pl-3.5 py-2.5 text-sm text-white focus:outline-none"
                >
                  {PASSENGER_OPTIONS.map((count) => (
                    <option key={count} value={count}>
                      {count} {count === 1 ? 'راكب' : 'ركاب'}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Luggage Count */}
            <div className="col-span-1 lg:col-span-1">
              <label htmlFor="qb-luggage" className="block font-label text-[#B7B7B7] mb-1.5">عدد الحقائب</label>
              <select id="qb-luggage" value={luggageCount} onChange={(e) => setLuggageCount(Number(e.target.value))} className="w-full min-h-[46px] bg-[#171717] border border-[#C9A96B]/25 focus:border-[#C9A96B] rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none">
                {LUGGAGE_OPTIONS.map((count) => <option key={count} value={count}>{count}</option>)}
              </select>
            </div>

            {/* Preferred Date */}
            <div className="col-span-2 md:col-span-1 lg:col-span-2">
              <label htmlFor="qb-date" className="block font-label text-[#B7B7B7] mb-1.5">
                تاريخ الرحلة
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-[#C9A96B] absolute right-3.5 top-3.5 pointer-events-none" />
                <input
                  id="qb-date"
                  type="date"
                  min={getLocalDateInputValue()}
                  value={travelDate}
                  onChange={(e) => setTravelDate(e.target.value)}
                  className="w-full min-h-[46px] bg-[#171717] border border-[#C9A96B]/25 focus:border-[#C9A96B] rounded-xl pr-10 pl-3 py-2.5 text-xs sm:text-sm text-white focus:outline-none"
                />
              </div>
            </div>

            {/* Primary CTA */}
            <div className="col-span-2 md:col-span-1 lg:col-span-2">
              <button
                type="submit"
                className="aw-premium-cta w-full min-h-[46px] bg-[#C9A96B] hover:bg-[#d4b679] text-[#171717] font-bold px-4 py-2.5 rounded-xl shadow-lg transition-all active:scale-[0.98] flex items-center justify-center gap-2 text-sm whitespace-nowrap"
              >
                <span>احجز رحلتك الآن</span>
                <ArrowLeft className="w-4 h-4 shrink-0" />
              </button>
            </div>

          </div>

          {livePreview && (
            <div
              aria-busy={isPricingSyncBusy}
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className={`pt-2.5 border-t border-[#C9A96B]/15 text-right font-sub space-y-2 ${
                livePreview.type === 'error'
                  ? 'text-red-300'
                  : livePreview.type === 'fixed'
                    ? 'text-[#DFC89B]'
                    : 'text-[#B7B7B7]'
              }`}
            >
              <CatalogRefreshBar active={isPricingSyncBusy} />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`transition-opacity duration-300 ${
                    isPricingRefreshing ? 'opacity-55' : 'opacity-100'
                  }`}
                >
                  {livePreview.text}
                </span>
                <div className="flex items-center gap-3">
                  <CatalogRefreshNotice
                    isLoading={isPricingLoading}
                    isRefreshing={isPricingRefreshing}
                    loadingLabel="جاري مزامنة التسعير..."
                    refreshingLabel="جاري تحديث الأسعار..."
                  />
                  {!isPricingSyncBusy && (
                    <span className="text-[11px] text-[#9A9A96]">
                      يتم تقييم الفئة وفق عدد الركاب والحقائب
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </form>
      </div>
    </section>
  );
};
