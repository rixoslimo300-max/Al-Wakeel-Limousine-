/**
 * Tells IndexNow (Bing, Yandex, Seznam, Naver) which pages this deploy changed.
 *
 * Runs after the site is live, in .github/workflows/deploy-site-pages.yml. The
 * URL list comes from the sitemap that was just built, and the per-page answer
 * "did this page change?" comes from config/sitemap-pages.mjs: the same
 * sourcePaths that give every page its <lastmod> also say which files carry
 * that page's copy. A page is submitted when one of its source files changed
 * between the commit that was live before this push and the commit being
 * deployed.
 *
 * Nothing here can fail the deploy: every step is wrapped, the workflow step
 * also carries continue-on-error, and a bad answer from IndexNow only logs a
 * warning. IndexNow is a hint to search engines; it is never a deploy gate.
 *
 * INDEXNOW_DRY_RUN=1 prints what would be sent without calling the API.
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITEMAP_PAGES, SITE_ORIGIN } from '../config/sitemap-pages.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ENDPOINT = 'https://api.indexnow.org/indexnow';
const HOST = new URL(SITE_ORIGIN).host;
const TIMEOUT_MS = 20000;
/** Above this many changed pages, submitting the whole sitemap is cheaper than being clever. */
const WHOLE_SITE_THRESHOLD = 16;
/** Files whose change can alter any page's rendered HTML, so every page counts as changed. */
const SHARED_BUILD_FILES = [
  'config/sitemap-pages.mjs',
  'scripts/generate-sitemap.mjs',
  'vite.config.ts',
];

const dryRun = process.env.INDEXNOW_DRY_RUN === '1';

