# Egypt place gazetteer ingestion

This repository now has a deterministic, provenance-preserving GeoJSON ingestion step for a future Egypt-local place index.

## Build

Export a GeoJSON FeatureCollection from a source whose license permits the intended use, then run:

```sh
node scripts/build-egypt-gazetteer.mjs input.geojson public/data/egypt-gazetteer.json "OpenStreetMap" "ODbL-1.0" "© OpenStreetMap contributors" "2026-12-07T00:00:00.000Z"
```

The importer accepts only Point features with an explicit Egypt country property, a stable source identifier, a name, and coordinates inside the Egypt validation bounds. It retains Arabic/English names, available alternate names, category, city/governorate, coordinates, and source/license/attribution metadata. It never fabricates centroids or coordinates.

## Important rollout boundary

The generated file is **not yet connected to the live autocomplete endpoint**. Do not treat this ingestion pipeline as a deployed local gazetteer or claim that the app can resolve a place offline. Before runtime integration, obtain a legally usable Egypt dataset, review its coverage—especially Cairo, Alexandria, and North Coast resorts/compounds/gates—and benchmark precision, recall, p50/p95 latency, and no-result rate against a fixed real query set. Keep Photon as a fallback until the local dataset passes those checks.

## Source and licensing

Every import must declare the actual source, license, attribution, and retrieval timestamp. For OpenStreetMap-derived data, preserve ODbL obligations and attribution. Do not merge records from sources with incompatible terms into one export without reviewing their licenses.
