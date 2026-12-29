import {
  AdpositionOrder,
  AffixState,
  LanguageProjectState,
  LexemeState,
  ModifierOrder,
  OrthRuleState,
  Phoneme,
  PhonologyRuleState,
  StressPattern,
  SyllableTemplate,
  WordOrder,
  WritingSystemConfig,
} from './types';
import {
  createPhoneme,
  generateCoreSwadeshStarter,
  Morphology,
  normalizeLoadedProjectState,
  TOP_10_LANGUAGE_PRESETS,
} from './languageEngine';
import { createLanguageWritingSystem } from './writingSystem';

export type ExpressSoundVibe = 'Flowing' | 'Crisp' | 'Harsh' | 'Breathy' | 'Balanced';
export type ExpressSyllableComplexity = 'Simple' | 'Moderate' | 'Complex';
export type ExpressInventorySize = 'Compact' | 'Medium' | 'Rich';
export type ExpressScriptLook =
  | 'LatinPrint'
  | 'RomanceCursive'
  | 'ArabicCalligraphy'
  | 'RunicAngular'
  | 'VerticalBrush'
  | 'SumerianWedge'
  | 'LatinMonumental'
  | 'OldEnglishInsular'
  | 'AncientGreek'
  | 'KoreanHangul'
  | 'WelshInsular'
  | 'AramaicAbjad'
  | 'CherokeeSyllabary'
  | 'MongolianVertical'
  | 'EgyptianHieroglyphs'
  | 'CopticAlphabet'
  | 'NavajoOrthography';

export interface ExpressLanguageRecipe {
  name: string;
  soundVibe: ExpressSoundVibe;
  syllableComplexity: ExpressSyllableComplexity;
  inventorySize: ExpressInventorySize;
  wordOrder: WordOrder;
  markPluralNouns: boolean;
  markPastTenseVerbs: boolean;
  adjectiveOrder: ModifierOrder;
  adpositionType: AdpositionOrder;
  numeralBase: number;
  scriptLook: ExpressScriptLook;
  seed: number;
}

export const DEFAULT_EXPRESS_RECIPE: ExpressLanguageRecipe = {
  name: 'Solari',
  soundVibe: 'Flowing',
  syllableComplexity: 'Simple',
  inventorySize: 'Medium',
  wordOrder: 'SVO',
  markPluralNouns: true,
  markPastTenseVerbs: true,
  adjectiveOrder: 'BeforeNoun',
  adpositionType: 'Preposition',
  numeralBase: 10,
  scriptLook: 'RomanceCursive',
  seed: 1042,
};

const IPA_TO_GRAPHEME: Record<string, string> = {
  ʃ: 'sh',
  ʒ: 'zh',
  θ: 'th',
  ð: 'dh',
  ŋ: 'ng',
  ɲ: 'ny',
  ʎ: 'ly',
  ɾ: 'r',
  ɹ: 'r',
  ʁ: 'rh',
  ʔ: "'",
  tʃ: 'ch',
  dʒ: 'j',
  ts: 'ts',
  dz: 'dz',
  ħ: 'hh',
  ʕ: 'aa',
  β: 'v',
  ɣ: 'gh',
  ɫ: 'l',
  ə: 'e',
  ɛ: 'eh',
  'ɔː': 'o',
  'ɑː': 'aa',
  'iː': 'ii',
  'uː': 'uu',
  'eː': 'ee',
  'oː': 'oo',
  æ: 'ae',
  ɪ: 'i',
  ʊ: 'u',
  y: 'y',
};

