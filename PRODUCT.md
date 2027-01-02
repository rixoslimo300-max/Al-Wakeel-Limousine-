# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Arabic-speaking travellers who need a private car in or around Alexandria, and the office that runs the cars.

- **Primary:** an arriving or departing passenger. They are at Borg El Arab, Cairo or El Alamein airport, or on the Corniche, often one-handed on a phone, sometimes at 3 a.m., with luggage and possibly children. The job: know what the ride costs and get it confirmed without a phone call.
- **Secondary:** families and small groups who need a van or a minivan, business travellers who want a premium car, and holidaymakers heading to the North Coast or Marina.
- **Internal:** the office staff, who take the booking request, assign the actual car and driver, and message the customer. They work from an admin panel, not from this marketing site.

## Product Purpose

Sell a private car trip with the price settled before the customer commits. The site publishes a route price per car class, collects the trip details, and hands the booking to the office on WhatsApp with an order number. Success is a confirmed booking with no price surprise and no back-and-forth on the day of travel.

## Positioning

A published price list per car class for the routes this office actually drives, backed by cars the office owns and drivers it assigns, with a named quote instead of a guess when a route has no published price. An aggregator could copy the booking form but not the price list, because the price comes from the fleet, not from a marketplace.

## Operating Context

- Phone-first browsing, RTL Arabic, frequently on a weak connection. The site is an installable PWA and keeps a shell available offline.
- The customer books without an account. Sign-in exists but is optional and is not required to request a car.
- Trip times are read as Cairo time. The booking form and the confirmation message both depend on that.
- The office is reachable on WhatsApp and by phone at all hours; WhatsApp is the channel customers actually use.
- Daily rental with a driver inside Alexandria runs on a day rate with a kilometre overage rule.

## Capabilities and Constraints

- Five car classes with published passenger and bag capacity: comfort sedan, premium SUV, minivan, premium minivan, van. The customer picks the class; the office assigns the specific car and driver.
- Airport transfers in both directions (Borg El Arab, Cairo, Sphinx, El Alamein), trips inside Alexandria, intercity transfers, North Coast destinations, and daily rental with driver.
- The price shown is the price recorded. When a route has no published price, the form says «السعر بعد مراجعة التفاصيل» rather than showing a number it cannot honour.
- No online payment and no deposit flow. The booking is a request that the office confirms; payment is settled with the office.
- Booking limits: a per-phone daily cap guards against fake submissions. Any valid international number is accepted; the form does not restrict by country.
- Arabic is the interface language. English appears only as small uppercase Latin labels and in Latin names (Al Wakeel Limousine, AL WAKEEL).
- Push notifications are best-effort: they ring on Android, and on iPhone web push is silent and only works from the home-screen install.
- Never invent prices, cars, reviews, customer counts, or photographs. Every price on a page must trace to the catalog files; every photo must be a real one.

## Brand Commitments

- Name: الوكيل لخدمات الليموزين, English wordmark Al Wakeel Limousine, in service since 2014. Marks: `public/brand-mark.svg`, `public/brand-emblem.webp`, `public/brand-app-icon.svg`.
- Voice: formal, plain Egyptian business Arabic. The customer is addressed respectfully (حضرتك), the tone is calm and factual, and the writing never oversells. No exclamation marks, no slang, no English mixed into Arabic sentences beyond a product name.
- The office's own facts are fixed: the address, the two office numbers, the hours. They are copied exactly as the office gives them and never paraphrased.
- Owner's design position (Dec 2026): no "AI-style" icon language, large bold type, dark and gold rather than light and friendly. Visual system: see `DESIGN.md`.

## Evidence on Hand

- Fleet and capacities: `src/data/verifiedFleet.ts`.
- Routes, prices and booking catalog: `src/data/airportRoutes.ts`, `src/data/bookingCatalog.ts`.
- Service copy and FAQs: `src/data/serviceCategoriesContent.ts`, `src/data/serviceFaqs.ts`, `src/data/objectionFaqs.ts`.
- Destination and editorial copy: `src/data/destinationPages.ts`, `src/data/companyPageContent.ts`.
- Photography and illustrations: `public/images/`, `public/illustrations/`, `public/og/`.
- Absent on purpose: no customer reviews, ratings, testimonials, or fleet photographs beyond the real ones in the repo. Do not fabricate them.

## Product Principles

1. **The price comes before the promise.** A number on screen is a number the office will honour. When it cannot be honoured, say so in words.
2. **The office keeps the promise, not the website.** The site's job ends at a complete, unambiguous request; the car and the driver are assigned by a person.
3. **One obvious way to a human.** WhatsApp and the phone numbers are always one tap away, on every screen.
4. **Arabic first, numbers exact.** Arabic typography and Arabic copy are the default; times, prices and phone numbers are written the way the office writes them.
5. **Nothing invented.** Every car, price, photo and claim traces to the catalog or the office. Silence beats a guess.

## Accessibility & Inclusion

- Root type size is 17px and supporting text never drops below 15px; the site is read on phones in sunlight and by customers who are not young.
- Every interactive element keeps a visible focus ring (`2px` champagne, `3-4px` offset).
- Motion respects `prefers-reduced-motion`: reveals, tilt and sheen are disabled, not merely shortened.
- Contrast is carried by ivory text on near-black surfaces; the gold is for emphasis and actions, never for long text.
