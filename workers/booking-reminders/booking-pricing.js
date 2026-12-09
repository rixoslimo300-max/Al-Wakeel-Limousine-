const CATEGORY_KEYS = ["sedan_comfort", "suv_premium", "mini_van", "mini_van_premium", "van"];

const LOCATION_ALIASES = [
  ["alexandria", ["الإسكندرية", "الاسكندرية", "اسكندرية", "إسكندرية", "alexandria", "alex"]],
  ["borg-el-arab-airport", ["مطار برج العرب الدولي", "مطار برج العرب", "برج العرب", "borg el arab airport", "borg el arab international airport", "hbe"]],
  ["cairo-airport", ["مطار القاهرة الدولي", "مطار القاهرة", "cairo international airport", "cairo airport", "cai"]],
  ["sphinx-airport", ["مطار سفنكس الدولي", "مطار سفنكس", "سفنكس", "sphinx international airport", "sphinx airport", "spx"]],
  ["el-alamein-airport", ["مطار العلمين الدولي", "مطار العلمين", "العلمين الدولي", "مطار العلمين الدولي (dbb)", "العلمين الدولي dbb", "alamein dbb", "el alamein international airport", "al alamein international airport", "el alamein airport", "alamein airport", "dbb", "heal"]],
];

export function normalizePricingLocation(value) {
  const clean = String(value || "").trim().toLowerCase().replace(/\s+/g, " ");
  if (!clean) return "";
  for (const [key, aliases] of LOCATION_ALIASES) {
    if (aliases.some(alias => alias.toLowerCase() === clean)) return key;
  }
  return clean;
}

export function allocatePricingCategory(passengersCount, luggageCount, preferredCategory) {
  const pax = Number(passengersCount);
  const bags = Number(luggageCount);
  if (!Number.isInteger(pax) || pax < 1 || pax > 50 || !Number.isInteger(bags) || bags < 0 || bags > 50) {
    throw new Error("invalid_passenger_or_luggage_count");
  }
  if (pax > 10 || bags > 10) throw new Error("capacity_exceeded");
  const sedan = pax <= 3 && bags <= 3;
  const suv = (pax <= 3 && bags <= 4) || (pax === 4 && bags <= 3) || (pax === 5 && bags <= 1);
  const mini = (pax <= 3 && bags === 5) || (pax === 5 && bags <= 1);
  const smaller = sedan || suv || mini;
  const van = !smaller;
  const allowed = [];
  if (sedan) allowed.push("sedan_comfort");
  if (suv) allowed.push("suv_premium");
  if (mini) allowed.push("mini_van", "mini_van_premium");
  if (van) allowed.push("van");
  let fallback = van ? "van" : (pax <= 3 && bags === 5) ? "mini_van" : ((pax <= 3 && bags === 4) || pax === 4 || pax === 5) ? "suv_premium" : "sedan_comfort";
  if ((preferredCategory === "mini_van_premium" || preferredCategory === "van") && pax === 4 && fallback === "suv_premium") {
    fallback = "van";
    allowed.push("van");
  }
  if (preferredCategory && !CATEGORY_KEYS.includes(preferredCategory)) throw new Error("invalid_service_category");
  if (preferredCategory && !allowed.includes(preferredCategory)) throw new Error("category_capacity_mismatch");
  return { category: preferredCategory || fallback, allowed };
}

function officialFallbackRules() {
  return [
    { id: "route-alex-borg", origin: "الإسكندرية", destination: "مطار برج العرب الدولي", bidirectional: true, isActive: true, sedanPrice: 850, suvPrice: 1200, miniVanPrice: null, miniVanPremiumPrice: null, vanPrice: null, routeName: "الإسكندرية ↔ مطار برج العرب الدولي" },
    { id: "route-alex-cairo", origin: "الإسكندرية", destination: "مطار القاهرة الدولي", bidirectional: true, isActive: true, sedanPrice: 1850, suvPrice: 2200, miniVanPrice: null, miniVanPremiumPrice: null, vanPrice: null, routeName: "الإسكندرية ↔ مطار القاهرة الدولي" },
    { id: "route-alex-sphinx", origin: "الإسكندرية", destination: "مطار سفنكس الدولي", bidirectional: true, isActive: true, sedanPrice: 1850, suvPrice: 2200, miniVanPrice: null, miniVanPremiumPrice: null, vanPrice: null, routeName: "الإسكندرية ↔ مطار سفنكس الدولي" },
  ];
}