function buildSoundSet(vibe: ExpressSoundVibe, size: ExpressInventorySize): {
  consonants: string[];
  vowels: string[];
  stress: StressPattern;
  rules: PhonologyRuleState[];
} {
  const cCount = size === 'Compact' ? 9 : size === 'Rich' ? 18 : 13;
  const vCount = size === 'Compact' ? 4 : size === 'Rich' ? 7 : 5;

  let cPool: string[];
  let vPool: string[];
  let stress: StressPattern;
  const rules: PhonologyRuleState[] = [];

  switch (vibe) {
    case 'Flowing':
      cPool = ['m', 'n', 'l', 'ɾ', 's', 'ʃ', 'w', 'j', 'v', 'p', 't', 'k', 'h', 'z', 'd', 'g', 'ɲ', 'ʎ'];
      vPool = ['a', 'e', 'i', 'o', 'u', 'eː', 'oː'];
      stress = 'Penultimate';
      if (size !== 'Compact') {
        rules.push({
          Name: 'Smooth intervocalic voicing',
          Target: 's',
          Replacement: 'z',
          PrevPhone: 'V',
          NextPhone: 'V',
          Condition: '',
          Enabled: true,
        });
      }
      break;
    case 'Crisp':
      cPool = ['p', 't', 'k', 's', 'tʃ', 'm', 'n', 'ɾ', 'j', 'w', 'ts', 'ʃ', 'f', 'l', 'h', 'b', 'd', 'g'];
      vPool = ['a', 'i', 'u', 'e', 'o', 'ɪ', 'ɛ'];
      stress = 'Initial';
      rules.push({
        Name: 'Nasal place assimilation',
        Target: 'n',
        Replacement: 'm',
        PrevPhone: null,
        NextPhone: 'p',
        Condition: '',
        Enabled: true,
      });
      break;
    case 'Harsh':
      cPool = ['k', 'q', 'x', 'ɣ', 'r', 't', 'd', 'g', 'z', 'ʒ', 'ħ', 'ʔ', 's', 'm', 'n', 'ʃ', 'b', 'p'];
      vPool = ['a', 'e', 'u', 'o', 'i', 'ɑː', 'ə'];
      stress = 'Final';
      rules.push({
        Name: 'Velar frication before back vowels',
        Target: 'k',
        Replacement: 'x',
        PrevPhone: 'V',
        NextPhone: 'u',
        Condition: '',
        Enabled: true,
      });
      break;
    case 'Breathy':
      cPool = ['h', 'f', 'θ', 'ð', 'ʃ', 's', 'm', 'n', 'l', 'w', 'j', 'pʰ', 'tʰ', 'kʰ', 'v', 'z', 't', 'k'];
      vPool = ['a', 'e', 'i', 'o', 'u', 'æ', 'y'];
      stress = 'Penultimate';
      rules.push({
        Name: 'Whispered /s/ palatalization',
        Target: 's',
        Replacement: 'ʃ',
        PrevPhone: null,
        NextPhone: 'i',
        Condition: '',
        Enabled: true,
      });
      break;
    default:
      cPool = ['p', 't', 'k', 'b', 'd', 'g', 'm', 'n', 's', 'ʃ', 'l', 'ɾ', 'h', 'f', 'v', 'j', 'w', 'z'];
      vPool = ['a', 'e', 'i', 'o', 'u', 'ə', 'ɔː'];
      stress = 'Penultimate';
      rules.push({
        Name: 'Intervocalic sibilant voicing',
        Target: 's',
        Replacement: 'z',
        PrevPhone: 'a',
        NextPhone: 'a',
        Condition: '',
        Enabled: true,
      });
      break;
  }

  return {
    consonants: Array.from(new Set(cPool)).slice(0, cCount),
    vowels: Array.from(new Set(vPool)).slice(0, vCount),
    stress,
    rules,
  };
}

function buildWritingSystemForLook(look: ExpressScriptLook): WritingSystemConfig {
  switch (look) {
    case 'RomanceCursive':
      return createLanguageWritingSystem('spanish');
    case 'ArabicCalligraphy':
      return createLanguageWritingSystem('arabic');
    case 'RunicAngular':
      return createLanguageWritingSystem('german');
    case 'VerticalBrush':
      return createLanguageWritingSystem('mandarin');
    case 'SumerianWedge':
      return createLanguageWritingSystem('sumerian');
    case 'LatinMonumental':
      return createLanguageWritingSystem('latin');
    case 'OldEnglishInsular':
      return createLanguageWritingSystem('old-english');
    case 'AncientGreek':
      return createLanguageWritingSystem('ancient-greek');
    case 'KoreanHangul':
      return createLanguageWritingSystem('korean');
    case 'WelshInsular':
      return createLanguageWritingSystem('welsh');
    case 'AramaicAbjad':
      return createLanguageWritingSystem('aramaic');
    case 'CherokeeSyllabary':
      return createLanguageWritingSystem('cherokee');
    case 'MongolianVertical':
      return createLanguageWritingSystem('mongolian');
    case 'EgyptianHieroglyphs':
      return createLanguageWritingSystem('egyptian');
    case 'CopticAlphabet':
      return createLanguageWritingSystem('coptic');
    case 'NavajoOrthography':
      return createLanguageWritingSystem('navajo');
    default:
      return createLanguageWritingSystem('english');
  }
}

