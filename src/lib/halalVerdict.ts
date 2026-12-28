import { HALAL_ALLOWED_TAGS } from './halalAllowlist.ts';
import { HALAL_RULES, type HalalRule, type HalalRuleId, type RuleSeverity } from './halalRules.ts';
import { maskPhrases, matchAnyTerm, tokenize, tokenizeSegments } from './halalText.ts';

export type HalalVerdict = 'clear' | 'uncertain' | 'avoid';

export type VerdictBasis =
  | 'rules'
  | 'no-ingredients'
  | 'unreadable-language'
  | 'incomplete-data'
  | 'allowlisted';

export type IngredientSource = {
  text: string;
  language: string | null;
  tags: string[];
};

export type VerdictFinding = {
  ruleId: HalalRuleId;
  severity: RuleSeverity;
  matched: string[];
};

export type HalalVerdictResult = {
  verdict: HalalVerdict;
  basis: VerdictBasis;
  findings: VerdictFinding[];
  unrecognised: string[];
};

export const READABLE_LANGUAGES = ['nb', 'nn', 'no', 'da', 'sv', 'en'];

const MAX_UNRECOGNISED = 12;

export function isReadableLanguage(language: string | null): boolean {
  if (!language) return false;
  return READABLE_LANGUAGES.includes(language.toLowerCase());
}

export function findRuleMatches(source: IngredientSource, rules: HalalRule[]): VerdictFinding[] {
  const segments = tokenizeSegments(source.text);
  if (segments.length === 0) return [];

  const findings: VerdictFinding[] = [];
  for (const rule of rules) {
    const matched = matchAnyTerm(maskPhrases(segments, rule.negatedBy ?? []), rule.terms);
    if (matched.length === 0) continue;
    findings.push({
      ruleId: rule.id,
      severity: rule.severity,
      matched,
    });
  }
  return findings;
}

function isENumber(token: string): boolean {
  return /^e\d{3}[a-z]?$/.test(token);
}

export function languageNeutralFindings(findings: VerdictFinding[]): VerdictFinding[] {
  return findings
    .map((finding) => ({ ...finding, matched: finding.matched.filter(isENumber) }))
    .filter((finding) => finding.matched.length > 0);
}

export function unrecognisedTags(tags: string[], allowlist: ReadonlySet<string>): string[] {
  const unknown: string[] = [];
  for (const tag of tags) {
    if (allowlist.has(tag) || unknown.includes(tag)) continue;
    unknown.push(tag);
  }
  return unknown;
}

export function evaluateIngredients(
  source: IngredientSource,
  rules: HalalRule[] = HALAL_RULES,
  allowlist: ReadonlySet<string> = HALAL_ALLOWED_TAGS,
): HalalVerdictResult {
  const tokens = tokenize(source.text);

  if (tokens.length === 0) {
    return { verdict: 'uncertain', basis: 'no-ingredients', findings: [], unrecognised: [] };
  }

  const readable = isReadableLanguage(source.language);
  const allFindings = findRuleMatches(source, rules);
  const findings = readable ? allFindings : languageNeutralFindings(allFindings);

  if (findings.some((finding) => finding.severity === 'avoid')) {
    return { verdict: 'avoid', basis: 'rules', findings, unrecognised: [] };
  }

  if (findings.length > 0) {
    return { verdict: 'uncertain', basis: 'rules', findings, unrecognised: [] };
  }

  if (!readable) {
    return { verdict: 'uncertain', basis: 'unreadable-language', findings, unrecognised: [] };
  }

  const unknown = unrecognisedTags(source.tags, allowlist);
  if (source.tags.length === 0 || unknown.length > 0) {
    return {
      verdict: 'uncertain',
      basis: 'incomplete-data',
      findings,
      unrecognised: unknown.slice(0, MAX_UNRECOGNISED),
    };
  }

  return { verdict: 'clear', basis: 'allowlisted', findings, unrecognised: [] };
}

export function verdictRank(verdict: HalalVerdict): number {
  if (verdict === 'avoid') return 2;
  if (verdict === 'uncertain') return 1;
  return 0;
}
