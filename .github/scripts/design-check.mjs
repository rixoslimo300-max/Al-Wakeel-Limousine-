#!/usr/bin/env node
/**
 * Design check: runs the Impeccable detector on the pull request and on the base
 * branch, then reports only the findings that are new in this PR.
 *
 * Rules this script implements:
 * - Only findings that are new in the PR fail the check. Findings that already
 *   exist on the base branch never fail it, and the workflow never runs on main.
 * - If the detector cannot run at all (npm/network failure, a target it cannot
 *   scan, an unreadable report), the check warns and passes. An outside tool
 *   must never stop a deploy.
 * - New advisory findings (the detector's own "advisory" flag, such as a colour
 *   that is not in DESIGN.md) are reported as warnings. Set FAIL_ON_ADVISORY=true
 *   to fail on those too.
 *
 * Environment:
 *   BASE_SHA          commit to compare against (github.event.pull_request.base.sha)
 *   GITHUB_WORKSPACE  repository root (default: cwd)
 *   SCAN_PATH         path to scan, relative to the repo root (default: src)
 *   IMPECCABLE_VERSION pinned CLI version (default below)
 *   FAIL_ON_ADVISORY  "true" to fail on new advisory findings as well
 */

import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const VERSION = process.env.IMPECCABLE_VERSION || '4.13.24';
const ROOT = process.env.GITHUB_WORKSPACE || process.cwd();
const SCAN_PATH = process.env.SCAN_PATH || 'src';
const BASE_SHA = (process.env.BASE_SHA || '').trim();
const FAIL_ON_ADVISORY = process.env.FAIL_ON_ADVISORY === 'true';
const BASE_DIR = '/tmp/design-check-base';

const log = (msg) => console.log(msg);
const warn = (msg) => console.log(`::warning::${escapeCommand(msg)}`);
const summary = (md) => {
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
  }
};

function escapeCommand(value) {
  return String(value).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
}

function escapeProperty(value) {
  return escapeCommand(value).replace(/:/g, '%3A').replace(/,/g, '%2C');
}

function git(args, cwd = ROOT) {
  return spawnSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

/** Prepare a worktree of the base commit. Returns null when it is unavailable. */
function prepareBase() {
  if (!BASE_SHA) return null;

  const hasObject = git(['cat-file', '-e', `${BASE_SHA}^{commit}`]);
  if (hasObject.status !== 0) {
    const fetched = git(['fetch', '--depth=1', 'origin', BASE_SHA]);
    if (fetched.status !== 0) {
      warn(`Could not fetch the base commit ${BASE_SHA.slice(0, 8)}; skipping the comparison.`);
      return null;
    }
  }

  git(['worktree', 'remove', '--force', BASE_DIR]);
  const added = git(['worktree', 'add', '--detach', BASE_DIR, BASE_SHA]);
  if (added.status !== 0) {
    warn(`Could not check out the base commit: ${(added.stderr || '').trim()}`);
    return null;
  }
  return BASE_DIR;
}

/** Run the detector in a directory. Returns {ok, findings, reason}. */
function detect(cwd) {
  const args = ['-y', `impeccable@${VERSION}`, 'detect', '--json', SCAN_PATH];
  let lastReason = '';

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const run = spawnSync('npx', args, {
      cwd,
      encoding: 'utf8',
      maxBuffer: 128 * 1024 * 1024,
      env: {
        ...process.env,
        DO_NOT_TRACK: '1',
        IMPECCABLE_NO_UPDATE_CHECK: '1',
      },
    });

    if (run.error) {
      lastReason = run.error.message;
      continue;
    }

    // 0 = clean, 2 = findings. Anything else means the detector did not complete.
    if (run.status !== 0 && run.status !== 2) {
      lastReason = `exit ${run.status}: ${(run.stderr || '').trim().slice(0, 400)}`;
      continue;
    }

    const raw = (run.stdout || '').trim();
    if (!raw) {
      lastReason = 'empty report';
      continue;
    }

    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        lastReason = 'unexpected report shape';
        continue;
      }
      return { ok: true, findings: parsed };
    } catch (error) {
      lastReason = `unreadable report: ${error.message}`;
    }
  }

  return { ok: false, reason: lastReason };
}

function relativeFile(finding, root) {
  const file = String(finding.file || '');
  const prefix = root.endsWith('/') ? root : `${root}/`;
  return file.startsWith(prefix) ? file.slice(prefix.length) : file;
}

