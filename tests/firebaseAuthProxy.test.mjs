import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequest } from '../functions/__/auth/[[path]].js';

test('proxies Firebase auth GET requests to the fixed Firebase project origin', async () => {
  const originalFetch = globalThis.fetch;
  let requestedUrl = '';
  let redirectMode = '';
  globalThis.fetch = async (request) => {
    requestedUrl = request.url;
    redirectMode = request.redirect;
    return new Response('firebase-helper', { status: 200 });
  };

  try {
    const response = await onRequest({
      request: new Request('https://app.example/__/auth/iframe?apiKey=test-key')
    });
    assert.equal(requestedUrl, 'https://gen-lang-client-0549936851.firebaseapp.com/__/auth/iframe?apiKey=test-key');
    assert.equal(redirectMode, 'manual');
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(await response.text(), 'firebase-helper');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('preserves POST method and request body for Firebase auth handler calls', async () => {
  const originalFetch = globalThis.fetch;
  let method = '';
  let body = '';
  globalThis.fetch = async (request) => {
    method = request.method;
    body = await request.text();
    return new Response('ok', { status: 200 });
  };

  try {
    const response = await onRequest({
      request: new Request('https://app.example/__/auth/handler?mode=select', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: 'credential=sample'
      })
    });
    assert.equal(method, 'POST');
    assert.equal(body, 'credential=sample');
    assert.equal(response.status, 200);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('does not proxy paths outside Firebase auth helper namespace', async () => {
  const originalFetch = globalThis.fetch;
  let called = false;
  globalThis.fetch = async () => {
    called = true;
    return new Response('unexpected');
  };

  try {
    const response = await onRequest({
      request: new Request('https://app.example/api/private')
    });
    assert.equal(response.status, 404);
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('returns a controlled 502 when Firebase auth upstream is unavailable', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error('upstream unavailable');
  };

  try {
    const response = await onRequest({
      request: new Request('https://app.example/__/auth/iframe')
    });
    assert.equal(response.status, 502);
    assert.match(response.headers.get('content-type') || '', /text\/plain/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
