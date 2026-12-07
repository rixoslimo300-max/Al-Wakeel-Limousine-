# Egypt place gazetteer ingestion

This repository contains a deterministic, provenance-preserving GeoJSON importer for building a future Egypt-local place index.

## Source dataset

Use the public Egypt extract from [Geofabrik](https://download.geofabrik.de/africa/egypt/). The standard `egypt-latest.osm.pbf` extract is approximately 171 MB in the current published listing, so it must **not** be placed in the web app bundle or Cloudflare Worker source. Process it offline in a CI artifact or controlled data-build environment.

Geofabrik documents that its public extracts are OpenStreetMap-derived and licensed under ODbL 1.0; derived databases must retain the same license and acknowledge OpenStreetMap as the source. See [Geofabrik download and license notes](https://www.geofabrik.de/en/data/download.html) and [OpenStreetMap copyright and attribution requirements](https://www.openstreetmap.org/copyright).

## Build contract

1. Download the Egypt-only PBF from the Geofabrik Egypt directory.
2. Convert it to a GeoJSON FeatureCollection containing named Point features, retaining OSM type/id and all name/alternate-name/category/locality tags. The conversion must not merge in data from another country.
3. Run the importer with the explicit `--verified-egypt-extract` flag:

```sh
node scripts/build-egypt-gazetteer.mjs input.geojson public/data/egypt-gazetteer.json "Geofabrik Egypt / OpenStreetMap" "ODbL-1.0" "© OpenStreetMap contributors" "2026-12-07T00:00:00.000Z" --verified-egypt-extract
```

The flag is an operator assertion that the input was generated solely from the Egypt regional extract; it is not a substitute for verifying the downloaded source. The importer also rejects coordinates outside broad Egypt validation bounds, preserves OSM IDs, and rejects any feature explicitly tagged as another country. It accepts only Point geometries: it does not invent centroids for roads, polygons, or resorts.

## Current rollout boundary

The importer does **not** mean a populated gazetteer is deployed or connected to live autocomplete. The raw extract still needs a tested conversion pipeline and coverage audit. In particular, named ways/relations, compounds, gates, and resort phases need geometry-aware treatment; they must not be silently discarded or assigned guessed coordinates. Keep Photon as a live fallback until the local index passes precision/recall and latency benchmarks for Cairo, Alexandria, and North Coast queries.

## Required benchmark and attribution

Before runtime rollout, record source snapshot date, record counts by feature/category, Arabic/English name coverage, and rejected-record counts. Test a fixed set of real queries and report precision, recall, no-result rate, cache hit rate, and p50/p95 latency. Avoid retaining raw customer-entered addresses in telemetry.

Any public use or distribution of OSM-derived data must satisfy ODbL attribution/share-alike requirements. Display an appropriate OpenStreetMap attribution notice and link to the ODbL/copyright information where users can find it. Do not combine incompatible third-party datasets without reviewing their licenses.
