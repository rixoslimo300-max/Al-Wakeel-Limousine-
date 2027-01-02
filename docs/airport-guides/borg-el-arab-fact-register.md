# Borg El Arab / Alexandria International Airport — Fact Register

**Review opened:** 2027-01-02  
**Status:** Phase 1 in progress; Phase 2 route measurements not approved for publication.  
**Scope:** Editorial facts for `/destinations/alexandria-borg-el-arab-airport/`. This register is an internal control document, not passenger-facing copy.

## Evidence classes

- **Official government / aviation authority:** primary source for identity, published airport data, official projects and aeronautical information.
- **Airport / airline operational notice:** use only for the stated operator or carrier and its effective dates.
- **Independent geospatial reference:** useful for coordinate cross-checking; not a substitute for an official surveyed point.
- **Commercial route estimate:** not accepted as a published distance unless start/end points and routing method are reproducible.
- **Al Wakeel operating fact:** must be checked against approved internal operating rules; never presented as an airport-authority rule.

## Verified facts and publication decisions

| Fact | Evidence / source | Class | Decision | Last checked |
|---|---|---|---|---|
| Ministry page names the airport “مطار الإسكندرية الدولي”. | https://www.civilaviation.gov.eg/Airport/getAirport/8 | Official government | Publish official name; retain “مطار برج العرب” as familiar/search name. | 2027-01-02 |
| Ministry profile says the airport is about 40 km east of Alexandria. | Same Ministry profile; coordinates cross-check below | Official page contains a conflict | Do **not** publish “east”. Preserve the approximate 40 km only with a clear caveat; flag the direction for correction by the source authority. | 2027-01-02 |
| Airport reference position is reported around 30°55′05″N, 29°41′45″E. | JICA report reproducing AIP chart AD 2.HEBA-9: https://openjicareport.jica.go.jp/pdf/12056735_01.pdf ; cross-check: https://www.geonames.org/6297292/alexandria-international-airport.html | Aviation chart reproduced by JICA + independent geospatial reference | Internal geographic cross-check only. Do not treat the airport reference point as the terminal vehicle drop-off point. | 2027-01-02 |
| The airport is geographically west/southwest of the main urban area, not east. | Airport coordinates above compared with mapped central/eastern Alexandria reference points; independent airport overview: https://mapcarta.com/24940262 | Geospatial cross-check | The page must not repeat the Ministry page's “east” wording. Public copy should describe the discrepancy neutrally until the Ministry corrects its profile. | 2027-01-02 |
| Terminal 1 opened in 2010; the 2024 government statement gives 24,000 m² and 1.2m annual design capacity. | https://sis.gov.eg/en/media-center/news/prime-minister-madbouly-surveys-borg-el-arab-international-airport-expansion/ | Official government statement | Publish as dated design/history data, not current throughput. | 2027-01-02 |
| Terminal 2 was described in the 2024 government statement as 40,000 m², 4.8m annual design capacity; total planned capacity after operation 6m annually. | Same 2024 government statement | Official government statement | Publish only with “design capacity / announced project data” qualifier. Never imply actual annual passenger count. | 2027-01-02 |
| Ministry's 2025 year-end update says Terminal 2 was completed and traffic transferred to it, with the receiving/departing building improved. | https://web.civilaviation.gov.eg/Media/NewsDetails?NewsID=1624 | Official ministry update | Latest located government operational-status statement; still tell passengers to confirm their terminal with airline/itinerary. | 2027-01-02 |
| Government project statement describes arrival/departure halls, baggage belts, passport counters, waiting areas and parking. | 2024 government statement above | Official government statement | Publish as described facilities, not guarantees of access, availability or current parking occupancy. | 2027-01-02 |
| ICAO identifier changed from HEBA to HEAX effective 2025-09-04. | EUROCONTROL Egypt AIRAC summary: https://www.eurocontrol.int/sites/default/files/2025-09/he-2025-02.pdf ; current Egyptian AIP amendment: https://nansceg.net/AIRAC%20AMDT%2005_26.pdf | Aviation authority / current AIP | Publish with effective date. Current AIP AIRAC 05/26 is effective 2026-12-24 and lists HEAX pages. | 2027-01-02 |
| IATA commercial location code is ALY for flights operating on/after 2026-09-16; HBE was reinstated for certain AEGEAN bookings with travel dates 2026-08-08 through 2026-09-15. | IATA code lookup: https://www.iata.org/en/publications/directories/code-search/?airport.search=ALY ; AEGEAN partner notice: https://www.aegeanhub.com/en/booking-process-and-sales/newsletter/ | IATA official code lookup + airline operational notice | Publish ALY with effective-date context. Explain legacy HBE on some documents and direct passengers to their carrier; do not instruct self-amendment. | 2027-01-02 |
| The Ministry airport profile states “current area 43669 km2”. | Ministry airport profile | Official page, apparent unit/data defect | Do not publish. The unit is implausible for an airport footprint and must be confirmed before any reuse. | 2027-01-02 |
| The Ministry airport profile still displays 1.2m passengers/year as the terminal capacity. | Ministry airport profile compared with 2024 Terminal 2 project statement and 2025 transfer update | Official page appears stale / incomplete | Do not present as total current airport capacity. Keep Terminal 1's 1.2m design capacity distinct from Terminal 2 and total design capacity. | 2027-01-02 |
| Tameer Axis / “Al-Meshir Abu Zekry” is described as 35 km, from Cairo–Alexandria Desert Road junction to Sidi Kerir / Borg El Arab Airport road, with nine lanes each direction. | https://www.presidency.eg/AR/قسم-الأخبار/أخبار-رئاسية/الرئيس-عبد-الفتاح-السيسي-يفتتح-محور-التعمير-بالإسكندرية-محور-أبو-ذكري-5-12-2022/ | Official presidency statement (2022) | Historical network description only. Do not claim every transfer uses this axis or that it is always the fastest route. | 2027-01-02 |
| Airport archive images depict a November 2024 official event, not current passenger operations. | Ministry media item: https://web.civilaviation.gov.eg/Media/NewsDetails?NewsID=1397 | Official archive photography | Keep explicit historical captions/ALT. Do not use as evidence of current arrivals layout or meeting point. | 2027-01-02 |
| Al Wakeel requests flight number, airline, date/time, passengers, bags and exact final address; four-hour airport booking lead time is an internal form rule. | Al Wakeel booking flow and approved operating rules | Internal operating fact | Publish as Al Wakeel process only; never imply airport authority requirement. | 2027-01-02 |
| Approved route fares are sourced from the shared pricing file and must not be hard-coded into guide prose. | `shared/pricing-fares.js` and booking pricing tests | Internal operating fact | Preserve source-of-truth pricing; no fare edits in this project without separate approval. | 2027-01-02 |

