import type { Term } from './halalText.ts';

export type RuleSeverity = 'avoid' | 'uncertain';

export const HALAL_RULE_IDS = [
  'pork',
  'alcohol-drink',
  'e542',
  'gelatin',
  'e441',
  'e120-karmin',
  'e471',
  'mono-diglyserider',
  'e904-shellac',
  'e920-cystein',
  'rennet',
  'alcohol-carrier',
  'animal-fat',
  'whey',
  'aroma',
  'emulgator-ukjent',
  'enzymes',
] as const;

export type HalalRuleId = (typeof HALAL_RULE_IDS)[number];

export type HalalRule = {
  id: HalalRuleId;
  severity: RuleSeverity;
  terms: Term[];
  negatedBy?: Term[];
};

function word(...texts: string[]): Term[] {
  return texts.map((text) => ({ text, match: 'word' as const }));
}

function compound(...texts: string[]): Term[] {
  return texts.map((text) => ({ text, match: 'compound' as const }));
}

const VEGETARIAN_CLAIM = word(
  'vegansk',
  'vegetarisk',
  'vegan',
  'vegetarian',
  'plantebasert',
  'plant based',
);

export const HALAL_RULES: HalalRule[] = [
  {
    id: 'pork',
    severity: 'avoid',
    terms: [
      ...compound('svin', 'flesk'),
      ...word('bacon', 'skinke', 'pork', 'ham', 'lard', 'pork fat', 'pork gelatine'),
    ],
  },
  {
    id: 'alcohol-drink',
    severity: 'avoid',
    terms: word(
      'vin',
      'rødvin',
      'hvitvin',
      'øl',
      'likør',
      'konjakk',
      'whisky',
      'vodka',
      'sherry',
      'wine',
      'red wine',
      'white wine',
      'beer',
      'liqueur',
      'brandy',
      'alkoholholdig',
    ),
    negatedBy: word('alkoholfri', 'alcohol free', 'uten alkohol', 'vineddik', 'wine vinegar'),
  },
  {
    id: 'e542',
    severity: 'avoid',
    terms: [...word('e542', 'benfosfat', 'bone phosphate', 'edible bone phosphate'), ...compound('benmel')],
  },
  {
    id: 'gelatin',
    severity: 'uncertain',
    terms: compound('gelatin', 'gelatine'),
    negatedBy: [...word('gelatinfri', 'gelatin free'), ...VEGETARIAN_CLAIM],
  },
  {
    id: 'e441',
    severity: 'uncertain',
    terms: word('e441'),
  },
  {
    id: 'e120-karmin',
    severity: 'uncertain',
    terms: [
      ...word('e120', 'karmin', 'carmine', 'cochineal', 'koknilje'),
      ...compound('karminsyre', 'karminrød'),
    ],
  },
  {
    id: 'e471',
    severity: 'uncertain',
    terms: word('e471'),
  },
  {
    id: 'mono-diglyserider',
    severity: 'uncertain',
    terms: [
      ...word('e472a', 'e472b', 'e472c', 'e472d', 'e472e', 'e472f'),
      ...compound('glyserider', 'glycerides'),
    ],
  },
  {
    id: 'e904-shellac',
    severity: 'uncertain',
    terms: word('e904', 'shellak', 'shellac', 'skjellakk'),
  },
  {
    id: 'e920-cystein',
    severity: 'uncertain',
    terms: [...word('e920', 'l cystein', 'l cysteine'), ...compound('cystein', 'cysteine')],
  },
  {
    id: 'rennet',
    severity: 'uncertain',
    terms: [...compound('løpe'), ...word('rennet', 'chymosin', 'kymosin')],
    negatedBy: word('mikrobiell løpe', 'microbial rennet', 'vegetabilsk løpe'),
  },
  {
    id: 'alcohol-carrier',
    severity: 'uncertain',
    terms: word('alkohol', 'etanol', 'ethanol', 'alcohol', 'ethyl alcohol', 'etylalkohol'),
    negatedBy: word('alkoholfri', 'alcohol free', 'uten alkohol', 'etanolfri'),
  },
  {
    id: 'animal-fat',
    severity: 'uncertain',
    terms: [
      ...word('animalsk fett', 'dyrefett', 'ister', 'animal fat', 'beef fat', 'suet', 'animalsk olje'),
      ...compound('talg', 'tallow', 'storfefett', 'kjøttfett'),
    ],
  },
  {
    id: 'whey',
    severity: 'uncertain',
    terms: [...compound('myse'), ...word('whey', 'whey powder', 'mysepulver')],
  },
  {
    id: 'aroma',
    severity: 'uncertain',
    terms: word('aroma', 'aromaer', 'naturlig aroma', 'aromas', 'flavouring', 'flavoring'),
  },
  {
    id: 'emulgator-ukjent',
    severity: 'uncertain',
    terms: word('emulgator', 'emulgatorer', 'emulgeringsmiddel', 'emulsifier'),
  },
  {
    id: 'enzymes',
    severity: 'uncertain',
    terms: word('enzym', 'enzymer', 'enzymes', 'enzyme', 'lipase', 'pepsin'),
  },
];
