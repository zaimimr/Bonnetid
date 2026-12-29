import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HALAL_ALLOWED_TAGS } from './halalAllowlist.ts';
import { HALAL_RULE_IDS, HALAL_RULES, type HalalRuleId } from './halalRules.ts';
import { maskPhrases, normalizeIngredientText, tokenize, tokenizeSegments } from './halalText.ts';
import {
  evaluateIngredients,
  findRuleMatches,
  isReadableLanguage,
  unrecognisedTags,
  verdictRank,
} from './halalVerdict.ts';

function fires(text: string, ruleId: HalalRuleId): boolean {
  return findRuleMatches({ text, language: 'nb', tags: [] }, HALAL_RULES).some(
    (finding) => finding.ruleId === ruleId,
  );
}

const SILENT: [string, HalalRuleId][] = [
  ['kokosfett, sukker, salt', 'animal-fat'],
  ['alkoholfri maltdrikk', 'alcohol-carrier'],
  ['alkoholfri maltdrikk', 'alcohol-drink'],
  ['pakket i kanister', 'animal-fat'],
  ['fargestoff e1200', 'e120-karmin'],
  ['gelatinfri godteri', 'gelatin'],
  ['vegansk gele', 'gelatin'],
  ['hvitvinseddik, salt', 'alcohol-drink'],
  ['solsikkeolje, rapsolje', 'animal-fat'],
  ['romtemperatur lagring', 'alcohol-drink'],
  ['mikrobiell løpe', 'rennet'],
  ['wine vinegar, salt', 'alcohol-drink'],
  ['red wine vinegar', 'alcohol-drink'],
  ['alkoholfritt øl (vann, bygg)', 'alcohol-drink'],
  ['alcohol-free beer', 'alcohol-drink'],
  ['alcohol-free beer', 'alcohol-carrier'],
  ['vegansk gelatin (agar)', 'gelatin'],
  ['crème fraîche, salt', 'animal-fat'],
];

const FIRING: [string, HalalRuleId][] = [
  ['gelatin, sukker', 'gelatin'],
  ['svinegelatin', 'gelatin'],
  ['gelatinpulver', 'gelatin'],
  ['svinefett', 'pork'],
  ['svineribbe', 'pork'],
  ['farge (E 120)', 'e120-karmin'],
  ['karmin', 'e120-karmin'],
  ['stabilisator E-441', 'e441'],
  ['emulgator (E471)', 'e471'],
  ['emulgator (E471)', 'emulgator-ukjent'],
  ['mono- og diglyserider av fettsyrer', 'mono-diglyserider'],
  ['mono and diglycerides', 'mono-diglyserider'],
  ['E542', 'e542'],
  ['overflatebehandlingsmiddel (shellak)', 'e904-shellac'],
  ['mel, vann, E920', 'e920-cystein'],
  ['l-cystein', 'e920-cystein'],
  ['ost (melk, salt, løpe)', 'rennet'],
  ['kalveløpe', 'rennet'],
  ['naturlig aroma (alkohol)', 'alcohol-carrier'],
  ['etanol', 'alcohol-carrier'],
  ['alkoholfritt øl', 'alcohol-free-drink'],
  ['non-alcoholic wine', 'alcohol-free-drink'],
  ['rødvin', 'alcohol-drink'],
  ['animalsk fett', 'animal-fat'],
  ['oksetalg', 'animal-fat'],
  ['myse, melk', 'whey'],
  ['mysepulver', 'whey'],
  ['aroma', 'aroma'],
  ['emulgeringsmiddel', 'emulgator-ukjent'],
  ['enzymer', 'enzymes'],
];

test('rules stay silent on look-alike words', () => {
  for (const [text, ruleId] of SILENT) assert.equal(fires(text, ruleId), false, `${ruleId} on "${text}"`);
});

test('rules fire on the label words they cover', () => {
  for (const [text, ruleId] of FIRING) assert.equal(fires(text, ruleId), true, `${ruleId} on "${text}"`);
});

