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
  'alcohol-free-drink',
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

const ALCOHOL_FREE_DRINK = word(
  'alkoholfri øl',
  'alkoholfritt øl',
  'alkoholfri vin',
  'alkoholfri rødvin',
  'alkoholfri hvitvin',
  'øl uten alkohol',
  'vin uten alkohol',
  'alcohol free beer',
  'alcohol free wine',
  'non alcoholic beer',
  'non alcoholic wine',
);

const PLANT_GELATIN = word(
  'gelatinfri',
  'gelatin free',
  'gelatine free',
  'vegansk gelatin',
  'vegetarisk gelatin',
  'vegetabilsk gelatin',
  'plantebasert gelatin',
  'vegan gelatin',
  'vegan gelatine',
  'vegetarian gelatin',
  'vegetarian gelatine',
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
    negatedBy: [...ALCOHOL_FREE_DRINK, ...word('wine vinegar', 'vin eddik')],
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
    negatedBy: PLANT_GELATIN,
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
    negatedBy: word('alcohol free', 'alkohol fri', 'uten alkohol'),
  },
  {
    id: 'alcohol-free-drink',
    severity: 'uncertain',
    terms: ALCOHOL_FREE_DRINK,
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
