# Smart Booking Foundation — Place Search Cache

## Scope

This change introduces a read-only place-search service and connects it to the four route fields in the customer booking form (outbound pickup/drop-off and return pickup/drop-off). It does not change booking record schemas, Firestore rules, approved pricing values, or booking confirmation behavior.

## Request flow

1. Normalize Arabic/English query text and common Four Seasons aliases.
2. Include canonical city and normalized destination in the cache identity so same-named places are not mixed; equivalent Arabic and English spellings share one identity.
3. Apply a per-IP request limit of 150 searches per 10 minutes, allowing 100 users behind one shared network.
4. Route all requests through one shared Durable Object instance, keyed internally by normalized destination.
5. Coalesce simultaneous requests in that object so one provider request is in flight per identity.
6. Read and write persistent results in one shared Durable Object SQLite store; no KV namespace or per-search KV writes are required.
7. Cache positive results for 30 days and empty results for 3 minutes. Provider errors are not cached. Durable Object alarms remove expired place and rate-limit records in bounded batches.

## Provider and attribution

The initial adapter uses the public Photon endpoint backed by OpenStreetMap data. It requires no API key and returns a provider attribution string with each result. The public endpoint does not provide an SLA; usage and provider policy must be reviewed before high-volume production use. A Geoapify adapter can be added later if a free-tier key is configured and its terms permit the intended caching.

## Data minimization

Only public place-search results are stored. Customer names, phone numbers, booking details, and account identifiers are not sent to Photon or stored in the shared place cache.

## Booking UI integration

- The mobile booking form requests suggestions after 3 characters with a 450 ms debounce.
- Suggestions require an explicit click. If the provider is unavailable or no result matches, the customer can explicitly keep the text they entered.
- The client keeps a short-lived in-memory cache (10 minutes, up to 100 queries) to avoid repeat calls in the same session. The shared Durable Object cache and in-flight coalescing remain the cross-user cache layer.
- OpenStreetMap/Photon attribution is shown with the suggestions.
- Outbound and return route fields use the same component and search endpoint.

## Safe route alias handling

- A selected result maps to an approved pricing endpoint only when its name exactly matches a documented Arabic/English airport/city alias, the relevant locality is present in the result address/city, and that endpoint exists in the currently loaded active pricing rules.
- All other selections retain the full place name plus address. This intentionally causes an unlisted detailed POI (for example, a hotel) to remain quote-required instead of accidentally matching an airport's fixed fare.
- Manually entered text is retained exactly as entered; existing pricing rules remain the authority for whether it is priced.
- This service does not confirm vehicle availability or booking acceptance.

## Test cases

- Arabic spelling normalization.
- Arabic/English alias convergence for Four Seasons.
- City-specific cache separation.
- Malformed geospatial result rejection.
- Simultaneous request coalescing and cache-hit behavior must be rechecked against the Cloudflare preview before production use.


## Client validation

`tests/placeSearchClient.test.ts` verifies safe endpoint aliasing, locality mismatch handling, quote-safe detailed place labels, and the short-lived browser cache. The existing Worker tests remain part of the same `test:place-search` CI command.


## Geographic route understanding

Selected Photon features retain a separate canonical Egyptian city label derived from geocoder city/state/address evidence. The booking wizard shows the inferred city pair (same-city or intercity) without changing route prices. This metadata is persisted with the booking and included in operations dispatch. Free-text edits clear the resolved city; the customer must select a geocoded suggestion before the route is classified. Unknown or ambiguous locality data remains unresolved rather than guessed.