function git(args) {
  try {
    return {
      ok: true,
      out: execFileSync('git', args, {
        cwd: root,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim(),
    };
  } catch {
    return { ok: false, out: '' };
  }
}

function commitExists(sha) {
  return /^[0-9a-f]{7,40}$/i.test(sha) && git(['rev-parse', '--verify', '--quiet', sha + '^{commit}']).ok;
}

/** URLs already published before this push, read from the sitemap at that commit. */
function urlsAt(sha) {
  const show = git(['show', sha + ':public/sitemap.xml']);
  if (!show.ok) return new Set();
  return new Set(
    (show.out.match(/<loc>([^<]+)<\/loc>/g) || []).map((tag) => tag.replace(/<\/?loc>/g, '').trim()),
  );
}

/** The URLs the build actually published, so the sitemap file stays the one source of truth. */
function publishedUrls() {
  const built = join(root, 'dist', 'sitemap.xml');
  const source = existsSync(built) ? built : join(root, 'public', 'sitemap.xml');
  const xml = readFileSync(source, 'utf8');
  return (xml.match(/<loc>([^<]+)<\/loc>/g) || [])
    .map((tag) => tag.replace(/<\/?loc>/g, '').trim())
    .filter((url) => url.startsWith(SITE_ORIGIN));
}

/**
 * The key file lives in public/ and ships to the site root. IndexNow wants the
 * file name and its content to be the key, so one file carries both.
 */
function readKey() {
  const files = readdirSync(join(root, 'public')).filter((name) => /^[a-f0-9]{8,128}\.txt$/i.test(name));
  if (files.length !== 1) {
    throw new Error('expected exactly one IndexNow key file in public/, found ' + files.length);
  }
  const fileName = files[0];
  const content = readFileSync(join(root, 'public', fileName), 'utf8').trim();
  const key = fileName.replace(/\.txt$/i, '');
  if (content !== key) {
    throw new Error(fileName + ' does not contain the key (' + content.length + ' characters read)');
  }
  return { key, keyLocation: SITE_ORIGIN + '/' + fileName };
}

/** Which published pages changed since the previously deployed commit. */
function changedUrls(urls, before) {
  if (!commitExists(before)) {
    console.log('No usable previous commit (workflow_dispatch or a shallow clone): every published page counts as changed.');
    return { urls, reason: 'no previous commit' };
  }

  const current = process.env.GITHUB_SHA || git(['rev-parse', 'HEAD']).out;
  const diff = git(['diff', '--name-only', before, current]);
  if (!diff.ok) {
    console.log('Could not read the diff from ' + before + ': every published page counts as changed.');
    return { urls, reason: 'diff unavailable' };
  }

  const changedFiles = new Set(diff.out.split('\n').map((line) => line.trim()).filter(Boolean));
  const shared = SHARED_BUILD_FILES.filter((file) => changedFiles.has(file));
  if (shared.length) {
    console.log('Shared build files changed (' + shared.join(', ') + '): every published page counts as changed.');
    return { urls, reason: 'shared build files changed' };
  }

  const beforeUrls = urlsAt(before);
  const selected = new Set();
  const why = new Map();
  for (const page of SITEMAP_PAGES) {
    const url = SITE_ORIGIN + page.path;
    if (!urls.includes(url)) continue;
    if (!beforeUrls.has(url)) {
      selected.add(url);
      why.set(url, 'new page');
      continue;
    }
    const touched = page.sourcePaths.filter((path) => changedFiles.has(path));
    if (touched.length) {
      selected.add(url);
      why.set(url, touched.join(', '));
    }
  }

  if (!selected.size) {
    console.log('No page copy changed in this deploy (' + changedFiles.size + ' file(s) changed, none of them page copy).');
    return { urls: [], reason: 'no page changed' };
  }
  for (const [url, cause] of why) console.log('  changed: ' + url + '  <- ' + cause);
  if (selected.size >= WHOLE_SITE_THRESHOLD) {
    console.log(selected.size + ' pages changed, which is most of the site: submitting all ' + urls.length + '.');
    return { urls, reason: 'most of the site changed' };
  }
  return { urls: [...selected], reason: 'changed pages' };
}

function explainStatus(status) {
  switch (status) {
    case 200:
      return 'accepted';
    case 202:
      return 'accepted, key still being validated';
    case 400:
      return 'rejected: the request body was malformed';
    case 403:
      return 'rejected: the key file was not found or does not match';
    case 422:
      return 'rejected: a URL does not belong to this host, or the key does not match';
    case 429:
      return 'rejected: too many requests (the daily quota)';
    default:
      return 'unexpected answer';
  }
}

async function main() {
  const urls = publishedUrls();
  if (!urls.length) {
    console.log('The built sitemap listed no URLs for ' + SITE_ORIGIN + '; nothing to submit.');
    return;
  }

  const { urls: submit, reason } = changedUrls(urls, (process.env.INDEXNOW_BEFORE_SHA || '').trim());
  if (!submit.length) {
    console.log('IndexNow: nothing submitted (' + reason + ').');
    return;
  }

  const { key, keyLocation } = readKey();
  console.log('IndexNow: submitting ' + submit.length + ' URL(s) (' + reason + ') to ' + ENDPOINT);

  if (dryRun) {
    console.log('Dry run: no request sent. Body would be:');
    console.log(JSON.stringify({ host: HOST, keyLocation, urlList: submit }, null, 2));
    return;
  }

  let response;
  try {
    response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: HOST, key, keyLocation, urlList: submit }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    console.log('::warning::IndexNow did not answer (' + (error?.name === 'TimeoutError' ? 'timeout after ' + TIMEOUT_MS + ' ms' : String(error?.message || error)) + '). The deploy is unaffected; the next deploy will try again.');
    return;
  }

  const body = (await response.text().catch(() => '')).trim();
  const verdict = explainStatus(response.status);
  console.log('IndexNow answered HTTP ' + response.status + ' (' + verdict + ')' + (body ? ': ' + body.slice(0, 300) : ' with an empty body'));
  if (response.status === 200 || response.status === 202) {
    console.log('Submitted ' + submit.length + ' URL(s):');
    for (const url of submit) console.log('  ' + url);
  } else {
    console.log('::warning::IndexNow answered HTTP ' + response.status + ' (' + verdict + '). The deploy is unaffected.');
  }
}

main().catch((error) => {
  // Never fail the deploy over a search-engine hint.
  console.log('::warning::IndexNow step skipped: ' + String(error?.message || error));
});
