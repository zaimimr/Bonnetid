export const MAX_WIVES = 4;
export const MAX_HEIR_COUNT = 99;
export const BEQUEST_LIMIT_DIVISOR = 3;

export const HEIRS = ['husband', 'wife', 'son', 'daughter', 'father', 'mother', 'brother', 'sister'] as const;
export type Heir = (typeof HEIRS)[number];

export type Fraction = { n: number; d: number };

export type HeirInput = {
  husband: boolean;
  wives: number;
  sons: number;
  daughters: number;
  father: boolean;
  mother: boolean;
  brothers: number;
  sisters: number;
  otherHeirs: boolean;
};

export type Deceased = 'man' | 'woman';

export type ScholarReason =
  | 'otherHeirs'
  | 'bothSpouses'
  | 'daughtersWithSiblings'
  | 'spouseOnly'
  | 'halfSiblings'
  | 'nonMuslimHeir'
  | 'grandchildren';

export type ShareRule =
  | 'husbandHalf'
  | 'husbandQuarter'
  | 'wifeQuarter'
  | 'wifeEighth'
  | 'motherSixthChildren'
  | 'motherSixthSiblings'
  | 'motherThird'
  | 'motherThirdOfRemainder'
  | 'fatherSixth'
  | 'fatherSixthPlusRemainder'
  | 'fatherRemainder'
  | 'daughterHalf'
  | 'daughtersTwoThirds'
  | 'daughterWithSon'
  | 'sonRemainder'
  | 'sonWithDaughter'
  | 'sisterHalf'
  | 'sistersTwoThirds'
  | 'sisterWithBrother'
  | 'brotherRemainder'
  | 'brotherWithSister'
  | 'blockedBySon'
  | 'blockedByFather';

export type HeirShare = {
  heir: Heir;
  count: number;
  share: Fraction;
  each: Fraction;
  blocked: boolean;
  rule: ShareRule;
};

export type Adjustment = 'awl' | 'radd' | null;

export type InheritanceResult =
  | { status: 'noHeirs' }
  | { status: 'scholar'; reason: ScholarReason }
  | { status: 'ok'; shares: HeirShare[]; adjustment: Adjustment; motherThirdOfRemainder: boolean };

export type Estate = {
  afterFuneral: number;
  afterDebts: number;
  bequest: number;
  bequestCapped: boolean;
  net: number;
};

export type HeirAmount = HeirShare & { amount: number; eachAmount: number };

const ZERO: Fraction = { n: 0, d: 1 };
const ONE: Fraction = { n: 1, d: 1 };

function gcd(a: number, b: number): number {
  return b === 0 ? Math.abs(a) : gcd(b, a % b);
}

export function fraction(n: number, d: number): Fraction {
  if (d === 0) throw new RangeError('Fraction with zero denominator');
  const sign = d < 0 ? -1 : 1;
  const divisor = gcd(n, d) || 1;
  return { n: (sign * n) / divisor, d: (sign * d) / divisor };
}

export function add(a: Fraction, b: Fraction): Fraction {
  return fraction(a.n * b.d + b.n * a.d, a.d * b.d);
}

export function subtract(a: Fraction, b: Fraction): Fraction {
  return fraction(a.n * b.d - b.n * a.d, a.d * b.d);
}

export function multiply(a: Fraction, b: Fraction): Fraction {
  return fraction(a.n * b.n, a.d * b.d);
}

export function divide(a: Fraction, b: Fraction): Fraction {
  return fraction(a.n * b.d, a.d * b.n);
}

export function formatFraction(value: Fraction): string {
  return value.d === 1 ? String(value.n) : `${value.n}/${value.d}`;
}

function count(value: number, max: number): number {
  return Number.isFinite(value) ? Math.min(max, Math.max(0, Math.floor(value))) : 0;
}

function kroner(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
}

