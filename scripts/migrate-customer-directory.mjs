import { createSign } from 'node:crypto';

const projectId = process.env.FIREBASE_PROJECT_ID || 'gen-lang-client-0549936851';
const databaseId = process.env.FIRESTORE_DATABASE_ID || 'ai-studio-b275346b-7a44-492c-932b-7c87a20b5557';
const rawServiceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
const apply = process.argv.includes('--apply');

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

if (!projectId || !rawServiceAccount) {
  fail('Set FIREBASE_PROJECT_ID and FIREBASE_SERVICE_ACCOUNT_JSON. No data was changed.');
} else {
  let serviceAccount;
  try {
    serviceAccount = JSON.parse(rawServiceAccount);
  } catch {
    fail('FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON. No data was changed.');
  }

  if (serviceAccount) {
    const now = Math.floor(Date.now() / 1000);
    const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const unsigned = [
      encode({ alg: 'RS256', typ: 'JWT' }),
      encode({
        iss: serviceAccount.client_email,
        scope: 'https://www.googleapis.com/auth/datastore',
        aud: 'https://oauth2.googleapis.com/token',
        iat: now,
        exp: now + 3600,
      }),
    ].join('.');
    const signer = createSign('RSA-SHA256');
    signer.update(unsigned);
    signer.end();
    const assertion = unsigned + '.' + signer.sign(serviceAccount.private_key, 'base64url');

    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }),
    });
    if (!tokenResponse.ok) throw new Error('Google OAuth token request failed: ' + tokenResponse.status);
    const { access_token: accessToken } = await tokenResponse.json();
    const root = 'https://firestore.googleapis.com/v1/projects/' +
      encodeURIComponent(projectId) + '/databases/' + encodeURIComponent(databaseId) + '/documents';
    const headers = { authorization: 'Bearer ' + accessToken, 'content-type': 'application/json' };

    let pageToken = '';
    let scanned = 0;
    let eligible = 0;
    let written = 0;
    do {
      const url = new URL(root + '/customers');
      url.searchParams.set('pageSize', '500');
      if (pageToken) url.searchParams.set('pageToken', pageToken);
      const response = await fetch(url, { headers });
      if (!response.ok) throw new Error('Could not list customers: ' + response.status + ' ' + (await response.text()).slice(0, 300));
      const page = await response.json();
      for (const document of page.documents || []) {
        scanned += 1;
        const uid = document.name.split('/').pop();
        if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) continue;
        const fields = document.fields || {};
        const string = (key) => fields[key]?.stringValue;
        const displayName = String(string('displayName') || 'عميل الوكيل').trim().slice(0, 80);
        const phone = String(string('phone') || '').trim().slice(0, 35);
        const updatedAt = String(string('updatedAt') || new Date().toISOString()).slice(0, 40);
        // Legacy customer documents do not prove the current Firebase Auth
        // emailVerified claim. Never copy their email into the admin directory.
        // A verified account sync can add the address later from its live Auth state.
        const projection = {
          displayName: { stringValue: displayName },
          phone: { stringValue: phone },
          updatedAt: { stringValue: updatedAt },
        };
        eligible += 1;
        if (!apply) continue;

        const target = root + '/customerDirectoryProfiles/' + encodeURIComponent(uid);
        const mask = Object.keys(projection).map((key) => 'updateMask.fieldPaths=' + encodeURIComponent(key)).join('&');
        const write = await fetch(target + '?' + mask, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({ fields: projection }),
        });
        if (!write.ok) throw new Error('Directory backfill failed for UID ' + uid + ': ' + write.status + ' ' + (await write.text()).slice(0, 300));
        written += 1;
      }
      pageToken = page.nextPageToken || '';
    } while (pageToken);

    console.log(JSON.stringify({
      mode: apply ? 'apply' : 'dry-run',
      databaseId,
      scanned,
      eligible,
      written,
      note: apply
        ? 'Directory projection backfill completed. Verify counts and admin flows before deploying restrictive Firestore rules.'
        : 'No data was changed. Review the counts, then rerun with --apply to backfill the separate directory collection.',
    }, null, 2));
  }
}
