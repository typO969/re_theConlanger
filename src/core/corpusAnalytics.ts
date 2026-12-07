import { LanguageProjectState } from './types';
import { buildEngineFromState, Morphology, stripSuprasegmentals } from './languageEngine';
import { RNG } from './rng';

export interface PosCountEntry {
  pos: string;
  count: number;
  sharePercent: number;
}

export interface PhonemeFreqEntry {
  symbol: string;
  type: 'C' | 'V';
  count: number;
  sharePercent: number;
}

export interface SyllablePatternEntry {
  pattern: string;
  count: number;
  sharePercent: number;
}

export interface ZipfWordEntry {
  rank: number;
  word: string;
  surface: string;
  count: number;
  sharePercent: number;
  expectedZipfCount: number;
}

export interface HomophoneCollisionEntry {
  kind: 'Surface (SR)' | 'Orthography';
  form: string;
  lemmas: string[];
}

export interface CorpusAnalyticsReport {
  lexiconCount: number;
  posCounts: PosCountEntry[];
  sentenceCount: number;
  tokenCount: number;
  typeCount: number;
  ttr: number;
  guiraudR: number;
  meanWordLengthChars: number;
  meanSyllablesPerWord: number;
  meanWordsPerSentence: number;
  consonantSharePercent: number;
  vowelSharePercent: number;
  phonemeFrequencies: PhonemeFreqEntry[];
  unusedInventoryPhones: string[];
  syllablePatterns: SyllablePatternEntry[];
  zipfTopWords: ZipfWordEntry[];
  collisions: HomophoneCollisionEntry[];
}

export interface AnalyzeCorpusInput {
  sentences?: readonly { written: string; surface?: string }[];
  autoCorpusSize?: number;
  seed?: number;
}

