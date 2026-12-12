const CATEGORY_KEYS = ["sedan_comfort", "suv_premium", "mini_van", "mini_van_premium", "van"];

const OFFICIAL_ROUTE_PRICING = [
  { id: "route-alex-borg", routeName: "الإسكندرية ↔ مطار برج العرب الدولي", origin: "الإسكندرية", destination: "مطار برج العرب الدولي", sedanPrice: 850, suvPrice: 1200, miniVanPrice: null, miniVanPremiumPrice: null, vanPrice: null, isActive: true, bidirectional: true },
  { id: "route-alex-cairo", routeName: "الإسكندرية ↔ مطار القاهرة الدولي", origin: "الإسكندرية", destination: "مطار القاهرة الدولي", sedanPrice: 1850, suvPrice: 2200, miniVanPrice: null, miniVanPremiumPrice: null, vanPrice: null, isActive: true, bidirectional: true },
  { id: "route-alex-sphinx", routeName: "الإسكندرية ↔ مطار سفنكس الدولي", origin: "الإسكندرية", destination: "مطار سفنكس الدولي", sedanPrice: 1850, suvPrice: 2200, miniVanPrice: null, miniVanPremiumPrice: null, vanPrice: null, isActive: true, bidirectional: true },
];

const LOCATION_ALIASES = [
  { key: "alexandria", values: ["الإسكندرية", "الاسكندرية", "اسكندرية", "إسكندرية", "alexandria", "alex"] },
  { key: "borg-el-arab-airport", values: ["مطار برج العرب الدولي", "مطار برج العرب", "borg el arab airport", "borg el arab international airport", "hbe"] },
  { key: "cairo-airport", values: ["مطار القاهرة الدولي", "مطار القاهرة", "cairo international airport", "cairo airport", "cai"] },
  { key: "sphinx-airport", values: ["مطار سفنكس الدولي", "مطار سفنكس", "سفنكس", "sphinx international airport", "sphinx airport", "spx"] },
  { key: "el-alamein-airport", values: ["مطار العلمين الدولي", "مطار العلمين", "العلمين الدولي", "مطار العلمين الدولي (dbb)", "العلمين الدولي dbb", "alamein dbb", "el alamein international airport", "al alamein international airport", "el alamein airport", "alamein airport", "dbb", "heal"] },
];