## Unresolved conflicts / do-not-publish list

1. **Cardinal direction:** the Ministry airport profile says “east”; geographic coordinates and independent geospatial references place the airport west/southwest of Alexandria's urban area. The site must not echo the disputed direction. PR #492 proposes a narrow correction and is awaiting CI/review.
2. **IATA code transition date:** older travel-industry notices mention August 2026; AEGEAN's detailed notice states HBE reinstated for a defined booking travel-date window and ALY for flights from 16 September 2026. Use the dated carrier notice and current IATA lookup; do not simplify the transition into a single August date.
3. **Terminal allocation:** the 2025 Ministry update says traffic moved to Terminal 2, but the passenger's current flight itinerary / airline remains the source for their specific terminal.
4. **Ministry profile area field:** “43669 km2” is not reusable until the unit and intended metric are confirmed.
5. **Current airport capacity:** do not conflate Terminal 1's 1.2m design capacity with Terminal 2's 4.8m or the announced 6m combined design capacity.

## Phase 2 — route measurement register (not yet approved)

No road distance is approved for publication yet. A named district is not a route endpoint. The current candidate airport-side point is the mapped **New Terminal Building** (OSM/Mapcarta: 30.92733, 29.69972); it is a building reference point, not a verified public vehicle drop-off pin. The final origin must be the legal passenger pick-up/drop-off access point, confirmed against the live road network before routing.