export function netEstate(input: {
  estate: number;
  funeral: number;
  debts: number;
  bequest: number;
}): Estate {
  const afterFuneral = Math.max(0, kroner(input.estate) - kroner(input.funeral));
  const afterDebts = Math.max(0, afterFuneral - kroner(input.debts));
  const limit = Math.floor(afterDebts / BEQUEST_LIMIT_DIVISOR);
  const wanted = kroner(input.bequest);
  const bequest = Math.min(wanted, limit);
  return { afterFuneral, afterDebts, bequest, bequestCapped: wanted > limit, net: afterDebts - bequest };
}

type Group = { heir: Heir; count: number; share: Fraction; rule: ShareRule; blocked?: boolean };

function sumShares(groups: Group[]): Fraction {
  return groups.reduce((sum, group) => add(sum, group.share), ZERO);
}

function twoToOne(
  male: Heir,
  males: number,
  female: Heir,
  females: number,
  residue: Fraction,
  rules: { alone: ShareRule; male: ShareRule; female: ShareRule },
): Group[] {
  const parts = fraction(males * 2 + females, 1);
  const groups: Group[] = [];
  if (males > 0) {
    groups.push({
      heir: male,
      count: males,
      share: multiply(residue, divide(fraction(males * 2, 1), parts)),
      rule: females > 0 ? rules.male : rules.alone,
    });
  }
  if (females > 0) {
    groups.push({
      heir: female,
      count: females,
      share: multiply(residue, divide(fraction(females, 1), parts)),
      rule: rules.female,
    });
  }
  return groups;
}

function femaleFixedShare(females: number): Fraction {
  return females === 1 ? fraction(1, 2) : fraction(2, 3);
}

const CHILD_RULES = { alone: 'sonRemainder', male: 'sonWithDaughter', female: 'daughterWithSon' } as const;
const SIBLING_RULES = {
  alone: 'brotherRemainder',
  male: 'brotherWithSister',
  female: 'sisterWithBrother',
} as const;

export function heirInput(deceased: Deceased, entries: HeirInput): HeirInput {
  return deceased === 'man' ? { ...entries, husband: false } : { ...entries, wives: 0 };
}