export function analyzeCorpusAndLexicon(
  state: LanguageProjectState,
  input: AnalyzeCorpusInput = {}
): CorpusAnalyticsReport {
  const engine = buildEngineFromState(state);

  // 1. Lexicon POS distribution & UR->SR->Orthography homophone collision check
  const posMap = new Map<string, number>();
  const srToLemmas = new Map<string, Set<string>>();
  const writtenToLemmas = new Map<string, Set<string>>();

  for (const lex of state.Lexemes) {
    const posKey = (lex.Pos || 'UNK').toUpperCase();
    posMap.set(posKey, (posMap.get(posKey) ?? 0) + 1);

    const urPhones = Morphology.splitPhones(lex.UR);
    const derived = engine.phonology.derive(
      urPhones.map((p) => ({
        morpheme: { id: lex.Lemma, gloss: lex.Gloss ?? lex.Lemma, underlyingPhones: [p] },
        underlyingPhones: [p],
      }))
    );
    const sr = derived.finalSurface;
    if (sr) {
      if (!srToLemmas.has(sr)) srToLemmas.set(sr, new Set());
      srToLemmas.get(sr)!.add(`${lex.Lemma} (${lex.Pos})`);
    }

    const written = engine.orthography.renderWordsWithTokens([
      {
        surface: sr,
        lemma: lex.Lemma,
        pos: lex.Pos,
        spelling: lex.Spelling,
        isIrregular: false,
      },
    ]).text;
    const cleanW = written.trim().toLowerCase();
    if (cleanW) {
      if (!writtenToLemmas.has(cleanW)) writtenToLemmas.set(cleanW, new Set());
      writtenToLemmas.get(cleanW)!.add(`${lex.Lemma} (${lex.Pos})`);
    }
  }

  const lexiconCount = state.Lexemes.length;
  const posCounts: PosCountEntry[] = Array.from(posMap.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([pos, count]) => ({
      pos,
      count,
      sharePercent: lexiconCount > 0 ? Math.round((count * 1000) / lexiconCount) / 10 : 0,
    }));

  const collisions: HomophoneCollisionEntry[] = [];
  for (const [form, lemmaSet] of srToLemmas.entries()) {
    if (lemmaSet.size > 1) {
      collisions.push({
        kind: 'Surface (SR)',
        form: `/${form}/`,
        lemmas: Array.from(lemmaSet).sort(),
      });
    }
  }
  for (const [form, lemmaSet] of writtenToLemmas.entries()) {
    if (lemmaSet.size > 1) {
      collisions.push({
        kind: 'Orthography',
        form,
        lemmas: Array.from(lemmaSet).sort(),
      });
    }
  }

  // 2. Gather corpus sentences (provided + optional synthetic expansion)
  const corpusSentences: Array<{ written: string; surface: string }> = (input.sentences ?? [])
    .filter((s) => s.written.trim())
    .map((s) => ({ written: s.written, surface: s.surface ?? '' }));

  if (corpusSentences.length === 0) {
    const targetCount = Math.max(12, Math.min(80, input.autoCorpusSize ?? 40));
    const seed = input.seed ?? 42;
    const tenses = ['Pres', 'Past', 'Fut'] as const;
    for (let i = 0; i < targetCount; i++) {
      const gen = engine.generateSentence(new RNG(seed + i), {
        clauseType: state.ClauseTemplate,
        approxWords: 5 + (i % 4),
        constraints: { Tense: tenses[i % tenses.length] },
      });
      corpusSentences.push({ written: gen.written, surface: gen.surface });
    }
  }

  // 3. Word, phoneme, and syllable pattern statistics across corpus
  const wordFreq = new Map<string, { count: number; surface: string }>();
  const phoneFreq = new Map<string, number>();
  const sylPatternFreq = new Map<string, number>();
  const consonantSet = new Set(
    state.Phonemes.filter((p) => p.type === 'C').map((p) => stripSuprasegmentals(p.symbol))
  );
  const vowelSet = new Set(
    state.Phonemes.filter((p) => p.type === 'V').map((p) => stripSuprasegmentals(p.symbol))
  );

  let tokenCount = 0;
  let totalCharLen = 0;
  let totalSyllables = 0;
  let totalPhones = 0;
  let totalConsonants = 0;
  let totalVowels = 0;

  for (const sent of corpusSentences) {
    const writtenWords = sent.written
      .replace(/[.,?!;:"'()[\]]+/g, '')
      .split(/\s+/)
      .filter(Boolean);
    const surfaceWords = sent.surface
      .replace(/[.,?!;:"'()[\]]+/g, '')
      .split(/\s+/)
      .filter(Boolean);

    for (let i = 0; i < writtenWords.length; i++) {
      const wRaw = writtenWords[i];
      const wNorm = wRaw.toLowerCase();
      const surf = surfaceWords[i] ?? '';
      tokenCount++;
      totalCharLen += Array.from(wRaw).length;

      const cur = wordFreq.get(wNorm);
      if (cur) {
        cur.count++;
      } else {
        wordFreq.set(wNorm, { count: 1, surface: surf });
      }

      if (surf) {
        const phones = Morphology.splitPhones(surf).map(stripSuprasegmentals).filter(Boolean);
        for (const ph of phones) {
          totalPhones++;
          phoneFreq.set(ph, (phoneFreq.get(ph) ?? 0) + 1);
          if (vowelSet.has(ph) || /[aeiouyɑɛɪɔʊəøœɯɤʌæɐɜɨɵ]/.test(ph)) totalVowels++;
          else totalConsonants++;
        }

        const syls = engine.phonology.syllabifier.split(phones);
        totalSyllables += Math.max(1, syls.length);
        for (const syl of syls) {
          const pat =
            'C'.repeat(syl.onset.length) +
            'V'.repeat(Math.max(1, syl.nucleus.length)) +
            'C'.repeat(syl.coda.length);
          sylPatternFreq.set(pat, (sylPatternFreq.get(pat) ?? 0) + 1);
        }
      }
    }
  }

  // Fallback to lexicon URs if surface strings weren't supplied with custom sentences
  if (totalPhones === 0) {
    for (const lex of state.Lexemes) {
      const phones = Morphology.splitPhones(lex.UR).map(stripSuprasegmentals).filter(Boolean);
      for (const ph of phones) {
        totalPhones++;
        phoneFreq.set(ph, (phoneFreq.get(ph) ?? 0) + 1);
        if (vowelSet.has(ph)) totalVowels++;
        else totalConsonants++;
      }
      const syls = engine.phonology.syllabifier.split(phones);
      totalSyllables += syls.length;
      for (const syl of syls) {
        const pat =
          'C'.repeat(syl.onset.length) +
          'V'.repeat(Math.max(1, syl.nucleus.length)) +
          'C'.repeat(syl.coda.length);
        sylPatternFreq.set(pat, (sylPatternFreq.get(pat) ?? 0) + 1);
      }
    }
  }

  const typeCount = wordFreq.size;
  const ttr = tokenCount > 0 ? Math.round((typeCount / tokenCount) * 1000) / 1000 : 0;
  const guiraudR = tokenCount > 0 ? Math.round((typeCount / Math.sqrt(tokenCount)) * 100) / 100 : 0;

  const sortedWords = Array.from(wordFreq.entries()).sort(
    (a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0])
  );
  const top1Count = sortedWords[0]?.[1].count ?? 0;
  const zipfTopWords: ZipfWordEntry[] = sortedWords.slice(0, 15).map(([word, info], idx) => ({
    rank: idx + 1,
    word,
    surface: info.surface,
    count: info.count,
    sharePercent: tokenCount > 0 ? Math.round((info.count * 1000) / tokenCount) / 10 : 0,
    expectedZipfCount: Math.round((top1Count / (idx + 1)) * 10) / 10,
  }));

  const phonemeFrequencies: PhonemeFreqEntry[] = Array.from(phoneFreq.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([symbol, count]) => ({
      symbol,
      type: vowelSet.has(symbol) && !consonantSet.has(symbol) ? 'V' : 'C',
      count,
      sharePercent: totalPhones > 0 ? Math.round((count * 1000) / totalPhones) / 10 : 0,
    }));

  const unusedInventoryPhones = Array.from(
    new Set(
      state.Phonemes.map((p) => stripSuprasegmentals(p.symbol)).filter(
        (sym) => sym && !phoneFreq.has(sym)
      )
    )
  ).sort();

  const totalSylPatCount = Array.from(sylPatternFreq.values()).reduce((a, b) => a + b, 0);
  const syllablePatterns: SyllablePatternEntry[] = Array.from(sylPatternFreq.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([pattern, count]) => ({
      pattern,
      count,
      sharePercent: totalSylPatCount > 0 ? Math.round((count * 1000) / totalSylPatCount) / 10 : 0,
    }));

  return {
    lexiconCount,
    posCounts,
    sentenceCount: corpusSentences.length,
    tokenCount,
    typeCount,
    ttr,
    guiraudR,
    meanWordLengthChars: tokenCount > 0 ? Math.round((totalCharLen / tokenCount) * 100) / 100 : 0,
    meanSyllablesPerWord: tokenCount > 0 ? Math.round((totalSyllables / tokenCount) * 100) / 100 : 0,
    meanWordsPerSentence:
      corpusSentences.length > 0 ? Math.round((tokenCount / corpusSentences.length) * 100) / 100 : 0,
    consonantSharePercent: totalPhones > 0 ? Math.round((totalConsonants * 1000) / totalPhones) / 10 : 0,
    vowelSharePercent: totalPhones > 0 ? Math.round((totalVowels * 1000) / totalPhones) / 10 : 0,
    phonemeFrequencies,
    unusedInventoryPhones,
    syllablePatterns,
    zipfTopWords,
    collisions,
  };
}

export function formatAnalyticsMarkdown(
  report: CorpusAnalyticsReport,
  projectName: string
): string {
  const lines: string[] = [
    `# ${projectName || 'Conlang'} — Corpus & Lexicon Analytics Report`,
    '',
    '## Overview',
    `- **Lexemes**: ${report.lexiconCount}`,
    `- **Analyzed Sentences**: ${report.sentenceCount}`,
    `- **Tokens / Types**: ${report.tokenCount} tokens, ${report.typeCount} unique types (TTR: ${report.ttr.toFixed(3)}, Guiraud R: ${report.guiraudR.toFixed(2)})`,
    `- **Means**: ${report.meanWordsPerSentence} words/sentence, ${report.meanWordLengthChars} chars/word, ${report.meanSyllablesPerWord} syllables/word`,
    `- **C/V Segment Balance**: ${report.consonantSharePercent.toFixed(1)}% C / ${report.vowelSharePercent.toFixed(1)}% V`,
    `- **Unused Inventory Phonemes**: ${report.unusedInventoryPhones.length > 0 ? report.unusedInventoryPhones.join(', ') : '(none)'}`,
    '',
    '## Part-of-Speech Breakdown',
    '| POS | Count | Share |',
    '|---|---|---|',
    ...report.posCounts.map((p) => `| ${p.pos} | ${p.count} | ${p.sharePercent.toFixed(1)}% |`),
    '',
    '## Top Zipf Word Frequencies',
    '| Rank | Word | Surface | Count | Share | Expected Zipf |',
    '|---|---|---|---|---|---|',
    ...report.zipfTopWords.map(
      (z) => `| ${z.rank} | ${z.word} | \`${z.surface}\` | ${z.count} | ${z.sharePercent.toFixed(1)}% | ${z.expectedZipfCount.toFixed(1)} |`
    ),
    '',
    '## Syllable Patterns',
    '| Pattern | Count | Share |',
    '|---|---|---|',
    ...report.syllablePatterns.map((s) => `| ${s.pattern} | ${s.count} | ${s.sharePercent.toFixed(1)}% |`),
    '',
    '## Homophone & Homograph Collisions',
    report.collisions.length === 0
      ? '- No lexicon UR → SR/Orthography collisions detected.'
      : '| Level | Form | Colliding Lemmas |\n|---|---|---|\n' +
        report.collisions.map((c) => `| ${c.kind} | \`${c.form}\` | ${c.lemmas.join(', ')} |`).join('\n'),
  ];
  return lines.join('\n');
}
