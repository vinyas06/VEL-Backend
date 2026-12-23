import test from 'node:test';
import assert from 'node:assert/strict';
import { browserPolicy } from '../browser-policy.js';

test('production accepts deployed sites and native clients', () => {
  const policy = browserPolicy({ RENDER: 'true' });
  for (const origin of [undefined, 'https://vel.veerashaivamart.in',
    'https://vel-demo-80846.web.app', 'https://vel-demo-80846.firebaseapp.com']) {
    assert.equal(policy.accepts(origin), true);
  }
});

test('stale origins cannot be restored by an old frontend variable', () => {
  for (const origin of ['http://localhost:5173', 'https://vel-demo.vercel.app',
    'https://veerashaivamart.com', 'null', 'https://unlisted.example']) {
    const policy = browserPolicy({ NODE_ENV: 'production', FRONTEND_URL: origin });
    assert.equal(policy.accepts(origin), false);
    assert.equal(policy.frontend, 'https://vel.veerashaivamart.in');
  }
});

test('local development can use the local website for email links', () => {
  const policy = browserPolicy({ FRONTEND_URL: 'http://localhost:5173/' });
  assert.equal(policy.accepts('http://localhost:5173'), true);
  assert.equal(policy.frontend, 'http://localhost:5173');
});