export function normalizeServerLocation(value) {
  const cleaned = String(value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  if (!cleaned) return "";
  for (const entry of LOCATION_ALIASES) {
    if (entry.values.some((candidate) => candidate.toLowerCase() === cleaned)) return entry.key;
  }
  return cleaned;
}

export function allocateServerVehicle(passengersCount, luggageCount, preferredCategory = null) {
  const pax = Number.isInteger(passengersCount) && passengersCount >= 1 ? passengersCount : 1;
  const bags = Number.isInteger(luggageCount) && luggageCount >= 0 ? luggageCount : 0;
  const exceedsStandardVehicles = pax > 10 || bags > 10;
  const sedanEligible = pax <= 3 && bags <= 3;
  const suvEligible = (pax <= 3 && bags <= 4) || (pax === 4 && bags <= 3) || (pax === 5 && bags <= 1);
  const miniVanEligible = (pax <= 3 && bags === 5) || (pax === 5 && bags <= 1);
  const premiumMiniVanEligible = miniVanEligible;
  const smallerCategoryEligible = sedanEligible || suvEligible || miniVanEligible || premiumMiniVanEligible;
  const vanEligible = !exceedsStandardVehicles && !smallerCategoryEligible;
  const allowedCategories = [];
  if (sedanEligible) allowedCategories.push("sedan_comfort");
  if (suvEligible) allowedCategories.push("suv_premium");
  if (miniVanEligible) allowedCategories.push("mini_van");
  if (premiumMiniVanEligible) allowedCategories.push("mini_van_premium");
  if (vanEligible) allowedCategories.push("van");
  let defaultCategory;
  let matchedRuleNumber;
  if (exceedsStandardVehicles) { defaultCategory = "van"; matchedRuleNumber = 1; }
  else if (vanEligible) { defaultCategory = "van"; matchedRuleNumber = pax > 3 ? 2 : 3; }
  else if (pax <= 3 && bags === 5) { defaultCategory = "mini_van"; matchedRuleNumber = 4; }
  else if ((pax <= 3 && bags === 4) || pax === 4 || pax === 5) { defaultCategory = "suv_premium"; matchedRuleNumber = 6; }
  else { defaultCategory = "sedan_comfort"; matchedRuleNumber = 5; }
  if ((preferredCategory === "mini_van_premium" || preferredCategory === "van") && pax === 4 && defaultCategory === "suv_premium") {
    defaultCategory = "van"; matchedRuleNumber = 2;
    if (!allowedCategories.includes("van")) allowedCategories.push("van");
  }
  const effectiveCategory = preferredCategory && allowedCategories.includes(preferredCategory) ? preferredCategory : defaultCategory;
  return { passengersCount: pax, luggageCount: bags, allowedCategories, effectiveCategory, matchedRuleNumber, exceedsStandardVehicles, selectedCategoryEligible: !preferredCategory || allowedCategories.includes(preferredCategory) };
}

function isAirportLocation(value) {
  return normalizeServerLocation(value).endsWith("-airport") || /(?:مطار|\bairport\b|\b(?:HBE|CAI|SPX|DBB|HEAL)\b)/i.test(String(value ?? ""));
}

function quoteLeg({ origin, destination, passengersCount, luggageCount, category, pricingRules, additionalStops = [] }) {
  const allocation = allocateServerVehicle(passengersCount, luggageCount, category);
  if (allocation.exceedsStandardVehicles) return { price: null, quoteRequired: true, reason: "capacity_exceeded", category: allocation.effectiveCategory, matchedRuleId: null };
  const originKey = normalizeServerLocation(origin);
  const destinationKey = normalizeServerLocation(destination);
  if (!originKey || !destinationKey) return { price: null, quoteRequired: true, reason: "missing_route", category: allocation.effectiveCategory, matchedRuleId: null };
  if (originKey === destinationKey) throw new Error("نقطة التحرك والوجهة متطابقتان.");
  if (isAirportLocation(origin) && isAirportLocation(destination)) throw new Error("لا يمكن إرسال حجز انتقال مباشر من مطار إلى مطار عبر هذا النموذج.");
  const resolvedCategory = category ?? allocation.effectiveCategory;
  if (!allocation.allowedCategories.includes(resolvedCategory)) throw new Error("فئة الخدمة لا تتوافق مع عدد الركاب والحقائب.");
  const structured = pricingRules.filter((rule) => String(rule.origin ?? "").trim() && String(rule.destination ?? "").trim());
  // Merge official fares category-by-category into active configured official routes.
  // A partial Firestore document must not shadow published fares for omitted categories.
  // An explicitly inactive route remains a hard disable and suppresses the built-in route.
  const routeMatches = (rule, fallback) => {
    const configuredOrigin = normalizeServerLocation(rule.origin);
    const configuredDestination = normalizeServerLocation(rule.destination);
    const fallbackOrigin = normalizeServerLocation(fallback.origin);
    const fallbackDestination = normalizeServerLocation(fallback.destination);
    return (configuredOrigin === fallbackOrigin && configuredDestination === fallbackDestination) ||
      (configuredOrigin === fallbackDestination && configuredDestination === fallbackOrigin);
  };
  const fareFields = ["sedanPrice", "suvPrice", "miniVanPrice", "miniVanPremiumPrice", "vanPrice"];
  const effectiveOfficialRoutes = OFFICIAL_ROUTE_PRICING.map((fallback) => {
    const configured = structured.find((rule) => routeMatches(rule, fallback));
    if (!configured) return fallback;
    if (configured.isActive === false) return configured;
    const merged = { ...fallback, ...configured };
    for (const field of fareFields) {
      const configuredFare = configured[field];
      if (!(typeof configuredFare === "number" && Number.isFinite(configuredFare) && configuredFare > 0)) {
        merged[field] = fallback[field];
      }
    }
    return merged;
  });
  const effectiveRules = [
    ...structured.filter((rule) => !OFFICIAL_ROUTE_PRICING.some((fallback) => routeMatches(rule, fallback))),
    ...effectiveOfficialRoutes,
  ];
  const activeRules = effectiveRules.filter((rule) => rule.isActive !== false);
  const direct = activeRules.find((rule) => normalizeServerLocation(rule.origin) === originKey && normalizeServerLocation(rule.destination) === destinationKey);
  const reverse = direct || activeRules.find((rule) => rule.bidirectional === true && normalizeServerLocation(rule.origin) === destinationKey && normalizeServerLocation(rule.destination) === originKey);
  if (!reverse) return { price: null, quoteRequired: true, reason: "unlisted_route", category: resolvedCategory, matchedRuleId: null };
  const field = ({ sedan_comfort: "sedanPrice", suv_premium: "suvPrice", mini_van: "miniVanPrice", mini_van_premium: "miniVanPremiumPrice", van: "vanPrice" })[resolvedCategory];
  const rawPrice = reverse[field];
  const configuredPrice = typeof rawPrice === "number" && Number.isFinite(rawPrice) && rawPrice > 0 ? rawPrice : null;
  if (additionalStops.some((stop) => String(stop ?? "").trim())) return { price: null, quoteRequired: true, reason: "additional_stops", category: resolvedCategory, matchedRuleId: reverse.id };
  if (configuredPrice === null) {
    const reason = resolvedCategory === "mini_van_premium" ? "minivan_premium_unconfigured" : resolvedCategory === "mini_van" ? "minivan_unconfigured" : resolvedCategory === "van" ? "van_unconfigured" : "unlisted_route";
    return { price: null, quoteRequired: true, reason, category: resolvedCategory, matchedRuleId: reverse.id };
  }
  return { price: configuredPrice, quoteRequired: false, reason: null, category: resolvedCategory, matchedRuleId: reverse.id };
}

export function calculateServerTransferPricing(input, pricingRules) {
  const passengersCount = Number(input.passengersCount);
  const luggageCount = Number(input.luggageCount);
  if (!Number.isInteger(passengersCount) || passengersCount < 1 || passengersCount > 50 ||
      !Number.isInteger(luggageCount) || luggageCount < 0 || luggageCount > 50) {
    throw new Error("عدد الركاب أو الحقائب غير صحيح.");
  }
  const outboundAllocation = allocateServerVehicle(passengersCount, luggageCount, input.serviceCategory || null);
  if (input.serviceCategory && !outboundAllocation.selectedCategoryEligible) {
    throw new Error("فئة الخدمة لا تتوافق مع عدد الركاب والحقائب.");
  }
  const outbound = quoteLeg({
    origin: input.requireResolvedEndpoints ? (input.resolvedPickupEndpoint || "") : (input.resolvedPickupEndpoint || input.resolvedPickupCity || input.pickupLocation),
    destination: input.requireResolvedEndpoints ? (input.resolvedDropoffEndpoint || "") : (input.resolvedDropoffEndpoint || input.resolvedDropoffCity || input.dropoffLocation),
    passengersCount, luggageCount, category: outboundAllocation.effectiveCategory,
    pricingRules, additionalStops: Array.isArray(input.additionalStops) ? input.additionalStops : [],
  });
  let returning = null;
  let returnAllocation = null;
  if (input.hasReturnTrip === true) {
    const requestedReturnCategory = input.returnUseDifferentCategory ? (input.returnServiceCategory || null) : outboundAllocation.effectiveCategory;
    returnAllocation = allocateServerVehicle(passengersCount, luggageCount, requestedReturnCategory);
    if (requestedReturnCategory && !returnAllocation.selectedCategoryEligible) {
      throw new Error("فئة خدمة العودة لا تتوافق مع عدد الركاب والحقائب.");
    }
    returning = quoteLeg({
      origin: input.requireResolvedEndpoints ? (input.resolvedReturnPickupEndpoint || "") : (input.resolvedReturnPickupEndpoint || input.resolvedReturnPickupCity || input.returnPickupLocation),
      destination: input.requireResolvedEndpoints ? (input.resolvedReturnDropoffEndpoint || "") : (input.resolvedReturnDropoffEndpoint || input.resolvedReturnDropoffCity || input.returnDropoffLocation),
      passengersCount, luggageCount, category: returnAllocation.effectiveCategory,
      pricingRules, additionalStops: [],
    });
  }
  const totalPriceEgp = outbound.price !== null && (!returning || returning.price !== null)
    ? outbound.price + (returning ? returning.price : 0) : null;
  return {
    outboundPriceEgp: outbound.price,
    returnPriceEgp: returning?.price ?? null,
    totalPriceEgp,
    outboundPricingType: outbound.quoteRequired ? "quote_required" : "fixed",
    returnPricingType: returning ? (returning.quoteRequired ? "quote_required" : "fixed") : null,
    pricingType: totalPriceEgp === null ? "quote_required" : "fixed",
    outboundQuoteReason: outbound.reason,
    returnQuoteReason: returning?.reason ?? null,
    serviceCategory: outbound.category,
    returnServiceCategory: returnAllocation?.effectiveCategory ?? null,
    requiresCapacityReview: outboundAllocation.exceedsStandardVehicles || Boolean(returnAllocation?.exceedsStandardVehicles),
    requiresPriceReview: outbound.quoteRequired || Boolean(returning?.quoteRequired),
    matchedOutboundRuleId: outbound.matchedRuleId,
    matchedReturnRuleId: returning?.matchedRuleId ?? null,
  };
}

export function calculateServerDailyRentalPricing(packageId) {
  if (packageId === "daily-rental-8h") return { estimatedPrice: 2800, packageId, maxHours: 8, maxKm: 120 };
  if (packageId === "daily-rental-12h") return { estimatedPrice: 3600, packageId, maxHours: 12, maxKm: 150 };
  throw new Error("باقة التأجير اليومي غير معتمدة.");
}

export function firestoreValueToJs(value) {
  if (!value || typeof value !== "object") return value;
  if ("stringValue" in value) return value.stringValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return Number(value.doubleValue);
  if ("booleanValue" in value) return value.booleanValue;
  if ("nullValue" in value) return null;
  if ("mapValue" in value) return Object.fromEntries(Object.entries(value.mapValue.fields || {}).map(([key, child]) => [key, firestoreValueToJs(child)]));
  if ("arrayValue" in value) return (value.arrayValue.values || []).map(firestoreValueToJs);
  return undefined;
}

export function decodeFirestoreDocument(document) {
  return Object.fromEntries(Object.entries(document?.fields || {}).map(([key, value]) => [key, firestoreValueToJs(value)]));
}