**Routing constraint:** the repository's Google Routes handler is deliberately disabled at the production Worker route (the `/routes/compute` path returns HTTP 410). Do not re-enable or call it for this project without separate approval of the Google Routes billing impact. Phase 2 must use a reproducible routing source that is already authorized and available, or remain unpublished; do not quietly turn on a paid API.

Each measurement must store:
- airport-side origin point (public vehicle drop-off / passenger-terminal access point, not the aerodrome reference point);
- one named, mappable destination landmark;
- coordinates and map data/version;
- routing provider and route profile (driving);
- date/time of measurement;
- distance in km and whether tolls/restricted roads are included;
- a second check for implausible results.

| Requested area | Candidate destination reference point | Candidate coordinates (lat, lon) | Status |
|---|---|---:|---|
| Sidi Gaber | Sidi Gaber railway station | 31.21895, 29.94256 | Candidate from OSM/Mapcarta; route distance not verified |
| Misr Station | Alexandria / Misr railway station | 31.19336, 29.90676 | Candidate from OSM/Mapcarta; route distance not verified |
| Moharam Bek | Moharram Bey railway station | 31.18609, 29.92615 | Candidate from OSM/Mapcarta; route distance not verified |
| Smouha | Victor Emmanuel Square | 31.21452, 29.94566 | Candidate from OSM-derived place listing; route distance not verified |
| Roshdy | Roshdy tram station | 31.22895, 29.95150 | Candidate from OSM/Mapcarta; route distance not verified |
| Sporting | Alexandria Sporting Club mapped site | 31.21512, 29.93331 | Candidate from OSM/Mapcarta; public vehicle gate still to be pinned |
| Kafr Abdo | Kafr Abdo neighbourhood mapped point | 31.22530, 29.95420 | Neighbourhood centroid, not a street address; route distance not verified |
| Gleem | Gleem tram station | 31.23967, 29.96036 | Candidate from OSM/Mapcarta; route distance not verified |
| Miami | Miami neighbourhood mapped point | 31.26567, 29.99369 | Neighbourhood point, not a beach entrance; route distance not verified |
| Agami | Al Hanuvil locality point | 31.11139, 29.76500 | Locality point only; replace with a named road-accessible landmark before publication |
| Borg El Arab | A named central civic/commercial landmark in Borg El Arab | — | Coordinates unresolved; city-centre point must be selected |
| New Borg El Arab | New Borg El Arab city mapped point | 30.86952, 29.60027 | City point candidate; city-authority/central landmark still to be fixed |

**Geospatial references for candidate points:** OSM/Mapcarta records include Sidi Gaber Train Station (https://mapcarta.com/W1236306818), Misr Station (https://mapcarta.com/N1125997846), Moharram Bey Station (https://mapcarta.com/13049618), Smouha Victor Emmanuel Square (https://www.mypacer.com/parks/277289/mydn-smwh-alexandria), Roshdy Station (https://mapcarta.com/N4628330183), Alexandria Sporting Club (https://mapcarta.com/W28806216), Kafr Abdo (https://mapcarta.com/N9621572768), Gleem Station (https://mapcarta.com/N4478874012), Miami (https://mapcarta.com/34823362), Al Hanuvil (https://mapcarta.com/13176726), New Borg El Arab (https://mapcarta.com/13213936), and the New Terminal Building (https://mapcarta.com/W1187017965).

These are **candidate reference points only**. Coordinates from OSM/Mapcarta identify mapped features; they do not establish the correct vehicle entrance, legal stopping point, or route distance.

### Rejected route figures

Public commercial pages currently return materially different airport-to-Sidi-Gaber estimates (for example, 49.3 km on Rome2Rio versus 57 km on a transfer vendor page). The destination point and routing method are not consistently specified. These figures are therefore **not accepted** for the page's distance table.

- https://www.rome2rio.com/s/Borg-El-Arab-Airport-HBE/Sidi-Gaber-Station
- https://ahlantransfer.com/transfers/borg-el-arab-airport-alexandria-to-sidi-gaber

**Phase 2 acceptance rule:** no distance enters the public page until the exact endpoints and reproducible driving route are recorded. Do not replace missing measurements with straight-line distances or estimated travel times.
