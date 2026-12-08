# Google Places and Routes Worker setup

The place-search Worker exposes server-side Google Maps Platform adapters while retaining Photon as the existing fallback.

## Required Google Cloud setup

In the Google Cloud project selected by the owner:

1. Link an active billing account only after reviewing the current Google Maps Platform pricing and usage caps.
2. Enable **Places API (New)** and **Routes API**.
3. Create an API key restricted to only those two APIs. Do not place the key in browser code, GitHub, or a committed Wrangler file.
4. Set the key as the Cloudflare Worker secret named `GOOGLE_MAPS_API_KEY` for `al-wakeel-place-search`.

The Worker reads this secret at runtime. Without it, the Google endpoints fail closed with a 503 response and the existing Photon search path remains available.

## Endpoints

All endpoints are POST requests and are restricted by the application-origin allowlist and a dedicated Durable Object rate limiter. Autocomplete/details share a conservative 120-request per-IP window; route computation has a stricter 20-request per-IP window. These limits are abuse controls, not a replacement for Google Cloud quotas.

- `/places/autocomplete`: accepts `input`, `sessionToken`, and optional `languageCode` (`ar` or `en`). Results are restricted to Egypt.
- `/places/details`: accepts a Google `placeId` and optional `sessionToken`; returns normalized address and coordinates only when the point falls within Egypt bounds.
- `/routes/compute`: accepts `originPlaceId`, `destinationPlaceId`, and up to three `intermediatePlaceIds`; returns road distance and traffic-aware duration. It never calculates a straight-line distance.

## Operational safeguards

- The API key is read only from the Worker secret binding.
- Autocomplete session tokens are restricted to URL-safe values of at most 36 characters and should be unique per search session.
- Place Details requests use a narrow Essentials field mask (`id,formattedAddress,location,addressComponents,types`) and avoid requesting higher-cost display fields.
- No Google response is accepted as a verified Egyptian place unless it includes a Place ID, an explicit Google country component with short code `EG`, and valid coordinates within the configured Egypt bounds.
- Route computation requires Place IDs that were first resolved through the server-side Place Details endpoint. Verified Egyptian Place IDs are cached in the Durable Object for 24 hours; unverified, expired, or foreign IDs are rejected. Free-text addresses are never silently geocoded into a priced route.
- Google failures do not replace or corrupt Photon search results.
- Configure conservative per-API daily quotas and budget alerts in Google Cloud before enabling the key.
- Google Maps Platform billing and quota controls are managed in Google Cloud Console; the Worker rate limit is an additional abuse-control layer, not a substitute for project quotas.
- Display Google Maps attribution and comply with current Google Maps Platform terms before shipping Google-backed results in the customer UI.

## Current integration boundary

These endpoints are a server-side foundation only. The customer-facing autocomplete and booking price calculation remain on the existing Geoapify/Photon flow until a separate frontend change persists selected Place IDs, resolves Place Details, enforces the airport-to-airport rule, and shows a verified road route in the review step. This separation prevents an unverified free-text address from silently changing a booking price.