test('every rule id has exactly one rule and at least one firing case', () => {
  assert.deepEqual(HALAL_RULES.map((rule) => rule.id), [...HALAL_RULE_IDS]);
  const covered = new Set(FIRING.map(([, ruleId]) => ruleId));
  for (const id of HALAL_RULE_IDS) assert.equal(covered.has(id), true, id);
});

test('only pork, drinkable alcohol and bone phosphate are avoid', () => {
  assert.deepEqual(
    HALAL_RULES.filter((rule) => rule.severity === 'avoid').map((rule) => rule.id),
    ['pork', 'alcohol-drink', 'e542'],
  );
});

test('e-numbers are normalised whatever the spacing', () => {
  assert.equal(normalizeIngredientText('E 120, E-441 og E.471'), 'e120 e441 og e471');
  assert.deepEqual(tokenize('  '), []);
});

test('norwegian letters stay inside their word', () => {
  assert.deepEqual(tokenize('Kalveløpe, RØDVIN'), ['kalveløpe', 'rødvin']);
});

test('clear needs readable text, no finding and only allowlisted tags', () => {
  const clear = evaluateIngredients({ text: 'vann, sukker, salt', language: 'nb', tags: ['en:water', 'en:sugar', 'en:salt'] });
  assert.equal(clear.verdict, 'clear');
  assert.equal(clear.basis, 'allowlisted');
});

test('missing ingredient text is uncertain', () => {
  const result = evaluateIngredients({ text: '', language: 'nb', tags: ['en:water'] });
  assert.deepEqual([result.verdict, result.basis], ['uncertain', 'no-ingredients']);
});

test('a finding beats allowlisted tags', () => {
  const result = evaluateIngredients({ text: 'vann, sukker, gelatin', language: 'nb', tags: ['en:water', 'en:sugar'] });
  assert.deepEqual([result.verdict, result.basis], ['uncertain', 'rules']);
  assert.deepEqual(result.findings.map((finding) => finding.matched), [['gelatin']]);
});

test('avoid wins over uncertain findings and survives an unreadable language', () => {
  assert.equal(evaluateIngredients({ text: 'svinefett, aroma', language: 'nb', tags: ['en:salt'] }).verdict, 'avoid');
  assert.equal(evaluateIngredients({ text: 'sel, E542', language: 'fr', tags: [] }).verdict, 'avoid');
});

test('words are not read in a language we cannot read, e-numbers are', () => {
  for (const text of ['vinaigre de vin blanc, sel', 'moutarde (eau, vin blanc)', 'ham, lard, pork']) {
    const result = evaluateIngredients({ text, language: 'fr', tags: ['en:salt'] });
    assert.deepEqual([result.verdict, result.basis, result.findings], ['uncertain', 'unreadable-language', []], text);
  }
  const numbered = evaluateIngredients({ text: 'gélatine, colorant E120, vin', language: null, tags: [] });
  assert.deepEqual([numbered.verdict, numbered.basis], ['uncertain', 'rules']);
  assert.deepEqual(numbered.findings.map((finding) => [finding.ruleId, finding.matched]), [['e120-karmin', ['e120']]]);
});

test('an exception only covers its own words, never the rest of the list', () => {
  const cases: [string, string[], string][] = [
    ['sukker, rødvin, wine vinegar', ['en:sugar'], 'avoid'],
    ['vann, sukker, vineddik, vin', ['en:water'], 'avoid'],
    ['wine vinegar, wine', ['en:water'], 'avoid'],
    ['alkoholfritt øl, øl', ['en:water'], 'avoid'],
    ['alkoholfri, vin', ['en:water'], 'avoid'],
    ['alkoholfritt øl, vann', ['en:water'], 'uncertain'],
    ['alcohol free, aroma (alcohol)', ['en:water'], 'uncertain'],
    ['uten alkohol, etanol', ['en:water'], 'uncertain'],
    ['vegansk, gelatin', ['en:water'], 'uncertain'],
    ['vegansk gelatin, fiskegelatin', ['en:water'], 'uncertain'],
    ['gelatinfri, gelatin', ['en:water'], 'uncertain'],
    ['mikrobiell løpe, kalveløpe', ['en:water'], 'uncertain'],
  ];
  for (const [text, tags, verdict] of cases) {
    assert.equal(evaluateIngredients({ text, language: 'nb', tags }).verdict, verdict, text);
  }
});

