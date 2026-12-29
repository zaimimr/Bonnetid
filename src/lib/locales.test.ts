import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ParseKeys } from 'i18next';
import { resources } from '../i18n/resources.ts';
import { nativeSurfaceLanguage, resolveLanguage, setLanguage, t, tCount } from './i18n.ts';

type Tree = { readonly [key: string]: Tree } | readonly unknown[] | string;

const ENGLISH_FALLBACK_LANGUAGES = ['so', 'sq'] as const;
const ENGLISH_FALLBACK_TASBIH = ['names', 'meanings', 'virtues', 'explanations'];
const ENGLISH_FALLBACK_JANAZAH = ['verse', 'deathSteps', 'prayerFacts', 'prayerSteps', 'prayerNote'];
const ENGLISH_FALLBACK_INHERITANCE = /^(rule[A-Z]|reason[A-Z]|awl$|radd$|school$|law$)/;
const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;
const nb = resources.nb.translation;
const en = resources.en.translation;

function fallsBackToEnglish(path: string[]): boolean {
  const [namespace, key] = path;
  if (namespace === 'tasbih') return ENGLISH_FALLBACK_TASBIH.includes(key);
  if (namespace === 'halal') return key === 'rule';
  if (namespace === 'janazah') return ENGLISH_FALLBACK_JANAZAH.includes(key);
  if (namespace === 'inheritance') return ENGLISH_FALLBACK_INHERITANCE.test(key);
  if (namespace !== 'duas') return false;
  const entry = (nb.duas as Record<string, Tree>)[key];
  return typeof entry === 'object' && 'meaning' in entry;
}

function leaves(tree: Tree, path: string[] = []): [string[], string | readonly string[]][] {
  if (typeof tree === 'string' || Array.isArray(tree)) return [[path, tree as string | readonly string[]]];
  return Object.entries(tree as { readonly [key: string]: Tree }).flatMap(([key, child]) => leaves(child, [...path, key]));
}

function keySet(tree: Tree, keep: (path: string[]) => boolean): string[] {
  const keys = leaves(tree)
    .filter(([path]) => keep(path))
    .map(([path, value]) => `${path.join('.').replace(PLURAL_SUFFIX, '')}${Array.isArray(value) ? `[${value.length}]` : ''}`);
  return [...new Set(keys)].sort();
}

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]);
}

function valueAt(tree: Tree, path: string[]): Tree | undefined {
  return path.reduce<Tree | undefined>((node, key) => (node && typeof node === 'object' ? (node as Record<string, Tree>)[key] : undefined), tree);
}

for (const lang of ENGLISH_FALLBACK_LANGUAGES) {
  const translation = resources[lang].translation;

  test(`${lang} has every interface key nb has and nothing else`, () => {
    assert.deepEqual(
      keySet(translation, () => true),
      keySet(nb, (path) => !fallsBackToEnglish(path)),
    );
  });

  test(`${lang} uses only the one and other plural forms`, () => {
    for (const [path] of leaves(translation)) {
      const suffix = path.at(-1)?.match(PLURAL_SUFFIX)?.[1];
      if (!suffix) continue;
      assert.ok(suffix === 'one' || suffix === 'other', path.join('.'));
      const other = [...path.slice(0, -1), path.at(-1)!.replace(PLURAL_SUFFIX, '_other')];
      assert.equal(typeof valueAt(translation, other), 'string', other.join('.'));
    }
  });

  test(`${lang} keeps the interpolation names of the source text`, () => {
    for (const [path, value] of leaves(translation)) {
      if (typeof value !== 'string') continue;
      const sourcePath = [...path.slice(0, -1), path.at(-1)!.replace(PLURAL_SUFFIX, '_other')];
      const allowed = [valueAt(en, sourcePath), valueAt(nb, sourcePath)].flatMap((source) => (typeof source === 'string' ? placeholders(source) : []));
      for (const name of placeholders(value)) assert.ok(allowed.includes(name), `${path.join('.')} uses {{${name}}}`);
    }
  });

  test(`${lang} shows religious content in English and the interface in its own language`, () => {
    setLanguage(lang);
    for (const group of ENGLISH_FALLBACK_TASBIH) {
      const dhikr = Object.keys(valueAt(en.tasbih, [group]) as object)[0];
      const key = `tasbih.${group}.${dhikr}` as ParseKeys;
      assert.equal(t(key), valueAt(en.tasbih, [group, dhikr]));
    }
    assert.equal(t('duas.ayatAlKursi.title'), en.duas.ayatAlKursi.title);
    assert.equal(t('duas.ayatAlKursi.meaning'), en.duas.ayatAlKursi.meaning);
    assert.equal(t('duas.afterAdhan.title'), translation.duas.afterAdhan.title);
    assert.notEqual(t('duas.afterAdhan.title'), en.duas.afterAdhan.title);
    assert.notEqual(t('navigation.settings'), en.navigation.settings);
    assert.equal(nativeSurfaceLanguage(), 'en');
    setLanguage('nb');
  });
}

test('Somali and Albanian phones get their own language', () => {
  assert.equal(resolveLanguage(['so-SO', 'en']), 'so');
  assert.equal(resolveLanguage(['sq-XK']), 'sq');
});

test('Somali and Albanian counts pick singular and plural', () => {
  setLanguage('so');
  assert.equal(tCount('common.duration.days', 1), '1 maalin');
  assert.equal(tCount('common.duration.days', 5), '5 maalmood');
  setLanguage('sq');
  assert.equal(tCount('tasbih.hits', 1), '1 rezultat');
  assert.equal(tCount('tasbih.hits', 21), '21 rezultate');
  assert.equal(tCount('common.duration.days', 1), '1 ditë');
  setLanguage('nb');
});

test('native surfaces keep the language they support', () => {
  setLanguage('ur');
  assert.equal(nativeSurfaceLanguage(), 'ur');
  setLanguage('nb');
  assert.equal(nativeSurfaceLanguage(), 'nb');
});

type FlatTree = { readonly [key: string]: unknown };

function flatten(tree: FlatTree, prefix = '', out = new Map<string, unknown>()): Map<string, unknown> {
  for (const [key, value] of Object.entries(tree)) {
    if (value && typeof value === 'object' && !Array.isArray(value)) flatten(value as FlatTree, `${prefix}${key}.`, out);
    else out.set(`${prefix}${key}`, value);
  }
  return out;
}

function placeholderNames(value: unknown): string[] {
  return [...new Set(JSON.stringify(value).match(/\{\{\w+\}\}/g) ?? [])].sort();
}

const nbFlat = flatten(resources.nb.translation);
const enFlat = flatten(resources.en.translation);
const trFlat = flatten(resources.tr.translation);

test('Turkish has exactly the same keys as Norwegian', () => {
  assert.deepEqual([...trFlat.keys()].sort(), [...nbFlat.keys()].sort());
});

test('Turkish lists are as long as the Norwegian ones', () => {
  for (const [key, value] of nbFlat) {
    if (Array.isArray(value)) assert.equal((trFlat.get(key) as unknown[]).length, value.length, key);
  }
});

test('Turkish strings only use placeholders the app fills in', () => {
  for (const [key, value] of trFlat) {
    const known = new Set([...placeholderNames(nbFlat.get(key)), ...placeholderNames(enFlat.get(key))]);
    for (const name of placeholderNames(value)) assert.ok(known.has(name), `${key} uses ${name}`);
  }
});

test('Turkish leaves a string empty only where Norwegian does', () => {
  for (const [key, value] of trFlat) {
    if (typeof value === 'string') assert.equal(value === '', nbFlat.get(key) === '', key);
  }
});