export function calculateInheritance(input: HeirInput): InheritanceResult {
  const wives = count(input.wives, MAX_WIVES);
  const sons = count(input.sons, MAX_HEIR_COUNT);
  const daughters = count(input.daughters, MAX_HEIR_COUNT);
  const brothers = count(input.brothers, MAX_HEIR_COUNT);
  const sisters = count(input.sisters, MAX_HEIR_COUNT);
  const { husband, father, mother } = input;
  const children = sons + daughters > 0;
  const siblings = brothers + sisters;
  const spouse = husband || wives > 0;

  if (input.otherHeirs) return { status: 'scholar', reason: 'otherHeirs' };
  if (husband && wives > 0) return { status: 'scholar', reason: 'bothSpouses' };
  if (!spouse && !children && !father && !mother && siblings === 0) return { status: 'noHeirs' };
  if (siblings > 0 && sons === 0 && daughters > 0 && !father) {
    return { status: 'scholar', reason: 'daughtersWithSiblings' };
  }

  const siblingsBlocked = sons > 0 || father;
  const siblingsInherit = siblings > 0 && !siblingsBlocked;
  const spouseShare = husband
    ? fraction(1, children ? 4 : 2)
    : wives > 0
      ? fraction(1, children ? 8 : 4)
      : ZERO;
  const motherThirdOfRemainder = spouse && father && mother && !children && siblings < 2;

  const fixed: Group[] = [];
  if (husband) {
    fixed.push({
      heir: 'husband',
      count: 1,
      share: spouseShare,
      rule: children ? 'husbandQuarter' : 'husbandHalf',
    });
  }
  if (wives > 0) {
    fixed.push({
      heir: 'wife',
      count: wives,
      share: spouseShare,
      rule: children ? 'wifeEighth' : 'wifeQuarter',
    });
  }
  if (mother) {
    const share = motherThirdOfRemainder
      ? multiply(fraction(1, 3), subtract(ONE, spouseShare))
      : fraction(1, children || siblings >= 2 ? 6 : 3);
    const rule = motherThirdOfRemainder
      ? 'motherThirdOfRemainder'
      : children
        ? 'motherSixthChildren'
        : siblings >= 2
          ? 'motherSixthSiblings'
          : 'motherThird';
    fixed.push({ heir: 'mother', count: 1, share, rule });
  }
  if (father && children) {
    fixed.push({ heir: 'father', count: 1, share: fraction(1, 6), rule: 'fatherSixth' });
  }
  if (daughters > 0 && sons === 0) {
    fixed.push({
      heir: 'daughter',
      count: daughters,
      share: femaleFixedShare(daughters),
      rule: daughters === 1 ? 'daughterHalf' : 'daughtersTwoThirds',
    });
  }
  if (siblingsInherit && sisters > 0 && brothers === 0) {
    fixed.push({
      heir: 'sister',
      count: sisters,
      share: femaleFixedShare(sisters),
      rule: sisters === 1 ? 'sisterHalf' : 'sistersTwoThirds',
    });
  }

  const total = sumShares(fixed);
  const residue = subtract(ONE, total);
  let groups = fixed;
  let adjustment: Adjustment = null;

  if (residue.n < 0) {
    adjustment = 'awl';
    groups = fixed.map((group) => ({ ...group, share: divide(group.share, total) }));
  } else if (sons > 0) {
    groups = [...fixed, ...twoToOne('son', sons, 'daughter', daughters, residue, CHILD_RULES)];
  } else if (father) {
    groups = children
      ? fixed.map((group) =>
          group.heir === 'father' && residue.n > 0
            ? { ...group, share: add(group.share, residue), rule: 'fatherSixthPlusRemainder' }
            : group,
        )
      : [...fixed, { heir: 'father', count: 1, share: residue, rule: 'fatherRemainder' }];
  } else if (siblingsInherit && brothers > 0) {
    groups = [...fixed, ...twoToOne('brother', brothers, 'sister', sisters, residue, SIBLING_RULES)];
  } else if (residue.n > 0) {
    const returned = fixed.filter((group) => group.heir !== 'husband' && group.heir !== 'wife');
    if (returned.length === 0) return { status: 'scholar', reason: 'spouseOnly' };
    adjustment = 'radd';
    const returnedTotal = sumShares(returned);
    const pool = subtract(ONE, spouseShare);
    groups = fixed.map((group) =>
      returned.includes(group)
        ? { ...group, share: multiply(pool, divide(group.share, returnedTotal)) }
        : group,
    );
  }

  if (siblings > 0 && siblingsBlocked) {
    const rule = sons > 0 ? 'blockedBySon' : 'blockedByFather';
    if (brothers > 0) {
      groups = [...groups, { heir: 'brother', count: brothers, share: ZERO, rule, blocked: true }];
    }
    if (sisters > 0) {
      groups = [...groups, { heir: 'sister', count: sisters, share: ZERO, rule, blocked: true }];
    }
  }

  const shares = HEIRS.flatMap((heir) => groups.filter((group) => group.heir === heir)).map(
    (group): HeirShare => ({
      heir: group.heir,
      count: group.count,
      share: group.share,
      each: divide(group.share, fraction(group.count, 1)),
      blocked: group.blocked === true,
      rule: group.rule,
    }),
  );
  return { status: 'ok', shares, adjustment, motherThirdOfRemainder };
}

export const CONTROL_QUESTIONS = [
  'fatherAlive',
  'motherAlive',
  'allAlive',
  'childDiedBefore',
  'fullSiblings',
  'allMuslim',
  'otherRelatives',
] as const;
export type ControlQuestion = (typeof CONTROL_QUESTIONS)[number];
export type ControlAnswers = Partial<Record<ControlQuestion, boolean>>;
export type ControlFix = 'addFather' | 'addMother' | 'removeDead';

