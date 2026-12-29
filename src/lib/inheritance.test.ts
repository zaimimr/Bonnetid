import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  add,
  calculateInheritance,
  distribute,
  formatFraction,
  fraction,
  netEstate,
  type Adjustment,
  type Heir,
  type HeirInput,
  type HeirShare,
  type ScholarReason,
} from './inheritance.ts';

const NONE: HeirInput = {
  husband: false,
  wives: 0,
  sons: 0,
  daughters: 0,
  father: false,
  mother: false,
  brothers: 0,
  sisters: 0,
  otherHeirs: false,
};

type Case = {
  name: string;
  heirs: Partial<HeirInput>;
  shares: Partial<Record<Heir, string>>;
  each?: Partial<Record<Heir, string>>;
  adjustment?: Adjustment;
  blocked?: Heir[];
};

const CASES: Case[] = [
  { name: 'son alone', heirs: { sons: 1 }, shares: { son: '1' } },
  { name: 'father alone', heirs: { father: true }, shares: { father: '1' } },
  {
    name: 'two sons and a daughter',
    heirs: { sons: 2, daughters: 1 },
    shares: { son: '4/5', daughter: '1/5' },
    each: { son: '2/5', daughter: '1/5' },
  },
  { name: 'husband and son', heirs: { husband: true, sons: 1 }, shares: { husband: '1/4', son: '3/4' } },
  {
    name: 'wife, son and daughter',
    heirs: { wives: 1, sons: 1, daughters: 1 },
    shares: { wife: '1/8', son: '7/12', daughter: '7/24' },
  },
  {
    name: 'two wives and two sons',
    heirs: { wives: 2, sons: 2 },
    shares: { wife: '1/8', son: '7/8' },
    each: { wife: '1/16', son: '7/16' },
  },
  { name: 'father and son', heirs: { father: true, sons: 1 }, shares: { father: '1/6', son: '5/6' } },
  {
    name: 'husband, father, mother and son',
    heirs: { husband: true, father: true, mother: true, sons: 1 },
    shares: { husband: '1/4', father: '1/6', mother: '1/6', son: '5/12' },
  },
  {
    name: 'wife, father, mother, son and daughter',
    heirs: { wives: 1, father: true, mother: true, sons: 1, daughters: 1 },
    shares: { wife: '1/8', father: '1/6', mother: '1/6', son: '13/36', daughter: '13/72' },
  },
  { name: 'father and mother', heirs: { father: true, mother: true }, shares: { father: '2/3', mother: '1/3' } },
  {
    name: 'umariyya 1: husband, father and mother',
    heirs: { husband: true, father: true, mother: true },
    shares: { husband: '1/2', father: '1/3', mother: '1/6' },
  },
  {
    name: 'umariyya 2: wife, father and mother',
    heirs: { wives: 1, father: true, mother: true },
    shares: { wife: '1/4', father: '1/2', mother: '1/4' },
  },
  {
    name: 'father, mother and two brothers: brothers blocked but lower the mother to a sixth',
    heirs: { father: true, mother: true, brothers: 2 },
    shares: { father: '5/6', mother: '1/6', brother: '0' },
    blocked: ['brother'],
  },
  {
    name: 'wife, father, mother and two sisters',
    heirs: { wives: 1, father: true, mother: true, sisters: 2 },
    shares: { wife: '1/4', father: '7/12', mother: '1/6', sister: '0' },
    blocked: ['sister'],
  },
  {
    name: 'wife, father, mother and one brother: still a third of the remainder',
    heirs: { wives: 1, father: true, mother: true, brothers: 1 },
    shares: { wife: '1/4', father: '1/2', mother: '1/4', brother: '0' },
    blocked: ['brother'],
  },
  {
    name: 'son and brothers: brothers blocked',
    heirs: { sons: 1, brothers: 2, sisters: 1 },
    shares: { son: '1', brother: '0', sister: '0' },
    blocked: ['brother', 'sister'],
  },
  { name: 'daughter and father', heirs: { daughters: 1, father: true }, shares: { daughter: '1/2', father: '1/2' } },
  {
    name: 'daughter, father and mother',
    heirs: { daughters: 1, father: true, mother: true },
    shares: { daughter: '1/2', father: '1/3', mother: '1/6' },
  },
  {
    name: 'two daughters, father and mother',
    heirs: { daughters: 2, father: true, mother: true },
    shares: { daughter: '2/3', father: '1/6', mother: '1/6' },
    each: { daughter: '1/3' },
  },
  {
    name: 'four wives, daughter and father',
    heirs: { wives: 4, daughters: 1, father: true },
    shares: { wife: '1/8', daughter: '1/2', father: '3/8' },
    each: { wife: '1/32' },
  },
  {
    name: 'awl 12 to 13: husband, daughter, father and mother',
    heirs: { husband: true, daughters: 1, father: true, mother: true },
    shares: { husband: '3/13', daughter: '6/13', father: '2/13', mother: '2/13' },
    adjustment: 'awl',
  },
  {
    name: 'awl 12 to 15: husband, two daughters, father and mother',
    heirs: { husband: true, daughters: 2, father: true, mother: true },
    shares: { husband: '1/5', daughter: '8/15', father: '2/15', mother: '2/15' },
    adjustment: 'awl',
  },
  {
    name: 'minbariyya, awl 24 to 27: wife, two daughters, father and mother',
    heirs: { wives: 1, daughters: 2, father: true, mother: true },
    shares: { wife: '1/9', daughter: '16/27', father: '4/27', mother: '4/27' },
    adjustment: 'awl',
  },
  {
    name: 'husband and one sister',
    heirs: { husband: true, sisters: 1 },
    shares: { husband: '1/2', sister: '1/2' },
  },
  {
    name: 'awl 6 to 7: husband and two sisters',
    heirs: { husband: true, sisters: 2 },
    shares: { husband: '3/7', sister: '4/7' },
    each: { sister: '2/7' },
    adjustment: 'awl',
  },
  {
    name: 'awl 6 to 8: husband, mother and one sister',
    heirs: { husband: true, mother: true, sisters: 1 },
    shares: { husband: '3/8', mother: '1/4', sister: '3/8' },
    adjustment: 'awl',
  },
  {
    name: 'awl 6 to 8: husband, mother and two sisters',
    heirs: { husband: true, mother: true, sisters: 2 },
    shares: { husband: '3/8', mother: '1/8', sister: '1/2' },
    adjustment: 'awl',
  },
  {
    name: 'awl 12 to 13: wife, mother and two sisters',
    heirs: { wives: 1, mother: true, sisters: 2 },
    shares: { wife: '3/13', mother: '2/13', sister: '8/13' },
    adjustment: 'awl',
  },
  { name: 'mother and one brother', heirs: { mother: true, brothers: 1 }, shares: { mother: '1/3', brother: '2/3' } },
  { name: 'mother and two brothers', heirs: { mother: true, brothers: 2 }, shares: { mother: '1/6', brother: '5/6' } },
  {
    name: 'mother, brother and sister',
    heirs: { mother: true, brothers: 1, sisters: 1 },
    shares: { mother: '1/6', brother: '5/9', sister: '5/18' },
  },
  {
    name: 'husband, mother and one brother',
    heirs: { husband: true, mother: true, brothers: 1 },
    shares: { husband: '1/2', mother: '1/3', brother: '1/6' },
  },
  {
    name: 'wife, brother and two sisters',
    heirs: { wives: 1, brothers: 1, sisters: 2 },
    shares: { wife: '1/4', brother: '3/8', sister: '3/8' },
    each: { sister: '3/16' },
  },
  { name: 'radd: daughter alone', heirs: { daughters: 1 }, shares: { daughter: '1' }, adjustment: 'radd' },
  {
    name: 'radd: three daughters',
    heirs: { daughters: 3 },
    shares: { daughter: '1' },
    each: { daughter: '1/3' },
    adjustment: 'radd',
  },
  { name: 'radd: mother alone', heirs: { mother: true }, shares: { mother: '1' }, adjustment: 'radd' },
  {
    name: 'radd: mother and daughter',
    heirs: { mother: true, daughters: 1 },
    shares: { mother: '1/4', daughter: '3/4' },
    adjustment: 'radd',
  },
  {
    name: 'radd: mother and two daughters',
    heirs: { mother: true, daughters: 2 },
    shares: { mother: '1/5', daughter: '4/5' },
    adjustment: 'radd',
  },
  {
    name: 'radd: mother and one sister',
    heirs: { mother: true, sisters: 1 },
    shares: { mother: '2/5', sister: '3/5' },
    adjustment: 'radd',
  },
  {
    name: 'radd, not to the spouse: husband and daughter',
    heirs: { husband: true, daughters: 1 },
    shares: { husband: '1/4', daughter: '3/4' },
    adjustment: 'radd',
  },
  {
    name: 'radd, not to the spouse: husband and mother',
    heirs: { husband: true, mother: true },
    shares: { husband: '1/2', mother: '1/2' },
    adjustment: 'radd',
  },
  {
    name: 'radd, not to the spouse: wife and mother',
    heirs: { wives: 1, mother: true },
    shares: { wife: '1/4', mother: '3/4' },
    adjustment: 'radd',
  },
  {
    name: 'radd, not to the spouse: wife, mother and daughter',
    heirs: { wives: 1, mother: true, daughters: 1 },
    shares: { wife: '1/8', mother: '7/32', daughter: '21/32' },
    adjustment: 'radd',
  },
  {
    name: 'radd, not to the spouse: wife, mother and two daughters',
    heirs: { wives: 1, mother: true, daughters: 2 },
    shares: { wife: '1/8', mother: '7/40', daughter: '7/10' },
    adjustment: 'radd',
  },
  {
    name: 'radd, not to the spouse: wife and two sisters',
    heirs: { wives: 1, sisters: 2 },
    shares: { wife: '1/4', sister: '3/4' },
    adjustment: 'radd',
  },
];

