import test from 'node:test';
import assert from 'node:assert/strict';
import { DIRECTORY_PLACES } from '../src/data/placeDirectoryPlaces';
import { setPlaceDirectoryForTests, searchPlaceDirectory } from '../src/lib/placeDirectory';
import { providerCityLabel, refineProviderSuggestions } from '../src/lib/placeSuggestions';
import type { PlaceSearchFeature } from '../src/lib/placeSearch';

setPlaceDirectoryForTests(DIRECTORY_PLACES);

function feature(over: Partial<PlaceSearchFeature>): PlaceSearchFeature {
  return {
    id: over.id ?? 'f1',
    name: over.name ?? 'مكان',
    address: over.address ?? '',
    city: over.city ?? '',
    state: over.state ?? '',
    country: over.country ?? 'Egypt',
    latitude: over.latitude ?? 0,
    longitude: over.longitude ?? 0,
    category: over.category ?? 'place',
    precision: over.precision,
    source: over.source,
  };
}

test('a provider row from another governorate is dropped when the list already answered', () => {
  const directory = searchPlaceDirectory('الأهرامات', { limit: 6 });
  assert.equal(directory[0]?.name, 'أهرامات الجيزة');
  const rows = refineProviderSuggestions(directory, [
    feature({ id: 'lib', name: 'مكتبة الإسكندرية', city: 'الإسكندرية', address: 'الإسكندرية, مصر' }),
    feature({ id: 'gate', name: 'بوابة الأهرامات', city: 'الجيزة', address: 'الهرم, الجيزة, مصر' }),
  ]);
  assert.deepEqual(rows.map((row) => row.feature.id), ['gate']);
});

test('the listed city wins over the provider’s coarse label', () => {
  const mivida = feature({
    id: 'mivida-church',
    name: 'Mivida Church',
    city: 'القاهرة',
    address: 'شارع ميفيدا, القاهرة الجديدة, القاهرة, مصر',
  });
  assert.equal(providerCityLabel(mivida), 'القاهرة الجديدة');

  const zayed = feature({
    id: 'allegria-club',
    name: 'Allegria Club',
    city: 'الجيزة',
    address: 'الشيخ زايد, الجيزة, مصر',
  });
  assert.equal(providerCityLabel(zayed), 'الشيخ زايد');
});

test('a provider row that the list already carries is not shown twice', () => {
  const directory = searchPlaceDirectory('سموحة', { limit: 6 });
  const rows = refineProviderSuggestions(directory, [
    feature({ id: 'dup', name: 'سموحة', city: 'الإسكندرية', address: 'الإسكندرية' }),
    feature({ id: 'other', name: 'نادي سموحة', city: 'الإسكندرية', address: 'سموحة, الإسكندرية' }),
  ]);
  assert.deepEqual(rows.map((row) => row.feature.id), ['other']);
});

test('with no directory answer every provider row is kept', () => {
  const rows = refineProviderSuggestions([], [
    feature({ id: 'a', name: 'مكان بعيد', city: 'الإسكندرية', address: 'الإسكندرية' }),
    feature({ id: 'b', name: 'مكان آخر', city: 'القاهرة', address: 'القاهرة' }),
  ]);
  assert.deepEqual(rows.map((row) => row.feature.id), ['a', 'b']);
});

test('the directory answer stays first for City Stars and for New Cairo districts', () => {
  assert.equal(searchPlaceDirectory('سيتي ستارز', { limit: 6 })[0]?.name, 'سيتي ستارز');
  assert.equal(searchPlaceDirectory('مدينة نصر', { limit: 6 })[0]?.name, 'مدينة نصر');
  const cityStars = searchPlaceDirectory('سيتي ستارز', { limit: 1 })[0];
  assert.equal(cityStars?.city, 'القاهرة');
  const rows = refineProviderSuggestions([cityStars!], [
    feature({ id: 'x', name: 'City Stars Mall', city: 'القاهرة', address: 'مدينة نصر, القاهرة, مصر' }),
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.cityLabel, 'القاهرة');
});
