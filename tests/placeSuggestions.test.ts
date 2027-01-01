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

test('a listed area beats the city name the provider already gave', () => {
  // «القاهرة» is longer than «ميفيدا», but it says nothing new: the address
  // also names ميفيدا, which is the place that tells us the real city.
  const featureWithBoth = feature({
    id: 'mivida-club',
    name: 'Mivida Club House 3',
    city: 'القاهرة',
    address: 'شارع ميفيدا, القاهرة, مصر',
  });
  assert.equal(providerCityLabel(featureWithBoth), 'القاهرة الجديدة');

  // The same rule keeps a Sheikh Zayed place out of «الجيزة».
  const zayed = feature({ id: 'z', name: 'Westown Club', city: 'الجيزة', address: 'الشيخ زايد, الجيزة, مصر' });
  assert.equal(providerCityLabel(zayed), 'الشيخ زايد');

  // When the text names nothing more specific, the provider label stands.
  const plain = feature({ id: 'p', name: 'كشك', city: 'الجيزة', address: 'شارع الهرم, الجيزة, مصر' });
  assert.equal(providerCityLabel(plain), 'الجيزة');
});

test('a listed place is not offered twice, once in each script', () => {
  const directory = searchPlaceDirectory('ابوقير', { limit: 6 });
  assert.equal(directory[0]?.name, 'أبو قير');
  const rows = refineProviderSuggestions(directory, [
    // The same place the list already shows, named in English.
    feature({ id: 'abu-qir', name: 'Abu Qir', city: 'الإسكندرية', address: 'Abu Qir, Alexandria, Egypt' }),
    // A street inside it is a different place and stays.
    feature({
      id: 'street',
      name: 'شارع خلف مستشفى ابو قير',
      city: 'الإسكندرية',
      address: 'أبو قير, الإسكندرية, مصر',
    }),
    feature({
      id: 'housing',
      name: 'Abou Qir Economic Housing',
      city: 'الإسكندرية',
      address: '1, شارع بورسعيد, أبو قير',
    }),
  ]);
  assert.deepEqual(rows.map((row) => row.feature.id), ['street', 'housing']);
});

test('a compound is not offered again under its English name or an alias', () => {
  const directory = searchPlaceDirectory('ماونتن فيو', { limit: 6 });
  assert.equal(directory.length, 2);
  const rows = refineProviderSuggestions(directory, [
    feature({ id: 'park-en', name: 'Mountain View October Park', city: '6 أكتوبر', address: '6th of October, Giza' }),
    feature({ id: 'park-alias', name: 'مونتن فيو اكتوبر بارك', city: '6 أكتوبر', address: 'الجيزة' }),
    feature({ id: 'icity', name: 'Mountain View iCity', city: 'القاهرة الجديدة', address: 'New Cairo' }),
  ]);
  assert.deepEqual(rows.map((row) => row.feature.id), []);
});
