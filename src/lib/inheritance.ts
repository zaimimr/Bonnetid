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

export type ScholarReason = 'otherHeirs' | 'bothSpouses' | 'daughtersWithSiblings' | 'spouseOnly';

export type HeirShare = {
  heir: Heir;
  count: number;
  share: Fraction;
  each: Fraction;
  blocked: boolean;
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

type Group = { heir: Heir; count: number; share: Fraction; blocked?: boolean };

function sumShares(groups: Group[]): Fraction {
  return groups.reduce((sum, group) => add(sum, group.share), ZERO);
}

function twoToOne(
  male: Heir,
  males: number,
  female: Heir,
  females: number,
  residue: Fraction,
): Group[] {
  const parts = fraction(males * 2 + females, 1);
  const groups: Group[] = [];
  if (males > 0) {
    groups.push({ heir: male, count: males, share: multiply(residue, divide(fraction(males * 2, 1), parts)) });
  }
  if (females > 0) {
    groups.push({ heir: female, count: females, share: multiply(residue, divide(fraction(females, 1), parts)) });
  }
  return groups;
}

function femaleFixedShare(females: number): Fraction {
  return females === 1 ? fraction(1, 2) : fraction(2, 3);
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
  if (husband) fixed.push({ heir: 'husband', count: 1, share: spouseShare });
  if (wives > 0) fixed.push({ heir: 'wife', count: wives, share: spouseShare });
  if (mother) {
    const share = motherThirdOfRemainder
      ? multiply(fraction(1, 3), subtract(ONE, spouseShare))
      : fraction(1, children || siblings >= 2 ? 6 : 3);
    fixed.push({ heir: 'mother', count: 1, share });
  }
  if (father && children) fixed.push({ heir: 'father', count: 1, share: fraction(1, 6) });
  if (daughters > 0 && sons === 0) {
    fixed.push({ heir: 'daughter', count: daughters, share: femaleFixedShare(daughters) });
  }
  if (siblingsInherit && sisters > 0 && brothers === 0) {
    fixed.push({ heir: 'sister', count: sisters, share: femaleFixedShare(sisters) });
  }

  const total = sumShares(fixed);
  const residue = subtract(ONE, total);
  let groups = fixed;
  let adjustment: Adjustment = null;

  if (residue.n < 0) {
    adjustment = 'awl';
    groups = fixed.map((group) => ({ ...group, share: divide(group.share, total) }));
  } else if (sons > 0) {
    groups = [...fixed, ...twoToOne('son', sons, 'daughter', daughters, residue)];
  } else if (father) {
    groups = children
      ? fixed.map((group) =>
          group.heir === 'father' ? { ...group, share: add(group.share, residue) } : group,
        )
      : [...fixed, { heir: 'father', count: 1, share: residue }];
  } else if (siblingsInherit && brothers > 0) {
    groups = [...fixed, ...twoToOne('brother', brothers, 'sister', sisters, residue)];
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
    if (brothers > 0) groups = [...groups, { heir: 'brother', count: brothers, share: ZERO, blocked: true }];
    if (sisters > 0) groups = [...groups, { heir: 'sister', count: sisters, share: ZERO, blocked: true }];
  }

  const shares = HEIRS.flatMap((heir) => groups.filter((group) => group.heir === heir)).map(
    (group): HeirShare => ({
      heir: group.heir,
      count: group.count,
      share: group.share,
      each: divide(group.share, fraction(group.count, 1)),
      blocked: group.blocked === true,
    }),
  );
  return { status: 'ok', shares, adjustment, motherThirdOfRemainder };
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