for (const item of CASES) {
  test(`shares: ${item.name}`, () => {
    const result = calculateInheritance({ ...NONE, ...item.heirs });
    assert.equal(result.status, 'ok');
    if (result.status !== 'ok') return;
    assert.deepEqual(
      Object.fromEntries(result.shares.map((share) => [share.heir, formatFraction(share.share)])),
      item.shares,
    );
    for (const [heir, each] of Object.entries(item.each ?? {})) {
      const group: HeirShare | undefined = result.shares.find((entry) => entry.heir === heir);
      assert.equal(group && formatFraction(group.each), each);
    }
    assert.equal(result.adjustment, item.adjustment ?? null);
    assert.deepEqual(
      result.shares.filter((share) => share.blocked).map((share) => share.heir),
      item.blocked ?? [],
    );
    assert.deepEqual(
      result.shares.reduce((sum, share) => add(sum, share.share), fraction(0, 1)),
      fraction(1, 1),
    );
  });
}

const SCHOLAR: { name: string; heirs: Partial<HeirInput>; reason: ScholarReason }[] = [
  { name: 'other heirs or a special situation', heirs: { sons: 1, otherHeirs: true }, reason: 'otherHeirs' },
  { name: 'daughter with a brother', heirs: { daughters: 1, brothers: 1 }, reason: 'daughtersWithSiblings' },
  {
    name: 'wife, two daughters and a sister',
    heirs: { wives: 1, daughters: 2, sisters: 1 },
    reason: 'daughtersWithSiblings',
  },
  { name: 'husband as the only heir', heirs: { husband: true }, reason: 'spouseOnly' },
  { name: 'wives as the only heirs', heirs: { wives: 2 }, reason: 'spouseOnly' },
  { name: 'husband and wife together', heirs: { husband: true, wives: 1, sons: 1 }, reason: 'bothSpouses' },
];