function buildAllowedOnsets(consonants: string[], complexity: ExpressSyllableComplexity): string[] {
  if (complexity === 'Simple') return [...consonants];
  const stops = consonants.filter((c) => ['p', 't', 'k', 'b', 'd', 'g', 'f', 's', 'ʃ', 'x'].includes(c));
  const liquids = consonants.filter((c) => ['r', 'ɾ', 'l', 'w', 'j', 'm', 'n'].includes(c));
  const out = new Set<string>(consonants);
  for (const a of stops.slice(0, 6)) {
    for (const b of liquids.slice(0, 4)) {
      if (a !== b) out.add(`${a}${b}`);
    }
  }
  return Array.from(out);
}

export function buildExpressLanguageProject(recipe: ExpressLanguageRecipe): LanguageProjectState {
  const safeName = recipe.name.trim() || 'New Express Conlang';
  let { consonants, vowels, stress, rules } = buildSoundSet(recipe.soundVibe, recipe.inventorySize);

  const phSet = new Set([...consonants, ...vowels]);
  const cleanRules = rules.filter(
    (r) => (phSet.has(r.Target) || r.Target.startsWith('[')) && r.Replacement.trim().length > 0
  );
  for (const r of cleanRules) {
    if (r.Replacement.length <= 2 && !r.Replacement.startsWith('[') && !phSet.has(r.Replacement)) {
      if (/[aeiouyɑɛɪɔʊəæ]/.test(r.Replacement)) {
        vowels = Array.from(new Set([...vowels, r.Replacement]));
      } else {
        consonants = Array.from(new Set([...consonants, r.Replacement]));
      }
      phSet.add(r.Replacement);
    }
  }

  const phonemes: Phoneme[] = [
    ...consonants.map((c, idx) => createPhoneme(c, 'C', { weight: idx < 5 ? 3 : 2 })),
    ...vowels.map((v, idx) => createPhoneme(v, 'V', { weight: idx < 3 ? 3 : 2 })),
  ];

  const templates: SyllableTemplate[] =
    recipe.syllableComplexity === 'Simple'
      ? [
          { pattern: 'CV', weight: 5 },
          { pattern: 'V', weight: 1 },
        ]
      : recipe.syllableComplexity === 'Complex'
        ? [
            { pattern: 'CV', weight: 2 },
            { pattern: 'CVC', weight: 3 },
            { pattern: 'CCVC', weight: 2 },
          ]
        : [
            { pattern: 'CV', weight: 4 },
            { pattern: 'CVC', weight: 2 },
          ];

  const maxOnset = recipe.syllableComplexity === 'Complex' ? 2 : 1;
  const maxCoda = recipe.syllableComplexity === 'Simple' ? 0 : recipe.syllableComplexity === 'Complex' ? 2 : 1;

  let codas =
    recipe.syllableComplexity === 'Simple'
      ? []
      : consonants.filter((c) => ['m', 'n', 'l', 'ɾ', 'r', 's', 'z', 't', 'k', 'ʃ', 'x'].includes(c)).slice(0, 7);
  if (codas.length === 0 && recipe.syllableComplexity !== 'Simple') {
    codas = consonants.slice(0, 4);
  }

  const orthRules: OrthRuleState[] = [];
  for (const p of phonemes) {
    if (IPA_TO_GRAPHEME[p.symbol]) {
      orthRules.push({ Phone: p.symbol, Grapheme: IPA_TO_GRAPHEME[p.symbol], Enabled: true });
    } else if (/[^\x20-\x7E]/.test(p.symbol)) {
      const ascii = p.symbol.replace(/[^a-zA-Z]/g, '') || 'x';
      orthRules.push({ Phone: p.symbol, Grapheme: ascii, Enabled: true });
    }
  }

  const c0 = consonants[0];
  const c1 = consonants[1] ?? consonants[0];
  const v0 = vowels[0];
  const v1 = vowels[1] ?? vowels[0];
  const vLast = vowels[vowels.length - 1];

  const affixes: AffixState[] = [];
  if (recipe.markPluralNouns) {
    affixes.push({
      Name: 'Plural',
      Pos: 'N',
      FeatureName: 'Number',
      FeatureValue: 'Pl',
      Affix: recipe.syllableComplexity === 'Simple' ? `-${c1} ${v1}` : `-${v1} ${c1}`,
      IsPrefix: false,
      Enabled: true,
    });
  }
  if (recipe.markPastTenseVerbs) {
    affixes.push({
      Name: 'Past Tense',
      Pos: 'V',
      FeatureName: 'Tense',
      FeatureValue: 'Past',
      Affix: `-${c0} ${v0}`,
      IsPrefix: false,
      Enabled: true,
    });
  }

  const safeBase = Math.max(2, Math.min(60, Math.trunc(recipe.numeralBase || 10)));
  const draft = normalizeLoadedProjectState({
    Name: safeName,
    Phonemes: phonemes,
    Consonants: consonants,
    Vowels: vowels,
    SyllableTemplates: templates,
    Phonotactics: {
      allowedOnsets: buildAllowedOnsets(consonants, recipe.syllableComplexity),
      allowedCodas: codas,
      maxOnsetCluster: maxOnset,
      maxCodaCluster: maxCoda,
      forbiddenPatterns: [],
    },
    GeneratorOptions: { hyphenateSyllables: false, allowDuplicates: false },
    StressPattern: stress,
    PhonologyRules: cleanRules,
    DiachronicRules: [],
    Lexemes: [
      { Lemma: 'the', Pos: 'DET', UR: `${c0} ${vLast}`, Gloss: 'definite marker', SemanticTags: ['det:def'] },
      { Lemma: 'a', Pos: 'DET', UR: v0, Gloss: 'indefinite marker', SemanticTags: ['det:indef'] },
      {
        Lemma: recipe.adpositionType === 'Postposition' ? 'at' : 'in',
        Pos: 'PREP',
        UR: `${c1} ${v0}`,
        Gloss: 'locative adposition',
      },
      { Lemma: 'and', Pos: 'CONJ', UR: `${c0} ${v1}`, Gloss: 'and' },
    ],
    Affixes: affixes,
    WordOrder: recipe.wordOrder,
    ClauseTemplate: 'Transitive',
    SyntaxConfig: {
      alignment: recipe.wordOrder === 'SOV' && safeBase === 60 ? 'ErgAbs' : 'NomAcc',
      adjectiveOrder: recipe.adjectiveOrder,
      determinerOrder: recipe.adjectiveOrder,
      adpositionType: recipe.adpositionType,
      questionStrategy: 'Particle',
      proDrop: false,
      polypersonalAgreement: false,
      allowEmbeddedClauses: false,
      allowRelativeClauses: false,
      allowPassive: false,
      maxClauseDepth: 1,
      customRules: [],
    },
    NumeralConfig: {
      base: safeBase,
      subBase: safeBase === 60 ? 10 : safeBase === 20 ? 5 : 0,
      order: 'BigToSmall',
      additiveLinker: `${c1}${v0}`,
      multiplierLinker: '',
      ordinalPrefix: '',
      ordinalSuffix: `-${c0} ${v1}`,
      classifier: '',
    },
    OrthographyRules: orthRules,
    OrthographyExceptions: [],
    Capitalization: 'SentenceInitial',
    WritingSystem: buildWritingSystemForLook(recipe.scriptLook),
    Pipeline: {
      syntaxGeneratorId: 'phrase-structure-syntax',
      morphologyRealizerId: 'standard-morphology',
      orthographyRendererId: 'standard-orthography',
      enabledPhonoPluginRules: [],
    },
  });

  const seeded = generateCoreSwadeshStarter(draft, recipe.seed || 1042, false);
  const numLemmas = [
    ['one', 1],
    ['two', 2],
    ['three', 3],
    ['four', 4],
    ['five', 5],
    ['ten', 10],
    ['twenty', 20],
    ['sixty', 60],
  ] as const;

  const numLexemes: LexemeState[] = numLemmas.map(([lemma, val], i) => {
    const cA = consonants[i % consonants.length];
    const vA = vowels[i % vowels.length];
    const cB = consonants[(i + 2) % consonants.length];
    const ur =
      maxCoda > 0 && i % 2 === 1 && codas.length > 0
        ? `${cA} ${vA} ${codas[i % codas.length]}`
        : `${cA} ${vA} ${cB} ${vowels[(i + 1) % vowels.length]}`;
    return {
      Lemma: lemma,
      Pos: 'NUM',
      UR: ur,
      Gloss: `cardinal ${val}`,
      SemanticTags: [`num:${val}`],
    };
  });

  return normalizeLoadedProjectState({
    ...draft,
    Lexemes: [...seeded.lexemes, ...numLexemes],
  });
}

