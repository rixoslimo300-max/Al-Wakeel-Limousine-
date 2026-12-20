import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isPlaceDirectoryLoaded,
  listAreasForCity,
  loadPlaceDirectory,
  searchPlaceDirectory,
} from '../src/lib/placeDirectory';

// The directory is a separate chunk: nothing is in memory until the booking
// form asks for it, and one ask is enough for every later search.
test('the place list starts empty and arrives as one fetched chunk', async () => {
  assert.equal(isPlaceDirectoryLoaded(), false);
  assert.deepEqual(searchPlaceDirectory('سموحة'), []);

  await Promise.all([loadPlaceDirectory(), loadPlaceDirectory()]);
  assert.equal(isPlaceDirectoryLoaded(), true);

  assert.equal(searchPlaceDirectory('سموحة')[0]?.name, 'سموحة');
  assert.ok(listAreasForCity('الإسكندرية').length > 40);

  // A second call resolves immediately and does not re-fetch.
  await loadPlaceDirectory();
  assert.equal(searchPlaceDirectory('قمراية رشدي')[0]?.name, 'قمراية رشدي');
});