for (const item of SCHOLAR) {
  test(`needs a scholar: ${item.name}`, () => {
    assert.deepEqual(calculateInheritance({ ...NONE, ...item.heirs }), {
      status: 'scholar',
      reason: item.reason,
    });
  });
}

test('no heirs gives no result', () => {
  assert.deepEqual(calculateInheritance(NONE), { status: 'noHeirs' });
});

test('the mother takes a third of the remainder only in the two umariyya cases', () => {
  const flag = (heirs: Partial<HeirInput>) => {
    const result = calculateInheritance({ ...NONE, ...heirs });
    return result.status === 'ok' && result.motherThirdOfRemainder;
  };
  assert.equal(flag({ husband: true, father: true, mother: true }), true);
  assert.equal(flag({ wives: 1, father: true, mother: true }), true);
  assert.equal(flag({ father: true, mother: true }), false);
  assert.equal(flag({ husband: true, father: true, mother: true, sons: 1 }), false);
  assert.equal(flag({ husband: true, father: true, mother: true, brothers: 2 }), false);
  assert.equal(flag({ husband: true, mother: true }), false);
});

test('counts are clamped: at most four wives, no negative or fractional heirs', () => {
  const result = calculateInheritance({ ...NONE, wives: 9, sons: 1.9, daughters: -3 });
  assert.equal(result.status, 'ok');
  if (result.status !== 'ok') return;
  assert.deepEqual(
    result.shares.map((share) => [share.heir, share.count]),
    [
      ['wife', 4],
      ['son', 1],
    ],
  );
});

