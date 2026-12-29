import {
  AffixRule,
  AffixType,
  AlignmentSystem,
  CapitalizationMode,
  ClauseTemplate,
  DerivationStep,
  DerivationalMode,
  DerivedLexemeResult,
  DiachronicAffixDiff,
  DiachronicCognateDiff,
  DiachronicRule,
  DiachronicSimulationResult,
  DiachronicStepTrace,
  DiagnosticIssue,
  DiscourseOptions,
  DiscourseResult,
  DiscourseSentenceItem,
  Feat,
  FeatBundle,
  GraphemeToken,
  LanguageProjectState,
  Lexeme,
  LexemeState,
  MorphemeToken,
  NumeralConfig,
  NumeralEntryResult,
  OrthographyException,
  OrthographyResult,
  OrthographyRule,
  Phoneme,
  PhonologicalFeatures,
  PhonotacticsConfig,
  PhraseComposerRequest,
  PhraseCompositionResult,
  PipelineSelection,
  RealizedWordContext,
  RuleSpec,
  SentenceMood,
  SentenceSpec,
  SplitErgativityMode,
  StressPattern,
  Syllable,
  SyntaxConfig,
  WordOrder,
  HistoricalBranchSpec,
  ComparativeTreeResult,
  ComparativeBranchSummary,
  ComparativeCognateRow,
  ComparativeCognateCell,
} from './types';
import { RNG } from './rng';
import { createDefaultWritingSystem, createLanguageWritingSystem } from './writingSystem';

export function emptyFeatures(): PhonologicalFeatures {
  return {
    voicing: '',
    manner: '',
    place: '',
    height: '',
    backness: '',
    roundness: '',
    custom: '',
  };
}

const TONE_COMBINING_RE = /[\u0300\u0301\u0302\u0304\u0308\u030B\u030C\u030F]/g;
const CHAO_TONE_SINGLE_RE = /[˥˦˧˨˩]/;
const SUPRASEGMENTAL_STRIP_RE = /[ˈʰ˥˦˧˨˩\u0300\u0301\u0302\u0304\u0308\u030B\u030C\u030F]/g;

export function stripStressMark(symbol: string): string {
  return symbol.replace(/^ˈ/, '');
}

export function stripSuprasegmentals(symbol: string): string {
  return symbol
    .normalize('NFD')
    .replace(/^ˈ/, '')
    .replace(TONE_COMBINING_RE, '')
    .replace(/[˥˦˧˨˩]/g, '')
    .normalize('NFC');
}

export function hasStressMark(symbol: string): boolean {
  return symbol.startsWith('ˈ');
}

const CHAO_TO_TONE: Record<string, string> = {
  '˥': 'H',
  '˥˥': 'H',
  '˦': 'MH',
  '˦˦': 'MH',
  '˧': 'M',
  '˧˧': 'M',
  '˨': 'ML',
  '˨˨': 'ML',
  '˩': 'L',
  '˩˩': 'L',
  '˧˥': 'LH',
  '˨˦': 'LH',
  '˩˥': 'LH',
  '˥˩': 'HL',
  '˥˧': 'HL',
  '˧˩': 'HL',
  '˨˩˦': 'LHL',
  '˧˩˧': 'LHL',
  '˨˩˧': 'LHL',
};

const DIACRITIC_TO_TONE: Record<string, string> = {
  '\u0301': 'H',
  '\u030B': 'H',
  '\u0304': 'M',
  '\u0300': 'L',
  '\u030F': 'L',
  '\u030C': 'LH',
  '\u0302': 'HL',
};

const TONE_TO_CHAO: Record<string, string> = {
  H: '˥',
  HIGH: '˥',
  MH: '˦',
  M: '˧',
  MID: '˧',
  ML: '˨',
  L: '˩',
  LOW: '˩',
  LH: '˧˥',
  RISING: '˧˥',
  HL: '˥˩',
  FALLING: '˥˩',
  LHL: '˨˩˦',
  DIPPING: '˨˩˦',
};

export function extractToneRaw(symbol: string): string {
  const chao = symbol.match(/[˥˦˧˨˩]+/);
  if (chao) return chao[0];
  const nfd = symbol.normalize('NFD');
  for (const ch of nfd) {
    if (DIACRITIC_TO_TONE[ch]) return ch;
  }
  return '';
}

export function extractTone(symbol: string): string {
  const chao = symbol.match(/[˥˦˧˨˩]+/);
  if (chao) {
    return CHAO_TO_TONE[chao[0]] ?? chao[0];
  }
  const nfd = symbol.normalize('NFD');
  for (const ch of nfd) {
    if (DIACRITIC_TO_TONE[ch]) return DIACRITIC_TO_TONE[ch];
  }
  return '';
}

export function applyToneToPhone(symbol: string, targetTone: string): string {
  const stressPrefix = hasStressMark(symbol) ? 'ˈ' : '';
  const base = stripSuprasegmentals(symbol);
  const trimmed = targetTone.trim();
  if (!trimmed || trimmed === '∅' || trimmed.toLowerCase() === 'none') {
    return `${stressPrefix}${base}`;
  }
  const upper = trimmed.toUpperCase();
  const suffix = /^[˥˦˧˨˩]+$/.test(trimmed)
    ? trimmed
    : (TONE_TO_CHAO[upper] ?? trimmed);
  return `${stressPrefix}${base}${suffix}`;
}

const DEFAULT_IPA_FEATURES: Record<string, Partial<PhonologicalFeatures>> = {
  p: { voicing: 'voiceless', manner: 'stop', place: 'bilabial' },
  'pʰ': { voicing: 'voiceless', manner: 'stop', place: 'bilabial', custom: 'aspirated' },
  t: { voicing: 'voiceless', manner: 'stop', place: 'alveolar' },
  'tʰ': { voicing: 'voiceless', manner: 'stop', place: 'alveolar', custom: 'aspirated' },
  k: { voicing: 'voiceless', manner: 'stop', place: 'velar' },
  'kʰ': { voicing: 'voiceless', manner: 'stop', place: 'velar', custom: 'aspirated' },
  q: { voicing: 'voiceless', manner: 'stop', place: 'uvular' },
  b: { voicing: 'voiced', manner: 'stop', place: 'bilabial' },
  d: { voicing: 'voiced', manner: 'stop', place: 'alveolar' },
  g: { voicing: 'voiced', manner: 'stop', place: 'velar' },
  ʔ: { voicing: 'voiceless', manner: 'stop', place: 'glottal' },
  'tʃ': { voicing: 'voiceless', manner: 'affricate', place: 'postalveolar', custom: 'sibilant' },
  'dʒ': { voicing: 'voiced', manner: 'affricate', place: 'postalveolar', custom: 'sibilant' },
  s: { voicing: 'voiceless', manner: 'fricative', place: 'alveolar', custom: 'sibilant' },
  z: { voicing: 'voiced', manner: 'fricative', place: 'alveolar', custom: 'sibilant' },
  ʃ: { voicing: 'voiceless', manner: 'fricative', place: 'postalveolar', custom: 'sibilant' },
  ʒ: { voicing: 'voiced', manner: 'fricative', place: 'postalveolar', custom: 'sibilant' },
  f: { voicing: 'voiceless', manner: 'fricative', place: 'labiodental' },
  v: { voicing: 'voiced', manner: 'fricative', place: 'labiodental' },
  θ: { voicing: 'voiceless', manner: 'fricative', place: 'dental' },
  ð: { voicing: 'voiced', manner: 'fricative', place: 'dental' },
  x: { voicing: 'voiceless', manner: 'fricative', place: 'velar' },
  ɣ: { voicing: 'voiced', manner: 'fricative', place: 'velar' },
  ħ: { voicing: 'voiceless', manner: 'fricative', place: 'pharyngeal' },
  ʕ: { voicing: 'voiced', manner: 'fricative', place: 'pharyngeal' },
  h: { voicing: 'voiceless', manner: 'fricative', place: 'glottal' },
  m: { voicing: 'voiced', manner: 'nasal', place: 'bilabial' },
  ɱ: { voicing: 'voiced', manner: 'nasal', place: 'labiodental' },
  n: { voicing: 'voiced', manner: 'nasal', place: 'alveolar' },
  ɲ: { voicing: 'voiced', manner: 'nasal', place: 'palatal' },
  ŋ: { voicing: 'voiced', manner: 'nasal', place: 'velar' },
  ɾ: { voicing: 'voiced', manner: 'tap', place: 'alveolar' },
  r: { voicing: 'voiced', manner: 'trill', place: 'alveolar', custom: 'liquid' },
  ɹ: { voicing: 'voiced', manner: 'approximant', place: 'postalveolar', custom: 'liquid rhotic' },
  l: { voicing: 'voiced', manner: 'approximant', place: 'alveolar', custom: 'lateral liquid' },
  ɫ: { voicing: 'voiced', manner: 'approximant', place: 'velar', custom: 'lateral dark liquid' },
  w: { voicing: 'voiced', manner: 'approximant', place: 'bilabial', custom: 'glide' },
  j: { voicing: 'voiced', manner: 'approximant', place: 'palatal', custom: 'glide' },
  a: { voicing: 'voiced', manner: 'vowel', height: 'low', backness: 'central', roundness: 'unrounded' },
  'ɑː': { voicing: 'voiced', manner: 'vowel', height: 'low', backness: 'back', roundness: 'unrounded', custom: 'tense long' },
  æ: { voicing: 'voiced', manner: 'vowel', height: 'low', backness: 'front', roundness: 'unrounded', custom: 'lax' },
  e: { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'front', roundness: 'unrounded' },
  'eɪ': { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'front', roundness: 'unrounded', custom: 'diphthong tense' },
  ɛ: { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'front', roundness: 'unrounded', custom: 'lax' },
  i: { voicing: 'voiced', manner: 'vowel', height: 'high', backness: 'front', roundness: 'unrounded' },
  'iː': { voicing: 'voiced', manner: 'vowel', height: 'high', backness: 'front', roundness: 'unrounded', custom: 'tense long' },
  ɪ: { voicing: 'voiced', manner: 'vowel', height: 'high', backness: 'front', roundness: 'unrounded', custom: 'lax' },
  y: { voicing: 'voiced', manner: 'vowel', height: 'high', backness: 'front', roundness: 'rounded' },
  'yː': { voicing: 'voiced', manner: 'vowel', height: 'high', backness: 'front', roundness: 'rounded', custom: 'tense long' },
  ø: { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'front', roundness: 'rounded' },
  'øː': { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'front', roundness: 'rounded', custom: 'tense long' },
  œ: { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'front', roundness: 'rounded', custom: 'lax' },
  ɯ: { voicing: 'voiced', manner: 'vowel', height: 'high', backness: 'back', roundness: 'unrounded' },
  ɤ: { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'back', roundness: 'unrounded' },
  o: { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'back', roundness: 'rounded' },
  'oʊ': { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'back', roundness: 'rounded', custom: 'diphthong tense' },
  'ɔː': { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'back', roundness: 'rounded', custom: 'tense long' },
  u: { voicing: 'voiced', manner: 'vowel', height: 'high', backness: 'back', roundness: 'rounded' },
  'uː': { voicing: 'voiced', manner: 'vowel', height: 'high', backness: 'back', roundness: 'rounded', custom: 'tense long' },
  ʊ: { voicing: 'voiced', manner: 'vowel', height: 'high', backness: 'back', roundness: 'rounded', custom: 'lax' },
  ʌ: { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'central', roundness: 'unrounded', custom: 'lax' },
  ə: { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'central', roundness: 'unrounded', custom: 'reduced' },
  ɚ: { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'central', roundness: 'unrounded', custom: 'rhotic reduced' },
  'ɝː': { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'central', roundness: 'unrounded', custom: 'rhotic stressed' },
  bʰ: { voicing: 'voiced', manner: 'stop', place: 'bilabial', custom: 'aspirated' },
  dʰ: { voicing: 'voiced', manner: 'stop', place: 'alveolar', custom: 'aspirated' },
  gʰ: { voicing: 'voiced', manner: 'stop', place: 'velar', custom: 'aspirated' },
  ts: { voicing: 'voiceless', manner: 'affricate', place: 'alveolar', custom: 'sibilant' },
  dz: { voicing: 'voiced', manner: 'affricate', place: 'alveolar', custom: 'sibilant' },
  ɸ: { voicing: 'voiceless', manner: 'fricative', place: 'bilabial' },
  β: { voicing: 'voiced', manner: 'fricative', place: 'bilabial' },
  ç: { voicing: 'voiceless', manner: 'fricative', place: 'palatal' },
  'aɪ': { voicing: 'voiced', manner: 'vowel', height: 'low', backness: 'front', roundness: 'unrounded', custom: 'diphthong' },
  'aʊ': { voicing: 'voiced', manner: 'vowel', height: 'low', backness: 'back', roundness: 'rounded', custom: 'diphthong' },
  'ɔɪ': { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'back', roundness: 'rounded', custom: 'diphthong' },
  'eː': { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'front', roundness: 'unrounded', custom: 'tense long' },
  'oː': { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'back', roundness: 'rounded', custom: 'tense long' },
  'ʘ': { voicing: 'voiceless', manner: 'click', place: 'bilabial' },
  'ǀ': { voicing: 'voiceless', manner: 'click', place: 'dental' },
  'ǃ': { voicing: 'voiceless', manner: 'click', place: 'alveolar' },
  'ǂ': { voicing: 'voiceless', manner: 'click', place: 'palatal' },
  'ǁ': { voicing: 'voiceless', manner: 'click', place: 'alveolar', custom: 'lateral' },
  'ɓ': { voicing: 'voiced', manner: 'stop', place: 'bilabial', custom: 'implosive' },
  'ɗ': { voicing: 'voiced', manner: 'stop', place: 'alveolar', custom: 'implosive' },
  'ɠ': { voicing: 'voiced', manner: 'stop', place: 'velar', custom: 'implosive' },
  'pʼ': { voicing: 'voiceless', manner: 'stop', place: 'bilabial', custom: 'ejective' },
  'tʼ': { voicing: 'voiceless', manner: 'stop', place: 'alveolar', custom: 'ejective' },
  'kʼ': { voicing: 'voiceless', manner: 'stop', place: 'velar', custom: 'ejective' },
  'qʼ': { voicing: 'voiceless', manner: 'stop', place: 'uvular', custom: 'ejective' },
  'tsʼ': { voicing: 'voiceless', manner: 'affricate', place: 'alveolar', custom: 'ejective sibilant' },
  'tʃʼ': { voicing: 'voiceless', manner: 'affricate', place: 'postalveolar', custom: 'ejective sibilant' },
  'ʀ': { voicing: 'voiced', manner: 'trill', place: 'uvular', custom: 'liquid' },
  'ɬ': { voicing: 'voiceless', manner: 'fricative', place: 'alveolar', custom: 'lateral' },
  'ɮ': { voicing: 'voiced', manner: 'fricative', place: 'alveolar', custom: 'lateral' },
  'ʎ': { voicing: 'voiced', manner: 'approximant', place: 'palatal', custom: 'lateral liquid' },
  pf: { voicing: 'voiceless', manner: 'affricate', place: 'labiodental' },
  'tsʰ': { voicing: 'voiceless', manner: 'affricate', place: 'alveolar', custom: 'aspirated sibilant' },
  'tʂ': { voicing: 'voiceless', manner: 'affricate', place: 'retroflex', custom: 'sibilant' },
  'tʂʰ': { voicing: 'voiceless', manner: 'affricate', place: 'retroflex', custom: 'aspirated sibilant' },
  'tɕ': { voicing: 'voiceless', manner: 'affricate', place: 'alveolopalatal', custom: 'sibilant' },
  'tɕʰ': { voicing: 'voiceless', manner: 'affricate', place: 'alveolopalatal', custom: 'aspirated sibilant' },
  'dʑ': { voicing: 'voiced', manner: 'affricate', place: 'alveolopalatal', custom: 'sibilant' },
  'ʂ': { voicing: 'voiceless', manner: 'fricative', place: 'retroflex', custom: 'sibilant' },
  'ɕ': { voicing: 'voiceless', manner: 'fricative', place: 'alveolopalatal', custom: 'sibilant' },
  'ʑ': { voicing: 'voiced', manner: 'fricative', place: 'alveolopalatal', custom: 'sibilant' },
  'ɻ': { voicing: 'voiced', manner: 'approximant', place: 'retroflex', custom: 'liquid rhotic' },
  'ʁ': { voicing: 'voiced', manner: 'fricative', place: 'uvular' },
  c: { voicing: 'voiceless', manner: 'stop', place: 'palatal' },
  'ɟ': { voicing: 'voiced', manner: 'stop', place: 'palatal' },
  'tˤ': { voicing: 'voiceless', manner: 'stop', place: 'alveolar', custom: 'pharyngealized' },
  'sˤ': { voicing: 'voiceless', manner: 'fricative', place: 'alveolar', custom: 'sibilant pharyngealized' },
  'dʲ': { voicing: 'voiced', manner: 'stop', place: 'alveolar', custom: 'palatalized' },
  'tʲ': { voicing: 'voiceless', manner: 'stop', place: 'alveolar', custom: 'palatalized' },
  'nʲ': { voicing: 'voiced', manner: 'nasal', place: 'alveolar', custom: 'palatalized' },
  'lʲ': { voicing: 'voiced', manner: 'approximant', place: 'alveolar', custom: 'palatalized lateral' },
  'ɴ': { voicing: 'voiced', manner: 'nasal', place: 'uvular' },
  'ɨ': { voicing: 'voiced', manner: 'vowel', height: 'high', backness: 'central', roundness: 'unrounded' },
  'ɨː': { voicing: 'voiced', manner: 'vowel', height: 'high', backness: 'central', roundness: 'unrounded', custom: 'tense long' },
  'z̩': { voicing: 'voiced', manner: 'vowel', height: 'high', backness: 'central', roundness: 'unrounded', custom: 'apical' },
  'kʷ': { voicing: 'voiceless', manner: 'stop', place: 'velar', custom: 'labialized' },
  'gʷ': { voicing: 'voiced', manner: 'stop', place: 'velar', custom: 'labialized' },
  'gʷʰ': { voicing: 'voiced', manner: 'stop', place: 'velar', custom: 'aspirated labialized' },
  'h₁': { voicing: 'voiceless', manner: 'fricative', place: 'glottal', custom: 'laryngeal' },
  'h₂': { voicing: 'voiceless', manner: 'fricative', place: 'pharyngeal', custom: 'laryngeal' },
  'h₃': { voicing: 'voiced', manner: 'fricative', place: 'pharyngeal', custom: 'laryngeal labialized' },
  'aː': { voicing: 'voiced', manner: 'vowel', height: 'low', backness: 'central', roundness: 'unrounded', custom: 'tense long' },
  'æː': { voicing: 'voiced', manner: 'vowel', height: 'low', backness: 'front', roundness: 'unrounded', custom: 'tense long' },
  'ae̯': { voicing: 'voiced', manner: 'vowel', height: 'low', backness: 'front', roundness: 'unrounded', custom: 'diphthong' },
  'oe̯': { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'front', roundness: 'rounded', custom: 'diphthong' },
  'au̯': { voicing: 'voiced', manner: 'vowel', height: 'low', backness: 'back', roundness: 'rounded', custom: 'diphthong' },
  'ai̯': { voicing: 'voiced', manner: 'vowel', height: 'low', backness: 'front', roundness: 'unrounded', custom: 'diphthong' },
  'ei̯': { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'front', roundness: 'unrounded', custom: 'diphthong' },
  'oi̯': { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'back', roundness: 'rounded', custom: 'diphthong' },
  'eu̯': { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'front', roundness: 'rounded', custom: 'diphthong' },
  'æɑ': { voicing: 'voiced', manner: 'vowel', height: 'low', backness: 'front', roundness: 'unrounded', custom: 'diphthong' },
  'æɑː': { voicing: 'voiced', manner: 'vowel', height: 'low', backness: 'front', roundness: 'unrounded', custom: 'diphthong long' },
  eo: { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'front', roundness: 'rounded', custom: 'diphthong' },
  'eoː': { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'front', roundness: 'rounded', custom: 'diphthong long' },
  'p͈': { voicing: 'voiceless', manner: 'stop', place: 'bilabial', custom: 'tense' },
  't͈': { voicing: 'voiceless', manner: 'stop', place: 'alveolar', custom: 'tense' },
  'k͈': { voicing: 'voiceless', manner: 'stop', place: 'velar', custom: 'tense' },
  's͈': { voicing: 'voiceless', manner: 'fricative', place: 'alveolar', custom: 'tense sibilant' },
  'tɕ͈': { voicing: 'voiceless', manner: 'affricate', place: 'alveolopalatal', custom: 'tense sibilant' },
  'r̥': { voicing: 'voiceless', manner: 'trill', place: 'alveolar', custom: 'liquid' },
  'tɬ': { voicing: 'voiceless', manner: 'affricate', place: 'alveolar', custom: 'lateral' },
  'ʌ̃': { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'central', roundness: 'unrounded', custom: 'nasalized' },
  'ʌ̃ː': { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'central', roundness: 'unrounded', custom: 'nasalized long' },
  'ɢ': { voicing: 'voiced', manner: 'stop', place: 'uvular' },
  'tɬʰ': { voicing: 'voiceless', manner: 'affricate', place: 'alveolar', custom: 'aspirated lateral' },
  'tɬʼ': { voicing: 'voiceless', manner: 'affricate', place: 'alveolar', custom: 'ejective lateral' },
  'tʃʰ': { voicing: 'voiceless', manner: 'affricate', place: 'postalveolar', custom: 'aspirated sibilant' },
  'cʰ': { voicing: 'voiceless', manner: 'stop', place: 'palatal', custom: 'aspirated' },
  'ɵ': { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'central', roundness: 'rounded' },
  'ɵː': { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'central', roundness: 'rounded', custom: 'tense long' },
  'ʊː': { voicing: 'voiced', manner: 'vowel', height: 'high', backness: 'back', roundness: 'rounded', custom: 'lax long' },
  'ã': { voicing: 'voiced', manner: 'vowel', height: 'low', backness: 'central', roundness: 'unrounded', custom: 'nasalized' },
  'ãː': { voicing: 'voiced', manner: 'vowel', height: 'low', backness: 'central', roundness: 'unrounded', custom: 'nasalized long' },
  'ẽ': { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'front', roundness: 'unrounded', custom: 'nasalized' },
  'ẽː': { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'front', roundness: 'unrounded', custom: 'nasalized long' },
  'ĩ': { voicing: 'voiced', manner: 'vowel', height: 'high', backness: 'front', roundness: 'unrounded', custom: 'nasalized' },
  'ĩː': { voicing: 'voiced', manner: 'vowel', height: 'high', backness: 'front', roundness: 'unrounded', custom: 'nasalized long' },
  'õ': { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'back', roundness: 'rounded', custom: 'nasalized' },
  'õː': { voicing: 'voiced', manner: 'vowel', height: 'mid', backness: 'back', roundness: 'rounded', custom: 'nasalized long' },
};

export function createPhoneme(symbol: string, type: 'C' | 'V', overrides?: Partial<Phoneme>): Phoneme {
  const guessed = DEFAULT_IPA_FEATURES[symbol] ?? (type === 'V' ? { manner: 'vowel', voicing: 'voiced' } : {});
  return {
    symbol,
    type,
    weight: overrides?.weight ?? 1,
    allowOnset: overrides?.allowOnset ?? true,
    allowCoda: overrides?.allowCoda ?? true,
    features: {
      ...emptyFeatures(),
      ...guessed,
      ...(overrides?.features ?? {}),
    },
  };
}

export class Phonotactics {
  public readonly config: PhonotacticsConfig;
  public readonly allowedOnsets: Set<string>;
  public readonly allowedCodas: Set<string>;

  constructor(config: PhonotacticsConfig) {
    this.config = config;
    this.allowedOnsets = new Set(config.allowedOnsets);
    this.allowedCodas = new Set(config.allowedCodas);
  }

  public isValidOnset(cluster: string, segmentCount?: number): boolean {
    const clean = cluster.normalize('NFD').replace(SUPRASEGMENTAL_STRIP_RE, '').normalize('NFC');
    if (clean.length === 0) return true;
    const count = segmentCount ?? clean.length;
    if (this.allowedOnsets.has(clean)) return true;
    if (count > this.config.maxOnsetCluster) return false;
    if (count === 1 || clean.length === 1) return true;
    return this.allowedOnsets.size === 0 || this.allowedOnsets.has(clean);
  }

  public isValidCoda(cluster: string, segmentCount?: number): boolean {
    const clean = cluster.normalize('NFD').replace(SUPRASEGMENTAL_STRIP_RE, '').normalize('NFC');
    if (clean.length === 0) return true;
    const count = segmentCount ?? clean.length;
    if (this.allowedCodas.has(clean)) return true;
    if (count > this.config.maxCodaCluster) return false;
    if (count === 1 || clean.length === 1) return true;
    return this.allowedCodas.size === 0 || this.allowedCodas.has(clean);
  }
}

export function isVowelSymbol(p: string, inventory: readonly Phoneme[] = []): boolean {
  if (!p) return false;
  const clean = stripSuprasegmentals(p);
  if (inventory.length > 0) {
    const found = inventory.find((ph) => stripSuprasegmentals(ph.symbol) === clean);
    if (found) return found.type === 'V';
  }
  const baseVowels = 'aeiouɑɔɛɪʊyøœæəɨʌɒɐɯɤɚɵ';
  return baseVowels.includes(clean[0] ?? '') || baseVowels.includes(clean);
}

export class Syllabifier {
  private readonly vowelSet: Set<string>;
  private readonly tactics?: Phonotactics;

  constructor(vowels: readonly Phoneme[] = [], tactics?: Phonotactics) {
    this.vowelSet = new Set([
      ...'aeiouɑɔɛɪʊyøœæəɨʌɒɐɯɤɚɵ',
      ...vowels.map((v) => stripSuprasegmentals(v.symbol)),
    ]);
    this.tactics = tactics;
  }

  public isVowel(p: string): boolean {
    if (!p) return false;
    const clean = stripSuprasegmentals(p);
    return this.vowelSet.has(clean) || (clean.length > 0 && this.vowelSet.has(clean[0]));
  }

  public split(phones: readonly string[]): Syllable[] {
    if (phones.length === 0) return [];

    const vowelIndices: number[] = [];
    for (let i = 0; i < phones.length; i++) {
      if (this.isVowel(phones[i])) vowelIndices.push(i);
    }

    if (vowelIndices.length === 0) {
      return [{ onset: [...phones], nucleus: [], coda: [] }];
    }

    // Multi-consonant Maximal Onset Principle guided by Phonotactics
    const boundaries = new Array<number>(vowelIndices.length + 1);
    boundaries[0] = 0;
    boundaries[vowelIndices.length] = phones.length;

    const maxOnset = this.tactics ? Math.max(0, this.tactics.config.maxOnsetCluster) : 2;

    for (let k = 0; k < vowelIndices.length - 1; k++) {
      const v1 = vowelIndices[k];
      const v2 = vowelIndices[k + 1];
      const clusterLen = v2 - v1 - 1;
      if (clusterLen <= 0) {
        boundaries[k + 1] = v2;
        continue;
      }

      let bestSplit = v2;
      for (let split = Math.max(v1 + 1, v2 - maxOnset); split <= v2; split++) {
        const onsetPhones = phones.slice(split, v2);
        const codaPhones = phones.slice(v1 + 1, split);
        const onsetSlice = onsetPhones.map((p) => p.normalize('NFD').replace(SUPRASEGMENTAL_STRIP_RE, '').normalize('NFC')).join('');
        const codaSlice = codaPhones.map((p) => p.normalize('NFD').replace(SUPRASEGMENTAL_STRIP_RE, '').normalize('NFC')).join('');
        const onsetOk = !this.tactics || this.tactics.isValidOnset(onsetSlice, onsetPhones.length);
        const codaOk = !this.tactics || this.tactics.isValidCoda(codaSlice, codaPhones.length);
        if (onsetOk && codaOk) {
          bestSplit = split;
          break;
        }
      }

      if (bestSplit === v2 && clusterLen >= 1 && maxOnset >= 1) {
        bestSplit = v2 - 1;
      }
      boundaries[k + 1] = bestSplit;
    }

    const syllables: Syllable[] = [];
    for (let s = 0; s < vowelIndices.length; s++) {
      syllables.push({
        onset: phones.slice(boundaries[s], vowelIndices[s]),
        nucleus: [phones[vowelIndices[s]]],
        coda: phones.slice(vowelIndices[s] + 1, boundaries[s + 1]),
      });
    }
    return syllables;
  }
}

export function resolveStressSyllableIndex(
  syllableCount: number,
  pattern: StressPattern,
  syllables?: readonly Syllable[]
): number {
  if (syllableCount <= 0 || pattern === 'None') return -1;
  if (pattern === 'Lexical' && syllables) {
    const marked = syllables.findIndex(
      (s) =>
        s.onset.some(hasStressMark) ||
        s.nucleus.some(hasStressMark) ||
        s.coda.some(hasStressMark)
    );
    if (marked >= 0) return marked;
    return -1;
  }
  if (pattern === 'Initial') return 0;
  if (pattern === 'Final') return syllableCount - 1;
  if (pattern === 'Penultimate') return syllableCount >= 2 ? syllableCount - 2 : 0;
  return -1;
}

function getEffectiveFeatures(symbol: string, inventory: readonly Phoneme[]): { phoneme?: Phoneme; features: PhonologicalFeatures } | null {
  const cleanStress = stripStressMark(symbol);
  const cleanBase = stripSuprasegmentals(symbol);
  const phoneme =
    inventory.find((p) => stripStressMark(p.symbol) === cleanStress) ??
    inventory.find((p) => stripSuprasegmentals(p.symbol) === cleanBase);
  if (phoneme) return { phoneme, features: phoneme.features };
  const def = DEFAULT_IPA_FEATURES[cleanBase] ?? DEFAULT_IPA_FEATURES[cleanStress];
  if (def) {
    return {
      features: {
        ...emptyFeatures(),
        ...def,
      },
    };
  }
  return null;
}

function isToneContextSelector(expected: string): boolean {
  const trimmed = expected.trim();
  if (!trimmed.startsWith('[') || !trimmed.endsWith(']')) return false;
  const inner = trimmed.slice(1, -1).toLowerCase();
  return (
    inner.includes('tone') ||
    inner.includes('high-tone') ||
    inner.includes('mid-tone') ||
    inner.includes('low-tone')
  );
}

function matchesSingleFeatureClause(
  symbol: string,
  clause: string,
  inventory: readonly Phoneme[],
  stressedSet?: ReadonlySet<number>,
  phoneIndex?: number,
  lexClass?: string
): boolean {
  const cond = clause.trim();
  if (!cond) return true;
  const clean = stripSuprasegmentals(symbol);

  if (cond.startsWith('+') || cond.startsWith('-')) {
    const positive = cond.startsWith('+');
    const name = cond.slice(1).toLowerCase();

    if (name.startsWith('class=')) {
      const targetCls = name.slice('class='.length).trim();
      const actualCls = (lexClass ?? '').trim().toLowerCase();
      return positive ? actualCls === targetCls : actualCls !== targetCls;
    }

    if (name === 'stress' || name === 'stressed') {
      if (!stressedSet || phoneIndex === undefined) return !positive;
      const isStressed = stressedSet.has(phoneIndex);
      return positive ? isStressed : !isStressed;
    }

    if (name === 'high-tone' || name === 'h-tone') {
      const t = extractTone(symbol).toUpperCase();
      return positive ? t === 'H' : t !== 'H';
    }
    if (name === 'mid-tone' || name === 'm-tone') {
      const t = extractTone(symbol).toUpperCase();
      return positive ? t === 'M' : t !== 'M';
    }
    if (name === 'low-tone' || name === 'l-tone') {
      const t = extractTone(symbol).toUpperCase();
      return positive ? t === 'L' : t !== 'L';
    }

    if (!clean) return false;
    const resolved = getEffectiveFeatures(symbol, inventory);
    if (!resolved) return false;
    const feat = resolved.features;
    const isVowel = resolved.phoneme ? resolved.phoneme.type === 'V' : feat.manner === 'vowel';

    if (name === 'voice' || name === 'voicing' || name === 'voiced') {
      const v = feat.voicing.toLowerCase();
      return positive ? v === 'voiced' : v === 'voiceless';
    }
    if (name === 'round' || name === 'rounded') {
      const r = feat.roundness.toLowerCase();
      return positive ? r === 'rounded' : r === 'unrounded';
    }
    if (name === 'sibilant') {
      const isSib =
        ['s', 'z', 'ʃ', 'ʒ', 'tʃ', 'dʒ'].includes(clean) ||
        feat.custom.toLowerCase().includes('sibilant');
      return positive ? isSib : !isSib;
    }
    if (name === 'sonorant') {
      const isSon =
        ['nasal', 'approximant', 'trill', 'tap', 'lateral', 'vowel'].includes(feat.manner.toLowerCase()) ||
        isVowel;
      return positive ? isSon : !isSon;
    }
    const allMeta = `${feat.manner} ${feat.place} ${feat.height} ${feat.backness} ${feat.custom}`.toLowerCase();
    return positive ? allMeta.includes(name) : !allMeta.includes(name);
  }

  if (cond.includes('=')) {
    const [rawKey, rawVal] = cond.split('=', 2);
    const key = rawKey.trim().toLowerCase();
    const val = rawVal.trim().toLowerCase();

    if (key === 'class') {
      return (lexClass ?? '').trim().toLowerCase() === val;
    }
    if (key === 'tone') {
      if (!symbol) return false;
      const tNorm = extractTone(symbol).toLowerCase();
      const tRaw = extractToneRaw(symbol).toLowerCase();
      if (!tNorm && !tRaw) return val === 'none' || val === '∅';
      return tNorm === val || tRaw === val;
    }

    if (!clean) return false;
    const resolved = getEffectiveFeatures(symbol, inventory);
    if (!resolved) return false;
    const feat = resolved.features;
    const featVal =
      key === 'voicing'
        ? feat.voicing
        : key === 'manner'
          ? feat.manner
          : key === 'place'
            ? feat.place
            : key === 'height'
              ? feat.height
              : key === 'backness'
                ? feat.backness
                : key === 'roundness'
                  ? feat.roundness
                  : feat.custom;
    return featVal.toLowerCase().includes(val);
  }

  return true;
}

function matchesCondition(
  symbol: string,
  condition: string | undefined,
  inventory: readonly Phoneme[],
  stressedSet?: ReadonlySet<number>,
  phoneIndex?: number,
  lexClass?: string
): boolean {
  if (!condition || !condition.trim()) return true;
  let cond = condition.trim();
  if (cond.startsWith('[') && cond.endsWith(']')) {
    cond = cond.slice(1, -1).trim();
  }
  if (!cond) return true;

  const clauses = cond.split(',').map((c) => c.trim()).filter(Boolean);
  return clauses.every((cl) => matchesSingleFeatureClause(symbol, cl, inventory, stressedSet, phoneIndex, lexClass));
}

function matchesPhoneOrClass(
  actual: string | null,
  expected: string,
  inventory: readonly Phoneme[],
  stressedSet?: ReadonlySet<number>,
  actualIndex?: number
): boolean {
  if (!expected) return true;
  if (expected === '#') return actual === null;
  if (actual === null) return false;
  const cleanStress = stripStressMark(actual);
  const cleanBase = stripSuprasegmentals(actual);

  if (expected === 'V') {
    return isVowelSymbol(actual, inventory);
  }
  if (expected === 'C') {
    return !isVowelSymbol(actual, inventory);
  }
  if (expected.startsWith('[') && expected.endsWith(']')) {
    return matchesCondition(actual, expected, inventory, stressedSet, actualIndex);
  }
  if (expected.startsWith('ˈ')) return actual === expected;
  if (CHAO_TONE_SINGLE_RE.test(expected) || TONE_COMBINING_RE.test(expected.normalize('NFD'))) {
    return cleanStress === expected;
  }
  return cleanBase === expected || cleanStress === expected;
}

function computeSyllableBoundarySets(
  phones: readonly string[],
  inventory: readonly Phoneme[],
  syllabifier?: Syllabifier
): { starts: Set<number>; ends: Set<number> } {
  const starts = new Set<number>();
  const ends = new Set<number>();
  const syls = (syllabifier ?? new Syllabifier(inventory.filter((p) => p.type === 'V'))).split(phones);
  let offset = 0;
  for (const s of syls) {
    const len = s.onset.length + s.nucleus.length + s.coda.length;
    if (len > 0) {
      starts.add(offset);
      ends.add(offset + len - 1);
    }
    offset += len;
  }
  return { starts, ends };
}

function findAdjacentTbuIndex(
  phones: readonly string[],
  startIdx: number,
  step: -1 | 1,
  inventory: readonly Phoneme[]
): number {
  for (let i = startIdx; i >= 0 && i < phones.length; i += step) {
    if (extractTone(phones[i]) || isVowelSymbol(phones[i], inventory)) {
      return i;
    }
  }
  return -1;
}

function contextMatch(
  phones: readonly string[],
  pos: number,
  prevTarget: string,
  nextTarget: string,
  spanLen: number,
  inventory: readonly Phoneme[],
  stressedSet?: ReadonlySet<number>,
  sylBounds?: { starts: Set<number>; ends: Set<number> }
): boolean {
  let prevOk: boolean;
  if (prevTarget === '$' || prevTarget === '.') {
    prevOk = Boolean(sylBounds?.starts.has(pos));
  } else if (prevTarget && isToneContextSelector(prevTarget)) {
    const tbuIdx = findAdjacentTbuIndex(phones, pos - 1, -1, inventory);
    const prevPhone = tbuIdx >= 0 ? phones[tbuIdx] : null;
    prevOk = matchesPhoneOrClass(prevPhone, prevTarget, inventory, stressedSet, tbuIdx);
  } else {
    const prevPhone = pos > 0 ? phones[pos - 1] : null;
    prevOk = matchesPhoneOrClass(prevPhone, prevTarget, inventory, stressedSet, pos - 1);
  }

  const afterIdx = pos + spanLen;
  let nextOk: boolean;
  if (nextTarget === '$' || nextTarget === '.') {
    nextOk = Boolean(sylBounds?.ends.has(pos + spanLen - 1));
  } else if (nextTarget && isToneContextSelector(nextTarget)) {
    const tbuIdx = findAdjacentTbuIndex(phones, afterIdx, 1, inventory);
    const nextPhone = tbuIdx >= 0 ? phones[tbuIdx] : null;
    nextOk = matchesPhoneOrClass(nextPhone, nextTarget, inventory, stressedSet, tbuIdx);
  } else {
    const nextPhone = afterIdx < phones.length ? phones[afterIdx] : null;
    nextOk = matchesPhoneOrClass(nextPhone, nextTarget, inventory, stressedSet, afterIdx);
  }
  return prevOk && nextOk;
}

const NASAL_PLACE_FALLBACK: Record<string, string> = {
  bilabial: 'm',
  labiodental: 'ɱ',
  dental: 'n',
  alveolar: 'n',
  postalveolar: 'ɲ',
  palatal: 'ɲ',
  velar: 'ŋ',
};

function resolveAlphaPlaceReplacement(
  targetPhone: string,
  phones: readonly string[],
  pos: number,
  prevTarget: string,
  nextTarget: string,
  inventory: readonly Phoneme[]
): string {
  let condPhone: string | null = null;
  if (nextTarget && nextTarget !== '#' && nextTarget !== '$' && nextTarget !== '.' && pos + 1 < phones.length) {
    condPhone = phones[pos + 1];
  } else if (prevTarget && prevTarget !== '#' && prevTarget !== '$' && prevTarget !== '.' && pos > 0) {
    condPhone = phones[pos - 1];
  }
  if (!condPhone) return targetPhone;

  const condFeat = getEffectiveFeatures(condPhone, inventory)?.features;
  const targetPlace = condFeat?.place.trim().toLowerCase() ?? '';
  if (!targetPlace) return targetPhone;

  const cleanTarget = stripStressMark(targetPhone);
  const srcFeat = getEffectiveFeatures(cleanTarget, inventory)?.features;
  const srcManner = srcFeat?.manner.toLowerCase() ?? '';
  const srcVoicing = srcFeat?.voicing.toLowerCase() ?? '';

  const exactInvMatch = inventory.find(
    (p) =>
      p.type === 'C' &&
      p.features.place.toLowerCase() === targetPlace &&
      (!srcManner || p.features.manner.toLowerCase() === srcManner) &&
      (!srcVoicing || p.features.voicing.toLowerCase() === srcVoicing)
  );
  if (exactInvMatch) {
    return hasStressMark(targetPhone) && !hasStressMark(exactInvMatch.symbol)
      ? `ˈ${exactInvMatch.symbol}`
      : exactInvMatch.symbol;
  }

  if (srcManner === 'nasal' || ['m', 'ɱ', 'n', 'ɲ', 'ŋ'].includes(cleanTarget)) {
    const mapped = NASAL_PLACE_FALLBACK[targetPlace] ?? cleanTarget;
    return hasStressMark(targetPhone) ? `ˈ${mapped}` : mapped;
  }

  for (const [sym, def] of Object.entries(DEFAULT_IPA_FEATURES)) {
    if (
      (def.place ?? '').toLowerCase() === targetPlace &&
      (!srcManner || (def.manner ?? '').toLowerCase() === srcManner) &&
      (!srcVoicing || (def.voicing ?? '').toLowerCase() === srcVoicing)
    ) {
      return hasStressMark(targetPhone) ? `ˈ${sym}` : sym;
    }
  }
  return targetPhone;
}

function resolveAlphaHarmonyReplacement(
  targetPhone: string,
  phones: readonly string[],
  pos: number,
  prevTarget: string,
  nextTarget: string,
  matchBack: boolean,
  matchRound: boolean,
  inventory: readonly Phoneme[]
): string {
  // Progressive harmony (left-to-right) unless rule specifies only rightward context
  const regressiveOnly =
    !prevTarget &&
    Boolean(nextTarget && nextTarget !== '#' && nextTarget !== '$' && nextTarget !== '.');

  let triggerPhone: string | null = null;
  if (regressiveOnly) {
    for (let j = pos + 1; j < phones.length; j++) {
      if (isVowelSymbol(phones[j], inventory)) {
        triggerPhone = phones[j];
        break;
      }
    }
  } else {
    for (let j = pos - 1; j >= 0; j--) {
      if (isVowelSymbol(phones[j], inventory)) {
        triggerPhone = phones[j];
        break;
      }
    }
    if (!triggerPhone) {
      for (let j = pos + 1; j < phones.length; j++) {
        if (isVowelSymbol(phones[j], inventory)) {
          triggerPhone = phones[j];
          break;
        }
      }
    }
  }
  if (!triggerPhone) return targetPhone;

  const triggerFeat = getEffectiveFeatures(triggerPhone, inventory)?.features;
  const srcFeat = getEffectiveFeatures(targetPhone, inventory)?.features;
  if (!triggerFeat || !srcFeat) return targetPhone;

  const rawTriggerBack = triggerFeat.backness.trim().toLowerCase();
  const triggerBack = rawTriggerBack === 'central' ? 'back' : rawTriggerBack;
  const triggerRound = triggerFeat.roundness.trim().toLowerCase();

  const srcHeight = srcFeat.height.trim().toLowerCase();
  const srcBackRaw = srcFeat.backness.trim().toLowerCase();
  const srcBack = srcBackRaw === 'central' ? 'back' : srcBackRaw;
  const srcRound = srcFeat.roundness.trim().toLowerCase();

  const desiredBack = matchBack && triggerBack ? triggerBack : srcBack;
  const desiredRound = matchRound && triggerRound ? triggerRound : srcRound;

  const matchesHarmony = (f: Partial<PhonologicalFeatures>, allowLowBackFallback: boolean): boolean => {
    const h = (f.height ?? '').toLowerCase();
    const bRaw = (f.backness ?? '').toLowerCase();
    const b = bRaw === 'central' && allowLowBackFallback ? 'back' : bRaw;
    const r = (f.roundness ?? '').toLowerCase();
    const backOk = !desiredBack || b === desiredBack || (desiredBack === 'back' && bRaw === 'central' && allowLowBackFallback);
    const roundOk = !desiredRound || r === desiredRound;
    if (allowLowBackFallback && (srcHeight === 'mid' || srcHeight === 'low') && desiredRound === 'unrounded') {
      return (h === 'mid' || h === 'low') && backOk && roundOk;
    }
    return (!srcHeight || h === srcHeight) && backOk && roundOk;
  };

  const reapplyProsody = (sym: string): string => {
    const cleanNew = stripSuprasegmentals(sym);
    const stress = hasStressMark(targetPhone) ? 'ˈ' : '';
    const toneRaw = extractToneRaw(targetPhone);
    return `${stress}${cleanNew}${toneRaw}`;
  };

  // Preserve current segment if it already satisfies desired harmony
  if (matchesHarmony(srcFeat, true)) {
    return targetPhone;
  }

  // 1) Search active vowel inventory for exact height+back+round match
  const invExact = inventory.find((p) => p.type === 'V' && matchesHarmony(p.features, false));
  if (invExact) return reapplyProsody(invExact.symbol);

  // 2) Search active vowel inventory allowing mid/low unrounded pairing (e.g. Turkish e <-> a)
  const invHarmonic = inventory.find((p) => p.type === 'V' && matchesHarmony(p.features, true));
  if (invHarmonic) return reapplyProsody(invHarmonic.symbol);

  // 3) Fallback to DEFAULT_IPA_FEATURES (exact first, then non-high Turkish e/a pair)
  if ((srcHeight === 'mid' || srcHeight === 'low') && desiredBack === 'back' && desiredRound === 'unrounded') {
    const hasGammaInInv = inventory.some((p) => stripSuprasegmentals(p.symbol) === 'ɤ');
    if (!hasGammaInInv) return reapplyProsody('a');
  }
  if ((srcHeight === 'mid' || srcHeight === 'low') && desiredBack === 'front' && desiredRound === 'unrounded') {
    const hasEInInv = inventory.some((p) => stripSuprasegmentals(p.symbol) === 'e');
    if (hasEInInv || inventory.length === 0) return reapplyProsody('e');
  }

  for (const [sym, def] of Object.entries(DEFAULT_IPA_FEATURES)) {
    if (def.manner === 'vowel' && matchesHarmony(def, false)) {
      return reapplyProsody(sym);
    }
  }
  for (const [sym, def] of Object.entries(DEFAULT_IPA_FEATURES)) {
    if (def.manner === 'vowel' && matchesHarmony(def, true)) {
      return reapplyProsody(sym);
    }
  }
  return targetPhone;
}

export function applyRuleSpec(
  spec: RuleSpec,
  phones: readonly string[],
  inventory: readonly Phoneme[],
  stressedSet?: ReadonlySet<number>,
  syllabifier?: Syllabifier
): string[] {
  if (!spec.enabled) return [...phones];

  const target = spec.target.trim();
  const replacement = spec.replacement.trim();
  const prevTarget = spec.prevPhone?.trim() || '';
  const nextTarget = spec.nextPhone?.trim() || '';
  const needsBounds =
    prevTarget === '$' || prevTarget === '.' || nextTarget === '$' || nextTarget === '.';
  const sylBounds = needsBounds ? computeSyllableBoundarySets(phones, inventory, syllabifier) : undefined;

  // Epenthesis: target is ∅ or empty -> insert replacement between prev and next
  if (target === '∅' || target === '') {
    if (!replacement || replacement === '∅') return [...phones];
    const repPhones = replacement.split(/\s+/).filter(Boolean);
    const out: string[] = [];
    for (let i = 0; i <= phones.length; i++) {
      const prevPhone = i > 0 ? phones[i - 1] : null;
      const nextPhone = i < phones.length ? phones[i] : null;
      const prevOk =
        prevTarget === '$' || prevTarget === '.'
          ? Boolean(sylBounds?.starts.has(i))
          : matchesPhoneOrClass(prevPhone, prevTarget, inventory, stressedSet, i - 1);
      const nextOk =
        nextTarget === '$' || nextTarget === '.'
          ? Boolean(sylBounds?.ends.has(i - 1))
          : matchesPhoneOrClass(nextPhone, nextTarget, inventory, stressedSet, i);
      if ((prevTarget || nextTarget) && prevOk && nextOk) {
        out.push(...repPhones);
      }
      if (i < phones.length) out.push(phones[i]);
    }
    return out;
  }

  const lowerRep = replacement.toLowerCase();
  const isAlphaPlace =
    replacement === '[αplace]' || lowerRep === '[alpha-place]';
  const isAlphaBack =
    lowerRep.includes('αback') || lowerRep.includes('alpha-back');
  const isAlphaRound =
    lowerRep.includes('αround') || lowerRep.includes('alpha-round');
  const toneMatch = replacement.match(/^\[tone\s*=\s*([^\]]+)\]$/i);

  const output: string[] = [];
  const repPhones =
    replacement === '∅' || replacement === '' ? [] : replacement.split(/\s+/).filter(Boolean);
  let carryStress = false;

  for (let i = 0; i < phones.length; i++) {
    const phone = phones[i];
    const targetHit = matchesPhoneOrClass(phone, target, inventory, stressedSet, i);
    const applyStress = (seg: string) => {
      if (!carryStress) return seg;
      carryStress = false;
      return hasStressMark(seg) ? seg : `ˈ${seg}`;
    };

    if (
      targetHit &&
      contextMatch(phones, i, prevTarget, nextTarget, 1, inventory, stressedSet, sylBounds) &&
      matchesCondition(phone, spec.condition, inventory, stressedSet, i)
    ) {
      if (isAlphaPlace) {
        output.push(applyStress(resolveAlphaPlaceReplacement(phone, phones, i, prevTarget, nextTarget, inventory)));
      } else if (isAlphaBack || isAlphaRound) {
        output.push(
          applyStress(
            resolveAlphaHarmonyReplacement(
              phone,
              phones,
              i,
              prevTarget,
              nextTarget,
              isAlphaBack,
              isAlphaRound,
              inventory
            )
          )
        );
      } else if (toneMatch) {
        output.push(applyStress(applyToneToPhone(phone, toneMatch[1])));
      } else if (repPhones.length === 0) {
        if (hasStressMark(phone) && !target.startsWith('ˈ')) {
          carryStress = true;
        }
      } else if (repPhones.length > 0 && hasStressMark(phone) && !target.startsWith('ˈ') && !hasStressMark(repPhones[0])) {
        carryStress = false;
        output.push(`ˈ${repPhones[0]}`, ...repPhones.slice(1));
      } else {
        output.push(applyStress(repPhones[0]), ...repPhones.slice(1));
      }
    } else {
      output.push(applyStress(phone));
    }
  }
  return output;
}

export function formatRuleSpec(spec: RuleSpec): string {
  const target = spec.target.trim() || '∅';
  const repl = spec.replacement.trim() || '∅';
  const prev = spec.prevPhone?.trim() ? spec.prevPhone.trim() : '_';
  const next = spec.nextPhone?.trim() ? spec.nextPhone.trim() : '_';
  const cond = spec.condition?.trim() ? ` ${spec.condition.trim()}` : '';
  return `${spec.name}: ${target}→${repl} / ${prev} __ ${next}${cond}`;
}

export interface PluginPhonoRule {
  id: string;
  name: string;
  description: string;
  apply: (phones: readonly string[], inventory: readonly Phoneme[], stressedSet?: ReadonlySet<number>) => string[];
}

export class Phonology {
  public readonly phonemes: Phoneme[];
  public readonly tactics: Phonotactics;
  public readonly syllabifier: Syllabifier;
  public readonly rules: RuleSpec[];
  public readonly stressPattern: StressPattern;
  public readonly pluginRules: PluginPhonoRule[];

  constructor(
    phonemes: Phoneme[],
    tactics: Phonotactics,
    rules: RuleSpec[] = [],
    stressPattern: StressPattern = 'None',
    pluginRules: PluginPhonoRule[] = []
  ) {
    this.phonemes = phonemes;
    this.tactics = tactics;
    this.syllabifier = new Syllabifier(phonemes.filter((p) => p.type === 'V'), tactics);
    this.rules = rules;
    this.stressPattern = stressPattern;
    this.pluginRules = pluginRules;
  }

  public surface(morphemes: readonly MorphemeToken[]): string {
    return this.derive(morphemes).finalSurface;
  }

  private computeStressedPhoneIndices(phones: readonly string[]): Set<number> {
    const stressed = new Set<number>();
    const hasExplicitMark = phones.some(hasStressMark);
    if ((this.stressPattern === 'None' && !hasExplicitMark) || phones.length === 0) {
      return stressed;
    }
    const syls = this.syllabifier.split(phones);
    const effectivePattern: StressPattern =
      hasExplicitMark && this.stressPattern === 'None' ? 'Lexical' : this.stressPattern;
    const targetIdx = resolveStressSyllableIndex(syls.length, effectivePattern, syls);
    if (targetIdx < 0) return stressed;

    let offset = 0;
    for (let i = 0; i < syls.length; i++) {
      const s = syls[i];
      const nucStart = offset + s.onset.length;
      if (i === targetIdx) {
        for (let k = offset; k < offset + s.onset.length + s.nucleus.length + s.coda.length; k++) {
          stressed.add(k);
        }
        if (s.nucleus.length > 0) stressed.add(nucStart);
        break;
      }
      offset += s.onset.length + s.nucleus.length + s.coda.length;
    }
    return stressed;
  }

  public derive(morphemes: readonly MorphemeToken[]): {
    finalSurface: string;
    surfacePhones: string[];
    syllables: Syllable[];
    stressIndex: number;
    steps: DerivationStep[];
    phonotacticIssues: string[];
  } {
    const underlying = morphemes.flatMap((m) => m.underlyingPhones);
    const steps: DerivationStep[] = [{ label: 'UR', value: underlying.join(' ') }];

    let current = [...underlying];
    let stressedIndices = this.computeStressedPhoneIndices(current);

    for (const rule of this.rules) {
      current = applyRuleSpec(rule, current, this.phonemes, stressedIndices, this.syllabifier);
      stressedIndices = this.computeStressedPhoneIndices(current);
      steps.push({ label: rule.name + (rule.enabled ? '' : ' (disabled)'), value: current.join(' ') });
    }

    for (const pRule of this.pluginRules) {
      current = pRule.apply(current, this.phonemes, stressedIndices);
      stressedIndices = this.computeStressedPhoneIndices(current);
      steps.push({ label: `[Plugin] ${pRule.name}`, value: current.join(' ') });
    }

    const syllables = this.syllabifier.split(current);
    const hasExplicitMark = current.some(hasStressMark);
    const effectivePattern: StressPattern =
      hasExplicitMark && this.stressPattern === 'None' ? 'Lexical' : this.stressPattern;
    const stressIndex = resolveStressSyllableIndex(syllables.length, effectivePattern, syllables);
    const issues = this.checkPhonotactics(current, syllables);
    if (issues.length > 0) {
      steps.push({ label: 'Phonotactics', value: issues.join('; ') });
    }

    return {
      finalSurface: current.join(''),
      surfacePhones: current,
      syllables,
      stressIndex,
      steps,
      phonotacticIssues: issues,
    };
  }

  public checkPhonotactics(phones: readonly string[], syllables?: Syllable[]): string[] {
    const issues: string[] = [];
    const wordStr = phones.join('');

    for (const pat of this.tactics.config.forbiddenPatterns) {
      try {
        if (pat.trim() && new RegExp(pat).test(wordStr)) {
          issues.push(`Forbidden pattern /${pat}/ matched in "${wordStr}"`);
        }
      } catch {
        // invalid regex flagged by central validator
      }
    }

    const syls = syllables ?? this.syllabifier.split(phones);
    syls.forEach((syl, idx) => {
      const onset = syl.onset.map((p) => p.normalize('NFD').replace(SUPRASEGMENTAL_STRIP_RE, '').normalize('NFC')).join('');
      const coda = syl.coda.map((p) => p.normalize('NFD').replace(SUPRASEGMENTAL_STRIP_RE, '').normalize('NFC')).join('');
      if (onset && !this.tactics.isValidOnset(onset, syl.onset.length)) {
        issues.push(`Illegal onset "${onset}" in syllable ${idx + 1}`);
      }
      if (coda && !this.tactics.isValidCoda(coda, syl.coda.length)) {
        issues.push(`Illegal coda "${coda}" in syllable ${idx + 1}`);
      }
    });

    return issues;
  }
}

export class InMemoryLexicon {
  private dict = new Map<string, Lexeme>();

  constructor(initial: Lexeme[]) {
    this.replaceAll(initial);
  }

  public resolveExact(lemmaId: string): Lexeme | undefined {
    return this.dict.get(lemmaId);
  }

  public resolve(lemmaId: string): Lexeme {
    const found = this.dict.get(lemmaId);
    if (found) return found;
    return { lemma: lemmaId, pos: 'V', rootPhones: { UR: lemmaId.split('').join(' ') } };
  }

  public getAll(): Lexeme[] {
    return Array.from(this.dict.values());
  }

  public replaceAll(lexemes: readonly Lexeme[]): void {
    this.dict.clear();
    for (const lexeme of lexemes) {
      this.dict.set(lexeme.lemma, lexeme);
    }
  }
}

export class SyntaxNode {
  public pos: string;
  public lemmaId: string;
  public features: FeatBundle;
  public children: SyntaxNode[];

  constructor(
    pos = 'N',
    lemmaId = '',
    features: FeatBundle = new FeatBundle([]),
    children: SyntaxNode[] = []
  ) {
    this.pos = pos;
    this.lemmaId = lemmaId;
    this.features = features;
    this.children = children;
  }

  public inOrder(): SyntaxNode[] {
    if (
      this.children.length > 0 ||
      this.pos === 'CLAUSE' ||
      this.pos === 'NP' ||
      this.pos === 'VP' ||
      this.pos === 'PP' ||
      this.pos === 'CP'
    ) {
      return this.children.flatMap((c) => c.inOrder());
    }
    return [this];
  }
}

export class SyntaxTree {
  public readonly root: SyntaxNode;

  constructor(root: SyntaxNode) {
    this.root = root;
  }

  public linearize(): SyntaxNode[] {
    return this.root.inOrder();
  }
}

export const DEFAULT_SYNTAX_CONFIG: SyntaxConfig = {
  alignment: 'NomAcc',
  splitErgativity: 'None',
  adjectiveOrder: 'BeforeNoun',
  determinerOrder: 'BeforeNoun',
  adpositionType: 'Preposition',
  questionStrategy: 'Inversion',
  proDrop: false,
  polypersonalAgreement: false,
  allowNounIncorporation: false,
  allowEmbeddedClauses: false,
  allowRelativeClauses: false,
  allowPassive: false,
  maxClauseDepth: 1,
  customRules: [],
};

export function normalizeSyntaxConfig(raw?: Partial<SyntaxConfig>): SyntaxConfig {
  const splitMode: SplitErgativityMode =
    raw?.splitErgativity === 'AspectTense' || raw?.splitErgativity === 'PersonHierarchy'
      ? raw.splitErgativity
      : 'None';
  return {
    ...DEFAULT_SYNTAX_CONFIG,
    ...(raw ?? {}),
    splitErgativity: splitMode,
    allowNounIncorporation: Boolean(raw?.allowNounIncorporation ?? DEFAULT_SYNTAX_CONFIG.allowNounIncorporation),
    maxClauseDepth: Math.max(0, Math.min(3, raw?.maxClauseDepth ?? DEFAULT_SYNTAX_CONFIG.maxClauseDepth)),
    customRules: Array.isArray(raw?.customRules) ? raw!.customRules : [],
  };
}

export function resolveAlignmentCases(
  alignment: AlignmentSystem,
  hasDirectObject: boolean,
  options?: {
    splitErgativity?: SplitErgativityMode;
    tense?: string;
    subjPerson?: string;
    objPerson?: string;
  }
): { subjCase: string; objCase: string; obliqueCase: string } {
  const splitMode = options?.splitErgativity ?? 'None';
  if (splitMode === 'AspectTense') {
    const t = (options?.tense ?? 'Pres').trim().toLowerCase();
    const isErgDomain = t === 'past' || t === 'perf' || t === 'part';
    if (isErgDomain) {
      return {
        subjCase: hasDirectObject ? 'Erg' : 'Abs',
        objCase: 'Abs',
        obliqueCase: 'Obl',
      };
    }
    return { subjCase: 'Nom', objCase: 'Acc', obliqueCase: 'Acc' };
  }
  if (splitMode === 'PersonHierarchy') {
    const subjLocal = options?.subjPerson === '1' || options?.subjPerson === '2';
    const objLocal = options?.objPerson === '1' || options?.objPerson === '2';
    return {
      subjCase: subjLocal ? 'Nom' : (hasDirectObject ? 'Erg' : 'Abs'),
      objCase: objLocal ? 'Acc' : 'Abs',
      obliqueCase: 'Obl',
    };
  }
  if (alignment === 'ErgAbs') {
    return {
      subjCase: hasDirectObject ? 'Erg' : 'Abs',
      objCase: 'Abs',
      obliqueCase: 'Obl',
    };
  }
  if (alignment === 'Tripartite') {
    return {
      subjCase: hasDirectObject ? 'Erg' : 'Intrans',
      objCase: 'Acc',
      obliqueCase: 'Obl',
    };
  }
  return { subjCase: 'Nom', objCase: 'Acc', obliqueCase: 'Acc' };
}

export function parseCustomCfgRules(rules?: readonly string[]): Map<string, string[]> {
  const map = new Map<string, string[]>();
  if (!rules) return map;
  for (const raw of rules) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) continue;
    const arrowIdx = line.indexOf('->');
    if (arrowIdx <= 0) continue;
    const lhs = line.slice(0, arrowIdx).trim().toUpperCase();
    const rhs = line
      .slice(arrowIdx + 2)
      .trim()
      .split(/\s+/)
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    if (lhs && rhs.length > 0 && !map.has(lhs)) {
      map.set(lhs, rhs);
    }
  }
  return map;
}

export function resolveMoodFromSpec(spec?: SentenceSpec): SentenceMood {
  const raw = spec?.constraints?.Mood?.trim().toLowerCase() ?? '';
  if (raw === 'ynquestion' || raw === 'question' || raw === 'interrogative' || spec?.clauseType?.toLowerCase() === 'ynquestion') {
    return 'YNQuestion';
  }
  if (raw === 'imp' || raw === 'imperative' || spec?.clauseType?.toLowerCase() === 'imp') {
    return 'Imp';
  }
  return 'Decl';
}

export function formatAgrCode(person: string, number: string): string {
  return `${person}${number.toLowerCase() === 'pl' ? 'pl' : 'sg'}`;
}

export function getLexemePrefixedTags(lex: Pick<Lexeme, 'semanticTags'> | undefined, prefix: string): string[] {
  if (!lex?.semanticTags) return [];
  const lowerPrefix = `${prefix.toLowerCase()}:`;
  return lex.semanticTags
    .map((t) => t.trim().toLowerCase())
    .filter((t) => t.startsWith(lowerPrefix))
    .map((t) => t.slice(lowerPrefix.length))
    .filter(Boolean);
}

export function lexemeHasTag(lex: Pick<Lexeme, 'semanticTags'> | undefined, tag: string): boolean {
  if (!lex?.semanticTags) return false;
  const target = tag.trim().toLowerCase();
  return lex.semanticTags.some((t) => t.trim().toLowerCase() === target);
}

export function lexemeMatchesAllTags(lex: Pick<Lexeme, 'semanticTags'> | undefined, required: readonly string[]): boolean {
  if (required.length === 0) return true;
  return required.every((r) => lexemeHasTag(lex, r));
}

export function lexemeMatchesAnyTag(lex: Pick<Lexeme, 'semanticTags'> | undefined, candidates: readonly string[]): boolean {
  if (candidates.length === 0) return true;
  return candidates.some((c) => lexemeHasTag(lex, c));
}

export function filterCompatibleVerbsForSubject(
  verbs: readonly Lexeme[],
  subjLex: Lexeme | undefined,
  semanticFilterEnabled: boolean
): Lexeme[] {
  if (!semanticFilterEnabled || !subjLex?.semanticTags?.length) return [...verbs];
  const matched = verbs.filter((v) => {
    const reqs = getLexemePrefixedTags(v, 'subj');
    return reqs.length === 0 || lexemeMatchesAllTags(subjLex, reqs);
  });
  return matched.length > 0 ? matched : [...verbs];
}

export function filterNounsBySelection(
  pool: readonly Lexeme[],
  requiredTags: readonly string[],
  disjunctive: boolean,
  semanticFilterEnabled: boolean
): Lexeme[] {
  if (!semanticFilterEnabled || requiredTags.length === 0) return [...pool];
  const matched = pool.filter((item) =>
    disjunctive ? lexemeMatchesAnyTag(item, requiredTags) : lexemeMatchesAllTags(item, requiredTags)
  );
  return matched.length > 0 ? matched : [...pool];
}

export class ConfigurableSyntaxGenerator {
  protected readonly lexicon: InMemoryLexicon;
  public wordOrder: WordOrder;
  public clauseTemplate: ClauseTemplate;
  public syntaxConfig: SyntaxConfig;

  constructor(
    lexicon: InMemoryLexicon,
    wordOrder: WordOrder = 'SVO',
    clauseTemplate: ClauseTemplate = 'Transitive',
    syntaxConfig: SyntaxConfig = DEFAULT_SYNTAX_CONFIG
  ) {
    this.lexicon = lexicon;
    this.wordOrder = wordOrder;
    this.clauseTemplate = clauseTemplate;
    this.syntaxConfig = normalizeSyntaxConfig(syntaxConfig);
  }

  public realize(spec: SentenceSpec, rng: RNG): SyntaxTree {
    return new SyntaxTree(this.buildClauseNode(spec, rng, 0, null));
  }

  protected buildClauseNode(
    spec: SentenceSpec,
    rng: RNG,
    depth: number,
    relHead: { headLemma: string; number: string; headClass?: string } | null
  ): SyntaxNode {
    const cfg = this.syntaxConfig;
    const cfgMap = parseCustomCfgRules(cfg.customRules);
    const lexemes = this.lexicon.getAll();
    const nouns = lexemes.filter((l) => l.pos === 'N');
    const verbs = lexemes.filter((l) => l.pos === 'V');
    const adjs = lexemes.filter((l) => l.pos === 'ADJ');
    const qParts = lexemes.filter((l) => l.pos === 'Q' || l.pos === 'PART');
    const rels = lexemes.filter((l) => l.pos === 'REL');
    const comps = lexemes.filter((l) => l.pos === 'COMP');
    const preps = lexemes.filter((l) => l.pos === 'PREP' || l.pos === 'POSTP');

    const hasSemantics = lexemes.some((l) => (l.semanticTags?.length ?? 0) > 0);
    const semanticFilter = hasSemantics && spec.constraints?.SemanticFilter !== 'false';

    const pickFrom = (items: Lexeme[], fallback: string): string =>
      items.length === 0 ? fallback : items[rng.next(items.length)].lemma;

    const mood = depth === 0 ? resolveMoodFromSpec(spec) : 'Decl';
    const tense = spec.constraints?.Tense ?? 'Pres';
    const forcePassive = spec.constraints?.Voice?.toLowerCase() === 'passive';
    const forbidPassive = spec.constraints?.Voice?.toLowerCase() === 'active';
    const isPassive =
      this.clauseTemplate === 'Transitive' &&
      relHead === null &&
      mood !== 'Imp' &&
      (forcePassive || (!forbidPassive && cfg.allowPassive && rng.nextDouble() < 0.25));

    const maxDepth = Math.max(0, cfg.maxClauseDepth);
    const canEmbed =
      depth < maxDepth &&
      this.clauseTemplate === 'Transitive' &&
      !isPassive &&
      relHead === null &&
      mood === 'Decl' &&
      (spec.constraints?.Embedded === 'true' ||
        spec.constraints?.Embedded === 'Complement' ||
        (cfg.allowEmbeddedClauses &&
          comps.length > 0 &&
          spec.constraints?.Embedded !== 'false' &&
          rng.nextDouble() < 0.3));

    const hasDirectObject = this.clauseTemplate === 'Transitive' && !isPassive && !canEmbed;
    const cases = resolveAlignmentCases(cfg.alignment, hasDirectObject, {
      splitErgativity: cfg.splitErgativity,
      tense,
      subjPerson: '3',
      objPerson: '3',
    });

    const subjNumber = relHead ? relHead.number : (spec.constraints?.Number ?? (rng.nextDouble() < 0.35 ? 'Pl' : 'Sing'));
    const objNumber = spec.constraints?.Number ?? (rng.nextDouble() < 0.35 ? 'Pl' : 'Sing');

    const subjVerbCandidates = verbs.filter((v) => v.lemma !== 'be');
    const anySubjReqs = [...new Set(subjVerbCandidates.flatMap((v) => getLexemePrefixedTags(v, 'subj')))];

    const buildBasicNp = (
      rolePrefix: 'Subj' | 'Obj',
      gramCase: string,
      number: string,
      allowAdj: boolean,
      avoidLemma?: string,
      requiredSemTags: readonly string[] = [],
      forceLemma?: string
    ): { node: SyntaxNode; person: string; number: string; headLemma: string; headClass?: string; lex?: Lexeme } => {
      let pool = avoidLemma ? nouns.filter((n) => n.lemma !== avoidLemma) : nouns;
      if (forceLemma && rolePrefix === 'Subj') {
        const forced = nouns.find((n) => n.lemma.toLowerCase() === forceLemma.toLowerCase());
        if (forced) pool = [forced];
      } else if (semanticFilter && requiredSemTags.length > 0) {
        pool = filterNounsBySelection(pool.length > 0 ? pool : nouns, requiredSemTags, rolePrefix === 'Subj', semanticFilter);
      }
      const finalPool = pool.length > 0 ? pool : nouns;
      const nounLex = finalPool[rng.next(Math.max(1, finalPool.length))];
      const nounLemma = nounLex?.lemma ?? 'person';
      const headClass = nounLex?.lexClass?.trim();

      const nFeats: Feat[] = [
        { name: 'Role', value: rolePrefix },
        { name: 'Person', value: '3' },
        { name: 'Number', value: number },
        { name: 'Case', value: gramCase },
      ];
      if (headClass) nFeats.push({ name: 'Class', value: headClass });
      const nLeaf = new SyntaxNode('N', nounLemma, new FeatBundle(nFeats));

      let adjLeaf: SyntaxNode | null = null;
      if (allowAdj && adjs.length > 0) {
        const adjLemma = pickFrom(adjs, 'small');
        const adjFeats: Feat[] = [
          { name: 'Role', value: 'Mod' },
          { name: 'Number', value: number },
        ];
        if (headClass) adjFeats.push({ name: 'Class', value: headClass });
        adjLeaf = new SyntaxNode('ADJ', adjLemma, new FeatBundle(adjFeats));
      }

      let relCp: SyntaxNode | null = null;
      const wantRel =
        depth < maxDepth &&
        relHead === null &&
        rolePrefix === 'Subj' &&
        (spec.constraints?.Relative === 'true' ||
          (cfg.allowRelativeClauses && rels.length + comps.length > 0 && rng.nextDouble() < 0.3));
      if (wantRel) {
        const relWord = rels[0] ?? comps[0];
        const innerClause = this.buildClauseNode(
          { clauseType: 'Transitive', approxWords: 3, constraints: { Tense: tense } },
          rng,
          depth + 1,
          { headLemma: nounLemma, number, headClass }
        );
        const relChildren: SyntaxNode[] = [];
        if (cfg.adpositionType === 'Postposition' && this.wordOrder === 'SOV') {
          relChildren.push(innerClause);
          if (relWord) relChildren.push(this.newRoleNode(relWord.pos, relWord.lemma, 'Rel', []));
        } else {
          if (relWord) relChildren.push(this.newRoleNode(relWord.pos, relWord.lemma, 'Rel', []));
          relChildren.push(innerClause);
        }
        relCp = new SyntaxNode('CP', 'RelCP', new FeatBundle([{ name: 'Role', value: 'RelCP' }]), relChildren);
      }

      if (!adjLeaf && !relCp) {
        return { node: nLeaf, person: '3', number, headLemma: nounLemma, headClass, lex: nounLex };
      }

      const npCfg = cfgMap.get('NP');
      const orderedChildren: SyntaxNode[] = [];
      if (npCfg) {
        for (const sym of npCfg) {
          if (sym === 'ADJ' && adjLeaf) orderedChildren.push(adjLeaf);
          else if (sym === 'N') orderedChildren.push(nLeaf);
          else if ((sym === 'REL' || sym === 'CP') && relCp) orderedChildren.push(relCp);
        }
        if (!orderedChildren.includes(nLeaf)) orderedChildren.push(nLeaf);
        if (adjLeaf && !orderedChildren.includes(adjLeaf)) orderedChildren.unshift(adjLeaf);
        if (relCp && !orderedChildren.includes(relCp)) orderedChildren.push(relCp);
      } else {
        if (relCp && cfg.adpositionType === 'Postposition' && this.wordOrder === 'SOV') {
          orderedChildren.push(relCp);
        }
        if (adjLeaf && cfg.adjectiveOrder === 'BeforeNoun') orderedChildren.push(adjLeaf);
        orderedChildren.push(nLeaf);
        if (adjLeaf && cfg.adjectiveOrder === 'AfterNoun') orderedChildren.push(adjLeaf);
        if (relCp && !(cfg.adpositionType === 'Postposition' && this.wordOrder === 'SOV')) {
          orderedChildren.push(relCp);
        }
      }

      return {
        node: new SyntaxNode('NP', `${rolePrefix}NP`, new FeatBundle([{ name: 'Role', value: `${rolePrefix}NP` }]), orderedChildren),
        person: '3',
        number,
        headLemma: nounLemma,
        headClass,
        lex: nounLex,
      };
    };

    const subjReqTags =
      this.clauseTemplate === 'Copular'
        ? []
        : isPassive
          ? ['concrete']
          : anySubjReqs;

    const subj = relHead
      ? { node: null as SyntaxNode | null, person: '3', number: relHead.number, headLemma: relHead.headLemma, headClass: relHead.headClass, lex: this.lexicon.resolveExact(relHead.headLemma) }
      : buildBasicNp('Subj', cases.subjCase, subjNumber, spec.approxWords >= 4, undefined, subjReqTags, depth === 0 ? spec.constraints?.ForceSubjLemma : undefined);

    const compatVerbs = this.clauseTemplate === 'Copular' ? verbs : filterCompatibleVerbsForSubject(verbs, isPassive ? undefined : subj.lex, semanticFilter);
    const chosenVerbLemma =
      this.clauseTemplate === 'Copular'
        ? (this.lexicon.resolveExact('be') ? 'be' : 'e')
        : pickFrom(compatVerbs, 'see');
    const chosenVerbLex = compatVerbs.find((v) => v.lemma === chosenVerbLemma);
    const objReqTags = getLexemePrefixedTags(chosenVerbLex, 'obj');

    let objInfo: { node: SyntaxNode; person: string; number: string; headLemma: string; headClass?: string; lex?: Lexeme } | null = null;
    let cpObjNode: SyntaxNode | null = null;

    if (canEmbed) {
      const compLex = comps[0];
      const embedded = this.buildClauseNode(
        { clauseType: 'Transitive', approxWords: Math.max(3, spec.approxWords - 2), constraints: { Tense: tense, SemanticFilter: spec.constraints?.SemanticFilter ?? 'true' } },
        rng,
        depth + 1,
        null
      );
      const cpChildren: SyntaxNode[] = [];
      if (cfg.adpositionType === 'Postposition' && this.wordOrder === 'SOV') {
        cpChildren.push(embedded);
        if (compLex) cpChildren.push(this.newRoleNode('COMP', compLex.lemma, 'Comp', []));
      } else {
        if (compLex) cpChildren.push(this.newRoleNode('COMP', compLex.lemma, 'Comp', []));
        cpChildren.push(embedded);
      }
      cpObjNode = new SyntaxNode('CP', 'CompCP', new FeatBundle([{ name: 'Role', value: 'CompCP' }]), cpChildren);
    } else if (this.clauseTemplate === 'Transitive' && !isPassive) {
      objInfo = buildBasicNp('Obj', cases.objCase, objNumber, spec.approxWords >= 5, subj.headLemma, objReqTags);
    }

    const verbLemma = chosenVerbLemma;
    const verbLex = chosenVerbLex;
    const verbClass = verbLex?.lexClass?.trim();

    const verbFeats: Feat[] = [
      { name: 'Role', value: this.clauseTemplate === 'Copular' ? 'Copula' : 'Verb' },
    ];
    if (mood === 'Imp') {
      verbFeats.push({ name: 'Mood', value: 'Imp' }, { name: 'Finiteness', value: 'Bare' }, { name: 'Person', value: '2' });
    } else {
      verbFeats.push({ name: 'Tense', value: tense }, { name: 'Person', value: subj.person }, { name: 'Number', value: subj.number });
    }
    if (isPassive) {
      verbFeats.push({ name: 'Voice', value: 'Passive' }, { name: 'Aspect', value: 'Part' });
    }
    if (verbClass) verbFeats.push({ name: 'Class', value: verbClass });
    if (subj.headClass) verbFeats.push({ name: 'SubjectClass', value: subj.headClass });
    if (cfg.polypersonalAgreement) {
      verbFeats.push({ name: 'SubjAgr', value: formatAgrCode(mood === 'Imp' ? '2' : subj.person, subj.number) });
      if (objInfo) {
        verbFeats.push(
          { name: 'ObjectPerson', value: objInfo.person },
          { name: 'ObjectNumber', value: objInfo.number },
          { name: 'ObjAgr', value: formatAgrCode(objInfo.person, objInfo.number) }
        );
        if (objInfo.headClass) verbFeats.push({ name: 'ObjectClass', value: objInfo.headClass });
      }
    }
    const objIncorporated = Boolean(
      cfg.allowNounIncorporation &&
      this.clauseTemplate === 'Transitive' &&
      !isPassive &&
      !canEmbed &&
      objInfo &&
      objInfo.node.pos === 'N'
    );
    if (objIncorporated && objInfo) {
      verbFeats.push({ name: 'IncObj', value: objInfo.headLemma });
      if (!verbFeats.some((f) => f.name === 'ObjectNumber')) {
        verbFeats.push({ name: 'ObjectNumber', value: objInfo.number });
      }
    }
    const verbNode = new SyntaxNode('V', verbLemma, new FeatBundle(verbFeats));

    const roles: Record<string, SyntaxNode> = { V: verbNode };
    if (subj.node && mood !== 'Imp') roles.S = subj.node;

    if (cpObjNode) {
      roles.O = cpObjNode;
    } else if (this.clauseTemplate === 'Copular') {
      const predFeats: Feat[] = [{ name: 'Role', value: 'Pred' }, { name: 'Number', value: subj.number }];
      if (subj.headClass) predFeats.push({ name: 'Class', value: subj.headClass });
      roles.O = new SyntaxNode('ADJ', pickFrom(adjs, nouns[0]?.lemma ?? 'small'), new FeatBundle(predFeats));
    } else if (objInfo && !objIncorporated) {
      roles.O = objInfo.node;
    }

    let agentPp: SyntaxNode | null = null;
    if (isPassive && spec.approxWords >= 5 && preps.length > 0 && nouns.length > 0) {
      const agentPrep = preps.find((p) => p.lemma.toLowerCase() === 'by') ?? preps[0];
      const agentNp = buildBasicNp('Obj', cases.obliqueCase, 'Sing', false, subj.headLemma);
      const prepLeaf = this.newRoleNode(agentPrep.pos, agentPrep.lemma, 'Prep', []);
      const ppChildren = cfg.adpositionType === 'Postposition' ? [agentNp.node, prepLeaf] : [prepLeaf, agentNp.node];
      agentPp = new SyntaxNode('PP', 'AgentPP', new FeatBundle([{ name: 'Role', value: 'PP' }]), ppChildren);
    }

    const effectiveOrder: string[] = (() => {
      const customClause = cfgMap.get('CLAUSE');
      if (customClause) return customClause;
      if (mood === 'YNQuestion' && cfg.questionStrategy === 'Inversion') {
        const inv: Record<WordOrder, string[]> = {
          SVO: ['V', 'S', 'O'],
          SOV: ['V', 'S', 'O'],
          VSO: ['V', 'S', 'O'],
          VOS: ['V', 'O', 'S'],
          OVS: ['V', 'O', 'S'],
          OSV: ['V', 'S', 'O'],
        };
        return inv[this.wordOrder];
      }
      return this.expandWordOrder(this.wordOrder, Object.keys(roles));
    })();

    const clauseFeats: Feat[] = [];
    if (depth > 0) clauseFeats.push({ name: 'Role', value: 'EmbeddedClause' });
    if (mood !== 'Decl') clauseFeats.push({ name: 'Mood', value: mood });
    if (isPassive) clauseFeats.push({ name: 'Voice', value: 'Passive' });
    if (cfg.alignment !== 'NomAcc') clauseFeats.push({ name: 'Alignment', value: cfg.alignment });
    if (cfg.splitErgativity && cfg.splitErgativity !== 'None') {
      clauseFeats.push({ name: 'Split', value: cfg.splitErgativity });
    }

    const root = new SyntaxNode('CLAUSE', isPassive ? 'Passive' : this.clauseTemplate, new FeatBundle(clauseFeats));
    for (const r of effectiveOrder) {
      if (roles[r]) root.children.push(roles[r]);
      else if (r === 'PP' && agentPp) {
        root.children.push(agentPp);
        agentPp = null;
      } else if (r === 'CP' && cpObjNode && !root.children.includes(cpObjNode)) {
        root.children.push(cpObjNode);
      }
    }
    if (agentPp) root.children.push(agentPp);

    if (mood === 'YNQuestion' && cfg.questionStrategy === 'Particle' && qParts.length > 0) {
      const qLeaf = this.newRoleNode(qParts[0].pos, qParts[0].lemma, 'QPart', []);
      if (this.wordOrder === 'VSO' || this.wordOrder === 'VOS') {
        root.children.unshift(qLeaf);
      } else {
        root.children.push(qLeaf);
      }
    }

    return root;
  }

  private expandWordOrder(order: WordOrder, available: string[]): string[] {
    const canonicalMap: Record<WordOrder, string[]> = {
      SVO: ['S', 'V', 'O'],
      SOV: ['S', 'O', 'V'],
      VSO: ['V', 'S', 'O'],
      VOS: ['V', 'O', 'S'],
      OVS: ['O', 'V', 'S'],
      OSV: ['O', 'S', 'V'],
    };
    const present = new Set(available);
    return canonicalMap[order].filter((role) => present.has(role));
  }

  protected newRoleNode(pos: string, lemma: string, role: string, extra: Feat[]): SyntaxNode {
    return new SyntaxNode(pos, lemma, new FeatBundle([{ name: 'Role', value: role }, ...extra]));
  }
}

export class Morphology {
  public readonly lexicon: InMemoryLexicon;
  public readonly affixRules: AffixRule[];
  public readonly phonemes: Phoneme[];

  constructor(lexicon: InMemoryLexicon, affixRules: AffixRule[], phonemes: Phoneme[] = []) {
    this.lexicon = lexicon;
    this.affixRules = affixRules;
    this.phonemes = phonemes;
  }

  private resolveIrregularStem(
    lex: Lexeme,
    features: FeatBundle
  ): { ur: string; matchedFeatures: Set<string>; isIrregular: boolean } {
    const irregulars = lex.irregulars;
    if (irregulars) {
      let bestScore = 0;
      let bestUr = '';
      let bestKeys = new Set<string>();

      for (const [keySpec, form] of Object.entries(irregulars)) {
        const clauses = keySpec
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean)
          .map((c) => c.split('=', 2).map((s) => s.trim()))
          .filter((pair) => pair.length === 2 && pair[0] && pair[1]);
        if (clauses.length === 0) continue;
        if (clauses.every(([k, v]) => features.has(k, v)) && clauses.length > bestScore) {
          bestScore = clauses.length;
          bestUr = form;
          bestKeys = new Set(clauses.map(([k]) => k));
        }
      }

      if (bestScore > 0) {
        if (bestKeys.has('Person') || bestKeys.has('Tense')) {
          bestKeys.add('Agreement');
        }
        return { ur: bestUr, matchedFeatures: bestKeys, isIrregular: true };
      }
    }

    return {
      ur: lex.rootPhones.UR ?? lex.lemma,
      matchedFeatures: new Set<string>(),
      isIrregular: false,
    };
  }

  public static getEffectiveAffixType(rule: Pick<AffixRule, 'affixType' | 'isPrefix'>): AffixType {
    return rule.affixType ?? (rule.isPrefix ? 'Prefix' : 'Suffix');
  }

  private static splitTemplateSlots(pattern: string): string[] {
    const trimmed = pattern.trim();
    if (!trimmed) return [];
    if (/\s/.test(trimmed)) {
      return trimmed.split(/\s+/).filter(Boolean);
    }
    const slots: string[] = [];
    const chars = [...trimmed];
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if ((ch === 'C' || ch === 'c') && i + 1 < chars.length && /[1-9]/.test(chars[i + 1])) {
        slots.push(`C${chars[++i]}`);
      } else if (
        (ch === 'ː' ||
          ch === 'ʰ' ||
          CHAO_TONE_SINGLE_RE.test(ch) ||
          TONE_COMBINING_RE.test(ch)) &&
        slots.length > 0 &&
        !/^C[1-9]$/.test(slots[slots.length - 1])
      ) {
        slots[slots.length - 1] += ch;
      } else if (ch !== '-' && ch !== '.') {
        slots.push(ch);
      }
    }
    return slots;
  }

  public inflectNodeDetailed(node: SyntaxNode): { tokens: MorphemeToken[]; isIrregular: boolean; spelling?: string } {
    const lex = this.lexicon.resolve(node.lemmaId);
    const { ur, matchedFeatures, isIrregular } = this.resolveIrregularStem(lex, node.features);
    const basePhones = Morphology.splitPhones(ur);
    const morphemes = [
      {
        id: isIrregular ? 'STEM_IRREG' : 'STEM',
        gloss: lex.lemma,
        underlyingPhones: basePhones,
      },
    ];

    if (node.pos === 'V') {
      const incObjFeat = node.features.items.find((f) => f.name === 'IncObj');
      if (incObjFeat?.value?.trim()) {
        const incLemma = incObjFeat.value.trim();
        const incLex = this.lexicon.resolveExact(incLemma);
        const incUr = incLex?.rootPhones?.UR?.trim() || incLemma;
        const incPhones = Morphology.splitPhones(incUr);
        morphemes.unshift({
          id: 'INC_OBJ',
          gloss: incLemma,
          underlyingPhones: incPhones,
        });
      }
    }

    if (node.pos === 'V') {
      const incObjFeat = node.features.items.find((f) => f.name === 'IncObj');
      if (incObjFeat?.value?.trim()) {
        const incLemma = incObjFeat.value.trim();
        const incLex = this.lexicon.resolveExact(incLemma);
        const incUr = incLex?.rootPhones?.UR?.trim() || incLemma;
        const incPhones = Morphology.splitPhones(incUr);
        morphemes.unshift({
          id: 'INC_OBJ',
          gloss: incLemma,
          underlyingPhones: incPhones,
        });
      }
    }

    const effectiveClass =
      lex.lexClass?.trim() ||
      node.features.items.find((f) => f.name === 'Class')?.value?.trim() ||
      undefined;

    const effectiveFeatures =
      effectiveClass && !node.features.items.some((f) => f.name === 'Class')
        ? new FeatBundle([...node.features.items, { name: 'Class', value: effectiveClass }])
        : node.features;

    const handledFeatures = new Set<string>(matchedFeatures);

    for (const rule of this.affixRules) {
      if (!rule.enabled || rule.pos !== node.pos) continue;
      if (handledFeatures.has(rule.featureName)) continue;
      if (!effectiveFeatures.has(rule.featureName, rule.featureValue)) continue;

      const kind = Morphology.getEffectiveAffixType(rule);

      if (rule.condition?.trim()) {
        const currentFlat = morphemes.flatMap((m) => m.underlyingPhones);
        const anchor =
          currentFlat.length === 0
            ? ''
            : kind === 'Prefix' || kind === 'Infix'
              ? currentFlat[0]
              : currentFlat[currentFlat.length - 1];
        if (!matchesCondition(anchor, rule.condition, this.phonemes, undefined, undefined, effectiveClass)) {
          continue;
        }
      }

      if (kind === 'Infix') {
        const infixPhones = Morphology.splitPhones(rule.affix.replace(/[-<>]/g, '').trim());
        const stemIdx = morphemes.findIndex((m) => m.id === 'STEM' || m.id === 'STEM_IRREG');
        const targetIdx = stemIdx >= 0 ? stemIdx : 0;
        const stem = morphemes[targetIdx];
        const stemPhones = stem.underlyingPhones;
        let splitIdx = stemPhones.findIndex((p) => isVowelSymbol(p, this.phonemes));
        if (splitIdx < 0) splitIdx = Math.min(1, stemPhones.length);

        const before = stemPhones.slice(0, splitIdx);
        const after = stemPhones.slice(splitIdx);
        const replacementMorphemes = [];
        if (before.length > 0) {
          replacementMorphemes.push({ id: stem.id, gloss: stem.gloss, underlyingPhones: before });
        }
        replacementMorphemes.push({
          id: `AFX_${rule.name}`,
          gloss: rule.name,
          underlyingPhones: infixPhones,
        });
        if (after.length > 0) {
          replacementMorphemes.push({
            id: before.length > 0 ? `${stem.id}_CONT` : stem.id,
            gloss: stem.gloss,
            underlyingPhones: after,
          });
        }
        morphemes.splice(targetIdx, 1, ...replacementMorphemes);
      } else if (kind === 'Circumfix') {
        const raw = rule.affix.trim();
        let preRaw = '';
        let sufRaw = '';
        if (raw.includes('...')) {
          [preRaw, sufRaw] = raw.split('...', 2);
        } else if (raw.includes('+')) {
          [preRaw, sufRaw] = raw.split('+', 2);
        } else if (raw.includes('/')) {
          [preRaw, sufRaw] = raw.split('/', 2);
        } else {
          preRaw = raw;
        }
        const prePhones = Morphology.splitPhones(preRaw.replace(/[-+/]/g, '').trim());
        const sufPhones = Morphology.splitPhones(sufRaw.replace(/[-+/]/g, '').trim());
        if (prePhones.length > 0) {
          morphemes.unshift({
            id: `AFX_${rule.name}_PRE`,
            gloss: `${rule.name}.PRE`,
            underlyingPhones: prePhones,
          });
        }
        if (sufPhones.length > 0) {
          morphemes.push({
            id: `AFX_${rule.name}_SUF`,
            gloss: `${rule.name}.SUF`,
            underlyingPhones: sufPhones,
          });
        }
      } else if (kind === 'Template') {
        const stemIdx = morphemes.findIndex((m) => m.id === 'STEM' || m.id === 'STEM_IRREG');
        const targetIdx = stemIdx >= 0 ? stemIdx : 0;
        const stem = morphemes[targetIdx];
        const radicals = stem.underlyingPhones.filter((p) => !isVowelSymbol(p, this.phonemes));
        const slots = Morphology.splitTemplateSlots(rule.affix);
        const templated: string[] = [];
        for (const slot of slots) {
          const radMatch = slot.match(/^C([1-9])$/i);
          if (radMatch) {
            const rIdx = Number(radMatch[1]) - 1;
            if (rIdx >= 0 && rIdx < radicals.length) {
              templated.push(radicals[rIdx]);
            }
          } else {
            templated.push(...Morphology.splitPhones(slot));
          }
        }
        morphemes[targetIdx] = {
          id: `TEMPLATE_${rule.name}`,
          gloss: `${stem.gloss}.${rule.name}`,
          underlyingPhones: templated,
        };
      } else if (kind === 'Ablaut') {
        const stemIdx = morphemes.findIndex(
          (m) => m.id === 'STEM' || m.id === 'STEM_IRREG' || m.id.startsWith('ABLAUT_')
        );
        const targetIdx = stemIdx >= 0 ? stemIdx : 0;
        const stem = morphemes[targetIdx];
        const altered = Morphology.applyAblautToStem(stem.underlyingPhones, rule.affix, this.phonemes);
        morphemes[targetIdx] = {
          id: `ABLAUT_${rule.name}`,
          gloss: `${stem.gloss}.${rule.name}`,
          underlyingPhones: altered,
        };
      } else if (kind === 'Prefix') {
        const affixPhones = Morphology.splitPhones(rule.affix.replace(/-/g, ''));
        morphemes.unshift({
          id: `AFX_${rule.name}`,
          gloss: rule.name,
          underlyingPhones: affixPhones,
        });
      } else {
        const affixPhones = Morphology.splitPhones(rule.affix.replace(/-/g, ''));
        morphemes.push({
          id: `AFX_${rule.name}`,
          gloss: rule.name,
          underlyingPhones: affixPhones,
        });
      }
      handledFeatures.add(rule.featureName);
    }

    return {
      tokens: morphemes.map((m) => ({ morpheme: m, underlyingPhones: m.underlyingPhones })),
      isIrregular,
      spelling: lex.spelling,
    };
  }

  private static reapplyProsody(original: string, replacement: string): string {
    const stress = hasStressMark(original) && !hasStressMark(replacement) ? 'ˈ' : '';
    const tone = extractToneRaw(original);
    const baseRep = stripSuprasegmentals(replacement);
    return !tone || extractToneRaw(replacement)
      ? `${stress}${replacement}`
      : `${stress}${baseRep}${tone}`;
  }

  private static transformPhoneByFeatureExpr(
    phone: string,
    featureExpr: string,
    inventory: readonly Phoneme[]
  ): string {
    const body = featureExpr.trim().replace(/^\[|\]$/g, '').trim();
    if (!body) return phone;

    const src = getEffectiveFeatures(phone, inventory);
    const f = src?.features ?? emptyFeatures();
    let targetBack = f.backness.toLowerCase();
    let targetHeight = f.height.toLowerCase();
    let targetRound = f.roundness.toLowerCase();
    let targetVoicing = f.voicing.toLowerCase();

    for (const rawTok of body.split(/[,\s]+/).filter(Boolean)) {
      const tok = rawTok.toLowerCase();
      if (tok === '[-back]' || tok === '-back' || tok === '[+front]' || tok === '+front') targetBack = 'front';
      else if (tok === '[+back]' || tok === '+back' || tok === '[-front]' || tok === '-front') targetBack = 'back';
      else if (tok === '[+high]' || tok === '+high') targetHeight = 'high';
      else if (tok === '[-high]' || tok === '-high') targetHeight = targetHeight === 'high' ? 'mid' : targetHeight;
      else if (tok === '[+low]' || tok === '+low') targetHeight = 'low';
      else if (tok === '[-low]' || tok === '-low') targetHeight = targetHeight === 'low' ? 'mid' : targetHeight;
      else if (tok === '[+round]' || tok === '+round' || tok === '+rounded') targetRound = 'rounded';
      else if (tok === '[-round]' || tok === '-round' || tok === '-rounded') targetRound = 'unrounded';
      else if (tok === '[+voice]' || tok === '+voice' || tok === '+voiced') targetVoicing = 'voiced';
      else if (tok === '[-voice]' || tok === '-voice' || tok === '-voiced') targetVoicing = 'voiceless';
    }

    const cleanBase = stripSuprasegmentals(phone);
    if (src?.phoneme?.type === 'V' || isVowelSymbol(phone, inventory)) {
      if (targetBack === 'front' && f.backness.toLowerCase() !== 'front') {
        const umlautMap: Record<string, string> = {
          a: 'ɛ',
          ɑ: 'æ',
          'ɑː': 'ɛː',
          o: 'ø',
          'oː': 'øː',
          'ɔ': 'œ',
          'ɔː': 'œː',
          u: 'y',
          'uː': 'yː',
          ʊ: 'ʏ',
        };
        if (umlautMap[cleanBase]) {
          return Morphology.reapplyProsody(phone, umlautMap[cleanBase]);
        }
      }

      const invMatch = inventory.find(
        (p) =>
          p.type === 'V' &&
          (!targetHeight || p.features.height.toLowerCase() === targetHeight) &&
          (!targetBack || p.features.backness.toLowerCase() === targetBack) &&
          (!targetRound || p.features.roundness.toLowerCase() === targetRound)
      );
      if (invMatch) return Morphology.reapplyProsody(phone, invMatch.symbol);

      for (const [sym, def] of Object.entries(DEFAULT_IPA_FEATURES)) {
        if (
          def.manner === 'vowel' &&
          (!targetHeight || (def.height ?? '').toLowerCase() === targetHeight) &&
          (!targetBack || (def.backness ?? '').toLowerCase() === targetBack) &&
          (!targetRound || (def.roundness ?? '').toLowerCase() === targetRound)
        ) {
          return Morphology.reapplyProsody(phone, sym);
        }
      }
    } else if (targetVoicing) {
      const invCons = inventory.find(
        (p) =>
          p.type === 'C' &&
          p.features.place.toLowerCase() === f.place.toLowerCase() &&
          p.features.manner.toLowerCase() === f.manner.toLowerCase() &&
          p.features.voicing.toLowerCase() === targetVoicing
      );
      if (invCons) return Morphology.reapplyProsody(phone, invCons.symbol);

      for (const [sym, def] of Object.entries(DEFAULT_IPA_FEATURES)) {
        if (
          def.manner !== 'vowel' &&
          (def.place ?? '').toLowerCase() === f.place.toLowerCase() &&
          (def.manner ?? '').toLowerCase() === f.manner.toLowerCase() &&
          (def.voicing ?? '').toLowerCase() === targetVoicing
        ) {
          return Morphology.reapplyProsody(phone, sym);
        }
      }
    }

    return phone;
  }

  public static applyAblautToStem(
    stemPhones: readonly string[],
    pattern: string,
    inventory: readonly Phoneme[]
  ): string[] {
    if (stemPhones.length === 0 || !pattern.trim()) return [...stemPhones];
    const result = [...stemPhones];
    const applyAll = /\/all\b/i.test(pattern);
    const cleanPattern = pattern.replace(/\/all\b/gi, '').trim();
    const pairs = cleanPattern
      .split(/[;,]/)
      .map((s) => s.trim())
      .filter(Boolean);

    for (const rawPair of pairs) {
      let lhs = 'V';
      let rhs = rawPair;
      const m = rawPair.match(/^(.*?)(?:->|=>|>|:)(.*)$/);
      if (m) {
        lhs = m[1].trim();
        rhs = m[2].trim();
      }
      if (!rhs) continue;

      const scanIndices = result
        .map((_, idx) => idx)
        .sort((a, b) => Number(hasStressMark(result[b])) - Number(hasStressMark(result[a])));

      let changedAny = false;
      for (const i of scanIndices) {
        const ph = result[i];
        const matches =
          lhs === 'V' || lhs === '*'
            ? isVowelSymbol(ph, inventory)
            : lhs.startsWith('[') && lhs.endsWith(']')
              ? matchesCondition(ph, lhs, inventory)
              : stripSuprasegmentals(ph) === stripSuprasegmentals(lhs);

        if (!matches) continue;

        const nextPhone =
          rhs.startsWith('[') && rhs.endsWith(']')
            ? Morphology.transformPhoneByFeatureExpr(ph, rhs, inventory)
            : Morphology.reapplyProsody(ph, rhs);

        if (nextPhone !== ph) {
          result[i] = nextPhone;
          changedAny = true;
          if (!applyAll) break;
        }
      }
      if (changedAny && !applyAll) break;
    }

    return result;
  }

  public inflectNode(node: SyntaxNode): MorphemeToken[] {
    return this.inflectNodeDetailed(node).tokens;
  }

  public inflect(tree: SyntaxTree): MorphemeToken[] {
    return tree.linearize().flatMap((n) => this.inflectNode(n));
  }

  public realizeForPreview(lemma: string, pos: string, features: FeatBundle): string {
    const node = new SyntaxNode(pos, lemma, features);
    const tokens = this.inflectNode(node);
    return tokens.flatMap((t) => t.underlyingPhones).join(' ');
  }

  private static readonly MULTI_CHAR_SEGMENTS = new Set([
    'iː', 'eɪ', 'oʊ', 'ɔː', 'uː', 'ɑː', 'ɝː', 'aɪ', 'aʊ', 'ɔɪ',
    'yː', 'øː', 'eː', 'oː',
    'tʃ', 'dʒ', 'ts', 'dz', 'pʰ', 'tʰ', 'kʰ', 'bʰ', 'dʰ', 'gʰ',
    'pʼ', 'tʼ', 'kʼ', 'qʼ', 'tsʼ', 'tʃʼ',
  ]);

  public static splitPhones(source: string): string[] {
    const trimmed = source.trim();
    if (!trimmed) return [];
    if (trimmed.includes(' ')) {
      return trimmed.split(/\s+/).filter(Boolean);
    }
    const noSupra = stripSuprasegmentals(trimmed);
    if (Morphology.MULTI_CHAR_SEGMENTS.has(noSupra) || Morphology.MULTI_CHAR_SEGMENTS.has(trimmed.replace(/^ˈ/, ''))) {
      return [trimmed];
    }
    const chars = [...trimmed];
    const result: string[] = [];
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (ch === 'ˈ' && i + 1 < chars.length) {
        result.push(ch + chars[++i]);
      } else if (i + 2 < chars.length && chars[i + 2] === 'ʼ' && Morphology.MULTI_CHAR_SEGMENTS.has(ch + chars[i + 1] + 'ʼ')) {
        result.push(ch + chars[i + 1] + 'ʼ');
        i += 2;
      } else if (
        (ch === 'ː' ||
          ch === 'ʰ' ||
          ch === 'ʼ' ||
          CHAO_TONE_SINGLE_RE.test(ch) ||
          /[\u0300-\u036f]/.test(ch)) &&
        result.length > 0
      ) {
        result[result.length - 1] += ch;
      } else {
        result.push(ch);
      }
    }
    return result;
  }
}

export class Orthography {
  public readonly rules: OrthographyRule[];
  public readonly exceptions: OrthographyException[];
  public readonly capitalization: CapitalizationMode;

  constructor(
    rules: OrthographyRule[],
    exceptions: OrthographyException[] = [],
    capitalization: CapitalizationMode = 'SentenceInitial'
  ) {
    this.rules = rules;
    this.exceptions = exceptions;
    this.capitalization = capitalization;
  }

  public render(surfacePhones: string): string {
    return this.renderWithTokens(surfacePhones).text;
  }

  public renderWordsWithTokens(words: readonly RealizedWordContext[]): OrthographyResult {
    const surfaceWithSpaces = words.map((w) => w.surface).join(' ');
    return this.renderWithTokens(surfaceWithSpaces);
  }

  /**
   * Produces BOTH rendered display text AND Layer 1 abstract GraphemeToken[]
   * for the Agnostic Writing Systems Shaping Engine.
   */
  public renderWithTokens(surfacePhones: string): OrthographyResult {
    if (!surfacePhones || !surfacePhones.trim()) {
      return { text: '', tokens: [] };
    }

    const words = surfacePhones.trim().split(/\s+/);
    const mappedWords: string[] = [];
    const tokens: GraphemeToken[] = [];

    words.forEach((w, wordIndex) => {
      const { wordText, graphemes } = this.mapWordDetailed(w);
      mappedWords.push(wordText);

      graphemes.forEach((g, idx) => {
        let positionInWord: GraphemeToken['positionInWord'] = 'medial';
        if (graphemes.length === 1) positionInWord = 'isolated';
        else if (idx === 0) positionInWord = 'initial';
        else if (idx === graphemes.length - 1) positionInWord = 'final';

        tokens.push({
          id: g.toLowerCase(),
          grapheme: g,
          wordIndex,
          positionInWord,
        });
      });
    });

    const text = this.applyCapitalization(mappedWords.join(' '));
    return { text, tokens };
  }

  protected mapWordDetailed(word: string): { wordText: string; graphemes: string[] } {
    const cleanWord = word.replace(/ˈ/g, '');
    const excepted =
      this.exceptions.find((e) => e.input === word) ??
      this.exceptions.find((e) => e.input.replace(/ˈ/g, '') === cleanWord);
    if (excepted) {
      return {
        wordText: excepted.output,
        graphemes: [...excepted.output],
      };
    }

    const orderedRules = this.rules
      .filter((r) => r.enabled && r.phone.trim().length > 0)
      .sort((a, b) => b.phone.length - a.phone.length);

    const graphemes: string[] = [];
    let out = '';
    for (let i = 0; i < cleanWord.length; ) {
      let matched = false;
      for (const rule of orderedRules) {
        if (i + rule.phone.length > cleanWord.length) continue;
        if (cleanWord.slice(i, i + rule.phone.length) !== rule.phone) continue;
        if (!this.matchesContext(cleanWord, i, rule)) continue;

        out += rule.grapheme;
        if (rule.grapheme) graphemes.push(rule.grapheme);
        i += rule.phone.length;
        matched = true;
        break;
      }
      if (!matched) {
        out += cleanWord[i];
        graphemes.push(cleanWord[i]);
        i++;
      }
    }
    return { wordText: out, graphemes };
  }

  private matchesContext(word: string, index: number, rule: OrthographyRule): boolean {
    const prev = rule.prevContext?.trim() ?? '';
    if (prev.length > 0) {
      const prevIndex = index - prev.length;
      if (prevIndex < 0 || word.slice(prevIndex, prevIndex + prev.length) !== prev) {
        return false;
      }
    }

    const next = rule.nextContext?.trim() ?? '';
    if (next.length > 0) {
      const nextIndex = index + rule.phone.length;
      if (nextIndex + next.length > word.length || word.slice(nextIndex, nextIndex + next.length) !== next) {
        return false;
      }
    }

    return true;
  }

  protected applyCapitalization(text: string): string {
    if (!text.trim()) return text;
    if (this.capitalization === 'AllWords') {
      return text
        .split(/\s+/)
        .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
        .join(' ');
    }
    if (this.capitalization === 'SentenceInitial') {
      return text[0].toUpperCase() + text.slice(1);
    }
    return text;
  }
}

export class WordGenerator {
  private readonly state: LanguageProjectState;
  private readonly engine: LangEngine;
  private readonly rng: RNG;

  constructor(state: LanguageProjectState, seed?: number) {
    this.state = state;
    this.engine = buildEngineFromState(state);
    this.rng = new RNG(seed ?? Date.now());
  }

  public generateWords(count: number, syllables: number): string[] {
    const results: string[] = [];
    const seen = new Set<string>();
    let safety = 0;
    const allowDuplicates = this.state.GeneratorOptions.allowDuplicates;

    while (results.length < count && safety < count * 300) {
      const w = this.generateWord(syllables, 0);
      safety++;
      if (allowDuplicates || !seen.has(w)) {
        seen.add(w);
        results.push(w);
      }
    }
    return results;
  }

  public generateWord(syllables = 2, depth = 0): string {
    const pieces: string[][] = [];
    const templates =
      this.state.SyllableTemplates.length > 0
        ? this.state.SyllableTemplates
        : [{ pattern: 'CV', weight: 1 }];

    for (let i = 0; i < syllables; i++) {
      const tmpl = this.weightedPickTemplate(templates);
      pieces.push(this.renderSyllablePhones(tmpl.pattern));
    }

    let phones = pieces.flat();

    if (this.state.Affixes.length > 0 && this.rng.nextDouble() < 0.2) {
      const enabledAffixes = this.state.Affixes.filter(
        (a) => a.Enabled && a.Affix.trim() && Morphology.getEffectiveAffixType({ affixType: a.AffixType, isPrefix: a.IsPrefix }) !== 'Template'
      );
      if (enabledAffixes.length > 0) {
        const afx = enabledAffixes[this.rng.next(enabledAffixes.length)];
        const kind = Morphology.getEffectiveAffixType({ affixType: afx.AffixType, isPrefix: afx.IsPrefix });
        if (kind === 'Prefix') {
          const afxPhones = Morphology.splitPhones(afx.Affix.replace(/-/g, ''));
          phones = [...afxPhones, ...phones];
        } else if (kind === 'Infix') {
          const afxPhones = Morphology.splitPhones(afx.Affix.replace(/[-<>]/g, ''));
          const vIdx = phones.findIndex((p) => isVowelSymbol(p, this.state.Phonemes));
          const splitAt = vIdx >= 0 ? vIdx : Math.min(1, phones.length);
          phones = [...phones.slice(0, splitAt), ...afxPhones, ...phones.slice(splitAt)];
        } else if (kind === 'Circumfix') {
          const raw = afx.Affix.trim();
          const [pre, suf = ''] = raw.includes('...') ? raw.split('...', 2) : raw.includes('+') ? raw.split('+', 2) : raw.split('/', 2);
          const prePhones = Morphology.splitPhones(pre.replace(/[-+/]/g, '').trim());
          const sufPhones = Morphology.splitPhones(suf.replace(/[-+/]/g, '').trim());
          phones = [...prePhones, ...phones, ...sufPhones];
        } else {
          const afxPhones = Morphology.splitPhones(afx.Affix.replace(/-/g, ''));
          phones = [...phones, ...afxPhones];
        }
      }
    }

    const derived = this.engine.phonology.derive([
      {
        morpheme: { id: 'GEN', gloss: 'gen', underlyingPhones: phones },
        underlyingPhones: phones,
      },
    ]);

    if (derived.phonotacticIssues.length > 0 && depth < 25) {
      return this.generateWord(syllables, depth + 1);
    }

    const joined =
      this.state.GeneratorOptions.hyphenateSyllables && derived.syllables.length > 0
        ? derived.syllables
            .map((syl, idx) => {
              const sylPhones = [...syl.onset, ...syl.nucleus, ...syl.coda].join('');
              const rendered = this.engine.orthography.render(sylPhones).toLowerCase();
              return idx === derived.stressIndex && this.state.StressPattern !== 'None'
                ? `ˈ${rendered}`
                : rendered;
            })
            .join('-')
        : this.engine.orthography.render(derived.finalSurface).toLowerCase();

    return joined;
  }

  private renderSyllablePhones(pattern: string): string[] {
    const consonants = this.state.Phonemes.filter((p) => p.type === 'C');
    const vowels = this.state.Phonemes.filter((p) => p.type === 'V');
    const out: string[] = [];
    let optional = false;
    let seenVowel = false;

    for (const ch of pattern) {
      if (ch === '(') {
        optional = true;
        continue;
      }
      if (ch === ')') {
        optional = false;
        continue;
      }
      if (optional && this.rng.nextDouble() < 0.5) continue;

      if (ch === 'C') {
        const pool = consonants.filter((c) => (!seenVowel ? c.allowOnset : c.allowCoda));
        const picked = this.pickWeightedPhoneme(pool.length > 0 ? pool : consonants);
        if (picked) out.push(picked.symbol);
      } else if (ch === 'V') {
        seenVowel = true;
        const picked = this.pickWeightedPhoneme(vowels);
        if (picked) out.push(picked.symbol);
      } else {
        out.push(ch);
      }
    }
    return out;
  }

  private weightedPickTemplate<T extends { weight: number }>(items: T[]): T {
    let total = items.reduce((acc, it) => acc + Math.max(0, it.weight), 0);
    if (total <= 0) total = items.length;
    const r = this.rng.next(1, total + 1);
    let acc = 0;
    for (const it of items) {
      acc += Math.max(0, it.weight);
      if (r <= acc) return it;
    }
    return items[items.length - 1];
  }

  private pickWeightedPhoneme(items: Phoneme[]): Phoneme | null {
    if (items.length === 0) return null;
    return this.weightedPickTemplate(items);
  }
}

export interface ISyntaxGeneratorModule {
  id: string;
  name: string;
  description: string;
  create: (
    lexicon: InMemoryLexicon,
    wordOrder: WordOrder,
    clauseTemplate: ClauseTemplate,
    syntaxConfig?: SyntaxConfig
  ) => ConfigurableSyntaxGenerator;
}

export interface IMorphologyRealizerModule {
  id: string;
  name: string;
  description: string;
  create: (lexicon: InMemoryLexicon, affixRules: AffixRule[], phonemes?: Phoneme[]) => Morphology;
}

export interface IOrthographyRendererModule {
  id: string;
  name: string;
  description: string;
  create: (
    rules: OrthographyRule[],
    exceptions: OrthographyException[],
    capitalization: CapitalizationMode
  ) => Orthography;
}

class HeadFinalRichSyntaxGenerator extends ConfigurableSyntaxGenerator {
  public override realize(spec: SentenceSpec, rng: RNG): SyntaxTree {
    const boostedSpec: SentenceSpec = {
      ...spec,
      approxWords: Math.max(spec.approxWords, 5),
    };
    return super.realize(boostedSpec, rng);
  }
}

class PhraseStructureSyntaxGenerator extends ConfigurableSyntaxGenerator {
  private readonly lexRef: InMemoryLexicon;

  constructor(
    lexicon: InMemoryLexicon,
    wordOrder: WordOrder = 'SVO',
    clauseTemplate: ClauseTemplate = 'Transitive',
    syntaxConfig: SyntaxConfig = DEFAULT_SYNTAX_CONFIG
  ) {
    super(lexicon, wordOrder, clauseTemplate, syntaxConfig);
    this.lexRef = lexicon;
  }

  public override realize(spec: SentenceSpec, rng: RNG): SyntaxTree {
    const lexemes = this.lexRef.getAll();
    const conjs = lexemes.filter((l) => l.pos === 'CONJ');
    const cfg = this.syntaxConfig;
    const mood = resolveMoodFromSpec(spec);

    const forceCoord = spec.constraints?.Coordinated === 'true';
    const wantCoord =
      cfg.maxClauseDepth >= 1 &&
      conjs.length > 0 &&
      mood === 'Decl' &&
      (forceCoord || (cfg.allowEmbeddedClauses && spec.approxWords >= 7 && rng.nextDouble() < 0.25));

    if (wantCoord) {
      const c1 = this.buildPhraseClause(
        { ...spec, approxWords: Math.max(4, spec.approxWords - 2) },
        rng,
        0,
        null
      );
      const conj = conjs[rng.next(conjs.length)];
      const c2 = this.buildPhraseClause(
        { clauseType: this.clauseTemplate, approxWords: Math.max(3, spec.approxWords - 3), constraints: { Tense: spec.constraints?.Tense ?? 'Pres' } },
        rng,
        1,
        null
      );
      return new SyntaxTree(
        new SyntaxNode('CLAUSE', 'Coordinated', new FeatBundle([{ name: 'Role', value: 'CoordRoot' }]), [
          c1,
          new SyntaxNode('CONJ', conj.lemma, new FeatBundle([{ name: 'Role', value: 'Conj' }])),
          c2,
        ])
      );
    }

    return new SyntaxTree(this.buildPhraseClause(spec, rng, 0, null));
  }

  private buildPhraseClause(
    spec: SentenceSpec,
    rng: RNG,
    depth: number,
    relHead: { headLemma: string; number: string; headClass?: string } | null
  ): SyntaxNode {
    const cfg = this.syntaxConfig;
    const cfgMap = parseCustomCfgRules(cfg.customRules);
    const lexemes = this.lexRef.getAll();
    const nouns = lexemes.filter((l) => l.pos === 'N');
    const verbs = lexemes.filter((l) => l.pos === 'V');
    const adjs = lexemes.filter((l) => l.pos === 'ADJ');
    const dets = lexemes.filter((l) => l.pos === 'DET');
    const prons = lexemes.filter((l) => l.pos === 'PRON');
    const auxes = lexemes.filter((l) => l.pos === 'AUX');
    const negs = lexemes.filter((l) => l.pos === 'NEG');
    const preps = lexemes.filter((l) => l.pos === 'PREP' || l.pos === 'POSTP');
    const advs = lexemes.filter((l) => l.pos === 'ADV');
    const comps = lexemes.filter((l) => l.pos === 'COMP');
    const rels = lexemes.filter((l) => l.pos === 'REL');
    const qParts = lexemes.filter((l) => l.pos === 'Q' || l.pos === 'PART');

    const hasSemantics = lexemes.some((l) => (l.semanticTags?.length ?? 0) > 0);
    const semanticFilter = hasSemantics && spec.constraints?.SemanticFilter !== 'false';
    const trackDefiniteness = spec.constraints?.TrackDefiniteness === 'true';
    const introducedSet = new Set(
      (spec.constraints?.IntroducedLemmas ?? '')
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
    );
    const forceSubjLemma = depth === 0 ? spec.constraints?.ForceSubjLemma : undefined;

    const pick = <T,>(list: T[]): T | undefined => (list.length > 0 ? list[rng.next(list.length)] : undefined);

    const mood = depth === 0 ? resolveMoodFromSpec(spec) : 'Decl';
    const tense = spec.constraints?.Tense ?? 'Pres';
    const constrainedNumber = spec.constraints?.Number;
    const isNeg = spec.constraints?.Polarity === 'Neg' || (negs.length > 0 && rng.nextDouble() < 0.15);

    const requestedTemplate =
      spec.clauseType === 'Intransitive' || spec.clauseType === 'Copular' || spec.clauseType === 'Transitive'
        ? spec.clauseType
        : this.clauseTemplate;

    const forcePassive = spec.constraints?.Voice?.toLowerCase() === 'passive';
    const forbidPassive = spec.constraints?.Voice?.toLowerCase() === 'active';
    const isPassive =
      requestedTemplate === 'Transitive' &&
      relHead === null &&
      mood !== 'Imp' &&
      (forcePassive || (!forbidPassive && cfg.allowPassive && depth === 0 && rng.nextDouble() < 0.22));

    const maxDepth = Math.max(0, cfg.maxClauseDepth);
    const forceEmbedded =
      spec.constraints?.Embedded === 'true' || spec.constraints?.Embedded === 'Complement';
    const canEmbed =
      depth < maxDepth &&
      requestedTemplate === 'Transitive' &&
      !isPassive &&
      relHead === null &&
      mood === 'Decl' &&
      (forceEmbedded ||
        (cfg.allowEmbeddedClauses &&
          comps.length > 0 &&
          spec.constraints?.Embedded !== 'false' &&
          rng.nextDouble() < 0.28));

    const hasDirectObject = requestedTemplate === 'Transitive' && !isPassive && !canEmbed;
    const cases = resolveAlignmentCases(cfg.alignment, hasDirectObject, {
      splitErgativity: cfg.splitErgativity,
      tense,
      subjPerson: '3',
      objPerson: '3',
    });

    const pickDetForNoun = (
      rolePrefix: 'Subj' | 'Obj',
      nounLex: Lexeme | undefined,
      nounLemma: string,
      number: string,
      headClass?: string
    ): Lexeme | undefined => {
      if (dets.length === 0) return undefined;
      const isMass = nounLemma.toLowerCase() === 'water' || lexemeHasTag(nounLex, 'mass');
      let compatibleDets =
        number === 'Pl' || isMass
          ? dets.filter((d) => d.lemma.toLowerCase() !== 'a' && d.lemma.toLowerCase() !== 'an')
          : dets;

      const explicitDet = rolePrefix === 'Subj' ? spec.constraints?.SubjDet : spec.constraints?.ObjDet;
      if (explicitDet === 'def') {
        const defs = compatibleDets.filter((d) => lexemeHasTag(d, 'det:def') || d.lemma.toLowerCase() === 'the');
        if (defs.length > 0) compatibleDets = defs;
      } else if (explicitDet === 'indef') {
        const indefs = compatibleDets.filter(
          (d) => lexemeHasTag(d, 'det:indef') || d.lemma.toLowerCase() === 'a' || d.lemma.toLowerCase() === 'an'
        );
        if (indefs.length > 0) compatibleDets = indefs;
      } else if (trackDefiniteness) {
        const alreadyIntroduced = introducedSet.has(nounLemma.toLowerCase());
        const targetDetPool = alreadyIntroduced
          ? compatibleDets.filter((d) => lexemeHasTag(d, 'det:def') || d.lemma.toLowerCase() === 'the')
          : compatibleDets.filter(
              (d) => lexemeHasTag(d, 'det:indef') || d.lemma.toLowerCase() === 'a' || d.lemma.toLowerCase() === 'an'
            );
        if (targetDetPool.length > 0) compatibleDets = targetDetPool;
      }

      if (headClass) {
        const classMatched = compatibleDets.filter(
          (d) => d.lexClass?.trim().toLowerCase() === headClass.toLowerCase()
        );
        if (classMatched.length > 0) {
          compatibleDets = classMatched;
        } else {
          const classless = compatibleDets.filter((d) => !d.lexClass?.trim());
          if (classless.length > 0) compatibleDets = classless;
        }
      }

      return pick(compatibleDets.length > 0 ? compatibleDets : dets);
    };

    const buildNp = (
      rolePrefix: 'Subj' | 'Obj',
      gramCase: string,
      avoidLemma?: string,
      allowPronouns = true,
      allowRelative = true,
      requiredSemTags: readonly string[] = [],
      disjunctiveSem = false,
      forceLemma?: string
    ): { node: SyntaxNode; person: string; number: string; headLemma: string; headClass?: string; isPron: boolean; lex?: Lexeme } => {
      const eligibleProns = avoidLemma ? prons.filter((p) => p.lemma !== avoidLemma) : prons;
      const forcedPron =
        forceLemma && allowPronouns
          ? eligibleProns.find((p) => p.lemma.toLowerCase() === forceLemma.toLowerCase())
          : undefined;
      const semEligibleProns =
        semanticFilter && requiredSemTags.length > 0
          ? eligibleProns.filter((p) =>
              disjunctiveSem ? lexemeMatchesAnyTag(p, requiredSemTags) : lexemeMatchesAllTags(p, requiredSemTags)
            )
          : eligibleProns;
      const forcedNoun =
        forceLemma && !forcedPron
          ? nouns.find((n) => n.lemma.toLowerCase() === forceLemma.toLowerCase())
          : undefined;

      if (
        forcedPron ||
        (!forcedNoun &&
          allowPronouns &&
          semEligibleProns.length > 0 &&
          !trackDefiniteness &&
          rng.nextDouble() < 0.35)
      ) {
        const pron = forcedPron ?? pick(semEligibleProns)!;
        const lower = pron.lemma.toLowerCase();
        const person =
          lexemeHasTag(pron, 'pron:1sg') || lexemeHasTag(pron, 'pron:1pl') || lower === 'i' || lower === 'we'
            ? '1'
            : lexemeHasTag(pron, 'pron:2sg') || lexemeHasTag(pron, 'pron:2pl') || lower === 'you'
              ? '2'
              : '3';
        const number =
          constrainedNumber ??
          (lexemeHasTag(pron, 'pron:1pl') ||
          lexemeHasTag(pron, 'pron:2pl') ||
          lexemeHasTag(pron, 'pron:3pl') ||
          lower === 'they' ||
          lower === 'we' ||
          lower === 'you'
            ? 'Pl'
            : 'Sing');
        const pronClass = pron.lexClass?.trim();
        const pronFeats: Feat[] = [
          { name: 'Role', value: rolePrefix },
          { name: 'Person', value: person },
          { name: 'Number', value: number },
          { name: 'Case', value: gramCase },
        ];
        if (pronClass) pronFeats.push({ name: 'Class', value: pronClass });
        const pronNode = new SyntaxNode('PRON', pron.lemma, new FeatBundle(pronFeats));
        return { node: pronNode, person, number, headLemma: pron.lemma, headClass: pronClass, isPron: true, lex: pron };
      }

      let pool = avoidLemma ? nouns.filter((n) => n.lemma !== avoidLemma) : nouns;
      if (forcedNoun) {
        pool = [forcedNoun];
      } else if (semanticFilter && requiredSemTags.length > 0) {
        pool = filterNounsBySelection(pool.length > 0 ? pool : nouns, requiredSemTags, disjunctiveSem, semanticFilter);
      }
      const noun = pick(pool.length > 0 ? pool : nouns);
      const nounLemma = noun?.lemma ?? 'person';
      const headClass = noun?.lexClass?.trim();
      const number = constrainedNumber ?? (rng.nextDouble() < 0.35 ? 'Pl' : 'Sing');

      const preferBareIncorpObj = Boolean(
        cfg.allowNounIncorporation &&
        rolePrefix === 'Obj' &&
        !trackDefiniteness &&
        !spec.constraints?.ObjDet &&
        rng.nextDouble() < 0.65
      );

      let detNode: SyntaxNode | null = null;
      const det = preferBareIncorpObj ? undefined : pickDetForNoun(rolePrefix, noun, nounLemma, number, headClass);
      if (det) {
        const detFeats: Feat[] = [
          { name: 'Role', value: 'Det' },
          { name: 'Number', value: number },
        ];
        if (headClass) detFeats.push({ name: 'Class', value: headClass });
        detNode = new SyntaxNode('DET', det.lemma, new FeatBundle(detFeats));
      }

      let adjNode: SyntaxNode | null = null;
      if (!preferBareIncorpObj && spec.approxWords >= 4 && adjs.length > 0 && rng.nextDouble() < 0.65) {
        const adj = pick(adjs)!;
        const adjFeats: Feat[] = [
          { name: 'Role', value: 'Mod' },
          { name: 'Number', value: number },
        ];
        if (headClass) adjFeats.push({ name: 'Class', value: headClass });
        adjNode = new SyntaxNode('ADJ', adj.lemma, new FeatBundle(adjFeats));
      }

      const nFeats: Feat[] = [
        { name: 'Role', value: rolePrefix },
        { name: 'Person', value: '3' },
        { name: 'Number', value: number },
        { name: 'Case', value: gramCase },
      ];
      if (headClass) nFeats.push({ name: 'Class', value: headClass });
      const nounNode = new SyntaxNode('N', nounLemma, new FeatBundle(nFeats));

      let relCp: SyntaxNode | null = null;
      const forceRel = spec.constraints?.Relative === 'true' && rolePrefix === 'Subj';
      const wantRel =
        allowRelative &&
        depth < maxDepth &&
        relHead === null &&
        rolePrefix === 'Subj' &&
        (forceRel ||
          (cfg.allowRelativeClauses &&
            rels.length + comps.length > 0 &&
            spec.constraints?.Relative !== 'false' &&
            rng.nextDouble() < 0.25));

      if (wantRel) {
        const relWord = rels[0] ?? comps[0];
        const innerClause = this.buildPhraseClause(
          {
            clauseType: 'Transitive',
            approxWords: 3,
            constraints: {
              Tense: tense,
              Voice: 'Active',
              Relative: 'false',
              Embedded: 'false',
              SemanticFilter: spec.constraints?.SemanticFilter ?? 'true',
              ...(trackDefiniteness ? { TrackDefiniteness: 'true', IntroducedLemmas: spec.constraints?.IntroducedLemmas ?? '' } : {}),
            },
          },
          rng,
          depth + 1,
          { headLemma: nounLemma, number, headClass }
        );
        const relChildren: SyntaxNode[] = [];
        if (cfg.adpositionType === 'Postposition' && this.wordOrder === 'SOV') {
          relChildren.push(innerClause);
          if (relWord) relChildren.push(new SyntaxNode(relWord.pos, relWord.lemma, new FeatBundle([{ name: 'Role', value: 'Rel' }])));
        } else {
          if (relWord) relChildren.push(new SyntaxNode(relWord.pos, relWord.lemma, new FeatBundle([{ name: 'Role', value: 'Rel' }])));
          relChildren.push(innerClause);
        }
        relCp = new SyntaxNode('CP', 'RelCP', new FeatBundle([{ name: 'Role', value: 'RelCP' }]), relChildren);
      }

      const children: SyntaxNode[] = [];
      const customNp = cfgMap.get('NP');
      if (customNp) {
        for (const sym of customNp) {
          if (sym === 'DET' && detNode) children.push(detNode);
          else if (sym === 'ADJ' && adjNode) children.push(adjNode);
          else if (sym === 'N') children.push(nounNode);
          else if ((sym === 'REL' || sym === 'CP') && relCp) children.push(relCp);
        }
        if (!children.includes(nounNode)) children.push(nounNode);
        if (detNode && !children.includes(detNode)) children.unshift(detNode);
        if (adjNode && !children.includes(adjNode)) children.push(adjNode);
        if (relCp && !children.includes(relCp)) children.push(relCp);
      } else {
        if (detNode && cfg.determinerOrder === 'BeforeNoun') children.push(detNode);
        if (relCp && cfg.adpositionType === 'Postposition' && this.wordOrder === 'SOV') children.push(relCp);
        if (adjNode && cfg.adjectiveOrder === 'BeforeNoun') children.push(adjNode);
        children.push(nounNode);
        if (adjNode && cfg.adjectiveOrder === 'AfterNoun') children.push(adjNode);
        if (detNode && cfg.determinerOrder === 'AfterNoun') children.push(detNode);
        if (relCp && !(cfg.adpositionType === 'Postposition' && this.wordOrder === 'SOV')) children.push(relCp);
      }

      const np = new SyntaxNode(
        'NP',
        `${rolePrefix}NP`,
        new FeatBundle([{ name: 'Role', value: `${rolePrefix}NP` }]),
        children
      );
      return { node: np, person: '3', number, headLemma: nounLemma, headClass, isPron: false, lex: noun };
    };

    const subjVerbCandidates = verbs.filter((v) => v.lemma !== 'be');
    const anySubjReqs = [...new Set(subjVerbCandidates.flatMap((v) => getLexemePrefixedTags(v, 'subj')))];
    const subjReqTags =
      requestedTemplate === 'Copular'
        ? []
        : isPassive
          ? ['concrete']
          : anySubjReqs;

    const subj = relHead
      ? {
          node: null as SyntaxNode | null,
          person: '3',
          number: relHead.number,
          headLemma: relHead.headLemma,
          headClass: relHead.headClass,
          isPron: false,
          lex: this.lexRef.resolveExact(relHead.headLemma),
        }
      : buildNp(
          'Subj',
          cases.subjCase,
          undefined,
          spec.constraints?.Relative !== 'true',
          true,
          subjReqTags,
          true,
          forceSubjLemma
        );

    const rawVerbPool =
      requestedTemplate === 'Copular'
        ? verbs.filter((v) => v.lemma === 'be')
        : verbs.filter((v) => v.lemma !== 'be');
    const verbPool =
      requestedTemplate === 'Copular'
        ? rawVerbPool
        : filterCompatibleVerbsForSubject(rawVerbPool, isPassive ? undefined : subj.lex, semanticFilter);
    const chosenVerbLex =
      requestedTemplate === 'Copular'
        ? this.lexRef.resolveExact('be')
        : pick(verbPool.length > 0 ? verbPool : verbs);
    const chosenVerb = chosenVerbLex?.lemma ?? (requestedTemplate === 'Copular' ? 'be' : 'see');
    const verbClass = chosenVerbLex?.lexClass?.trim();
    const objReqTags = getLexemePrefixedTags(chosenVerbLex, 'obj');

    let obj: { node: SyntaxNode; person: string; number: string; headLemma: string; headClass?: string; isPron: boolean; lex?: Lexeme } | null = null;
    let cpObj: SyntaxNode | null = null;
    let agentPp: SyntaxNode | null = null;

    if (canEmbed) {
      const compLex = comps[0];
      const embeddedClause = this.buildPhraseClause(
        {
          clauseType: 'Transitive',
          approxWords: Math.max(3, spec.approxWords - 2),
          constraints: {
            Tense: tense,
            Voice: 'Active',
            Embedded: 'false',
            SemanticFilter: spec.constraints?.SemanticFilter ?? 'true',
            ...(trackDefiniteness ? { TrackDefiniteness: 'true', IntroducedLemmas: spec.constraints?.IntroducedLemmas ?? '' } : {}),
          },
        },
        rng,
        depth + 1,
        null
      );
      const cpChildren: SyntaxNode[] = [];
      if (cfg.adpositionType === 'Postposition' && this.wordOrder === 'SOV') {
        cpChildren.push(embeddedClause);
        if (compLex) cpChildren.push(new SyntaxNode('COMP', compLex.lemma, new FeatBundle([{ name: 'Role', value: 'Comp' }])));
      } else {
        if (compLex) cpChildren.push(new SyntaxNode('COMP', compLex.lemma, new FeatBundle([{ name: 'Role', value: 'Comp' }])));
        cpChildren.push(embeddedClause);
      }
      cpObj = new SyntaxNode('CP', 'CompCP', new FeatBundle([{ name: 'Role', value: 'CompCP' }]), cpChildren);
    } else if (isPassive) {
      if (spec.approxWords >= 5 && preps.length > 0 && nouns.length > 0) {
        const agentPrep = preps.find((p) => p.lemma.toLowerCase() === 'by') ?? pick(preps)!;
        const agentReqs = getLexemePrefixedTags(agentPrep, 'pp');
        const agentNp = buildNp('Obj', cases.obliqueCase, subj.headLemma, true, false, agentReqs, true);
        const prepLeaf = new SyntaxNode(agentPrep.pos, agentPrep.lemma, new FeatBundle([{ name: 'Role', value: 'Prep' }]));
        const ppChildren = cfg.adpositionType === 'Postposition' ? [agentNp.node, prepLeaf] : [prepLeaf, agentNp.node];
        agentPp = new SyntaxNode('PP', 'AgentPP', new FeatBundle([{ name: 'Role', value: 'PP' }]), ppChildren);
      }
    } else if (requestedTemplate === 'Transitive') {
      obj = buildNp('Obj', cases.objCase, subj.headLemma, objReqTags.length === 0, false, objReqTags, true);
    }

    if (cfg.splitErgativity === 'PersonHierarchy') {
      const hCases = resolveAlignmentCases(cfg.alignment, hasDirectObject, {
        splitErgativity: cfg.splitErgativity,
        tense,
        subjPerson: subj.person,
        objPerson: obj?.person ?? '3',
      });
      const patchHeadCase = (npNode: SyntaxNode | null, newCase: string) => {
        if (!npNode) return;
        const leaf = (npNode.pos === 'N' || npNode.pos === 'PRON')
          ? npNode
          : npNode.children.find((c) => c.pos === 'N' || c.pos === 'PRON');
        if (!leaf) return;
        const cFeat = leaf.features.items.find((f) => f.name === 'Case');
        if (cFeat) cFeat.value = newCase;
      };
      patchHeadCase(subj.node, hCases.subjCase);
      if (obj) patchHeadCase(obj.node, hCases.objCase);
    }

    const objIsBareNoun = Boolean(
      obj &&
      !obj.isPron &&
      (obj.node.pos === 'N' || (obj.node.pos === 'NP' && obj.node.children.length === 1 && obj.node.children[0].pos === 'N'))
    );
    const objIncorporated = Boolean(
      cfg.allowNounIncorporation &&
      requestedTemplate === 'Transitive' &&
      !isPassive &&
      !canEmbed &&
      objIsBareNoun &&
      obj
    );

    const beLex = this.lexRef.resolveExact('be');
    const wantFutureAux = tense === 'Fut' && auxes.some((a) => a.lemma === 'will') && mood !== 'Imp';
    const doAux = auxes.find((a) => a.lemma === 'do');
    const advNode =
      advs.length > 0 && spec.approxWords >= 5 && rng.nextDouble() < 0.45
        ? new SyntaxNode('ADV', pick(advs)!.lemma, new FeatBundle([{ name: 'Role', value: 'AdvMod' }]))
        : null;

    const effSubjPerson = mood === 'Imp' ? '2' : subj.person;
    const effSubjNumber = mood === 'Imp' ? 'Sing' : subj.number;

    const appendPolypersonal = (feats: Feat[]) => {
      if (objIncorporated && obj) {
        feats.push({ name: 'IncObj', value: obj.headLemma });
        if (!cfg.polypersonalAgreement) {
          feats.push({ name: 'ObjectNumber', value: obj.number });
        }
      }
      if (!cfg.polypersonalAgreement) return;
      feats.push({ name: 'SubjAgr', value: formatAgrCode(effSubjPerson, effSubjNumber) });
      if (obj) {
        feats.push(
          { name: 'ObjectPerson', value: obj.person },
          { name: 'ObjectNumber', value: obj.number },
          { name: 'ObjAgr', value: formatAgrCode(obj.person, obj.number) }
        );
        if (obj.headClass) feats.push({ name: 'ObjectClass', value: obj.headClass });
      }
    };

    let frontedAuxOrVerb: SyntaxNode | null = null;
    const vpChildren: SyntaxNode[] = [];
    const wantInversion = mood === 'YNQuestion' && cfg.questionStrategy === 'Inversion';

    if (isPassive && beLex) {
      if (wantFutureAux) {
        const willNode = new SyntaxNode('AUX', 'will', new FeatBundle([{ name: 'Role', value: 'Aux' }, { name: 'Tense', value: 'Pres' }]));
        if (wantInversion) frontedAuxOrVerb = willNode;
        else vpChildren.push(willNode);
        if (isNeg && negs.length > 0) {
          vpChildren.push(new SyntaxNode('NEG', negs[0].lemma, new FeatBundle([{ name: 'Role', value: 'Neg' }])));
        }
        vpChildren.push(new SyntaxNode('V', beLex.lemma, new FeatBundle([{ name: 'Role', value: 'PassiveAux' }, { name: 'Finiteness', value: 'Bare' }])));
      } else {
        const beFeats: Feat[] = [
          { name: 'Role', value: 'PassiveAux' },
          { name: 'Tense', value: tense },
          { name: 'Person', value: effSubjPerson },
          { name: 'Number', value: effSubjNumber },
        ];
        if (tense === 'Pres' && effSubjPerson === '3' && effSubjNumber === 'Sing') {
          beFeats.push({ name: 'Agreement', value: '3sg' });
        }
        const beNode = new SyntaxNode('V', beLex.lemma, new FeatBundle(beFeats));
        if (wantInversion) frontedAuxOrVerb = beNode;
        else vpChildren.push(beNode);
        if (isNeg && negs.length > 0) {
          vpChildren.push(new SyntaxNode('NEG', negs[0].lemma, new FeatBundle([{ name: 'Role', value: 'Neg' }])));
        }
      }
      if (advNode) vpChildren.push(advNode);
      const partFeats: Feat[] = [
        { name: 'Role', value: 'Verb' },
        { name: 'Voice', value: 'Passive' },
        { name: 'Aspect', value: 'Part' },
        { name: 'Finiteness', value: 'Part' },
      ];
      if (verbClass) partFeats.push({ name: 'Class', value: verbClass });
      if (subj.headClass) partFeats.push({ name: 'SubjectClass', value: subj.headClass });
      vpChildren.push(new SyntaxNode('V', chosenVerb, new FeatBundle(partFeats)));
    } else if (mood === 'Imp') {
      if (isNeg && negs.length > 0 && chosenVerb !== 'be' && doAux) {
        vpChildren.push(new SyntaxNode('AUX', doAux.lemma, new FeatBundle([{ name: 'Role', value: 'Aux' }, { name: 'Mood', value: 'Imp' }, { name: 'Finiteness', value: 'Bare' }])));
        vpChildren.push(new SyntaxNode('NEG', negs[0].lemma, new FeatBundle([{ name: 'Role', value: 'Neg' }])));
      }
      if (advNode) vpChildren.push(advNode);
      const impFeats: Feat[] = [
        { name: 'Role', value: requestedTemplate === 'Copular' ? 'Copula' : 'Verb' },
        { name: 'Mood', value: 'Imp' },
        { name: 'Finiteness', value: 'Bare' },
        { name: 'Person', value: '2' },
      ];
      if (verbClass) impFeats.push({ name: 'Class', value: verbClass });
      appendPolypersonal(impFeats);
      vpChildren.push(new SyntaxNode('V', chosenVerb, new FeatBundle(impFeats)));
      if (isNeg && negs.length > 0 && chosenVerb === 'be') {
        vpChildren.push(new SyntaxNode('NEG', negs[0].lemma, new FeatBundle([{ name: 'Role', value: 'Neg' }])));
      }
    } else if (wantFutureAux) {
      const willNode = new SyntaxNode('AUX', 'will', new FeatBundle([{ name: 'Role', value: 'Aux' }, { name: 'Tense', value: 'Pres' }]));
      if (wantInversion) frontedAuxOrVerb = willNode;
      else vpChildren.push(willNode);
      if (isNeg && negs.length > 0) {
        vpChildren.push(new SyntaxNode('NEG', negs[0].lemma, new FeatBundle([{ name: 'Role', value: 'Neg' }])));
      }
      if (advNode) vpChildren.push(advNode);
      const vBareFeats: Feat[] = [{ name: 'Role', value: 'Verb' }, { name: 'Finiteness', value: 'Bare' }];
      if (verbClass) vBareFeats.push({ name: 'Class', value: verbClass });
      appendPolypersonal(vBareFeats);
      vpChildren.push(new SyntaxNode('V', chosenVerb, new FeatBundle(vBareFeats)));
    } else if ((isNeg && negs.length > 0 || wantInversion) && chosenVerb !== 'be' && doAux) {
      const auxFeats: Feat[] = [
        { name: 'Role', value: 'Aux' },
        { name: 'Tense', value: tense },
        { name: 'Person', value: effSubjPerson },
        { name: 'Number', value: effSubjNumber },
      ];
      if (tense === 'Pres' && effSubjPerson === '3' && effSubjNumber === 'Sing') {
        auxFeats.push({ name: 'Agreement', value: '3sg' });
      }
      const doNode = new SyntaxNode('AUX', doAux.lemma, new FeatBundle(auxFeats));
      if (wantInversion) frontedAuxOrVerb = doNode;
      else vpChildren.push(doNode);
      if (isNeg && negs.length > 0) {
        vpChildren.push(new SyntaxNode('NEG', negs[0].lemma, new FeatBundle([{ name: 'Role', value: 'Neg' }])));
      }
      if (advNode) vpChildren.push(advNode);
      const vBareFeats: Feat[] = [{ name: 'Role', value: 'Verb' }, { name: 'Finiteness', value: 'Bare' }];
      if (verbClass) vBareFeats.push({ name: 'Class', value: verbClass });
      appendPolypersonal(vBareFeats);
      vpChildren.push(new SyntaxNode('V', chosenVerb, new FeatBundle(vBareFeats)));
    } else {
      if (advNode && chosenVerb !== 'be') vpChildren.push(advNode);
      const verbFeats: Feat[] = [
        { name: 'Role', value: requestedTemplate === 'Copular' ? 'Copula' : 'Verb' },
        { name: 'Tense', value: tense },
        { name: 'Person', value: effSubjPerson },
        { name: 'Number', value: effSubjNumber },
      ];
      if (tense === 'Pres' && effSubjPerson === '3' && effSubjNumber === 'Sing') {
        verbFeats.push({ name: 'Agreement', value: '3sg' });
      }
      if (isPassive) {
        verbFeats.push({ name: 'Voice', value: 'Passive' }, { name: 'Aspect', value: 'Part' });
      }
      if (verbClass) verbFeats.push({ name: 'Class', value: verbClass });
      if (subj.headClass) verbFeats.push({ name: 'SubjectClass', value: subj.headClass });
      appendPolypersonal(verbFeats);
      const finiteV = new SyntaxNode('V', chosenVerb, new FeatBundle(verbFeats));
      if (wantInversion && chosenVerb === 'be') {
        frontedAuxOrVerb = finiteV;
      } else {
        vpChildren.push(finiteV);
      }
      if (isNeg && negs.length > 0 && chosenVerb === 'be') {
        vpChildren.push(new SyntaxNode('NEG', negs[0].lemma, new FeatBundle([{ name: 'Role', value: 'Neg' }])));
      }
      if (advNode && chosenVerb === 'be') vpChildren.push(advNode);
    }

    const vNode =
      vpChildren.length === 0
        ? null
        : vpChildren.length === 1
          ? vpChildren[0]
          : new SyntaxNode('VP', 'VP', new FeatBundle([{ name: 'Role', value: 'VP' }]), vpChildren);

    const predFeats: Feat[] = [
      { name: 'Role', value: 'Pred' },
      { name: 'Number', value: effSubjNumber },
    ];
    if (subj.headClass) predFeats.push({ name: 'Class', value: subj.headClass });

    const dropSubj =
      mood === 'Imp' ||
      (cfg.proDrop && subj.isPron && spec.constraints?.ProDrop !== 'false');
    const dropObj =
      Boolean(obj && obj.isPron && cfg.proDrop && cfg.polypersonalAgreement && spec.constraints?.ProDrop !== 'false');

    const roles: Record<string, SyntaxNode> = {};
    if (!dropSubj && subj.node) roles.S = subj.node;
    if (vNode) roles.V = vNode;

    if (cpObj) {
      roles.O = cpObj;
    } else if (requestedTemplate === 'Copular') {
      roles.O = new SyntaxNode('ADJ', pick(adjs)?.lemma ?? 'small', new FeatBundle(predFeats));
    } else if (obj && !dropObj && !objIncorporated) {
      roles.O = obj.node;
    }

    const customClause = cfgMap.get('CLAUSE');
    const canonical: Record<WordOrder, string[]> = {
      SVO: ['S', 'V', 'O'],
      SOV: ['S', 'O', 'V'],
      VSO: ['V', 'S', 'O'],
      VOS: ['V', 'O', 'S'],
      OVS: ['O', 'V', 'S'],
      OSV: ['O', 'S', 'V'],
    };

    const clauseOrder = customClause
      ? customClause
      : wantInversion && !frontedAuxOrVerb
        ? ['V', 'S', 'O']
        : canonical[this.wordOrder];

    const clauseFeats: Feat[] = [];
    if (depth > 0) clauseFeats.push({ name: 'Role', value: 'EmbeddedClause' });
    if (mood !== 'Decl') clauseFeats.push({ name: 'Mood', value: mood });
    if (isPassive) clauseFeats.push({ name: 'Voice', value: 'Passive' });
    if (cfg.alignment !== 'NomAcc') clauseFeats.push({ name: 'Alignment', value: cfg.alignment });
    if (cfg.splitErgativity && cfg.splitErgativity !== 'None') {
      clauseFeats.push({ name: 'Split', value: cfg.splitErgativity });
    }

    const root = new SyntaxNode(
      'CLAUSE',
      isPassive ? 'Passive' : requestedTemplate,
      new FeatBundle(clauseFeats)
    );
    if (frontedAuxOrVerb) {
      root.children.push(frontedAuxOrVerb);
    }

    let appendedPp = false;
    let extraPp: SyntaxNode | null = agentPp;
    if (!extraPp && !canEmbed && spec.approxWords >= 6 && preps.length > 0 && nouns.length > 0) {
      const ppCandidates = preps.filter((p) => p.lemma.toLowerCase() !== 'by');
      const prep = pick(ppCandidates.length > 0 ? ppCandidates : preps)!;
      const ppReqs = getLexemePrefixedTags(prep, 'pp');
      const pobj = buildNp('Obj', cases.obliqueCase, subj.headLemma, ppReqs.length === 0, false, ppReqs, true);
      const prepLeaf = new SyntaxNode(prep.pos, prep.lemma, new FeatBundle([{ name: 'Role', value: 'Prep' }]));
      const customPp = cfgMap.get('PP');
      const ppChildren = customPp
        ? customPp.flatMap((sym) =>
            sym === 'NP' ? [pobj.node] : sym === 'PREP' || sym === 'POSTP' ? [prepLeaf] : []
          )
        : cfg.adpositionType === 'Postposition'
          ? [pobj.node, prepLeaf]
          : [prepLeaf, pobj.node];
      extraPp = new SyntaxNode('PP', 'PP', new FeatBundle([{ name: 'Role', value: 'PP' }]), ppChildren);
    }

    for (const r of clauseOrder) {
      if (roles[r]) root.children.push(roles[r]);
      else if (r === 'PP' && extraPp && !appendedPp) {
        root.children.push(extraPp);
        appendedPp = true;
      } else if (r === 'CP' && cpObj && !root.children.includes(cpObj)) {
        root.children.push(cpObj);
      }
    }
    if (extraPp && !appendedPp) {
      root.children.push(extraPp);
    }

    if (mood === 'YNQuestion' && cfg.questionStrategy === 'Particle' && qParts.length > 0) {
      const qLeaf = new SyntaxNode(qParts[0].pos, qParts[0].lemma, new FeatBundle([{ name: 'Role', value: 'QPart' }]));
      if (this.wordOrder === 'VSO' || this.wordOrder === 'VOS') {
        root.children.unshift(qLeaf);
      } else {
        root.children.push(qLeaf);
      }
    }

    return root;
  }
}

class ReduplicativePluralMorphology extends Morphology {
  public override inflectNode(node: SyntaxNode): MorphemeToken[] {
    const tokens = super.inflectNode(node);
    if (node.pos === 'N' && node.features.has('Number', 'Pl')) {
      const stem = tokens.find((t) => t.morpheme.id === 'STEM');
      if (stem && stem.underlyingPhones.length >= 2) {
        const redup = stem.underlyingPhones.slice(0, 2);
        return [
          {
            morpheme: { id: 'REDUP_PL', gloss: 'PL.REDUP', underlyingPhones: redup },
            underlyingPhones: redup,
          },
          ...tokens,
        ];
      }
    }
    return tokens;
  }

  public override realizeForPreview(lemma: string, pos: string, features: FeatBundle): string {
    const base = super.realizeForPreview(lemma, pos, features);
    if (pos === 'N' && features.has('Number', 'Pl')) {
      const parts = Morphology.splitPhones(this.lexicon.resolve(lemma).rootPhones.UR ?? lemma);
      if (parts.length >= 2) return `${parts.slice(0, 2).join(' ')} ${base}`;
    }
    return base;
  }
}

class IpaBroadOrthography extends Orthography {
  public override renderWithTokens(surfacePhones: string): OrthographyResult {
    const base = super.renderWithTokens(surfacePhones);
    const words = surfacePhones.trim().split(/\s+/).filter(Boolean);
    const ipaText = words.length > 0 ? `/${words.join(' ')}/` : '';
    return {
      text: ipaText,
      tokens: base.tokens,
    };
  }
}

class MorphophonemicOrthography extends Orthography {
  private inflectRegularSpelling(baseSpelling: string, ctx: RealizedWordContext): string {
    const feats = ctx.features;
    if (!feats) return baseSpelling;

    const isPluralN = ctx.pos === 'N' && feats.has('Number', 'Pl');
    const is3sgPres =
      (ctx.pos === 'V' || ctx.pos === 'AUX') &&
      feats.has('Tense', 'Pres') &&
      feats.has('Person', '3') &&
      feats.has('Number', 'Sing');
    const isPastV = (ctx.pos === 'V' || ctx.pos === 'AUX') && feats.has('Tense', 'Past');
    const isPartV =
      ctx.pos === 'V' &&
      (feats.has('Aspect', 'Part') || feats.has('Voice', 'Passive')) &&
      !feats.has('Finiteness', 'Bare');

    if (isPluralN || is3sgPres) {
      if (/(s|x|z|ch|sh)$/i.test(baseSpelling)) return `${baseSpelling}es`;
      if (/[^aeiou]y$/i.test(baseSpelling)) return `${baseSpelling.slice(0, -1)}ies`;
      return `${baseSpelling}s`;
    }

    if (isPastV || isPartV) {
      if (baseSpelling.endsWith('e')) return `${baseSpelling}d`;
      if (/[^aeiou]y$/i.test(baseSpelling)) return `${baseSpelling.slice(0, -1)}ied`;
      return `${baseSpelling}ed`;
    }

    return baseSpelling;
  }

  public override renderWordsWithTokens(words: readonly RealizedWordContext[]): OrthographyResult {
    if (words.length === 0) return { text: '', tokens: [] };

    const mappedWords: string[] = [];
    const tokens: GraphemeToken[] = [];

    words.forEach((ctx, wordIndex) => {
      const cleanSurface = ctx.surface.replace(/ˈ/g, '');
      const excepted =
        this.exceptions.find((e) => e.input === ctx.surface) ??
        this.exceptions.find((e) => e.input.replace(/ˈ/g, '') === cleanSurface);

      let wordText: string;
      let graphemes: string[];

      if (excepted) {
        wordText = excepted.output;
        graphemes = [...excepted.output];
      } else if (ctx.spelling && ctx.spelling.trim() && !ctx.isIrregular) {
        wordText = this.inflectRegularSpelling(ctx.spelling.trim(), ctx);
        graphemes = [...wordText];
      } else {
        const detailed = this.mapWordDetailed(ctx.surface);
        wordText = detailed.wordText;
        graphemes = detailed.graphemes;
      }

      mappedWords.push(wordText);
      graphemes.forEach((g, idx) => {
        let positionInWord: GraphemeToken['positionInWord'] = 'medial';
        if (graphemes.length === 1) positionInWord = 'isolated';
        else if (idx === 0) positionInWord = 'initial';
        else if (idx === graphemes.length - 1) positionInWord = 'final';

        tokens.push({
          id: g.toLowerCase(),
          grapheme: g,
          wordIndex,
          positionInWord,
        });
      });
    });

    const text = this.applyCapitalization(mappedWords.join(' '));
    return { text, tokens };
  }
}

export const BUILTIN_SYNTAX_MODULES: readonly ISyntaxGeneratorModule[] = [
  {
    id: 'configurable-syntax',
    name: 'Configurable Syntax (Default)',
    description: 'Standard SVO/SOV/VSO clause planner with NP modifier order, case alignment, and mood.',
    create: (lex, wo, ct, cfg) => new ConfigurableSyntaxGenerator(lex, wo, ct, cfg),
  },
  {
    id: 'rich-np-syntax',
    name: 'Expanded Modifier Syntax',
    description: 'Always expands subject/object NPs with adjective modifiers regardless of word target.',
    create: (lex, wo, ct, cfg) => new HeadFinalRichSyntaxGenerator(lex, wo, ct, cfg),
  },
  {
    id: 'phrase-structure-syntax',
    name: 'Living-Language Phrase Structure (DET, PRON, AUX, PP, CP)',
    description: 'Recursive clauses supporting determiners, pronouns, alignment, passive voice, questions, auxiliaries, and PPs.',
    create: (lex, wo, ct, cfg) => new PhraseStructureSyntaxGenerator(lex, wo, ct, cfg),
  },
];

export const BUILTIN_MORPHOLOGY_MODULES: readonly IMorphologyRealizerModule[] = [
  {
    id: 'standard-morphology',
    name: 'Affixation Realizer (Default)',
    description: 'Lexicon-backed stem, irregular suppletion, and conditioned prefix/suffix allomorphy.',
    create: (lex, affixes, phonemes = []) => new Morphology(lex, affixes, phonemes),
  },
  {
    id: 'reduplicative-plural',
    name: 'CV Reduplication + Affixes',
    description: 'Prepends initial CV stem reduplication for Number=Pl alongside active affixes.',
    create: (lex, affixes, phonemes = []) => new ReduplicativePluralMorphology(lex, affixes, phonemes),
  },
];

export const BUILTIN_ORTHOGRAPHY_MODULES: readonly IOrthographyRendererModule[] = [
  {
    id: 'standard-orthography',
    name: 'Rule-Driven Orthography (Default)',
    description: 'Context-sensitive grapheme rules, exceptions, and capitalization.',
    create: (rules, exc, cap) => new Orthography(rules, exc, cap),
  },
  {
    id: 'morphophonemic-orthography',
    name: 'Morphophonemic / Deep Orthography (English-Style)',
    description: 'Uses lexical historical spellings + morphological spelling rules alongside surface phonological exceptions.',
    create: (rules, exc, cap) => new MorphophonemicOrthography(rules, exc, cap),
  },
  {
    id: 'ipa-broad',
    name: 'IPA Broad Transcription',
    description: 'Renders surface phonemic output wrapped in /.../ slashes for linguistic inspection.',
    create: (rules, exc, cap) => new IpaBroadOrthography(rules, exc, cap),
  },
];

export const BUILTIN_PLUGIN_PHONO_RULES: readonly PluginPhonoRule[] = [
  {
    id: 'intervocalic-stop-lenition',
    name: 'Intervocalic Stop Voicing',
    description: 'Voiceless stops become voiced between vowels (p→b, t→d, k→g / V__V).',
    apply: (phones, inventory, stressed) => {
      const pairs: Array<[string, string]> = [
        ['p', 'b'],
        ['t', 'd'],
        ['k', 'g'],
      ];
      let cur = [...phones];
      for (const [src, dst] of pairs) {
        cur = applyRuleSpec(
          { name: 'Lenition', target: src, replacement: dst, prevPhone: 'V', nextPhone: 'V', enabled: true },
          cur,
          inventory,
          stressed
        );
      }
      return cur;
    },
  },
  {
    id: 'final-obstruent-devoicing',
    name: 'Word-Final Obstruent Devoicing',
    description: 'Voiced stops/fricatives devoice word-finally (b→p, d→t, g→k, z→s / __#).',
    apply: (phones, inventory, stressed) => {
      const pairs: Array<[string, string]> = [
        ['b', 'p'],
        ['d', 't'],
        ['g', 'k'],
        ['z', 's'],
        ['v', 'f'],
      ];
      let cur = [...phones];
      for (const [src, dst] of pairs) {
        cur = applyRuleSpec(
          { name: 'FinalDevoicing', target: src, replacement: dst, prevPhone: null, nextPhone: '#', enabled: true },
          cur,
          inventory,
          stressed
        );
      }
      return cur;
    },
  },
  {
    id: 'unstressed-vowel-reduction',
    name: 'Unstressed Vowel Reduction (-> ə)',
    description: 'Reduces unstressed vowels to ə when StressPattern is active ([-stressed]).',
    apply: (phones, inventory, stressed) => {
      if (!stressed || stressed.size === 0) return [...phones];
      return applyRuleSpec(
        {
          name: 'SchwaReduction',
          target: 'V',
          replacement: 'ə',
          prevPhone: null,
          nextPhone: null,
          condition: '[-stressed]',
          enabled: true,
        },
        phones,
        inventory,
        stressed
      );
    },
  },
];

export const DEFAULT_PIPELINE_SELECTION: PipelineSelection = {
  syntaxGeneratorId: 'configurable-syntax',
  morphologyRealizerId: 'standard-morphology',
  orthographyRendererId: 'standard-orthography',
  enabledPhonoPluginRules: [],
};

let customPluginPhonoRules: PluginPhonoRule[] = [];

export function setCustomPluginPhonoRules(rules: readonly PluginPhonoRule[]): void {
  customPluginPhonoRules = [...rules];
}

export function getAllPluginPhonoRules(): readonly PluginPhonoRule[] {
  const merged: PluginPhonoRule[] = [...BUILTIN_PLUGIN_PHONO_RULES];
  for (const r of customPluginPhonoRules) {
    const idx = merged.findIndex((x) => x.id.toLowerCase() === r.id.toLowerCase());
    if (idx >= 0) merged[idx] = r;
    else merged.push(r);
  }
  return merged;
}

export class PluginOverlayOrthography extends Orthography {
  private readonly prefix: string;
  private readonly suffix: string;

  constructor(
    rules: OrthographyRule[],
    exceptions: OrthographyException[],
    capitalization: CapitalizationMode,
    prefix = '',
    suffix = ''
  ) {
    super(rules, exceptions, capitalization);
    this.prefix = prefix;
    this.suffix = suffix;
  }

  public override renderWithTokens(surfacePhones: string): OrthographyResult {
    const base = super.renderWithTokens(surfacePhones);
    if (!base.text || (!this.prefix && !this.suffix)) return base;
    return {
      text: `${this.prefix}${base.text}${this.suffix}`,
      tokens: base.tokens,
    };
  }
}

let customPluginOrthographyModules: IOrthographyRendererModule[] = [];

export function setCustomPluginOrthographyModules(modules: readonly IOrthographyRendererModule[]): void {
  customPluginOrthographyModules = [...modules];
}

export function getAllOrthographyModules(): readonly IOrthographyRendererModule[] {
  const merged: IOrthographyRendererModule[] = [...BUILTIN_ORTHOGRAPHY_MODULES];
  for (const m of customPluginOrthographyModules) {
    const idx = merged.findIndex((x) => x.id.toLowerCase() === m.id.toLowerCase());
    if (idx >= 0) merged[idx] = m;
    else merged.push(m);
  }
  return merged;
}

export interface PluginValidationRuleSpec {
  id: string;
  name: string;
  description: string;
  severity: 'error' | 'warning';
  subsystem: DiagnosticIssue['subsystem'];
  enabled: boolean;
  scope: 'lexemes' | 'phonemes' | 'orthography' | 'writingSystem' | 'project';
  targetField: string;
  matchRegex?: string;
  mustMatch?: boolean;
  minCount?: number | null;
  maxCount?: number | null;
  messageTemplate: string;
}

let customPluginValidationRules: PluginValidationRuleSpec[] = [];

export function setCustomPluginValidationRules(rules: readonly PluginValidationRuleSpec[]): void {
  customPluginValidationRules = [...rules];
}

export function getCustomPluginValidationRules(): readonly PluginValidationRuleSpec[] {
  return customPluginValidationRules;
}

function formatValidationTemplate(
  template: string,
  vars: Record<string, string | number>
): string {
  let out = template;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replace(new RegExp(`\\{${k}\\}`, 'gi'), String(v ?? ''));
  }
  return out;
}

export function evaluatePluginValidationRules(
  state: LanguageProjectState,
  rules: readonly PluginValidationRuleSpec[]
): DiagnosticIssue[] {
  const issues: DiagnosticIssue[] = [];
  for (const rule of rules) {
    if (!rule.enabled) continue;
    const severity: 'error' | 'warning' = rule.severity === 'error' ? 'error' : 'warning';
    const subsystem = rule.subsystem || 'Plugin';

    let regex: RegExp | null = null;
    if (rule.matchRegex && rule.matchRegex.trim()) {
      try {
        regex = new RegExp(rule.matchRegex);
      } catch {
        issues.push({
          severity: 'warning',
          subsystem: 'Plugin',
          message: `Plugin validation rule "${rule.name || rule.id}" has invalid regex "${rule.matchRegex}".`,
        });
        continue;
      }
    }

    const mustMatch = Boolean(rule.mustMatch);
    const scope = (rule.scope || 'lexemes').toLowerCase();
    const field = (rule.targetField || 'ur').toLowerCase();

    if (scope === 'lexemes') {
      let matchCount = 0;
      for (const lex of state.Lexemes) {
        const val =
          field === 'lemma'
            ? lex.Lemma
            : field === 'spelling'
            ? lex.Spelling ?? ''
            : field === 'gloss'
            ? lex.Gloss ?? ''
            : field === 'pos'
            ? lex.Pos
            : lex.UR;
        if (regex) {
          const hit = regex.test(val);
          if (hit) matchCount++;
          const failed = mustMatch ? !hit : hit;
          if (failed && rule.minCount == null && rule.maxCount == null) {
            const tpl =
              rule.messageTemplate.trim() ||
              `${rule.name || rule.id}: Lexeme "{lemma}" (/{ur}/) failed check on ${field}.`;
            issues.push({
              severity,
              subsystem,
              message: formatValidationTemplate(tpl, {
                ruleName: rule.name || rule.id,
                lemma: lex.Lemma,
                ur: lex.UR,
                pos: lex.Pos,
                gloss: lex.Gloss ?? '',
                spelling: lex.Spelling ?? '',
                value: val,
              }),
            });
          }
        } else {
          matchCount++;
        }
      }
      if (rule.minCount != null && matchCount < rule.minCount) {
        issues.push({
          severity,
          subsystem,
          message: formatValidationTemplate(
            rule.messageTemplate.trim() || `${rule.name || rule.id}: Expected at least ${rule.minCount} matching lexeme(s), found ${matchCount}.`,
            { ruleName: rule.name || rule.id, value: matchCount }
          ),
        });
      }
      if (rule.maxCount != null && matchCount > rule.maxCount) {
        issues.push({
          severity,
          subsystem,
          message: formatValidationTemplate(
            rule.messageTemplate.trim() || `${rule.name || rule.id}: Expected at most ${rule.maxCount} matching lexeme(s), found ${matchCount}.`,
            { ruleName: rule.name || rule.id, value: matchCount }
          ),
        });
      }
    } else if (scope === 'phonemes') {
      let matchCount = 0;
      for (const p of state.Phonemes) {
        const val = field === 'type' ? p.type : p.symbol;
        if (regex) {
          const hit = regex.test(val);
          if (hit) matchCount++;
          const failed = mustMatch ? !hit : hit;
          if (failed && rule.minCount == null && rule.maxCount == null) {
            const tpl =
              rule.messageTemplate.trim() ||
              `${rule.name || rule.id}: Phoneme "${p.symbol}" (${p.type}) triggered rule.`;
            issues.push({
              severity,
              subsystem,
              message: formatValidationTemplate(tpl, {
                ruleName: rule.name || rule.id,
                symbol: p.symbol,
                type: p.type,
                value: val,
              }),
            });
          }
        } else {
          matchCount++;
        }
      }
      if (rule.minCount != null && matchCount < rule.minCount) {
        issues.push({
          severity,
          subsystem,
          message: formatValidationTemplate(
            rule.messageTemplate.trim() || `${rule.name || rule.id}: Expected at least ${rule.minCount} phoneme(s), found ${matchCount}.`,
            { ruleName: rule.name || rule.id, value: matchCount }
          ),
        });
      }
      if (rule.maxCount != null && matchCount > rule.maxCount) {
        issues.push({
          severity,
          subsystem,
          message: formatValidationTemplate(
            rule.messageTemplate.trim() || `${rule.name || rule.id}: Expected at most ${rule.maxCount} phoneme(s), found ${matchCount}.`,
            { ruleName: rule.name || rule.id, value: matchCount }
          ),
        });
      }
    } else if (scope === 'orthography') {
      for (const r of state.OrthographyRules.filter((x) => x.Enabled)) {
        const val = field === 'phone' ? r.Phone : r.Grapheme;
        if (regex) {
          const hit = regex.test(val);
          const failed = mustMatch ? !hit : hit;
          if (failed) {
            const tpl =
              rule.messageTemplate.trim() ||
              `${rule.name || rule.id}: Orthography mapping "${r.Phone} → ${r.Grapheme}" failed check.`;
            issues.push({
              severity,
              subsystem,
              message: formatValidationTemplate(tpl, {
                ruleName: rule.name || rule.id,
                phone: r.Phone,
                grapheme: r.Grapheme,
                value: val,
              }),
            });
          }
        }
      }
    } else if (scope === 'writingsystem') {
      const glyphCount = Object.keys(state.WritingSystem.glyphs).length;
      if (rule.minCount != null && glyphCount < rule.minCount) {
        issues.push({
          severity,
          subsystem,
          message: formatValidationTemplate(
            rule.messageTemplate.trim() || `${rule.name || rule.id}: Expected at least ${rule.minCount} glyph(s), found ${glyphCount}.`,
            { ruleName: rule.name || rule.id, value: glyphCount }
          ),
        });
      }
      if (regex) {
        const val = field === 'flowdirection' ? state.WritingSystem.flowDirection : state.WritingSystem.name;
        const hit = regex.test(val);
        if (mustMatch ? !hit : hit) {
          issues.push({
            severity,
            subsystem,
            message: formatValidationTemplate(
              rule.messageTemplate.trim() || `${rule.name || rule.id}: WritingSystem "${val}" failed check.`,
              { ruleName: rule.name || rule.id, value: val }
            ),
          });
        }
      }
    } else {
      const countVal =
        field === 'lexemecount'
          ? state.Lexemes.length
          : field === 'phonemecount'
          ? state.Phonemes.length
          : field === 'rulecount'
          ? state.PhonologyRules.length
          : field === 'glyphcount'
          ? Object.keys(state.WritingSystem.glyphs).length
          : state.Lexemes.length;
      if (rule.minCount != null && countVal < rule.minCount) {
        issues.push({
          severity,
          subsystem,
          message: formatValidationTemplate(
            rule.messageTemplate.trim() || `${rule.name || rule.id}: ${field} (${countVal}) is below ${rule.minCount}.`,
            { ruleName: rule.name || rule.id, value: countVal }
          ),
        });
      }
      if (rule.maxCount != null && countVal > rule.maxCount) {
        issues.push({
          severity,
          subsystem,
          message: formatValidationTemplate(
            rule.messageTemplate.trim() || `${rule.name || rule.id}: ${field} (${countVal}) exceeds ${rule.maxCount}.`,
            { ruleName: rule.name || rule.id, value: countVal }
          ),
        });
      }
      if (regex) {
        const val =
          field === 'wordorder'
            ? state.WordOrder
            : field === 'stresspattern'
            ? state.StressPattern
            : field === 'clausetemplate'
            ? state.ClauseTemplate
            : state.Name;
        const hit = regex.test(val);
        if (mustMatch ? !hit : hit) {
          issues.push({
            severity,
            subsystem,
            message: formatValidationTemplate(
              rule.messageTemplate.trim() || `${rule.name || rule.id}: Project ${field} ("${val}") failed check.`,
              { ruleName: rule.name || rule.id, value: val }
            ),
          });
        }
      }
    }
  }
  return issues;
}


export class LangEngine {
  public readonly phonology: Phonology;
  public readonly morphology: Morphology;
  public readonly syntax: ConfigurableSyntaxGenerator;
  public readonly orthography: Orthography;

  constructor(
    phonology: Phonology,
    morphology: Morphology,
    syntax: ConfigurableSyntaxGenerator,
    orthography: Orthography
  ) {
    this.phonology = phonology;
    this.morphology = morphology;
    this.syntax = syntax;
    this.orthography = orthography;
  }

  public generateSentence(rng: RNG, spec: SentenceSpec): {
    written: string;
    tokens: GraphemeToken[];
    surface: string;
    issues: string[];
    tree: SyntaxTree;
  } {
    const sTree = this.syntax.realize(spec, rng);
    const linearized = sTree.linearize();
    const wordInfos = linearized.map((node) => {
      const { tokens, isIrregular, spelling } = this.morphology.inflectNodeDetailed(node);
      const derived = this.phonology.derive(tokens);
      return {
        node,
        tokens,
        derived,
        context: {
          surface: derived.finalSurface,
          lemma: node.lemmaId,
          pos: node.pos,
          features: node.features,
          spelling,
          isIrregular,
        } satisfies RealizedWordContext,
      };
    });

    const surfaceWithSpaces = wordInfos.map((w) => w.derived.finalSurface).join(' ');
    const orthResult = this.orthography.renderWordsWithTokens(wordInfos.map((w) => w.context));
    const issues = wordInfos.flatMap((w) => w.derived.phonotacticIssues);

    let written = orthResult.text;
    const isIpaWrapped = written.startsWith('/') && written.endsWith('/');
    if (!isIpaWrapped && written.trim()) {
      if (sTree.root.features.has('Mood', 'YNQuestion') && !written.endsWith('?')) {
        written += '?';
      } else if (sTree.root.features.has('Mood', 'Imp') && !written.endsWith('!')) {
        written += '!';
      }
    }

    return {
      written,
      tokens: orthResult.tokens,
      surface: surfaceWithSpaces,
      issues,
      tree: sTree,
    };
  }

  public generateDiscourse(rng: RNG, options: DiscourseOptions = {}): DiscourseResult {
    const count = Math.max(1, Math.min(10, options.sentenceCount ?? 4));
    const approxWords = Math.max(2, options.approxWords ?? 6);
    const trackDefiniteness = options.trackDefiniteness ?? true;
    const useAnaphoricPronouns = options.useAnaphoricPronouns ?? true;
    const useConnectives = options.useConnectives ?? true;
    const enforceSemantics = options.enforceSelectionalRestrictions ?? true;

    const allLexemes = this.morphology.lexicon.getAll();
    const prons = allLexemes.filter((l) => l.pos === 'PRON');
    const thirdPersonProns = prons.filter((p) => {
      const low = p.lemma.toLowerCase();
      return low !== 'i' && low !== 'we' && low !== 'you';
    });

    const introduced = new Map<string, { number: string; animate: boolean }>();
    let lastTopic: { lemma: string; number: string; animate: boolean } | null = null;
    const sentences: DiscourseSentenceItem[] = [];

    for (let i = 0; i < count; i++) {
      const constraints: Record<string, string> = { ...(options.constraints ?? {}) };
      if (!constraints.SemanticFilter) {
        constraints.SemanticFilter = enforceSemantics ? 'true' : 'false';
      }
      if (trackDefiniteness) {
        constraints.TrackDefiniteness = 'true';
        constraints.IntroducedLemmas = Array.from(introduced.keys()).join(',');
      }
      if (!constraints.Mood) {
        constraints.Mood = 'Decl';
      }

      if (i > 0 && lastTopic && rng.nextDouble() < 0.72) {
        const isPl = lastTopic.number.toLowerCase() === 'pl';
        const matchingPron = isPl
          ? thirdPersonProns.find((p) => ['they', 'them'].includes(p.lemma.toLowerCase()))
          : thirdPersonProns.find((p) => ['she', 'he', 'they'].includes(p.lemma.toLowerCase()));

        if (useAnaphoricPronouns && lastTopic.animate && matchingPron && rng.nextDouble() < 0.58) {
          constraints.ForceSubjLemma = matchingPron.lemma;
          constraints.Number = lastTopic.number;
        } else {
          constraints.ForceSubjLemma = lastTopic.lemma;
          constraints.Number = lastTopic.number;
          if (trackDefiniteness) constraints.SubjDet = 'def';
        }
      }

      if (useConnectives && i > 0 && approxWords >= 6 && rng.nextDouble() < 0.3 && !constraints.Coordinated) {
        constraints.Coordinated = 'true';
      }

      const generated = this.generateSentence(rng, {
        clauseType: this.syntax.clauseTemplate,
        approxWords,
        constraints,
      });

      const leaves = generated.tree.linearize();
      const entitiesMentioned: string[] = [];
      let nextTopic: { lemma: string; number: string; animate: boolean } | null = null;

      for (const leaf of leaves) {
        if (leaf.pos === 'N' && leaf.lemmaId) {
          const low = leaf.lemmaId.toLowerCase();
          const num = leaf.features.items.find((f) => f.name === 'Number')?.value ?? 'Sing';
          const lex = this.morphology.lexicon.resolveExact(leaf.lemmaId);
          const animate = lexemeHasTag(lex, 'animate') || lexemeHasTag(lex, 'human') || lexemeHasTag(lex, 'animal');
          if (!introduced.has(low)) {
            introduced.set(low, { number: num, animate });
          }
          entitiesMentioned.push(leaf.lemmaId);
          const role = leaf.features.items.find((f) => f.name === 'Role')?.value;
          if (role === 'Subj' && !nextTopic) {
            nextTopic = { lemma: leaf.lemmaId, number: num, animate };
          }
        }
      }

      if (nextTopic) {
        lastTopic = nextTopic;
      }

      let finalWritten = generated.written.trim();
      if (finalWritten && !/[.!?]$/.test(finalWritten)) {
        finalWritten += '.';
      }

      sentences.push({
        index: i + 1,
        written: finalWritten,
        surface: generated.surface,
        entitiesMentioned,
        issues: generated.issues,
      });
    }

    return {
      paragraph: sentences.map((s) => s.written).join(' '),
      sentences,
      trackedEntities: Array.from(introduced.keys()),
    };
  }
}

export interface DiachronicPresetSpec {
  id: string;
  name: string;
  description: string;
  sampleProtoForms: string[];
  rules: DiachronicRule[];
}

export const DIACHRONIC_PRESETS: readonly DiachronicPresetSpec[] = [
  {
    id: 'great-vowel-shift',
    name: 'Great Vowel Shift & Silent Clusters (Middle -> Modern English)',
    description: 'High vowel diphthongization (iː->aɪ, uː->aʊ), long vowel raising (eː->iː, oː->uː), and initial kn-/gh simplification.',
    sampleProtoForms: ['ˈk n iː x t', 'ˈm uː s', 'ˈg oː s', 'ˈn aː m ə', 'ˈs eː'],
    rules: [
      { Name: 'High Front Diphthongization (*iː -> aɪ)', Era: 'GVS Stage 1', Target: 'iː', Replacement: 'aɪ', Enabled: true },
      { Name: 'High Back Diphthongization (*uː -> aʊ)', Era: 'GVS Stage 1', Target: 'uː', Replacement: 'aʊ', Enabled: true },
      { Name: 'Mid Front Raising (*eː -> iː)', Era: 'GVS Stage 2', Target: 'eː', Replacement: 'iː', Enabled: true },
      { Name: 'Mid Back Raising (*oː -> uː)', Era: 'GVS Stage 2', Target: 'oː', Replacement: 'uː', Enabled: true },
      { Name: 'Low Front Raising (*aː -> eɪ)', Era: 'GVS Stage 2', Target: 'aː', Replacement: 'eɪ', Enabled: true },
      { Name: 'Pre-Nasal /k/ Cluster Reduction (*kn -> n)', Era: 'Early ModE', Target: 'k', Replacement: '∅', PrevPhone: '#', NextPhone: 'n', Enabled: true },
      { Name: 'Post-Vowel Velar Fricative Loss (*x -> ∅)', Era: 'Early ModE', Target: 'x', Replacement: '∅', NextPhone: 't', Enabled: true },
    ],
  },
  {
    id: 'grimms-law',
    name: "Grimm's Law (PIE -> Proto-Germanic Chain Shift)",
    description: 'Classic chain shift: voiceless stops spirantize, voiced stops devoice, voiced aspirates deaspirate.',
    sampleProtoForms: ['p a t e r', 'k o r d', 'bʰ r aː t e r', 'dʰ u gʰ a t e r'],
    rules: [
      { Name: 'Bilabial Spirantization (*p -> f)', Era: "Grimm's I", Target: 'p', Replacement: 'f', Enabled: true },
      { Name: 'Alveolar Spirantization (*t -> θ)', Era: "Grimm's I", Target: 't', Replacement: 'θ', Enabled: true },
      { Name: 'Velar Spirantization (*k -> x)', Era: "Grimm's I", Target: 'k', Replacement: 'x', Enabled: true },
      { Name: 'Bilabial Devoicing (*b -> p)', Era: "Grimm's II", Target: 'b', Replacement: 'p', Enabled: true },
      { Name: 'Alveolar Devoicing (*d -> t)', Era: "Grimm's II", Target: 'd', Replacement: 't', Enabled: true },
      { Name: 'Velar Devoicing (*g -> k)', Era: "Grimm's II", Target: 'g', Replacement: 'k', Enabled: true },
      { Name: 'Aspirate Deaspiration (*bʰ -> b)', Era: "Grimm's III", Target: 'bʰ', Replacement: 'b', Enabled: true },
      { Name: 'Aspirate Deaspiration (*dʰ -> d)', Era: "Grimm's III", Target: 'dʰ', Replacement: 'd', Enabled: true },
      { Name: 'Aspirate Deaspiration (*gʰ -> g)', Era: "Grimm's III", Target: 'gʰ', Replacement: 'g', Enabled: true },
    ],
  },
  {
    id: 'latin-romance-evolution',
    name: 'Classical Latin -> Romance Evolution (Vulgar Latin & Western Romance)',
    description: 'Final nasal apocope, intervocalic lenition (p,t,k -> b,d,g; d,b -> ∅,v), velar palatalization (k,g -> tʃ,dʒ), cluster reduction (*kt -> jt), and prosthetic vowels.',
    sampleProtoForms: ['ˈk a p u t', 'ˈw iː t a', 'ˈo k u l u m', 'ˈk e n t u m', 'ˈn o k t e m', 'ˈf o k u s', 'ˈk a n t aː r e', 'ˈp e d e m'],
    rules: [
      { Name: 'Final Nasal Loss (*m -> ∅ / __#)', Era: 'Vulgar Latin', Target: 'm', Replacement: '∅', NextPhone: '#', Enabled: true },
      { Name: 'Diphthong Monophthongization (*ae̯ -> ɛ)', Era: 'Vulgar Latin', Target: 'ae̯', Replacement: 'ɛ', Enabled: true },
      { Name: 'Diphthong Monophthongization (*oe̯ -> e)', Era: 'Vulgar Latin', Target: 'oe̯', Replacement: 'e', Enabled: true },
      { Name: 'Intervocalic *b Spirantization (V_V)', Era: 'Vulgar Latin', Target: 'b', Replacement: 'v', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
      { Name: 'Intervocalic *d Loss (V_V)', Era: 'Vulgar Latin', Target: 'd', Replacement: '∅', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
      { Name: 'Initial *w Fortition (*w -> v / #__)', Era: 'Vulgar Latin', Target: 'w', Replacement: 'v', PrevPhone: '#', NextPhone: 'V', Enabled: true },
      { Name: 'Intervocalic *p Voicing (V_V)', Era: 'Western Romance', Target: 'p', Replacement: 'b', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
      { Name: 'Intervocalic *t Voicing (V_V)', Era: 'Western Romance', Target: 't', Replacement: 'd', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
      { Name: 'Intervocalic *k Voicing (V_V)', Era: 'Western Romance', Target: 'k', Replacement: 'g', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
      { Name: 'Velar Palatalization before /i/ (*k -> tʃ)', Era: 'Romance Palatalization', Target: 'k', Replacement: 'tʃ', NextPhone: 'i', Enabled: true },
      { Name: 'Velar Palatalization before /e/ (*k -> tʃ)', Era: 'Romance Palatalization', Target: 'k', Replacement: 'tʃ', NextPhone: 'e', Enabled: true },
      { Name: 'Voiced Velar Palatalization before /i/ (*g -> dʒ)', Era: 'Romance Palatalization', Target: 'g', Replacement: 'dʒ', NextPhone: 'i', Enabled: true },
      { Name: 'Voiced Velar Palatalization before /e/ (*g -> dʒ)', Era: 'Romance Palatalization', Target: 'g', Replacement: 'dʒ', NextPhone: 'e', Enabled: true },
      { Name: 'Cluster Lenition (*kt -> jt)', Era: 'Gallo/Ibero-Romance', Target: 'k', Replacement: 'j', NextPhone: 't', Enabled: true },
      { Name: 'Initial Prosthesis (*s -> ɪ s / #__C)', Era: 'Western Romance', Target: 's', Replacement: 'ɪ s', PrevPhone: '#', NextPhone: 'C', Enabled: true },
      { Name: 'Stressed Low-Mid Diphthongization (*ɛ -> j ɛ)', Era: 'Early Romance', Target: 'ɛ', Replacement: 'j ɛ', Enabled: true },
    ],
  },
  {
    id: 'proto-germanic-to-old-english',
    name: 'Proto-Germanic -> Old English (Anglo-Frisian Brightening, Breaking & i-Umlaut)',
    description: 'First fronting/brightening (*a -> æ), breaking before r/l/h (*æ->æɑ, *e->eo), velar palatalization (*k->tʃ, *g->j, *sk->ʃ), i-mutation (*u->y, *oː->eː), and unstressed loss.',
    sampleProtoForms: ['ˈm uː s i', 'ˈf oː t i z', 'ˈk i n d', 'ˈs k i p', 'ˈb e r g', 'ˈh l a i b a z', 'ˈw a t a r'],
    rules: [
      { Name: 'Anglo-Frisian Brightening (*a -> æ)', Era: 'Anglo-Frisian', Target: 'a', Replacement: 'æ', Enabled: true },
      { Name: 'Nasal Spirant Law (*an -> oː / __θ)', Era: 'Ingvaeonic', Target: 'a', Replacement: 'oː', NextPhone: 'θ', Enabled: true },
      { Name: 'Breaking of /æ/ before /r/ (*æ -> æɑ)', Era: 'Anglo-Saxon Breaking', Target: 'æ', Replacement: 'æɑ', NextPhone: 'r', Enabled: true },
      { Name: 'Breaking of /æ/ before /l/ (*æ -> æɑ)', Era: 'Anglo-Saxon Breaking', Target: 'æ', Replacement: 'æɑ', NextPhone: 'l', Enabled: true },
      { Name: 'Breaking of /e/ before /x/ (*e -> eo)', Era: 'Anglo-Saxon Breaking', Target: 'e', Replacement: 'eo', NextPhone: 'x', Enabled: true },
      { Name: 'Breaking of /e/ before /r/ (*e -> eo)', Era: 'Anglo-Saxon Breaking', Target: 'e', Replacement: 'eo', NextPhone: 'r', Enabled: true },
      { Name: 'Velar Palatalization before /i/ (*k -> tʃ)', Era: 'Old English Palatalization', Target: 'k', Replacement: 'tʃ', NextPhone: 'i', Enabled: true },
      { Name: 'Velar Palatalization before /e/ (*k -> tʃ)', Era: 'Old English Palatalization', Target: 'k', Replacement: 'tʃ', NextPhone: 'e', Enabled: true },
      { Name: 'Glide Palatalization before /i/ (*g -> j)', Era: 'Old English Palatalization', Target: 'g', Replacement: 'j', NextPhone: 'i', Enabled: true },
      { Name: 'Glide Palatalization before /e/ (*g -> j)', Era: 'Old English Palatalization', Target: 'g', Replacement: 'j', NextPhone: 'e', Enabled: true },
      { Name: 'Sibilant Cluster Palatalization (*k -> ʃ / s__)', Era: 'Old English Palatalization', Target: 'k', Replacement: 'ʃ', PrevPhone: 's', Enabled: true },
      { Name: 'High Back Vowel i-Mutation (*u -> y)', Era: 'i-Mutation (i-Umlaut)', Target: 'u', Replacement: 'y', Enabled: true },
      { Name: 'Long High Back i-Mutation (*uː -> yː)', Era: 'i-Mutation (i-Umlaut)', Target: 'uː', Replacement: 'yː', Enabled: true },
      { Name: 'Long Mid Back i-Mutation (*oː -> eː)', Era: 'i-Mutation (i-Umlaut)', Target: 'oː', Replacement: 'eː', Enabled: true },
      { Name: 'Loss of Final Sibilant *z (*z -> ∅ / __#)', Era: 'Late Old English', Target: 'z', Replacement: '∅', NextPhone: '#', Enabled: true },
      { Name: 'Loss of Final Unstressed *i (*i -> ∅ / __#)', Era: 'Late Old English', Target: 'i', Replacement: '∅', NextPhone: '#', Enabled: true },
      { Name: 'Final Spirant Devoicing (*b -> f / __#)', Era: 'Late Old English', Target: 'b', Replacement: 'f', NextPhone: '#', Enabled: true },
    ],
  },
  {
    id: 'old-english-to-modern',
    name: 'Old English -> Middle & Modern English (Smoothing, Cluster Loss & GVS)',
    description: 'Front rounded unrounding (y->i), diphthong smoothing (æɑ->a, eo->e), initial cluster loss (hl/hr/hn->l/r/n), velar fricative vocalization (ɣ->w), and Great Vowel Shift.',
    sampleProtoForms: ['ˈh l aː f', 'ˈtʃ i l d', 'ˈm yː s', 'ˈb e o r ɣ', 'ˈs k i p', 'ˈj eː a r'],
    rules: [
      { Name: 'Front Rounded Unrounding (*y -> i)', Era: 'Early Middle English', Target: 'y', Replacement: 'i', Enabled: true },
      { Name: 'Long Front Rounded Unrounding (*yː -> iː)', Era: 'Early Middle English', Target: 'yː', Replacement: 'iː', Enabled: true },
      { Name: 'Diphthong Smoothing (*æɑ -> a)', Era: 'Early Middle English', Target: 'æɑ', Replacement: 'a', Enabled: true },
      { Name: 'Diphthong Smoothing (*eo -> e)', Era: 'Early Middle English', Target: 'eo', Replacement: 'e', Enabled: true },
      { Name: 'Initial H-Cluster Loss (*h -> ∅ / #__l)', Era: 'Early Middle English', Target: 'h', Replacement: '∅', PrevPhone: '#', NextPhone: 'l', Enabled: true },
      { Name: 'Initial H-Cluster Loss (*x -> ∅ / #__l)', Era: 'Early Middle English', Target: 'x', Replacement: '∅', PrevPhone: '#', NextPhone: 'l', Enabled: true },
      { Name: 'Velar Spirant Vocalization (*ɣ -> w)', Era: 'Middle English', Target: 'ɣ', Replacement: 'w', Enabled: true },
      { Name: 'Homorganic Lengthening (*i -> iː / __l)', Era: 'Middle English', Target: 'i', Replacement: 'iː', NextPhone: 'l', Enabled: true },
      { Name: 'High Front Diphthongization (*iː -> aɪ)', Era: 'Great Vowel Shift', Target: 'iː', Replacement: 'aɪ', Enabled: true },
      { Name: 'High Back Diphthongization (*uː -> aʊ)', Era: 'Great Vowel Shift', Target: 'uː', Replacement: 'aʊ', Enabled: true },
      { Name: 'Mid Front Raising (*eː -> iː)', Era: 'Great Vowel Shift', Target: 'eː', Replacement: 'iː', Enabled: true },
      { Name: 'Mid Back Raising (*oː -> uː)', Era: 'Great Vowel Shift', Target: 'oː', Replacement: 'uː', Enabled: true },
    ],
  },
  {
    id: 'high-german-shift',
    name: 'High German Consonant Shift (Old Saxon -> High German)',
    description: 'The Second Germanic Sound Shift: post-vocalic spirantization (p->f, t->s, k->x), initial/geminate affrication (p->pf, t->ts), and stop devoicing (d->t, θ->d).',
    sampleProtoForms: ['ˈw a t a r', 'ˈp e p e r', 'ˈt iː d', 'ˈe t a n', 'ˈh a r t', 'ˈθ u r n', 'ˈb e d'],
    rules: [
      { Name: 'Post-Vocalic Alveolar Spirantization (*t -> s / V__)', Era: 'Phase 1: Spirantization', Target: 't', Replacement: 's', PrevPhone: 'V', Enabled: true },
      { Name: 'Post-Vocalic Bilabial Spirantization (*p -> f / V__)', Era: 'Phase 1: Spirantization', Target: 'p', Replacement: 'f', PrevPhone: 'V', Enabled: true },
      { Name: 'Post-Vocalic Velar Spirantization (*k -> x / V__)', Era: 'Phase 1: Spirantization', Target: 'k', Replacement: 'x', PrevPhone: 'V', Enabled: true },
      { Name: 'Initial Alveolar Affrication (*t -> ts / #__)', Era: 'Phase 2: Affrication', Target: 't', Replacement: 'ts', PrevPhone: '#', Enabled: true },
      { Name: 'Initial Bilabial Affrication (*p -> pf / #__)', Era: 'Phase 2: Affrication', Target: 'p', Replacement: 'pf', PrevPhone: '#', Enabled: true },
      { Name: 'Post-Consonantal Alveolar Affrication (*t -> ts / C__)', Era: 'Phase 2: Affrication', Target: 't', Replacement: 'ts', PrevPhone: 'C', Enabled: true },
      { Name: 'Alveolar Stop Devoicing (*d -> t)', Era: 'Phase 3: Devoicing & Hardening', Target: 'd', Replacement: 't', Enabled: true },
      { Name: 'Dental Fricative Hardening (*θ -> d)', Era: 'Phase 3: Devoicing & Hardening', Target: 'θ', Replacement: 'd', Enabled: true },
      { Name: 'Word-Final Stop Devoicing (*b -> p / __#)', Era: 'Phase 3: Devoicing & Hardening', Target: 'b', Replacement: 'p', NextPhone: '#', Enabled: true },
    ],
  },
  {
    id: 'pie-to-ancient-greek',
    name: 'Proto-Indo-European -> Classical Greek (Grassmann’s Law & Debuccalization)',
    description: 'Debuccalization of initial and intervocalic *s (s->h->∅), Grassmann’s Law of aspirate dissimilation, delabialization of labiovelars (kʷ->p/t, gʷ->b), and vocalic resonants.',
    sampleProtoForms: ['ˈs e p t m̥', 'ˈs uː s', 'ˈdʰ i dʰ eː m i', 'ˈbʰ e w gʰ eː', 'ˈgʷ o w s', 'ˈgʷ e n e h₂'],
    rules: [
      { Name: 'Initial S-Debuccalization (*s -> h / #__V)', Era: 'Proto-Greek Debuccalization', Target: 's', Replacement: 'h', PrevPhone: '#', NextPhone: 'V', Enabled: true },
      { Name: 'Intervocalic S-Loss (*s -> ∅ / V__V)', Era: 'Proto-Greek Debuccalization', Target: 's', Replacement: '∅', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
      { Name: 'Dental Aspirate Dissimilation (*dʰ -> t / __i)', Era: "Grassmann's Law", Target: 'dʰ', Replacement: 't', NextPhone: 'i', Enabled: true },
      { Name: 'Bilabial Aspirate Dissimilation (*bʰ -> p / __e)', Era: "Grassmann's Law", Target: 'bʰ', Replacement: 'p', NextPhone: 'e', Enabled: true },
      { Name: 'Aspirate Voicing Neutralization (*bʰ -> pʰ)', Era: 'Attic Aspirates', Target: 'bʰ', Replacement: 'pʰ', Enabled: true },
      { Name: 'Aspirate Voicing Neutralization (*dʰ -> tʰ)', Era: 'Attic Aspirates', Target: 'dʰ', Replacement: 'tʰ', Enabled: true },
      { Name: 'Aspirate Voicing Neutralization (*gʰ -> kʰ)', Era: 'Attic Aspirates', Target: 'gʰ', Replacement: 'kʰ', Enabled: true },
      { Name: 'Voiced Labiovelar to Bilabial (*gʷ -> b)', Era: 'Labiovelar Delabialization', Target: 'gʷ', Replacement: 'b', Enabled: true },
      { Name: 'Voiceless Labiovelar to Bilabial (*kʷ -> p / __o)', Era: 'Labiovelar Delabialization', Target: 'kʷ', Replacement: 'p', NextPhone: 'o', Enabled: true },
      { Name: 'Voiceless Labiovelar to Dental (*kʷ -> t / __e)', Era: 'Labiovelar Delabialization', Target: 'kʷ', Replacement: 't', NextPhone: 'e', Enabled: true },
      { Name: 'Vocalic Bilabial Nasal (*m̥ -> a)', Era: 'Resonant Vocalization', Target: 'm̥', Replacement: 'a', Enabled: true },
      { Name: 'Vocalic Alveolar Nasal (*n̥ -> a)', Era: 'Resonant Vocalization', Target: 'n̥', Replacement: 'a', Enabled: true },
      { Name: 'Final Laryngeal Vocalization (*h₂ -> a / __#)', Era: 'Laryngeal Outcome', Target: 'h₂', Replacement: 'a', NextPhone: '#', Enabled: true },
    ],
  },
  {
    id: 'romance-lenition',
    name: 'Western Romance Lenition & Palatalization (Latin -> Romance)',
    description: 'Intervocalic voiced stop loss/spirantization followed by intervocalic voiceless stop voicing + palatalization before front vowels.',
    sampleProtoForms: ['w i t a', 'k e n t u m', 'k a p u t', 'f i d e m'],
    rules: [
      { Name: 'Intervocalic *d Loss (V_V)', Era: 'Vulgar Latin', Target: 'd', Replacement: '∅', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
      { Name: 'Intervocalic *b Spirantization (V_V)', Era: 'Vulgar Latin', Target: 'b', Replacement: 'v', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
      { Name: 'Intervocalic *p Voicing (V_V)', Era: 'Western Romance', Target: 'p', Replacement: 'b', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
      { Name: 'Intervocalic *t Voicing (V_V)', Era: 'Western Romance', Target: 't', Replacement: 'd', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
      { Name: 'Intervocalic *k Voicing (V_V)', Era: 'Western Romance', Target: 'k', Replacement: 'g', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
      { Name: 'Velar Palatalization before /i/ (*k -> tʃ)', Era: 'Romance Palatalization', Target: 'k', Replacement: 'tʃ', NextPhone: 'i', Enabled: true },
      { Name: 'Velar Palatalization before /e/ (*k -> tʃ)', Era: 'Romance Palatalization', Target: 'k', Replacement: 'tʃ', NextPhone: 'e', Enabled: true },
    ],
  },
  {
    id: 'japanese-h-lenition',
    name: 'Old -> Modern Japanese Consonantal Shift (/p/ -> /ɸ/ -> /h/)',
    description: 'Labial stop lenition across eras plus alveolar palatalization/affrication before high vowels.',
    sampleProtoForms: ['p a n a', 'p i t o', 'p u t a', 't u k i'],
    rules: [
      { Name: 'Labial Spirantization (*p -> ɸ)', Era: 'Nara -> Heian', Target: 'p', Replacement: 'ɸ', NextPhone: 'V', Enabled: true },
      { Name: 'Pre-High-Front Palatalization (*t -> tʃ / __i)', Era: 'Late Middle Japanese', Target: 't', Replacement: 'tʃ', NextPhone: 'i', Enabled: true },
      { Name: 'Pre-High-Back Affrication (*t -> ts / __u)', Era: 'Late Middle Japanese', Target: 't', Replacement: 'ts', NextPhone: 'u', Enabled: true },
      { Name: 'Delabialization (*ɸ -> h)', Era: 'Early Modern Japanese', Target: 'ɸ', Replacement: 'h', Enabled: true },
    ],
  },
];

function computeDiachronicStressSet(
  phones: readonly string[],
  inventory: readonly Phoneme[],
  stressPattern: StressPattern,
  syllabifier: Syllabifier
): Set<number> {
  const stressed = new Set<number>();
  const hasExplicit = phones.some(hasStressMark);
  if ((stressPattern === 'None' && !hasExplicit) || phones.length === 0) return stressed;
  const syls = syllabifier.split(phones);
  const eff = hasExplicit && stressPattern === 'None' ? 'Lexical' : stressPattern;
  const idx = resolveStressSyllableIndex(syls.length, eff, syls);
  if (idx < 0) return stressed;
  let offset = 0;
  for (let i = 0; i < syls.length; i++) {
    const len = syls[i].onset.length + syls[i].nucleus.length + syls[i].coda.length;
    if (i === idx) {
      for (let k = offset; k < offset + len; k++) stressed.add(k);
      break;
    }
    offset += len;
  }
  void inventory;
  return stressed;
}

export function traceProtoForm(
  protoUr: string,
  rules: readonly DiachronicRule[],
  state: LanguageProjectState
): { daughterPhones: string[]; steps: DiachronicStepTrace[] } {
  const initial = Morphology.splitPhones(protoUr);
  const tactics = new Phonotactics(state.Phonotactics);
  const syllabifier = new Syllabifier(state.Phonemes.filter((p) => p.type === 'V'), tactics);
  const steps: DiachronicStepTrace[] = [];

  let current = [...initial];
  for (const rule of rules) {
    if (!rule.Enabled) continue;
    const stressed = computeDiachronicStressSet(current, state.Phonemes, state.StressPattern, syllabifier);
    const next = applyRuleSpec(
      {
        name: rule.Name,
        target: rule.Target,
        replacement: rule.Replacement,
        prevPhone: rule.PrevPhone ?? null,
        nextPhone: rule.NextPhone ?? null,
        condition: rule.Condition ?? '',
        enabled: true,
      },
      current,
      state.Phonemes,
      stressed,
      syllabifier
    );
    const changed = next.join(' ') !== current.join(' ');
    steps.push({
      ruleName: rule.Name,
      era: rule.Era ?? '',
      phones: next,
      changed,
    });
    current = next;
  }

  return { daughterPhones: current, steps };
}

export function simulateDiachronicEvolution(state: LanguageProjectState): DiachronicSimulationResult {
  const rules = state.DiachronicRules ?? [];
  const engine = buildEngineFromState(state);

  const protoPhoneSet = new Set<string>();
  const daughterPhoneSet = new Set<string>();
  const cognates: DiachronicCognateDiff[] = [];

  for (const lex of state.Lexemes) {
    const sourceUr = lex.ProtoUR?.trim() ? lex.ProtoUR : lex.UR;
    const initialPhones = Morphology.splitPhones(sourceUr);
    for (const ph of initialPhones) protoPhoneSet.add(stripSuprasegmentals(ph));

    const { daughterPhones, steps } = traceProtoForm(sourceUr, rules, state);
    for (const ph of daughterPhones) daughterPhoneSet.add(stripSuprasegmentals(ph));

    const daughterUr = daughterPhones.join(' ');
    const daughterWritten = engine.orthography.renderWordsWithTokens([
      {
        surface: daughterPhones.join(''),
        lemma: lex.Lemma,
        pos: lex.Pos,
        spelling: lex.Spelling,
      },
    ]).text;

    cognates.push({
      lemma: lex.Lemma,
      pos: lex.Pos,
      protoUr: initialPhones.join(' '),
      daughterPhones,
      daughterUr,
      daughterWritten,
      changed: initialPhones.join(' ') !== daughterUr,
      steps,
    });
  }

  const affixDiffs: DiachronicAffixDiff[] = state.Affixes.map((afx) => {
    const kind = Morphology.getEffectiveAffixType({ affixType: afx.AffixType, isPrefix: afx.IsPrefix });
    if (!afx.Enabled || kind === 'Template') {
      return {
        name: afx.Name,
        pos: afx.Pos,
        protoAffix: afx.Affix,
        daughterAffix: afx.Affix,
        changed: false,
      };
    }
    const prefixHyphen = afx.Affix.trim().startsWith('-') ? '-' : '';
    const suffixHyphen = afx.Affix.trim().endsWith('-') ? '-' : '';
    const cleaned = afx.Affix.replace(/-/g, '').trim();
    if (!cleaned || afx.Affix.includes('...') || afx.Affix.includes('+')) {
      return {
        name: afx.Name,
        pos: afx.Pos,
        protoAffix: afx.Affix,
        daughterAffix: afx.Affix,
        changed: false,
      };
    }
    const { daughterPhones } = traceProtoForm(cleaned, rules, state);
    const rebuilt = `${prefixHyphen}${daughterPhones.join(' ')}${suffixHyphen}`;
    return {
      name: afx.Name,
      pos: afx.Pos,
      protoAffix: afx.Affix,
      daughterAffix: rebuilt,
      changed: afx.Affix !== rebuilt,
    };
  });

  const existingInv = new Set(state.Phonemes.map((p) => stripSuprasegmentals(p.symbol)));
  const emergentPhones = Array.from(daughterPhoneSet).filter((p) => p && !existingInv.has(p));
  const lostPhones = Array.from(protoPhoneSet).filter((p) => p && !daughterPhoneSet.has(p));
  const changedCount = cognates.filter((c) => c.changed).length;

  return {
    cognates,
    affixDiffs,
    emergentPhones,
    lostPhones,
    changedCount,
  };
}

export function applyDiachronicEvolutionToProject(
  state: LanguageProjectState,
  options: { preserveHistoricalSpelling?: boolean; daughterName?: string } = {}
): LanguageProjectState {
  const preserveSpelling = options.preserveHistoricalSpelling ?? true;
  const rules = state.DiachronicRules ?? [];
  const sim = simulateDiachronicEvolution(state);
  const engine = buildEngineFromState(state);

  const evolvedLexemes = state.Lexemes.map((lex) => {
    const cognate = sim.cognates.find((c) => c.lemma === lex.Lemma);
    if (!cognate) return lex;
    const preShiftSpelling =
      lex.Spelling ??
      (preserveSpelling
        ? engine.orthography.renderWordsWithTokens([
            { surface: Morphology.splitPhones(cognate.protoUr).join(''), lemma: lex.Lemma, pos: lex.Pos },
          ]).text.toLowerCase()
        : undefined);

    return {
      ...lex,
      ProtoUR: lex.ProtoUR?.trim() || cognate.protoUr,
      UR: cognate.daughterUr || cognate.protoUr,
      ...(preShiftSpelling ? { Spelling: preShiftSpelling } : {}),
    };
  });

  const evolvedAffixes = state.Affixes.map((afx, idx) => {
    const diff = sim.affixDiffs[idx];
    if (!diff || !diff.changed) return afx;
    return { ...afx, Affix: diff.daughterAffix };
  });

  const nextPhonemes = [...state.Phonemes];
  const existingSet = new Set(nextPhonemes.map((p) => stripSuprasegmentals(p.symbol)));
  for (const em of sim.emergentPhones) {
    if (!existingSet.has(em)) {
      const guessVowel = isVowelSymbol(em, state.Phonemes);
      nextPhonemes.push(createPhoneme(em, guessVowel ? 'V' : 'C'));
      existingSet.add(em);
    }
  }

  return normalizeLoadedProjectState({
    ...state,
    Name: options.daughterName?.trim() || `${state.Name} (Evolved)`,
    Phonemes: nextPhonemes,
    Lexemes: evolvedLexemes,
    Affixes: evolvedAffixes,
    DiachronicRules: rules.map((r) => ({ ...r, Enabled: false })),
    Pipeline: preserveSpelling
      ? { ...state.Pipeline, orthographyRendererId: 'morphophonemic-orthography' }
      : state.Pipeline,
  });
}

export function formatInterlinearGloss(engine: LangEngine, tree: SyntaxTree): string {
  const leaves = tree.linearize().filter((n) => Boolean(n.lemmaId));
  if (leaves.length === 0) return '(empty clause)';

  const columns = leaves.map((node) => {
    const { tokens } = engine.morphology.inflectNodeDetailed(node);
    const derived = engine.phonology.derive(tokens);
    const orthWord = engine.orthography.renderWordsWithTokens([
      {
        surface: derived.finalSurface,
        lemma: node.lemmaId,
        pos: node.pos,
        features: node.features,
        spelling: engine.morphology.lexicon.resolveExact(node.lemmaId)?.spelling,
        isIrregular: tokens.some((t) => t.morpheme.id === 'STEM_IRREG'),
      },
    ]).text;

    const morphSurface = tokens.map((t) => t.underlyingPhones.join('') || '∅').join('-');
    const morphGloss = tokens
      .map((t) => {
        if (t.morpheme.id === 'STEM' || t.morpheme.id === 'STEM_IRREG') return node.lemmaId;
        if (t.morpheme.id === 'INC_OBJ') return t.morpheme.gloss.toUpperCase();
        return t.morpheme.gloss.replace(/^AFX_/, '').toUpperCase();
      })
      .join('-');
    const featSummary = node.features.items
      .filter((f) => f.name !== 'Role' && f.name !== 'Finiteness')
      .map((f) => f.value)
      .slice(0, 3)
      .join('.');
    const posLine = featSummary ? `${node.pos}[${featSummary}]` : node.pos;

    const width = Math.max(orthWord.length, morphSurface.length, morphGloss.length, posLine.length) + 2;
    return {
      orth: orthWord.padEnd(width),
      surf: morphSurface.padEnd(width),
      gloss: morphGloss.padEnd(width),
      pos: posLine.padEnd(width),
    };
  });

  return [
    `Orth : ${columns.map((c) => c.orth).join('').trimEnd()}`,
    `Morph: ${columns.map((c) => c.surf).join('').trimEnd()}`,
    `Gloss: ${columns.map((c) => c.gloss).join('').trimEnd()}`,
    `Cat  : ${columns.map((c) => c.pos).join('').trimEnd()}`,
  ].join('\n');
}

export function validateProject(state: LanguageProjectState): DiagnosticIssue[] {
  const issues: DiagnosticIssue[] = [];
  const consonants = state.Phonemes.filter((p) => p.type === 'C');
  const vowels = state.Phonemes.filter((p) => p.type === 'V');

  if (consonants.length === 0) {
    issues.push({ severity: 'error', subsystem: 'Phonology', message: 'No consonants in phoneme inventory.' });
  }
  if (vowels.length === 0) {
    issues.push({ severity: 'error', subsystem: 'Phonology', message: 'No vowels in phoneme inventory.' });
  }

  // Duplicate phonemes
  const seenPhon = new Set<string>();
  for (const p of state.Phonemes) {
    if (seenPhon.has(p.symbol)) {
      issues.push({ severity: 'warning', subsystem: 'Phonology', message: `Duplicate phoneme symbol "${p.symbol}".` });
    }
    seenPhon.add(p.symbol);
  }

  // Lexicon checks
  const seenLemmas = new Set<string>();
  let nounCount = 0;
  let verbCount = 0;
  const engine = buildEngineFromState(state);

  for (const lex of state.Lexemes) {
    const key = lex.Lemma.toLowerCase();
    if (seenLemmas.has(key)) {
      issues.push({ severity: 'error', subsystem: 'Morphology', message: `Duplicate lexeme lemma "${lex.Lemma}".` });
    }
    seenLemmas.add(key);

    if (lex.Pos === 'N') nounCount++;
    if (lex.Pos === 'V') verbCount++;

    const phones = Morphology.splitPhones(lex.UR);
    if (phones.length === 0) {
      issues.push({ severity: 'warning', subsystem: 'Morphology', message: `Lexeme "${lex.Lemma}" has empty UR.` });
    } else {
      for (const ph of phones) {
        const cleanStress = stripStressMark(ph);
        const cleanSupra = stripSuprasegmentals(ph);
        if (!seenPhon.has(cleanStress) && !seenPhon.has(cleanSupra)) {
          issues.push({
            severity: 'warning',
            subsystem: 'Phonology',
            message: `Lexeme "${lex.Lemma}" uses phone "${cleanSupra}" which is not in the inventory.`,
          });
        }
      }
      const phonIssues = engine.phonology.checkPhonotactics(phones);
      for (const pi of phonIssues) {
        issues.push({
          severity: 'warning',
          subsystem: 'Phonotactics',
          message: `"${lex.Lemma}" (${lex.UR}): ${pi}`,
        });
      }
    }
  }

  if (nounCount === 0) {
    issues.push({ severity: 'warning', subsystem: 'Syntax', message: 'No Noun (N) lexemes in lexicon; syntax falls back to defaults.' });
  }
  if (verbCount === 0 && state.ClauseTemplate !== 'Copular') {
    issues.push({ severity: 'warning', subsystem: 'Syntax', message: 'No Verb (V) lexemes in lexicon; syntax falls back to defaults.' });
  }

  // Forbidden pattern regex validation
  for (const pat of state.Phonotactics.forbiddenPatterns) {
    try {
      new RegExp(pat);
    } catch {
      issues.push({
        severity: 'error',
        subsystem: 'Phonotactics',
        message: `Invalid forbidden regex pattern "${pat}".`,
      });
    }
  }

  // Non-ASCII IPA symbols missing explicit orthography mappings
  const mappedPhones = new Set(state.OrthographyRules.filter((r) => r.Enabled).map((r) => r.Phone));
  for (const p of state.Phonemes) {
    if (/[^\x20-\x7E]/.test(p.symbol) && !mappedPhones.has(p.symbol)) {
      issues.push({
        severity: 'warning',
        subsystem: 'Orthography',
        message: `IPA symbol "${p.symbol}" has no active orthography mapping rule.`,
      });
    }
  }

  const glyphKeys = new Set(Object.keys(state.WritingSystem.glyphs).map((k) => k.toLowerCase()));
  if (glyphKeys.size > 0) {
    const missingGraphemes = Array.from(
      new Set(
        state.OrthographyRules.filter((r) => r.Enabled && r.Grapheme.trim())
          .map((r) => r.Grapheme.trim().toLowerCase())
          .filter((g) => g.length <= 4 && !glyphKeys.has(g))
      )
    ).slice(0, 6);
    if (missingGraphemes.length > 0) {
      issues.push({
        severity: 'warning',
        subsystem: 'WritingSystem',
        message: `Writing system lacks custom glyph(s) for grapheme(s): ${missingGraphemes.join(', ')} (fallback strokes used).`,
      });
    }
  }

  for (const pi of evaluatePluginValidationRules(state, customPluginValidationRules)) {
    issues.push(pi);
  }

  return issues;
}

export function createDefaultProjectState(): LanguageProjectState {
  const consonants = ['p', 't', 'k', 'ʃ', 's', 'z'];
  const vowels = ['a', 'e', 'i', 'o', 'u'];
  const phonemes: Phoneme[] = [
    ...consonants.map((c) => createPhoneme(c, 'C')),
    ...vowels.map((v) => createPhoneme(v, 'V')),
  ];

  return {
    SchemaVersion: 2,
    Name: 'My Conlang',
    Phonemes: phonemes,
    Consonants: consonants,
    Vowels: vowels,
    SyllableTemplates: [
      { pattern: 'CV', weight: 3 },
      { pattern: 'CVC', weight: 2 },
    ],
    Phonotactics: {
      allowedOnsets: ['pr', 'tr', 'kr', 'sp', 'st', 'sk'],
      allowedCodas: ['m', 'n', 's', 't', 'k', 'r', 'l'],
      maxOnsetCluster: 2,
      maxCodaCluster: 2,
      forbiddenPatterns: [],
    },
    GeneratorOptions: {
      hyphenateSyllables: false,
      allowDuplicates: true,
    },
    StressPattern: 'None',
    PhonologyRules: [
      {
        Name: 'Intervocalic voicing',
        Target: 's',
        Replacement: 'z',
        PrevPhone: 'a',
        NextPhone: 'a',
        Condition: '',
        Enabled: true,
      },
    ],
    Lexemes: [
      { Lemma: 'person', Pos: 'N', UR: 'p e r s o n' },
      { Lemma: 'fish', Pos: 'N', UR: 'f i ʃ' },
      { Lemma: 'water', Pos: 'N', UR: 'k a s a' },
      { Lemma: 'see', Pos: 'V', UR: 's i' },
      { Lemma: 'seek', Pos: 'V', UR: 't i k a' },
      { Lemma: 'small', Pos: 'ADJ', UR: 's m a l' },
    ],
    Affixes: [
      {
        Name: 'Plural',
        Pos: 'N',
        FeatureName: 'Number',
        FeatureValue: 'Pl',
        Affix: '-i',
        IsPrefix: false,
        Condition: '',
        Enabled: true,
      },
      {
        Name: 'Past',
        Pos: 'V',
        FeatureName: 'Tense',
        FeatureValue: 'Past',
        Affix: '-ta',
        IsPrefix: false,
        Condition: '',
        Enabled: true,
      },
    ],
    WordOrder: 'SVO',
    ClauseTemplate: 'Transitive',
    SyntaxConfig: { ...DEFAULT_SYNTAX_CONFIG, customRules: [] },
    OrthographyRules: [
      { Phone: 'ʃ', Grapheme: 'sh', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 't', Grapheme: 'c', PrevContext: null, NextContext: 'i', Enabled: true },
      { Phone: 'k', Grapheme: 'c', PrevContext: null, NextContext: 'e', Enabled: true },
      { Phone: 'k', Grapheme: 'k', PrevContext: null, NextContext: null, Enabled: true },
    ],
    OrthographyExceptions: [],
    Capitalization: 'SentenceInitial',
    WritingSystem: createDefaultWritingSystem(),
    Pipeline: { ...DEFAULT_PIPELINE_SELECTION },
  };
}

export function createEnglishPresetProjectState(): LanguageProjectState {
  const consonants = [
    'p', 't', 'k', 'b', 'd', 'g',
    'tʃ', 'dʒ',
    'f', 'v', 'θ', 'ð', 's', 'z', 'ʃ', 'ʒ', 'h',
    'm', 'n', 'ŋ',
    'l', 'ɹ', 'w', 'j',
    'pʰ', 'tʰ', 'kʰ', 'ɾ', 'ɫ', 'ɱ', 'ɲ',
  ];
  const vowels = [
    'iː', 'ɪ', 'eɪ', 'ɛ', 'æ',
    'ɑː', 'ɔː', 'oʊ', 'ʊ', 'uː',
    'ʌ', 'ə', 'ɚ', 'ɝː', 'aɪ', 'aʊ', 'ɔɪ',
  ];
  const allophones = new Set(['pʰ', 'tʰ', 'kʰ', 'ɾ', 'ɫ', 'ɱ', 'ɲ']);
  const phonemes: Phoneme[] = [
    ...consonants.map((c) =>
      createPhoneme(c, 'C', { weight: allophones.has(c) ? 0 : 2 })
    ),
    ...vowels.map((v) => createPhoneme(v, 'V', { weight: v === 'ə' ? 3 : 2 })),
  ];

  return {
    SchemaVersion: 2,
    Name: 'General American English',
    Phonemes: phonemes,
    Consonants: consonants,
    Vowels: vowels,
    SyllableTemplates: [
      { pattern: 'CV', weight: 2 },
      { pattern: 'CVC', weight: 3 },
      { pattern: '(C)CVC(C)', weight: 2 },
    ],
    Phonotactics: {
      allowedOnsets: [
        'p', 't', 'k', 'b', 'd', 'g', 'f', 'v', 'θ', 'ð', 's', 'z', 'ʃ', 'h', 'm', 'n', 'l', 'ɹ', 'w', 'j',
        'tʃ', 'dʒ', 'pʰ', 'tʰ', 'kʰ',
        'pl', 'pr', 'pɹ', 'bl', 'br', 'bɹ', 'kl', 'kr', 'kɹ', 'kw', 'gl', 'gr', 'gɹ',
        'tr', 'tɹ', 'dr', 'dɹ', 'fl', 'fr', 'fɹ', 'θr', 'θɹ', 'sl', 'sm', 'sn', 'sp', 'st', 'sk', 'sw',
        'spl', 'spr', 'spɹ', 'str', 'stɹ', 'skr', 'skɹ',
      ],
      allowedCodas: [
        'p', 't', 'k', 'b', 'd', 'g', 'f', 'v', 'θ', 'ð', 's', 'z', 'ʃ', 'ʒ', 'm', 'n', 'ŋ', 'l', 'ɫ', 'ɹ',
        'tʃ', 'dʒ', 'ɾ',
        'st', 'sk', 'sp', 'nt', 'nd', 'ns', 'nz', 'mp', 'ŋk', 'lt', 'ld', 'ɫt', 'ɫd', 'lk', 'lp',
        'rt', 'rd', 'rk', 'rp', 'rs', 'rz', 'ɹt', 'ɹd', 'ɹk', 'ɹp', 'ɹs', 'ɹz', 'ks', 'ts', 'dz', 'ps',
        'gz', 'bz', 'vz', 'mz', 'ɹks', 'ɹts', 'ɹdz', 'kt', 'gd', 'bd', 'zd', 'pt', 'ft',
      ],
      maxOnsetCluster: 3,
      maxCodaCluster: 4,
      forbiddenPatterns: [],
    },
    GeneratorOptions: {
      hyphenateSyllables: false,
      allowDuplicates: true,
    },
    StressPattern: 'Lexical',
    PhonologyRules: [
      {
        Name: 'Aspiration (p/t/k in stressed onset)',
        Target: '[manner=stop, -voice]',
        Replacement: '',
        PrevPhone: '$',
        NextPhone: '[+stressed]',
        Condition: '',
        Enabled: false,
      },
      {
        Name: 'Aspirate /p/ in stressed onset',
        Target: 'p',
        Replacement: 'pʰ',
        PrevPhone: '$',
        NextPhone: '[+stressed]',
        Condition: '',
        Enabled: true,
      },
      {
        Name: 'Aspirate /t/ in stressed onset',
        Target: 't',
        Replacement: 'tʰ',
        PrevPhone: '$',
        NextPhone: '[+stressed]',
        Condition: '',
        Enabled: true,
      },
      {
        Name: 'Aspirate /k/ in stressed onset',
        Target: 'k',
        Replacement: 'kʰ',
        PrevPhone: '$',
        NextPhone: '[+stressed]',
        Condition: '',
        Enabled: true,
      },
      {
        Name: 'Intervocalic /t/ Flapping',
        Target: 't',
        Replacement: 'ɾ',
        PrevPhone: 'V',
        NextPhone: '[-stressed]',
        Condition: '',
        Enabled: true,
      },
      {
        Name: 'Nasal Place Assimilation',
        Target: 'n',
        Replacement: '[αplace]',
        PrevPhone: null,
        NextPhone: '[manner=stop]',
        Condition: '',
        Enabled: true,
      },
      {
        Name: 'Syllable-Final Dark L',
        Target: 'l',
        Replacement: 'ɫ',
        PrevPhone: null,
        NextPhone: '$',
        Condition: '',
        Enabled: true,
      },
    ],
    DiachronicRules: [
      { Name: 'High Front Diphthongization (*iː -> aɪ)', Era: 'Great Vowel Shift', Target: 'iː', Replacement: 'aɪ', Enabled: true },
      { Name: 'High Back Diphthongization (*uː -> aʊ)', Era: 'Great Vowel Shift', Target: 'uː', Replacement: 'aʊ', Enabled: true },
      { Name: 'Pre-Nasal /k/ Loss (*kn -> n)', Era: 'Early ModE', Target: 'k', Replacement: '∅', PrevPhone: '#', NextPhone: 'n', Enabled: true },
      { Name: 'Velar Fricative Loss (*xt -> t)', Era: 'Early ModE', Target: 'x', Replacement: '∅', NextPhone: 't', Enabled: true },
    ],
    Lexemes: [
      { Lemma: 'the', Pos: 'DET', UR: 'ð ə', Spelling: 'the', SemanticTags: ['det:def'] },
      { Lemma: 'a', Pos: 'DET', UR: 'ə', Spelling: 'a', SemanticTags: ['det:indef'] },
      { Lemma: 'that', Pos: 'COMP', UR: 'ð æ t', Spelling: 'that' },
      { Lemma: 'who', Pos: 'REL', UR: 'h uː', Spelling: 'who' },
      { Lemma: 'and', Pos: 'CONJ', UR: 'æ n d', Spelling: 'and' },
      { Lemma: 'by', Pos: 'PREP', UR: 'b aɪ', Spelling: 'by', SemanticTags: ['pp:animate'] },
      { Lemma: 'I', Pos: 'PRON', UR: 'ˈaɪ', Spelling: 'I', Irregulars: { 'Case=Acc': 'ˈm iː' }, SemanticTags: ['animate', 'human'] },
      { Lemma: 'she', Pos: 'PRON', UR: 'ˈʃ iː', Spelling: 'she', Irregulars: { 'Case=Acc': 'ˈh ɝː' }, SemanticTags: ['animate', 'human'] },
      { Lemma: 'they', Pos: 'PRON', UR: 'ˈð eɪ', Spelling: 'they', Irregulars: { 'Case=Acc': 'ˈð ɛ m' }, SemanticTags: ['animate', 'human'] },
      {
        Lemma: 'be',
        Pos: 'V',
        UR: 'ˈb iː',
        Spelling: 'be',
        Irregulars: {
          'Person=1,Number=Sing,Tense=Pres': 'ˈæ m',
          'Person=3,Number=Sing,Tense=Pres': 'ˈɪ z',
          'Number=Pl,Tense=Pres': 'ˈɑː ɹ',
          'Number=Sing,Tense=Past': 'ˈw ʌ z',
          'Number=Pl,Tense=Past': 'ˈw ɝː',
        },
      },
      { Lemma: 'do', Pos: 'AUX', UR: 'ˈd uː', Spelling: 'do', Irregulars: { 'Person=3,Number=Sing,Tense=Pres': 'ˈd ʌ z', 'Tense=Past': 'ˈd ɪ d' } },
      { Lemma: 'will', Pos: 'AUX', UR: 'ˈw ɪ l', Spelling: 'will' },
      { Lemma: 'not', Pos: 'NEG', UR: 'ˈn ɑː t', Spelling: 'not' },
      { Lemma: 'in', Pos: 'PREP', UR: 'ɪ n', Spelling: 'in', SemanticTags: ['pp:place', 'pp:liquid'] },
      { Lemma: 'near', Pos: 'PREP', UR: 'ˈn ɪ ɹ', Spelling: 'near', SemanticTags: ['pp:place', 'pp:concrete'] },
      { Lemma: 'quickly', Pos: 'ADV', UR: 'ˈk w ɪ k l iː', Spelling: 'quickly' },
      { Lemma: 'person', Pos: 'N', UR: 'ˈp ɝː s ə n', Spelling: 'person', Irregulars: { 'Number=Pl': 'ˈp iː p ə l' }, SemanticTags: ['animate', 'human', 'concrete'] },
      { Lemma: 'mouse', Pos: 'N', UR: 'ˈm aʊ s', Spelling: 'mouse', ProtoUR: 'ˈm uː s', Irregulars: { 'Number=Pl': 'ˈm aɪ s' }, SemanticTags: ['animate', 'animal', 'concrete'] },
      { Lemma: 'fish', Pos: 'N', UR: 'ˈf ɪ ʃ', Spelling: 'fish', Irregulars: { 'Number=Pl': 'ˈf ɪ ʃ' }, SemanticTags: ['animate', 'animal', 'edible', 'concrete'] },
      { Lemma: 'cat', Pos: 'N', UR: 'ˈk æ t', Spelling: 'cat', SemanticTags: ['animate', 'animal', 'concrete'] },
      { Lemma: 'dog', Pos: 'N', UR: 'ˈd ɔː g', Spelling: 'dog', SemanticTags: ['animate', 'animal', 'concrete'] },
      { Lemma: 'fox', Pos: 'N', UR: 'ˈf ɑː k s', Spelling: 'fox', SemanticTags: ['animate', 'animal', 'concrete'] },
      { Lemma: 'water', Pos: 'N', UR: 'ˈw ɔː t ɚ', Spelling: 'water', Irregulars: { 'Number=Pl': 'ˈw ɔː t ɚ z' }, SemanticTags: ['inanimate', 'liquid', 'mass', 'concrete'] },
      { Lemma: 'park', Pos: 'N', UR: 'ˈp ɑː ɹ k', Spelling: 'park', SemanticTags: ['inanimate', 'place', 'concrete'] },
      { Lemma: 'knight', Pos: 'N', UR: 'ˈn aɪ t', Spelling: 'knight', ProtoUR: 'ˈk n iː x t', SemanticTags: ['animate', 'human', 'concrete'] },
      { Lemma: 'walk', Pos: 'V', UR: 'ˈw ɔː k', Spelling: 'walk', SemanticTags: ['subj:animate', 'obj:concrete'] },
      { Lemma: 'chase', Pos: 'V', UR: 'ˈtʃ eɪ s', Spelling: 'chase', SemanticTags: ['subj:animate', 'obj:animate'] },
      { Lemma: 'see', Pos: 'V', UR: 'ˈs iː', Spelling: 'see', Irregulars: { 'Tense=Past': 'ˈs ɔː', 'Aspect=Part': 'ˈs iː n' }, SemanticTags: ['subj:animate', 'obj:concrete'] },
      { Lemma: 'go', Pos: 'V', UR: 'ˈg oʊ', Spelling: 'go', Irregulars: { 'Tense=Past': 'ˈw ɛ n t', 'Person=3,Number=Sing,Tense=Pres': 'ˈg oʊ z', 'Aspect=Part': 'ˈg ɔː n' }, SemanticTags: ['subj:animate', 'obj:place'] },
      { Lemma: 'small', Pos: 'ADJ', UR: 'ˈs m ɔː l', Spelling: 'small' },
      { Lemma: 'tall', Pos: 'ADJ', UR: 'ˈt ɔː l', Spelling: 'tall' },
    ],
    Affixes: [
      { Name: 'Plural /ɪz/', Pos: 'N', FeatureName: 'Number', FeatureValue: 'Pl', Affix: '-ɪ z', IsPrefix: false, Condition: '[+sibilant]', Enabled: true },
      { Name: 'Plural /s/', Pos: 'N', FeatureName: 'Number', FeatureValue: 'Pl', Affix: '-s', IsPrefix: false, Condition: '[-voice]', Enabled: true },
      { Name: 'Plural /z/', Pos: 'N', FeatureName: 'Number', FeatureValue: 'Pl', Affix: '-z', IsPrefix: false, Condition: '', Enabled: true },
      { Name: 'Past /ɪd/', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Past', Affix: '-ɪ d', IsPrefix: false, Condition: '[place=alveolar, manner=stop]', Enabled: true },
      { Name: 'Past /t/', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Past', Affix: '-t', IsPrefix: false, Condition: '[-voice]', Enabled: true },
      { Name: 'Past /d/', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Past', Affix: '-d', IsPrefix: false, Condition: '', Enabled: true },
      { Name: 'Participle /ɪd/', Pos: 'V', FeatureName: 'Aspect', FeatureValue: 'Part', Affix: '-ɪ d', IsPrefix: false, Condition: '[place=alveolar, manner=stop]', Enabled: true },
      { Name: 'Participle /t/', Pos: 'V', FeatureName: 'Aspect', FeatureValue: 'Part', Affix: '-t', IsPrefix: false, Condition: '[-voice]', Enabled: true },
      { Name: 'Participle /d/', Pos: 'V', FeatureName: 'Aspect', FeatureValue: 'Part', Affix: '-d', IsPrefix: false, Condition: '', Enabled: true },
      { Name: '3sg /ɪz/', Pos: 'V', FeatureName: 'Agreement', FeatureValue: '3sg', Affix: '-ɪ z', IsPrefix: false, Condition: '[+sibilant]', Enabled: true },
      { Name: '3sg /s/', Pos: 'V', FeatureName: 'Agreement', FeatureValue: '3sg', Affix: '-s', IsPrefix: false, Condition: '[-voice]', Enabled: true },
      { Name: '3sg /z/', Pos: 'V', FeatureName: 'Agreement', FeatureValue: '3sg', Affix: '-z', IsPrefix: false, Condition: '', Enabled: true },
    ],
    WordOrder: 'SVO',
    ClauseTemplate: 'Transitive',
    SyntaxConfig: {
      ...DEFAULT_SYNTAX_CONFIG,
      allowEmbeddedClauses: true,
      allowRelativeClauses: true,
      allowPassive: true,
      maxClauseDepth: 1,
      customRules: [],
    },
    OrthographyRules: [
      { Phone: 'tʃ', Grapheme: 'ch', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'dʒ', Grapheme: 'j', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'ʃ', Grapheme: 'sh', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'ʒ', Grapheme: 'zh', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'θ', Grapheme: 'th', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'ð', Grapheme: 'th', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'ŋ', Grapheme: 'ng', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'ɱ', Grapheme: 'm', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'ɲ', Grapheme: 'n', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'pʰ', Grapheme: 'p', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'tʰ', Grapheme: 't', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'kʰ', Grapheme: 'k', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'ɾ', Grapheme: 't', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'ɫ', Grapheme: 'l', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'ɹ', Grapheme: 'r', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'j', Grapheme: 'y', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'iː', Grapheme: 'ee', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'ɪ', Grapheme: 'i', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'eɪ', Grapheme: 'ay', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'ɛ', Grapheme: 'e', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'æ', Grapheme: 'a', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'ɑː', Grapheme: 'o', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'ɔː', Grapheme: 'aw', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'oʊ', Grapheme: 'o', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'ʊ', Grapheme: 'oo', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'uː', Grapheme: 'oo', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'ʌ', Grapheme: 'u', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'ə', Grapheme: 'a', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'ɚ', Grapheme: 'er', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'ɝː', Grapheme: 'er', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'aɪ', Grapheme: 'i', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'aʊ', Grapheme: 'ou', PrevContext: null, NextContext: null, Enabled: true },
      { Phone: 'ɔɪ', Grapheme: 'oy', PrevContext: null, NextContext: null, Enabled: true },
    ],
    OrthographyExceptions: [
      { Input: 'miː', Output: 'me' },
      { Input: 'hɝː', Output: 'her' },
      { Input: 'hɚ', Output: 'her' },
      { Input: 'ðɛm', Output: 'them' },
      { Input: 'aɪ', Output: 'I' },
      { Input: 'ʃiː', Output: 'she' },
      { Input: 'ðeɪ', Output: 'they' },
      { Input: 'maɪs', Output: 'mice' },
      { Input: 'piːpəl', Output: 'people' },
      { Input: 'pʰiːpəl', Output: 'people' },
      { Input: 'wɛnt', Output: 'went' },
      { Input: 'sɔː', Output: 'saw' },
      { Input: 'siːn', Output: 'seen' },
      { Input: 'gɔːn', Output: 'gone' },
      { Input: 'wʌz', Output: 'was' },
      { Input: 'wɝː', Output: 'were' },
      { Input: 'ɪz', Output: 'is' },
      { Input: 'ɑːɹ', Output: 'are' },
      { Input: 'æm', Output: 'am' },
      { Input: 'dʌz', Output: 'does' },
      { Input: 'dɪd', Output: 'did' },
      { Input: 'goʊz', Output: 'goes' },
      { Input: 'ðə', Output: 'the' },
      { Input: 'ə', Output: 'a' },
      { Input: 'ðæt', Output: 'that' },
      { Input: 'huː', Output: 'who' },
      { Input: 'ænd', Output: 'and' },
      { Input: 'baɪ', Output: 'by' },
      { Input: 'wɔːɾɚz', Output: 'waters' },
    ],
    Capitalization: 'SentenceInitial',
    WritingSystem: createLanguageWritingSystem('english'),
    Pipeline: {
      syntaxGeneratorId: 'phrase-structure-syntax',
      morphologyRealizerId: 'standard-morphology',
      orthographyRendererId: 'morphophonemic-orthography',
      enabledPhonoPluginRules: [],
    },
  };
}

export function createSpanishPresetProjectState(): LanguageProjectState {
  const consonants = ['p', 't', 'k', 'b', 'd', 'g', 'tʃ', 'f', 's', 'x', 'm', 'n', 'ɲ', 'l', 'ʎ', 'ɾ', 'r', 'w', 'j', 'β', 'ð', 'ɣ'];
  const vowels = ['a', 'e', 'i', 'o', 'u'];
  const phonemes: Phoneme[] = [
    ...consonants.map((c) => createPhoneme(c, 'C')),
    ...vowels.map((v) => createPhoneme(v, 'V')),
  ];
  return {
    SchemaVersion: 2,
    Name: 'Spanish (Español)',
    Phonemes: phonemes,
    Consonants: consonants,
    Vowels: vowels,
    SyllableTemplates: [
      { pattern: 'CV', weight: 4 },
      { pattern: 'CVC', weight: 2 },
      { pattern: 'CCV', weight: 1 },
      { pattern: 'V', weight: 1 },
    ],
    Phonotactics: {
      allowedOnsets: ['p', 't', 'k', 'b', 'd', 'g', 'f', 's', 'x', 'm', 'n', 'ɲ', 'l', 'ɾ', 'r', 'pr', 'br', 'tr', 'dr', 'kr', 'gr', 'fr', 'pl', 'bl', 'kl', 'gl', 'fl'],
      allowedCodas: ['n', 's', 'l', 'r', 'd', 'θ', 'x', 'j', 'w'],
      maxOnsetCluster: 2,
      maxCodaCluster: 1,
      forbiddenPatterns: [],
    },
    GeneratorOptions: { hyphenateSyllables: false, allowDuplicates: true },
    StressPattern: 'Penultimate',
    PhonologyRules: [
      { Name: 'Intervocalic /b/ spirantization', Target: 'b', Replacement: 'β', PrevPhone: 'V', NextPhone: 'V', Condition: '', Enabled: true },
      { Name: 'Intervocalic /d/ spirantization', Target: 'd', Replacement: 'ð', PrevPhone: 'V', NextPhone: 'V', Condition: '', Enabled: true },
      { Name: 'Intervocalic /g/ spirantization', Target: 'g', Replacement: 'ɣ', PrevPhone: 'V', NextPhone: 'V', Condition: '', Enabled: true },
      { Name: 'Nasal place assimilation', Target: 'n', Replacement: '[αplace]', PrevPhone: null, NextPhone: '[manner=stop]', Condition: '', Enabled: true },
    ],
    DiachronicRules: [],
    Lexemes: [
      { Lemma: 'el', Pos: 'DET', UR: 'e l', Spelling: 'el', SemanticTags: ['det:def'], LexClass: 'Masc' },
      { Lemma: 'la', Pos: 'DET', UR: 'l a', Spelling: 'la', SemanticTags: ['det:def'], LexClass: 'Fem' },
      { Lemma: 'un', Pos: 'DET', UR: 'u n', Spelling: 'un', SemanticTags: ['det:indef'], LexClass: 'Masc' },
      { Lemma: 'una', Pos: 'DET', UR: 'u n a', Spelling: 'una', SemanticTags: ['det:indef'], LexClass: 'Fem' },
      { Lemma: 'perro', Pos: 'N', UR: 'ˈp e r o', Spelling: 'perro', SemanticTags: ['animate', 'animal'], LexClass: 'Masc', ProtoUR: 'ˈp e r o' },
      { Lemma: 'gato', Pos: 'N', UR: 'ˈg a t o', Spelling: 'gato', SemanticTags: ['animate', 'animal'], LexClass: 'Masc', ProtoUR: 'ˈg a t o' },
      { Lemma: 'hombre', Pos: 'N', UR: 'ˈo m b ɾ e', Spelling: 'hombre', SemanticTags: ['animate', 'human'], LexClass: 'Masc', ProtoUR: 'ˈh o m i n e m' },
      { Lemma: 'mujer', Pos: 'N', UR: 'm u ˈx e ɾ', Spelling: 'mujer', SemanticTags: ['animate', 'human'], LexClass: 'Fem', ProtoUR: 'm u ˈl j e r' },
      { Lemma: 'agua', Pos: 'N', UR: 'ˈa ɣ w a', Spelling: 'agua', SemanticTags: ['liquid', 'mass'], ProtoUR: 'ˈa k w a' },
      { Lemma: 'casa', Pos: 'N', UR: 'ˈk a s a', Spelling: 'casa', SemanticTags: ['place', 'concrete'], LexClass: 'Fem' },
      { Lemma: 'parque', Pos: 'N', UR: 'ˈp a ɾ k e', Spelling: 'parque', SemanticTags: ['place', 'concrete'], LexClass: 'Masc' },
      { Lemma: 'ver', Pos: 'V', UR: 'ˈb e ɾ', Spelling: 'ver', Irregulars: { 'Tense=Past': 'ˈb j o', 'Agreement=3sg': 'ˈb e' }, ProtoUR: 'ˈw i d eː r e' },
      { Lemma: 'correr', Pos: 'V', UR: 'k o ˈr e ɾ', Spelling: 'correr', Irregulars: { 'Tense=Past': 'k o ˈr j o', 'Agreement=3sg': 'ˈk o r e' }, ProtoUR: 'k u ˈr e r e' },
      { Lemma: 'caminar', Pos: 'V', UR: 'k a m i ˈn a ɾ', Spelling: 'caminar', Irregulars: { 'Tense=Past': 'k a m i ˈn o', 'Agreement=3sg': 'k a ˈm i n a' } },
      { Lemma: 'pequeño', Pos: 'ADJ', UR: 'p e ˈk e ɲ', Spelling: 'pequeño' },
      { Lemma: 'grande', Pos: 'ADJ', UR: 'ˈg ɾ a n d e', Spelling: 'grande' },
      { Lemma: 'en', Pos: 'PREP', UR: 'e n', Spelling: 'en' },
      { Lemma: 'con', Pos: 'PREP', UR: 'k o n', Spelling: 'con' },
      { Lemma: 'y', Pos: 'CONJ', UR: 'i', Spelling: 'y' },
      { Lemma: 'que', Pos: 'COMP', UR: 'k e', Spelling: 'que' },
      { Lemma: 'yo', Pos: 'PRON', UR: 'ˈdʒ o', Spelling: 'yo', SemanticTags: ['pron:1sg', 'animate', 'human'] },
      { Lemma: 'ella', Pos: 'PRON', UR: 'ˈe ʎ a', Spelling: 'ella', LexClass: 'Fem', SemanticTags: ['pron:3sg', 'animate', 'human'] },
      { Lemma: 'ellos', Pos: 'PRON', UR: 'ˈe ʎ o s', Spelling: 'ellos', LexClass: 'Masc', SemanticTags: ['pron:3pl', 'animate', 'human'] },
    ],
    Affixes: [
      { Name: 'Plural /s/', Pos: 'N', FeatureName: 'Number', FeatureValue: 'Pl', Affix: '-s', IsPrefix: false, Condition: '[manner=vowel]', Enabled: true },
      { Name: 'Plural /es/', Pos: 'N', FeatureName: 'Number', FeatureValue: 'Pl', Affix: '-e s', IsPrefix: false, Condition: '[-sonorant]', Enabled: true },
      { Name: 'Fem Adj', Pos: 'ADJ', FeatureName: 'Class', FeatureValue: 'Fem', Affix: '-a', IsPrefix: false, Enabled: true },
      { Name: 'Masc Adj', Pos: 'ADJ', FeatureName: 'Class', FeatureValue: 'Masc', Affix: '-o', IsPrefix: false, Enabled: true },
      { Name: '3sg Pres', Pos: 'V', FeatureName: 'Agreement', FeatureValue: '3sg', Affix: '-e', IsPrefix: false, Enabled: true },
      { Name: 'Past Preterite', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Past', Affix: '-o', IsPrefix: false, Enabled: true },
    ],
    WordOrder: 'SVO',
    ClauseTemplate: 'Transitive',
    SyntaxConfig: {
      ...DEFAULT_SYNTAX_CONFIG,
      alignment: 'NomAcc',
      adjectiveOrder: 'AfterNoun',
      determinerOrder: 'BeforeNoun',
      adpositionType: 'Preposition',
      proDrop: true,
      allowPassive: true,
      allowEmbeddedClauses: true,
      allowRelativeClauses: true,
    },
    OrthographyRules: [
      { Phone: 'dʒ', Grapheme: 'y', Enabled: true },
      { Phone: 'tʃ', Grapheme: 'ch', Enabled: true },
      { Phone: 'ɲ', Grapheme: 'ñ', Enabled: true },
      { Phone: 'ʎ', Grapheme: 'll', Enabled: true },
      { Phone: 'r', Grapheme: 'rr', Enabled: true },
      { Phone: 'x', Grapheme: 'j', Enabled: true },
      { Phone: 'β', Grapheme: 'b', Enabled: true },
      { Phone: 'ð', Grapheme: 'd', Enabled: true },
      { Phone: 'ɣ', Grapheme: 'g', Enabled: true },
      { Phone: 'ɾ', Grapheme: 'r', Enabled: true },
      { Phone: 'k', Grapheme: 'qu', NextContext: 'e', Enabled: true },
      { Phone: 'k', Grapheme: 'c', Enabled: true },
    ],
    OrthographyExceptions: [
      { Input: 'el', Output: 'el' },
      { Input: 'un', Output: 'un' },
      { Input: 'la', Output: 'la' },
      { Input: 'una', Output: 'una' },
      { Input: 'aɣwa', Output: 'agua' },
      { Input: 'pero', Output: 'perro' },
      { Input: 'peros', Output: 'perros' },
      { Input: 'gato', Output: 'gato' },
      { Input: 'omβɾe', Output: 'hombre' },
      { Input: 'omβɾes', Output: 'hombres' },
      { Input: 'i', Output: 'y' },
      { Input: 'kaminaɾ', Output: 'caminar' },
      { Input: 'kamina', Output: 'camina' },
      { Input: 'kamino', Output: 'caminó' },
      { Input: 'koɾeɾ', Output: 'correr' },
      { Input: 'koɾe', Output: 'corre' },
      { Input: 'koɾjo', Output: 'corrió' },
    ],
    Capitalization: 'SentenceInitial',
    WritingSystem: createLanguageWritingSystem('spanish'),
    Pipeline: {
      syntaxGeneratorId: 'phrase-structure-syntax',
      morphologyRealizerId: 'standard-morphology',
      orthographyRendererId: 'standard-orthography',
      enabledPhonoPluginRules: [],
    },
  };
}

export function createGermanPresetProjectState(): LanguageProjectState {
  const consonants = ['p', 't', 'k', 'b', 'd', 'g', 'pf', 'ts', 'tʃ', 'f', 'v', 's', 'z', 'ʃ', 'ç', 'x', 'h', 'm', 'n', 'ŋ', 'l', 'ʁ', 'j'];
  const vowels = ['a', 'eː', 'iː', 'oː', 'uː', 'ɛ', 'ɪ', 'ɔ', 'ʊ', 'yː', 'øː', 'aɪ', 'aʊ', 'ɔɪ', 'ə', 'ɐ'];
  const phonemes: Phoneme[] = [
    ...consonants.map((c) => createPhoneme(c, 'C')),
    ...vowels.map((v) => createPhoneme(v, 'V')),
  ];
  return {
    SchemaVersion: 2,
    Name: 'Standard German (Deutsch)',
    Phonemes: phonemes,
    Consonants: consonants,
    Vowels: vowels,
    SyllableTemplates: [
      { pattern: 'CV', weight: 2 },
      { pattern: 'CVC', weight: 3 },
      { pattern: 'CCVC', weight: 2 },
    ],
    Phonotactics: {
      allowedOnsets: ['p', 't', 'k', 'b', 'd', 'g', 'f', 'v', 's', 'z', 'ʃ', 'ts', 'pf', 'm', 'n', 'l', 'ʁ', 'j', 'sp', 'st', 'ʃp', 'ʃt', 'kʁ', 'gʁ', 'bʁ', 'dʁ', 'tʁ', 'pʁ', 'fl', 'kl', 'pl', 'bl', 'gl'],
      allowedCodas: ['p', 't', 'k', 'f', 's', 'ʃ', 'ç', 'x', 'm', 'n', 'ŋ', 'l', 'ʁ', 'st', 'nt', 'nd', 'lt', 'ld', 'ʁt', 'ts', 'kst'],
      maxOnsetCluster: 3,
      maxCodaCluster: 3,
      forbiddenPatterns: [],
    },
    GeneratorOptions: { hyphenateSyllables: false, allowDuplicates: true },
    StressPattern: 'Initial',
    PhonologyRules: [
      { Name: 'Final Devoicing /b/ -> [p]', Target: 'b', Replacement: 'p', PrevPhone: null, NextPhone: '#', Condition: '', Enabled: true },
      { Name: 'Final Devoicing /d/ -> [t]', Target: 'd', Replacement: 't', PrevPhone: null, NextPhone: '#', Condition: '', Enabled: true },
      { Name: 'Final Devoicing /g/ -> [k]', Target: 'g', Replacement: 'k', PrevPhone: null, NextPhone: '#', Condition: '', Enabled: true },
      { Name: 'Final Devoicing /v/ -> [f]', Target: 'v', Replacement: 'f', PrevPhone: null, NextPhone: '#', Condition: '', Enabled: true },
      { Name: 'Final Devoicing /z/ -> [s]', Target: 'z', Replacement: 's', PrevPhone: null, NextPhone: '#', Condition: '', Enabled: true },
      { Name: 'Ich/Ach-Laut allophony', Target: 'x', Replacement: 'ç', PrevPhone: '[height=high]', NextPhone: null, Condition: '', Enabled: true },
    ],
    DiachronicRules: [],
    Lexemes: [
      { Lemma: 'der', Pos: 'DET', UR: 'd eː ɐ', Spelling: 'der', SemanticTags: ['det:def'], LexClass: 'Masc' },
      { Lemma: 'die', Pos: 'DET', UR: 'd iː', Spelling: 'die', SemanticTags: ['det:def'], LexClass: 'Fem' },
      { Lemma: 'das', Pos: 'DET', UR: 'd a s', Spelling: 'das', SemanticTags: ['det:def'], LexClass: 'Neut' },
      { Lemma: 'ein', Pos: 'DET', UR: 'aɪ n', Spelling: 'ein', SemanticTags: ['det:indef'], LexClass: 'Masc' },
      { Lemma: 'eine', Pos: 'DET', UR: 'aɪ n ə', Spelling: 'eine', SemanticTags: ['det:indef'], LexClass: 'Fem' },
      { Lemma: 'Hund', Pos: 'N', UR: 'ˈh ʊ n t', Spelling: 'Hund', SemanticTags: ['animate', 'animal'], LexClass: 'Masc', ProtoUR: 'ˈh u n d' },
      { Lemma: 'Katze', Pos: 'N', UR: 'ˈk a ts ə', Spelling: 'Katze', SemanticTags: ['animate', 'animal'], LexClass: 'Fem', ProtoUR: 'ˈk a t s a' },
      { Lemma: 'Mensch', Pos: 'N', UR: 'ˈm ɛ n ʃ', Spelling: 'Mensch', SemanticTags: ['animate', 'human'], LexClass: 'Masc' },
      { Lemma: 'Wasser', Pos: 'N', UR: 'ˈv a s ɐ', Spelling: 'Wasser', SemanticTags: ['liquid', 'mass'], LexClass: 'Neut', ProtoUR: 'ˈw a t s e r' },
      { Lemma: 'Haus', Pos: 'N', UR: 'ˈh aʊ s', Spelling: 'Haus', SemanticTags: ['place', 'concrete'], LexClass: 'Neut' },
      { Lemma: 'Park', Pos: 'N', UR: 'ˈp a ʁ k', Spelling: 'Park', SemanticTags: ['place', 'concrete'], LexClass: 'Masc' },
      { Lemma: 'Buch', Pos: 'N', UR: 'ˈb uː x', Spelling: 'Buch', SemanticTags: ['concrete'], LexClass: 'Neut' },
      { Lemma: 'sehen', Pos: 'V', UR: 'ˈz eː ə n', Spelling: 'sehen', Irregulars: { 'Tense=Past': 'ˈz aː', 'Agreement=3sg': 'ˈz iː t' } },
      { Lemma: 'gehen', Pos: 'V', UR: 'ˈg eː ə n', Spelling: 'gehen', Irregulars: { 'Tense=Past': 'ˈg i ŋ', 'Agreement=3sg': 'ˈg eː t' } },
      { Lemma: 'laufen', Pos: 'V', UR: 'ˈl aʊ f ə n', Spelling: 'laufen', Irregulars: { 'Tense=Past': 'ˈl iː f', 'Agreement=3sg': 'ˈl ɔɪ f t' } },
      { Lemma: 'trinken', Pos: 'V', UR: 'ˈt ʁ ɪ ŋ k ə n', Spelling: 'trinken', Irregulars: { 'Tense=Past': 'ˈt ʁ a ŋ k', 'Agreement=3sg': 'ˈt ʁ ɪ ŋ k t' } },
      { Lemma: 'klein', Pos: 'ADJ', UR: 'k l aɪ n', Spelling: 'klein' },
      { Lemma: 'groß', Pos: 'ADJ', UR: 'g ʁ oː s', Spelling: 'groß' },
      { Lemma: 'schnell', Pos: 'ADJ', UR: 'ʃ n ɛ l', Spelling: 'schnell' },
      { Lemma: 'in', Pos: 'PREP', UR: 'ɪ n', Spelling: 'in' },
      { Lemma: 'mit', Pos: 'PREP', UR: 'm ɪ t', Spelling: 'mit' },
      { Lemma: 'und', Pos: 'CONJ', UR: 'ʊ n t', Spelling: 'und' },
      { Lemma: 'dass', Pos: 'COMP', UR: 'd a s', Spelling: 'dass' },
      { Lemma: 'ich', Pos: 'PRON', UR: 'ˈɪ ç', Spelling: 'ich', SemanticTags: ['pron:1sg', 'animate', 'human'] },
      { Lemma: 'er', Pos: 'PRON', UR: 'ˈeː ɐ', Spelling: 'er', LexClass: 'Masc', SemanticTags: ['pron:3sg', 'animate', 'human'] },
      { Lemma: 'sie', Pos: 'PRON', UR: 'ˈz iː', Spelling: 'sie', LexClass: 'Fem', SemanticTags: ['pron:3sg', 'animate', 'human'] },
      { Lemma: 'wir', Pos: 'PRON', UR: 'ˈv iː ɐ', Spelling: 'wir', SemanticTags: ['pron:1pl', 'animate', 'human'] },
    ],
    Affixes: [
      { Name: 'Plural -e', Pos: 'N', FeatureName: 'Number', FeatureValue: 'Pl', Affix: '-ə', IsPrefix: false, Enabled: true },
      { Name: '3sg Pres', Pos: 'V', FeatureName: 'Agreement', FeatureValue: '3sg', Affix: '-t', IsPrefix: false, Enabled: true },
      { Name: 'Past -te', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Past', Affix: '-t ə', IsPrefix: false, Enabled: true },
    ],
    WordOrder: 'SVO',
    ClauseTemplate: 'Transitive',
    SyntaxConfig: {
      ...DEFAULT_SYNTAX_CONFIG,
      alignment: 'NomAcc',
      adjectiveOrder: 'BeforeNoun',
      determinerOrder: 'BeforeNoun',
      adpositionType: 'Preposition',
      allowPassive: true,
      allowEmbeddedClauses: true,
      allowRelativeClauses: true,
    },
    OrthographyRules: [
      { Phone: 'ʃ', Grapheme: 'sch', Enabled: true },
      { Phone: 'ç', Grapheme: 'ch', Enabled: true },
      { Phone: 'x', Grapheme: 'ch', Enabled: true },
      { Phone: 'ts', Grapheme: 'z', Enabled: true },
      { Phone: 'pf', Grapheme: 'pf', Enabled: true },
      { Phone: 'aɪ', Grapheme: 'ei', Enabled: true },
      { Phone: 'aʊ', Grapheme: 'au', Enabled: true },
      { Phone: 'ɔɪ', Grapheme: 'eu', Enabled: true },
      { Phone: 'v', Grapheme: 'w', Enabled: true },
      { Phone: 'f', Grapheme: 'f', Enabled: true },
      { Phone: 'z', Grapheme: 's', Enabled: true },
      { Phone: 'ʁ', Grapheme: 'r', Enabled: true },
      { Phone: 'ŋ', Grapheme: 'ng', Enabled: true },
      { Phone: 'eː', Grapheme: 'ee', Enabled: true },
      { Phone: 'iː', Grapheme: 'ie', Enabled: true },
      { Phone: 'oː', Grapheme: 'o', Enabled: true },
      { Phone: 'uː', Grapheme: 'u', Enabled: true },
      { Phone: 'yː', Grapheme: 'ü', Enabled: true },
      { Phone: 'øː', Grapheme: 'ö', Enabled: true },
      { Phone: 'ɛ', Grapheme: 'e', Enabled: true },
      { Phone: 'ɪ', Grapheme: 'i', Enabled: true },
      { Phone: 'ɔ', Grapheme: 'o', Enabled: true },
      { Phone: 'ʊ', Grapheme: 'u', Enabled: true },
      { Phone: 'ə', Grapheme: 'e', Enabled: true },
      { Phone: 'ɐ', Grapheme: 'er', Enabled: true },
    ],
    OrthographyExceptions: [
      { Input: 'deːɐ', Output: 'der' },
      { Input: 'ʊnt', Output: 'und' },
      { Input: 'ɪn', Output: 'in' },
      { Input: 'mɪt', Output: 'mit' },
      { Input: 'hʊnt', Output: 'Hund' },
      { Input: 'hʊndə', Output: 'Hunde' },
      { Input: 'gʁoːs', Output: 'groß' },
      { Input: 'zeːən', Output: 'sehen' },
      { Input: 'zaː', Output: 'sah' },
      { Input: 'ziːt', Output: 'sieht' },
      { Input: 'geːən', Output: 'gehen' },
      { Input: 'giŋ', Output: 'ging' },
      { Input: 'geːt', Output: 'geht' },
      { Input: 'das', Output: 'das' },
      { Input: 'eːɐ', Output: 'er' },
      { Input: 'viːɐ', Output: 'wir' },
    ],
    Capitalization: 'SentenceInitial',
    WritingSystem: createLanguageWritingSystem('german'),
    Pipeline: {
      syntaxGeneratorId: 'phrase-structure-syntax',
      morphologyRealizerId: 'standard-morphology',
      orthographyRendererId: 'standard-orthography',
      enabledPhonoPluginRules: [],
    },
  };
}

export function createMandarinPresetProjectState(): LanguageProjectState {
  const consonants = ['p', 't', 'k', 'pʰ', 'tʰ', 'kʰ', 'ts', 'tsʰ', 'tʂ', 'tʂʰ', 'tɕ', 'tɕʰ', 'f', 's', 'ʂ', 'ɕ', 'x', 'm', 'n', 'ŋ', 'l', 'ɻ', 'w', 'j'];
  const vowels = ['a', 'o', 'ɤ', 'e', 'i', 'u', 'y', 'aɪ', 'eɪ', 'aʊ', 'oʊ'];
  const phonemes: Phoneme[] = [
    ...consonants.map((c) => createPhoneme(c, 'C')),
    ...vowels.map((v) => createPhoneme(v, 'V')),
  ];
  return {
    SchemaVersion: 2,
    Name: 'Mandarin Chinese (普通话)',
    Phonemes: phonemes,
    Consonants: consonants,
    Vowels: vowels,
    SyllableTemplates: [
      { pattern: 'CV', weight: 4 },
      { pattern: 'CVC', weight: 2 },
      { pattern: 'V', weight: 1 },
    ],
    Phonotactics: {
      allowedOnsets: ['p', 't', 'k', 'pʰ', 'tʰ', 'kʰ', 'ts', 'tsʰ', 'tʂ', 'tʂʰ', 'tɕ', 'tɕʰ', 'f', 's', 'ʂ', 'ɕ', 'x', 'm', 'n', 'l', 'ɻ', 'w', 'j'],
      allowedCodas: ['n', 'ŋ', 'ɻ'],
      maxOnsetCluster: 1,
      maxCodaCluster: 1,
      forbiddenPatterns: [],
    },
    GeneratorOptions: { hyphenateSyllables: false, allowDuplicates: true },
    StressPattern: 'None',
    PhonologyRules: [
      { Name: 'Third-Tone Sandhi', Target: '[tone=LHL]', Replacement: '[tone=LH]', PrevPhone: null, NextPhone: '[tone=LHL]', Condition: '', Enabled: true },
    ],
    DiachronicRules: [],
    Lexemes: [
      { Lemma: 'zhè', Pos: 'DET', UR: 'tʂ ɤ˥˩', Spelling: 'zhè', SemanticTags: ['det:def'] },
      { Lemma: 'nà', Pos: 'DET', UR: 'n a˥˩', Spelling: 'nà', SemanticTags: ['det:def'] },
      { Lemma: 'yī', Pos: 'DET', UR: 'i˥', Spelling: 'yī', SemanticTags: ['det:indef'] },
      { Lemma: 'rén', Pos: 'N', UR: 'ɻ ɤ n˧˥', Spelling: 'rén', SemanticTags: ['animate', 'human'] },
      { Lemma: 'gǒu', Pos: 'N', UR: 'k oʊ˨˩˦', Spelling: 'gǒu', SemanticTags: ['animate', 'animal'] },
      { Lemma: 'māo', Pos: 'N', UR: 'm aʊ˥', Spelling: 'māo', SemanticTags: ['animate', 'animal'] },
      { Lemma: 'shuǐ', Pos: 'N', UR: 'ʂ w eɪ˨˩˦', Spelling: 'shuǐ', SemanticTags: ['liquid', 'mass'] },
      { Lemma: 'fángzi', Pos: 'N', UR: 'f ɑ ŋ ˧˥ ts z̩', Spelling: 'fángzi', SemanticTags: ['place', 'concrete'] },
      { Lemma: 'shū', Pos: 'N', UR: 'ʂ u˥', Spelling: 'shū', SemanticTags: ['concrete'] },
      { Lemma: 'kàn', Pos: 'V', UR: 'kʰ a n˥˩', Spelling: 'kàn' },
      { Lemma: 'chī', Pos: 'V', UR: 'tʂʰ ɨ˥', Spelling: 'chī' },
      { Lemma: 'hē', Pos: 'V', UR: 'x ɤ˥', Spelling: 'hē' },
      { Lemma: 'zǒu', Pos: 'V', UR: 'ts oʊ˨˩˦', Spelling: 'zǒu' },
      { Lemma: 'xiǎo', Pos: 'ADJ', UR: 'ɕ j aʊ˨˩˦', Spelling: 'xiǎo' },
      { Lemma: 'dà', Pos: 'ADJ', UR: 't a˥˩', Spelling: 'dà' },
      { Lemma: 'zài', Pos: 'PREP', UR: 'ts aɪ˥˩', Spelling: 'zài' },
      { Lemma: 'hé', Pos: 'CONJ', UR: 'x ɤ˧˥', Spelling: 'hé' },
      { Lemma: 'wǒ', Pos: 'PRON', UR: 'w o˨˩˦', Spelling: 'wǒ', SemanticTags: ['pron:1sg', 'animate', 'human'] },
      { Lemma: 'nǐ', Pos: 'PRON', UR: 'n i˨˩˦', Spelling: 'nǐ', SemanticTags: ['pron:2sg', 'animate', 'human'] },
      { Lemma: 'tā', Pos: 'PRON', UR: 'tʰ a˥', Spelling: 'tā', SemanticTags: ['pron:3sg', 'animate', 'human'] },
    ],
    Affixes: [
      { Name: 'Plural -men', Pos: 'N', FeatureName: 'Number', FeatureValue: 'Pl', Affix: '-m ə n', IsPrefix: false, Enabled: true },
      { Name: 'Aspect -le', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Past', Affix: '-l ə', IsPrefix: false, Enabled: true },
    ],
    WordOrder: 'SVO',
    ClauseTemplate: 'Transitive',
    SyntaxConfig: {
      ...DEFAULT_SYNTAX_CONFIG,
      alignment: 'NomAcc',
      adjectiveOrder: 'BeforeNoun',
      determinerOrder: 'BeforeNoun',
      adpositionType: 'Preposition',
      proDrop: false,
      allowPassive: false,
    },
    OrthographyRules: [
      { Phone: 'pʰ', Grapheme: 'p', Enabled: true },
      { Phone: 'p', Grapheme: 'b', Enabled: true },
      { Phone: 'tʰ', Grapheme: 't', Enabled: true },
      { Phone: 't', Grapheme: 'd', Enabled: true },
      { Phone: 'kʰ', Grapheme: 'k', Enabled: true },
      { Phone: 'k', Grapheme: 'g', Enabled: true },
      { Phone: 'tɕʰ', Grapheme: 'q', Enabled: true },
      { Phone: 'tɕ', Grapheme: 'j', Enabled: true },
      { Phone: 'ɕ', Grapheme: 'x', Enabled: true },
      { Phone: 'tʂʰ', Grapheme: 'ch', Enabled: true },
      { Phone: 'tʂ', Grapheme: 'zh', Enabled: true },
      { Phone: 'ʂ', Grapheme: 'sh', Enabled: true },
      { Phone: 'ɻ', Grapheme: 'r', Enabled: true },
      { Phone: 'tsʰ', Grapheme: 'c', Enabled: true },
      { Phone: 'ts', Grapheme: 'z', Enabled: true },
      { Phone: 'ŋ', Grapheme: 'ng', Enabled: true },
      { Phone: 'j', Grapheme: 'i', Enabled: true },
      { Phone: 'ɤ', Grapheme: 'e', Enabled: true },
      { Phone: 'ə', Grapheme: 'e', Enabled: true },
      { Phone: 'ɨ', Grapheme: 'i', Enabled: true },
      { Phone: 'ɑ', Grapheme: 'a', Enabled: true },
    ],
    OrthographyExceptions: [
      { Input: 'tʂɤ˥˩', Output: 'zhè' },
      { Input: 'na˥˩', Output: 'nà' },
      { Input: 'i˥', Output: 'yī' },
      { Input: 'ɻɤn˧˥', Output: 'rén' },
      { Input: 'ɻɤn˧˥mən', Output: 'rénmen' },
      { Input: 'koʊ˨˩˦', Output: 'gǒu' },
      { Input: 'koʊ˨˩˦mən', Output: 'gǒumen' },
      { Input: 'maʊ˥', Output: 'māo' },
      { Input: 'maʊ˥mən', Output: 'māomen' },
      { Input: 'ʂweɪ˨˩˦', Output: 'shuǐ' },
      { Input: 'fɑŋ˧˥tsz̩', Output: 'fángzi' },
      { Input: 'ʂu˥', Output: 'shū' },
      { Input: 'kʰan˥˩', Output: 'kàn' },
      { Input: 'kʰan˥˩lə', Output: 'kànle' },
      { Input: 'tʂʰɨ˥', Output: 'chī' },
      { Input: 'tʂʰɨ˥lə', Output: 'chīle' },
      { Input: 'xɤ˥', Output: 'hē' },
      { Input: 'xɤ˥lə', Output: 'hēle' },
      { Input: 'tsoʊ˨˩˦', Output: 'zǒu' },
      { Input: 'tsoʊ˨˩˦lə', Output: 'zǒule' },
      { Input: 'ɕjaʊ˨˩˦', Output: 'xiǎo' },
      { Input: 'ta˥˩', Output: 'dà' },
      { Input: 'tsaɪ˥˩', Output: 'zài' },
      { Input: 'xɤ˧˥', Output: 'hé' },
      { Input: 'wo˨˩˦', Output: 'wǒ' },
      { Input: 'ni˨˩˦', Output: 'nǐ' },
      { Input: 'tʰa˥', Output: 'tā' },
    ],
    Capitalization: 'SentenceInitial',
    WritingSystem: createLanguageWritingSystem('mandarin'),
    Pipeline: {
      syntaxGeneratorId: 'phrase-structure-syntax',
      morphologyRealizerId: 'standard-morphology',
      orthographyRendererId: 'standard-orthography',
      enabledPhonoPluginRules: [],
    },
  };
}

export function createArabicPresetProjectState(): LanguageProjectState {
  const consonants = ['b', 't', 'd', 'k', 'q', 'ʔ', 'tˤ', 'dʒ', 'f', 'θ', 'ð', 's', 'sˤ', 'z', 'ʃ', 'x', 'ɣ', 'ħ', 'ʕ', 'h', 'm', 'n', 'r', 'l', 'w', 'j'];
  const vowels = ['a', 'i', 'u', 'aː', 'iː', 'uː'];
  const phonemes: Phoneme[] = [
    ...consonants.map((c) => createPhoneme(c, 'C')),
    ...vowels.map((v) => createPhoneme(v, 'V')),
  ];
  return {
    SchemaVersion: 2,
    Name: 'Arabic (MSA - العربية)',
    Phonemes: phonemes,
    Consonants: consonants,
    Vowels: vowels,
    SyllableTemplates: [
      { pattern: 'CV', weight: 4 },
      { pattern: 'CVC', weight: 3 },
      { pattern: 'CVː', weight: 2 },
    ],
    Phonotactics: {
      allowedOnsets: ['b', 't', 'd', 'k', 'q', 'ʔ', 'tˤ', 'dʒ', 'f', 'θ', 'ð', 's', 'sˤ', 'z', 'ʃ', 'x', 'ɣ', 'ħ', 'ʕ', 'h', 'm', 'n', 'r', 'l', 'w', 'j'],
      allowedCodas: ['b', 't', 'd', 'k', 'q', 'ʔ', 'tˤ', 'dʒ', 'f', 'θ', 'ð', 's', 'sˤ', 'z', 'ʃ', 'x', 'ɣ', 'ħ', 'ʕ', 'h', 'm', 'n', 'r', 'l'],
      maxOnsetCluster: 1,
      maxCodaCluster: 2,
      forbiddenPatterns: [],
    },
    GeneratorOptions: { hyphenateSyllables: false, allowDuplicates: true },
    StressPattern: 'Penultimate',
    PhonologyRules: [
      { Name: 'Coronal assimilation of article /l/', Target: 'l', Replacement: '[αplace]', PrevPhone: 'ʔ a', NextPhone: '[manner=fricative]', Condition: '', Enabled: true },
    ],
    DiachronicRules: [],
    Lexemes: [
      { Lemma: 'al', Pos: 'DET', UR: 'ʔ a l', Spelling: 'al-', SemanticTags: ['det:def'] },
      { Lemma: 'rajul', Pos: 'N', UR: 'ˈr a dʒ u l', Spelling: 'rajul', SemanticTags: ['animate', 'human', 'masc'], LexClass: 'Masc', ProtoUR: 'r a g u l' },
      { Lemma: 'imraah', Pos: 'N', UR: 'ˈi m r a ʔ a h', Spelling: 'imra\'ah', SemanticTags: ['animate', 'human', 'fem'], LexClass: 'Fem' },
      { Lemma: 'kalb', Pos: 'N', UR: 'ˈk a l b', Spelling: 'kalb', SemanticTags: ['animate', 'animal'], LexClass: 'Masc', ProtoUR: 'k a l b' },
      { Lemma: 'qitt', Pos: 'N', UR: 'ˈq i tˤ', Spelling: 'qitt', SemanticTags: ['animate', 'animal'], LexClass: 'Masc' },
      { Lemma: 'maa', Pos: 'N', UR: 'ˈm aː ʔ', Spelling: 'maa\'', SemanticTags: ['liquid', 'mass'] },
      { Lemma: 'bayt', Pos: 'N', UR: 'ˈb a j t', Spelling: 'bayt', SemanticTags: ['place', 'concrete'], LexClass: 'Masc', ProtoUR: 'b a y t' },
      { Lemma: 'kitaab', Pos: 'N', UR: 'k i ˈt aː b', Spelling: 'kitaab', SemanticTags: ['concrete'], LexClass: 'Masc' },
      { Lemma: 'kataba', Pos: 'V', UR: 'ˈk a t a b a', Spelling: 'kataba', ProtoUR: 'k a t a b a' },
      { Lemma: 'qaraa', Pos: 'V', UR: 'ˈq a r a ʔ a', Spelling: 'qara\'a' },
      { Lemma: 'raaa', Pos: 'V', UR: 'ˈr a ʔ aː', Spelling: 'ra\'aa' },
      { Lemma: 'shariba', Pos: 'V', UR: 'ˈʃ a r i b a', Spelling: 'shariba' },
      { Lemma: 'kabiir', Pos: 'ADJ', UR: 'k a ˈb iː r', Spelling: 'kabiir' },
      { Lemma: 'saghiir', Pos: 'ADJ', UR: 'sˤ a ˈɣ iː r', Spelling: 'saghiir' },
      { Lemma: 'fii', Pos: 'PREP', UR: 'f iː', Spelling: 'fii' },
      { Lemma: 'maa_prep', Pos: 'PREP', UR: 'ˈm a ʕ a', Spelling: 'ma\'a' },
      { Lemma: 'wa', Pos: 'CONJ', UR: 'w a', Spelling: 'wa' },
      { Lemma: 'huwa', Pos: 'PRON', UR: 'ˈh u w a', Spelling: 'huwa', LexClass: 'Masc', SemanticTags: ['pron:3sg', 'animate', 'human'] },
      { Lemma: 'hiya', Pos: 'PRON', UR: 'ˈh i j a', Spelling: 'hiya', LexClass: 'Fem', SemanticTags: ['pron:3sg', 'animate', 'human'] },
      { Lemma: 'hum', Pos: 'PRON', UR: 'h u m', Spelling: 'hum', LexClass: 'Masc', SemanticTags: ['pron:3pl', 'animate', 'human'] },
    ],
    Affixes: [
      { Name: 'Dual -aan', Pos: 'N', FeatureName: 'Number', FeatureValue: 'Dual', Affix: '-aː n', IsPrefix: false, Enabled: true },
      { Name: 'Plural -uun', Pos: 'N', FeatureName: 'Number', FeatureValue: 'Pl', Affix: '-uː n', IsPrefix: false, Enabled: true },
      { Name: 'Fem Suffix -at', Pos: 'N', FeatureName: 'Class', FeatureValue: 'Fem', Affix: '-a t', IsPrefix: false, Enabled: true },
      { Name: 'Passive CuCiCa', Pos: 'V', FeatureName: 'Voice', FeatureValue: 'Passive', Affix: 'C1 u C2 i C3 a', IsPrefix: false, AffixType: 'Template', Enabled: true },
      { Name: '3sg Fem Verb', Pos: 'V', FeatureName: 'Agreement', FeatureValue: '3sg', Affix: '-a t', IsPrefix: false, Enabled: true },
    ],
    WordOrder: 'VSO',
    ClauseTemplate: 'Transitive',
    SyntaxConfig: {
      ...DEFAULT_SYNTAX_CONFIG,
      alignment: 'NomAcc',
      adjectiveOrder: 'AfterNoun',
      determinerOrder: 'BeforeNoun',
      adpositionType: 'Preposition',
      proDrop: true,
      allowPassive: true,
    },
    OrthographyRules: [
      { Phone: 'aː', Grapheme: 'aa', Enabled: true },
      { Phone: 'iː', Grapheme: 'ii', Enabled: true },
      { Phone: 'uː', Grapheme: 'uu', Enabled: true },
      { Phone: 'ʃ', Grapheme: 'sh', Enabled: true },
      { Phone: 'x', Grapheme: 'kh', Enabled: true },
      { Phone: 'ɣ', Grapheme: 'gh', Enabled: true },
      { Phone: 'ħ', Grapheme: 'h', Enabled: true },
      { Phone: 'ʕ', Grapheme: '\'', Enabled: true },
      { Phone: 'ʔ', Grapheme: '\'', Enabled: true },
      { Phone: 'tˤ', Grapheme: 't', Enabled: true },
      { Phone: 'sˤ', Grapheme: 's', Enabled: true },
      { Phone: 'dʒ', Grapheme: 'j', Enabled: true },
      { Phone: 'θ', Grapheme: 'th', Enabled: true },
      { Phone: 'ð', Grapheme: 'dh', Enabled: true },
      { Phone: 'j', Grapheme: 'y', Enabled: true },
    ],
    OrthographyExceptions: [
      { Input: 'ʔal', Output: 'al-' },
      { Input: 'wa', Output: 'wa' },
      { Input: 'imraʔah', Output: 'imra\'ah' },
      { Input: 'imraʔahat', Output: 'imra\'at' },
      { Input: 'qitˤ', Output: 'qitt' },
    ],
    Capitalization: 'SentenceInitial',
    WritingSystem: createLanguageWritingSystem('arabic'),
    Pipeline: {
      syntaxGeneratorId: 'phrase-structure-syntax',
      morphologyRealizerId: 'standard-morphology',
      orthographyRendererId: 'standard-orthography',
      enabledPhonoPluginRules: [],
    },
  };
}

export function createJapanesePresetProjectState(): LanguageProjectState {
  const consonants = ['p', 't', 'k', 'b', 'd', 'g', 'ts', 'tɕ', 'dʑ', 's', 'ɕ', 'z', 'ʑ', 'h', 'ç', 'ɸ', 'm', 'n', 'ɲ', 'ŋ', 'ɴ', 'ɾ', 'w', 'j'];
  const vowels = ['a', 'i', 'u', 'e', 'o', 'aː', 'iː', 'uː', 'eː', 'oː'];
  const phonemes: Phoneme[] = [
    ...consonants.map((c) => createPhoneme(c, 'C')),
    ...vowels.map((v) => createPhoneme(v, 'V')),
  ];
  return {
    SchemaVersion: 2,
    Name: 'Japanese (日本語)',
    Phonemes: phonemes,
    Consonants: consonants,
    Vowels: vowels,
    SyllableTemplates: [
      { pattern: 'CV', weight: 4 },
      { pattern: 'V', weight: 1 },
      { pattern: 'CVC', weight: 1 },
    ],
    Phonotactics: {
      allowedOnsets: ['p', 't', 'k', 'b', 'd', 'g', 's', 'z', 'h', 'm', 'n', 'ɾ', 'w', 'j', 'tɕ', 'dʑ', 'ɕ', 'ts'],
      allowedCodas: ['n', 'ŋ', 'ɴ'],
      maxOnsetCluster: 1,
      maxCodaCluster: 1,
      forbiddenPatterns: [],
    },
    GeneratorOptions: { hyphenateSyllables: false, allowDuplicates: true },
    StressPattern: 'None',
    PhonologyRules: [
      { Name: 'Palatalization /t/ before /i/', Target: 't', Replacement: 'tɕ', PrevPhone: null, NextPhone: 'i', Condition: '', Enabled: true },
      { Name: 'Palatalization /s/ before /i/', Target: 's', Replacement: 'ɕ', PrevPhone: null, NextPhone: 'i', Condition: '', Enabled: true },
      { Name: 'Palatalization /h/ before /i/', Target: 'h', Replacement: 'ç', PrevPhone: null, NextPhone: 'i', Condition: '', Enabled: true },
      { Name: 'Affrication /t/ before /u/', Target: 't', Replacement: 'ts', PrevPhone: null, NextPhone: 'u', Condition: '', Enabled: true },
      { Name: 'Bilabial /h/ before /u/', Target: 'h', Replacement: 'ɸ', PrevPhone: null, NextPhone: 'u', Condition: '', Enabled: true },
    ],
    DiachronicRules: [],
    Lexemes: [
      { Lemma: 'kono', Pos: 'DET', UR: 'k o n o', Spelling: 'kono', SemanticTags: ['det:def'] },
      { Lemma: 'sono', Pos: 'DET', UR: 's o n o', Spelling: 'sono', SemanticTags: ['det:def'] },
      { Lemma: 'hito', Pos: 'N', UR: 'ç i t o', Spelling: 'hito', SemanticTags: ['animate', 'human'], ProtoUR: 'p i t o' },
      { Lemma: 'inu', Pos: 'N', UR: 'i n u', Spelling: 'inu', SemanticTags: ['animate', 'animal'], ProtoUR: 'i n u' },
      { Lemma: 'neko', Pos: 'N', UR: 'n e k o', Spelling: 'neko', SemanticTags: ['animate', 'animal'], ProtoUR: 'n e k o' },
      { Lemma: 'mizu', Pos: 'N', UR: 'm i z u', Spelling: 'mizu', SemanticTags: ['liquid', 'mass'], ProtoUR: 'm i d u' },
      { Lemma: 'ie', Pos: 'N', UR: 'i e', Spelling: 'ie', SemanticTags: ['place', 'concrete'], ProtoUR: 'i p e' },
      { Lemma: 'hon', Pos: 'N', UR: 'h o ɴ', Spelling: 'hon', SemanticTags: ['concrete'] },
      { Lemma: 'miru', Pos: 'V', UR: 'm i ɾ u', Spelling: 'miru', Irregulars: { 'Tense=Past': 'm i t a' } },
      { Lemma: 'taberu', Pos: 'V', UR: 't a b e ɾ u', Spelling: 'taberu', Irregulars: { 'Tense=Past': 't a b e t a' } },
      { Lemma: 'nomu', Pos: 'V', UR: 'n o m u', Spelling: 'nomu', Irregulars: { 'Tense=Past': 'n o n d a' } },
      { Lemma: 'iku', Pos: 'V', UR: 'i k u', Spelling: 'iku', Irregulars: { 'Tense=Past': 'i t t a' } },
      { Lemma: 'chiisai', Pos: 'ADJ', UR: 'tɕ iː s a i', Spelling: 'chiisai' },
      { Lemma: 'ookii', Pos: 'ADJ', UR: 'oː k iː', Spelling: 'ookii' },
      { Lemma: 'hayai', Pos: 'ADJ', UR: 'h a j a i', Spelling: 'hayai' },
      { Lemma: 'de', Pos: 'PREP', UR: 'd e', Spelling: 'de' },
      { Lemma: 'ni', Pos: 'PREP', UR: 'n i', Spelling: 'ni' },
      { Lemma: 'to', Pos: 'CONJ', UR: 't o', Spelling: 'to' },
      { Lemma: 'ka', Pos: 'Q', UR: 'k a', Spelling: 'ka' },
      { Lemma: 'watashi', Pos: 'PRON', UR: 'w a t a ɕ i', Spelling: 'watashi', SemanticTags: ['pron:1sg', 'animate', 'human'] },
      { Lemma: 'kare', Pos: 'PRON', UR: 'k a ɾ e', Spelling: 'kare', SemanticTags: ['pron:3sg', 'animate', 'human'] },
      { Lemma: 'kanojo', Pos: 'PRON', UR: 'k a n o dʑ o', Spelling: 'kanojo', SemanticTags: ['pron:3sg', 'animate', 'human'] },
    ],
    Affixes: [
      { Name: 'Past -ta', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Past', Affix: '-t a', IsPrefix: false, Enabled: true },
      { Name: 'Neg -nai', Pos: 'V', FeatureName: 'Polarity', FeatureValue: 'Neg', Affix: '-n a i', IsPrefix: false, Enabled: true },
      { Name: 'Polite -masu', Pos: 'V', FeatureName: 'Aspect', FeatureValue: 'Part', Affix: '-m a s u', IsPrefix: false, Enabled: true },
    ],
    WordOrder: 'SOV',
    ClauseTemplate: 'Transitive',
    SyntaxConfig: {
      ...DEFAULT_SYNTAX_CONFIG,
      alignment: 'NomAcc',
      adjectiveOrder: 'BeforeNoun',
      determinerOrder: 'BeforeNoun',
      adpositionType: 'Postposition',
      questionStrategy: 'Particle',
      proDrop: true,
      allowPassive: false,
    },
    OrthographyRules: [
      { Phone: 'tɕ', Grapheme: 'ch', Enabled: true },
      { Phone: 'ɕ', Grapheme: 'sh', Enabled: true },
      { Phone: 'dʑ', Grapheme: 'j', Enabled: true },
      { Phone: 'ts', Grapheme: 'ts', Enabled: true },
      { Phone: 'ɸ', Grapheme: 'f', Enabled: true },
      { Phone: 'ç', Grapheme: 'h', Enabled: true },
      { Phone: 'ɾ', Grapheme: 'r', Enabled: true },
      { Phone: 'ɴ', Grapheme: 'n', Enabled: true },
      { Phone: 'j', Grapheme: 'y', Enabled: true },
      { Phone: 'aː', Grapheme: 'aa', Enabled: true },
      { Phone: 'oː', Grapheme: 'oo', Enabled: true },
      { Phone: 'uː', Grapheme: 'uu', Enabled: true },
      { Phone: 'eː', Grapheme: 'ee', Enabled: true },
      { Phone: 'iː', Grapheme: 'ii', Enabled: true },
    ],
    OrthographyExceptions: [
      { Input: 'kononi', Output: 'kono ni' },
      { Input: 'inude', Output: 'inu de' },
    ],
    Capitalization: 'SentenceInitial',
    WritingSystem: createLanguageWritingSystem('japanese'),
    Pipeline: {
      syntaxGeneratorId: 'phrase-structure-syntax',
      morphologyRealizerId: 'standard-morphology',
      orthographyRendererId: 'standard-orthography',
      enabledPhonoPluginRules: [],
    },
  };
}

export function createTurkishPresetProjectState(): LanguageProjectState {
  const consonants = ['p', 'b', 't', 'd', 'k', 'g', 'c', 'ɟ', 'ɰ', 'tʃ', 'dʒ', 'f', 'v', 's', 'z', 'ʃ', 'ʒ', 'h', 'm', 'n', 'l', 'ɫ', 'ɾ', 'j'];
  const vowels = ['a', 'e', 'ɯ', 'i', 'o', 'ø', 'u', 'y'];
  const phonemes: Phoneme[] = [
    ...consonants.map((c) => createPhoneme(c, 'C')),
    ...vowels.map((v) => createPhoneme(v, 'V')),
  ];
  return {
    SchemaVersion: 2,
    Name: 'Turkish (Türkçe)',
    Phonemes: phonemes,
    Consonants: consonants,
    Vowels: vowels,
    SyllableTemplates: [
      { pattern: 'CV', weight: 3 },
      { pattern: 'CVC', weight: 3 },
      { pattern: 'VC', weight: 1 },
      { pattern: 'V', weight: 1 },
    ],
    Phonotactics: {
      allowedOnsets: ['p', 'b', 't', 'd', 'k', 'g', 'c', 'ɟ', 'tʃ', 'dʒ', 'f', 'v', 's', 'z', 'ʃ', 'h', 'm', 'n', 'l', 'ɾ', 'j'],
      allowedCodas: ['p', 't', 'k', 'c', 'ɰ', 'tʃ', 'f', 's', 'ʃ', 'h', 'm', 'n', 'l', 'ɾ', 'j', 'st', 'lt', 'rt', 'nt'],
      maxOnsetCluster: 1,
      maxCodaCluster: 2,
      forbiddenPatterns: [],
    },
    GeneratorOptions: { hyphenateSyllables: false, allowDuplicates: true },
    StressPattern: 'Final',
    PhonologyRules: [
      { Name: '2-way Backness Harmony', Target: 'e', Replacement: '[αback]', PrevPhone: 'C', NextPhone: null, Condition: '', Enabled: true },
      { Name: '4-way Backness+Rounding Harmony', Target: 'i', Replacement: '[αback, αround]', PrevPhone: 'C', NextPhone: null, Condition: '', Enabled: true },
      { Name: 'Intervocalic /k/ softening', Target: 'k', Replacement: 'ɰ', PrevPhone: 'V', NextPhone: 'V', Condition: '', Enabled: true },
    ],
    DiachronicRules: [],
    Lexemes: [
      { Lemma: 'bir', Pos: 'DET', UR: 'b i ɾ', Spelling: 'bir', SemanticTags: ['det:indef'] },
      { Lemma: 'bu', Pos: 'DET', UR: 'b u', Spelling: 'bu', SemanticTags: ['det:def'] },
      { Lemma: 'ev', Pos: 'N', UR: 'e v', Spelling: 'ev', SemanticTags: ['place', 'concrete'] },
      { Lemma: 'adam', Pos: 'N', UR: 'a d a m', Spelling: 'adam', SemanticTags: ['animate', 'human'] },
      { Lemma: 'kadın', Pos: 'N', UR: 'k a d ɯ n', Spelling: 'kadın', SemanticTags: ['animate', 'human'] },
      { Lemma: 'köpek', Pos: 'N', UR: 'c ø p e c', Spelling: 'köpek', SemanticTags: ['animate', 'animal'] },
      { Lemma: 'kedi', Pos: 'N', UR: 'c e d i', Spelling: 'kedi', SemanticTags: ['animate', 'animal'] },
      { Lemma: 'su', Pos: 'N', UR: 's u', Spelling: 'su', SemanticTags: ['liquid', 'mass'] },
      { Lemma: 'kitap', Pos: 'N', UR: 'c i t a p', Spelling: 'kitap', SemanticTags: ['concrete'] },
      { Lemma: 'görmek', Pos: 'V', UR: 'ɟ ø ɾ m e c', Spelling: 'görmek', Irregulars: { 'Tense=Past': 'ɟ ø ɾ d y' } },
      { Lemma: 'gitmek', Pos: 'V', UR: 'ɟ i t m e c', Spelling: 'gitmek', Irregulars: { 'Tense=Past': 'ɟ i t t i' } },
      { Lemma: 'yemek', Pos: 'V', UR: 'j e m e c', Spelling: 'yemek', Irregulars: { 'Tense=Past': 'j e d i' } },
      { Lemma: 'içmek', Pos: 'V', UR: 'i tʃ m e c', Spelling: 'içmek', Irregulars: { 'Tense=Past': 'i tʃ t i' } },
      { Lemma: 'küçük', Pos: 'ADJ', UR: 'c y tʃ y c', Spelling: 'küçük' },
      { Lemma: 'büyük', Pos: 'ADJ', UR: 'b y j y c', Spelling: 'büyük' },
      { Lemma: 'güzel', Pos: 'ADJ', UR: 'ɟ y z e l', Spelling: 'güzel' },
      { Lemma: 'içinde', Pos: 'PREP', UR: 'i tʃ i n d e', Spelling: 'içinde' },
      { Lemma: 've', Pos: 'CONJ', UR: 'v e', Spelling: 've' },
      { Lemma: 'ben', Pos: 'PRON', UR: 'b e n', Spelling: 'ben', SemanticTags: ['pron:1sg', 'animate', 'human'] },
      { Lemma: 'o', Pos: 'PRON', UR: 'o', Spelling: 'o', SemanticTags: ['pron:3sg', 'animate', 'human'] },
      { Lemma: 'onlar', Pos: 'PRON', UR: 'o n l a ɾ', Spelling: 'onlar', SemanticTags: ['pron:3pl', 'animate', 'human'] },
    ],
    Affixes: [
      { Name: 'Plural -ler/-lar', Pos: 'N', FeatureName: 'Number', FeatureValue: 'Pl', Affix: '-l e r', IsPrefix: false, Enabled: true },
      { Name: 'Past -di/-dı', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Past', Affix: '-d i', IsPrefix: false, Enabled: true },
      { Name: 'Accusative -i', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Acc', Affix: '-i', IsPrefix: false, Enabled: true },
      { Name: 'Dative -e', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Dat', Affix: '-e', IsPrefix: false, Enabled: true },
      { Name: 'Locative -de', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Loc', Affix: '-d e', IsPrefix: false, Enabled: true },
    ],
    WordOrder: 'SOV',
    ClauseTemplate: 'Transitive',
    SyntaxConfig: {
      ...DEFAULT_SYNTAX_CONFIG,
      alignment: 'NomAcc',
      adjectiveOrder: 'BeforeNoun',
      determinerOrder: 'BeforeNoun',
      adpositionType: 'Postposition',
      proDrop: true,
      allowPassive: true,
    },
    OrthographyRules: [
      { Phone: 'tʃ', Grapheme: 'ç', Enabled: true },
      { Phone: 'dʒ', Grapheme: 'c', Enabled: true },
      { Phone: 'ʃ', Grapheme: 'ş', Enabled: true },
      { Phone: 'ɯ', Grapheme: 'ı', Enabled: true },
      { Phone: 'ø', Grapheme: 'ö', Enabled: true },
      { Phone: 'y', Grapheme: 'ü', Enabled: true },
      { Phone: 'ɰ', Grapheme: 'ğ', Enabled: true },
      { Phone: 'c', Grapheme: 'k', Enabled: true },
      { Phone: 'ɟ', Grapheme: 'g', Enabled: true },
      { Phone: 'ɾ', Grapheme: 'r', Enabled: true },
      { Phone: 'ɫ', Grapheme: 'l', Enabled: true },
      { Phone: 'j', Grapheme: 'y', Enabled: true },
    ],
    OrthographyExceptions: [
      { Input: 'biɾ', Output: 'bir' },
      { Input: 'bu', Output: 'bu' },
      { Input: 'su', Output: 'su' },
    ],
    Capitalization: 'SentenceInitial',
    WritingSystem: createLanguageWritingSystem('turkish'),
    Pipeline: {
      syntaxGeneratorId: 'phrase-structure-syntax',
      morphologyRealizerId: 'standard-morphology',
      orthographyRendererId: 'standard-orthography',
      enabledPhonoPluginRules: [],
    },
  };
}

export function createSwahiliPresetProjectState(): LanguageProjectState {
  const consonants = ['p', 'b', 't', 'd', 'k', 'g', 'tʃ', 'dʒ', 'f', 'v', 'θ', 'ð', 's', 'z', 'ʃ', 'h', 'm', 'n', 'ɲ', 'ŋ', 'l', 'r', 'w', 'j'];
  const vowels = ['a', 'e', 'i', 'o', 'u'];
  const phonemes: Phoneme[] = [
    ...consonants.map((c) => createPhoneme(c, 'C')),
    ...vowels.map((v) => createPhoneme(v, 'V')),
  ];
  return {
    SchemaVersion: 2,
    Name: 'Swahili (Kiswahili)',
    Phonemes: phonemes,
    Consonants: consonants,
    Vowels: vowels,
    SyllableTemplates: [
      { pattern: 'CV', weight: 4 },
      { pattern: 'V', weight: 1 },
    ],
    Phonotactics: {
      allowedOnsets: ['p', 'b', 't', 'd', 'k', 'g', 'tʃ', 'dʒ', 'f', 'v', 's', 'z', 'ʃ', 'h', 'm', 'n', 'ɲ', 'l', 'r', 'w', 'j', 'mb', 'nd', 'ng', 'mv', 'nz'],
      allowedCodas: [],
      maxOnsetCluster: 2,
      maxCodaCluster: 0,
      forbiddenPatterns: [],
    },
    GeneratorOptions: { hyphenateSyllables: false, allowDuplicates: true },
    StressPattern: 'Penultimate',
    PhonologyRules: [],
    DiachronicRules: [],
    Lexemes: [
      { Lemma: 'mtu', Pos: 'N', UR: 'm t u', Spelling: 'mtu', SemanticTags: ['animate', 'human'], LexClass: 'M' },
      { Lemma: 'watu', Pos: 'N', UR: 'w a t u', Spelling: 'watu', SemanticTags: ['animate', 'human'], LexClass: 'Wa' },
      { Lemma: 'mtoto', Pos: 'N', UR: 'm t o t o', Spelling: 'mtoto', SemanticTags: ['animate', 'human'], LexClass: 'M' },
      { Lemma: 'mbwa', Pos: 'N', UR: 'm b w a', Spelling: 'mbwa', SemanticTags: ['animate', 'animal'], LexClass: 'N' },
      { Lemma: 'paka', Pos: 'N', UR: 'p a k a', Spelling: 'paka', SemanticTags: ['animate', 'animal'], LexClass: 'N' },
      { Lemma: 'maji', Pos: 'N', UR: 'm a dʒ i', Spelling: 'maji', SemanticTags: ['liquid', 'mass'], LexClass: 'Ma' },
      { Lemma: 'nyumba', Pos: 'N', UR: 'ɲ u m b a', Spelling: 'nyumba', SemanticTags: ['place', 'concrete'], LexClass: 'N' },
      { Lemma: 'kitabu', Pos: 'N', UR: 'k i t a b u', Spelling: 'kitabu', SemanticTags: ['concrete'], LexClass: 'Ki' },
      { Lemma: 'vitabu', Pos: 'N', UR: 'v i t a b u', Spelling: 'vitabu', SemanticTags: ['concrete'], LexClass: 'Vi' },
      { Lemma: 'ona', Pos: 'V', UR: 'o n a', Spelling: 'ona' },
      { Lemma: 'kula', Pos: 'V', UR: 'k u l a', Spelling: 'kula' },
      { Lemma: 'enda', Pos: 'V', UR: 'e n d a', Spelling: 'enda' },
      { Lemma: 'fanya', Pos: 'V', UR: 'f a ɲ a', Spelling: 'fanya' },
      { Lemma: 'dogo', Pos: 'ADJ', UR: 'd o g o', Spelling: 'dogo' },
      { Lemma: 'kubwa', Pos: 'ADJ', UR: 'k u b w a', Spelling: 'kubwa' },
      { Lemma: 'zuri', Pos: 'ADJ', UR: 'z u r i', Spelling: 'zuri' },
      { Lemma: 'katika', Pos: 'PREP', UR: 'k a t i k a', Spelling: 'katika' },
      { Lemma: 'na', Pos: 'CONJ', UR: 'n a', Spelling: 'na' },
      { Lemma: 'mimi', Pos: 'PRON', UR: 'm i m i', Spelling: 'mimi', SemanticTags: ['pron:1sg', 'animate', 'human'] },
      { Lemma: 'yeye', Pos: 'PRON', UR: 'j e j e', Spelling: 'yeye', SemanticTags: ['pron:3sg', 'animate', 'human'] },
      { Lemma: 'wao', Pos: 'PRON', UR: 'w a o', Spelling: 'wao', SemanticTags: ['pron:3pl', 'animate', 'human'] },
    ],
    Affixes: [
      { Name: 'Pres na-', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Pres', Affix: 'n a -', IsPrefix: true, Enabled: true },
      { Name: 'Past li-', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Past', Affix: 'l i -', IsPrefix: true, Enabled: true },
      { Name: 'Fut ta-', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Fut', Affix: 't a -', IsPrefix: true, Enabled: true },
      { Name: 'Class M Adj', Pos: 'ADJ', FeatureName: 'Class', FeatureValue: 'M', Affix: 'm -', IsPrefix: true, Enabled: true },
      { Name: 'Class Wa Adj', Pos: 'ADJ', FeatureName: 'Class', FeatureValue: 'Wa', Affix: 'w a -', IsPrefix: true, Enabled: true },
      { Name: 'Class Ki Adj', Pos: 'ADJ', FeatureName: 'Class', FeatureValue: 'Ki', Affix: 'k i -', IsPrefix: true, Enabled: true },
      { Name: 'Class Vi Adj', Pos: 'ADJ', FeatureName: 'Class', FeatureValue: 'Vi', Affix: 'v i -', IsPrefix: true, Enabled: true },
    ],
    WordOrder: 'SVO',
    ClauseTemplate: 'Transitive',
    SyntaxConfig: {
      ...DEFAULT_SYNTAX_CONFIG,
      alignment: 'NomAcc',
      adjectiveOrder: 'AfterNoun',
      determinerOrder: 'AfterNoun',
      adpositionType: 'Preposition',
      proDrop: false,
    },
    OrthographyRules: [
      { Phone: 'tʃ', Grapheme: 'ch', Enabled: true },
      { Phone: 'dʒ', Grapheme: 'j', Enabled: true },
      { Phone: 'ʃ', Grapheme: 'sh', Enabled: true },
      { Phone: 'ɲ', Grapheme: 'ny', Enabled: true },
      { Phone: 'ŋ', Grapheme: 'ng\'', Enabled: true },
      { Phone: 'j', Grapheme: 'y', Enabled: true },
    ],
    OrthographyExceptions: [
      { Input: 'na', Output: 'na' },
      { Input: 'katika', Output: 'katika' },
    ],
    Capitalization: 'SentenceInitial',
    WritingSystem: createLanguageWritingSystem('swahili'),
    Pipeline: {
      syntaxGeneratorId: 'phrase-structure-syntax',
      morphologyRealizerId: 'standard-morphology',
      orthographyRendererId: 'standard-orthography',
      enabledPhonoPluginRules: [],
    },
  };
}

export function createRussianPresetProjectState(): LanguageProjectState {
  const consonants = ['p', 'b', 't', 'd', 'k', 'g', 'f', 'v', 's', 'z', 'ʃ', 'ʒ', 'ts', 'tʃ', 'x', 'm', 'n', 'l', 'r', 'j', 'dʲ', 'tʲ', 'lʲ', 'nʲ'];
  const vowels = ['a', 'e', 'i', 'o', 'u', 'ɨ'];
  const phonemes: Phoneme[] = [
    ...consonants.map((c) => createPhoneme(c, 'C')),
    ...vowels.map((v) => createPhoneme(v, 'V')),
  ];
  return {
    SchemaVersion: 2,
    Name: 'Russian (Русский)',
    Phonemes: phonemes,
    Consonants: consonants,
    Vowels: vowels,
    SyllableTemplates: [
      { pattern: 'CV', weight: 3 },
      { pattern: 'CVC', weight: 3 },
      { pattern: 'CCVC', weight: 2 },
    ],
    Phonotactics: {
      allowedOnsets: ['p', 'b', 't', 'd', 'k', 'g', 'f', 'v', 's', 'z', 'ʃ', 'ʒ', 'ts', 'tʃ', 'x', 'm', 'n', 'l', 'r', 'pr', 'tr', 'kr', 'br', 'dr', 'gr', 'sp', 'st', 'sk', 'str'],
      allowedCodas: ['p', 't', 'k', 'f', 's', 'ʃ', 'x', 'm', 'n', 'l', 'r', 'dʲ', 'tʲ', 'st', 'nt', 'kt'],
      maxOnsetCluster: 3,
      maxCodaCluster: 2,
      forbiddenPatterns: [],
    },
    GeneratorOptions: { hyphenateSyllables: false, allowDuplicates: true },
    StressPattern: 'Lexical',
    PhonologyRules: [
      { Name: 'Final Devoicing /b/ -> [p]', Target: 'b', Replacement: 'p', PrevPhone: null, NextPhone: '#', Condition: '', Enabled: true },
      { Name: 'Final Devoicing /d/ -> [t]', Target: 'd', Replacement: 't', PrevPhone: null, NextPhone: '#', Condition: '', Enabled: true },
      { Name: 'Final Devoicing /g/ -> [k]', Target: 'g', Replacement: 'k', PrevPhone: null, NextPhone: '#', Condition: '', Enabled: true },
      { Name: 'Final Devoicing /v/ -> [f]', Target: 'v', Replacement: 'f', PrevPhone: null, NextPhone: '#', Condition: '', Enabled: true },
      { Name: 'Final Devoicing /z/ -> [s]', Target: 'z', Replacement: 's', PrevPhone: null, NextPhone: '#', Condition: '', Enabled: true },
      { Name: 'Final Devoicing /ʒ/ -> [ʃ]', Target: 'ʒ', Replacement: 'ʃ', PrevPhone: null, NextPhone: '#', Condition: '', Enabled: true },
      { Name: 'Vowel Reduction (unstressed o -> a)', Target: 'o', Replacement: 'a', PrevPhone: null, NextPhone: null, Condition: '[-stressed]', Enabled: true },
    ],
    DiachronicRules: [],
    Lexemes: [
      { Lemma: 'etot', Pos: 'DET', UR: 'ˈe t o t', Spelling: 'etot', SemanticTags: ['det:def'], LexClass: 'Masc' },
      { Lemma: 'eta', Pos: 'DET', UR: 'ˈe t a', Spelling: 'eta', SemanticTags: ['det:def'], LexClass: 'Fem' },
      { Lemma: 'chelovek', Pos: 'N', UR: 'tʃ e l o ˈv e k', Spelling: 'chelovek', SemanticTags: ['animate', 'human'], LexClass: 'Masc' },
      { Lemma: 'sobaka', Pos: 'N', UR: 's o ˈb a k a', Spelling: 'sobaka', SemanticTags: ['animate', 'animal'], LexClass: 'Fem' },
      { Lemma: 'koshka', Pos: 'N', UR: 'ˈk o ʃ k a', Spelling: 'koshka', SemanticTags: ['animate', 'animal'], LexClass: 'Fem' },
      { Lemma: 'voda', Pos: 'N', UR: 'v o ˈd a', Spelling: 'voda', SemanticTags: ['liquid', 'mass'], LexClass: 'Fem', ProtoUR: 'w o d a' },
      { Lemma: 'dom', Pos: 'N', UR: 'd o m', Spelling: 'dom', SemanticTags: ['place', 'concrete'], LexClass: 'Masc' },
      { Lemma: 'kniga', Pos: 'N', UR: 'ˈk n i g a', Spelling: 'kniga', SemanticTags: ['concrete'], LexClass: 'Fem' },
      { Lemma: 'videt', Pos: 'V', UR: 'ˈv i dʲ e tʲ', Spelling: 'videt\'', Irregulars: { 'Tense=Past': 'ˈv i dʲ e l', 'Agreement=3sg': 'ˈv i dʲ i t' } },
      { Lemma: 'chitat', Pos: 'V', UR: 'tʃ i ˈt a tʲ', Spelling: 'chitat\'', Irregulars: { 'Tense=Past': 'tʃ i ˈt a l', 'Agreement=3sg': 'tʃ i ˈt a j e t' } },
      { Lemma: 'idti', Pos: 'V', UR: 'i ˈt t i', Spelling: 'idti', Irregulars: { 'Tense=Past': 'ʃ o l', 'Agreement=3sg': 'i ˈdʲ o t' } },
      { Lemma: 'pit', Pos: 'V', UR: 'p i tʲ', Spelling: 'pit\'', Irregulars: { 'Tense=Past': 'p i l', 'Agreement=3sg': 'p j o t' } },
      { Lemma: 'malenkiy', Pos: 'ADJ', UR: 'ˈm a lʲ e nʲ k i j', Spelling: 'malen\'kiy' },
      { Lemma: 'bolshoy', Pos: 'ADJ', UR: 'b o lʲ ˈʃ o j', Spelling: 'bol\'shoy' },
      { Lemma: 'novyy', Pos: 'ADJ', UR: 'ˈn o v ɨ j', Spelling: 'novyy' },
      { Lemma: 'v', Pos: 'PREP', UR: 'v', Spelling: 'v' },
      { Lemma: 's', Pos: 'PREP', UR: 's', Spelling: 's' },
      { Lemma: 'i', Pos: 'CONJ', UR: 'i', Spelling: 'i' },
      { Lemma: 'chto', Pos: 'COMP', UR: 'tʃ t o', Spelling: 'chto' },
      { Lemma: 'ya', Pos: 'PRON', UR: 'j a', Spelling: 'ya', SemanticTags: ['pron:1sg', 'animate', 'human'] },
      { Lemma: 'on', Pos: 'PRON', UR: 'o n', Spelling: 'on', LexClass: 'Masc', SemanticTags: ['pron:3sg', 'animate', 'human'] },
      { Lemma: 'ona', Pos: 'PRON', UR: 'o ˈn a', Spelling: 'ona', LexClass: 'Fem', SemanticTags: ['pron:3sg', 'animate', 'human'] },
      { Lemma: 'oni', Pos: 'PRON', UR: 'o ˈn i', Spelling: 'oni', SemanticTags: ['pron:3pl', 'animate', 'human'] },
    ],
    Affixes: [
      { Name: 'Plural -y', Pos: 'N', FeatureName: 'Number', FeatureValue: 'Pl', Affix: '-ɨ', IsPrefix: false, Enabled: true },
      { Name: 'Past -l', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Past', Affix: '-l', IsPrefix: false, Enabled: true },
      { Name: '3sg Pres', Pos: 'V', FeatureName: 'Agreement', FeatureValue: '3sg', Affix: '-e t', IsPrefix: false, Enabled: true },
    ],
    WordOrder: 'SVO',
    ClauseTemplate: 'Transitive',
    SyntaxConfig: {
      ...DEFAULT_SYNTAX_CONFIG,
      alignment: 'NomAcc',
      adjectiveOrder: 'BeforeNoun',
      determinerOrder: 'BeforeNoun',
      adpositionType: 'Preposition',
      proDrop: true,
      allowPassive: true,
      allowEmbeddedClauses: true,
    },
    OrthographyRules: [
      { Phone: 'ʃ', Grapheme: 'sh', Enabled: true },
      { Phone: 'ʒ', Grapheme: 'zh', Enabled: true },
      { Phone: 'tʃ', Grapheme: 'ch', Enabled: true },
      { Phone: 'ts', Grapheme: 'ts', Enabled: true },
      { Phone: 'x', Grapheme: 'kh', Enabled: true },
      { Phone: 'ɨ', Grapheme: 'y', Enabled: true },
      { Phone: 'j', Grapheme: 'y', Enabled: true },
      { Phone: 'dʲ', Grapheme: 'd', Enabled: true },
      { Phone: 'tʲ', Grapheme: 't\'', Enabled: true },
      { Phone: 'lʲ', Grapheme: 'l\'', Enabled: true },
      { Phone: 'nʲ', Grapheme: 'n\'', Enabled: true },
    ],
    OrthographyExceptions: [
      { Input: 'etot', Output: 'etot' },
      { Input: 'etat', Output: 'etot' },
      { Input: 'v', Output: 'v' },
      { Input: 'f', Output: 'v' },
      { Input: 's', Output: 's' },
      { Input: 'i', Output: 'i' },
      { Input: 'tʃelavek', Output: 'chelovek' },
      { Input: 'sabaka', Output: 'sobaka' },
      { Input: 'vada', Output: 'voda' },
      { Input: 'balʲʃoj', Output: 'bol\'shoy' },
      { Input: 'idʲot', Output: 'idyot' },
      { Input: 'pjot', Output: 'pyot' },
      { Input: 'ana', Output: 'ona' },
      { Input: 'ani', Output: 'oni' },
    ],
    Capitalization: 'SentenceInitial',
    WritingSystem: createLanguageWritingSystem('russian'),
    Pipeline: {
      syntaxGeneratorId: 'phrase-structure-syntax',
      morphologyRealizerId: 'standard-morphology',
      orthographyRendererId: 'standard-orthography',
      enabledPhonoPluginRules: [],
    },
  };
}

export function createIndonesianPresetProjectState(): LanguageProjectState {
  const consonants = ['p', 'b', 't', 'd', 'k', 'g', 'tʃ', 'dʒ', 'f', 's', 'z', 'ʃ', 'x', 'h', 'm', 'n', 'ɲ', 'ŋ', 'l', 'r', 'w', 'j'];
  const vowels = ['a', 'e', 'ə', 'i', 'o', 'u'];
  const phonemes: Phoneme[] = [
    ...consonants.map((c) => createPhoneme(c, 'C')),
    ...vowels.map((v) => createPhoneme(v, 'V')),
  ];
  return {
    SchemaVersion: 2,
    Name: 'Indonesian (Bahasa Indonesia)',
    Phonemes: phonemes,
    Consonants: consonants,
    Vowels: vowels,
    SyllableTemplates: [
      { pattern: 'CV', weight: 4 },
      { pattern: 'CVC', weight: 3 },
      { pattern: 'V', weight: 1 },
    ],
    Phonotactics: {
      allowedOnsets: ['p', 'b', 't', 'd', 'k', 'g', 'tʃ', 'dʒ', 'f', 's', 'z', 'ʃ', 'x', 'h', 'm', 'n', 'ɲ', 'ŋ', 'l', 'r', 'w', 'j', 'tr', 'dr', 'kr', 'pr', 'br', 'bl', 'kl', 'pl'],
      allowedCodas: ['p', 't', 'k', 's', 'h', 'm', 'n', 'ŋ', 'l', 'r'],
      maxOnsetCluster: 2,
      maxCodaCluster: 1,
      forbiddenPatterns: [],
    },
    GeneratorOptions: { hyphenateSyllables: false, allowDuplicates: true },
    StressPattern: 'Penultimate',
    PhonologyRules: [
      { Name: 'Nasal prefix mutation before /p/', Target: 'p', Replacement: 'm', PrevPhone: 'm ə', NextPhone: 'V', Condition: '', Enabled: true },
      { Name: 'Nasal prefix mutation before /t/', Target: 't', Replacement: 'n', PrevPhone: 'm ə', NextPhone: 'V', Condition: '', Enabled: true },
      { Name: 'Nasal prefix mutation before /k/', Target: 'k', Replacement: 'ŋ', PrevPhone: 'm ə', NextPhone: 'V', Condition: '', Enabled: true },
    ],
    DiachronicRules: [],
    Lexemes: [
      { Lemma: 'itu', Pos: 'DET', UR: 'i t u', Spelling: 'itu', SemanticTags: ['det:def'] },
      { Lemma: 'ini', Pos: 'DET', UR: 'i n i', Spelling: 'ini', SemanticTags: ['det:def'] },
      { Lemma: 'sebuah', Pos: 'DET', UR: 's ə b u a h', Spelling: 'sebuah', SemanticTags: ['det:indef'] },
      { Lemma: 'orang', Pos: 'N', UR: 'o r a ŋ', Spelling: 'orang', SemanticTags: ['animate', 'human'] },
      { Lemma: 'anak', Pos: 'N', UR: 'a n a k', Spelling: 'anak', SemanticTags: ['animate', 'human'] },
      { Lemma: 'anjing', Pos: 'N', UR: 'a n dʒ i ŋ', Spelling: 'anjing', SemanticTags: ['animate', 'animal'] },
      { Lemma: 'kucing', Pos: 'N', UR: 'k u tʃ i ŋ', Spelling: 'kucing', SemanticTags: ['animate', 'animal'] },
      { Lemma: 'air', Pos: 'N', UR: 'a i r', Spelling: 'air', SemanticTags: ['liquid', 'mass'], ProtoUR: 'w a y ə r' },
      { Lemma: 'rumah', Pos: 'N', UR: 'r u m a h', Spelling: 'rumah', SemanticTags: ['place', 'concrete'], ProtoUR: 'r u m a q' },
      { Lemma: 'buku', Pos: 'N', UR: 'b u k u', Spelling: 'buku', SemanticTags: ['concrete'] },
      { Lemma: 'melihat', Pos: 'V', UR: 'm ə l i h a t', Spelling: 'melihat' },
      { Lemma: 'makan', Pos: 'V', UR: 'm a k a n', Spelling: 'makan' },
      { Lemma: 'minum', Pos: 'V', UR: 'm i n u m', Spelling: 'minum' },
      { Lemma: 'berjalan', Pos: 'V', UR: 'b ə r dʒ a l a n', Spelling: 'berjalan' },
      { Lemma: 'kecil', Pos: 'ADJ', UR: 'k ə tʃ i l', Spelling: 'kecil' },
      { Lemma: 'besar', Pos: 'ADJ', UR: 'b ə s a r', Spelling: 'besar' },
      { Lemma: 'cepat', Pos: 'ADJ', UR: 'tʃ ə p a t', Spelling: 'cepat' },
      { Lemma: 'di', Pos: 'PREP', UR: 'd i', Spelling: 'di' },
      { Lemma: 'dengan', Pos: 'PREP', UR: 'd ə ŋ a n', Spelling: 'dengan' },
      { Lemma: 'dan', Pos: 'CONJ', UR: 'd a n', Spelling: 'dan' },
      { Lemma: 'bahwa', Pos: 'COMP', UR: 'b a h w a', Spelling: 'bahwa' },
      { Lemma: 'saya', Pos: 'PRON', UR: 's a j a', Spelling: 'saya', SemanticTags: ['pron:1sg', 'animate', 'human'] },
      { Lemma: 'dia', Pos: 'PRON', UR: 'd i a', Spelling: 'dia', SemanticTags: ['pron:3sg', 'animate', 'human'] },
      { Lemma: 'mereka', Pos: 'PRON', UR: 'm ə r e k a', Spelling: 'mereka', SemanticTags: ['pron:3pl', 'animate', 'human'] },
    ],
    Affixes: [
      { Name: 'Active meN-', Pos: 'V', FeatureName: 'Voice', FeatureValue: 'Active', Affix: 'm ə n -', IsPrefix: true, Enabled: true },
      { Name: 'Passive di-', Pos: 'V', FeatureName: 'Voice', FeatureValue: 'Passive', Affix: 'd i -', IsPrefix: true, Enabled: true },
      { Name: 'Causative -kan', Pos: 'V', FeatureName: 'Aspect', FeatureValue: 'Part', Affix: '-k a n', IsPrefix: false, Enabled: true },
    ],
    WordOrder: 'SVO',
    ClauseTemplate: 'Transitive',
    SyntaxConfig: {
      ...DEFAULT_SYNTAX_CONFIG,
      alignment: 'NomAcc',
      adjectiveOrder: 'AfterNoun',
      determinerOrder: 'AfterNoun',
      adpositionType: 'Preposition',
      proDrop: false,
      allowPassive: true,
      allowEmbeddedClauses: true,
    },
    OrthographyRules: [
      { Phone: 'tʃ', Grapheme: 'c', Enabled: true },
      { Phone: 'dʒ', Grapheme: 'j', Enabled: true },
      { Phone: 'ɲ', Grapheme: 'ny', Enabled: true },
      { Phone: 'ŋ', Grapheme: 'ng', Enabled: true },
      { Phone: 'ʃ', Grapheme: 'sy', Enabled: true },
      { Phone: 'x', Grapheme: 'kh', Enabled: true },
      { Phone: 'ə', Grapheme: 'e', Enabled: true },
      { Phone: 'j', Grapheme: 'y', Enabled: true },
    ],
    OrthographyExceptions: [
      { Input: 'di', Output: 'di' },
      { Input: 'dan', Output: 'dan' },
      { Input: 'ini', Output: 'ini' },
      { Input: 'itu', Output: 'itu' },
    ],
    Capitalization: 'SentenceInitial',
    WritingSystem: createLanguageWritingSystem('indonesian'),
    Pipeline: {
      syntaxGeneratorId: 'phrase-structure-syntax',
      morphologyRealizerId: 'standard-morphology',
      orthographyRendererId: 'standard-orthography',
      enabledPhonoPluginRules: [],
    },
  };
}

export function createSumerianPresetProjectState(): LanguageProjectState {
  const consonants = ['p', 't', 'k', 'b', 'd', 'g', 's', 'z', 'ʃ', 'x', 'm', 'n', 'ŋ', 'l', 'r'];
  const vowels = ['a', 'e', 'i', 'u'];
  const phonemes: Phoneme[] = [
    ...consonants.map((c) => createPhoneme(c, 'C')),
    ...vowels.map((v) => createPhoneme(v, 'V')),
  ];
  return {
    SchemaVersion: 2,
    Name: 'Ancient Sumerian (Eme-ĝir)',
    Phonemes: phonemes,
    Consonants: consonants,
    Vowels: vowels,
    SyllableTemplates: [
      { pattern: 'CV', weight: 4 },
      { pattern: 'CVC', weight: 3 },
      { pattern: 'VC', weight: 2 },
      { pattern: 'V', weight: 1 },
    ],
    Phonotactics: {
      allowedOnsets: ['p', 't', 'k', 'b', 'd', 'g', 's', 'z', 'ʃ', 'x', 'm', 'n', 'ŋ', 'l', 'r'],
      allowedCodas: ['p', 't', 'k', 'b', 'd', 'g', 's', 'z', 'ʃ', 'x', 'm', 'n', 'ŋ', 'l', 'r'],
      maxOnsetCluster: 1,
      maxCodaCluster: 1,
      forbiddenPatterns: [],
    },
    GeneratorOptions: { hyphenateSyllables: false, allowDuplicates: true },
    StressPattern: 'Initial',
    PhonologyRules: [
      { Name: 'Labial nasal assimilation /n/ -> /m/ before /p/', Target: 'n', Replacement: 'm', PrevPhone: null, NextPhone: 'p', Condition: '', Enabled: true },
      { Name: 'Labial nasal assimilation /n/ -> /m/ before /b/', Target: 'n', Replacement: 'm', PrevPhone: null, NextPhone: 'b', Condition: '', Enabled: true },
      { Name: 'Velar nasal assimilation /n/ -> /ŋ/ before /k/', Target: 'n', Replacement: 'ŋ', PrevPhone: null, NextPhone: 'k', Condition: '', Enabled: true },
      { Name: 'Dental nasal assimilation /m/ -> /n/ before /t/', Target: 'm', Replacement: 'n', PrevPhone: null, NextPhone: 't', Condition: '', Enabled: true },
    ],
    DiachronicRules: [],
    Lexemes: [
      { Lemma: 'bi', Pos: 'DET', UR: 'b i', Gloss: 'this / that (dem)', Spelling: 'bi', SemanticTags: ['det:def'] },
      { Lemma: 'dili', Pos: 'DET', UR: 'd i l i', Gloss: 'a / single', Spelling: 'dili', SemanticTags: ['det:indef'] },
      { Lemma: 'lugal', Pos: 'N', UR: 'l u g a l', Gloss: 'king', Etymology: 'lu₂ (person) + gal (great)', Spelling: 'lugal', SemanticTags: ['animate', 'human'] },
      { Lemma: 'lu', Pos: 'N', UR: 'l u', Gloss: 'person / human', Spelling: 'lu', SemanticTags: ['animate', 'human'] },
      { Lemma: 'diŋir', Pos: 'N', UR: 'd i ŋ i r', Gloss: 'deity / god', Spelling: 'diĝir', SemanticTags: ['animate', 'human'] },
      { Lemma: 'ur', Pos: 'N', UR: 'u r', Gloss: 'dog / hound', Spelling: 'ur', SemanticTags: ['animate', 'animal'] },
      { Lemma: 'anše', Pos: 'N', UR: 'a n ʃ e', Gloss: 'donkey / equid', Spelling: 'anše', SemanticTags: ['animate', 'animal'] },
      { Lemma: 'e', Pos: 'N', UR: 'e', Gloss: 'house / temple', Spelling: 'e', SemanticTags: ['place', 'concrete'] },
      { Lemma: 'ki', Pos: 'N', UR: 'k i', Gloss: 'earth / place', Spelling: 'ki', SemanticTags: ['place', 'concrete'] },
      { Lemma: 'kur', Pos: 'N', UR: 'k u r', Gloss: 'mountain / foreign land', Spelling: 'kur', SemanticTags: ['place', 'concrete'] },
      { Lemma: 'a', Pos: 'N', UR: 'a', Gloss: 'water', Spelling: 'a', SemanticTags: ['liquid', 'mass'] },
      { Lemma: 'dub', Pos: 'N', UR: 'd u b', Gloss: 'clay tablet', Spelling: 'dub', SemanticTags: ['concrete'] },
      { Lemma: 'gin', Pos: 'V', UR: 'g i n', Gloss: 'go (hamṭu/marû)', Etymology: 'Suppletive hamṭu gin / marû du', Spelling: 'gin', Irregulars: { 'Tense=Pres': 'd u', 'Tense=Fut': 'd u' } },
      { Lemma: 'gar', Pos: 'V', UR: 'ŋ a r', Gloss: 'place / establish', Spelling: 'ĝar' },
      { Lemma: 'bar', Pos: 'V', UR: 'b a r', Gloss: 'see / look upon', Spelling: 'bar' },
      { Lemma: 'gu', Pos: 'V', UR: 'g u', Gloss: 'eat / consume', Spelling: 'gu' },
      { Lemma: 'naŋ', Pos: 'V', UR: 'n a ŋ', Gloss: 'drink', Spelling: 'naĝ' },
      { Lemma: 'šum', Pos: 'V', UR: 'ʃ u m', Gloss: 'give', Spelling: 'šum' },
      { Lemma: 'sar', Pos: 'V', UR: 's a r', Gloss: 'write / inscribe', Spelling: 'sar' },
      { Lemma: 'gal', Pos: 'ADJ', UR: 'g a l', Gloss: 'great / large', Spelling: 'gal' },
      { Lemma: 'tur', Pos: 'ADJ', UR: 't u r', Gloss: 'small / young', Spelling: 'tur' },
      { Lemma: 'kug', Pos: 'ADJ', UR: 'k u g', Gloss: 'pure / holy', Spelling: 'kug' },
      { Lemma: 'zid', Pos: 'ADJ', UR: 'z i d', Gloss: 'faithful / true', Spelling: 'zid' },
      { Lemma: 'ta', Pos: 'PREP', UR: 't a', Gloss: 'from (ablative)', Spelling: 'ta' },
      { Lemma: 'da', Pos: 'PREP', UR: 'd a', Gloss: 'with (comitative)', Spelling: 'da' },
      { Lemma: 'šè', Pos: 'PREP', UR: 'ʃ e', Gloss: 'toward (terminative)', Spelling: 'šè' },
      { Lemma: 'ù', Pos: 'CONJ', UR: 'u', Gloss: 'and', Spelling: 'ù' },
      { Lemma: 'tukumbi', Pos: 'COMP', UR: 't u k u m b i', Gloss: 'that / if', Spelling: 'tukumbi' },
      { Lemma: 'ŋe', Pos: 'PRON', UR: 'ŋ e', Gloss: 'I (1sg)', Spelling: 'ĝe', SemanticTags: ['pron:1sg', 'animate', 'human'] },
      { Lemma: 'ze', Pos: 'PRON', UR: 'z e', Gloss: 'you (2sg)', Spelling: 'ze', SemanticTags: ['pron:2sg', 'animate', 'human'] },
      { Lemma: 'ene', Pos: 'PRON', UR: 'e n e', Gloss: 'he / she (3sg.anim)', Spelling: 'ene', SemanticTags: ['pron:3sg', 'animate', 'human'] },
      { Lemma: 'enene', Pos: 'PRON', UR: 'e n e n e', Gloss: 'they (3pl.anim)', Spelling: 'enene', SemanticTags: ['pron:3pl', 'animate', 'human'] },
      // Authentic Sumerian Sexagesimal (Base-60, Decimal/Quinary sub-base) Numerals
      { Lemma: 'nu', Pos: 'NUM', UR: 'n u', Gloss: 'zero / none (0)', Etymology: 'Sumerian negative/zero particle', Spelling: 'nu', SemanticTags: ['num:0'] },
      { Lemma: 'diš', Pos: 'NUM', UR: 'd i ʃ', Gloss: 'one (1)', Etymology: 'Sumerian vertical wedge diš', Spelling: 'diš', SemanticTags: ['num:1'] },
      { Lemma: 'min', Pos: 'NUM', UR: 'm i n', Gloss: 'two (2)', Spelling: 'min', SemanticTags: ['num:2'] },
      { Lemma: 'eš', Pos: 'NUM', UR: 'e ʃ', Gloss: 'three (3)', Spelling: 'eš', SemanticTags: ['num:3'] },
      { Lemma: 'limmu', Pos: 'NUM', UR: 'l i m m u', Gloss: 'four (4)', Spelling: 'limmu', SemanticTags: ['num:4'] },
      { Lemma: 'ia', Pos: 'NUM', UR: 'i a', Gloss: 'five (5)', Spelling: 'ia', SemanticTags: ['num:5'] },
      { Lemma: 'aš', Pos: 'NUM', UR: 'a ʃ', Gloss: 'six (6)', Etymology: 'Quinary compound ia + aš (5+1)', Spelling: 'aš', SemanticTags: ['num:6'] },
      { Lemma: 'imin', Pos: 'NUM', UR: 'i m i n', Gloss: 'seven (7)', Etymology: 'Quinary compound ia + min (5+2)', Spelling: 'imin', SemanticTags: ['num:7'] },
      { Lemma: 'ussu', Pos: 'NUM', UR: 'u s s u', Gloss: 'eight (8)', Etymology: 'Quinary compound ia + eš (5+3)', Spelling: 'ussu', SemanticTags: ['num:8'] },
      { Lemma: 'ilimmu', Pos: 'NUM', UR: 'i l i m m u', Gloss: 'nine (9)', Etymology: 'Quinary compound ia + limmu (5+4)', Spelling: 'ilimmu', SemanticTags: ['num:9'] },
      { Lemma: 'u', Pos: 'NUM', UR: 'u', Gloss: 'ten (10)', Etymology: 'Sumerian Winkelhaken u', Spelling: 'u', SemanticTags: ['num:10'] },
      { Lemma: 'niš', Pos: 'NUM', UR: 'n i ʃ', Gloss: 'twenty (20)', Spelling: 'niš', SemanticTags: ['num:20'] },
      { Lemma: 'ušu', Pos: 'NUM', UR: 'u ʃ u', Gloss: 'thirty (30)', Etymology: 'eš × u (3×10)', Spelling: 'ušu', SemanticTags: ['num:30'] },
      { Lemma: 'nimin', Pos: 'NUM', UR: 'n i m i n', Gloss: 'forty (40)', Etymology: 'niš × min (20×2)', Spelling: 'nimin', SemanticTags: ['num:40'] },
      { Lemma: 'ninnu', Pos: 'NUM', UR: 'n i n n u', Gloss: 'fifty (50)', Etymology: 'nimin + u (40+10)', Spelling: 'ninnu', SemanticTags: ['num:50'] },
      { Lemma: 'geš', Pos: 'NUM', UR: 'g e ʃ', Gloss: 'sixty (60)', Etymology: 'Base-60 unit geš₂', Spelling: 'geš', SemanticTags: ['num:60'] },
      { Lemma: 'gešu', Pos: 'NUM', UR: 'g e ʃ u', Gloss: 'six hundred (600)', Etymology: 'geš × u (60×10)', Spelling: 'gešu', SemanticTags: ['num:600'] },
      { Lemma: 'šar', Pos: 'NUM', UR: 'ʃ a r', Gloss: '3600 (60²)', Etymology: 'Sexagesimal square šar₂', Spelling: 'šar', SemanticTags: ['num:3600'] },
    ],
    Affixes: [
      { Name: 'Plural -ene', Pos: 'N', FeatureName: 'Number', FeatureValue: 'Pl', Affix: '-e n e', IsPrefix: false, Enabled: true },
      { Name: 'Ergative -e', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Erg', Affix: '-e', IsPrefix: false, Enabled: true },
      { Name: 'Genitive -ak', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Gen', Affix: '-a k', IsPrefix: false, Enabled: true },
      { Name: 'Dative -ra', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Dat', Affix: '-r a', IsPrefix: false, Enabled: true },
      { Name: 'Ablative -ta', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Abl', Affix: '-t a', IsPrefix: false, Enabled: true },
      { Name: 'Terminative -šè', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Term', Affix: '-ʃ e', IsPrefix: false, Enabled: true },
      { Name: 'Ventive/Past mu-', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Past', Affix: 'm u -', IsPrefix: true, Enabled: true },
      { Name: 'Marû/Pres -e', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Pres', Affix: '-e', IsPrefix: false, Enabled: true },
      { Name: '3sg Agent n-', Pos: 'V', FeatureName: 'Agreement', FeatureValue: '3sg', Affix: 'n -', IsPrefix: true, Enabled: true },
      { Name: 'Cohortative/Imp ga-', Pos: 'V', FeatureName: 'Mood', FeatureValue: 'Imp', Affix: 'g a -', IsPrefix: true, Enabled: true },
      { Name: 'Interrogative -a', Pos: 'V', FeatureName: 'Mood', FeatureValue: 'YNQuestion', Affix: '-a', IsPrefix: false, Enabled: true },
    ],
    WordOrder: 'SOV',
    ClauseTemplate: 'Transitive',
    SyntaxConfig: {
      ...DEFAULT_SYNTAX_CONFIG,
      alignment: 'ErgAbs',
      adjectiveOrder: 'AfterNoun',
      determinerOrder: 'AfterNoun',
      adpositionType: 'Postposition',
      questionStrategy: 'Particle',
      proDrop: true,
      polypersonalAgreement: true,
      allowPassive: true,
      allowEmbeddedClauses: true,
    },
    NumeralConfig: {
      base: 60,
      subBase: 10,
      order: 'BigToSmall',
      additiveLinker: '',
      multiplierLinker: '',
      ordinalPrefix: '',
      ordinalSuffix: '-k a m',
      classifier: '',
    },
    OrthographyRules: [
      { Phone: 'ʃ', Grapheme: 'š', Enabled: true },
      { Phone: 'ŋ', Grapheme: 'ĝ', Enabled: true },
      { Phone: 'x', Grapheme: 'ḫ', Enabled: true },
    ],
    OrthographyExceptions: [
      { Input: 'bi', Output: 'bi' },
      { Input: 'ki', Output: 'ki' },
      { Input: 'a', Output: 'a' },
      { Input: 'e', Output: 'e' },
      { Input: 'u', Output: 'u' },
    ],
    Capitalization: 'None',
    WritingSystem: createLanguageWritingSystem('sumerian'),
    Pipeline: {
      syntaxGeneratorId: 'phrase-structure-syntax',
      morphologyRealizerId: 'standard-morphology',
      orthographyRendererId: 'standard-orthography',
      enabledPhonoPluginRules: [],
    },
  };
}

export function createLatinPresetProjectState(): LanguageProjectState {
  const consonants = [
    'p', 't', 'k', 'b', 'd', 'g',
    'kʷ', 'gʷ',
    'f', 's', 'h',
    'm', 'n',
    'l', 'r',
    'j', 'w',
  ];
  const vowels = [
    'a', 'aː', 'e', 'eː', 'i', 'iː', 'o', 'oː', 'u', 'uː',
    'ae̯', 'oe̯', 'au̯',
  ];
  const phonemes: Phoneme[] = [
    ...consonants.map((c) => createPhoneme(c, 'C')),
    ...vowels.map((v) => createPhoneme(v, 'V')),
  ];
  return {
    SchemaVersion: 2,
    Name: 'Classical Latin (Lingua Latina)',
    Phonemes: phonemes,
    Consonants: consonants,
    Vowels: vowels,
    SyllableTemplates: [
      { pattern: 'CV', weight: 4 },
      { pattern: 'CVC', weight: 3 },
      { pattern: 'CCV', weight: 2 },
      { pattern: 'CCVC', weight: 1 },
      { pattern: 'V', weight: 1 },
      { pattern: 'VC', weight: 1 },
    ],
    Phonotactics: {
      allowedOnsets: [
        'p', 't', 'k', 'b', 'd', 'g', 'kʷ', 'gʷ', 'f', 's', 'h', 'm', 'n', 'l', 'r', 'j', 'w',
        'pl', 'pr', 'bl', 'br', 'tr', 'dr', 'kl', 'kr', 'gl', 'gr', 'fl', 'fr',
        'sp', 'st', 'sk', 'skʷ', 'spl', 'spr', 'str', 'skr',
      ],
      allowedCodas: [
        'm', 'n', 's', 'r', 'l', 't', 'd', 'k', 'p',
        'ks', 'nt', 'nd', 'ns', 'lt', 'rt', 'st',
      ],
      maxOnsetCluster: 3,
      maxCodaCluster: 2,
      forbiddenPatterns: [],
    },
    GeneratorOptions: { hyphenateSyllables: false, allowDuplicates: true },
    StressPattern: 'Penultimate',
    PhonologyRules: [
      { Name: 'Intervocalic Rhotacism (*s -> r / V__V)', Target: 's', Replacement: 'r', PrevPhone: 'V', NextPhone: 'V', Condition: '', Enabled: true },
      { Name: 'Labial Nasal Assimilation (*n -> m / __p)', Target: 'n', Replacement: 'm', PrevPhone: null, NextPhone: 'p', Condition: '', Enabled: true },
      { Name: 'Velar Nasal Assimilation (*n -> ŋ / __k)', Target: 'n', Replacement: 'ŋ', PrevPhone: null, NextPhone: 'k', Condition: '', Enabled: true },
    ],
    DiachronicRules: [
      { Name: 'Final Nasal Loss (*m -> ∅ / __#)', Era: 'Vulgar Latin', Target: 'm', Replacement: '∅', NextPhone: '#', Enabled: true },
      { Name: 'Diphthong Monophthongization (*ae̯ -> ɛ)', Era: 'Vulgar Latin', Target: 'ae̯', Replacement: 'ɛ', Enabled: true },
      { Name: 'Intervocalic *b Spirantization (V_V)', Era: 'Vulgar Latin', Target: 'b', Replacement: 'v', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
      { Name: 'Intervocalic *d Loss (V_V)', Era: 'Vulgar Latin', Target: 'd', Replacement: '∅', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
      { Name: 'Intervocalic *p Voicing (V_V)', Era: 'Western Romance', Target: 'p', Replacement: 'b', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
      { Name: 'Intervocalic *t Voicing (V_V)', Era: 'Western Romance', Target: 't', Replacement: 'd', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
      { Name: 'Intervocalic *k Voicing (V_V)', Era: 'Western Romance', Target: 'k', Replacement: 'g', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
      { Name: 'Velar Palatalization before /i/ (*k -> tʃ)', Era: 'Romance Palatalization', Target: 'k', Replacement: 'tʃ', NextPhone: 'i', Enabled: true },
      { Name: 'Velar Palatalization before /e/ (*k -> tʃ)', Era: 'Romance Palatalization', Target: 'k', Replacement: 'tʃ', NextPhone: 'e', Enabled: true },
      { Name: 'Cluster Lenition (*kt -> jt)', Era: 'Romance Palatalization', Target: 'k', Replacement: 'j', NextPhone: 't', Enabled: true },
    ],
    Lexemes: [
      { Lemma: 'ille', Pos: 'DET', UR: 'ˈi l l e', Gloss: 'that / the (distal)', Spelling: 'ille', SemanticTags: ['det:def'], LexClass: 'Masc' },
      { Lemma: 'illa', Pos: 'DET', UR: 'ˈi l l a', Gloss: 'that / the (fem)', Spelling: 'illa', SemanticTags: ['det:def'], LexClass: 'Fem' },
      { Lemma: 'hic', Pos: 'DET', UR: 'h i k', Gloss: 'this (proximal)', Spelling: 'hic', SemanticTags: ['det:def'], LexClass: 'Masc' },
      { Lemma: 'quidam', Pos: 'DET', UR: 'ˈkʷ iː d a m', Gloss: 'a certain / some', Spelling: 'quidam', SemanticTags: ['det:indef'] },
      { Lemma: 'homo', Pos: 'N', UR: 'ˈh o m oː', Gloss: 'human / man', Etymology: 'Proto-Indo-European *dʰǵʰm̥mō', Spelling: 'homo', Irregulars: { 'Case=Acc': 'ˈh o m i n e m', 'Case=Gen': 'ˈh o m i n i s', 'Number=Pl': 'ˈh o m i n eː s' }, ProtoUR: 'ˈh o m i n e m', SemanticTags: ['animate', 'human'], LexClass: 'Masc' },
      { Lemma: 'caput', Pos: 'N', UR: 'ˈk a p u t', Gloss: 'head', Etymology: 'PIE *káput', Spelling: 'caput', Irregulars: { 'Case=Gen': 'ˈk a p i t i s', 'Number=Pl': 'ˈk a p i t a' }, ProtoUR: 'ˈk a p u t', SemanticTags: ['body', 'concrete'], LexClass: 'Neut' },
      { Lemma: 'oculus', Pos: 'N', UR: 'ˈo k u l u s', Gloss: 'eye', Etymology: 'PIE *h₃ókʷelos', Spelling: 'oculus', ProtoUR: 'ˈo k u l u m', SemanticTags: ['body', 'concrete'], LexClass: 'Masc' },
      { Lemma: 'vita', Pos: 'N', UR: 'ˈw iː t a', Gloss: 'life', Etymology: 'PIE *gʷih₃teh₂', Spelling: 'vita', ProtoUR: 'ˈw iː t a', SemanticTags: ['abstract'], LexClass: 'Fem' },
      { Lemma: 'canis', Pos: 'N', UR: 'ˈk a n i s', Gloss: 'dog / hound', Etymology: 'PIE *ḱwṓ', Spelling: 'canis', Irregulars: { 'Case=Acc': 'ˈk a n e m', 'Number=Pl': 'ˈk a n eː s' }, ProtoUR: 'ˈk a n i s', SemanticTags: ['animate', 'animal'], LexClass: 'Masc' },
      { Lemma: 'lupus', Pos: 'N', UR: 'ˈl uː p u s', Gloss: 'wolf', Etymology: 'PIE *wĺ̥kʷos', Spelling: 'lupus', ProtoUR: 'ˈl uː p u m', SemanticTags: ['animate', 'animal'], LexClass: 'Masc' },
      { Lemma: 'aqua', Pos: 'N', UR: 'ˈa kʷ a', Gloss: 'water', Etymology: 'PIE *h₂ékʷeh₂', Spelling: 'aqua', ProtoUR: 'ˈa kʷ a', SemanticTags: ['liquid', 'mass'], LexClass: 'Fem' },
      { Lemma: 'focus', Pos: 'N', UR: 'ˈf o k u s', Gloss: 'hearth / fire', Etymology: 'PIE *bʰoḱos', Spelling: 'focus', ProtoUR: 'ˈf o k u m', SemanticTags: ['fire', 'concrete'], LexClass: 'Masc' },
      { Lemma: 'nox', Pos: 'N', UR: 'n o k s', Gloss: 'night', Etymology: 'PIE *nókʷts', Spelling: 'nox', Irregulars: { 'Case=Acc': 'ˈn o k t e m', 'Case=Gen': 'ˈn o k t i s' }, ProtoUR: 'ˈn o k t e m', SemanticTags: ['time'], LexClass: 'Fem' },
      { Lemma: 'domus', Pos: 'N', UR: 'ˈd o m u s', Gloss: 'house / home', Etymology: 'PIE *dómos', Spelling: 'domus', ProtoUR: 'ˈd o m u m', SemanticTags: ['place', 'concrete'], LexClass: 'Fem' },
      { Lemma: 'mare', Pos: 'N', UR: 'ˈm a r e', Gloss: 'sea', Etymology: 'PIE *móri', Spelling: 'mare', ProtoUR: 'ˈm a r e', SemanticTags: ['liquid', 'place'], LexClass: 'Neut' },
      { Lemma: 'pater', Pos: 'N', UR: 'ˈp a t e r', Gloss: 'father', Etymology: 'PIE *ph₂tḗr', Spelling: 'pater', Irregulars: { 'Case=Acc': 'ˈp a t r e m', 'Case=Gen': 'ˈp a t r i s' }, ProtoUR: 'ˈp a t e r', SemanticTags: ['animate', 'human'], LexClass: 'Masc' },
      { Lemma: 'mater', Pos: 'N', UR: 'ˈm aː t e r', Gloss: 'mother', Etymology: 'PIE *méh₂tēr', Spelling: 'mater', Irregulars: { 'Case=Acc': 'ˈm aː t r e m', 'Case=Gen': 'ˈm aː t r i s' }, ProtoUR: 'ˈm aː t e r', SemanticTags: ['animate', 'human'], LexClass: 'Fem' },
      { Lemma: 'videre', Pos: 'V', UR: 'w i ˈd eː r e', Gloss: 'see / perceive', Etymology: 'PIE *weyd-', Spelling: 'videre', Irregulars: { 'Tense=Past': 'ˈw iː d i t', 'Agreement=3sg': 'ˈw i d e t' }, ProtoUR: 'w i ˈd eː r e' },
      { Lemma: 'amare', Pos: 'V', UR: 'a ˈm aː r e', Gloss: 'love / cherish', Etymology: 'Proto-Italic *amāō', Spelling: 'amare', Irregulars: { 'Tense=Past': 'a ˈm aː w i t', 'Agreement=3sg': 'ˈa m a t' }, ProtoUR: 'a ˈm aː r e' },
      { Lemma: 'cantare', Pos: 'V', UR: 'k a n ˈt aː r e', Gloss: 'sing', Etymology: 'Frequentative of canere', Spelling: 'cantare', Irregulars: { 'Tense=Past': 'k a n ˈt aː w i t', 'Agreement=3sg': 'ˈk a n t a t' }, ProtoUR: 'k a n ˈt aː r e' },
      { Lemma: 'currere', Pos: 'V', UR: 'ˈk u r r e r e', Gloss: 'run / hasten', Etymology: 'PIE *ḱers-', Spelling: 'currere', Irregulars: { 'Tense=Past': 'k u ˈk u r r i t', 'Agreement=3sg': 'ˈk u r r i t' }, ProtoUR: 'ˈk u r r e r e' },
      { Lemma: 'dare', Pos: 'V', UR: 'ˈd a r e', Gloss: 'give', Etymology: 'PIE *deh₃-', Spelling: 'dare', Irregulars: { 'Tense=Past': 'ˈd e d i t', 'Agreement=3sg': 'd a t' }, ProtoUR: 'ˈd a r e' },
      { Lemma: 'bonus', Pos: 'ADJ', UR: 'ˈb o n u s', Gloss: 'good / noble', Etymology: 'Old Latin duenos', Spelling: 'bonus', ProtoUR: 'ˈb o n u m' },
      { Lemma: 'magnus', Pos: 'ADJ', UR: 'ˈm a g n u s', Gloss: 'great / large', Etymology: 'PIE *meǵh₂-', Spelling: 'magnus', ProtoUR: 'ˈm a g n u m' },
      { Lemma: 'parvus', Pos: 'ADJ', UR: 'ˈp a r w u s', Gloss: 'small / little', Spelling: 'parvus', ProtoUR: 'ˈp a r w u m' },
      { Lemma: 'in', Pos: 'PREP', UR: 'i n', Gloss: 'in / into', Spelling: 'in' },
      { Lemma: 'cum', Pos: 'PREP', UR: 'k u m', Gloss: 'with', Spelling: 'cum' },
      { Lemma: 'et', Pos: 'CONJ', UR: 'e t', Gloss: 'and', Spelling: 'et' },
      { Lemma: 'non', Pos: 'NEG', UR: 'n oː n', Gloss: 'not', Spelling: 'non' },
      { Lemma: 'quod', Pos: 'COMP', UR: 'kʷ o d', Gloss: 'that / because', Spelling: 'quod' },
      { Lemma: 'ego', Pos: 'PRON', UR: 'ˈe g oː', Gloss: 'I (1sg)', Spelling: 'ego', Irregulars: { 'Case=Acc': 'm eː', 'Case=Gen': 'm e ˈiː', 'Case=Dat': 'ˈm i h i' }, SemanticTags: ['pron:1sg', 'animate', 'human'] },
      { Lemma: 'tu', Pos: 'PRON', UR: 't uː', Gloss: 'you (2sg)', Spelling: 'tu', Irregulars: { 'Case=Acc': 't eː', 'Case=Gen': 't u ˈiː', 'Case=Dat': 'ˈt i b i' }, SemanticTags: ['pron:2sg', 'animate', 'human'] },
      { Lemma: 'nos', Pos: 'PRON', UR: 'n oː s', Gloss: 'we (1pl)', Spelling: 'nos', SemanticTags: ['pron:1pl', 'animate', 'human'] },
      // Latin Decimal Numerals (I to X, C, M)
      { Lemma: 'nihil', Pos: 'NUM', UR: 'ˈn i h i l', Gloss: 'zero / nothing (0)', Spelling: 'nihil', SemanticTags: ['num:0'] },
      { Lemma: 'unus', Pos: 'NUM', UR: 'ˈuː n u s', Gloss: 'one (1)', Spelling: 'unus', SemanticTags: ['num:1'] },
      { Lemma: 'duo', Pos: 'NUM', UR: 'ˈd u oː', Gloss: 'two (2)', Spelling: 'duo', SemanticTags: ['num:2'] },
      { Lemma: 'tres', Pos: 'NUM', UR: 't r eː s', Gloss: 'three (3)', Spelling: 'tres', SemanticTags: ['num:3'] },
      { Lemma: 'quattuor', Pos: 'NUM', UR: 'ˈkʷ a t t u o r', Gloss: 'four (4)', Spelling: 'quattuor', SemanticTags: ['num:4'] },
      { Lemma: 'quinque', Pos: 'NUM', UR: 'ˈkʷ iː n kʷ e', Gloss: 'five (5)', Spelling: 'quinque', SemanticTags: ['num:5'] },
      { Lemma: 'sex', Pos: 'NUM', UR: 's e k s', Gloss: 'six (6)', Spelling: 'sex', SemanticTags: ['num:6'] },
      { Lemma: 'septem', Pos: 'NUM', UR: 'ˈs e p t e m', Gloss: 'seven (7)', Spelling: 'septem', SemanticTags: ['num:7'] },
      { Lemma: 'octo', Pos: 'NUM', UR: 'ˈo k t oː', Gloss: 'eight (8)', Spelling: 'octo', SemanticTags: ['num:8'] },
      { Lemma: 'novem', Pos: 'NUM', UR: 'ˈn o w e m', Gloss: 'nine (9)', Spelling: 'novem', SemanticTags: ['num:9'] },
      { Lemma: 'decem', Pos: 'NUM', UR: 'ˈd e k e m', Gloss: 'ten (10)', Spelling: 'decem', SemanticTags: ['num:10'] },
      { Lemma: 'viginti', Pos: 'NUM', UR: 'w iː ˈg i n t iː', Gloss: 'twenty (20)', Spelling: 'viginti', SemanticTags: ['num:20'] },
      { Lemma: 'centum', Pos: 'NUM', UR: 'ˈk e n t u m', Gloss: 'one hundred (100)', Etymology: 'PIE *ḱm̥tóm', Spelling: 'centum', ProtoUR: 'ˈk e n t u m', SemanticTags: ['num:100'] },
      { Lemma: 'mille', Pos: 'NUM', UR: 'ˈm iː l l e', Gloss: 'one thousand (1000)', Spelling: 'mille', SemanticTags: ['num:1000'] },
    ],
    Affixes: [
      { Name: 'Accusative -m', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Acc', Affix: '-m', IsPrefix: false, Condition: '[manner=vowel]', Enabled: true },
      { Name: 'Accusative -em', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Acc', Affix: '-e m', IsPrefix: false, Condition: '[-sonorant]', Enabled: true },
      { Name: 'Genitive -i', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Gen', Affix: '-iː', IsPrefix: false, Enabled: true },
      { Name: 'Dative -o', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Dat', Affix: '-oː', IsPrefix: false, Enabled: true },
      { Name: 'Ablative -o', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Abl', Affix: '-oː', IsPrefix: false, Enabled: true },
      { Name: 'Nom Plural -i', Pos: 'N', FeatureName: 'Number', FeatureValue: 'Pl', Affix: '-iː', IsPrefix: false, Enabled: true },
      { Name: '3sg Pres -t', Pos: 'V', FeatureName: 'Agreement', FeatureValue: '3sg', Affix: '-t', IsPrefix: false, Enabled: true },
      { Name: '3pl Pres -nt', Pos: 'V', FeatureName: 'Agreement', FeatureValue: '3pl', Affix: '-n t', IsPrefix: false, Enabled: true },
      { Name: 'Past Perfect -it', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Past', Affix: '-i t', IsPrefix: false, Enabled: true },
    ],
    WordOrder: 'SOV',
    ClauseTemplate: 'Transitive',
    SyntaxConfig: {
      ...DEFAULT_SYNTAX_CONFIG,
      alignment: 'NomAcc',
      adjectiveOrder: 'AfterNoun',
      determinerOrder: 'BeforeNoun',
      adpositionType: 'Preposition',
      proDrop: true,
      allowPassive: true,
      allowEmbeddedClauses: true,
      allowRelativeClauses: true,
    },
    NumeralConfig: {
      base: 10,
      subBase: 5,
      order: 'BigToSmall',
      additiveLinker: 'et',
      multiplierLinker: '',
      ordinalPrefix: '',
      ordinalSuffix: '-u s',
      classifier: '',
    },
    OrthographyRules: [
      { Phone: 'kʷ', Grapheme: 'qu', Enabled: true },
      { Phone: 'gʷ', Grapheme: 'gu', Enabled: true },
      { Phone: 'w', Grapheme: 'v', Enabled: true },
      { Phone: 'j', Grapheme: 'i', Enabled: true },
      { Phone: 'k', Grapheme: 'c', Enabled: true },
      { Phone: 'aː', Grapheme: 'ā', Enabled: true },
      { Phone: 'eː', Grapheme: 'ē', Enabled: true },
      { Phone: 'iː', Grapheme: 'ī', Enabled: true },
      { Phone: 'oː', Grapheme: 'ō', Enabled: true },
      { Phone: 'uː', Grapheme: 'ū', Enabled: true },
      { Phone: 'ae̯', Grapheme: 'ae', Enabled: true },
      { Phone: 'oe̯', Grapheme: 'oe', Enabled: true },
      { Phone: 'au̯', Grapheme: 'au', Enabled: true },
    ],
    OrthographyExceptions: [],
    Capitalization: 'SentenceInitial',
    WritingSystem: createLanguageWritingSystem('latin'),
    Pipeline: {
      syntaxGeneratorId: 'phrase-structure-syntax',
      morphologyRealizerId: 'standard-morphology',
      orthographyRendererId: 'standard-orthography',
      enabledPhonoPluginRules: [],
    },
  };
}

export function createOldEnglishPresetProjectState(): LanguageProjectState {
  const consonants = [
    'p', 't', 'k', 'b', 'd', 'g',
    'f', 'v', 'θ', 'ð', 's', 'z', 'ʃ', 'tʃ', 'dʒ', 'x', 'ɣ', 'h',
    'm', 'n', 'ŋ', 'l', 'r', 'w', 'j',
  ];
  const vowels = [
    'i', 'iː', 'y', 'yː', 'e', 'eː', 'æ', 'æː', 'a', 'aː', 'o', 'oː', 'u', 'uː',
    'æɑ', 'æɑː', 'eo', 'eoː',
  ];
  const allophones = new Set(['v', 'ð', 'z', 'ɣ', 'ŋ']);
  const phonemes: Phoneme[] = [
    ...consonants.map((c) => createPhoneme(c, 'C', { weight: allophones.has(c) ? 0 : 2 })),
    ...vowels.map((v) => createPhoneme(v, 'V')),
  ];
  return {
    SchemaVersion: 2,
    Name: 'Old English (Englisc)',
    Phonemes: phonemes,
    Consonants: consonants,
    Vowels: vowels,
    SyllableTemplates: [
      { pattern: 'CVC', weight: 4 },
      { pattern: 'CV', weight: 3 },
      { pattern: 'CCVC', weight: 2 },
      { pattern: 'CVCC', weight: 2 },
      { pattern: 'V', weight: 1 },
      { pattern: 'VC', weight: 1 },
    ],
    Phonotactics: {
      allowedOnsets: [
        'p', 't', 'k', 'b', 'd', 'g', 'f', 'θ', 's', 'ʃ', 'tʃ', 'x', 'h', 'm', 'n', 'l', 'r', 'w', 'j',
        'pr', 'br', 'tr', 'dr', 'kr', 'gr', 'fr', 'θr', 'wr', 'tw',
        'pl', 'bl', 'kl', 'gl', 'fl', 'sl', 'sm', 'sn', 'sp', 'st', 'sk', 'sw',
        'hw', 'hl', 'hr', 'hn', 'xl',
      ],
      allowedCodas: [
        'p', 't', 'k', 'b', 'd', 'g', 'f', 'θ', 's', 'x', 'm', 'n', 'ŋ', 'l', 'r', 'ʃ', 'tʃ',
        'st', 'sk', 'sp', 'nt', 'nd', 'nn', 'lt', 'ld', 'lk', 'lp', 'rt', 'rd', 'rk', 'rp', 'rn', 'rm', 'rɣ', 'xt', 'ft', 'ks',
      ],
      maxOnsetCluster: 2,
      maxCodaCluster: 2,
      forbiddenPatterns: [],
    },
    GeneratorOptions: { hyphenateSyllables: false, allowDuplicates: true },
    StressPattern: 'Initial',
    PhonologyRules: [
      { Name: 'Intervocalic /f/ Voicing (f -> v / V_V)', Target: 'f', Replacement: 'v', PrevPhone: 'V', NextPhone: 'V', Condition: '', Enabled: true },
      { Name: 'Intervocalic /θ/ Voicing (θ -> ð / V_V)', Target: 'θ', Replacement: 'ð', PrevPhone: 'V', NextPhone: 'V', Condition: '', Enabled: true },
      { Name: 'Intervocalic /s/ Voicing (s -> z / V_V)', Target: 's', Replacement: 'z', PrevPhone: 'V', NextPhone: 'V', Condition: '', Enabled: true },
    ],
    DiachronicRules: [
      { Name: 'Anglo-Frisian Brightening (*a -> æ)', Era: 'Anglo-Frisian', Target: 'a', Replacement: 'æ', Enabled: true },
      { Name: 'Breaking of /æ/ before /r/ (*æ -> æɑ)', Era: 'Anglo-Saxon Breaking', Target: 'æ', Replacement: 'æɑ', NextPhone: 'r', Enabled: true },
      { Name: 'Breaking of /e/ before /x/ (*e -> eo)', Era: 'Anglo-Saxon Breaking', Target: 'e', Replacement: 'eo', NextPhone: 'x', Enabled: true },
      { Name: 'Velar Palatalization (*k -> tʃ / __[front])', Era: 'Old English Palatalization', Target: 'k', Replacement: 'tʃ', NextPhone: 'i', Enabled: true },
      { Name: 'High Back i-Mutation (*u -> y)', Era: 'i-Mutation', Target: 'u', Replacement: 'y', Enabled: true },
      { Name: 'Long High Back i-Mutation (*uː -> yː)', Era: 'i-Mutation', Target: 'uː', Replacement: 'yː', Enabled: true },
      { Name: 'Long Mid Back i-Mutation (*oː -> eː)', Era: 'i-Mutation', Target: 'oː', Replacement: 'eː', Enabled: true },
      { Name: 'Front Rounded Unrounding (*y -> i)', Era: 'Middle English', Target: 'y', Replacement: 'i', Enabled: true },
      { Name: 'Diphthong Smoothing (*æɑ -> a)', Era: 'Middle English', Target: 'æɑ', Replacement: 'a', Enabled: true },
      { Name: 'High Front Diphthongization (*iː -> aɪ)', Era: 'Great Vowel Shift', Target: 'iː', Replacement: 'aɪ', Enabled: true },
    ],
    Lexemes: [
      { Lemma: 'se', Pos: 'DET', UR: 's eː', Gloss: 'the / that (masc)', Spelling: 'sē', SemanticTags: ['det:def'], LexClass: 'Masc' },
      { Lemma: 'seo', Pos: 'DET', UR: 's e oː', Gloss: 'the / that (fem)', Spelling: 'sēo', SemanticTags: ['det:def'], LexClass: 'Fem' },
      { Lemma: 'þæt', Pos: 'DET', UR: 'θ æ t', Gloss: 'the / that (neut)', Spelling: 'þæt', SemanticTags: ['det:def'], LexClass: 'Neut' },
      { Lemma: 'an', Pos: 'DET', UR: 'aː n', Gloss: 'a / an / one', Spelling: 'ān', SemanticTags: ['det:indef'] },
      { Lemma: 'mann', Pos: 'N', UR: 'ˈm a n n', Gloss: 'human / person', Etymology: 'Proto-Germanic *mannz', Spelling: 'mann', Irregulars: { 'Number=Pl': 'ˈm e n n' }, ProtoUR: 'ˈm a n n z', SemanticTags: ['animate', 'human'], LexClass: 'Masc' },
      { Lemma: 'cild', Pos: 'N', UR: 'ˈtʃ i l d', Gloss: 'child', Etymology: 'Proto-Germanic *kindam', Spelling: 'ċild', Irregulars: { 'Number=Pl': 'ˈtʃ i l d r u' }, ProtoUR: 'ˈk i n d', SemanticTags: ['animate', 'human'], LexClass: 'Neut' },
      { Lemma: 'mus', Pos: 'N', UR: 'ˈm uː s', Gloss: 'mouse', Etymology: 'Proto-Germanic *mūs', Spelling: 'mūs', Irregulars: { 'Number=Pl': 'ˈm yː s' }, ProtoUR: 'ˈm uː s i', SemanticTags: ['animate', 'animal'], LexClass: 'Fem' },
      { Lemma: 'fot', Pos: 'N', UR: 'ˈf oː t', Gloss: 'foot', Etymology: 'Proto-Germanic *fōts', Spelling: 'fōt', Irregulars: { 'Number=Pl': 'ˈf eː t' }, ProtoUR: 'ˈf oː t i z', SemanticTags: ['body', 'concrete'], LexClass: 'Masc' },
      { Lemma: 'hlaf', Pos: 'N', UR: 'ˈx l aː f', Gloss: 'bread / loaf', Etymology: 'Proto-Germanic *hlaibaz', Spelling: 'hlāf', ProtoUR: 'ˈx l a i b a z', SemanticTags: ['food', 'concrete'], LexClass: 'Masc' },
      { Lemma: 'scip', Pos: 'N', UR: 'ˈʃ i p', Gloss: 'ship / vessel', Etymology: 'Proto-Germanic *skipan', Spelling: 'scip', ProtoUR: 'ˈs k i p a n', SemanticTags: ['vehicle', 'concrete'], LexClass: 'Neut' },
      { Lemma: 'wæter', Pos: 'N', UR: 'ˈw æ t e r', Gloss: 'water', Etymology: 'Proto-Germanic *watōr', Spelling: 'wæter', ProtoUR: 'ˈw a t a r', SemanticTags: ['liquid', 'mass'], LexClass: 'Neut' },
      { Lemma: 'hund', Pos: 'N', UR: 'ˈh u n d', Gloss: 'hound / dog', Etymology: 'Proto-Germanic *hundaz', Spelling: 'hund', ProtoUR: 'ˈx u n d a z', SemanticTags: ['animate', 'animal'], LexClass: 'Masc' },
      { Lemma: 'fisc', Pos: 'N', UR: 'ˈf i ʃ', Gloss: 'fish', Etymology: 'Proto-Germanic *fiskaz', Spelling: 'fisc', ProtoUR: 'ˈf i s k a z', SemanticTags: ['animate', 'animal'], LexClass: 'Masc' },
      { Lemma: 'stan', Pos: 'N', UR: 'ˈs t aː n', Gloss: 'stone / rock', Etymology: 'Proto-Germanic *stainaz', Spelling: 'stān', ProtoUR: 'ˈs t a i n a z', SemanticTags: ['concrete'], LexClass: 'Masc' },
      { Lemma: 'deor', Pos: 'N', UR: 'ˈd e oː r', Gloss: 'beast / wild animal', Etymology: 'Proto-Germanic *deuzan', Spelling: 'dēor', ProtoUR: 'ˈd e u z a n', SemanticTags: ['animate', 'animal'], LexClass: 'Neut' },
      { Lemma: 'beorg', Pos: 'N', UR: 'ˈb e o r ɣ', Gloss: 'hill / mountain / barrow', Etymology: 'Proto-Germanic *bergaz', Spelling: 'beorg', ProtoUR: 'ˈb e r g', SemanticTags: ['place', 'concrete'], LexClass: 'Masc' },
      { Lemma: 'seon', Pos: 'V', UR: 'ˈs e oː n', Gloss: 'see / behold', Etymology: 'Proto-Germanic *sehwanan', Spelling: 'sēon', Irregulars: { 'Tense=Past': 'ˈs æɑ x', 'Agreement=3sg': 'ˈs i h θ' }, ProtoUR: 'ˈs e xʷ a n' },
      { Lemma: 'drifan', Pos: 'V', UR: 'ˈd r iː v a n', Gloss: 'drive / pursue', Etymology: 'Proto-Germanic *drībanan', Spelling: 'drīfan', Irregulars: { 'Tense=Past': 'ˈd r aː f', 'Agreement=3sg': 'ˈd r iː f θ' }, ProtoUR: 'ˈd r iː b a n' },
      { Lemma: 'etan', Pos: 'V', UR: 'ˈe t a n', Gloss: 'eat / consume', Etymology: 'Proto-Germanic *etanan', Spelling: 'etan', Irregulars: { 'Tense=Past': 'ˈæː t', 'Agreement=3sg': 'ˈi t e θ' }, ProtoUR: 'ˈe t a n a n' },
      { Lemma: 'drincan', Pos: 'V', UR: 'ˈd r i ŋ k a n', Gloss: 'drink', Etymology: 'Proto-Germanic *drinkanau', Spelling: 'drincan', Irregulars: { 'Tense=Past': 'ˈd r a ŋ k' }, ProtoUR: 'ˈd r i n k a n' },
      { Lemma: 'god', Pos: 'ADJ', UR: 'ˈg oː d', Gloss: 'good / noble', Etymology: 'Proto-Germanic *gōdaz', Spelling: 'gōd', ProtoUR: 'ˈg oː d a z' },
      { Lemma: 'eald', Pos: 'ADJ', UR: 'ˈæɑ l d', Gloss: 'old / ancient', Etymology: 'Proto-Germanic *aldaz', Spelling: 'eald', ProtoUR: 'ˈa l d a z' },
      { Lemma: 'micel', Pos: 'ADJ', UR: 'ˈm i tʃ e l', Gloss: 'great / much / big', Etymology: 'Proto-Germanic *mikilaz', Spelling: 'miċel', ProtoUR: 'ˈm e k i l a z' },
      { Lemma: 'lytel', Pos: 'ADJ', UR: 'ˈl yː t e l', Gloss: 'little / small', Spelling: 'lȳtel', ProtoUR: 'ˈl uː t i l' },
      { Lemma: 'on', Pos: 'PREP', UR: 'o n', Gloss: 'on / in', Spelling: 'on' },
      { Lemma: 'mid', Pos: 'PREP', UR: 'm i d', Gloss: 'with', Spelling: 'mid' },
      { Lemma: 'and', Pos: 'CONJ', UR: 'a n d', Gloss: 'and', Spelling: 'and' },
      { Lemma: 'ne', Pos: 'NEG', UR: 'n e', Gloss: 'not', Spelling: 'ne' },
      { Lemma: 'þæt_comp', Pos: 'COMP', UR: 'θ æ t', Gloss: 'that (complementizer)', Spelling: 'þæt' },
      { Lemma: 'ic', Pos: 'PRON', UR: 'i tʃ', Gloss: 'I (1sg)', Spelling: 'iċ', Irregulars: { 'Case=Acc': 'm e k', 'Case=Dat': 'm eː' }, SemanticTags: ['pron:1sg', 'animate', 'human'] },
      { Lemma: 'þu', Pos: 'PRON', UR: 'θ uː', Gloss: 'thou / you (2sg)', Spelling: 'þū', Irregulars: { 'Case=Acc': 'θ e k', 'Case=Dat': 'θ eː' }, SemanticTags: ['pron:2sg', 'animate', 'human'] },
      { Lemma: 'he', Pos: 'PRON', UR: 'h eː', Gloss: 'he (3sg.masc)', Spelling: 'hē', SemanticTags: ['pron:3sg', 'animate', 'human'], LexClass: 'Masc' },
      { Lemma: 'hie', Pos: 'PRON', UR: 'h iː e', Gloss: 'they (3pl)', Spelling: 'hīe', SemanticTags: ['pron:3pl', 'animate', 'human'] },
      // Old English Germanic Numerals (1 to 10, 100)
      { Lemma: 'naht', Pos: 'NUM', UR: 'n aː x t', Gloss: 'zero / naught (0)', Spelling: 'nāht', SemanticTags: ['num:0'] },
      { Lemma: 'an_num', Pos: 'NUM', UR: 'aː n', Gloss: 'one (1)', Spelling: 'ān', SemanticTags: ['num:1'] },
      { Lemma: 'twegen', Pos: 'NUM', UR: 'ˈt w eː j e n', Gloss: 'two (2)', Spelling: 'twēġen', SemanticTags: ['num:2'] },
      { Lemma: 'þreo', Pos: 'NUM', UR: 'θ r e oː', Gloss: 'three (3)', Spelling: 'þrēo', SemanticTags: ['num:3'] },
      { Lemma: 'feower', Pos: 'NUM', UR: 'ˈf e o w e r', Gloss: 'four (4)', Spelling: 'fēower', SemanticTags: ['num:4'] },
      { Lemma: 'fif', Pos: 'NUM', UR: 'f iː f', Gloss: 'five (5)', Spelling: 'fīf', SemanticTags: ['num:5'] },
      { Lemma: 'six', Pos: 'NUM', UR: 's i k s', Gloss: 'six (6)', Spelling: 'six', SemanticTags: ['num:6'] },
      { Lemma: 'seofon', Pos: 'NUM', UR: 'ˈs e o v o n', Gloss: 'seven (7)', Spelling: 'seofon', SemanticTags: ['num:7'] },
      { Lemma: 'eahta', Pos: 'NUM', UR: 'ˈæɑ x t a', Gloss: 'eight (8)', Spelling: 'eahta', SemanticTags: ['num:8'] },
      { Lemma: 'nigon', Pos: 'NUM', UR: 'ˈn i ɣ o n', Gloss: 'nine (9)', Spelling: 'nigon', SemanticTags: ['num:9'] },
      { Lemma: 'tien', Pos: 'NUM', UR: 't iː e n', Gloss: 'ten (10)', Spelling: 'tīen', SemanticTags: ['num:10'] },
      { Lemma: 'twentig', Pos: 'NUM', UR: 'ˈt w e n t i ɣ', Gloss: 'twenty (20)', Spelling: 'twēntiġ', SemanticTags: ['num:20'] },
      { Lemma: 'hund_num', Pos: 'NUM', UR: 'h u n d', Gloss: 'hundred (100)', Spelling: 'hund', SemanticTags: ['num:100'] },
    ],
    Affixes: [
      { Name: 'Nom/Acc Plural -as', Pos: 'N', FeatureName: 'Number', FeatureValue: 'Pl', Affix: '-a s', IsPrefix: false, Enabled: true },
      { Name: 'Genitive -es', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Gen', Affix: '-e s', IsPrefix: false, Enabled: true },
      { Name: 'Dative -e', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Dat', Affix: '-e', IsPrefix: false, Enabled: true },
      { Name: 'Dative Plural -um', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Dat', Affix: '-u m', IsPrefix: false, Condition: '[+plural]', Enabled: true },
      { Name: '3sg Pres -eþ', Pos: 'V', FeatureName: 'Agreement', FeatureValue: '3sg', Affix: '-e θ', IsPrefix: false, Enabled: true },
      { Name: 'Plural Pres -aþ', Pos: 'V', FeatureName: 'Agreement', FeatureValue: 'Pl', Affix: '-a θ', IsPrefix: false, Enabled: true },
      { Name: 'Past Weak -de', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Past', Affix: '-d e', IsPrefix: false, Enabled: true },
    ],
    WordOrder: 'SVO',
    ClauseTemplate: 'Transitive',
    SyntaxConfig: {
      ...DEFAULT_SYNTAX_CONFIG,
      alignment: 'NomAcc',
      adjectiveOrder: 'BeforeNoun',
      determinerOrder: 'BeforeNoun',
      adpositionType: 'Preposition',
      proDrop: false,
      allowPassive: true,
      allowEmbeddedClauses: true,
      allowRelativeClauses: true,
    },
    NumeralConfig: {
      base: 10,
      subBase: 5,
      order: 'BigToSmall',
      additiveLinker: 'and',
      multiplierLinker: '',
      ordinalPrefix: '',
      ordinalSuffix: '-þ a',
      classifier: '',
    },
    OrthographyRules: [
      { Phone: 'æɑː', Grapheme: 'ēa', Enabled: true },
      { Phone: 'æɑ', Grapheme: 'ea', Enabled: true },
      { Phone: 'eoː', Grapheme: 'ēo', Enabled: true },
      { Phone: 'eo', Grapheme: 'eo', Enabled: true },
      { Phone: 'aː', Grapheme: 'ā', Enabled: true },
      { Phone: 'eː', Grapheme: 'ē', Enabled: true },
      { Phone: 'iː', Grapheme: 'ī', Enabled: true },
      { Phone: 'oː', Grapheme: 'ō', Enabled: true },
      { Phone: 'uː', Grapheme: 'ū', Enabled: true },
      { Phone: 'æ', Grapheme: 'æ', Enabled: true },
      { Phone: 'æː', Grapheme: 'ǣ', Enabled: true },
      { Phone: 'θ', Grapheme: 'þ', Enabled: true },
      { Phone: 'ð', Grapheme: 'ð', Enabled: true },
      { Phone: 'ʃ', Grapheme: 'sc', Enabled: true },
      { Phone: 'tʃ', Grapheme: 'ċ', Enabled: true },
      { Phone: 'dʒ', Grapheme: 'cg', Enabled: true },
      { Phone: 'j', Grapheme: 'ġ', NextContext: 'e', Enabled: true },
      { Phone: 'j', Grapheme: 'ġ', NextContext: 'i', Enabled: true },
      { Phone: 'x', Grapheme: 'h', Enabled: true },
      { Phone: 'ɣ', Grapheme: 'g', Enabled: true },
      { Phone: 'ŋ', Grapheme: 'n', Enabled: true },
      { Phone: 'y', Grapheme: 'y', Enabled: true },
      { Phone: 'yː', Grapheme: 'ȳ', Enabled: true },
    ],
    OrthographyExceptions: [],
    Capitalization: 'SentenceInitial',
    WritingSystem: createLanguageWritingSystem('old-english'),
    Pipeline: {
      syntaxGeneratorId: 'phrase-structure-syntax',
      morphologyRealizerId: 'standard-morphology',
      orthographyRendererId: 'standard-orthography',
      enabledPhonoPluginRules: [],
    },
  };
}

export function createAncientGreekPresetProjectState(): LanguageProjectState {
  const consonants = [
    'p', 't', 'k', 'b', 'd', 'g',
    'pʰ', 'tʰ', 'kʰ',
    's', 'z', 'h',
    'm', 'n', 'l', 'r',
  ];
  const vowels = [
    'a', 'aː', 'e', 'eː', 'i', 'iː', 'o', 'oː', 'u', 'uː', 'y', 'yː',
    'ai̯', 'ei̯', 'oi̯', 'au̯', 'eu̯',
  ];
  const phonemes: Phoneme[] = [
    ...consonants.map((c) => createPhoneme(c, 'C')),
    ...vowels.map((v) => createPhoneme(v, 'V')),
  ];
  return {
    SchemaVersion: 2,
    Name: 'Ancient Greek (Ἑλληνική - Classical Attic)',
    Phonemes: phonemes,
    Consonants: consonants,
    Vowels: vowels,
    SyllableTemplates: [
      { pattern: 'CV', weight: 4 },
      { pattern: 'CVC', weight: 3 },
      { pattern: 'CCV', weight: 2 },
      { pattern: 'CCVC', weight: 1 },
      { pattern: 'V', weight: 1 },
      { pattern: 'VC', weight: 1 },
    ],
    Phonotactics: {
      allowedOnsets: [
        'p', 't', 'k', 'b', 'd', 'g', 'pʰ', 'tʰ', 'kʰ', 's', 'z', 'h', 'm', 'n', 'l', 'r',
        'pr', 'br', 'tr', 'dr', 'kr', 'gr', 'pʰr', 'tʰr', 'kʰr',
        'pl', 'bl', 'kl', 'gl', 'pʰl', 'kʰl',
        'sp', 'st', 'sk', 'spʰ', 'stʰ', 'skʰ', 'mn', 'pn', 'kn',
      ],
      allowedCodas: ['n', 'r', 's', 'k', 'p', 'ks', 'ps'],
      maxOnsetCluster: 3,
      maxCodaCluster: 2,
      forbiddenPatterns: [],
    },
    GeneratorOptions: { hyphenateSyllables: false, allowDuplicates: true },
    StressPattern: 'Penultimate',
    PhonologyRules: [
      { Name: 'Regressive Voicing Assimilation', Target: 's', Replacement: 'z', PrevPhone: null, NextPhone: 'b', Condition: '', Enabled: true },
      { Name: 'Dental Stop Deletion before /s/', Target: 't', Replacement: '∅', PrevPhone: null, NextPhone: 's', Condition: '', Enabled: true },
    ],
    DiachronicRules: [
      { Name: 'Initial S-Debuccalization (*s -> h / #__V)', Era: 'Proto-Greek', Target: 's', Replacement: 'h', PrevPhone: '#', NextPhone: 'V', Enabled: true },
      { Name: 'Intervocalic S-Loss (*s -> ∅ / V__V)', Era: 'Proto-Greek', Target: 's', Replacement: '∅', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
      { Name: 'Grassmann Aspirate Dissimilation (*dʰ -> t)', Era: "Grassmann's Law", Target: 'dʰ', Replacement: 't', NextPhone: 'i', Enabled: true },
      { Name: 'Aspirate Voicing Neutralization (*bʰ -> pʰ)', Era: 'Attic Aspirates', Target: 'bʰ', Replacement: 'pʰ', Enabled: true },
      { Name: 'Aspirate Voicing Neutralization (*dʰ -> tʰ)', Era: 'Attic Aspirates', Target: 'dʰ', Replacement: 'tʰ', Enabled: true },
      { Name: 'Aspirate Voicing Neutralization (*gʰ -> kʰ)', Era: 'Attic Aspirates', Target: 'gʰ', Replacement: 'kʰ', Enabled: true },
    ],
    Lexemes: [
      { Lemma: 'ho', Pos: 'DET', UR: 'h o', Gloss: 'the (masc)', Spelling: 'ὁ', SemanticTags: ['det:def'], LexClass: 'Masc' },
      { Lemma: 'he', Pos: 'DET', UR: 'h eː', Gloss: 'the (fem)', Spelling: 'ἡ', SemanticTags: ['det:def'], LexClass: 'Fem' },
      { Lemma: 'to', Pos: 'DET', UR: 't o', Gloss: 'the (neut)', Spelling: 'τό', SemanticTags: ['det:def'], LexClass: 'Neut' },
      { Lemma: 'tis', Pos: 'DET', UR: 't i s', Gloss: 'a / certain / someone', Spelling: 'τις', SemanticTags: ['det:indef'] },
      { Lemma: 'anthropos', Pos: 'N', UR: 'ˈa n tʰ r oː p o s', Gloss: 'human / man', Etymology: 'Proto-Greek *ánthrōpos', Spelling: 'ἄνθρωπος', Irregulars: { 'Case=Acc': 'ˈa n tʰ r oː p o n', 'Number=Pl': 'ˈa n tʰ r oː p o i' }, ProtoUR: 'ˈh₁ n̥ dʰ r o p o s', SemanticTags: ['animate', 'human'], LexClass: 'Masc' },
      { Lemma: 'hippos', Pos: 'N', UR: 'ˈh i p p o s', Gloss: 'horse', Etymology: 'PIE *h₁éḱwos', Spelling: 'ἵππος', ProtoUR: 'ˈh₁ e ḱ w o s', SemanticTags: ['animate', 'animal'], LexClass: 'Masc' },
      { Lemma: 'kuon', Pos: 'N', UR: 'ˈk y oː n', Gloss: 'dog / hound', Etymology: 'PIE *ḱwṓ', Spelling: 'κύων', Irregulars: { 'Case=Acc': 'ˈk y n a', 'Case=Gen': 'k y ˈn o s' }, ProtoUR: 'ˈḱ w oː n', SemanticTags: ['animate', 'animal'], LexClass: 'Masc' },
      { Lemma: 'hydor', Pos: 'N', UR: 'ˈh y d oː r', Gloss: 'water', Etymology: 'PIE *wódr̥', Spelling: 'ὕδωρ', ProtoUR: 'ˈw o d r̥', SemanticTags: ['liquid', 'mass'], LexClass: 'Neut' },
      { Lemma: 'pyr', Pos: 'N', UR: 'p yː r', Gloss: 'fire', Etymology: 'PIE *péh₂wr̥', Spelling: 'πῦρ', ProtoUR: 'ˈp e h₂ w r̥', SemanticTags: ['fire', 'concrete'], LexClass: 'Neut' },
      { Lemma: 'pater', Pos: 'N', UR: 'p a ˈt eː r', Gloss: 'father', Etymology: 'PIE *ph₂tḗr', Spelling: 'πατήρ', Irregulars: { 'Case=Acc': 'p a ˈt e r a', 'Case=Gen': 'p a ˈt r o s' }, ProtoUR: 'ˈp h₂ t eː r', SemanticTags: ['animate', 'human'], LexClass: 'Masc' },
      { Lemma: 'meter', Pos: 'N', UR: 'm eː ˈt eː r', Gloss: 'mother', Etymology: 'PIE *méh₂tēr', Spelling: 'μήτηρ', Irregulars: { 'Case=Acc': 'm eː ˈt e r a', 'Case=Gen': 'm eː ˈt r o s' }, ProtoUR: 'ˈm e h₂ t eː r', SemanticTags: ['animate', 'human'], LexClass: 'Fem' },
      { Lemma: 'adelphos', Pos: 'N', UR: 'a d e l ˈpʰ o s', Gloss: 'brother', Spelling: 'ἀδελφός', ProtoUR: 'a d e l ˈpʰ o n', SemanticTags: ['animate', 'human'], LexClass: 'Masc' },
      { Lemma: 'thalassa', Pos: 'N', UR: 'tʰ a ˈl a s s a', Gloss: 'sea', Spelling: 'θάλασσα', SemanticTags: ['liquid', 'place'], LexClass: 'Fem' },
      { Lemma: 'oikos', Pos: 'N', UR: 'ˈoi̯ k o s', Gloss: 'house / home', Etymology: 'PIE *wóyḱos', Spelling: 'οἶκος', ProtoUR: 'ˈw o y ḱ o s', SemanticTags: ['place', 'concrete'], LexClass: 'Masc' },
      { Lemma: 'tithemi', Pos: 'V', UR: 'ˈt i tʰ eː m i', Gloss: 'put / place / set', Etymology: 'PIE *dʰi-dʰeh₁-mi (Grassmann’s Law)', Spelling: 'τίθημι', ProtoUR: 'ˈdʰ i dʰ eː m i' },
      { Lemma: 'horao', Pos: 'V', UR: 'h o ˈr aː oː', Gloss: 'see / behold', Spelling: 'ὁράω', Irregulars: { 'Tense=Past': 'ˈei̯ d o n' }, ProtoUR: 'ˈw e y d' },
      { Lemma: 'phileo', Pos: 'V', UR: 'pʰ i ˈl e oː', Gloss: 'love / cherish', Spelling: 'φιλέω', ProtoUR: 'pʰ i ˈl e oː' },
      { Lemma: 'esthio', Pos: 'V', UR: 'e s ˈtʰ iː oː', Gloss: 'eat / consume', Etymology: 'PIE *h₁ed-', Spelling: 'ἐσθίω', ProtoUR: 'ˈh₁ e d' },
      { Lemma: 'kalos', Pos: 'ADJ', UR: 'k a ˈl o s', Gloss: 'beautiful / noble', Spelling: 'καλός' },
      { Lemma: 'megas', Pos: 'ADJ', UR: 'ˈm e g a s', Gloss: 'great / big', Etymology: 'PIE *meǵh₂-', Spelling: 'μέγας', ProtoUR: 'ˈm e ǵ h₂' },
      { Lemma: 'en', Pos: 'PREP', UR: 'e n', Gloss: 'in / among', Spelling: 'ἐν' },
      { Lemma: 'syn', Pos: 'PREP', UR: 's y n', Gloss: 'with', Spelling: 'σύν' },
      { Lemma: 'kai', Pos: 'CONJ', UR: 'k ai̯', Gloss: 'and', Spelling: 'καί' },
      { Lemma: 'ou', Pos: 'NEG', UR: 'uː', Gloss: 'not', Spelling: 'οὐ' },
      { Lemma: 'hoti', Pos: 'COMP', UR: 'ˈh o t i', Gloss: 'that / because', Spelling: 'ὅτι' },
      { Lemma: 'ego', Pos: 'PRON', UR: 'e ˈg oː', Gloss: 'I (1sg)', Spelling: 'ἐγώ', Irregulars: { 'Case=Acc': 'e ˈm e', 'Case=Gen': 'e ˈm uː' }, SemanticTags: ['pron:1sg', 'animate', 'human'] },
      { Lemma: 'sy', Pos: 'PRON', UR: 's yː', Gloss: 'you (2sg)', Spelling: 'σύ', Irregulars: { 'Case=Acc': 's e', 'Case=Gen': 's uː' }, SemanticTags: ['pron:2sg', 'animate', 'human'] },
      // Greek Numerals (1 to 10, 100)
      { Lemma: 'meden', Pos: 'NUM', UR: 'm eː ˈd e n', Gloss: 'zero / nothing (0)', Spelling: 'μηδέν', SemanticTags: ['num:0'] },
      { Lemma: 'heis', Pos: 'NUM', UR: 'h eː s', Gloss: 'one (1)', Spelling: 'εἷς', SemanticTags: ['num:1'] },
      { Lemma: 'dyo', Pos: 'NUM', UR: 'ˈd y oː', Gloss: 'two (2)', Spelling: 'δύο', SemanticTags: ['num:2'] },
      { Lemma: 'treis', Pos: 'NUM', UR: 't r eː s', Gloss: 'three (3)', Spelling: 'τρεῖς', SemanticTags: ['num:3'] },
      { Lemma: 'tettares', Pos: 'NUM', UR: 'ˈt e t t a r e s', Gloss: 'four (4)', Spelling: 'τέτταρες', SemanticTags: ['num:4'] },
      { Lemma: 'pente', Pos: 'NUM', UR: 'ˈp e n t e', Gloss: 'five (5)', Spelling: 'πέντε', SemanticTags: ['num:5'] },
      { Lemma: 'hex', Pos: 'NUM', UR: 'h e k s', Gloss: 'six (6)', Spelling: 'ἕξ', SemanticTags: ['num:6'] },
      { Lemma: 'hepta', Pos: 'NUM', UR: 'h e p ˈt a', Gloss: 'seven (7)', Etymology: 'PIE *septḿ̥', Spelling: 'ἑπτά', ProtoUR: 'ˈs e p t m̥', SemanticTags: ['num:7'] },
      { Lemma: 'okto', Pos: 'NUM', UR: 'o k ˈt oː', Gloss: 'eight (8)', Spelling: 'ὀκτώ', SemanticTags: ['num:8'] },
      { Lemma: 'ennea', Pos: 'NUM', UR: 'e n ˈn e a', Gloss: 'nine (9)', Spelling: 'ἐννέα', SemanticTags: ['num:9'] },
      { Lemma: 'deka', Pos: 'NUM', UR: 'ˈd e k a', Gloss: 'ten (10)', Etymology: 'PIE *déḱm̥', Spelling: 'δέκα', ProtoUR: 'ˈd e ḱ m̥', SemanticTags: ['num:10'] },
      { Lemma: 'hekaton', Pos: 'NUM', UR: 'h e k a ˈt o n', Gloss: 'one hundred (100)', Etymology: 'PIE *sm̥ḱm̥tóm', Spelling: 'ἑκατόν', ProtoUR: 'ˈs m̥ ḱ m̥ t o m', SemanticTags: ['num:100'] },
    ],
    Affixes: [
      { Name: 'Accusative -n', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Acc', Affix: '-n', IsPrefix: false, Enabled: true },
      { Name: 'Genitive -ou', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Gen', Affix: '-uː', IsPrefix: false, Enabled: true },
      { Name: 'Dative -oi', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Dat', Affix: '-oi̯', IsPrefix: false, Enabled: true },
      { Name: 'Nom Plural -oi', Pos: 'N', FeatureName: 'Number', FeatureValue: 'Pl', Affix: '-oi̯', IsPrefix: false, Enabled: true },
      { Name: '3sg Pres -ei', Pos: 'V', FeatureName: 'Agreement', FeatureValue: '3sg', Affix: '-ei̯', IsPrefix: false, Enabled: true },
      { Name: 'Past Aorist e-...-se', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Past', Affix: 'e -', IsPrefix: true, Enabled: true },
    ],
    WordOrder: 'SOV',
    ClauseTemplate: 'Transitive',
    SyntaxConfig: {
      ...DEFAULT_SYNTAX_CONFIG,
      alignment: 'NomAcc',
      adjectiveOrder: 'BeforeNoun',
      determinerOrder: 'BeforeNoun',
      adpositionType: 'Preposition',
      proDrop: true,
      allowPassive: true,
      allowEmbeddedClauses: true,
      allowRelativeClauses: true,
    },
    NumeralConfig: {
      base: 10,
      subBase: 5,
      order: 'BigToSmall',
      additiveLinker: 'kai',
      multiplierLinker: '',
      ordinalPrefix: '',
      ordinalSuffix: '-t o s',
      classifier: '',
    },
    OrthographyRules: [
      { Phone: 'ai̯', Grapheme: 'αι', Enabled: true },
      { Phone: 'ei̯', Grapheme: 'ει', Enabled: true },
      { Phone: 'oi̯', Grapheme: 'οι', Enabled: true },
      { Phone: 'au̯', Grapheme: 'αυ', Enabled: true },
      { Phone: 'eu̯', Grapheme: 'ευ', Enabled: true },
      { Phone: 'a', Grapheme: 'α', Enabled: true },
      { Phone: 'aː', Grapheme: 'α', Enabled: true },
      { Phone: 'e', Grapheme: 'ε', Enabled: true },
      { Phone: 'eː', Grapheme: 'η', Enabled: true },
      { Phone: 'i', Grapheme: 'ι', Enabled: true },
      { Phone: 'iː', Grapheme: 'ι', Enabled: true },
      { Phone: 'o', Grapheme: 'ο', Enabled: true },
      { Phone: 'oː', Grapheme: 'ω', Enabled: true },
      { Phone: 'u', Grapheme: 'ου', Enabled: true },
      { Phone: 'uː', Grapheme: 'ου', Enabled: true },
      { Phone: 'y', Grapheme: 'υ', Enabled: true },
      { Phone: 'yː', Grapheme: 'υ', Enabled: true },
      { Phone: 'pʰ', Grapheme: 'φ', Enabled: true },
      { Phone: 'tʰ', Grapheme: 'θ', Enabled: true },
      { Phone: 'kʰ', Grapheme: 'χ', Enabled: true },
      { Phone: 'p', Grapheme: 'π', Enabled: true },
      { Phone: 't', Grapheme: 'τ', Enabled: true },
      { Phone: 'k', Grapheme: 'κ', Enabled: true },
      { Phone: 'b', Grapheme: 'β', Enabled: true },
      { Phone: 'd', Grapheme: 'δ', Enabled: true },
      { Phone: 'g', Grapheme: 'γ', Enabled: true },
      { Phone: 's', Grapheme: 'ς', NextContext: '#', Enabled: true },
      { Phone: 's', Grapheme: 'σ', Enabled: true },
      { Phone: 'z', Grapheme: 'ζ', Enabled: true },
      { Phone: 'h', Grapheme: '῾', Enabled: true },
      { Phone: 'm', Grapheme: 'μ', Enabled: true },
      { Phone: 'n', Grapheme: 'ν', Enabled: true },
      { Phone: 'l', Grapheme: 'λ', Enabled: true },
      { Phone: 'r', Grapheme: 'ρ', Enabled: true },
    ],
    OrthographyExceptions: [],
    Capitalization: 'SentenceInitial',
    WritingSystem: createLanguageWritingSystem('ancient-greek'),
    Pipeline: {
      syntaxGeneratorId: 'phrase-structure-syntax',
      morphologyRealizerId: 'standard-morphology',
      orthographyRendererId: 'standard-orthography',
      enabledPhonoPluginRules: [],
    },
  };
}

export function createProtoIndoEuropeanPresetProjectState(): LanguageProjectState {
  const consonants = [
    'p', 't', 'k', 'b', 'd', 'g',
    'bʰ', 'dʰ', 'gʰ',
    'kʷ', 'gʷ', 'gʷʰ',
    's', 'h₁', 'h₂', 'h₃',
    'm', 'n', 'l', 'r',
    'w', 'j',
  ];
  const vowels = [
    'e', 'eː', 'o', 'oː', 'a', 'aː', 'i', 'iː', 'u', 'uː',
  ];
  const phonemes: Phoneme[] = [
    ...consonants.map((c) => createPhoneme(c, 'C')),
    ...vowels.map((v) => createPhoneme(v, 'V')),
  ];
  return {
    SchemaVersion: 2,
    Name: 'Proto-Indo-European (*PIE)',
    Phonemes: phonemes,
    Consonants: consonants,
    Vowels: vowels,
    SyllableTemplates: [
      { pattern: 'CVC', weight: 4 },
      { pattern: 'CCVC', weight: 3 },
      { pattern: 'CV', weight: 2 },
      { pattern: 'V', weight: 1 },
      { pattern: 'VC', weight: 1 },
    ],
    Phonotactics: {
      allowedOnsets: [
        'p', 't', 'k', 'b', 'd', 'g', 'bʰ', 'dʰ', 'gʰ', 'kʷ', 'gʷ', 'gʷʰ', 's', 'h₁', 'h₂', 'h₃',
        'm', 'n', 'l', 'r', 'w', 'j',
        'pr', 'tr', 'kr', 'br', 'dr', 'gr', 'bʰr', 'dʰr', 'gʰr',
        'pl', 'kl', 'bl', 'gl', 'bʰl', 'gʰl',
        'sp', 'st', 'sk', 'skʷ',
      ],
      allowedCodas: [
        's', 'm', 'n', 'r', 'l', 't', 'd', 'k', 'p', 'bʰ', 'dʰ', 'gʰ', 'nt', 'nd',
      ],
      maxOnsetCluster: 3,
      maxCodaCluster: 2,
      forbiddenPatterns: [],
    },
    GeneratorOptions: { hyphenateSyllables: false, allowDuplicates: true },
    StressPattern: 'Lexical',
    PhonologyRules: [
      { Name: 'Voicing Assimilation before Voiceless Stop', Target: 'b', Replacement: 'p', PrevPhone: null, NextPhone: 't', Condition: '', Enabled: true },
      { Name: 'Voicing Assimilation before Voiceless Stop', Target: 'd', Replacement: 't', PrevPhone: null, NextPhone: 't', Condition: '', Enabled: true },
    ],
    DiachronicRules: [
      { Name: 'Grimm: Bilabial Spirantization (*p -> f)', Era: "Grimm's Law", Target: 'p', Replacement: 'f', Enabled: true },
      { Name: 'Grimm: Alveolar Spirantization (*t -> θ)', Era: "Grimm's Law", Target: 't', Replacement: 'θ', Enabled: true },
      { Name: 'Grimm: Velar Spirantization (*k -> x)', Era: "Grimm's Law", Target: 'k', Replacement: 'x', Enabled: true },
      { Name: 'Grimm: Devoicing (*d -> t)', Era: "Grimm's Law", Target: 'd', Replacement: 't', Enabled: true },
      { Name: 'Grimm: Deaspiration (*bʰ -> b)', Era: "Grimm's Law", Target: 'bʰ', Replacement: 'b', Enabled: true },
      { Name: 'Grimm: Deaspiration (*dʰ -> d)', Era: "Grimm's Law", Target: 'dʰ', Replacement: 'd', Enabled: true },
    ],
    Lexemes: [
      { Lemma: 'so', Pos: 'DET', UR: 's o', Gloss: 'this / the (masc anim)', Spelling: '*só', SemanticTags: ['det:def'], LexClass: 'Masc' },
      { Lemma: 'seh2', Pos: 'DET', UR: 's e h₂', Gloss: 'this / the (fem)', Spelling: '*séh₂', SemanticTags: ['det:def'], LexClass: 'Fem' },
      { Lemma: 'tod', Pos: 'DET', UR: 't o d', Gloss: 'that (neut)', Spelling: '*tód', SemanticTags: ['det:def'], LexClass: 'Neut' },
      { Lemma: 'kwon', Pos: 'N', UR: 'ˈk w oː n', Gloss: 'dog / hound', Spelling: '*ḱwṓn', ProtoUR: 'ˈk w oː n', SemanticTags: ['animate', 'animal'], LexClass: 'Masc' },
      { Lemma: 'wodr', Pos: 'N', UR: 'ˈw o d r', Gloss: 'water', Spelling: '*wódr̥', ProtoUR: 'ˈw o d r', SemanticTags: ['liquid', 'mass'], LexClass: 'Neut' },
      { Lemma: 'ph2ter', Pos: 'N', UR: 'p h₂ ˈt eː r', Gloss: 'father', Spelling: '*ph₂tḗr', ProtoUR: 'p h₂ ˈt eː r', SemanticTags: ['animate', 'human'], LexClass: 'Masc' },
      { Lemma: 'meh2ter', Pos: 'N', UR: 'ˈm eː h₂ t eː r', Gloss: 'mother', Spelling: '*méh₂tēr', ProtoUR: 'ˈm eː h₂ t eː r', SemanticTags: ['animate', 'human'], LexClass: 'Fem' },
      { Lemma: 'bhreh2ter', Pos: 'N', UR: 'ˈbʰ r eː h₂ t eː r', Gloss: 'brother', Spelling: '*bʰréh₂tēr', ProtoUR: 'ˈbʰ r eː h₂ t eː r', SemanticTags: ['animate', 'human'], LexClass: 'Masc' },
      { Lemma: 'domos', Pos: 'N', UR: 'ˈd o m o s', Gloss: 'house / settlement', Spelling: '*dómos', ProtoUR: 'ˈd o m o s', SemanticTags: ['place', 'concrete'], LexClass: 'Masc' },
      { Lemma: 'mori', Pos: 'N', UR: 'ˈm o r i', Gloss: 'sea / body of water', Spelling: '*móri', ProtoUR: 'ˈm o r i', SemanticTags: ['liquid', 'place'], LexClass: 'Neut' },
      { Lemma: 'deywos', Pos: 'N', UR: 'ˈd e y w o s', Gloss: 'sky-god / deity', Spelling: '*déywos', ProtoUR: 'ˈd e y w o s', SemanticTags: ['divine', 'human'], LexClass: 'Masc' },
      { Lemma: 'weyd', Pos: 'V', UR: 'ˈw e y d', Gloss: 'see / perceive / know', Spelling: '*wéyd-', ProtoUR: 'ˈw e y d' },
      { Lemma: 'bher', Pos: 'V', UR: 'ˈbʰ e r', Gloss: 'bear / carry', Spelling: '*bʰér-', ProtoUR: 'ˈbʰ e r' },
      { Lemma: 'dheh1', Pos: 'V', UR: 'ˈdʰ e h₁', Gloss: 'put / set / establish', Spelling: '*dʰéh₁-', ProtoUR: 'ˈdʰ e h₁' },
      { Lemma: 'deh3', Pos: 'V', UR: 'ˈd e h₃', Gloss: 'give', Spelling: '*déh₃-', ProtoUR: 'ˈd e h₃' },
      { Lemma: 'meg2', Pos: 'ADJ', UR: 'ˈm e ǵ h₂', Gloss: 'great / big', Spelling: '*méǵh₂', ProtoUR: 'ˈm e ǵ h₂' },
      { Lemma: 'gwhros', Pos: 'ADJ', UR: 'ˈgʷʰ r o s', Gloss: 'warm / hot', Spelling: '*gʷʰrós', ProtoUR: 'ˈgʷʰ r o s' },
      { Lemma: 'en_prep', Pos: 'PREP', UR: 'e n', Gloss: 'in', Spelling: '*en' },
      { Lemma: 'com', Pos: 'PREP', UR: 'k o m', Gloss: 'with / together', Spelling: '*kom' },
      { Lemma: 'kwe', Pos: 'CONJ', UR: 'kʷ e', Gloss: 'and (enclitic)', Spelling: '*-kʷe' },
      { Lemma: 'ne_pie', Pos: 'NEG', UR: 'n e', Gloss: 'not', Spelling: '*ne' },
      { Lemma: 'egoh', Pos: 'PRON', UR: 'ˈe ǵ h₂', Gloss: 'I (1sg)', Spelling: '*éǵh₂', SemanticTags: ['pron:1sg', 'animate', 'human'] },
      { Lemma: 'tuh', Pos: 'PRON', UR: 't uː', Gloss: 'thou / you (2sg)', Spelling: '*túh₂', SemanticTags: ['pron:2sg', 'animate', 'human'] },
      // PIE Numerals (1 to 10, 100)
      { Lemma: 'oynos', Pos: 'NUM', UR: 'ˈo y n o s', Gloss: 'one (1)', Spelling: '*óynos', SemanticTags: ['num:1'] },
      { Lemma: 'dwow', Pos: 'NUM', UR: 'd w oː w', Gloss: 'two (2)', Spelling: '*dwóh₁', SemanticTags: ['num:2'] },
      { Lemma: 'treyes', Pos: 'NUM', UR: 'ˈt r e y e s', Gloss: 'three (3)', Spelling: '*tréyes', SemanticTags: ['num:3'] },
      { Lemma: 'kwetwores', Pos: 'NUM', UR: 'ˈkʷ e t w o r e s', Gloss: 'four (4)', Spelling: '*kʷetwóres', SemanticTags: ['num:4'] },
      { Lemma: 'penkwe', Pos: 'NUM', UR: 'ˈp e n kʷ e', Gloss: 'five (5)', Spelling: '*pénkʷe', SemanticTags: ['num:5'] },
      { Lemma: 'swéks', Pos: 'NUM', UR: 's w e k s', Gloss: 'six (6)', Spelling: '*swéḱs', SemanticTags: ['num:6'] },
      { Lemma: 'septm', Pos: 'NUM', UR: 'ˈs e p t m', Gloss: 'seven (7)', Spelling: '*septḿ̥', SemanticTags: ['num:7'] },
      { Lemma: 'oktow', Pos: 'NUM', UR: 'o k ˈt oː w', Gloss: 'eight (8)', Spelling: '*oḱtṓw', SemanticTags: ['num:8'] },
      { Lemma: 'newn', Pos: 'NUM', UR: 'ˈn e w n', Gloss: 'nine (9)', Spelling: '*néwn̥', SemanticTags: ['num:9'] },
      { Lemma: 'dekm', Pos: 'NUM', UR: 'ˈd e k m', Gloss: 'ten (10)', Spelling: '*déḱm̥', SemanticTags: ['num:10'] },
      { Lemma: 'kmtom', Pos: 'NUM', UR: 'k m ˈt o m', Gloss: 'hundred (100)', Spelling: '*ḱm̥tóm', SemanticTags: ['num:100'] },
    ],
    Affixes: [
      { Name: 'Nom -s', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Nom', Affix: '-s', IsPrefix: false, Enabled: true },
      { Name: 'Acc -m', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Acc', Affix: '-m', IsPrefix: false, Enabled: true },
      { Name: 'Gen -os', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Gen', Affix: '-o s', IsPrefix: false, Enabled: true },
      { Name: '3sg Pres -ti', Pos: 'V', FeatureName: 'Agreement', FeatureValue: '3sg', Affix: '-t i', IsPrefix: false, Enabled: true },
      { Name: '3pl Pres -nti', Pos: 'V', FeatureName: 'Agreement', FeatureValue: '3pl', Affix: '-n t i', IsPrefix: false, Enabled: true },
    ],
    WordOrder: 'SOV',
    ClauseTemplate: 'Transitive',
    SyntaxConfig: {
      ...DEFAULT_SYNTAX_CONFIG,
      alignment: 'NomAcc',
      adjectiveOrder: 'BeforeNoun',
      determinerOrder: 'BeforeNoun',
      adpositionType: 'Postposition',
      proDrop: true,
      allowPassive: true,
      allowEmbeddedClauses: true,
      allowRelativeClauses: true,
    },
    NumeralConfig: {
      base: 10,
      subBase: 5,
      order: 'BigToSmall',
      additiveLinker: 'kwe',
      multiplierLinker: '',
      ordinalPrefix: '',
      ordinalSuffix: '-m o s',
      classifier: '',
    },
    OrthographyRules: [
      { Phone: 'kʷ', Grapheme: 'kʷ', Enabled: true },
      { Phone: 'gʷ', Grapheme: 'gʷ', Enabled: true },
      { Phone: 'gʷʰ', Grapheme: 'gʷʰ', Enabled: true },
      { Phone: 'bʰ', Grapheme: 'bʰ', Enabled: true },
      { Phone: 'dʰ', Grapheme: 'dʰ', Enabled: true },
      { Phone: 'gʰ', Grapheme: 'gʰ', Enabled: true },
    ],
    OrthographyExceptions: [],
    Capitalization: 'None',
    WritingSystem: createLanguageWritingSystem('proto-indo-european'),
    Pipeline: {
      syntaxGeneratorId: 'phrase-structure-syntax',
      morphologyRealizerId: 'standard-morphology',
      orthographyRendererId: 'standard-orthography',
      enabledPhonoPluginRules: [],
    },
  };
}

export function createKoreanPresetProjectState(): LanguageProjectState {
  const consonants = [
    'p', 'pʰ', 'p͈', 't', 'tʰ', 't͈', 'k', 'kʰ', 'k͈',
    'tɕ', 'tɕʰ', 'tɕ͈', 's', 's͈', 'h',
    'm', 'n', 'ŋ', 'ɾ', 'l',
  ];
  const vowels = ['a', 'ʌ', 'o', 'u', 'ɯ', 'i', 'ɛ', 'e'];
  const phonemes: Phoneme[] = [
    ...consonants.map((c) => createPhoneme(c, 'C', { weight: c === 'l' ? 0 : 2 })),
    ...vowels.map((v) => createPhoneme(v, 'V')),
  ];
  return {
    SchemaVersion: 2,
    Name: 'Korean (한국어)',
    Phonemes: phonemes,
    Consonants: consonants,
    Vowels: vowels,
    SyllableTemplates: [
      { pattern: 'CV', weight: 5 },
      { pattern: 'CVC', weight: 4 },
      { pattern: 'V', weight: 1 },
      { pattern: 'VC', weight: 1 },
    ],
    Phonotactics: {
      allowedOnsets: [
        'p', 'pʰ', 'p͈', 't', 'tʰ', 't͈', 'k', 'kʰ', 'k͈',
        'tɕ', 'tɕʰ', 'tɕ͈', 's', 's͈', 'h', 'm', 'n', 'ɾ',
      ],
      allowedCodas: ['p', 't', 'k', 'm', 'n', 'ŋ', 'l'],
      maxOnsetCluster: 1,
      maxCodaCluster: 1,
      forbiddenPatterns: [],
    },
    GeneratorOptions: { hyphenateSyllables: false, allowDuplicates: true },
    StressPattern: 'Initial',
    PhonologyRules: [
      { Name: 'Liquid Coda Lateralization (ɾ -> l / __#)', Target: 'ɾ', Replacement: 'l', PrevPhone: null, NextPhone: '#', Condition: '', Enabled: true },
      { Name: 'Bilabial Nasal Assimilation (p -> m / __n)', Target: 'p', Replacement: 'm', PrevPhone: null, NextPhone: 'n', Condition: '', Enabled: true },
      { Name: 'Velar Nasal Assimilation (k -> ŋ / __m)', Target: 'k', Replacement: 'ŋ', PrevPhone: null, NextPhone: 'm', Condition: '', Enabled: true },
    ],
    DiachronicRules: [
      { Name: 'Loss of Middle Korean Arae-a (*ʌ -> a)', Era: 'Early Modern Korean', Target: 'ʌ', Replacement: 'a', Enabled: true },
      { Name: 'Alveolar Stop Palatalization (*t -> tɕ / __i)', Era: 'Early Modern Korean', Target: 't', Replacement: 'tɕ', NextPhone: 'i', Enabled: true },
      { Name: 'Aspirate Stop Palatalization (*tʰ -> tɕʰ / __i)', Era: 'Early Modern Korean', Target: 'tʰ', Replacement: 'tɕʰ', NextPhone: 'i', Enabled: true },
      { Name: 'Sino-Korean High Vowel Rounding (*ɯ -> u / p__)', Era: 'Modern Korean', Target: 'ɯ', Replacement: 'u', PrevPhone: 'p', Enabled: true },
      { Name: 'Front Vowel Merger (*e -> ɛ)', Era: 'Contemporary Seoul', Target: 'e', Replacement: 'ɛ', Enabled: true },
    ],
    Lexemes: [
      { Lemma: 'i_det', Pos: 'DET', UR: 'i', Gloss: 'this (proximal)', Spelling: '이', SemanticTags: ['det:def'] },
      { Lemma: 'geu', Pos: 'DET', UR: 'k ɯ', Gloss: 'that / the (medial)', Spelling: '그', SemanticTags: ['det:def'] },
      { Lemma: 'jeo', Pos: 'DET', UR: 'tɕ ʌ', Gloss: 'that over there', Spelling: '저', SemanticTags: ['det:def'] },
      { Lemma: 'han', Pos: 'DET', UR: 'h a n', Gloss: 'a / one (indef)', Spelling: '한', SemanticTags: ['det:indef'] },
      { Lemma: 'saram', Pos: 'N', UR: 's a ɾ a m', Gloss: 'person / human', Etymology: 'Middle Korean *sʌlʌm', Spelling: '사람', ProtoUR: 's ʌ ɾ ʌ m', SemanticTags: ['animate', 'human'] },
      { Lemma: 'ai', Pos: 'N', UR: 'a i', Gloss: 'child', Spelling: '아이', SemanticTags: ['animate', 'human'] },
      { Lemma: 'gae', Pos: 'N', UR: 'k ɛ', Gloss: 'dog', Etymology: 'Middle Korean *kahi', Spelling: '개', SemanticTags: ['animate', 'animal'] },
      { Lemma: 'gorae', Pos: 'N', UR: 'k o ɾ ɛ', Gloss: 'whale', Spelling: '고래', SemanticTags: ['animate', 'animal'] },
      { Lemma: 'mul', Pos: 'N', UR: 'm u l', Gloss: 'water', Etymology: 'Middle Korean *mɯl', Spelling: '물', ProtoUR: 'm ɯ l', SemanticTags: ['liquid', 'mass'] },
      { Lemma: 'bul', Pos: 'N', UR: 'p u l', Gloss: 'fire', Etymology: 'Middle Korean *pɯl', Spelling: '불', ProtoUR: 'p ɯ l', SemanticTags: ['fire', 'concrete'] },
      { Lemma: 'jip', Pos: 'N', UR: 'tɕ i p', Gloss: 'house / home', Etymology: 'Middle Korean *tsip', Spelling: '집', SemanticTags: ['place', 'concrete'] },
      { Lemma: 'namu', Pos: 'N', UR: 'n a m u', Gloss: 'tree / wood', Spelling: '나무', SemanticTags: ['concrete'] },
      { Lemma: 'pam', Pos: 'N', UR: 'p a m', Gloss: 'night', Spelling: '밤', SemanticTags: ['time'] },
      { Lemma: 'haneul', Pos: 'N', UR: 'h a n ɯ l', Gloss: 'sky / heaven', Spelling: '하늘', SemanticTags: ['place'] },
      { Lemma: 'abeoji', Pos: 'N', UR: 'a p ʌ tɕ i', Gloss: 'father', Spelling: '아버지', SemanticTags: ['animate', 'human'] },
      { Lemma: 'eomeoni', Pos: 'N', UR: 'ʌ m ʌ n i', Gloss: 'mother', Spelling: '어머니', SemanticTags: ['animate', 'human'] },
      { Lemma: 'boda', Pos: 'V', UR: 'p o t a', Gloss: 'see / watch', Spelling: '보다', Irregulars: { 'Tense=Past': 'p o a s͈ t a' } },
      { Lemma: 'meokda', Pos: 'V', UR: 'm ʌ k t͈ a', Gloss: 'eat', Spelling: '먹다', Irregulars: { 'Tense=Past': 'm ʌ k ʌ s͈ t a' } },
      { Lemma: 'hada', Pos: 'V', UR: 'h a t a', Gloss: 'do / make', Spelling: '하다', Irregulars: { 'Tense=Past': 'h ɛ s͈ t a' } },
      { Lemma: 'gada', Pos: 'V', UR: 'k a t a', Gloss: 'go', Spelling: '가다', Irregulars: { 'Tense=Past': 'k a s͈ t a' } },
      { Lemma: 'juda', Pos: 'V', UR: 'tɕ u t a', Gloss: 'give', Spelling: '주다', Irregulars: { 'Tense=Past': 'tɕ u ʌ s͈ t a' } },
      { Lemma: 'saranghada', Pos: 'V', UR: 's a ɾ a ŋ h a t a', Gloss: 'love / cherish', Spelling: '사랑하다' },
      { Lemma: 'keun', Pos: 'ADJ', UR: 'kʰ ɯ n', Gloss: 'big / large', Spelling: '큰' },
      { Lemma: 'jageun', Pos: 'ADJ', UR: 'tɕ a k ɯ n', Gloss: 'small / little', Spelling: '작은' },
      { Lemma: 'joheun', Pos: 'ADJ', UR: 'tɕ o h ɯ n', Gloss: 'good / fine', Spelling: '좋은' },
      { Lemma: 'eseo', Pos: 'PREP', UR: 'e s ʌ', Gloss: 'at / in (locative)', Spelling: '에서' },
      { Lemma: 'gwa', Pos: 'PREP', UR: 'k o a', Gloss: 'with / together', Spelling: '과' },
      { Lemma: 'geurigo', Pos: 'CONJ', UR: 'k ɯ ɾ i k o', Gloss: 'and / furthermore', Spelling: '그리고' },
      { Lemma: 'an', Pos: 'NEG', UR: 'a n', Gloss: 'not (negation)', Spelling: '안' },
      { Lemma: 'na', Pos: 'PRON', UR: 'n a', Gloss: 'I (1sg plain)', Spelling: '나', SemanticTags: ['pron:1sg', 'animate', 'human'] },
      { Lemma: 'neo', Pos: 'PRON', UR: 'n ʌ', Gloss: 'you (2sg plain)', Spelling: '너', SemanticTags: ['pron:2sg', 'animate', 'human'] },
      { Lemma: 'uri', Pos: 'PRON', UR: 'u ɾ i', Gloss: 'we / our (1pl)', Spelling: '우리', SemanticTags: ['pron:1pl', 'animate', 'human'] },
      // Sino-Korean Numerals (0 to 10, 20, 100)
      { Lemma: 'gong', Pos: 'NUM', UR: 'k o ŋ', Gloss: 'zero (0)', Spelling: '공', SemanticTags: ['num:0'] },
      { Lemma: 'hana', Pos: 'NUM', UR: 'h a n a', Gloss: 'one (1)', Spelling: '하나', SemanticTags: ['num:1'] },
      { Lemma: 'dul', Pos: 'NUM', UR: 't u l', Gloss: 'two (2)', Spelling: '둘', SemanticTags: ['num:2'] },
      { Lemma: 'set', Pos: 'NUM', UR: 's e t', Gloss: 'three (3)', Spelling: '셋', SemanticTags: ['num:3'] },
      { Lemma: 'net', Pos: 'NUM', UR: 'n e t', Gloss: 'four (4)', Spelling: '넷', SemanticTags: ['num:4'] },
      { Lemma: 'daseot', Pos: 'NUM', UR: 't a s ʌ t', Gloss: 'five (5)', Spelling: '다섯', SemanticTags: ['num:5'] },
      { Lemma: 'ilgop', Pos: 'NUM', UR: 'i l k o p', Gloss: 'seven (7)', Spelling: '일곱', SemanticTags: ['num:7'] },
      { Lemma: 'ahop', Pos: 'NUM', UR: 'a h o p', Gloss: 'nine (9)', Spelling: '아홉', SemanticTags: ['num:9'] },
      { Lemma: 'yeol', Pos: 'NUM', UR: 'i ʌ l', Gloss: 'ten (10)', Spelling: '열', SemanticTags: ['num:10'] },
      { Lemma: 'seumul', Pos: 'NUM', UR: 's ɯ m u l', Gloss: 'twenty (20)', Spelling: '스물', SemanticTags: ['num:20'] },
      { Lemma: 'baek', Pos: 'NUM', UR: 'p ɛ k', Gloss: 'one hundred (100)', Spelling: '백', SemanticTags: ['num:100'] },
    ],
    Affixes: [
      { Name: 'Topic -neun', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Nom', Affix: '-n ɯ n', IsPrefix: false, Condition: '[manner=vowel]', Enabled: true },
      { Name: 'Topic -eun', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Nom', Affix: '-ɯ n', IsPrefix: false, Condition: '[-sonorant]', Enabled: true },
      { Name: 'Object -reul', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Acc', Affix: '-ɾ ɯ l', IsPrefix: false, Condition: '[manner=vowel]', Enabled: true },
      { Name: 'Object -eul', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Acc', Affix: '-ɯ l', IsPrefix: false, Condition: '[-sonorant]', Enabled: true },
      { Name: 'Plural -deul', Pos: 'N', FeatureName: 'Number', FeatureValue: 'Pl', Affix: '-t ɯ l', IsPrefix: false, Enabled: true },
      { Name: 'Honorific -si-', Pos: 'V', FeatureName: 'Agreement', FeatureValue: '3sg', Affix: '-s i', IsPrefix: false, Enabled: true },
      { Name: 'Past -eot-', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Past', Affix: '-ʌ s͈', IsPrefix: false, Enabled: true },
    ],
    WordOrder: 'SOV',
    ClauseTemplate: 'Transitive',
    SyntaxConfig: {
      ...DEFAULT_SYNTAX_CONFIG,
      alignment: 'NomAcc',
      adjectiveOrder: 'BeforeNoun',
      determinerOrder: 'BeforeNoun',
      adpositionType: 'Postposition',
      proDrop: true,
      allowPassive: true,
      allowEmbeddedClauses: true,
      allowRelativeClauses: true,
    },
    NumeralConfig: {
      base: 10,
      subBase: 0,
      order: 'BigToSmall',
      additiveLinker: '',
      multiplierLinker: '',
      ordinalPrefix: 'tɕ e-',
      ordinalSuffix: '-p͈ ʌ n',
      classifier: 'gɛ',
    },
    OrthographyRules: [
      { Phone: 'pʰ', Grapheme: 'p', Enabled: true },
      { Phone: 'tʰ', Grapheme: 't', Enabled: true },
      { Phone: 'kʰ', Grapheme: 'k', Enabled: true },
      { Phone: 'tɕʰ', Grapheme: 'ch', Enabled: true },
      { Phone: 'p͈', Grapheme: 'pp', Enabled: true },
      { Phone: 't͈', Grapheme: 'tt', Enabled: true },
      { Phone: 'k͈', Grapheme: 'kk', Enabled: true },
      { Phone: 's͈', Grapheme: 'ss', Enabled: true },
      { Phone: 'tɕ͈', Grapheme: 'jj', Enabled: true },
      { Phone: 'p', Grapheme: 'b', Enabled: true },
      { Phone: 't', Grapheme: 'd', Enabled: true },
      { Phone: 'k', Grapheme: 'g', Enabled: true },
      { Phone: 'tɕ', Grapheme: 'j', Enabled: true },
      { Phone: 'ŋ', Grapheme: 'ng', Enabled: true },
      { Phone: 'ɾ', Grapheme: 'r', Enabled: true },
      { Phone: 'ʌ', Grapheme: 'eo', Enabled: true },
      { Phone: 'ɯ', Grapheme: 'eu', Enabled: true },
      { Phone: 'ɛ', Grapheme: 'ae', Enabled: true },
    ],
    OrthographyExceptions: [],
    Capitalization: 'None',
    WritingSystem: createLanguageWritingSystem('korean'),
    Pipeline: {
      syntaxGeneratorId: 'phrase-structure-syntax',
      morphologyRealizerId: 'standard-morphology',
      orthographyRendererId: 'standard-orthography',
      enabledPhonoPluginRules: [],
    },
  };
}

export function createWelshPresetProjectState(): LanguageProjectState {
  const consonants = [
    'p', 't', 'k', 'b', 'd', 'g',
    'm', 'n', 'ŋ', 'r', 'r̥', 'f', 'v', 'θ', 'ð', 's', 'ʃ', 'x', 'h', 'ɬ', 'l', 'j', 'w', 'tʃ',
  ];
  const vowels = ['a', 'aː', 'e', 'eː', 'i', 'iː', 'o', 'oː', 'u', 'uː', 'ɨ', 'ɨː', 'ə'];
  const phonemes: Phoneme[] = [
    ...consonants.map((c) => createPhoneme(c, 'C')),
    ...vowels.map((v) => createPhoneme(v, 'V')),
  ];
  return {
    SchemaVersion: 2,
    Name: 'Welsh (Cymraeg)',
    Phonemes: phonemes,
    Consonants: consonants,
    Vowels: vowels,
    SyllableTemplates: [
      { pattern: 'CVC', weight: 4 },
      { pattern: 'CV', weight: 3 },
      { pattern: 'CCVC', weight: 2 },
      { pattern: 'CVCC', weight: 1 },
      { pattern: 'V', weight: 1 },
    ],
    Phonotactics: {
      allowedOnsets: [
        'p', 't', 'k', 'b', 'd', 'g', 'm', 'n', 'r', 'r̥', 'f', 'v', 'θ', 'ð', 's', 'ʃ', 'x', 'h', 'ɬ', 'l', 'j', 'w', 'tʃ',
        'pr', 'tr', 'kr', 'br', 'dr', 'gr', 'fr', 'θr', 'pl', 'kl', 'bl', 'gl', 'fl', 'gw', 'xw', 'sp', 'st', 'sk', 'sn', 'sm', 'sw',
      ],
      allowedCodas: [
        'p', 't', 'k', 'b', 'd', 'g', 'm', 'n', 'ŋ', 'r', 'l', 'ɬ', 'f', 'v', 'θ', 'ð', 's', 'x', 'tʃ',
        'nt', 'nd', 'mp', 'rt', 'rd', 'lt', 'ld', 'st', 'sk', 'rn', 'rm', 'rθ', 'xt', 'vr',
      ],
      maxOnsetCluster: 2,
      maxCodaCluster: 2,
      forbiddenPatterns: [],
    },
    GeneratorOptions: { hyphenateSyllables: false, allowDuplicates: true },
    StressPattern: 'Penultimate',
    PhonologyRules: [
      { Name: 'Soft Mutation: Intervocalic /p/ Lenition', Target: 'p', Replacement: 'b', PrevPhone: 'V', NextPhone: 'V', Condition: '', Enabled: true },
      { Name: 'Soft Mutation: Intervocalic /t/ Lenition', Target: 't', Replacement: 'd', PrevPhone: 'V', NextPhone: 'V', Condition: '', Enabled: true },
      { Name: 'Soft Mutation: Intervocalic /k/ Lenition', Target: 'k', Replacement: 'g', PrevPhone: 'V', NextPhone: 'V', Condition: '', Enabled: true },
      { Name: 'Soft Mutation: Intervocalic /b/ Spirantization', Target: 'b', Replacement: 'v', PrevPhone: 'V', NextPhone: 'V', Condition: '', Enabled: true },
    ],
    DiachronicRules: [
      { Name: 'Brythonic *s -> h Initial Shift', Era: 'Proto-Brythonic', Target: 's', Replacement: 'h', PrevPhone: '#', NextPhone: 'V', Enabled: true },
      { Name: 'Intervocalic Stop Voicing (*p -> b / V__V)', Era: 'Brythonic Lenition', Target: 'p', Replacement: 'b', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
      { Name: 'Intervocalic Stop Voicing (*t -> d / V__V)', Era: 'Brythonic Lenition', Target: 't', Replacement: 'd', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
      { Name: 'Intervocalic Stop Voicing (*k -> g / V__V)', Era: 'Brythonic Lenition', Target: 'k', Replacement: 'g', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
      { Name: 'Long High Back Fronting (*uː -> ɨː)', Era: 'Old Welsh', Target: 'uː', Replacement: 'ɨː', Enabled: true },
    ],
    Lexemes: [
      { Lemma: 'y', Pos: 'DET', UR: 'ə', Gloss: 'the (before consonant)', Spelling: 'y', SemanticTags: ['det:def'] },
      { Lemma: 'yr', Pos: 'DET', UR: 'ə r', Gloss: 'the (before vowel/h)', Spelling: 'yr', SemanticTags: ['det:def'] },
      { Lemma: 'un_det', Pos: 'DET', UR: 'iː n', Gloss: 'a / one', Spelling: 'un', SemanticTags: ['det:indef'] },
      { Lemma: 'dyn', Pos: 'N', UR: 'd iː n', Gloss: 'person / man', Etymology: 'Proto-Celtic *gdonyos', Spelling: 'dyn', Irregulars: { 'Number=Pl': 'd ə n j o n' }, SemanticTags: ['animate', 'human'] },
      { Lemma: 'plentyn', Pos: 'N', UR: 'p l e n t ɨ n', Gloss: 'child', Spelling: 'plentyn', Irregulars: { 'Number=Pl': 'p l a n t' }, SemanticTags: ['animate', 'human'] },
      { Lemma: 'ci', Pos: 'N', UR: 'k iː', Gloss: 'dog / hound', Etymology: 'Proto-Celtic *kū', Spelling: 'ci', Irregulars: { 'Number=Pl': 'k ɨː n' }, ProtoUR: 'k uː', SemanticTags: ['animate', 'animal'] },
      { Lemma: 'cath', Pos: 'N', UR: 'k a θ', Gloss: 'cat', Spelling: 'cath', SemanticTags: ['animate', 'animal'] },
      { Lemma: 'dwr', Pos: 'N', UR: 'd uː r', Gloss: 'water', Etymology: 'Proto-Celtic *dubrom', Spelling: 'dŵr', SemanticTags: ['liquid', 'mass'] },
      { Lemma: 'tan', Pos: 'N', UR: 't aː n', Gloss: 'fire', Spelling: 'tân', SemanticTags: ['fire', 'concrete'] },
      { Lemma: 'ty', Pos: 'N', UR: 't ɨː', Gloss: 'house / home', Etymology: 'Proto-Celtic *tegos', Spelling: 'tŷ', ProtoUR: 't e g o s', SemanticTags: ['place', 'concrete'] },
      { Lemma: 'llyfr', Pos: 'N', UR: 'ɬ ə v r', Gloss: 'book', Spelling: 'llyfr', SemanticTags: ['concrete'] },
      { Lemma: 'nos', Pos: 'N', UR: 'n oː s', Gloss: 'night', Etymology: 'Proto-Celtic *noxs', Spelling: 'nos', SemanticTags: ['time'] },
      { Lemma: 'haul', Pos: 'N', UR: 'h a u l', Gloss: 'sun', Spelling: 'haul', SemanticTags: ['time'] },
      { Lemma: 'tad', Pos: 'N', UR: 't aː d', Gloss: 'father', Spelling: 'tad', SemanticTags: ['animate', 'human'] },
      { Lemma: 'mam', Pos: 'N', UR: 'm a m', Gloss: 'mother', Spelling: 'mam', SemanticTags: ['animate', 'human'] },
      { Lemma: 'gweld', Pos: 'V', UR: 'g w e l d', Gloss: 'see / behold', Spelling: 'gweld', Irregulars: { 'Tense=Past': 'g w e l o ð' } },
      { Lemma: 'caru', Pos: 'V', UR: 'k a r ɨ', Gloss: 'love / cherish', Spelling: 'caru', Irregulars: { 'Tense=Past': 'k a r o ð' } },
      { Lemma: 'rhedeg', Pos: 'V', UR: 'r̥ e d e g', Gloss: 'run / race', Spelling: 'rhedeg' },
      { Lemma: 'bwyta', Pos: 'V', UR: 'b u i t a', Gloss: 'eat', Spelling: 'bwyta' },
      { Lemma: 'rhoi', Pos: 'V', UR: 'r̥ o i', Gloss: 'give / put', Spelling: 'rhoi', Irregulars: { 'Tense=Past': 'r̥ o ð o ð' } },
      { Lemma: 'bach', Pos: 'ADJ', UR: 'b aː x', Gloss: 'small / little', Spelling: 'bach' },
      { Lemma: 'mawr', Pos: 'ADJ', UR: 'm a u r', Gloss: 'big / great', Spelling: 'mawr' },
      { Lemma: 'da', Pos: 'ADJ', UR: 'd aː', Gloss: 'good', Spelling: 'da' },
      { Lemma: 'hen', Pos: 'ADJ', UR: 'h eː n', Gloss: 'old / ancient', Spelling: 'hen' },
      { Lemma: 'yn', Pos: 'PREP', UR: 'ə n', Gloss: 'in / at', Spelling: 'yn' },
      { Lemma: 'gyda', Pos: 'PREP', UR: 'g ə d a', Gloss: 'with', Spelling: 'gyda' },
      { Lemma: 'a_conj', Pos: 'CONJ', UR: 'a', Gloss: 'and', Spelling: 'a' },
      { Lemma: 'nid', Pos: 'NEG', UR: 'n iː d', Gloss: 'not', Spelling: 'nid' },
      { Lemma: 'mi', Pos: 'PRON', UR: 'm iː', Gloss: 'I (1sg)', Spelling: 'mi', SemanticTags: ['pron:1sg', 'animate', 'human'] },
      { Lemma: 'ti', Pos: 'PRON', UR: 't iː', Gloss: 'you (2sg)', Spelling: 'ti', SemanticTags: ['pron:2sg', 'animate', 'human'] },
      { Lemma: 'ef', Pos: 'PRON', UR: 'eː v', Gloss: 'he (3sg)', Spelling: 'ef', SemanticTags: ['pron:3sg', 'animate', 'human'] },
      // Welsh Vigesimal Numerals (0 to 10, 15, 20, 100)
      { Lemma: 'dim', Pos: 'NUM', UR: 'd i m', Gloss: 'zero / nothing (0)', Spelling: 'dim', SemanticTags: ['num:0'] },
      { Lemma: 'un', Pos: 'NUM', UR: 'iː n', Gloss: 'one (1)', Spelling: 'un', SemanticTags: ['num:1'] },
      { Lemma: 'dau', Pos: 'NUM', UR: 'd a u', Gloss: 'two (2)', Spelling: 'dau', SemanticTags: ['num:2'] },
      { Lemma: 'tri', Pos: 'NUM', UR: 't r iː', Gloss: 'three (3)', Spelling: 'tri', SemanticTags: ['num:3'] },
      { Lemma: 'pedwar', Pos: 'NUM', UR: 'p e d w a r', Gloss: 'four (4)', Spelling: 'pedwar', SemanticTags: ['num:4'] },
      { Lemma: 'pump', Pos: 'NUM', UR: 'p i m p', Gloss: 'five (5)', Spelling: 'pump', SemanticTags: ['num:5'] },
      { Lemma: 'chwech', Pos: 'NUM', UR: 'x w eː x', Gloss: 'six (6)', Spelling: 'chwech', SemanticTags: ['num:6'] },
      { Lemma: 'saith', Pos: 'NUM', UR: 's a i θ', Gloss: 'seven (7)', Spelling: 'saith', SemanticTags: ['num:7'] },
      { Lemma: 'wyth', Pos: 'NUM', UR: 'u i θ', Gloss: 'eight (8)', Spelling: 'wyth', SemanticTags: ['num:8'] },
      { Lemma: 'naw', Pos: 'NUM', UR: 'n a u', Gloss: 'nine (9)', Spelling: 'naw', SemanticTags: ['num:9'] },
      { Lemma: 'deg', Pos: 'NUM', UR: 'd eː g', Gloss: 'ten (10)', Spelling: 'deg', SemanticTags: ['num:10'] },
      { Lemma: 'pymtheg', Pos: 'NUM', UR: 'p ə m θ e g', Gloss: 'fifteen (15)', Spelling: 'pymtheg', SemanticTags: ['num:15'] },
      { Lemma: 'ugain', Pos: 'NUM', UR: 'ɨ g a n', Gloss: 'twenty (20, vigesimal base)', Spelling: 'ugain', SemanticTags: ['num:20'] },
      { Lemma: 'cant', Pos: 'NUM', UR: 'k a n t', Gloss: 'one hundred (100)', Spelling: 'cant', SemanticTags: ['num:100'] },
    ],
    Affixes: [
      { Name: 'Plural -au', Pos: 'N', FeatureName: 'Number', FeatureValue: 'Pl', Affix: '-a u', IsPrefix: false, Enabled: true },
      { Name: 'Plural -ion', Pos: 'N', FeatureName: 'Number', FeatureValue: 'Pl', Affix: '-j o n', IsPrefix: false, Condition: '[+sonorant]', Enabled: true },
      { Name: '3sg Pres -a', Pos: 'V', FeatureName: 'Agreement', FeatureValue: '3sg', Affix: '-a', IsPrefix: false, Enabled: true },
      { Name: 'Past Preterite -odd', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Past', Affix: '-o ð', IsPrefix: false, Enabled: true },
    ],
    WordOrder: 'VSO',
    ClauseTemplate: 'Transitive',
    SyntaxConfig: {
      ...DEFAULT_SYNTAX_CONFIG,
      alignment: 'NomAcc',
      adjectiveOrder: 'AfterNoun',
      determinerOrder: 'BeforeNoun',
      adpositionType: 'Preposition',
      proDrop: true,
      allowPassive: true,
      allowEmbeddedClauses: true,
      allowRelativeClauses: true,
    },
    NumeralConfig: {
      base: 20,
      subBase: 10,
      order: 'BigToSmall',
      additiveLinker: 'ar',
      multiplierLinker: '',
      ordinalPrefix: '',
      ordinalSuffix: '-v e d',
      classifier: '',
    },
    OrthographyRules: [
      { Phone: 'k', Grapheme: 'c', Enabled: true },
      { Phone: 'v', Grapheme: 'f', Enabled: true },
      { Phone: 'f', Grapheme: 'ff', Enabled: true },
      { Phone: 'θ', Grapheme: 'th', Enabled: true },
      { Phone: 'ð', Grapheme: 'dd', Enabled: true },
      { Phone: 'x', Grapheme: 'ch', Enabled: true },
      { Phone: 'ɬ', Grapheme: 'll', Enabled: true },
      { Phone: 'r̥', Grapheme: 'rh', Enabled: true },
      { Phone: 'ŋ', Grapheme: 'ng', Enabled: true },
      { Phone: 'ʃ', Grapheme: 'si', Enabled: true },
      { Phone: 'tʃ', Grapheme: 'ts', Enabled: true },
      { Phone: 'j', Grapheme: 'i', Enabled: true },
      { Phone: 'ɨ', Grapheme: 'u', Enabled: true },
      { Phone: 'ɨː', Grapheme: 'û', Enabled: true },
      { Phone: 'ə', Grapheme: 'y', Enabled: true },
      { Phone: 'aː', Grapheme: 'â', Enabled: true },
      { Phone: 'eː', Grapheme: 'ê', Enabled: true },
      { Phone: 'iː', Grapheme: 'î', Enabled: true },
      { Phone: 'oː', Grapheme: 'ô', Enabled: true },
      { Phone: 'uː', Grapheme: 'ŵ', Enabled: true },
    ],
    OrthographyExceptions: [],
    Capitalization: 'SentenceInitial',
    WritingSystem: createLanguageWritingSystem('welsh'),
    Pipeline: {
      syntaxGeneratorId: 'phrase-structure-syntax',
      morphologyRealizerId: 'standard-morphology',
      orthographyRendererId: 'standard-orthography',
      enabledPhonoPluginRules: [],
    },
  };
}

export function createAramaicPresetProjectState(): LanguageProjectState {
  const consonants = [
    'ʔ', 'b', 'g', 'd', 'h', 'w', 'z', 'ħ', 'tˤ', 'j', 'k', 'l', 'm', 'n', 's', 'ʕ', 'p', 'sˤ', 'q', 'r', 'ʃ', 't',
    'v', 'ɣ', 'ð', 'x', 'f', 'θ',
  ];
  const vowels = ['a', 'aː', 'e', 'eː', 'i', 'iː', 'o', 'oː', 'u', 'uː'];
  const spirants = new Set(['v', 'ɣ', 'ð', 'x', 'f', 'θ']);
  const phonemes: Phoneme[] = [
    ...consonants.map((c) => createPhoneme(c, 'C', { weight: spirants.has(c) ? 0 : 2 })),
    ...vowels.map((v) => createPhoneme(v, 'V')),
  ];
  return {
    SchemaVersion: 2,
    Name: 'Imperial & Syriac Aramaic (ܐܪܡܝܐ)',
    Phonemes: phonemes,
    Consonants: consonants,
    Vowels: vowels,
    SyllableTemplates: [
      { pattern: 'CV', weight: 4 },
      { pattern: 'CVC', weight: 4 },
      { pattern: 'CCV', weight: 1 },
      { pattern: 'CCVC', weight: 1 },
    ],
    Phonotactics: {
      allowedOnsets: [
        'ʔ', 'b', 'g', 'd', 'h', 'w', 'z', 'ħ', 'tˤ', 'j', 'k', 'l', 'm', 'n', 's', 'ʕ', 'p', 'sˤ', 'q', 'r', 'ʃ', 't',
        't l', 'b r', 'ʃ m', 'k t', 'm l', 't r', 'z ʕ', 'ħ d', 't m',
      ].map((x) => x.replace(/\s+/g, '')),
      allowedCodas: [
        'ʔ', 'b', 'g', 'd', 'h', 'w', 'z', 'ħ', 'tˤ', 'j', 'k', 'l', 'm', 'n', 's', 'ʕ', 'p', 'sˤ', 'q', 'r', 'ʃ', 't',
        'v', 'ɣ', 'ð', 'x', 'f', 'θ',
      ],
      maxOnsetCluster: 2,
      maxCodaCluster: 1,
      forbiddenPatterns: [],
    },
    GeneratorOptions: { hyphenateSyllables: false, allowDuplicates: true },
    StressPattern: 'Final',
    PhonologyRules: [
      { Name: 'Begadkefat: Post-Vocalic /b/ -> [v]', Target: 'b', Replacement: 'v', PrevPhone: 'V', NextPhone: null, Condition: '', Enabled: true },
      { Name: 'Begadkefat: Post-Vocalic /k/ -> [x]', Target: 'k', Replacement: 'x', PrevPhone: 'V', NextPhone: null, Condition: '', Enabled: true },
      { Name: 'Begadkefat: Post-Vocalic /p/ -> [f]', Target: 'p', Replacement: 'f', PrevPhone: 'V', NextPhone: null, Condition: '', Enabled: true },
      { Name: 'Begadkefat: Post-Vocalic /t/ -> [θ]', Target: 't', Replacement: 'θ', PrevPhone: 'V', NextPhone: null, Condition: '', Enabled: true },
    ],
    DiachronicRules: [
      { Name: 'Proto-Aramaic Interdental Merger (*θ -> t)', Era: 'Old Aramaic', Target: 'θ', Replacement: 't', Enabled: true },
      { Name: 'Proto-Aramaic Interdental Merger (*ð -> d)', Era: 'Old Aramaic', Target: 'ð', Replacement: 'd', Enabled: true },
      { Name: 'Western Syriac Zqapa Vowel Shift (*aː -> oː)', Era: 'Western Syriac', Target: 'aː', Replacement: 'oː', Enabled: true },
      { Name: 'Begadkefat Post-Vocalic Spirantization (*p -> f)', Era: 'Middle Aramaic', Target: 'p', Replacement: 'f', PrevPhone: 'V', Enabled: true },
    ],
    Lexemes: [
      { Lemma: 'ha', Pos: 'DET', UR: 'h aː', Gloss: 'that / demonstrative', Spelling: 'ܗܐ', SemanticTags: ['det:def'] },
      { Lemma: 'had', Pos: 'DET', UR: 'ħ a d', Gloss: 'a / one (indef)', Spelling: 'ܚܕ', SemanticTags: ['det:indef'] },
      { Lemma: 'malka', Pos: 'N', UR: 'm a l k aː', Gloss: 'king / sovereign', Etymology: 'Proto-Semitic *malk-', Spelling: 'ܡܠܟܐ', Irregulars: { 'Number=Pl': 'm a l k eː' }, SemanticTags: ['animate', 'human'] },
      { Lemma: 'gavra', Pos: 'N', UR: 'g a v r aː', Gloss: 'man / person', Spelling: 'ܓܒܪܐ', Irregulars: { 'Number=Pl': 'g a v r iː n' }, SemanticTags: ['animate', 'human'] },
      { Lemma: 'kalba', Pos: 'N', UR: 'k a l b aː', Gloss: 'dog / hound', Etymology: 'Proto-Semitic *kalb-', Spelling: 'ܟܠܒܐ', SemanticTags: ['animate', 'animal'] },
      { Lemma: 'maya', Pos: 'N', UR: 'm a j aː', Gloss: 'water', Etymology: 'Proto-Semitic *may-', Spelling: 'ܡܝܐ', SemanticTags: ['liquid', 'mass'] },
      { Lemma: 'nura', Pos: 'N', UR: 'n uː r aː', Gloss: 'fire', Spelling: 'ܢܘܪܐ', SemanticTags: ['fire', 'concrete'] },
      { Lemma: 'bayta', Pos: 'N', UR: 'b a j t aː', Gloss: 'house / home', Etymology: 'Proto-Semitic *bayt-', Spelling: 'ܒܝܬܐ', SemanticTags: ['place', 'concrete'] },
      { Lemma: 'sefra', Pos: 'N', UR: 's e f r aː', Gloss: 'book / scroll', Spelling: 'ܣܦܪܐ', SemanticTags: ['concrete'] },
      { Lemma: 'lelya', Pos: 'N', UR: 'l e l j aː', Gloss: 'night', Spelling: 'ܠܠܝܐ', SemanticTags: ['time'] },
      { Lemma: 'yamma', Pos: 'N', UR: 'j a m m aː', Gloss: 'sea', Spelling: 'ܝܡܐ', SemanticTags: ['liquid', 'place'] },
      { Lemma: 'ava', Pos: 'N', UR: 'ʔ a v aː', Gloss: 'father', Spelling: 'ܐܒܐ', SemanticTags: ['animate', 'human'] },
      { Lemma: 'emma', Pos: 'N', UR: 'ʔ e m m aː', Gloss: 'mother', Spelling: 'ܐܡܐ', SemanticTags: ['animate', 'human'] },
      { Lemma: 'khaza', Pos: 'V', UR: 'ħ a z aː', Gloss: 'see / behold', Spelling: 'ܚܙܐ', Irregulars: { 'Tense=Past': 'ħ a z aː' } },
      { Lemma: 'katav', Pos: 'V', UR: 'k a θ a v', Gloss: 'write / inscribe', Spelling: 'ܟܬܒ', Irregulars: { 'Tense=Pres': 'k aː θ e v' } },
      { Lemma: 'rakhem', Pos: 'V', UR: 'r a ħ e m', Gloss: 'love / have mercy', Spelling: 'ܪܚܡ' },
      { Lemma: 'akhal', Pos: 'V', UR: 'ʔ a x a l', Gloss: 'eat / consume', Spelling: 'ܐܟܠ' },
      { Lemma: 'yehav', Pos: 'V', UR: 'j e h a v', Gloss: 'give / grant', Spelling: 'ܝܗܒ' },
      { Lemma: 'rab', Pos: 'ADJ', UR: 'r a b', Gloss: 'great / large', Spelling: 'ܪܒ' },
      { Lemma: 'zeer', Pos: 'ADJ', UR: 'z ʕ eː r', Gloss: 'small / little', Spelling: 'ܙܥܝܪ' },
      { Lemma: 'tav', Pos: 'ADJ', UR: 'tˤ aː v', Gloss: 'good / noble', Spelling: 'ܛܒ' },
      { Lemma: 'be', Pos: 'PREP', UR: 'b e', Gloss: 'in / within', Spelling: 'ܒ' },
      { Lemma: 'am', Pos: 'PREP', UR: 'ʕ a m', Gloss: 'with', Spelling: 'ܥܡ' },
      { Lemma: 'we', Pos: 'CONJ', UR: 'w e', Gloss: 'and', Spelling: 'ܘ' },
      { Lemma: 'la', Pos: 'NEG', UR: 'l aː', Gloss: 'not', Spelling: 'ܠܐ' },
      { Lemma: 'de', Pos: 'COMP', UR: 'd e', Gloss: 'that / which', Spelling: 'ܕ' },
      { Lemma: 'ena', Pos: 'PRON', UR: 'ʔ e n aː', Gloss: 'I (1sg)', Spelling: 'ܐܢܐ', SemanticTags: ['pron:1sg', 'animate', 'human'] },
      { Lemma: 'att', Pos: 'PRON', UR: 'ʔ a t', Gloss: 'you (2sg)', Spelling: 'ܐܢܬ', SemanticTags: ['pron:2sg', 'animate', 'human'] },
      { Lemma: 'hu', Pos: 'PRON', UR: 'h uː', Gloss: 'he (3sg)', Spelling: 'ܗܘ', SemanticTags: ['pron:3sg', 'animate', 'human'] },
      // Aramaic Decimal Numerals
      { Lemma: 'khda', Pos: 'NUM', UR: 'ħ d aː', Gloss: 'one (1)', Spelling: 'ܚܕܐ', SemanticTags: ['num:1'] },
      { Lemma: 'tren', Pos: 'NUM', UR: 't r eː n', Gloss: 'two (2)', Spelling: 'ܬܪܝܢ', SemanticTags: ['num:2'] },
      { Lemma: 'tlata', Pos: 'NUM', UR: 't l aː θ aː', Gloss: 'three (3)', Spelling: 'ܬܠܬܐ', SemanticTags: ['num:3'] },
      { Lemma: 'arba', Pos: 'NUM', UR: 'ʔ a r b a ʕ', Gloss: 'four (4)', Spelling: 'ܐܪܒܥ', SemanticTags: ['num:4'] },
      { Lemma: 'khamsha', Pos: 'NUM', UR: 'ħ a m ʃ aː', Gloss: 'five (5)', Spelling: 'ܚܡܫܐ', SemanticTags: ['num:5'] },
      { Lemma: 'shta', Pos: 'NUM', UR: 'ʃ e t aː', Gloss: 'six (6)', Spelling: 'ܫܬܐ', SemanticTags: ['num:6'] },
      { Lemma: 'shava', Pos: 'NUM', UR: 'ʃ a v ʕ aː', Gloss: 'seven (7)', Spelling: 'ܫܒܥܐ', SemanticTags: ['num:7'] },
      { Lemma: 'tmanya', Pos: 'NUM', UR: 't m aː n j aː', Gloss: 'eight (8)', Spelling: 'ܬܡܢܝܐ', SemanticTags: ['num:8'] },
      { Lemma: 'tsha', Pos: 'NUM', UR: 't e ʃ ʕ aː', Gloss: 'nine (9)', Spelling: 'ܬܫܥܐ', SemanticTags: ['num:9'] },
      { Lemma: 'esra', Pos: 'NUM', UR: 'ʕ e s r aː', Gloss: 'ten (10)', Spelling: 'ܥܣܪܐ', SemanticTags: ['num:10'] },
      { Lemma: 'mea', Pos: 'NUM', UR: 'm e ʔ aː', Gloss: 'one hundred (100)', Spelling: 'ܡܐܐ', SemanticTags: ['num:100'] },
    ],
    Affixes: [
      { Name: 'Emphatic State -ā', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Nom', Affix: '-aː', IsPrefix: false, Enabled: true },
      { Name: 'Masc Plural -īn', Pos: 'N', FeatureName: 'Number', FeatureValue: 'Pl', Affix: '-iː n', IsPrefix: false, Enabled: true },
      { Name: 'Active Participle (CaCeC)', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Pres', Affix: 'C1 aː C2 e C3', IsPrefix: false, AffixType: 'Template', Enabled: true },
      { Name: 'Perfective Root (C1aC2aC3)', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Past', Affix: 'C1 a C2 a C3', IsPrefix: false, AffixType: 'Template', Enabled: true },
      { Name: '3sg Imperfective ne-', Pos: 'V', FeatureName: 'Agreement', FeatureValue: '3sg', Affix: 'n e-', IsPrefix: true, Enabled: true },
    ],
    WordOrder: 'VSO',
    ClauseTemplate: 'Transitive',
    SyntaxConfig: {
      ...DEFAULT_SYNTAX_CONFIG,
      alignment: 'NomAcc',
      adjectiveOrder: 'AfterNoun',
      determinerOrder: 'BeforeNoun',
      adpositionType: 'Preposition',
      proDrop: true,
      allowPassive: true,
      allowEmbeddedClauses: true,
      allowRelativeClauses: true,
    },
    NumeralConfig: {
      base: 10,
      subBase: 0,
      order: 'BigToSmall',
      additiveLinker: 'u',
      multiplierLinker: '',
      ordinalPrefix: '',
      ordinalSuffix: '-aː j aː',
      classifier: '',
    },
    OrthographyRules: [
      { Phone: 'ʔ', Grapheme: "'", Enabled: true },
      { Phone: 'ħ', Grapheme: 'hh', Enabled: true },
      { Phone: 'tˤ', Grapheme: 'tt', Enabled: true },
      { Phone: 'j', Grapheme: 'y', Enabled: true },
      { Phone: 'ʕ', Grapheme: 'aa', Enabled: true },
      { Phone: 'sˤ', Grapheme: 'ss', Enabled: true },
      { Phone: 'ʃ', Grapheme: 'sh', Enabled: true },
      { Phone: 'ɣ', Grapheme: 'gh', Enabled: true },
      { Phone: 'ð', Grapheme: 'dh', Enabled: true },
      { Phone: 'x', Grapheme: 'kh', Enabled: true },
      { Phone: 'θ', Grapheme: 'th', Enabled: true },
      { Phone: 'aː', Grapheme: 'ā', Enabled: true },
      { Phone: 'eː', Grapheme: 'ē', Enabled: true },
      { Phone: 'iː', Grapheme: 'ī', Enabled: true },
      { Phone: 'oː', Grapheme: 'ō', Enabled: true },
      { Phone: 'uː', Grapheme: 'ū', Enabled: true },
    ],
    OrthographyExceptions: [],
    Capitalization: 'None',
    WritingSystem: createLanguageWritingSystem('aramaic'),
    Pipeline: {
      syntaxGeneratorId: 'phrase-structure-syntax',
      morphologyRealizerId: 'standard-morphology',
      orthographyRendererId: 'standard-orthography',
      enabledPhonoPluginRules: [],
    },
  };
}

export function createCherokeePresetProjectState(): LanguageProjectState {
  const consonants = [
    't', 'd', 'k', 'g', 'kʷ', 'ʔ', 'ts', 'tɬ', 's', 'h', 'm', 'n', 'l', 'j', 'w',
  ];
  const vowels = ['a', 'aː', 'e', 'eː', 'i', 'iː', 'o', 'oː', 'u', 'uː', 'ʌ̃', 'ʌ̃ː'];
  const phonemes: Phoneme[] = [
    ...consonants.map((c) => createPhoneme(c, 'C', { weight: c === 'm' ? 1 : 2 })),
    ...vowels.map((v) => createPhoneme(v, 'V')),
  ];
  return {
    SchemaVersion: 2,
    Name: 'Cherokee (ᏣᎳᎩ / Tsalagi)',
    Phonemes: phonemes,
    Consonants: consonants,
    Vowels: vowels,
    SyllableTemplates: [
      { pattern: 'CV', weight: 5 },
      { pattern: 'V', weight: 2 },
      { pattern: 'CVC', weight: 2 },
    ],
    Phonotactics: {
      allowedOnsets: [
        't', 'd', 'k', 'g', 'kʷ', 'ʔ', 'ts', 'tɬ', 's', 'h', 'm', 'n', 'l', 'j', 'w',
        'st', 'sk', 'hn', 'tl',
      ],
      allowedCodas: ['ʔ', 's', 'h', 'n', 'l'],
      maxOnsetCluster: 2,
      maxCodaCluster: 1,
      forbiddenPatterns: [],
    },
    GeneratorOptions: { hyphenateSyllables: false, allowDuplicates: true },
    StressPattern: 'Penultimate',
    PhonologyRules: [
      { Name: 'Aspiration before /h/ (d -> t / __h)', Target: 'd', Replacement: 't', PrevPhone: null, NextPhone: 'h', Condition: '', Enabled: true },
      { Name: 'Aspiration before /h/ (g -> k / __h)', Target: 'g', Replacement: 'k', PrevPhone: null, NextPhone: 'h', Condition: '', Enabled: true },
    ],
    DiachronicRules: [
      { Name: 'Overhill Cherokee Lateral Shift (*r -> l)', Era: 'Proto-Cherokee', Target: 'r', Replacement: 'l', Enabled: true },
      { Name: 'Labiovelar Labial Shift (*p -> kʷ)', Era: 'Proto-Iroquoian', Target: 'p', Replacement: 'kʷ', Enabled: true },
      { Name: 'Nasal Vowel Genesis (*a -> ʌ̃ / __n)', Era: 'Early Cherokee', Target: 'a', Replacement: 'ʌ̃', NextPhone: 'n', Enabled: true },
      { Name: 'Final Glottal Reduction (*k -> ʔ / __#)', Era: 'Modern Cherokee', Target: 'k', Replacement: 'ʔ', NextPhone: '#', Enabled: true },
    ],
    Lexemes: [
      { Lemma: 'hia', Pos: 'DET', UR: 'h i a', Gloss: 'this (proximal)', Spelling: 'ᎯᎠ', SemanticTags: ['det:def'] },
      { Lemma: 'na', Pos: 'DET', UR: 'n a', Gloss: 'that / the (distal)', Spelling: 'Ꮎ', SemanticTags: ['det:def'] },
      { Lemma: 'yvwi', Pos: 'N', UR: 'j ʌ̃ w i', Gloss: 'person / human', Spelling: 'ᏴᏫ', SemanticTags: ['animate', 'human'] },
      { Lemma: 'atsutsa', Pos: 'N', UR: 'a t s u t s a', Gloss: 'boy / child', Spelling: 'ᎠᏧᏣ', SemanticTags: ['animate', 'human'] },
      { Lemma: 'gili', Pos: 'N', UR: 'g i l i', Gloss: 'dog', Spelling: 'ᎩᎵ', SemanticTags: ['animate', 'animal'] },
      { Lemma: 'wesa', Pos: 'N', UR: 'w e s a', Gloss: 'cat', Spelling: 'ᏪᏌ', SemanticTags: ['animate', 'animal'] },
      { Lemma: 'yona', Pos: 'N', UR: 'j o n a', Gloss: 'bear', Spelling: 'ᏲᎾ', SemanticTags: ['animate', 'animal'] },
      { Lemma: 'ama', Pos: 'N', UR: 'a m a', Gloss: 'water', Spelling: 'ᎠᎹ', SemanticTags: ['liquid', 'mass'] },
      { Lemma: 'atsila', Pos: 'N', UR: 'a t s i l a', Gloss: 'fire', Spelling: 'ᎠᏥᎳ', SemanticTags: ['fire', 'concrete'] },
      { Lemma: 'galvsgi', Pos: 'N', UR: 'g a l ʌ̃ s g i', Gloss: 'house / shelter', Spelling: 'ᎦᎸᏍᎩ', SemanticTags: ['place', 'concrete'] },
      { Lemma: 'goweli', Pos: 'N', UR: 'g o w e l i', Gloss: 'book / letter', Spelling: 'ᎪᏪᎵ', SemanticTags: ['concrete'] },
      { Lemma: 'nvda', Pos: 'N', UR: 'n ʌ̃ d a', Gloss: 'sun / moon', Spelling: 'ᏅᏓ', SemanticTags: ['time'] },
      { Lemma: 'etoda', Pos: 'N', UR: 'e t o d a', Gloss: 'father', Spelling: 'ᎡᏙᏓ', SemanticTags: ['animate', 'human'] },
      { Lemma: 'etsi', Pos: 'N', UR: 'e t s i', Gloss: 'mother', Spelling: 'ᎡᏥ', SemanticTags: ['animate', 'human'] },
      { Lemma: 'agowhtiha', Pos: 'V', UR: 'a g o w a t i h a', Gloss: 'see / look at', Spelling: 'ᎠᎪᏩᏘᎭ' },
      { Lemma: 'ageyuha', Pos: 'V', UR: 'a g e j u h a', Gloss: 'love / care for', Spelling: 'ᎠᎨᏳᎭ' },
      { Lemma: 'agiyostiha', Pos: 'V', UR: 'a g i j o s t i h a', Gloss: 'eat / consume', Spelling: 'ᎠᎩᏲᏍᏘᎭ' },
      { Lemma: 'adati', Pos: 'V', UR: 'a d a t i', Gloss: 'give', Spelling: 'ᎠᏓᏘ' },
      { Lemma: 'atali', Pos: 'V', UR: 'a t a l i', Gloss: 'run / climb', Spelling: 'ᎠᏔᎵ' },
      { Lemma: 'uwohli', Pos: 'ADJ', UR: 'u w o h l i', Gloss: 'good / fine', Spelling: 'ᎤᏬᎵ' },
      { Lemma: 'equa', Pos: 'ADJ', UR: 'e kʷ aː', Gloss: 'large / great', Spelling: 'ᎡᏆ' },
      { Lemma: 'usti', Pos: 'ADJ', UR: 'u s t i', Gloss: 'small / little', Spelling: 'ᎤᏍᏗ' },
      { Lemma: 'tsalagi', Pos: 'N', UR: 't s a l a g i', Gloss: 'Cherokee', Spelling: 'ᏣᎳᎩ', SemanticTags: ['animate', 'human'] },
      { Lemma: 'gatlvhdi', Pos: 'PREP', UR: 'g a tɬ ʌ̃ h d i', Gloss: 'near / at', Spelling: 'ᎦᏝᎲᏗ' },
      { Lemma: 'ale', Pos: 'CONJ', UR: 'a l e', Gloss: 'and', Spelling: 'ᎠᎴ' },
      { Lemma: 'tla', Pos: 'NEG', UR: 'tɬ aː', Gloss: 'not / no', Spelling: 'Ꮭ' },
      { Lemma: 'ayv', Pos: 'PRON', UR: 'a j ʌ̃', Gloss: 'I (1sg)', Spelling: 'ᎠᏴ', SemanticTags: ['pron:1sg', 'animate', 'human'] },
      { Lemma: 'nihi', Pos: 'PRON', UR: 'n i h i', Gloss: 'you (2sg)', Spelling: 'ᏂᎯ', SemanticTags: ['pron:2sg', 'animate', 'human'] },
      // Cherokee Numerals (0 to 10)
      { Lemma: 'tla_zero', Pos: 'NUM', UR: 'tɬ aː', Gloss: 'zero / none (0)', Spelling: 'Ꮭ', SemanticTags: ['num:0'] },
      { Lemma: 'saquu', Pos: 'NUM', UR: 's a kʷ u', Gloss: 'one (1)', Spelling: 'ᏌᏊ', SemanticTags: ['num:1'] },
      { Lemma: 'tali', Pos: 'NUM', UR: 't aː l i', Gloss: 'two (2)', Spelling: 'ᏔᎵ', SemanticTags: ['num:2'] },
      { Lemma: 'tsoi', Pos: 'NUM', UR: 't s o i', Gloss: 'three (3)', Spelling: 'ᏦᎢ', SemanticTags: ['num:3'] },
      { Lemma: 'nvhgi', Pos: 'NUM', UR: 'n ʌ̃ h g i', Gloss: 'four (4)', Spelling: 'ᏅᎩ', SemanticTags: ['num:4'] },
      { Lemma: 'hisgi', Pos: 'NUM', UR: 'h i s g i', Gloss: 'five (5)', Spelling: 'ᎯᏍᎩ', SemanticTags: ['num:5'] },
      { Lemma: 'sudali', Pos: 'NUM', UR: 's u d a l i', Gloss: 'six (6)', Spelling: 'ᏑᏓᎵ', SemanticTags: ['num:6'] },
      { Lemma: 'galiquogi', Pos: 'NUM', UR: 'g a l i kʷ o g i', Gloss: 'seven (7)', Spelling: 'ᎦᎵᏉᎩ', SemanticTags: ['num:7'] },
      { Lemma: 'tsunela', Pos: 'NUM', UR: 't s u n e l a', Gloss: 'eight (8)', Spelling: 'ᏧᏁᎳ', SemanticTags: ['num:8'] },
      { Lemma: 'sohnela', Pos: 'NUM', UR: 's o h n e l a', Gloss: 'nine (9)', Spelling: 'ᏐᏁᎳ', SemanticTags: ['num:9'] },
      { Lemma: 'skohi', Pos: 'NUM', UR: 's k o h i', Gloss: 'ten (10)', Spelling: 'ᏍᎪᎯ', SemanticTags: ['num:10'] },
    ],
    Affixes: [
      { Name: '1sg Actor tsi-', Pos: 'V', FeatureName: 'Agreement', FeatureValue: '1sg', Affix: 't s i-', IsPrefix: true, Enabled: true },
      { Name: '2sg Actor hi-', Pos: 'V', FeatureName: 'Agreement', FeatureValue: '2sg', Affix: 'h i-', IsPrefix: true, Enabled: true },
      { Name: '3sg Actor a-', Pos: 'V', FeatureName: 'Agreement', FeatureValue: '3sg', Affix: 'a-', IsPrefix: true, Enabled: true },
      { Name: '3pl Animate ani-', Pos: 'V', FeatureName: 'Agreement', FeatureValue: '3pl', Affix: 'a n i-', IsPrefix: true, Enabled: true },
      { Name: 'Past / Remote u-', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Past', Affix: 'u-', IsPrefix: true, Enabled: true },
      { Name: 'Animate Plural di-', Pos: 'N', FeatureName: 'Number', FeatureValue: 'Pl', Affix: 'd i-', IsPrefix: true, Enabled: true },
    ],
    WordOrder: 'SOV',
    ClauseTemplate: 'Transitive',
    SyntaxConfig: {
      ...DEFAULT_SYNTAX_CONFIG,
      alignment: 'NomAcc',
      adjectiveOrder: 'BeforeNoun',
      determinerOrder: 'BeforeNoun',
      adpositionType: 'Postposition',
      proDrop: true,
      polypersonalAgreement: true,
      allowNounIncorporation: true,
      allowPassive: true,
      allowEmbeddedClauses: true,
      allowRelativeClauses: true,
    },
    NumeralConfig: {
      base: 10,
      subBase: 0,
      order: 'BigToSmall',
      additiveLinker: '',
      multiplierLinker: '',
      ordinalPrefix: '',
      ordinalSuffix: '-i',
      classifier: '',
    },
    OrthographyRules: [
      { Phone: 'kʷ', Grapheme: 'qu', Enabled: true },
      { Phone: 'ʔ', Grapheme: "'", Enabled: true },
      { Phone: 'tɬ', Grapheme: 'tl', Enabled: true },
      { Phone: 'j', Grapheme: 'y', Enabled: true },
      { Phone: 'ʌ̃', Grapheme: 'v', Enabled: true },
      { Phone: 'ʌ̃ː', Grapheme: 'v', Enabled: true },
      { Phone: 'aː', Grapheme: 'a', Enabled: true },
      { Phone: 'eː', Grapheme: 'e', Enabled: true },
      { Phone: 'iː', Grapheme: 'i', Enabled: true },
      { Phone: 'oː', Grapheme: 'o', Enabled: true },
      { Phone: 'uː', Grapheme: 'u', Enabled: true },
    ],
    OrthographyExceptions: [],
    Capitalization: 'None',
    WritingSystem: createLanguageWritingSystem('cherokee'),
    Pipeline: {
      syntaxGeneratorId: 'phrase-structure-syntax',
      morphologyRealizerId: 'standard-morphology',
      orthographyRendererId: 'standard-orthography',
      enabledPhonoPluginRules: [],
    },
  };
}

export function createMongolianPresetProjectState(): LanguageProjectState {
  const consonants = [
    'p', 'pʰ', 'b', 't', 'tʰ', 'd', 'k', 'g', 'q', 'ɢ',
    'ts', 'tsʰ', 'tʃ', 'tʃʰ', 'dʒ', 's', 'ʃ', 'x', 'm', 'n', 'ŋ', 'l', 'ɮ', 'r', 'j', 'w',
  ];
  const vowels = ['a', 'aː', 'e', 'eː', 'i', 'iː', 'o', 'oː', 'u', 'uː', 'ɵ', 'ɵː', 'ʊ', 'ʊː'];
  const phonemes: Phoneme[] = [
    ...consonants.map((c) => createPhoneme(c, 'C', { weight: c === 'p' || c === 'k' ? 1 : 2 })),
    ...vowels.map((v) => createPhoneme(v, 'V')),
  ];
  return {
    SchemaVersion: 2,
    Name: 'Mongolian (Монгол / ᠮᠣᠩᠭᠣᠯ)',
    Phonemes: phonemes,
    Consonants: consonants,
    Vowels: vowels,
    SyllableTemplates: [
      { pattern: 'CV', weight: 4 },
      { pattern: 'CVC', weight: 4 },
      { pattern: 'V', weight: 1 },
      { pattern: 'VC', weight: 1 },
    ],
    Phonotactics: {
      allowedOnsets: [...consonants],
      allowedCodas: [
        'p', 'b', 't', 'd', 'k', 'g', 'q', 'ɢ', 'ts', 'tʃ', 's', 'ʃ', 'x',
        'm', 'n', 'ŋ', 'l', 'ɮ', 'r', 'j', 'w',
        'nt', 'ŋg', 'lt', 'rt', 'rs', 'xt', 'lg', 'jn', 'jm',
      ],
      maxOnsetCluster: 1,
      maxCodaCluster: 2,
      forbiddenPatterns: [],
    },
    GeneratorOptions: { hyphenateSyllables: false, allowDuplicates: true },
    StressPattern: 'Initial',
    PhonologyRules: [
      { Name: '2-way Backness Vowel Harmony', Target: 'e', Replacement: '[αback]', PrevPhone: 'C', NextPhone: null, Condition: '', Enabled: true },
      { Name: 'Velar-to-Uvular Backing (k -> q / __a)', Target: 'k', Replacement: 'q', PrevPhone: null, NextPhone: 'a', Condition: '', Enabled: true },
      { Name: 'Voiced Velar Backing (g -> ɢ / __a)', Target: 'g', Replacement: 'ɢ', PrevPhone: null, NextPhone: 'a', Condition: '', Enabled: true },
    ],
    DiachronicRules: [
      { Name: 'Proto-Mongolic Initial Bilabial Lenition (*p -> x / #__)', Era: 'Middle Mongolian', Target: 'p', Replacement: 'x', PrevPhone: '#', Enabled: true },
      { Name: 'Middle Mongolian Initial *x Loss (*x -> ∅ / #__)', Era: 'Classical Mongolian', Target: 'x', Replacement: '∅', PrevPhone: '#', Enabled: true },
      { Name: 'Khalkha Lateral Fricativization (*l -> ɮ)', Era: 'Modern Khalkha', Target: 'l', Replacement: 'ɮ', Enabled: true },
      { Name: 'Pre-Nonfront Affricate De-palatalization (*tʃ -> ts)', Era: 'Modern Khalkha', Target: 'tʃ', Replacement: 'ts', NextPhone: 'a', Enabled: true },
    ],
    Lexemes: [
      { Lemma: 'ene', Pos: 'DET', UR: 'e n e', Gloss: 'this (proximal)', Spelling: 'энэ', SemanticTags: ['det:def'] },
      { Lemma: 'ter', Pos: 'DET', UR: 'tʰ e r', Gloss: 'that (distal)', Spelling: 'тэр', SemanticTags: ['det:def'] },
      { Lemma: 'neg_det', Pos: 'DET', UR: 'n e g', Gloss: 'a / one (indef)', Spelling: 'нэг', SemanticTags: ['det:indef'] },
      { Lemma: 'khün', Pos: 'N', UR: 'x u n', Gloss: 'person / human', Etymology: 'Classical ᠬᠦᠮᠦᠨ (kümün)', Spelling: 'хүн', ProtoUR: 'kʰ y m y n', SemanticTags: ['animate', 'human'] },
      { Lemma: 'nokhoi', Pos: 'N', UR: 'n o x o j', Gloss: 'dog', Etymology: 'Classical ᠨᠣᠬᠠᠢ (noqai)', Spelling: 'нохой', SemanticTags: ['animate', 'animal'] },
      { Lemma: 'mori', Pos: 'N', UR: 'm o r i', Gloss: 'horse', Etymology: 'Classical ᠮᠣﾘ (morin)', Spelling: 'морь', ProtoUR: 'm o r i n', SemanticTags: ['animate', 'animal'] },
      { Lemma: 'muur', Pos: 'N', UR: 'm ʊː r', Gloss: 'cat', Spelling: 'муур', SemanticTags: ['animate', 'animal'] },
      { Lemma: 'us', Pos: 'N', UR: 'ʊ s', Gloss: 'water', Etymology: 'Classical ᠤᠰᠤ (usun)', Spelling: 'ус', ProtoUR: 'u s u n', SemanticTags: ['liquid', 'mass'] },
      { Lemma: 'gal', Pos: 'N', UR: 'ɢ a ɮ', Gloss: 'fire', Etymology: 'Classical ᠭᠠᠯ (gal)', Spelling: 'гал', SemanticTags: ['fire', 'concrete'] },
      { Lemma: 'ger', Pos: 'N', UR: 'g e r', Gloss: 'yurt / home', Etymology: 'Classical ᠭᠡᠷ (ger)', Spelling: 'гэр', SemanticTags: ['place', 'concrete'] },
      { Lemma: 'nom', Pos: 'N', UR: 'n o m', Gloss: 'book', Spelling: 'ном', SemanticTags: ['concrete'] },
      { Lemma: 'nar', Pos: 'N', UR: 'n a r', Gloss: 'sun', Etymology: 'Classical ᠨᠠᠷᠠ (naran)', Spelling: 'нар', SemanticTags: ['time'] },
      { Lemma: 'aav', Pos: 'N', UR: 'aː w', Gloss: 'father', Spelling: 'аав', SemanticTags: ['animate', 'human'] },
      { Lemma: 'eej', Pos: 'N', UR: 'eː dʒ', Gloss: 'mother', Spelling: 'ээж', SemanticTags: ['animate', 'human'] },
      { Lemma: 'kharakh', Pos: 'V', UR: 'x a r a x', Gloss: 'see / look', Spelling: 'харах', Irregulars: { 'Tense=Past': 'x a r s a n' } },
      { Lemma: 'idekh', Pos: 'V', UR: 'i d e x', Gloss: 'eat', Spelling: 'идэх', Irregulars: { 'Tense=Past': 'i d s e n' } },
      { Lemma: 'uukh', Pos: 'V', UR: 'ʊː x', Gloss: 'drink', Spelling: 'уух', Irregulars: { 'Tense=Past': 'ʊː s a n' } },
      { Lemma: 'ögökh', Pos: 'V', UR: 'ɵ g ɵ x', Gloss: 'give', Spelling: 'өгөх', Irregulars: { 'Tense=Past': 'ɵ g s ɵ n' } },
      { Lemma: 'yavakh', Pos: 'V', UR: 'j a w a x', Gloss: 'go / walk', Spelling: 'явах' },
      { Lemma: 'sain', Pos: 'ADJ', UR: 's a j n', Gloss: 'good / fine', Spelling: 'сайн' },
      { Lemma: 'tom', Pos: 'ADJ', UR: 'tʰ o m', Gloss: 'big / large', Spelling: 'том' },
      { Lemma: 'jijig', Pos: 'ADJ', UR: 'dʒ i dʒ i g', Gloss: 'small / little', Spelling: 'жижиг' },
      { Lemma: 'dotor', Pos: 'PREP', UR: 'd o tʰ o r', Gloss: 'inside / in', Spelling: 'дотор' },
      { Lemma: 'ba', Pos: 'CONJ', UR: 'b a', Gloss: 'and', Spelling: 'ба' },
      { Lemma: 'bish', Pos: 'NEG', UR: 'b i ʃ', Gloss: 'not', Spelling: 'биш' },
      { Lemma: 'bi', Pos: 'PRON', UR: 'b i', Gloss: 'I (1sg)', Spelling: 'би', SemanticTags: ['pron:1sg', 'animate', 'human'] },
      { Lemma: 'chi', Pos: 'PRON', UR: 'tʃʰ i', Gloss: 'you (2sg)', Spelling: 'чи', SemanticTags: ['pron:2sg', 'animate', 'human'] },
      { Lemma: 'ter_pron', Pos: 'PRON', UR: 'tʰ e r', Gloss: 'he / she (3sg)', Spelling: 'тэр', SemanticTags: ['pron:3sg', 'animate', 'human'] },
      // Mongolian Decimal Numerals
      { Lemma: 'teg', Pos: 'NUM', UR: 'tʰ e g', Gloss: 'zero (0)', Spelling: 'тэг', SemanticTags: ['num:0'] },
      { Lemma: 'neg', Pos: 'NUM', UR: 'n e g', Gloss: 'one (1)', Spelling: 'нэг', SemanticTags: ['num:1'] },
      { Lemma: 'khoyor', Pos: 'NUM', UR: 'x o j o r', Gloss: 'two (2)', Spelling: 'хоёр', SemanticTags: ['num:2'] },
      { Lemma: 'gurav', Pos: 'NUM', UR: 'g ʊ r a w', Gloss: 'three (3)', Spelling: 'гурав', SemanticTags: ['num:3'] },
      { Lemma: 'döröv', Pos: 'NUM', UR: 'd ɵ r ɵ w', Gloss: 'four (4)', Spelling: 'дөрөв', SemanticTags: ['num:4'] },
      { Lemma: 'tav', Pos: 'NUM', UR: 'tʰ a w', Gloss: 'five (5)', Spelling: 'тав', SemanticTags: ['num:5'] },
      { Lemma: 'zurgaa', Pos: 'NUM', UR: 'dʒ ʊ r ɢ aː', Gloss: 'six (6)', Spelling: 'зургаа', SemanticTags: ['num:6'] },
      { Lemma: 'doloo', Pos: 'NUM', UR: 'd o ɮ oː', Gloss: 'seven (7)', Spelling: 'долоо', SemanticTags: ['num:7'] },
      { Lemma: 'naim', Pos: 'NUM', UR: 'n a j m', Gloss: 'eight (8)', Spelling: 'найм', SemanticTags: ['num:8'] },
      { Lemma: 'yös', Pos: 'NUM', UR: 'j ɵ s', Gloss: 'nine (9)', Spelling: 'ес', SemanticTags: ['num:9'] },
      { Lemma: 'arav', Pos: 'NUM', UR: 'a r a w', Gloss: 'ten (10)', Spelling: 'арав', SemanticTags: ['num:10'] },
      { Lemma: 'zuu', Pos: 'NUM', UR: 'ts uː', Gloss: 'one hundred (100)', Spelling: 'зуу', SemanticTags: ['num:100'] },
    ],
    Affixes: [
      { Name: 'Genitive -iin', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Gen', Affix: '-iː n', IsPrefix: false, Enabled: true },
      { Name: 'Accusative -iig', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Acc', Affix: '-iː g', IsPrefix: false, Enabled: true },
      { Name: 'Dative-Locative -d', Pos: 'N', FeatureName: 'Case', FeatureValue: 'Loc', Affix: '-d', IsPrefix: false, Enabled: true },
      { Name: 'Plural -uud', Pos: 'N', FeatureName: 'Number', FeatureValue: 'Pl', Affix: '-uː d', IsPrefix: false, Enabled: true },
      { Name: 'Past -san', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Past', Affix: '-s a n', IsPrefix: false, Enabled: true },
      { Name: 'Non-Past -na', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Pres', Affix: '-n a', IsPrefix: false, Enabled: true },
      { Name: 'Future -kh', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Fut', Affix: '-x', IsPrefix: false, Enabled: true },
    ],
    WordOrder: 'SOV',
    ClauseTemplate: 'Transitive',
    SyntaxConfig: {
      ...DEFAULT_SYNTAX_CONFIG,
      alignment: 'NomAcc',
      adjectiveOrder: 'BeforeNoun',
      determinerOrder: 'BeforeNoun',
      adpositionType: 'Postposition',
      proDrop: true,
      allowPassive: true,
      allowEmbeddedClauses: true,
      allowRelativeClauses: true,
    },
    NumeralConfig: {
      base: 10,
      subBase: 0,
      order: 'BigToSmall',
      additiveLinker: '',
      multiplierLinker: '',
      ordinalPrefix: '',
      ordinalSuffix: '-d ʊ ɢ aː r',
      classifier: '',
    },
    OrthographyRules: [
      { Phone: 'pʰ', Grapheme: 'p', Enabled: true },
      { Phone: 'tʰ', Grapheme: 't', Enabled: true },
      { Phone: 'tsʰ', Grapheme: 'ts', Enabled: true },
      { Phone: 'tʃʰ', Grapheme: 'ch', Enabled: true },
      { Phone: 'tʃ', Grapheme: 'ch', Enabled: true },
      { Phone: 'dʒ', Grapheme: 'j', Enabled: true },
      { Phone: 'ʃ', Grapheme: 'sh', Enabled: true },
      { Phone: 'ɢ', Grapheme: 'gh', Enabled: true },
      { Phone: 'x', Grapheme: 'kh', Enabled: true },
      { Phone: 'ŋ', Grapheme: 'ng', Enabled: true },
      { Phone: 'ɮ', Grapheme: 'lh', Enabled: true },
      { Phone: 'j', Grapheme: 'y', Enabled: true },
      { Phone: 'aː', Grapheme: 'aa', Enabled: true },
      { Phone: 'eː', Grapheme: 'ee', Enabled: true },
      { Phone: 'iː', Grapheme: 'ii', Enabled: true },
      { Phone: 'oː', Grapheme: 'oo', Enabled: true },
      { Phone: 'uː', Grapheme: 'uu', Enabled: true },
      { Phone: 'ɵ', Grapheme: 'ö', Enabled: true },
      { Phone: 'ɵː', Grapheme: 'öö', Enabled: true },
      { Phone: 'ʊ', Grapheme: 'u', Enabled: true },
      { Phone: 'ʊː', Grapheme: 'uu', Enabled: true },
    ],
    OrthographyExceptions: [],
    Capitalization: 'None',
    WritingSystem: createLanguageWritingSystem('mongolian'),
    Pipeline: {
      syntaxGeneratorId: 'phrase-structure-syntax',
      morphologyRealizerId: 'standard-morphology',
      orthographyRendererId: 'standard-orthography',
      enabledPhonoPluginRules: [],
    },
  };
}

export function createEgyptianPresetProjectState(): LanguageProjectState {
  const consonants = [
    'ʔ', 'j', 'ʕ', 'w', 'b', 'p', 'f', 'm', 'n', 'r',
    'h', 'ħ', 'x', 'ç', 'z', 's', 'ʃ', 'q', 'k', 'g', 't', 'c', 'd', 'ɟ',
  ];
  const vowels = ['a', 'aː', 'i', 'iː', 'u', 'uː', 'e', 'o'];
  const phonemes: Phoneme[] = [
    ...consonants.map((c) => createPhoneme(c, 'C', { weight: c === 'ç' || c === 'ɟ' ? 1 : 2 })),
    ...vowels.map((v) => createPhoneme(v, 'V')),
  ];
  return {
    SchemaVersion: 2,
    Name: 'Middle Egyptian (𓂋𓈖 𓆎𓅓𓏏𓊖)',
    Phonemes: phonemes,
    Consonants: consonants,
    Vowels: vowels,
    SyllableTemplates: [
      { pattern: 'CV', weight: 4 },
      { pattern: 'CVC', weight: 4 },
      { pattern: 'CVCC', weight: 1 },
    ],
    Phonotactics: {
      allowedOnsets: [...consonants],
      allowedCodas: [...consonants, 'mt', 'mc', 'wt', 'st', 'dj', 'fr', 'tr', 'nʕ'],
      maxOnsetCluster: 1,
      maxCodaCluster: 2,
      forbiddenPatterns: [],
    },
    GeneratorOptions: { hyphenateSyllables: false, allowDuplicates: true },
    StressPattern: 'Penultimate',
    PhonologyRules: [
      { Name: 'Final Rhotic Debuccalization (r -> j / __#)', Target: 'r', Replacement: 'j', PrevPhone: null, NextPhone: '#', Condition: '', Enabled: true },
      { Name: 'Palatal Stop Dentalization (c -> t / __#)', Target: 'c', Replacement: 't', PrevPhone: null, NextPhone: '#', Condition: '', Enabled: true },
    ],
    DiachronicRules: [
      { Name: 'Late Egyptian Palatal Merger (*c -> t)', Era: 'Late Egyptian', Target: 'c', Replacement: 't', Enabled: true },
      { Name: 'Voiced Palatal Merger (*ɟ -> d)', Era: 'Late Egyptian', Target: 'ɟ', Replacement: 'd', Enabled: true },
      { Name: 'Canaanite Shift (*aː -> oː)', Era: 'Demotic -> Coptic', Target: 'aː', Replacement: 'o', Enabled: true },
      { Name: 'Velar Fricative Fronting (*x -> ʃ)', Era: 'Old Coptic', Target: 'x', Replacement: 'ʃ', Enabled: true },
    ],
    Lexemes: [
      { Lemma: 'pn', Pos: 'DET', UR: 'p e n', Gloss: 'this (masc)', Spelling: '𓊪𓈖', SemanticTags: ['det:def'] },
      { Lemma: 'tn', Pos: 'DET', UR: 't e n', Gloss: 'this (fem)', Spelling: '𓏏𓈖', SemanticTags: ['det:def'] },
      { Lemma: 'rmt', Pos: 'N', UR: 'r e m e c', Gloss: 'person / humankind', Spelling: '𓂋𓅓𓍿𓀀', SemanticTags: ['animate', 'human'] },
      { Lemma: 'pr', Pos: 'N', UR: 'p e r', Gloss: 'house / estate', Spelling: '𓉐', SemanticTags: ['place', 'concrete'] },
      { Lemma: 'mw', Pos: 'N', UR: 'm uː', Gloss: 'water', Spelling: '𓈗', SemanticTags: ['liquid', 'mass'] },
      { Lemma: 'ht', Pos: 'N', UR: 'x e t', Gloss: 'fire', Spelling: '𓐍𓏏𓊮', SemanticTags: ['fire', 'concrete'] },
      { Lemma: 'ra', Pos: 'N', UR: 'r aː ʕ', Gloss: 'sun / Ra', Spelling: '𓇳', SemanticTags: ['time'] },
      { Lemma: 'nswt', Pos: 'N', UR: 'n e s u t', Gloss: 'king (Upper & Lower Egypt)', Spelling: '𓇓𓏏𓈖', SemanticTags: ['animate', 'human'] },
      { Lemma: 'ntr', Pos: 'N', UR: 'n e c e r', Gloss: 'god / deity', Spelling: '𓊹', SemanticTags: ['animate'] },
      { Lemma: 'kmt', Pos: 'N', UR: 'k uː m e t', Gloss: 'Egypt (Black Land)', Spelling: '𓆎𓅓𓏏𓊖', SemanticTags: ['place'] },
      { Lemma: 'pt', Pos: 'N', UR: 'p e t', Gloss: 'sky / heaven', Spelling: '𓊪𓏏𓇯', SemanticTags: ['place'] },
      { Lemma: 'it', Pos: 'N', UR: 'j o t', Gloss: 'father', Spelling: '𓇋𓏏𓆑', SemanticTags: ['animate', 'human'] },
      { Lemma: 'mwt', Pos: 'N', UR: 'm uː t', Gloss: 'mother', Spelling: '𓅐𓏏', SemanticTags: ['animate', 'human'] },
      { Lemma: 'miw', Pos: 'N', UR: 'm iː w', Gloss: 'cat', Spelling: '𓏇𓇋𓅱𓃠', SemanticTags: ['animate', 'animal'] },
      { Lemma: 'iw', Pos: 'N', UR: 'j uː w', Gloss: 'dog / hound', Spelling: '𓇋𓅱𓃡', SemanticTags: ['animate', 'animal'] },
      { Lemma: 'm33', Pos: 'V', UR: 'm a ʔ', Gloss: 'see / behold', Spelling: '𓌳𓁹' },
      { Lemma: 'sdm', Pos: 'V', UR: 's e ɟ e m', Gloss: 'hear / listen', Spelling: '𓋴𓄔𓅓' },
      { Lemma: 'dd', Pos: 'V', UR: 'ɟ e d', Gloss: 'speak / say', Spelling: '𓆓𓂧' },
      { Lemma: 'iri', Pos: 'V', UR: 'j e r i', Gloss: 'make / do', Spelling: '𓁹' },
      { Lemma: 'rdj', Pos: 'V', UR: 'r e d i', Gloss: 'give / place', Spelling: '𓂞' },
      { Lemma: 'wnm', Pos: 'V', UR: 'w e n e m', Gloss: 'eat', Spelling: '𓅱𓈖𓅓' },
      { Lemma: 'nfr', Pos: 'ADJ', UR: 'n e f e r', Gloss: 'good / beautiful / complete', Spelling: '𓄤' },
      { Lemma: 'wr', Pos: 'ADJ', UR: 'w e r', Gloss: 'great / elder', Spelling: '𓅨' },
      { Lemma: 'nds', Pos: 'ADJ', UR: 'n e ɟ e s', Gloss: 'small / humble', Spelling: '𓈖𓆓𓋴' },
      { Lemma: 'm_prep', Pos: 'PREP', UR: 'e m', Gloss: 'in / as', Spelling: '𓅓' },
      { Lemma: 'n_prep', Pos: 'PREP', UR: 'e n', Gloss: 'to / for', Spelling: '𓈖' },
      { Lemma: 'hn', Pos: 'CONJ', UR: 'ħ e n ʕ', Gloss: 'with / and', Spelling: '𓎛𓈖𓂝' },
      { Lemma: 'nn', Pos: 'NEG', UR: 'n e n', Gloss: 'not', Spelling: '𓂜' },
      { Lemma: 'ink', Pos: 'PRON', UR: 'j e n e k', Gloss: 'I (1sg)', Spelling: '𓇋𓈖𓎡', SemanticTags: ['pron:1sg', 'animate', 'human'] },
      { Lemma: 'ntk', Pos: 'PRON', UR: 'n e t e k', Gloss: 'you (2sgm)', Spelling: '𓈖𓏏𓎡', SemanticTags: ['pron:2sg', 'animate', 'human'] },
      // Middle Egyptian Decimal Numerals
      { Lemma: 'wa', Pos: 'NUM', UR: 'w e ʕ', Gloss: 'one (1)', Spelling: '𓏤', SemanticTags: ['num:1'] },
      { Lemma: 'snw', Pos: 'NUM', UR: 's e n u', Gloss: 'two (2)', Spelling: '𓏥', SemanticTags: ['num:2'] },
      { Lemma: 'xmt', Pos: 'NUM', UR: 'x e m e t', Gloss: 'three (3)', Spelling: '𓏦', SemanticTags: ['num:3'] },
      { Lemma: 'fdw', Pos: 'NUM', UR: 'f e d u', Gloss: 'four (4)', Spelling: '𓏧', SemanticTags: ['num:4'] },
      { Lemma: 'djw', Pos: 'NUM', UR: 'd iː u', Gloss: 'five (5)', Spelling: '𓏨', SemanticTags: ['num:5'] },
      { Lemma: 'srsw', Pos: 'NUM', UR: 's e r s u', Gloss: 'six (6)', Spelling: '𓏪', SemanticTags: ['num:6'] },
      { Lemma: 'sfx', Pos: 'NUM', UR: 's e f e x', Gloss: 'seven (7)', Spelling: '𓏫', SemanticTags: ['num:7'] },
      { Lemma: 'xmnw', Pos: 'NUM', UR: 'x e m e n u', Gloss: 'eight (8)', Spelling: '𓏬', SemanticTags: ['num:8'] },
      { Lemma: 'psd', Pos: 'NUM', UR: 'p e s e ɟ', Gloss: 'nine (9)', Spelling: '𓏭', SemanticTags: ['num:9'] },
      { Lemma: 'md', Pos: 'NUM', UR: 'm e ɟ', Gloss: 'ten (10)', Spelling: '𓎆', SemanticTags: ['num:10'] },
      { Lemma: 'st_num', Pos: 'NUM', UR: 'ʃ e t', Gloss: 'one hundred (100)', Spelling: '𓍢', SemanticTags: ['num:100'] },
    ],
    Affixes: [
      { Name: 'Plural -w', Pos: 'N', FeatureName: 'Number', FeatureValue: 'Pl', Affix: '-u', IsPrefix: false, Enabled: true },
      { Name: 'sḏm.n=f Past -n', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Past', Affix: '-e n', IsPrefix: false, Enabled: true },
      { Name: '1sg Suffix -j', Pos: 'V', FeatureName: 'Agreement', FeatureValue: '1sg', Affix: '-i', IsPrefix: false, Enabled: true },
      { Name: '3sg Suffix -f', Pos: 'V', FeatureName: 'Agreement', FeatureValue: '3sg', Affix: '-e f', IsPrefix: false, Enabled: true },
      { Name: 'Passive -tw', Pos: 'V', FeatureName: 'Voice', FeatureValue: 'Passive', Affix: '-t u', IsPrefix: false, Enabled: true },
    ],
    WordOrder: 'VSO',
    ClauseTemplate: 'Transitive',
    SyntaxConfig: {
      ...DEFAULT_SYNTAX_CONFIG,
      alignment: 'NomAcc',
      adjectiveOrder: 'AfterNoun',
      determinerOrder: 'AfterNoun',
      adpositionType: 'Preposition',
      proDrop: true,
      allowPassive: true,
      allowEmbeddedClauses: true,
      allowRelativeClauses: true,
    },
    NumeralConfig: {
      base: 10,
      subBase: 0,
      order: 'BigToSmall',
      additiveLinker: 'hr',
      multiplierLinker: '',
      ordinalPrefix: 'm h-',
      ordinalSuffix: '-n w',
      classifier: '',
    },
    OrthographyRules: [
      { Phone: 'ʔ', Grapheme: "'", Enabled: true },
      { Phone: 'ʕ', Grapheme: 'aa', Enabled: true },
      { Phone: 'ħ', Grapheme: 'hh', Enabled: true },
      { Phone: 'x', Grapheme: 'kh', Enabled: true },
      { Phone: 'ç', Grapheme: 'xh', Enabled: true },
      { Phone: 'ʃ', Grapheme: 'sh', Enabled: true },
      { Phone: 'c', Grapheme: 'th', Enabled: true },
      { Phone: 'ɟ', Grapheme: 'dj', Enabled: true },
      { Phone: 'j', Grapheme: 'i', Enabled: true },
      { Phone: 'aː', Grapheme: 'ā', Enabled: true },
      { Phone: 'iː', Grapheme: 'ī', Enabled: true },
      { Phone: 'uː', Grapheme: 'ū', Enabled: true },
    ],
    OrthographyExceptions: [],
    Capitalization: 'None',
    WritingSystem: createLanguageWritingSystem('egyptian'),
    Pipeline: {
      syntaxGeneratorId: 'phrase-structure-syntax',
      morphologyRealizerId: 'standard-morphology',
      orthographyRendererId: 'standard-orthography',
      enabledPhonoPluginRules: [],
    },
  };
}

export function createCopticPresetProjectState(): LanguageProjectState {
  const consonants = [
    'p', 'pʰ', 'b', 't', 'tʰ', 'd', 'k', 'kʰ', 'g', 'c', 'tʃ', 'ʔ',
    'f', 's', 'ʃ', 'x', 'h', 'm', 'n', 'l', 'r', 'w', 'j',
  ];
  const vowels = ['a', 'e', 'eː', 'i', 'o', 'oː', 'u', 'ə'];
  const phonemes: Phoneme[] = [
    ...consonants.map((c) => createPhoneme(c, 'C', { weight: c === 'ʔ' || c === 'b' ? 1 : 2 })),
    ...vowels.map((v) => createPhoneme(v, 'V')),
  ];
  return {
    SchemaVersion: 2,
    Name: 'Coptic Egyptian (ⲙⲉⲧⲣⲉⲙⲛ̀ⲭⲏⲙⲓ)',
    Phonemes: phonemes,
    Consonants: consonants,
    Vowels: vowels,
    SyllableTemplates: [
      { pattern: 'CV', weight: 4 },
      { pattern: 'CVC', weight: 4 },
      { pattern: 'CCV', weight: 1 },
      { pattern: 'VC', weight: 1 },
    ],
    Phonotactics: {
      allowedOnsets: [...consonants, 'kr', 'mn', 'nt', 'pn', 'tn', 'sn', 'ft', 'ʃm', 'ps'],
      allowedCodas: [...consonants, 'tm', 'nf', 'ns', 'st', 'nk', 'mt', 'ʃf'],
      maxOnsetCluster: 2,
      maxCodaCluster: 2,
      forbiddenPatterns: [],
    },
    GeneratorOptions: { hyphenateSyllables: false, allowDuplicates: true },
    StressPattern: 'Final',
    PhonologyRules: [
      { Name: 'Word-Final Aspirate Merge (pʰ -> p / __#)', Target: 'pʰ', Replacement: 'p', PrevPhone: null, NextPhone: '#', Condition: '', Enabled: true },
      { Name: 'Glottal Stop Deletion Word-Initially (ʔ -> ∅ / #__)', Target: 'ʔ', Replacement: '∅', PrevPhone: '#', NextPhone: null, Condition: '', Enabled: true },
    ],
    DiachronicRules: [
      { Name: 'Bohairic Stop Aspiration (*p -> pʰ / #__)', Era: 'Bohairic Dialect', Target: 'p', Replacement: 'pʰ', PrevPhone: '#', Enabled: true },
      { Name: 'Palatal Stop Affrication (*c -> tʃ)', Era: 'Late Coptic', Target: 'c', Replacement: 'tʃ', Enabled: true },
      { Name: 'Sahidic Open-Mid Rounding (*a -> o)', Era: 'Old Coptic', Target: 'a', Replacement: 'o', Enabled: true },
    ],
    Lexemes: [
      { Lemma: 'pi', Pos: 'DET', UR: 'p i', Gloss: 'the (masc sg)', Spelling: 'ⲡⲓ', SemanticTags: ['det:def'] },
      { Lemma: 'ti', Pos: 'DET', UR: 't i', Gloss: 'the (fem sg)', Spelling: 'ⲧⲓ', SemanticTags: ['det:def'] },
      { Lemma: 'ou', Pos: 'DET', UR: 'u', Gloss: 'a / an (indef)', Spelling: 'ⲟⲩ', SemanticTags: ['det:indef'] },
      { Lemma: 'rome', Pos: 'N', UR: 'r oː m i', Gloss: 'person / man', Etymology: 'Middle Egyptian rmt', Spelling: 'ⲣⲱⲙⲓ', ProtoUR: 'r e m e c', SemanticTags: ['animate', 'human'] },
      { Lemma: 'ouhor', Pos: 'N', UR: 'u h oː r', Gloss: 'dog', Etymology: 'Middle Egyptian wḥr', Spelling: 'ⲟⲩϩⲱⲣ', SemanticTags: ['animate', 'animal'] },
      { Lemma: 'emou', Pos: 'N', UR: 'e m u', Gloss: 'cat', Spelling: 'ⲉⲙⲟⲩ', SemanticTags: ['animate', 'animal'] },
      { Lemma: 'mou', Pos: 'N', UR: 'm oː u', Gloss: 'water', Etymology: 'Middle Egyptian mw', Spelling: 'ⲙⲱⲟⲩ', ProtoUR: 'm uː', SemanticTags: ['liquid', 'mass'] },
      { Lemma: 'krom', Pos: 'N', UR: 'k r oː m', Gloss: 'fire', Spelling: 'ⲕⲣⲱⲙ', SemanticTags: ['fire', 'concrete'] },
      { Lemma: 'ei', Pos: 'N', UR: 'eː i', Gloss: 'house / home', Spelling: 'ⲏⲓ', SemanticTags: ['place', 'concrete'] },
      { Lemma: 'jome', Pos: 'N', UR: 'tʃ oː m e', Gloss: 'book / scroll', Spelling: 'ϫⲱⲱⲙⲉ', SemanticTags: ['concrete'] },
      { Lemma: 're', Pos: 'N', UR: 'r eː', Gloss: 'sun', Etymology: 'Middle Egyptian rꜥ', Spelling: 'ⲣⲏ', SemanticTags: ['time'] },
      { Lemma: 'iot', Pos: 'N', UR: 'i oː t', Gloss: 'father', Etymology: 'Middle Egyptian jt', Spelling: 'ⲓⲱⲧ', SemanticTags: ['animate', 'human'] },
      { Lemma: 'maau', Pos: 'N', UR: 'm a u', Gloss: 'mother', Etymology: 'Middle Egyptian mwt', Spelling: 'ⲙⲁⲁⲩ', SemanticTags: ['animate', 'human'] },
      { Lemma: 'nau', Pos: 'V', UR: 'n a u', Gloss: 'see / look', Spelling: 'ⲛⲁⲩ' },
      { Lemma: 'sotm', Pos: 'V', UR: 's oː t ə m', Gloss: 'hear / obey', Etymology: 'Middle Egyptian sḏm', Spelling: 'ⲥⲱⲧⲙ', ProtoUR: 's e ɟ e m' },
      { Lemma: 'jo', Pos: 'V', UR: 'tʃ oː', Gloss: 'speak / say', Etymology: 'Middle Egyptian ḏd', Spelling: 'ϫⲱ' },
      { Lemma: 'iri', Pos: 'V', UR: 'i r i', Gloss: 'make / do', Etymology: 'Middle Egyptian jri', Spelling: 'ⲓⲣⲓ' },
      { Lemma: 'ti_verb', Pos: 'V', UR: 't i', Gloss: 'give', Etymology: 'Middle Egyptian rdi', Spelling: 'ϯ' },
      { Lemma: 'ouom', Pos: 'V', UR: 'u oː m', Gloss: 'eat', Etymology: 'Middle Egyptian wnm', Spelling: 'ⲟⲩⲱⲙ' },
      { Lemma: 'nanouf', Pos: 'ADJ', UR: 'n a n u f', Gloss: 'good', Spelling: 'ⲛⲁⲛⲟⲩϥ' },
      { Lemma: 'noc', Pos: 'ADJ', UR: 'n o c', Gloss: 'great / big', Spelling: 'ⲛⲟϭ' },
      { Lemma: 'kouji', Pos: 'ADJ', UR: 'k u tʃ i', Gloss: 'small / little', Spelling: 'ⲕⲟⲩϫⲓ' },
      { Lemma: 'khen', Pos: 'PREP', UR: 'x e n', Gloss: 'in / within', Spelling: 'ϧⲉⲛ' },
      { Lemma: 'mn', Pos: 'CONJ', UR: 'm ə n', Gloss: 'and / with', Spelling: 'ⲙⲛ' },
      { Lemma: 'an', Pos: 'NEG', UR: 'a n', Gloss: 'not', Spelling: 'ⲁⲛ' },
      { Lemma: 'anok', Pos: 'PRON', UR: 'a n o k', Gloss: 'I (1sg)', Etymology: 'Middle Egyptian jnk', Spelling: 'ⲁⲛⲟⲕ', SemanticTags: ['pron:1sg', 'animate', 'human'] },
      { Lemma: 'ntok', Pos: 'PRON', UR: 'n ə t o k', Gloss: 'you (2sgm)', Etymology: 'Middle Egyptian ntk', Spelling: 'ⲛⲧⲟⲕ', SemanticTags: ['pron:2sg', 'animate', 'human'] },
      // Coptic Numerals
      { Lemma: 'ouai', Pos: 'NUM', UR: 'u a j', Gloss: 'one (1)', Spelling: 'ⲟⲩⲁⲓ', SemanticTags: ['num:1'] },
      { Lemma: 'snau', Pos: 'NUM', UR: 's n a u', Gloss: 'two (2)', Spelling: 'ⲥⲛⲁⲩ', SemanticTags: ['num:2'] },
      { Lemma: 'shomt', Pos: 'NUM', UR: 'ʃ o m t', Gloss: 'three (3)', Spelling: 'ϣⲟⲙⲧ', SemanticTags: ['num:3'] },
      { Lemma: 'ftoou', Pos: 'NUM', UR: 'f t o u', Gloss: 'four (4)', Spelling: 'ϥⲧⲟⲟⲩ', SemanticTags: ['num:4'] },
      { Lemma: 'tiou', Pos: 'NUM', UR: 't i u', Gloss: 'five (5)', Spelling: 'ϯⲟⲩ', SemanticTags: ['num:5'] },
      { Lemma: 'soou', Pos: 'NUM', UR: 's oː u', Gloss: 'six (6)', Spelling: 'ⲥⲟⲟⲩ', SemanticTags: ['num:6'] },
      { Lemma: 'shashf', Pos: 'NUM', UR: 'ʃ a ʃ f', Gloss: 'seven (7)', Spelling: 'ϣⲁϣϥ', SemanticTags: ['num:7'] },
      { Lemma: 'shmoun', Pos: 'NUM', UR: 'ʃ m u n', Gloss: 'eight (8)', Spelling: 'ϣⲙⲟⲩⲛ', SemanticTags: ['num:8'] },
      { Lemma: 'psis', Pos: 'NUM', UR: 'p s i s', Gloss: 'nine (9)', Spelling: 'ⲯⲓⲥ', SemanticTags: ['num:9'] },
      { Lemma: 'met', Pos: 'NUM', UR: 'm eː t', Gloss: 'ten (10)', Spelling: 'ⲙⲏⲧ', SemanticTags: ['num:10'] },
      { Lemma: 'she', Pos: 'NUM', UR: 'ʃ e', Gloss: 'one hundred (100)', Spelling: 'ϣⲉ', SemanticTags: ['num:100'] },
    ],
    Affixes: [
      { Name: 'Plural -u', Pos: 'N', FeatureName: 'Number', FeatureValue: 'Pl', Affix: '-u', IsPrefix: false, Enabled: true },
      { Name: 'Perfect Past a-', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Past', Affix: 'a-', IsPrefix: true, Enabled: true },
      { Name: 'Future na-', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Fut', Affix: 'n a-', IsPrefix: true, Enabled: true },
      { Name: '1sg ti-', Pos: 'V', FeatureName: 'Agreement', FeatureValue: '1sg', Affix: 't i-', IsPrefix: true, Enabled: true },
      { Name: '3sg f-', Pos: 'V', FeatureName: 'Agreement', FeatureValue: '3sg', Affix: 'f-', IsPrefix: true, Enabled: true },
    ],
    WordOrder: 'SVO',
    ClauseTemplate: 'Transitive',
    SyntaxConfig: {
      ...DEFAULT_SYNTAX_CONFIG,
      alignment: 'NomAcc',
      adjectiveOrder: 'AfterNoun',
      determinerOrder: 'BeforeNoun',
      adpositionType: 'Preposition',
      proDrop: false,
      allowPassive: true,
      allowEmbeddedClauses: true,
      allowRelativeClauses: true,
    },
    NumeralConfig: {
      base: 10,
      subBase: 0,
      order: 'BigToSmall',
      additiveLinker: '',
      multiplierLinker: '',
      ordinalPrefix: 'm a h-',
      ordinalSuffix: '',
      classifier: '',
    },
    OrthographyRules: [
      { Phone: 'pʰ', Grapheme: 'ph', Enabled: true },
      { Phone: 'tʰ', Grapheme: 'th', Enabled: true },
      { Phone: 'kʰ', Grapheme: 'kh', Enabled: true },
      { Phone: 'tʃ', Grapheme: 'j', Enabled: true },
      { Phone: 'ʔ', Grapheme: "'", Enabled: true },
      { Phone: 'ʃ', Grapheme: 'sh', Enabled: true },
      { Phone: 'x', Grapheme: 'kh', Enabled: true },
      { Phone: 'eː', Grapheme: 'ē', Enabled: true },
      { Phone: 'oː', Grapheme: 'ō', Enabled: true },
      { Phone: 'ə', Grapheme: 'e', Enabled: true },
      { Phone: 'j', Grapheme: 'i', Enabled: true },
    ],
    OrthographyExceptions: [],
    Capitalization: 'None',
    WritingSystem: createLanguageWritingSystem('coptic'),
    Pipeline: {
      syntaxGeneratorId: 'phrase-structure-syntax',
      morphologyRealizerId: 'standard-morphology',
      orthographyRendererId: 'standard-orthography',
      enabledPhonoPluginRules: [],
    },
  };
}

export function createNavajoPresetProjectState(): LanguageProjectState {
  const consonants = [
    'p', 't', 'tʰ', 'tʼ', 'k', 'kʰ', 'kʼ', 'kʷ', 'ʔ',
    'ts', 'tsʰ', 'tsʼ', 'tʃ', 'tʃʰ', 'tʃʼ', 'tɬ', 'tɬʰ', 'tɬʼ',
    's', 'z', 'ʃ', 'ʒ', 'ɬ', 'l', 'x', 'ɣ', 'h', 'm', 'n', 'j', 'w',
  ];
  const vowels = ['a', 'aː', 'ã', 'ãː', 'e', 'eː', 'ẽ', 'ẽː', 'i', 'iː', 'ĩ', 'ĩː', 'o', 'oː', 'õ', 'õː'];
  const phonemes: Phoneme[] = [
    ...consonants.map((c) => createPhoneme(c, 'C', { weight: c === 'p' ? 1 : 2 })),
    ...vowels.map((v) => createPhoneme(v, 'V')),
  ];
  return {
    SchemaVersion: 2,
    Name: 'Navajo (Diné Bizaad)',
    Phonemes: phonemes,
    Consonants: consonants,
    Vowels: vowels,
    SyllableTemplates: [
      { pattern: 'CV', weight: 5 },
      { pattern: 'CVC', weight: 4 },
      { pattern: 'V', weight: 1 },
    ],
    Phonotactics: {
      allowedOnsets: [...consonants],
      allowedCodas: ['ʔ', 't', 'k', 's', 'z', 'ʃ', 'ʒ', 'ɬ', 'l', 'x', 'ɣ', 'h', 'n', 'm'],
      maxOnsetCluster: 1,
      maxCodaCluster: 1,
      forbiddenPatterns: [],
    },
    GeneratorOptions: { hyphenateSyllables: false, allowDuplicates: true },
    StressPattern: 'Final',
    PhonologyRules: [
      { Name: 'Anterior-to-Postalveolar Sibilant Harmony (s -> ʃ / __ʃ)', Target: 's', Replacement: 'ʃ', PrevPhone: null, NextPhone: 'ʃ', Condition: '', Enabled: true },
      { Name: 'Postalveolar-to-Alveolar Sibilant Harmony (ʃ -> s / __s)', Target: 'ʃ', Replacement: 's', PrevPhone: null, NextPhone: 's', Condition: '', Enabled: true },
      { Name: 'Velar Spirantization (k -> x / V__V)', Target: 'k', Replacement: 'x', PrevPhone: 'V', NextPhone: 'V', Condition: '', Enabled: true },
    ],
    DiachronicRules: [
      { Name: 'Proto-Athabaskan Lateral Merge (*θ -> s)', Era: 'Proto-Apachean', Target: 'θ', Replacement: 's', Enabled: true },
      { Name: 'Nasal Vowel Genesis (*a -> ã / __n#)', Era: 'Navajo Innovation', Target: 'a', Replacement: 'ã', NextPhone: 'n', Enabled: true },
      { Name: 'Intervocalic Dorsal Spirantization (*g -> ɣ / V__V)', Era: 'Early Navajo', Target: 'g', Replacement: 'ɣ', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
    ],
    Lexemes: [
      { Lemma: 'dii', Pos: 'DET', UR: 't iː', Gloss: 'this (proximal)', Spelling: 'díí', SemanticTags: ['det:def'] },
      { Lemma: 'ei', Pos: 'DET', UR: 'eː i', Gloss: 'that (distal)', Spelling: 'éí', SemanticTags: ['det:def'] },
      { Lemma: 'dine', Pos: 'N', UR: 't i n é', Gloss: 'person / Navajo', Spelling: 'diné', SemanticTags: ['animate', 'human'] },
      { Lemma: 'ashkii', Pos: 'N', UR: 'ʔ a ʃ kʰ iː', Gloss: 'boy', Spelling: 'ashkii', SemanticTags: ['animate', 'human'] },
      { Lemma: 'leechaaii', Pos: 'N', UR: 'ɬ éː tʃʰ ãː ʔ í', Gloss: 'dog', Spelling: 'łééchąąʼí', SemanticTags: ['animate', 'animal'] },
      { Lemma: 'mosi', Pos: 'N', UR: 'm ó s í', Gloss: 'cat', Spelling: 'mósí', SemanticTags: ['animate', 'animal'] },
      { Lemma: 'shash', Pos: 'N', UR: 'ʃ a ʃ', Gloss: 'bear', Spelling: 'shash', SemanticTags: ['animate', 'animal'] },
      { Lemma: 'liii', Pos: 'N', UR: 'ɬ ĩ́ː ʔ', Gloss: 'horse', Spelling: 'łį́į́ʼ', SemanticTags: ['animate', 'animal'] },
      { Lemma: 'to', Pos: 'N', UR: 'tʰ ó', Gloss: 'water', Spelling: 'tó', SemanticTags: ['liquid', 'mass'] },
      { Lemma: 'ko', Pos: 'N', UR: 'kʰ õ ʔ', Gloss: 'fire', Spelling: 'kǫʼ', SemanticTags: ['fire', 'concrete'] },
      { Lemma: 'hooghan', Pos: 'N', UR: 'h oː ɣ a n', Gloss: 'hogan / house', Spelling: 'hooghan', SemanticTags: ['place', 'concrete'] },
      { Lemma: 'naaltsoos', Pos: 'N', UR: 'n aː l tsʰ oː s', Gloss: 'book / paper', Spelling: 'naaltsoos', SemanticTags: ['concrete'] },
      { Lemma: 'johonaaei', Pos: 'N', UR: 'tʃ ó h o n aː ʔ éː i', Gloss: 'sun', Spelling: 'jóhonaaʼéí', SemanticTags: ['time'] },
      { Lemma: 'azhee', Pos: 'N', UR: 'ʔ a ʒ é ʔ é', Gloss: 'father', Spelling: 'azhéʼé', SemanticTags: ['animate', 'human'] },
      { Lemma: 'ama', Pos: 'N', UR: 'ʔ a m á', Gloss: 'mother', Spelling: 'amá', SemanticTags: ['animate', 'human'] },
      { Lemma: 'yiyiiltsa', Pos: 'V', UR: 'j i j iː ɬ tsʰ ã́', Gloss: 'see / spot', Spelling: 'yiyiiłtsą́', Irregulars: { 'Tense=Past': 'j iː ɬ tsʰ ã́' } },
      { Lemma: 'yiya', Pos: 'V', UR: 'j i j ã́', Gloss: 'eat', Spelling: 'yiyą́', Irregulars: { 'Tense=Past': 'ʔ a j íː j ã́ ʔ' } },
      { Lemma: 'yidiitsaa', Pos: 'V', UR: 'j i t iː tsʼ a ʔ', Gloss: 'hear', Spelling: 'yidiitsʼaʼ' },
      { Lemma: 'yeenil', Pos: 'V', UR: 'j eː ʔ n i ɬ', Gloss: 'give (plural objects)', Spelling: 'yeeʼnił' },
      { Lemma: 'yaateeh', Pos: 'ADJ', UR: 'j á ʔ á tʼ éː h', Gloss: 'good / well', Spelling: 'yáʼátʼééh' },
      { Lemma: 'nitsaaz', Pos: 'ADJ', UR: 'n i tsʰ aː z', Gloss: 'big / large', Spelling: 'nitsaaz' },
      { Lemma: 'yazhi', Pos: 'ADJ', UR: 'j á ʒ í', Gloss: 'small / little', Spelling: 'yázhí' },
      { Lemma: 'di', Pos: 'PREP', UR: 't i', Gloss: 'at / in', Spelling: 'di' },
      { Lemma: 'doo_conj', Pos: 'CONJ', UR: 't óː', Gloss: 'and', Spelling: 'dóó' },
      { Lemma: 'doo_neg', Pos: 'NEG', UR: 't oː', Gloss: 'not', Spelling: 'doo' },
      { Lemma: 'shi', Pos: 'PRON', UR: 'ʃ í', Gloss: 'I / me (1sg)', Spelling: 'shí', SemanticTags: ['pron:1sg', 'animate', 'human'] },
      { Lemma: 'ni', Pos: 'PRON', UR: 'n i', Gloss: 'you (2sg)', Spelling: 'ni', SemanticTags: ['pron:2sg', 'animate', 'human'] },
      // Navajo Decimal Numerals
      { Lemma: 'laai', Pos: 'NUM', UR: 'ɬ á ʔ í', Gloss: 'one (1)', Spelling: 'łáʼí', SemanticTags: ['num:1'] },
      { Lemma: 'naaki', Pos: 'NUM', UR: 'n aː kʰ i', Gloss: 'two (2)', Spelling: 'naaki', SemanticTags: ['num:2'] },
      { Lemma: 'taa', Pos: 'NUM', UR: 'tʰ áː ʔ', Gloss: 'three (3)', Spelling: 'tááʼ', SemanticTags: ['num:3'] },
      { Lemma: 'dii_num', Pos: 'NUM', UR: 't ĩ́ː ʔ', Gloss: 'four (4)', Spelling: 'dį́į́ʼ', SemanticTags: ['num:4'] },
      { Lemma: 'ashdla', Pos: 'NUM', UR: 'ʔ a ʃ tɬʼ a ʔ', Gloss: 'five (5)', Spelling: 'ashdlaʼ', SemanticTags: ['num:5'] },
      { Lemma: 'hastaah', Pos: 'NUM', UR: 'h a s tʰ ã́ː', Gloss: 'six (6)', Spelling: 'hastą́ą́', SemanticTags: ['num:6'] },
      { Lemma: 'tsostsʼid', Pos: 'NUM', UR: 'tsʰ o s tsʼ i t', Gloss: 'seven (7)', Spelling: 'tsostsʼid', SemanticTags: ['num:7'] },
      { Lemma: 'tseebii', Pos: 'NUM', UR: 'tsʰ eː p iː', Gloss: 'eight (8)', Spelling: 'tseebíí', SemanticTags: ['num:8'] },
      { Lemma: 'nahastʼei', Pos: 'NUM', UR: 'n á h á s tʼ é i', Gloss: 'nine (9)', Spelling: 'náhástʼéí', SemanticTags: ['num:9'] },
      { Lemma: 'neeznáá', Pos: 'NUM', UR: 'n eː z n áː', Gloss: 'ten (10)', Spelling: 'neeznáá', SemanticTags: ['num:10'] },
      { Lemma: 'neeznaadiin', Pos: 'NUM', UR: 'n eː z n aː t iː n', Gloss: 'one hundred (100)', Spelling: 'neeznádiin', SemanticTags: ['num:100'] },
    ],
    Affixes: [
      { Name: '1sg Subject sh-', Pos: 'V', FeatureName: 'Agreement', FeatureValue: '1sg', Affix: 'ʃ i-', IsPrefix: true, Enabled: true },
      { Name: '2sg Subject ni-', Pos: 'V', FeatureName: 'Agreement', FeatureValue: '2sg', Affix: 'n i-', IsPrefix: true, Enabled: true },
      { Name: '3sg Direct yi-', Pos: 'V', FeatureName: 'Agreement', FeatureValue: '3sg', Affix: 'j i-', IsPrefix: true, Enabled: true },
      { Name: 'Distributive Plural da-', Pos: 'V', FeatureName: 'Number', FeatureValue: 'Pl', Affix: 't a-', IsPrefix: true, Enabled: true },
      { Name: 'Perfective / Past íí-', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Past', Affix: 'íː-', IsPrefix: true, Enabled: true },
      { Name: 'Future doo-', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Fut', Affix: 't oː-', IsPrefix: true, Enabled: true },
    ],
    WordOrder: 'SOV',
    ClauseTemplate: 'Transitive',
    SyntaxConfig: {
      ...DEFAULT_SYNTAX_CONFIG,
      alignment: 'NomAcc',
      adjectiveOrder: 'AfterNoun',
      determinerOrder: 'BeforeNoun',
      adpositionType: 'Postposition',
      proDrop: true,
      polypersonalAgreement: true,
      allowNounIncorporation: true,
      allowPassive: false,
      allowEmbeddedClauses: true,
      allowRelativeClauses: true,
    },
    NumeralConfig: {
      base: 10,
      subBase: 0,
      order: 'BigToSmall',
      additiveLinker: 'dóó baʼąą',
      multiplierLinker: '',
      ordinalPrefix: '',
      ordinalSuffix: '-d i',
      classifier: '',
    },
    OrthographyRules: [
      { Phone: 'tɬʰ', Grapheme: 'tł', Enabled: true },
      { Phone: 'tɬʼ', Grapheme: 'tłʼ', Enabled: true },
      { Phone: 'tɬ', Grapheme: 'tł', Enabled: true },
      { Phone: 'tʃʰ', Grapheme: 'ch', Enabled: true },
      { Phone: 'tʃʼ', Grapheme: 'chʼ', Enabled: true },
      { Phone: 'tʃ', Grapheme: 'j', Enabled: true },
      { Phone: 'tsʰ', Grapheme: 'ts', Enabled: true },
      { Phone: 'tsʼ', Grapheme: 'tsʼ', Enabled: true },
      { Phone: 'ts', Grapheme: 'dz', Enabled: true },
      { Phone: 'kʰ', Grapheme: 'k', Enabled: true },
      { Phone: 'tʰ', Grapheme: 't', Enabled: true },
      { Phone: 'kʼ', Grapheme: 'kʼ', Enabled: true },
      { Phone: 'tʼ', Grapheme: 'tʼ', Enabled: true },
      { Phone: 'kʷ', Grapheme: 'kw', Enabled: true },
      { Phone: 'p', Grapheme: 'b', Enabled: true },
      { Phone: 't', Grapheme: 'd', Enabled: true },
      { Phone: 'k', Grapheme: 'g', Enabled: true },
      { Phone: 'ʔ', Grapheme: 'ʼ', Enabled: true },
      { Phone: 'ɬ', Grapheme: 'ł', Enabled: true },
      { Phone: 'ʃ', Grapheme: 'sh', Enabled: true },
      { Phone: 'ʒ', Grapheme: 'zh', Enabled: true },
      { Phone: 'ɣ', Grapheme: 'gh', Enabled: true },
      { Phone: 'j', Grapheme: 'y', Enabled: true },
      { Phone: 'aː', Grapheme: 'aa', Enabled: true },
      { Phone: 'eː', Grapheme: 'ee', Enabled: true },
      { Phone: 'iː', Grapheme: 'ii', Enabled: true },
      { Phone: 'oː', Grapheme: 'oo', Enabled: true },
      { Phone: 'ã', Grapheme: 'ą', Enabled: true },
      { Phone: 'ãː', Grapheme: 'ąą', Enabled: true },
      { Phone: 'ẽ', Grapheme: 'ę', Enabled: true },
      { Phone: 'ẽː', Grapheme: 'ęę', Enabled: true },
      { Phone: 'ĩ', Grapheme: 'į', Enabled: true },
      { Phone: 'ĩː', Grapheme: 'įį', Enabled: true },
      { Phone: 'õ', Grapheme: 'ǫ', Enabled: true },
      { Phone: 'õː', Grapheme: 'ǫǫ', Enabled: true },
    ],
    OrthographyExceptions: [],
    Capitalization: 'None',
    WritingSystem: createLanguageWritingSystem('navajo'),
    Pipeline: {
      syntaxGeneratorId: 'phrase-structure-syntax',
      morphologyRealizerId: 'standard-morphology',
      orthographyRendererId: 'standard-orthography',
      enabledPhonoPluginRules: [],
    },
  };
}

export interface LanguagePresetInfo {
  id: string;
  name: string;
  description: string;
  create: () => LanguageProjectState;
}

export const TOP_10_LANGUAGE_PRESETS: readonly LanguagePresetInfo[] = [
  { id: 'english', name: 'General American English', description: 'Germanic / Fusional-Analytic, SVO', create: createEnglishPresetProjectState },
  { id: 'spanish', name: 'Spanish (Español)', description: 'Romance / Fusional, SVO, rich verbal inflection', create: createSpanishPresetProjectState },
  { id: 'german', name: 'Standard German (Deutsch)', description: 'Germanic / Agglutinative-Fusional, V2/SOV', create: createGermanPresetProjectState },
  { id: 'mandarin', name: 'Mandarin Chinese (普通话)', description: 'Sinitic / Analytic-Tone, SVO, tone sandhi', create: createMandarinPresetProjectState },
  { id: 'arabic', name: 'Arabic (MSA - العربية)', description: 'Afroasiatic / Root-and-Pattern, VSO/SVO', create: createArabicPresetProjectState },
  { id: 'japanese', name: 'Japanese (日本語)', description: 'Japonic / Agglutinative, SOV, postpositions', create: createJapanesePresetProjectState },
  { id: 'turkish', name: 'Turkish (Türkçe)', description: 'Turkic / Agglutinative, SOV, vowel harmony', create: createTurkishPresetProjectState },
  { id: 'swahili', name: 'Swahili (Kiswahili)', description: 'Niger-Congo / Noun Class System, SVO', create: createSwahiliPresetProjectState },
  { id: 'russian', name: 'Russian (Русский)', description: 'Slavic / Fusional, SVO, 6 cases & 3 genders', create: createRussianPresetProjectState },
  { id: 'indonesian', name: 'Indonesian (Bahasa Indonesia)', description: 'Austronesian / Agglutinative-Isolating, SVO', create: createIndonesianPresetProjectState },
  { id: 'sumerian', name: 'Ancient Sumerian (Eme-ĝir)', description: 'Isolate / Agglutinative Erg-Abs, SOV, Base-60 & Cuneiform', create: createSumerianPresetProjectState },
  { id: 'latin', name: 'Classical Latin (Lingua Latina)', description: 'Italic / Fusional, SOV, 5 Cases & Romance Evolution', create: createLatinPresetProjectState },
  { id: 'old-english', name: 'Old English (Englisc / Anglo-Saxon)', description: 'Germanic / Fusional V2, Insular Script & Anglo-Saxon Umlaut', create: createOldEnglishPresetProjectState },
  { id: 'ancient-greek', name: 'Ancient Greek (Ἑλληνική - Classical Attic)', description: 'Hellenic / Fusional, SOV, Pitch Accent & Grassmann Sound Laws', create: createAncientGreekPresetProjectState },
  { id: 'proto-indo-european', name: 'Proto-Indo-European (*h₁n̥dʰo-wéǵʰos)', description: 'Reconstructed Parent / Ablaut Roots, Grimm & Greek Shift Sandbox', create: createProtoIndoEuropeanPresetProjectState },
  { id: 'korean', name: 'Korean (한국어)', description: 'Koreanic / Agglutinative, SOV, Hangul Syllable Blocks & 3-Way Laryngeal Contrasts', create: createKoreanPresetProjectState },
  { id: 'welsh', name: 'Welsh (Cymraeg)', description: 'Celtic / VSO, Consonant Mutations, Vigesimal Numerals & Coelbren Script', create: createWelshPresetProjectState },
  { id: 'aramaic', name: 'Imperial & Syriac Aramaic (ܐܪܡܝܐ)', description: 'Semitic / Root-and-Pattern, VSO, Begadkefat Spirantization & Estrangelo Abjad', create: createAramaicPresetProjectState },
  { id: 'cherokee', name: 'Cherokee (ᏣᎳᎩ / Tsalagi)', description: 'Iroquoian / Polysynthetic Noun Incorporation, SOV & Sequoyah Syllabary', create: createCherokeePresetProjectState },
  { id: 'mongolian', name: 'Mongolian (Монгол / ᠮᠣᠩᠭᠣᠯ)', description: 'Mongolic / Agglutinative SOV, Vowel Harmony & Traditional Vertical Script', create: createMongolianPresetProjectState },
  { id: 'egyptian', name: 'Middle Egyptian (𓂋𓈖 𓆎𓅓𓏏𓊖)', description: 'Afroasiatic / VSO, Root-and-Pattern Morphology & Egyptian Hieroglyphs', create: createEgyptianPresetProjectState },
  { id: 'coptic', name: 'Coptic Egyptian (ⲙⲉⲧⲣⲉⲙⲛ̀ⲭⲏⲙⲓ)', description: 'Afroasiatic / SVO, Prefixal Tense-Aspect & Coptic Alphabet', create: createCopticPresetProjectState },
  { id: 'navajo', name: 'Navajo (Diné Bizaad)', description: 'Athabaskan / Polysynthetic SOV, Ejectives, Nasal & Tone Vowels, Sibilant Harmony', create: createNavajoPresetProjectState },
];

export function normalizeLoadedProjectState(raw: Partial<LanguageProjectState>): LanguageProjectState {
  const defaults = createDefaultProjectState();
  const consonants = Array.isArray(raw.Consonants) ? raw.Consonants : defaults.Consonants;
  const vowels = Array.isArray(raw.Vowels) ? raw.Vowels : defaults.Vowels;

  const phonemes: Phoneme[] =
    Array.isArray(raw.Phonemes) && raw.Phonemes.length > 0
      ? raw.Phonemes.map((p) =>
          createPhoneme(p.symbol, p.type, {
            weight: p.weight,
            allowOnset: p.allowOnset,
            allowCoda: p.allowCoda,
            features: p.features,
          })
        )
      : [
          ...consonants.map((c) => createPhoneme(c, 'C')),
          ...vowels.map((v) => createPhoneme(v, 'V')),
        ];

  return {
    ...defaults,
    ...raw,
    SchemaVersion: 2,
    Phonemes: phonemes,
    Consonants: phonemes.filter((p) => p.type === 'C').map((p) => p.symbol),
    Vowels: phonemes.filter((p) => p.type === 'V').map((p) => p.symbol),
    SyllableTemplates: Array.isArray(raw.SyllableTemplates)
      ? raw.SyllableTemplates
      : defaults.SyllableTemplates,
    Phonotactics: raw.Phonotactics ? { ...defaults.Phonotactics, ...raw.Phonotactics } : defaults.Phonotactics,
    GeneratorOptions: raw.GeneratorOptions
      ? { ...defaults.GeneratorOptions, ...raw.GeneratorOptions }
      : defaults.GeneratorOptions,
    StressPattern: raw.StressPattern ?? defaults.StressPattern,
    PhonologyRules: Array.isArray(raw.PhonologyRules) ? raw.PhonologyRules : defaults.PhonologyRules,
    DiachronicRules: Array.isArray(raw.DiachronicRules) ? raw.DiachronicRules : [],
    Lexemes: Array.isArray(raw.Lexemes) ? raw.Lexemes : defaults.Lexemes,
    Affixes: Array.isArray(raw.Affixes) ? raw.Affixes : defaults.Affixes,
    OrthographyRules: Array.isArray(raw.OrthographyRules) ? raw.OrthographyRules : defaults.OrthographyRules,
    OrthographyExceptions: Array.isArray(raw.OrthographyExceptions)
      ? raw.OrthographyExceptions
      : defaults.OrthographyExceptions,
    WritingSystem: raw.WritingSystem
      ? { ...defaults.WritingSystem, ...raw.WritingSystem }
      : defaults.WritingSystem,
    SyntaxConfig: normalizeSyntaxConfig(raw.SyntaxConfig),
    NumeralConfig: normalizeNumeralConfig(raw.NumeralConfig),
    Pipeline: raw.Pipeline
      ? { ...defaults.Pipeline, ...raw.Pipeline }
      : defaults.Pipeline,
  };
}

export function normalizeNumeralConfig(raw?: Partial<NumeralConfig>): NumeralConfig {
  const rawBase = typeof raw?.base === 'number' && Number.isFinite(raw.base) ? Math.trunc(raw.base) : 10;
  const base = Math.max(2, Math.min(100, rawBase));
  const rawSub = typeof raw?.subBase === 'number' && Number.isFinite(raw.subBase) ? Math.trunc(raw.subBase) : 0;
  const subBase = rawSub >= 2 && rawSub < base ? rawSub : 0;
  return {
    base,
    subBase,
    order: raw?.order === 'SmallToBig' ? 'SmallToBig' : 'BigToSmall',
    additiveLinker: raw?.additiveLinker ?? '',
    multiplierLinker: raw?.multiplierLinker ?? '',
    ordinalPrefix: raw?.ordinalPrefix ?? '',
    ordinalSuffix: raw?.ordinalSuffix ?? '-th',
    classifier: raw?.classifier ?? '',
  };
}

export function buildEngineFromState(state: LanguageProjectState): LangEngine {
  const tactics = new Phonotactics(state.Phonotactics);
  const pipeline = state.Pipeline ?? DEFAULT_PIPELINE_SELECTION;
  const syntaxConfig = normalizeSyntaxConfig(state.SyntaxConfig);
  const activePluginRules = getAllPluginPhonoRules().filter((r) =>
    pipeline.enabledPhonoPluginRules.includes(r.id)
  );

  const phonology = new Phonology(
    state.Phonemes,
    tactics,
    state.PhonologyRules.map((r) => ({
      name: r.Name,
      target: r.Target,
      replacement: r.Replacement,
      prevPhone: r.PrevPhone ?? null,
      nextPhone: r.NextPhone ?? null,
      condition: r.Condition ?? '',
      enabled: r.Enabled,
    })),
    state.StressPattern ?? 'None',
    activePluginRules
  );

  const lexicon = new InMemoryLexicon(
    state.Lexemes.map((l) => ({
      lemma: l.Lemma,
      pos: l.Pos,
      rootPhones: { UR: l.UR },
      gloss: l.Gloss,
      etymology: l.Etymology,
      lexClass: l.LexClass,
      spelling: l.Spelling,
      irregulars: l.Irregulars,
      semanticTags: l.SemanticTags,
      protoUr: l.ProtoUR,
    }))
  );

  const morphMod =
    BUILTIN_MORPHOLOGY_MODULES.find((m) => m.id === pipeline.morphologyRealizerId) ??
    BUILTIN_MORPHOLOGY_MODULES[0];
  const morphology = morphMod.create(
    lexicon,
    state.Affixes.map((a) => ({
      name: a.Name,
      pos: a.Pos,
      featureName: a.FeatureName,
      featureValue: a.FeatureValue,
      affix: a.Affix,
      isPrefix: a.IsPrefix,
      affixType: a.AffixType,
      condition: a.Condition ?? '',
      enabled: a.Enabled,
    })),
    state.Phonemes
  );

  const syntaxMod =
    BUILTIN_SYNTAX_MODULES.find((m) => m.id === pipeline.syntaxGeneratorId) ??
    BUILTIN_SYNTAX_MODULES[0];
  const syntax = syntaxMod.create(lexicon, state.WordOrder, state.ClauseTemplate, syntaxConfig);

  const orthModules = getAllOrthographyModules();
  const orthMod =
    orthModules.find((m) => m.id.toLowerCase() === pipeline.orthographyRendererId.toLowerCase()) ??
    orthModules[0];
  const orthography = orthMod.create(
    state.OrthographyRules.map((r) => ({
      phone: r.Phone,
      grapheme: r.Grapheme,
      prevContext: r.PrevContext ?? null,
      nextContext: r.NextContext ?? null,
      enabled: r.Enabled,
    })),
    state.OrthographyExceptions.map((e) => ({
      input: e.Input,
      output: e.Output,
    })),
    state.Capitalization
  );

  return new LangEngine(phonology, morphology, syntax, orthography);
}

export function formatSyntaxTree(node: SyntaxNode, depth = 0, parenthesesRole = false): string {
  const indent = '  '.repeat(depth);
  const role = node.features.items.find((f) => f.name === 'Role')?.value;
  const extras = node.features.items
    .filter((f) => f.name !== 'Role')
    .map((f) => `${f.name}=${f.value}`)
    .join(', ');
  let header: string;
  if (!role) {
    header = `${node.pos}:${node.lemmaId}`;
  } else if (parenthesesRole) {
    header = `${node.pos}:${node.lemmaId} (${role})`;
  } else {
    header = `${node.pos}:${node.lemmaId} [${role}]`;
  }
  if (extras) {
    header += ` {${extras}}`;
  }

  const lines = [indent + header, ...node.children.map((c) => formatSyntaxTree(c, depth + 1, parenthesesRole))];
  return lines.join('\n');
}

export const CORE_SWADESH_SPECS: ReadonlyArray<{
  lemma: string;
  pos: string;
  gloss: string;
  syllables: number;
  semanticTags: string[];
}> = [
  { lemma: 'person', pos: 'N', gloss: 'person, human', syllables: 2, semanticTags: ['animate', 'human'] },
  { lemma: 'water', pos: 'N', gloss: 'water', syllables: 2, semanticTags: ['inanimate', 'mass', 'liquid'] },
  { lemma: 'fire', pos: 'N', gloss: 'fire', syllables: 2, semanticTags: ['inanimate', 'element'] },
  { lemma: 'sun', pos: 'N', gloss: 'sun', syllables: 1, semanticTags: ['inanimate', 'celestial'] },
  { lemma: 'moon', pos: 'N', gloss: 'moon', syllables: 1, semanticTags: ['inanimate', 'celestial'] },
  { lemma: 'dog', pos: 'N', gloss: 'dog, hound', syllables: 2, semanticTags: ['animate', 'animal'] },
  { lemma: 'tree', pos: 'N', gloss: 'tree, wood', syllables: 2, semanticTags: ['inanimate', 'plant'] },
  { lemma: 'stone', pos: 'N', gloss: 'stone, rock', syllables: 2, semanticTags: ['inanimate'] },
  { lemma: 'hand', pos: 'N', gloss: 'hand', syllables: 1, semanticTags: ['inanimate', 'body'] },
  { lemma: 'eye', pos: 'N', gloss: 'eye', syllables: 1, semanticTags: ['inanimate', 'body'] },
  { lemma: 'eat', pos: 'V', gloss: 'to eat', syllables: 2, semanticTags: ['subj:animate', 'obj:inanimate'] },
  { lemma: 'drink', pos: 'V', gloss: 'to drink', syllables: 2, semanticTags: ['subj:animate', 'obj:liquid'] },
  { lemma: 'see', pos: 'V', gloss: 'to see, look at', syllables: 2, semanticTags: ['subj:animate'] },
  { lemma: 'go', pos: 'V', gloss: 'to go, walk', syllables: 1, semanticTags: ['subj:animate'] },
  { lemma: 'come', pos: 'V', gloss: 'to come, arrive', syllables: 2, semanticTags: ['subj:animate'] },
  { lemma: 'sleep', pos: 'V', gloss: 'to sleep', syllables: 2, semanticTags: ['subj:animate'] },
  { lemma: 'big', pos: 'ADJ', gloss: 'big, large', syllables: 1, semanticTags: [] },
  { lemma: 'small', pos: 'ADJ', gloss: 'small, little', syllables: 2, semanticTags: [] },
  { lemma: 'good', pos: 'ADJ', gloss: 'good, well', syllables: 1, semanticTags: [] },
  { lemma: 'I', pos: 'PRON', gloss: '1st person singular (I)', syllables: 1, semanticTags: ['pron:1sg', 'animate', 'human'] },
  { lemma: 'you', pos: 'PRON', gloss: '2nd person singular (you)', syllables: 1, semanticTags: ['pron:2sg', 'animate', 'human'] },
];

export function createDerivedLexeme(
  state: LanguageProjectState,
  mode: DerivationalMode,
  baseLemma1: string,
  secondLemmaOrAffix: string,
  newLemma: string,
  newPos: string,
  gloss?: string
): DerivedLexemeResult {
  const engine = buildEngineFromState(state);
  const b1 = baseLemma1.trim();
  const s2 = secondLemmaOrAffix.trim();
  const base1 = state.Lexemes.find((l) => l.Lemma.toLowerCase() === b1.toLowerCase());
  const phones1 = base1 ? Morphology.splitPhones(base1.UR) : Morphology.splitPhones(b1);

  let combinedPhones: string[];
  let etymology: string;
  if (mode === 'Compound') {
    const base2 = state.Lexemes.find((l) => l.Lemma.toLowerCase() === s2.toLowerCase());
    const phones2 = base2 ? Morphology.splitPhones(base2.UR) : Morphology.splitPhones(s2);
    combinedPhones = [...phones1, ...phones2];
    etymology = `Compound: ${base1?.Lemma ?? b1} (${phones1.join('')}) + ${base2?.Lemma ?? s2} (${phones2.join('')})`;
  } else if (mode === 'Prefix') {
    const cleanAfx = s2.replace(/-+$/, '');
    const afxPhones = Morphology.splitPhones(cleanAfx);
    combinedPhones = [...afxPhones, ...phones1];
    etymology = `Derived: ${cleanAfx}- + ${base1?.Lemma ?? b1} (${phones1.join('')})`;
  } else {
    const cleanAfx = s2.replace(/^-+/, '');
    const afxPhones = Morphology.splitPhones(cleanAfx);
    combinedPhones = [...phones1, ...afxPhones];
    etymology = `Derived: ${base1?.Lemma ?? b1} (${phones1.join('')}) + -${cleanAfx}`;
  }

  const derived = engine.phonology.derive([
    { morpheme: { id: 'DERIV', gloss: newLemma || b1, underlyingPhones: combinedPhones }, underlyingPhones: combinedPhones },
  ]);
  const surfacePron = derived.finalSurface.replace(/ˈ/g, '');
  const orthForm = engine.orthography.render(derived.finalSurface);

  const entry: LexemeState = {
    Lemma: newLemma.trim() || `${b1}_${s2.replace(/-/g, '')}`,
    Pos: newPos.trim() || base1?.Pos || 'N',
    UR: combinedPhones.join(' '),
    ...(gloss?.trim() ? { Gloss: gloss.trim() } : {}),
    Etymology: etymology,
    ...(base1?.LexClass ? { LexClass: base1.LexClass } : {}),
    ...(base1?.SemanticTags?.length ? { SemanticTags: [...base1.SemanticTags] } : {}),
  };

  return {
    entry,
    phonotacticIssues: derived.phonotacticIssues,
    surfacePronunciation: surfacePron,
    orthographicForm: orthForm,
  };
}

export function generateCoreSwadeshStarter(
  state: LanguageProjectState,
  seed = 42,
  overwriteExisting = false
): { lexemes: LexemeState[]; addedCount: number; skippedCount: number } {
  const vowels = state.Phonemes.filter((p) => p.type === 'V');
  const onsets = state.Phonemes.filter((p) => p.type === 'C' && p.allowOnset);
  const codas = state.Phonemes.filter((p) => p.type === 'C' && p.allowCoda);
  const allCons = state.Phonemes.filter((p) => p.type === 'C');
  if (vowels.length === 0 || allCons.length === 0) {
    return { lexemes: [...state.Lexemes], addedCount: 0, skippedCount: 0 };
  }

  const rng = new RNG(seed);
  const engine = buildEngineFromState(state);
  const templates =
    state.SyllableTemplates.length > 0 ? state.SyllableTemplates : [{ pattern: 'CV', weight: 1 }];
  const pickWeighted = <T extends { weight?: number }>(pool: T[]): T => {
    const total = pool.reduce((acc, x) => acc + Math.max(1, x.weight ?? 1), 0);
    let roll = rng.next(total);
    for (const item of pool) {
      roll -= Math.max(1, item.weight ?? 1);
      if (roll < 0) return item;
    }
    return pool[pool.length - 1];
  };

  const nextLexemes = [...state.Lexemes];
  const usedUrs = new Set(nextLexemes.map((l) => l.UR.toLowerCase()));
  let addedCount = 0;
  let skippedCount = 0;

  for (const spec of CORE_SWADESH_SPECS) {
    const idx = nextLexemes.findIndex((l) => l.Lemma.toLowerCase() === spec.lemma.toLowerCase());
    if (idx >= 0 && !overwriteExisting) {
      skippedCount++;
      continue;
    }

    let chosenPhones: string[] | null = null;
    for (let attempt = 0; attempt < 60; attempt++) {
      const flat: string[] = [];
      for (let s = 0; s < spec.syllables; s++) {
        const tmpl = pickWeighted(templates);
        let optional = false;
        let seenVowel = false;
        for (const rawCh of tmpl.pattern) {
          if (rawCh === '(') {
            optional = true;
            continue;
          }
          if (rawCh === ')') {
            optional = false;
            continue;
          }
          if (optional && rng.nextDouble() < 0.5) continue;
          const slot = rawCh.toUpperCase();
          if (slot === 'V') {
            seenVowel = true;
            flat.push(pickWeighted(vowels).symbol);
          } else if (slot === 'C') {
            const pool = !seenVowel ? (onsets.length > 0 ? onsets : allCons) : (codas.length > 0 ? codas : allCons);
            flat.push(pickWeighted(pool).symbol);
          }
        }
      }
      if (flat.length === 0) continue;
      const derived = engine.phonology.derive([
        { morpheme: { id: 'SW', gloss: spec.lemma, underlyingPhones: flat }, underlyingPhones: flat },
      ]);
      if (derived.phonotacticIssues.length > 0) continue;
      const urStr = flat.join(' ');
      if (!usedUrs.has(urStr.toLowerCase())) {
        usedUrs.add(urStr.toLowerCase());
        chosenPhones = flat;
        break;
      }
    }

    if (!chosenPhones) continue;
    const urStr = chosenPhones.join(' ');
    const derived = engine.phonology.derive([
      { morpheme: { id: 'SW', gloss: spec.lemma, underlyingPhones: chosenPhones }, underlyingPhones: chosenPhones },
    ]);
    const spelling = engine.orthography.render(derived.finalSurface).toLowerCase();
    const entry: LexemeState = {
      Lemma: spec.lemma,
      Pos: spec.pos,
      UR: urStr,
      Gloss: spec.gloss,
      Etymology: 'Generated Swadesh core root',
      ...(spelling ? { Spelling: spelling } : {}),
      ...(spec.semanticTags.length > 0 ? { SemanticTags: [...spec.semanticTags] } : {}),
    };

    if (idx >= 0) {
      nextLexemes[idx] = entry;
    } else {
      nextLexemes.push(entry);
    }
    addedCount++;
  }

  return { lexemes: nextLexemes, addedCount, skippedCount };
}

function findLexemeByPromptToken(lexemes: readonly LexemeState[], token: string): LexemeState | undefined {
  const clean = token.trim().replace(/^[([{"']+|[.,?!;:\])}"']+$/g, '');
  if (!clean) return undefined;
  const low = clean.toLowerCase();
  return (
    lexemes.find((l) => l.Lemma.toLowerCase() === low) ??
    lexemes.find((l) =>
      (l.Gloss ?? '')
        .split(/[,;/\s]+/)
        .some((g) => g.toLowerCase() === low)
    ) ??
    lexemes.find((l) => (l.Gloss ?? '').toLowerCase().includes(low))
  );
}

export function composePhrase(
  state: LanguageProjectState,
  request: PhraseComposerRequest
): PhraseCompositionResult {
  const engine = buildEngineFromState(state);
  const cfg = normalizeSyntaxConfig(state.SyntaxConfig);

  let req: PhraseComposerRequest = { ...request };
  if (req.glossPrompt?.trim()) {
    const raw = req.glossPrompt.trim();
    if (raw.endsWith('?')) req.mood = 'YNQuestion';
    else if (raw.endsWith('!')) req.mood = 'Imp';

    const tokens = raw.split(/\s+/);
    let subj: string | undefined;
    let subjDet: string | undefined;
    let subjAdj: string | undefined;
    let verb: string | undefined;
    let obj: string | undefined;
    let objDet: string | undefined;
    let objAdj: string | undefined;
    let seenVerb = false;
    let pendingDet: string | undefined;
    let pendingAdj: string | undefined;
    let subjNum = req.subjectNumber ?? 'Sing';
    let objNum = req.objectNumber ?? 'Sing';

    for (const rawTok of tokens) {
      const tok = rawTok.replace(/^[([{"']+|[.,?!;:\])}"']+$/g, '');
      if (!tok) continue;
      const low = tok.toLowerCase();
      if (low === 'past') {
        req.tense = 'Past';
        continue;
      }
      if (low === 'fut' || low === 'future' || low === 'will') {
        req.tense = 'Fut';
        continue;
      }
      if (low === 'pres') {
        req.tense = 'Pres';
        continue;
      }
      if (low === 'passive' || low === 'pass') {
        req.voice = 'Passive';
        continue;
      }
      if (low === 'pl' || low === 'plural') {
        if (!seenVerb) subjNum = 'Pl';
        else objNum = 'Pl';
        continue;
      }

      const matched = findLexemeByPromptToken(state.Lexemes, tok);
      if (!matched) {
        if (!seenVerb && subj) verb = tok;
        else if (!seenVerb) subj = tok;
        else obj = tok;
        continue;
      }

      const pos = matched.Pos.toUpperCase();
      if (pos === 'DET') {
        pendingDet = matched.Lemma;
      } else if (pos === 'ADJ') {
        pendingAdj = matched.Lemma;
      } else if (pos === 'V' || pos === 'AUX') {
        if (!verb) verb = matched.Lemma;
        seenVerb = true;
      } else if (pos === 'N' || pos === 'PRON') {
        if (!seenVerb && !subj) {
          subj = matched.Lemma;
          subjDet = pendingDet;
          subjAdj = pendingAdj;
          pendingDet = undefined;
          pendingAdj = undefined;
        } else {
          obj = matched.Lemma;
          objDet = pendingDet;
          objAdj = pendingAdj;
          pendingDet = undefined;
          pendingAdj = undefined;
        }
      }
    }

    req = {
      ...req,
      subjectLemma: subj ?? req.subjectLemma,
      subjectDetLemma: subjDet ?? req.subjectDetLemma,
      subjectAdjLemma: subjAdj ?? req.subjectAdjLemma,
      verbLemma: verb ?? req.verbLemma,
      objectLemma: obj ?? req.objectLemma,
      objectDetLemma: objDet ?? req.objectDetLemma,
      objectAdjLemma: objAdj ?? req.objectAdjLemma,
      subjectNumber: subjNum,
      objectNumber: objNum,
    };
  }

  const mood: SentenceMood = req.mood ?? 'Decl';
  const tense = req.tense ?? 'Pres';
  const voice = req.voice ?? 'Active';
  const isPassive = voice === 'Passive';
  const subjNumber = req.subjectNumber ?? 'Sing';
  const objNumber = req.objectNumber ?? 'Sing';

  const verbLemma =
    req.verbLemma?.trim() ||
    state.Lexemes.find((l) => l.Pos.toUpperCase() === 'V')?.Lemma ||
    'see';
  const subjLemma =
    req.subjectLemma?.trim() ||
    state.Lexemes.find((l) => l.Pos.toUpperCase() === 'N' || l.Pos.toUpperCase() === 'PRON')?.Lemma ||
    'person';
  const objLemma = req.objectLemma?.trim() || undefined;
  const hasObj = Boolean(objLemma) && !isPassive && state.ClauseTemplate !== 'Intransitive';

  const resolveHeadPerson = (headLemma?: string): string => {
    if (!headLemma) return '3';
    const headLex = state.Lexemes.find((l) => l.Lemma.toLowerCase() === headLemma.toLowerCase());
    if ((headLex?.Pos ?? 'N').toUpperCase() !== 'PRON') return '3';
    const low = headLemma.toLowerCase();
    const hasTag = (tag: string) => headLex?.SemanticTags?.some((t) => t.toLowerCase() === tag) ?? false;
    if (hasTag('pron:1sg') || hasTag('pron:1pl') || low === 'i' || low === 'we') return '1';
    if (hasTag('pron:2sg') || hasTag('pron:2pl') || low === 'you') return '2';
    return '3';
  };

  const cases = resolveAlignmentCases(cfg.alignment, hasObj, {
    splitErgativity: cfg.splitErgativity,
    tense,
    subjPerson: resolveHeadPerson(subjLemma),
    objPerson: resolveHeadPerson(objLemma),
  });

  const buildNp = (
    role: string,
    headLemma: string,
    detLemma: string | undefined,
    adjLemma: string | undefined,
    number: 'Sing' | 'Pl',
    gramCase: string
  ): { node: SyntaxNode; person: string; headClass?: string } => {
    const headLex = state.Lexemes.find((l) => l.Lemma.toLowerCase() === headLemma.toLowerCase());
    const headPos = headLex?.Pos ?? 'N';
    const headClass = headLex?.LexClass?.trim() || undefined;

    let person = '3';
    if (headPos.toUpperCase() === 'PRON') {
      const low = headLemma.toLowerCase();
      const hasTag = (tag: string) => headLex?.SemanticTags?.some((t) => t.toLowerCase() === tag) ?? false;
      if (hasTag('pron:1sg') || hasTag('pron:1pl') || low === 'i' || low === 'we') person = '1';
      else if (hasTag('pron:2sg') || hasTag('pron:2pl') || low === 'you') person = '2';
    }

    const feats: Feat[] = [
      { name: 'Role', value: role },
      { name: 'Person', value: person },
      { name: 'Number', value: number },
      { name: 'Case', value: gramCase },
    ];
    if (headClass) feats.push({ name: 'Class', value: headClass });
    const headNode = new SyntaxNode(headPos, headLex?.Lemma ?? headLemma, new FeatBundle(feats));

    if (headPos.toUpperCase() === 'PRON' || (!detLemma?.trim() && !adjLemma?.trim())) {
      return { node: headNode, person, headClass };
    }

    const detNode = detLemma?.trim()
      ? new SyntaxNode(
          'DET',
          detLemma.trim(),
          new FeatBundle([
            { name: 'Role', value: 'Det' },
            { name: 'Number', value: number },
            ...(headClass ? [{ name: 'Class', value: headClass }] : []),
          ])
        )
      : null;

    const adjNode = adjLemma?.trim()
      ? new SyntaxNode(
          'ADJ',
          adjLemma.trim(),
          new FeatBundle([
            { name: 'Role', value: 'Mod' },
            { name: 'Number', value: number },
            ...(headClass ? [{ name: 'Class', value: headClass }] : []),
          ])
        )
      : null;

    const children: SyntaxNode[] = [];
    if (detNode && cfg.determinerOrder === 'BeforeNoun') children.push(detNode);
    if (adjNode && cfg.adjectiveOrder === 'BeforeNoun') children.push(adjNode);
    children.push(headNode);
    if (adjNode && cfg.adjectiveOrder === 'AfterNoun') children.push(adjNode);
    if (detNode && cfg.determinerOrder === 'AfterNoun') children.push(detNode);

    return {
      node: new SyntaxNode('NP', `${role}NP`, new FeatBundle([{ name: 'Role', value: `${role}NP` }]), children),
      person,
      headClass,
    };
  };

  const subjInfo = buildNp('Subj', subjLemma, req.subjectDetLemma, req.subjectAdjLemma, subjNumber, cases.subjCase);
  const objInfo = hasObj && objLemma
    ? buildNp('Obj', objLemma, req.objectDetLemma, req.objectAdjLemma, objNumber, cases.objCase)
    : null;

  const verbLex = state.Lexemes.find((l) => l.Lemma.toLowerCase() === verbLemma.toLowerCase());
  const verbClass = verbLex?.LexClass?.trim() || undefined;
  const vFeats: Feat[] = [{ name: 'Role', value: 'Head' }];
  if (mood === 'Imp') {
    vFeats.push({ name: 'Finiteness', value: 'Bare' }, { name: 'Person', value: '2' });
  } else {
    vFeats.push(
      { name: 'Tense', value: tense },
      { name: 'Person', value: subjInfo.person },
      { name: 'Number', value: subjNumber },
      { name: 'Agreement', value: formatAgrCode(subjInfo.person, subjNumber) }
    );
  }
  if (isPassive) {
    vFeats.push({ name: 'Voice', value: 'Passive' }, { name: 'Aspect', value: 'Part' });
  }
  if (verbClass) vFeats.push({ name: 'Class', value: verbClass });
  if (subjInfo.headClass) vFeats.push({ name: 'SubjectClass', value: subjInfo.headClass });
  if (cfg.polypersonalAgreement) {
    vFeats.push({ name: 'SubjAgr', value: formatAgrCode(mood === 'Imp' ? '2' : subjInfo.person, subjNumber) });
    if (objInfo) {
      vFeats.push({ name: 'ObjAgr', value: formatAgrCode(objInfo.person, objNumber) });
      if (objInfo.headClass) vFeats.push({ name: 'ObjectClass', value: objInfo.headClass });
    }
  }
  const objLex = objLemma ? state.Lexemes.find((l) => l.Lemma.toLowerCase() === objLemma.toLowerCase()) : undefined;
  const objIsBareNoun = Boolean(
    hasObj &&
    objLemma &&
    (objLex?.Pos ?? 'N').toUpperCase() !== 'PRON' &&
    !req.objectDetLemma?.trim() &&
    !req.objectAdjLemma?.trim()
  );
  const objIncorporated = Boolean(cfg.allowNounIncorporation && objIsBareNoun && objInfo);
  if (objIncorporated && objLemma) {
    vFeats.push({ name: 'IncObj', value: objLex?.Lemma ?? objLemma });
    if (!vFeats.some((f) => f.name === 'ObjectNumber')) {
      vFeats.push({ name: 'ObjectNumber', value: objNumber });
    }
  }
  const vNode = new SyntaxNode('V', verbLex?.Lemma ?? verbLemma, new FeatBundle(vFeats));

  const roles: Record<string, SyntaxNode> = { V: vNode };
  if (mood !== 'Imp' && !(cfg.proDrop && subjInfo.node.pos === 'PRON')) {
    roles.S = subjInfo.node;
  }
  if (objInfo && !objIncorporated && !(cfg.proDrop && objInfo.node.pos === 'PRON')) {
    roles.O = objInfo.node;
  }

  const orderMap: Record<WordOrder, string[]> = {
    SVO: ['S', 'V', 'O'],
    SOV: ['S', 'O', 'V'],
    VSO: ['V', 'S', 'O'],
    VOS: ['V', 'O', 'S'],
    OVS: ['O', 'V', 'S'],
    OSV: ['O', 'S', 'V'],
  };
  const effectiveOrder =
    mood === 'YNQuestion' && cfg.questionStrategy === 'Inversion'
      ? (state.WordOrder === 'VOS' || state.WordOrder === 'OVS' ? ['V', 'O', 'S'] : ['V', 'S', 'O'])
      : orderMap[state.WordOrder];

  const rootChildren: SyntaxNode[] = [];
  for (const r of effectiveOrder) {
    if (roles[r]) rootChildren.push(roles[r]);
  }

  if (mood === 'YNQuestion' && cfg.questionStrategy === 'Particle') {
    const qPart = state.Lexemes.find((l) => l.Pos.toUpperCase() === 'Q' || l.Pos.toUpperCase() === 'PART');
    if (qPart) {
      const qLeaf = new SyntaxNode(qPart.Pos, qPart.Lemma, new FeatBundle([{ name: 'Role', value: 'QPart' }]));
      if (state.WordOrder === 'VSO' || state.WordOrder === 'VOS') rootChildren.unshift(qLeaf);
      else rootChildren.push(qLeaf);
    }
  }

  const clauseFeats: Feat[] = [];
  if (mood !== 'Decl') clauseFeats.push({ name: 'Mood', value: mood });
  if (isPassive) clauseFeats.push({ name: 'Voice', value: 'Passive' });
  if (cfg.alignment !== 'NomAcc') clauseFeats.push({ name: 'Alignment', value: cfg.alignment });
  if (cfg.splitErgativity && cfg.splitErgativity !== 'None') {
    clauseFeats.push({ name: 'Split', value: cfg.splitErgativity });
  }

  const tree = new SyntaxTree(
    new SyntaxNode('CLAUSE', isPassive ? 'Passive' : objInfo ? 'Transitive' : 'Intransitive', new FeatBundle(clauseFeats), rootChildren)
  );

  const linearized = tree.linearize();
  const wordInfos = linearized.map((node) => {
    const { tokens, isIrregular, spelling } = engine.morphology.inflectNodeDetailed(node);
    const derived = engine.phonology.derive(tokens);
    return {
      derived,
      context: {
        surface: derived.finalSurface,
        lemma: node.lemmaId,
        pos: node.pos,
        features: node.features,
        spelling,
        isIrregular,
      } satisfies RealizedWordContext,
    };
  });

  const surface = wordInfos.map((w) => w.derived.finalSurface).join(' ');
  const orthResult = engine.orthography.renderWordsWithTokens(wordInfos.map((w) => w.context));
  let written = orthResult.text;
  const isIpaWrapped = written.startsWith('/') && written.endsWith('/');
  if (!isIpaWrapped && written.trim()) {
    if (mood === 'YNQuestion' && !written.endsWith('?')) written += '?';
    else if (mood === 'Imp' && !written.endsWith('!')) written += '!';
  }

  const objSummary = objLemma ? (objIncorporated ? `${objLemma} (incorporated)` : objLemma) : '(none)';
  return {
    written,
    surface,
    issues: wordInfos.flatMap((w) => w.derived.phonotacticIssues),
    igt: formatInterlinearGloss(engine, tree),
    treeText: formatSyntaxTree(tree.root, 0, false),
    resolvedSlotsSummary: `Subj=${subjLemma} (${subjNumber}), Verb=${verbLemma} (${tense}/${mood}/${voice}), Obj=${objSummary}`,
    treeRoot: tree.root,
  };
}

const ENGLISH_NUMERAL_NAMES: Record<number, string> = {
  0: 'zero',
  1: 'one',
  2: 'two',
  3: 'three',
  4: 'four',
  5: 'five',
  6: 'six',
  7: 'seven',
  8: 'eight',
  9: 'nine',
  10: 'ten',
  11: 'eleven',
  12: 'twelve',
  13: 'thirteen',
  14: 'fourteen',
  15: 'fifteen',
  16: 'sixteen',
  17: 'seventeen',
  18: 'eighteen',
  19: 'nineteen',
  20: 'twenty',
  25: 'twenty-five',
  30: 'thirty',
  40: 'forty',
  50: 'fifty',
  60: 'sixty',
  64: 'sixty-four',
  100: 'hundred',
  125: 'base5-cubed',
  144: 'gross',
  400: 'four-hundred',
  600: 'six-hundred',
  1000: 'thousand',
  3600: 'thirty-six-hundred',
};

function deterministicNumeralRoot(state: LanguageProjectState, numeralValue: number): string[] {
  let cons = state.Phonemes.filter((p) => p.type === 'C' && p.allowOnset).map((p) => p.symbol);
  if (cons.length === 0) cons = state.Phonemes.filter((p) => p.type === 'C').map((p) => p.symbol);
  let vows = state.Phonemes.filter((p) => p.type === 'V').map((p) => p.symbol);
  const codas = state.Phonemes.filter((p) => p.type === 'C' && p.allowCoda).map((p) => p.symbol);

  if (cons.length === 0) cons = ['p', 't', 'k', 'm', 'n', 's', 'l'];
  if (vows.length === 0) vows = ['a', 'e', 'i', 'o', 'u'];

  const h = Math.abs((Math.imul(numeralValue, 73856093) ^ 19349663) | 0);
  const c1 = cons[h % cons.length];
  const v1 = vows[Math.floor(h / cons.length) % vows.length];
  if (numeralValue >= 10 && codas.length > 0) {
    const c2 = codas[Math.floor(h / (cons.length * vows.length)) % codas.length];
    return [c1, v1, c2];
  }
  if (numeralValue >= 5) {
    const c2 = cons[(h + 3) % cons.length];
    const v2 = vows[(h + 2) % vows.length];
    return [c1, v1, c2, v2];
  }
  return [c1, v1];
}

function findExplicitNumeralLexeme(state: LanguageProjectState, value: number): LexemeState | undefined {
  const tag = `num:${value}`;
  const byTag = state.Lexemes.find((l) =>
    l.SemanticTags?.some((t) => t.trim().toLowerCase() === tag)
  );
  if (byTag) return byTag;

  const engName = ENGLISH_NUMERAL_NAMES[value];
  return state.Lexemes.find(
    (l) =>
      l.Pos.toUpperCase() === 'NUM' &&
      (l.Lemma.toLowerCase() === String(value) ||
        (engName !== undefined && l.Lemma.toLowerCase() === engName) ||
        (engName !== undefined && (l.Gloss ?? '').toLowerCase().includes(engName)))
  );
}

function resolveNumeralRootForValue(
  state: LanguageProjectState,
  value: number
): { phones: string[]; gloss: string } {
  const explicit = findExplicitNumeralLexeme(state, value);
  if (explicit) {
    return { phones: Morphology.splitPhones(explicit.UR), gloss: explicit.Lemma };
  }

  const engName = ENGLISH_NUMERAL_NAMES[value];
  return {
    phones: deterministicNumeralRoot(state, value),
    gloss: engName ?? String(value),
  };
}

function decomposeNumeralComponents(
  state: LanguageProjectState,
  value: number,
  numBase: number,
  subBase: number,
  cfg: NumeralConfig
): Array<{ phones: string[]; gloss: string }> {
  if (value <= 0) {
    return [resolveNumeralRootForValue(state, 0)];
  }
  if (value > 0 && findExplicitNumeralLexeme(state, value)) {
    return [resolveNumeralRootForValue(state, value)];
  }
  if (value < numBase) {
    if (subBase >= 2 && subBase < numBase && value >= subBase) {
      return decomposeNumeralComponents(state, value, subBase, 0, cfg);
    }
    return [resolveNumeralRootForValue(state, value)];
  }

  const powers: number[] = [];
  let p = numBase;
  while (p <= value && p <= 9999) {
    powers.push(p);
    if (p > Math.floor(9999 / numBase)) break;
    p *= numBase;
  }
  powers.reverse();

  let rem = value;
  const components: Array<{ phones: string[]; gloss: string }> = [];
  for (const pw of powers) {
    const mult = Math.floor(rem / pw);
    if (mult <= 0) continue;
    const exactMultiple = mult * pw;
    if (mult > 1 && findExplicitNumeralLexeme(state, exactMultiple)) {
      rem %= pw;
      components.push(resolveNumeralRootForValue(state, exactMultiple));
      continue;
    }
    rem %= pw;

    const placeRoot = resolveNumeralRootForValue(state, pw);
    if (mult === 1) {
      components.push(placeRoot);
    } else {
      let multPart: { phones: string[]; gloss: string };
      if (subBase >= 2 && subBase < numBase && mult >= subBase && !findExplicitNumeralLexeme(state, mult)) {
        const subParts = decomposeNumeralComponents(state, mult, subBase, 0, cfg);
        const addPhones = cfg.additiveLinker.trim()
          ? Morphology.splitPhones(cfg.additiveLinker.replace(/-/g, '').trim())
          : [];
        const mergedPhones: string[] = [];
        subParts.forEach((sp, idx) => {
          if (idx > 0 && addPhones.length > 0) mergedPhones.push(...addPhones);
          mergedPhones.push(...sp.phones);
        });
        multPart = {
          phones: mergedPhones,
          gloss: subParts.length > 1 ? `(${subParts.map((sp) => sp.gloss).join('+')})` : subParts[0].gloss,
        };
      } else {
        multPart = resolveNumeralRootForValue(state, mult);
      }

      const phones = [...multPart.phones];
      if (cfg.multiplierLinker.trim()) {
        phones.push(...Morphology.splitPhones(cfg.multiplierLinker.replace(/-/g, '').trim()));
      }
      phones.push(...placeRoot.phones);
      components.push({ phones, gloss: `${multPart.gloss}×${placeRoot.gloss}` });
    }
  }

  if (rem > 0) {
    if (subBase >= 2 && subBase < numBase && rem >= subBase && !findExplicitNumeralLexeme(state, rem)) {
      components.push(...decomposeNumeralComponents(state, rem, subBase, 0, cfg));
    } else {
      components.push(resolveNumeralRootForValue(state, rem));
    }
  }

  if (cfg.order === 'SmallToBig') {
    components.reverse();
  }
  return components;
}

export function generateNumeral(
  state: LanguageProjectState,
  value: number,
  ordinal = false
): NumeralEntryResult {
  const engine = buildEngineFromState(state);
  const cfg = normalizeNumeralConfig(state.NumeralConfig);
  const numBase = cfg.base;
  const subBase = cfg.subBase ?? 0;
  const clamped = Math.max(0, Math.min(9999, Math.trunc(Number.isFinite(value) ? value : 0)));
  const wordGroups: Array<{ phones: string[]; gloss: string }> = [];

  const components = decomposeNumeralComponents(state, clamped, numBase, subBase, cfg);
  const addLinkerPhones = cfg.additiveLinker.trim()
    ? Morphology.splitPhones(cfg.additiveLinker.replace(/-/g, '').trim())
    : [];

  for (let i = 0; i < components.length; i++) {
    if (i > 0 && addLinkerPhones.length > 0) {
      wordGroups.push({ phones: [...addLinkerPhones], gloss: 'AND' });
    }
    wordGroups.push(components[i]);
  }

  if (ordinal && wordGroups.length > 0) {
    if (cfg.ordinalPrefix.trim()) {
      const pre = Morphology.splitPhones(cfg.ordinalPrefix.replace(/-/g, '').trim());
      wordGroups[0] = {
        phones: [...pre, ...wordGroups[0].phones],
        gloss: `ORD-${wordGroups[0].gloss}`,
      };
    }
    if (cfg.ordinalSuffix.trim()) {
      const suf = Morphology.splitPhones(cfg.ordinalSuffix.replace(/-/g, '').trim());
      const lastIdx = wordGroups.length - 1;
      wordGroups[lastIdx] = {
        phones: [...wordGroups[lastIdx].phones, ...suf],
        gloss: `${wordGroups[lastIdx].gloss}-ORD`,
      };
    }
  } else if (!ordinal && clamped > 0 && cfg.classifier.trim()) {
    const clf = Morphology.splitPhones(cfg.classifier.replace(/-/g, '').trim());
    if (clf.length > 0) {
      wordGroups.push({ phones: clf, gloss: 'CLF' });
    }
  }

  const urForm = wordGroups.map((w) => w.phones.join(' ')).join('  ');
  const surfaceWords: string[] = [];
  const contexts: RealizedWordContext[] = [];
  for (const wg of wordGroups) {
    const derived = engine.phonology.derive([
      { morpheme: { id: 'NUM', gloss: wg.gloss, underlyingPhones: wg.phones }, underlyingPhones: wg.phones },
    ]);
    surfaceWords.push(derived.surfacePhones.join(''));
    contexts.push({
      surface: derived.finalSurface,
      lemma: wg.gloss,
      pos: 'NUM',
      features: new FeatBundle([]),
      isIrregular: false,
    });
  }

  const written = engine.orthography.renderWordsWithTokens(contexts).text;
  const glossBreakdown = wordGroups.map((w) => w.gloss).join(' + ');
  return {
    value: clamped,
    isOrdinal: ordinal,
    glossBreakdown,
    underlyingForm: urForm,
    surfaceForm: surfaceWords.join(' '),
    written,
  };
}

export function generateNumeralTable(
  state: LanguageProjectState,
  sampleValues?: readonly number[],
  ordinal = false
): NumeralEntryResult[] {
  const cfg = normalizeNumeralConfig(state.NumeralConfig);
  const b = cfg.base;
  const sub = cfg.subBase ?? 0;
  const defaultValues = [
    0,
    1,
    2,
    3,
    4,
    5,
    6,
    7,
    8,
    9,
    ...(sub >= 2 && sub < b ? [sub, sub + 1, sub * 2 + 3] : []),
    b,
    b + 1,
    b * 2 + 3,
    ...(b * b <= 9999 ? [b * b] : []),
    ...(b * b + b + 2 <= 9999 ? [b * b + b + 2] : []),
  ].filter((v) => v >= 0 && v <= 9999);
  const values = sampleValues ?? defaultValues;
  const uniqueSorted = Array.from(new Set(values)).sort((x, y) => x - y);
  return uniqueSorted.map((v) => generateNumeral(state, v, ordinal));
}

export function seedNumeralLexemes(
  state: LanguageProjectState,
  seed = 101,
  overwriteExisting = false
): { lexemes: LexemeState[]; addedCount: number; skippedCount: number } {
  const engine = buildEngineFromState(state);
  const cfg = normalizeNumeralConfig(state.NumeralConfig);
  const b = cfg.base;
  const sub = cfg.subBase ?? 0;
  const baseDigits =
    sub >= 2 && sub < b
      ? Array.from({ length: sub }, (_, i) => i).concat([sub, ...(b * sub <= 9999 ? [b * sub] : [])])
      : Array.from({ length: b }, (_, i) => i);
  const valuesToSeed = Array.from(
    new Set([
      ...baseDigits,
      b,
      b * b,
      b === 10 ? 1000 : b * b * b,
    ])
  ).sort((x, y) => x - y);

  const nextLexemes = [...state.Lexemes];
  let addedCount = 0;
  let skippedCount = 0;

  for (const val of valuesToSeed) {
    const tag = `num:${val}`;
    const lemmaName = ENGLISH_NUMERAL_NAMES[val] ?? `num_${val}`;
    const existingIdx = nextLexemes.findIndex(
      (l) =>
        l.SemanticTags?.some((t) => t.trim().toLowerCase() === tag) ||
        l.Lemma.toLowerCase() === lemmaName.toLowerCase()
    );

    if (existingIdx >= 0 && !overwriteExisting) {
      skippedCount++;
      continue;
    }

    const phones = deterministicNumeralRoot(state, val + (seed % 17));
    const derived = engine.phonology.derive([
      { morpheme: { id: 'NUM', gloss: lemmaName, underlyingPhones: phones }, underlyingPhones: phones },
    ]);
    const spelling = engine.orthography.render(derived.finalSurface).toLowerCase();

    const entry: LexemeState = {
      Lemma: lemmaName,
      Pos: 'NUM',
      UR: phones.join(' '),
      Gloss: ENGLISH_NUMERAL_NAMES[val] ? `${ENGLISH_NUMERAL_NAMES[val]} (${val})` : String(val),
      Etymology: `Base-${b} numeral root (${val})`,
      ...(spelling ? { Spelling: spelling } : {}),
      SemanticTags: [tag],
    };

    if (existingIdx >= 0) {
      nextLexemes[existingIdx] = entry;
    } else {
      nextLexemes.push(entry);
    }
    addedCount++;
  }

  return { lexemes: nextLexemes, addedCount, skippedCount };
}

export function simulateBranchSplit(
  protoState: LanguageProjectState,
  branches: readonly HistoricalBranchSpec[]
): ComparativeTreeResult {
  const engine = buildEngineFromState(protoState);
  const effectiveBranches: HistoricalBranchSpec[] =
    branches.length > 0
      ? [...branches]
      : [
          { id: 'b1', name: 'Northern Branch', presetId: 'grimms-law', useCustomProjectRules: false },
          { id: 'b2', name: 'Southern Branch', presetId: 'romance-lenition', useCustomProjectRules: false },
        ];

  const originalPhones = new Set(protoState.Phonemes.map((p) => stripSuprasegmentals(p.symbol)));
  const protoWords = protoState.Lexemes.map((lex) => {
    const pUr = lex.ProtoUR?.trim() ? lex.ProtoUR : lex.UR;
    return {
      lex,
      protoPhones: Morphology.splitPhones(pUr),
    };
  });

  const resolvedBranchRules = effectiveBranches.map((spec) => {
    if (spec.useCustomProjectRules) {
      const rules = (protoState.DiachronicRules ?? []).filter((r) => r.Enabled);
      return { spec, ruleSource: `Custom Laws (${rules.length})`, rules };
    }
    const preset = DIACHRONIC_PRESETS.find((p) => p.id.toLowerCase() === spec.presetId.toLowerCase());
    if (preset) {
      return { spec, ruleSource: preset.name, rules: preset.rules };
    }
    return { spec, ruleSource: '(No sound changes)', rules: [] as DiachronicRule[] };
  });

  const cognates: ComparativeCognateRow[] = protoWords.map(({ lex, protoPhones }) => {
    const protoUrStr = protoPhones.join(' ');
    const cells: ComparativeCognateCell[] = resolvedBranchRules.map(({ spec, rules }) => {
      const traced = traceProtoForm(protoUrStr, rules, protoState);
      const daughterUr = traced.daughterPhones.join(' ');
      const daughterWritten = engine.orthography.renderWordsWithTokens([
        {
          surface: traced.daughterPhones.join(''),
          lemma: lex.Lemma,
          pos: lex.Pos,
          isIrregular: false,
        },
      ]).text;
      return {
        branchName: spec.name,
        daughterUr,
        daughterWritten,
        changed: daughterUr !== protoUrStr,
      };
    });

    return {
      lemma: lex.Lemma,
      pos: lex.Pos,
      protoUr: protoUrStr,
      branches: cells,
    };
  });

  const summaries: ComparativeBranchSummary[] = resolvedBranchRules.map(({ spec, ruleSource }, bIdx) => {
    const totalLexemes = cognates.length;
    const shiftedCount = cognates.filter((c) => c.branches[bIdx].changed).length;
    const divergencePercent = totalLexemes === 0 ? 0 : Math.round((1000 * shiftedCount) / totalLexemes) / 10;

    const branchPhoneSet = new Set<string>();
    const protoPhoneSet = new Set<string>();
    for (const row of cognates) {
      for (const ph of Morphology.splitPhones(row.protoUr)) protoPhoneSet.add(stripSuprasegmentals(ph));
      for (const ph of Morphology.splitPhones(row.branches[bIdx].daughterUr)) {
        branchPhoneSet.add(stripSuprasegmentals(ph));
      }
    }

    const emergentPhones = Array.from(branchPhoneSet).filter((p) => !originalPhones.has(p)).sort();
    const lostPhones = Array.from(protoPhoneSet).filter((p) => !branchPhoneSet.has(p)).sort();

    return {
      branchName: spec.name,
      ruleSource,
      shiftedCount,
      totalLexemes,
      divergencePercent,
      emergentPhones,
      lostPhones,
    };
  });

  const treeLines = [`*${protoState.Name} (Proto, ${protoState.Lexemes.length} lexemes)`];
  summaries.forEach((s, i) => {
    const glyph = i === summaries.length - 1 ? '└── ' : '├── ';
    const emergStr = s.emergentPhones.length > 0 ? ` | +[${s.emergentPhones.join(',')}]` : '';
    const lostStr = s.lostPhones.length > 0 ? ` | -[${s.lostPhones.join(',')}]` : '';
    treeLines.push(
      `${glyph}${s.branchName} [${s.ruleSource}] : ${s.shiftedCount}/${s.totalLexemes} shifted (${s.divergencePercent.toFixed(1)}% divergence)${emergStr}${lostStr}`
    );
  });

  return {
    treeAscii: treeLines.join('\n'),
    summaries,
    cognates,
  };
}

export function formatComparativeMarkdown(protoState: LanguageProjectState, result: ComparativeTreeResult): string {
  const lines: string[] = [];
  lines.push(`# ${protoState.Name} — Comparative Historical Tree & Sister Languages`);
  lines.push('');
  lines.push('```text');
  lines.push(result.treeAscii);
  lines.push('```');
  lines.push('');
  lines.push(`| Lemma | POS | Proto UR | ${result.summaries.map((s) => `${s.branchName} (UR / Written)`).join(' | ')} |`);
  lines.push(`|---|---|---|${result.summaries.map(() => '---').join('|')}|`);
  for (const row of result.cognates) {
    const branchCols = row.branches
      .map((cell) => `\`/${cell.daughterUr}/\` (${cell.daughterWritten})${cell.changed ? ' *' : ''}`)
      .join(' | ');
    lines.push(`| ${row.lemma} | ${row.pos} | \`*${row.protoUr}\` | ${branchCols} |`);
  }
  return lines.join('\n');
}

export function formatComparativeCsv(result: ComparativeTreeResult): string {
  const escCsv = (v: string) => `"${(v ?? '').replace(/"/g, '""')}"`;
  const headers = ['Lemma', 'POS', 'ProtoUR'];
  for (const s of result.summaries) {
    headers.push(`${s.branchName}_UR`, `${s.branchName}_Written`);
  }
  const lines = [headers.map(escCsv).join(',')];
  for (const row of result.cognates) {
    const cols = [row.lemma, row.pos, row.protoUr];
    for (const cell of row.branches) {
      cols.push(cell.daughterUr, cell.daughterWritten);
    }
    lines.push(cols.map(escCsv).join(','));
  }
  return lines.join('\n');
}
