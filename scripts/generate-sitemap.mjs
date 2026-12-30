/**
 * Writes public/sitemap.xml and public/sitemap-2.xml with a real <lastmod> for every public page.
 *
 * The date comes from git: the last commit that touched one of the files that
 * carry that page's copy (see config/sitemap-pages.mjs). A shallow clone has no
 * history to ask, so the page keeps the date already in the published sitemap
 * and, failing that, the build commit's date. The script never invents a date
 * for a page and never fails the build over a missing git.
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITEMAP_PAGES, SITE_ORIGIN } from '../config/sitemap-pages.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sitemapPath = join(root, 'public', 'sitemap.xml');
const sitemapAliasPath = join(root, 'public', 'sitemap-2.xml');
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function gitDate(args) {
  try {
    const out = execFileSync('git', args, {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return ISO_DATE.test(out) ? out : null;
  } catch {
    return null;
  }
}

/** lastmod values already published, used when this clone has no history for a page. */
function readPublishedDates() {
  if (!existsSync(sitemapPath)) return new Map();
  const xml = readFileSync(sitemapPath, 'utf8');
  const dates = new Map();
  for (const block of xml.match(/<url>[\s\S]*?<\/url>/g) || []) {
    const loc = (block.match(/<loc>([^<]+)<\/loc>/) || [])[1];
    const lastmod = (block.match(/<lastmod>([^<]+)<\/lastmod>/) || [])[1];
    if (loc && lastmod && ISO_DATE.test(lastmod)) dates.set(loc, lastmod);
  }
  return dates;
}

/**
 * A shallow clone has one commit and no parents, so `git log -- <path>` reports
 * that commit for every file: it would claim every page changed in the last
 * push. Ask for the history first, and trust the published dates when it is not
 * there.
 */
function isShallowClone() {
  try {
    return execFileSync('git', ['rev-parse', '--is-shallow-repository'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim() === 'true';
  } catch {
    return true;
  }
}

const shallow = isShallowClone();
const published = readPublishedDates();
const buildDate = gitDate(['log', '-1', '--format=%cs']);
const fallbackDate = buildDate || new Date().toISOString().slice(0, 10);

const today = new Date().toISOString().slice(0, 10);
let fromHistory = 0;
let fromPublished = 0;
let fromBuild = 0;

const entries = SITEMAP_PAGES.map((page) => {
  const loc = SITE_ORIGIN + page.path;
  let lastmod = shallow ? null : gitDate(['log', '-1', '--format=%cs', '--', ...page.sourcePaths]);
  if (lastmod) fromHistory += 1;
  else if (published.has(loc)) {
    lastmod = published.get(loc);
    fromPublished += 1;
  } else {
    lastmod = fallbackDate;
    fromBuild += 1;
  }
  // A commit can carry a date slightly ahead of the build clock; a lastmod in
  // the future is a signal Google ignores, so never publish one.
  if (lastmod > today) lastmod = today;

  const hints =
    (page.changefreq ? '<changefreq>' + page.changefreq + '</changefreq>' : '') +
    (page.priority ? '<priority>' + page.priority + '</priority>' : '');
  return '<url><loc>' + loc + '</loc><lastmod>' + lastmod + '</lastmod>' + hints + '</url>';
});

const xml =
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  entries.map((entry) => '  ' + entry).join('\n') +
  '\n</urlset>\n';

writeFileSync(sitemapPath, xml);
writeFileSync(sitemapAliasPath, xml);

const dates = entries.map((entry) => (entry.match(/<lastmod>([^<]+)<\/lastmod>/) || [])[1]);
console.log(
  'sitemap.xml and sitemap-2.xml written: ' + entries.length + ' URLs' + (shallow ? ' (shallow clone: no history to read)' : '') + ', lastmod ' + dates.slice().sort()[0] + ' → ' + dates.slice().sort().at(-1) +
    ' (' + fromHistory + ' from git history, ' + fromPublished + ' kept from the published sitemap, ' + fromBuild + ' from the build commit)'
);
