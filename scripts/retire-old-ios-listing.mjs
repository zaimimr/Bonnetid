#!/usr/bin/env node
import { createPrivateKey, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OLD_APP_ID = '6792056685';
const NEW_APP_LOOKUP = 'https://itunes.apple.com/lookup?id=1615293231&country=no';
const RETIRE_FROM = new Date('2026-12-22T08:00:00+01:00');
const KEY_ID = '8R27M2C973';
const ISSUER_ID = 'da75a7a2-5253-4ab7-9835-1a030d3ed361';
const KEY_PATH = join(dirname(fileURLToPath(import.meta.url)), '..', '.secrets', `AuthKey_${KEY_ID}.p8`);
const API = 'https://api.appstoreconnect.apple.com';

const base64url = (value) => Buffer.from(value).toString('base64url');

function token() {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' }));
  const claims = base64url(
    JSON.stringify({ iss: ISSUER_ID, iat: now, exp: now + 900, aud: 'appstoreconnect-v1' }),
  );
  const signature = sign('sha256', Buffer.from(`${header}.${claims}`), {
    key: createPrivateKey(readFileSync(KEY_PATH)),
    dsaEncoding: 'ieee-p1363',
  });
  return `${header}.${claims}.${signature.toString('base64url')}`;
}

async function call(method, path, body) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`);
  return response.status === 204 ? null : response.json();
}

async function newAppIsLive() {
  const lookup = await (await fetch(NEW_APP_LOOKUP)).json();
  return Number.parseInt(lookup.results?.[0]?.version ?? '0', 10) >= 2;
}

const stamp = new Date().toISOString();

if (Date.now() < RETIRE_FROM.getTime()) {
  console.log(`${stamp} waiting for ${RETIRE_FROM.toISOString()}`);
  process.exit(0);
}

if (!(await newAppIsLive())) {
  console.log(`${stamp} the new app is not live yet, the old listing stays on sale`);
  process.exit(0);
}

const { data } = await call('GET', `/v2/appAvailabilities/${OLD_APP_ID}/territoryAvailabilities?limit=200`);
const onSale = data.filter((territory) => territory.attributes.available);

for (const territory of onSale) {
  await call('PATCH', `/v1/territoryAvailabilities/${territory.id}`, {
    data: { type: 'territoryAvailabilities', id: territory.id, attributes: { available: false } },
  });
}

console.log(`${stamp} removed the old listing from sale in ${onSale.length} of ${data.length} territories`);