function categoryPrice(rule, category) {
  const field = {
    sedan_comfort: "sedanPrice",
    suv_premium: "suvPrice",
    mini_van: "miniVanPrice",
    mini_van_premium: "miniVanPremiumPrice",
    van: "vanPrice",
  }[category];
  const value = rule?.[field];
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

export function calculateAuthoritativeLeg({ origin, destination, passengersCount, luggageCount, category, rules, additionalStops = [] }) {
  const allocation = allocatePricingCategory(passengersCount, luggageCount, category);
  const originKey = normalizePricingLocation(origin);
  const destinationKey = normalizePricingLocation(destination);
  if (!originKey || !destinationKey) return { category: allocation.category, price: null, pricingType: "quote_required", reason: "missing_route" };
  if (originKey === destinationKey) throw new Error("same_location");
  const airports = new Set(["borg-el-arab-airport", "cairo-airport", "sphinx-airport", "el-alamein-airport"]);
  if (airports.has(originKey) && airports.has(destinationKey)) throw new Error("airport_to_airport");
  const structured = (Array.isArray(rules) ? rules : []).filter(rule => typeof rule?.origin === "string" && rule.origin.trim() && typeof rule?.destination === "string" && rule.destination.trim());
  const active = (structured.length ? structured : officialFallbackRules()).filter(rule => rule.isActive !== false);
  const direct = active.find(rule => normalizePricingLocation(rule.origin) === originKey && normalizePricingLocation(rule.destination) === destinationKey);
  const reverse = direct || active.find(rule => rule.bidirectional === true && normalizePricingLocation(rule.origin) === destinationKey && normalizePricingLocation(rule.destination) === originKey);
  if (!reverse) return { category: allocation.category, price: null, pricingType: "quote_required", reason: "unlisted_route" };
  const fare = categoryPrice(reverse, allocation.category);
  if (fare === null) return { category: allocation.category, price: null, pricingType: "quote_required", reason: "category_unconfigured" };
  if (Array.isArray(additionalStops) && additionalStops.some(stop => typeof stop === "string" && stop.trim())) {
    return { category: allocation.category, price: null, pricingType: "quote_required", reason: "additional_stops" };
  }
  return { category: allocation.category, price: fare, pricingType: "fixed", matchedRuleId: reverse.id || null, matchedRouteName: reverse.routeName || null };
}

export function calculateAuthoritativeTransfer(payload, rules, verifiedCities) {
  const pax = Number(payload.passengersCount);
  const bags = Number(payload.luggageCount);
  const outboundCategory = allocatePricingCategory(pax, bags, payload.serviceCategory).category;
  const outOrigin = isAirportKey(payload.pickupLocation) ? payload.pickupLocation : verifiedCities.pickupCity;
  const outDestination = isAirportKey(payload.dropoffLocation) ? payload.dropoffLocation : verifiedCities.dropoffCity;
  const outbound = calculateAuthoritativeLeg({
    origin: outOrigin, destination: outDestination, passengersCount: pax, luggageCount: bags,
    category: outboundCategory, rules, additionalStops: payload.additionalStops,
  });
  let returning = null;
  let returnPickupCity = "";
  let returnDropoffCity = "";
  if (payload.hasReturnTrip === true) {
    returnPickupCity = verifiedCities.returnPickupCity || "";
    returnDropoffCity = verifiedCities.returnDropoffCity || "";
    const returnCategory = payload.returnUseDifferentCategory === true
      ? payload.returnServiceCategory
      : outbound.category;
    const retOrigin = isAirportKey(payload.returnPickupLocation) ? payload.returnPickupLocation : returnPickupCity;
    const retDestination = isAirportKey(payload.returnDropoffLocation) ? payload.returnDropoffLocation : returnDropoffCity;
    returning = calculateAuthoritativeLeg({
      origin: retOrigin, destination: retDestination, passengersCount: pax, luggageCount: bags,
      category: returnCategory || outbound.category, rules, additionalStops: [],
    });
  }
  const total = outbound.price !== null && (!returning || returning.price !== null)
    ? outbound.price + (returning?.price || 0)
    : null;
  return {
    pickupCity: verifiedCities.pickupCity || "",
    dropoffCity: verifiedCities.dropoffCity || "",
    returnPickupCity,
    returnDropoffCity,
    serviceCategory: outbound.category,
    returnServiceCategory: returning?.category || "",
    outboundPrice: outbound.price,
    outboundPricingType: outbound.pricingType,
    returnPrice: returning?.price ?? null,
    returnPricingType: returning?.pricingType ?? null,
    estimatedPrice: total,
    pricingType: total !== null ? "fixed" : "quote_required",
    outboundQuoteReason: outbound.reason || null,
    returnQuoteReason: returning?.reason || null,
  };
}

export function calculateAuthoritativeDailyRental(packageId) {
  const packages = {
    "daily-rental-8h": { price: 2800, title: "8 ساعات تجمع مشاوير يومك" },
    "daily-rental-12h": { price: 3600, title: "12 ساعة ليوم طويل من الالتزامات" },
  };
  const pkg = packages[packageId];
  if (!pkg) throw new Error("invalid_daily_rental_package");
  return { estimatedPrice: pkg.price, pricingType: "fixed", packageTitle: pkg.title };
}

export function decodeFirestoreValue(value) {
  if (!value || typeof value !== "object") return null;
  if ("stringValue" in value) return value.stringValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return Number(value.doubleValue);
  if ("booleanValue" in value) return value.booleanValue;
  if ("nullValue" in value) return null;
  if ("timestampValue" in value) return value.timestampValue;
  if ("arrayValue" in value) return (value.arrayValue.values || []).map(decodeFirestoreValue);
  if ("mapValue" in value) return Object.fromEntries(Object.entries(value.mapValue.fields || {}).map(([key, item]) => [key, decodeFirestoreValue(item)]));
  return null;
}

export function encodeFirestoreValue(value) {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number") return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encodeFirestoreValue) } };
  if (typeof value === "object") return { mapValue: { fields: Object.fromEntries(Object.entries(value).map(([key, item]) => [key, encodeFirestoreValue(item)])) } };
  throw new Error("unsupported_firestore_value");
}

export function encodeFirestoreFields(value) {
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, encodeFirestoreValue(item)]));
}

function isAirportKey(value) {
  return new Set(["borg-el-arab-airport", "cairo-airport", "sphinx-airport", "el-alamein-airport"]).has(normalizePricingLocation(value));
}