const SCHOLAR_ANSWERS: { question: ControlQuestion; answer: boolean; reason: ScholarReason }[] = [
  { question: 'allMuslim', answer: false, reason: 'nonMuslimHeir' },
  { question: 'childDiedBefore', answer: true, reason: 'grandchildren' },
  { question: 'fullSiblings', answer: false, reason: 'halfSiblings' },
  { question: 'otherRelatives', answer: true, reason: 'otherHeirs' },
];

const FIX_ANSWERS: { question: ControlQuestion; answer: boolean; fix: ControlFix }[] = [
  { question: 'fatherAlive', answer: true, fix: 'addFather' },
  { question: 'motherAlive', answer: true, fix: 'addMother' },
  { question: 'allAlive', answer: false, fix: 'removeDead' },
];

function hasHeirs(input: HeirInput): boolean {
  return (
    input.husband ||
    input.father ||
    input.mother ||
    [input.wives, input.sons, input.daughters, input.brothers, input.sisters].some(
      (value) => count(value, MAX_HEIR_COUNT) > 0,
    )
  );
}

export function controlQuestions(input: HeirInput): ControlQuestion[] {
  if (!hasHeirs(input)) return [];
  const siblings = count(input.brothers, MAX_HEIR_COUNT) + count(input.sisters, MAX_HEIR_COUNT);
  return CONTROL_QUESTIONS.filter((question) => {
    if (question === 'fatherAlive') return !input.father;
    if (question === 'motherAlive') return !input.mother;
    if (question === 'fullSiblings') return siblings > 0;
    return true;
  });
}

export type Assessment =
  | { status: 'noHeirs' }
  | { status: 'scholar'; reason: ScholarReason }
  | { status: 'fix'; fixes: ControlFix[] }
  | { status: 'questions'; remaining: number }
  | Extract<InheritanceResult, { status: 'ok' }>;

export function assessInheritance(input: HeirInput, answers: ControlAnswers): Assessment {
  const asked = controlQuestions(input);
  if (asked.length === 0) return { status: 'noHeirs' };
  const given = (question: ControlQuestion, answer: boolean) =>
    asked.includes(question) && answers[question] === answer;
  const scholar = SCHOLAR_ANSWERS.find((item) => given(item.question, item.answer));
  if (scholar) return { status: 'scholar', reason: scholar.reason };
  const result = calculateInheritance({ ...input, otherHeirs: false });
  if (result.status !== 'ok') return result;
  const fixes = FIX_ANSWERS.filter((item) => given(item.question, item.answer)).map((item) => item.fix);
  if (fixes.length > 0) return { status: 'fix', fixes };
  const remaining = asked.filter((question) => answers[question] === undefined).length;
  if (remaining > 0) return { status: 'questions', remaining };
  return result;
}

function wholePart(amount: number, share: Fraction): { whole: number; rest: number } {
  const scaled = (amount % share.d) * share.n;
  return {
    whole: Math.floor(amount / share.d) * share.n + Math.floor(scaled / share.d),
    rest: (scaled % share.d) / share.d,
  };
}

export function distribute(net: number, shares: HeirShare[]): HeirAmount[] {
  const estate = kroner(net);
  const parts = shares.map((share) => wholePart(estate, share.share));
  const amounts = parts.map((part) => part.whole);
  const leftover = estate - amounts.reduce((sum, amount) => sum + amount, 0);
  parts
    .map((part, index) => ({ index, rest: part.rest }))
    .filter((part) => part.rest > 0)
    .sort((a, b) => b.rest - a.rest || a.index - b.index)
    .slice(0, leftover)
    .forEach((part) => {
      amounts[part.index] += 1;
    });
  return shares.map((share, index) => {
    const each = wholePart(estate, share.each);
    return { ...share, amount: amounts[index], eachAmount: each.whole + (each.rest >= 0.5 ? 1 : 0) };
  });
}