test('an exception does not reach across a comma or a bracket', () => {
  assert.equal(fires('wine, vinegar', 'alcohol-drink'), true);
  assert.equal(fires('wine (vinegar)', 'alcohol-drink'), true);
  assert.equal(fires('uten, alkohol', 'alcohol-carrier'), true);
  assert.deepEqual(tokenizeSegments('Vann, eddik (wine vinegar). E 120'), [['vann'], ['eddik'], ['wine', 'vinegar'], ['e120']]);
  assert.deepEqual(maskPhrases([['red', 'wine', 'vinegar'], ['wine']], [{ text: 'wine vinegar', match: 'word' }]), ['red', '', '', 'wine']);
});

test('accented letters stay inside their word', () => {
  assert.deepEqual(tokenize('Crème fraîche, maïs, Käse, süß'), ['crème', 'fraîche', 'maïs', 'käse', 'süß']);
});

test('a label in a language we cannot read is never clear', () => {
  const result = evaluateIngredients({ text: 'eau, sucre, sel', language: 'fr', tags: ['en:water', 'en:sugar', 'en:salt'] });
  assert.deepEqual([result.verdict, result.basis], ['uncertain', 'unreadable-language']);
  assert.equal(isReadableLanguage(null), false);
  assert.equal(isReadableLanguage('NB'), true);
});

test('missing or unknown tags are never clear', () => {
  const none = evaluateIngredients({ text: 'vann, sukker', language: 'nb', tags: [] });
  assert.deepEqual([none.verdict, none.basis], ['uncertain', 'incomplete-data']);
  const unknown = evaluateIngredients({ text: 'vann, sukker', language: 'nb', tags: ['en:water', 'en:ukjent', 'en:ukjent'] });
  assert.deepEqual([unknown.verdict, unknown.basis, unknown.unrecognised], ['uncertain', 'incomplete-data', ['en:ukjent']]);
});

test('unrecognised tags are capped at twelve', () => {
  const tags = Array.from({ length: 20 }, (_, index) => `en:x${index}`);
  assert.equal(unrecognisedTags(tags, HALAL_ALLOWED_TAGS).length, 20);
  assert.equal(evaluateIngredients({ text: 'vann', language: 'nb', tags }).unrecognised.length, 12);
});

test('more label text never improves a verdict', () => {
  const tags = ['en:water', 'en:sugar'];
  const base = verdictRank(evaluateIngredients({ text: 'vann, sukker', language: 'nb', tags }).verdict);
  for (const [text] of FIRING) {
    const rank = verdictRank(evaluateIngredients({ text: `vann, sukker, ${text}`, language: 'nb', tags }).verdict);
    assert.equal(rank > base, true, text);
  }
});

test('text added after a finding never removes it', () => {
  const additions = [
    'wine vinegar',
    'vineddik',
    'alkoholfri',
    'alkoholfritt øl',
    'alcohol free',
    'uten alkohol',
    'vegansk',
    'vegetarian',
    'plantebasert',
    'gelatinfri',
    'vegansk gelatin',
    'mikrobiell løpe',
  ];
  const tags = ['en:water', 'en:sugar'];
  for (const [text] of FIRING) {
    const before = verdictRank(evaluateIngredients({ text: `vann, ${text}`, language: 'nb', tags }).verdict);
    for (const addition of additions) {
      for (const joined of [`vann, ${text}, ${addition}`, `${addition}, vann, ${text}`, `vann, ${text} (${addition})`]) {
        const after = verdictRank(evaluateIngredients({ text: joined, language: 'nb', tags }).verdict);
        assert.equal(after >= before, true, joined);
      }
    }
  }
});

test('the allowlist holds none of the ingredients the rules flag', () => {
  for (const tag of HALAL_ALLOWED_TAGS) {
    const findings = findRuleMatches({ text: tag.replace(/^[a-z]{2}:/, '').replace(/-/g, ' '), language: 'en', tags: [] }, HALAL_RULES);
    assert.deepEqual(findings.map((finding) => finding.ruleId), [], tag);
  }
});
