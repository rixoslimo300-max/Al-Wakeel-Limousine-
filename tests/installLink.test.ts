import assert from 'node:assert/strict';
import test from 'node:test';
import { isInstallLinkRequested, isInstallPagePath, withoutInstallLinkParam } from '../src/lib/installLink';

test('only ?install=1 opens the install card', () => {
  assert.equal(isInstallLinkRequested('?install=1'), true);
  assert.equal(isInstallLinkRequested('?utm_source=whatsapp&install=1'), true);
  assert.equal(isInstallLinkRequested(''), false);
  assert.equal(isInstallLinkRequested('?install=0'), false);
  assert.equal(isInstallLinkRequested('?install=true'), false);
  assert.equal(isInstallLinkRequested('?installed=1'), false);
});

test('closing the card removes only the install parameter', () => {
  assert.equal(withoutInstallLinkParam('/', '?install=1', ''), '/');
  assert.equal(withoutInstallLinkParam('/', '?install=1&utm_source=qr', '#fleet'), '/?utm_source=qr#fleet');
  assert.equal(withoutInstallLinkParam('/services', '?install=1', ''), '/services');
  assert.equal(withoutInstallLinkParam('/', '', '#contact'), '/#contact');
});

test('/install/ is the share address for the same card', () => {
  assert.equal(isInstallPagePath('/install'), true);
  assert.equal(isInstallPagePath('/install/'), true);
  assert.equal(isInstallPagePath('/'), false);
  assert.equal(isInstallPagePath('/installed'), false);
  assert.equal(isInstallPagePath('/services/install'), false);
  assert.equal(isInstallPagePath('/install/app'), false);
});