/** Identity of a finding that survives line moves but keeps duplicates apart. */
function findingKey(finding, root) {
  return [
    finding.antipattern || '',
    relativeFile(finding, root),
    finding.ignoreValue || '',
    finding.snippet || '',
  ].join('|');
}

function countByKey(findings, root) {
  const counts = new Map();
  for (const finding of findings) {
    const key = findingKey(finding, root);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return counts;
}

function newFindings(headFindings, baseFindings) {
  const baseCounts = countByKey(baseFindings, BASE_DIR);
  const seen = new Map();
  const fresh = [];

  for (const finding of headFindings) {
    const key = findingKey(finding, ROOT);
    const index = (seen.get(key) || 0) + 1;
    seen.set(key, index);
    if (index > (baseCounts.get(key) || 0)) fresh.push(finding);
  }

  return fresh;
}

function annotate(finding, level) {
  const file = relativeFile(finding, ROOT);
  const line = Number(finding.line) || 1;
  const rule = finding.antipattern || 'impeccable';
  const text = `${finding.snippet || finding.description || finding.name || rule} (${finding.name || rule})`;
  console.log(`::${level} file=${escapeProperty(file)},line=${line},title=${escapeProperty(rule)}::${escapeCommand(text)}`);
}

function main() {
  if (!existsSync(join(ROOT, SCAN_PATH))) {
    warn(`Nothing to scan: ${SCAN_PATH} does not exist.`);
    return 0;
  }

  log(`Scanning ${SCAN_PATH} with impeccable ${VERSION}`);
  const head = detect(ROOT);
  if (!head.ok) {
    warn(`The design detector did not run (${head.reason}). Passing without a design verdict.`);
    summary('### Design check\n\nSkipped: the detector did not run. This is a warning, not a failure.');
    return 0;
  }

  const baseDir = prepareBase();
  if (!baseDir) {
    warn('No base commit to compare against. Passing without a design verdict.');
    summary('### Design check\n\nSkipped: no base commit was available to compare against.');
    return 0;
  }

  const base = detect(baseDir);
  if (!base.ok) {
    warn(`The design detector did not run on the base commit (${base.reason}). Passing without a design verdict.`);
    summary('### Design check\n\nSkipped: the detector did not run on the base commit.');
    return 0;
  }

  const fresh = newFindings(head.findings, base.findings);
  const blocking = fresh.filter((finding) => FAIL_ON_ADVISORY || !finding.advisory);
  const advisoryOnly = fresh.filter((finding) => !FAIL_ON_ADVISORY && finding.advisory);

  log(`${head.findings.length} findings on the PR, ${base.findings.length} on the base, ${fresh.length} new.`);

  for (const finding of blocking) annotate(finding, 'error');
  for (const finding of advisoryOnly) annotate(finding, 'warning');

  const lines = [
    '### Design check',
    '',
    `- Findings on this PR: **${head.findings.length}**`,
    `- Findings on the base branch: **${base.findings.length}**`,
    `- New in this PR: **${fresh.length}** (${blocking.length} blocking, ${advisoryOnly.length} advisory)`,
    '',
  ];

  if (fresh.length === 0) {
    lines.push('No new design findings. Nothing to fix.');
  } else if (blocking.length === 0) {
    lines.push('New advisory findings only. They are listed as warnings and do not fail the check.');
    for (const finding of advisoryOnly.slice(0, 40)) {
      lines.push(`- \`${relativeFile(finding, ROOT)}:${finding.line}\` ${finding.snippet || finding.name}`);
    }
    if (advisoryOnly.length > 40) lines.push(`- ...and ${advisoryOnly.length - 40} more.`);
  } else {
    lines.push('New findings that fail this check:');
    for (const finding of blocking.slice(0, 40)) {
      lines.push(`- \`${relativeFile(finding, ROOT)}:${finding.line}\` ${finding.snippet || finding.name} (${finding.antipattern})`);
    }
    if (blocking.length > 40) lines.push(`- ...and ${blocking.length - 40} more.`);
    if (advisoryOnly.length) {
      lines.push('', `Plus ${advisoryOnly.length} new advisory findings, reported as warnings.`);
    }
    lines.push('', 'Fix them, or update DESIGN.md when the new value is intentional.');
  }

  summary(lines.join('\n'));
  log(lines.join('\n'));

  return blocking.length > 0 ? 1 : 0;
}

process.exit(main());
