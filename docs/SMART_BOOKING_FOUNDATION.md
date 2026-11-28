# Smart Booking Foundation — Place Search Cache

## Scope

This change introduces a standalone, read-only place-search service. It does not alter booking records, Firestore rules, pricing, or the customer booking UI.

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

## Safety boundaries

- Search results are suggestions, not verified pickup/drop-off selections.
- The client must require an explicit user selection.
- A selected display label must not silently become a fixed-price route unless it matches an approved pricing route.
- This service does not confirm vehicle availability or booking acceptance.

## Test cases

- Arabic spelling normalization.
- Arabic/English alias convergence for Four Seasons.
- City-specific cache separation.
- Malformed geospatial result rejection.
- Simultaneous request coalescing and cache hit behavior must be verified in the Cloudflare preview before UI integration.