export function blendLanguagePresets(
  soundPresetId: string,
  grammarPresetId: string,
  scriptPresetId?: string,
  customName?: string,
  seed = 707
): LanguageProjectState {
  const sPreset = TOP_10_LANGUAGE_PRESETS.find((p) => p.id === soundPresetId) ?? TOP_10_LANGUAGE_PRESETS[0];
  const gPreset = TOP_10_LANGUAGE_PRESETS.find((p) => p.id === grammarPresetId) ?? TOP_10_LANGUAGE_PRESETS[0];
  const wPreset = TOP_10_LANGUAGE_PRESETS.find((p) => p.id === (scriptPresetId || grammarPresetId)) ?? gPreset;

  const soundSrc = sPreset.create();
  const grammarSrc = gPreset.create();
  const scriptSrc = wPreset.create();

  const blendedName =
    customName?.trim() ||
    `${sPreset.name.split('(')[0].trim()} × ${gPreset.name.split('(')[0].trim()}`;

  const cons = soundSrc.Consonants.length > 0 ? soundSrc.Consonants : ['p', 't', 'k', 'm', 'n'];
  const vows = soundSrc.Vowels.length > 0 ? soundSrc.Vowels : ['a', 'e', 'i', 'o', 'u'];
  const invSet = new Set([...cons, ...vows]);

  let aIdx = 0;
  const adaptedAffixes: AffixState[] = grammarSrc.Affixes.filter((a) => a.Enabled)
    .slice(0, 6)
    .map((afx) => {
      const phones = Morphology.splitPhones(afx.Affix.replace(/-/g, '').trim());
      const adapted = phones.map((p) => {
        if (invSet.has(p)) return p;
        const isVow = /[aeiouyɑɛɪɔʊəæɐʌɨɯɤ]/.test(p);
        return isVow ? vows[aIdx % vows.length] : cons[aIdx % cons.length];
      });
      aIdx++;
      if (adapted.length === 0) adapted.push(vows[0]);
      const formatted = afx.IsPrefix ? `${adapted.join(' ')}-` : `-${adapted.join(' ')}`;
      return {
        ...afx,
        Affix: formatted,
        Condition: '',
      };
    });

  const baseState = normalizeLoadedProjectState({
    Name: blendedName,
    Phonemes: structuredClone(soundSrc.Phonemes),
    Consonants: [...soundSrc.Consonants],
    Vowels: [...soundSrc.Vowels],
    SyllableTemplates: structuredClone(soundSrc.SyllableTemplates),
    Phonotactics: structuredClone(soundSrc.Phonotactics),
    GeneratorOptions: structuredClone(soundSrc.GeneratorOptions),
    StressPattern: soundSrc.StressPattern,
    PhonologyRules: structuredClone(soundSrc.PhonologyRules),
    DiachronicRules: structuredClone(soundSrc.DiachronicRules ?? []),
    OrthographyRules: structuredClone(soundSrc.OrthographyRules),
    OrthographyExceptions: [],
    Capitalization: grammarSrc.Capitalization,
    WordOrder: grammarSrc.WordOrder,
    ClauseTemplate: grammarSrc.ClauseTemplate,
    SyntaxConfig: structuredClone(grammarSrc.SyntaxConfig),
    NumeralConfig: structuredClone(grammarSrc.NumeralConfig),
    WritingSystem: structuredClone(scriptSrc.WritingSystem),
    Pipeline: {
      syntaxGeneratorId: 'phrase-structure-syntax',
      morphologyRealizerId: 'standard-morphology',
      orthographyRendererId: 'standard-orthography',
      enabledPhonoPluginRules: [],
    },
    Affixes: adaptedAffixes,
    Lexemes: [
      { Lemma: 'the', Pos: 'DET', UR: `${cons[0]} ${vows[0]}`, Gloss: 'definite', SemanticTags: ['det:def'] },
      { Lemma: 'a', Pos: 'DET', UR: vows[vows.length - 1], Gloss: 'indefinite', SemanticTags: ['det:indef'] },
      { Lemma: 'and', Pos: 'CONJ', UR: `${cons[1 % cons.length]} ${vows[1 % vows.length]}`, Gloss: 'and' },
      { Lemma: 'in', Pos: 'PREP', UR: `${vows[0]} ${cons[Math.min(1, cons.length - 1)]}`, Gloss: 'in / at' },
    ],
  });

  const seeded = generateCoreSwadeshStarter(baseState, seed, false);
  return normalizeLoadedProjectState({
    ...baseState,
    Lexemes: seeded.lexemes,
  });
}
