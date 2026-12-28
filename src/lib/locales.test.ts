import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resources } from '../i18n/resources.ts';

type Tree = { readonly [key: string]: unknown };

function flatten(tree: Tree, prefix = '', out = new Map<string, unknown>()): Map<string, unknown> {
  for (const [key, value] of Object.entries(tree)) {
    if (value && typeof value === 'object' && !Array.isArray(value)) flatten(value as Tree, `${prefix}${key}.`, out);
    else out.set(`${prefix}${key}`, value);
  }
  return out;
}

function placeholders(value: unknown): string[] {
  return [...new Set(JSON.stringify(value).match(/\{\{\w+\}\}/g) ?? [])].sort();
}

const nb = flatten(resources.nb.translation);
const en = flatten(resources.en.translation);
const tr = flatten(resources.tr.translation);

test('Turkish has exactly the same keys as Norwegian', () => {
  assert.deepEqual([...tr.keys()].sort(), [...nb.keys()].sort());
});

test('Turkish lists are as long as the Norwegian ones', () => {
  for (const [key, value] of nb) {
    if (Array.isArray(value)) assert.equal((tr.get(key) as unknown[]).length, value.length, key);
  }
});

test('Turkish strings only use placeholders the app fills in', () => {
  for (const [key, value] of tr) {
    const known = new Set([...placeholders(nb.get(key)), ...placeholders(en.get(key))]);
    for (const name of placeholders(value)) assert.ok(known.has(name), `${key} uses ${name}`);
  }
});

test('Turkish leaves a string empty only where Norwegian does', () => {
  for (const [key, value] of tr) {
    if (typeof value === 'string') assert.equal(value === '', nb.get(key) === '', key);
  }
});
