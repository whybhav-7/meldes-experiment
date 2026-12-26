import test from 'node:test';
import assert from 'node:assert/strict';
import { isOriginAllowed, normalizeOrigin } from './cors.js';

test('normalizeOrigin trims whitespace, trailing slashes, and lowercases', () => {
  assert.equal(normalizeOrigin('  https://Melde-Lab.Vercel.App/// '), 'https://melde-lab.vercel.app');
});

test('allows exact FRONTEND_URL and ALLOWED_ORIGINS entries in production', () => {
  const env: NodeJS.ProcessEnv = {
    NODE_ENV: 'production',
    FRONTEND_URL: 'https://melde-lab.vercel.app/',
    ALLOWED_ORIGINS: 'https://physics.example.edu, https://melde-lab-*.vercel.app',
  };

  assert.equal(isOriginAllowed(undefined, env), true);
  assert.equal(isOriginAllowed('https://melde-lab.vercel.app', env), true);
  assert.equal(isOriginAllowed('https://physics.example.edu', env), true);
  assert.equal(isOriginAllowed('https://melde-lab-pr-42.vercel.app', env), true);
  assert.equal(isOriginAllowed('https://evil.vercel.app', env), false);
  assert.equal(isOriginAllowed('https://attacker.example.com', env), false);
});

test('ignores bare wildcard "*" in allowlist', () => {
  const env: NodeJS.ProcessEnv = {
    NODE_ENV: 'production',
    ALLOWED_ORIGINS: '*',
  };
  assert.equal(isOriginAllowed('https://random-site.example.com', env), false);
});

test('allows localhost origins automatically outside production', () => {
  const env: NodeJS.ProcessEnv = {
    NODE_ENV: 'development',
  };
  assert.equal(isOriginAllowed('http://localhost:5173', env), true);
  assert.equal(isOriginAllowed('http://localhost:3000', env), true);
  assert.equal(isOriginAllowed('http://127.0.0.1:4173', env), true);
});