test('fractions are exact and reduced', () => {
  assert.deepEqual(fraction(6, 8), { n: 3, d: 4 });
  assert.deepEqual(fraction(0, 5), { n: 0, d: 1 });
  assert.deepEqual(add(fraction(1, 3), fraction(1, 6)), { n: 1, d: 2 });
  assert.equal(formatFraction(fraction(4, 4)), '1');
  assert.equal(formatFraction(fraction(16, 27)), '16/27');
  assert.throws(() => fraction(1, 0));
});

test('estate: funeral costs, then debts, then a bequest of at most one third', () => {
  assert.deepEqual(netEstate({ estate: 1_000_000, funeral: 40_000, debts: 60_000, bequest: 100_000 }), {
    afterFuneral: 960_000,
    afterDebts: 900_000,
    bequest: 100_000,
    bequestCapped: false,
    net: 800_000,
  });
});

test('estate: a bequest above one third is cut to one third of what is left after debts', () => {
  const estate = netEstate({ estate: 1_000_000, funeral: 40_000, debts: 60_000, bequest: 500_000 });
  assert.equal(estate.bequest, 300_000);
  assert.equal(estate.bequestCapped, true);
  assert.equal(estate.net, 600_000);
  assert.equal(netEstate({ estate: 900_000, funeral: 0, debts: 0, bequest: 300_000 }).bequestCapped, false);
});

test('estate: debts larger than the estate leave nothing', () => {
  assert.deepEqual(netEstate({ estate: 100_000, funeral: 20_000, debts: 500_000, bequest: 10_000 }), {
    afterFuneral: 80_000,
    afterDebts: 0,
    bequest: 0,
    bequestCapped: true,
    net: 0,
  });
  assert.equal(netEstate({ estate: Number.NaN, funeral: -5, debts: 0, bequest: 0 }).net, 0);
});

function amounts(net: number, heirs: Partial<HeirInput>) {
  const result = calculateInheritance({ ...NONE, ...heirs });
  assert.equal(result.status, 'ok');
  if (result.status !== 'ok') return [];
  return distribute(net, result.shares).map((row) => [row.heir, row.amount, row.eachAmount]);
}

test('amounts: wife, son and daughter of 240 000', () => {
  assert.deepEqual(amounts(240_000, { wives: 1, sons: 1, daughters: 1 }), [
    ['wife', 30_000, 30_000],
    ['son', 140_000, 140_000],
    ['daughter', 70_000, 70_000],
  ]);
});

test('amounts: minbariyya of 270 000', () => {
  assert.deepEqual(amounts(270_000, { wives: 1, daughters: 2, father: true, mother: true }), [
    ['wife', 30_000, 30_000],
    ['daughter', 160_000, 80_000],
    ['father', 40_000, 40_000],
    ['mother', 40_000, 40_000],
  ]);
});

test('amounts always add up to the estate, whole kroner', () => {
  const rows = amounts(100_000, { husband: true, sisters: 2 });
  assert.deepEqual(rows, [
    ['husband', 42_857, 42_857],
    ['sister', 57_143, 28_571],
  ]);
  for (const net of [1, 7, 999_999, 123_456_789_012]) {
    for (const item of CASES) {
      const total = amounts(net, item.heirs).reduce((sum, row) => sum + Number(row[1]), 0);
      assert.equal(total, net, `${item.name} of ${net}`);
    }
  }
});

test('blocked heirs get nothing', () => {
  assert.deepEqual(amounts(90_000, { sons: 1, brothers: 2 }), [
    ['son', 90_000, 90_000],
    ['brother', 0, 0],
  ]);
});
