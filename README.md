# re_the.Conlanger

## From articulatory phonology, to custom vector scripts, and accurate IPA speech synthesis.

A dual-platform (**React + TypeScript Web** and **.NET 10 LTS WPF Desktop**) computational linguistics workbench and constructed-language studio sharing a unified Schema v2 `.clproj.json` project format, deterministic generation pipeline, and custom writing-system shaping engine.

---

## Core Linguistic Capabilities

### Phonology, Phonotactics & Stress
- **Articulatory Feature Matrix**: Phonemes carry voicing, manner, place, height, backness, roundness, custom tags, onset/coda eligibility, and generation weights.
- **Maximal Onset Syllabification & Phonotactics**: Weighted syllable templates (`CV`, `CVC`, `(C)V(C)`, etc.), onset/coda cluster limits, allowed onset/coda inventories, and forbidden sequence checks.
- **Feature-Conditioned Sound Rules**: Ordered rewrite rules supporting `∅` epenthesis/deletion, word-boundary `#` contexts, natural classes and distinctive features (`[+voice]`, `[manner=stop]`, `V`, `C`) on targets and environments, Greek-letter feature assimilation (`[αback, αround]`, `[αplace]`), vowel harmony, and Mandarin-style Chao tone sandhi (`[tone=LHL] -> [tone=LH]`).
- **Prosody & Stress**: Initial, penultimate, final, and lexical stress assignment (`ˈ`) feeding stress-sensitive phonological processes (e.g., unstressed vowel reduction).

### Morphology, Lexicon & Derivational Word Formation
- **Linear & Non-Linear Inflection**: Prefixes, suffixes, infixes (Tagalog-style `-um-` insertion), circumfixes (`ge+...+t`), and Semitic/root-and-pattern templates (`C1 a C2 a C3 a`) with morphological condition expressions and irregular/suppletive override tables (`Tense=Past`, `Agreement=3sg`, etc.).
- **Dictionary Glosses & Etymology**: Every lexeme tracks `Gloss`, `Etymology`, `ProtoUR`, `LexClass`, `SemanticTags`, `Spelling`, and `Irregulars`, preserved across Schema v2 JSON and full CSV/JSON import/export.
- **Derivational Word Formation & Compounding**: Interactive `Compound`, `Prefix`, and `Suffix` builder producing new lexemes with automated etymology notes, underlying phoneme derivations, orthography previews, and phonotactic diagnostics.
- **Swadesh Core Starter Generator**: Populates missing core N/V/ADJ/PRON Swadesh slots using active phonemes, syllable weights, and phonotactics.

### Syntax, Discourse & Interactive Phrase Composer
- **Configurable Typology & Alignment**: All 6 basic word orders (`SVO`, `SOV`, `VSO`, `VOS`, `OVS`, `OSV`), `NomAcc` / `ErgAbs` / `Tripartite` case alignment, head-initial/head-final NP modifiers (`Det`/`Adj`), prepositions/postpositions, yes/no question inversion or particles, imperatives, passives, pro-drop, polypersonal agreement, lexical class agreement, recursive complement/relative clauses, and user-authored CFG rules (`NP -> DET N ADJ`, `PP -> NP POSTP`).
- **Interactive Phrase / Gloss Composer**: Construct targeted utterances via structured slot pickers (`Subject`, `Det`, `Adj`, `Verb`, `Object`, `Tense`, `Mood`, `Voice`, `Number`) or freeform gloss/lemma prompts (`"past dog see cat?"`) realized through the full Syntax → Morphology → Phonology → Orthography → Writing System pipeline with Leipzig IGT glosses and syntax trees.
- **Coherent Multi-Sentence Discourse**: Entity definiteness tracking, anaphoric pronoun substitution, discourse connectives, and selectional restriction checks.

### Orthography, Custom Writing Systems & Diachronic Evolution
- **Context-Aware Orthography**: Phoneme-to-grapheme mappings with left/right contexts, word-level orthographic exceptions, capitalization modes (`None`, `SentenceInitial`, `AllWords`), and broad IPA rendering.
- **3-Layer Vector Writing System Engine**:
  1. *Layer 1*: Context-tagged `GraphemeToken[]` stream (`isolated`, `initial`, `medial`, `final`).
  2. *Layer 2*: Script layout & shaping graph supporting `LTR`, `RTL`, `TTB_LTR`, `TTB_RTL` (Vertical Mongolian), and `Boustrophedon`, cursive `#entering`/`#exiting` anchor bonding, contextual variants, and featuric diacritic/assembly rules.
  3. *Layer 3*: Crisp SVG rendering and export + interactive visual glyph & anchor curve editor + one-click auto-generation of missing graphemes.
- **10 Language Presets with Tailored Scripts**: General American English, Spanish, German, Mandarin Chinese (`TTB_RTL`), Modern Standard Arabic (`RTL` cursive), Japanese, Turkish, Swahili, Russian, and Indonesian—each loading matching typography and vector script presets.
- **Diachronic Sound-Change Simulator**: Historical presets (e.g., Great Vowel Shift) with proto-to-daughter cognate diffs, affix shifts, emergent/lost phoneme inventories, and step-by-step evolution traces.

---

## Software & Workbench Features

### 9-Tab Unified Studio (Web & WPF Desktop)
1. **Phonology**: Phoneme feature editor, syllable templates, phonotactics, stress pattern, and ordered rewrite rules.
2. **Morphology**: Full-featured lexicon table (with glosses & etymology), Swadesh starter generator, derivational compounding/affixation panel, inflectional affix rules, and live realization preview with pronunciation playback.
3. **Syntax**: Typological alignment/CFG/clause parameters, live sentence preview, and the **Interactive Phrase / Gloss Composer** with IGT & tree inspection.
4. **Orthography**: Context-sensitive grapheme rules, exceptions, and capitalization controls.
5. **Writing Systems**: Visual SVG glyph & anchor drawer, shaping trace inspector, flow-direction presets, auto-fill missing glyphs, and SVG export.
6. **Evolution**: Historical rule editor, proto-form tracer, and cognate evolution simulator.
7. **Output**: Seeded `WordGenerator` (with optional syllable hyphenation & uniqueness), batch `N`-sentence corpus generation with grammatical feature constraints, TXT/CSV export, and direct audio playback.
8. **Inspectors**: Per-lexeme UR → SR → Orthography pipeline breakdown, auto-generated inflectional paradigm matrices, syntax trees, Leipzig IGT, and syllabified bracket traces.
9. **Extensions**: Runtime pipeline switcher (syntax, morphology, orthography, phonology plugins) + out-of-process `.NET` plugin discovery & action runner (`Conlanger.PluginHost`).

### Export, Audio Preview & Project Safety
- **Klatt-Style IPA Pronunciation Preview**: Zero-dependency source-filter vocal tract synthesizer (Rosenberg glottal pulses, lip radiation, 4-stage cascaded formant resonators with smooth coarticulation, softened stop release bursts, place-shaped fricative noise, split-band de-esser, and tone/diacritic filtering) running via Web Audio API in the browser and in-memory PCM WAV playback (`System.Media.SoundPlayer`) on Windows.
- **Unified Grammar & Dictionary Sketch Export**: One-click export of a complete language reference grammar as **Markdown (`.md`)** or **self-contained printable HTML (`.html`)** including typology, phonology tables, morphology, orthography, Leipzig IGT samples, embedded vector script `<svg>`, and the full alphabetical lexicon with glosses and etymology.
- **Project Persistence & Diagnostics**: Schema v2 `.clproj.json` save/load, Undo/Redo history, recent projects, automatic autosave (`localStorage` on web; `%LocalAppData%\Conlanger\autosave.clproj.json` on Windows), versioned backup snapshots, CSV/JSON lexicon import/export, and a live collapsible diagnostics bar (`ProjectValidator`).

---

## Architecture & Repository Layout

- **`/src`** — Web workspace (React 18, TypeScript, Vite, Tailwind CSS v4) with shared core engine (`src/core/languageEngine.ts`, `writingSystem.ts`, `sketchExporter.ts`, `audioPreview.ts`, `projectHistory.ts`).
- **`/dotnet/src/Conlanger.SDK`** (`net10.0`) — Plugin contracts (`IPlugin`, `IPluginAction`, `ILabContext`), pipeline interfaces (`ISyntaxGenerator`, `IPhonoRule`, `IMorphologyRealizer`, `IOrthographyRenderer`), and Schema v2 `LanguageProject` DTOs.
- **`/dotnet/src/Conlanger.Core`** (`net10.0`) — Complete C# linguistics engine (`PhonologyEngine`, `MorphologyAndSyntax`, `OrthographyAndGenerator`, `WritingSystemEngine`, `DiachronicAndDiscourse`, `LinguisticTools`, `SketchExporter`, `ProjectFactory`).
- **`/dotnet/src/Conlanger.PluginHost`** (`net10.0`) — Isolated collectible `AssemblyLoadContext` runner executing plugins out-of-process with timeout protection.
- **`/dotnet/src/Conlanger.Desktop`** (`net10.0-windows`, WPF) — MVVM desktop application (`MainViewModel`, `IpaAudioPlayer`, `ProjectServices`, and 9 Visual Studio XAML Designer-compatible tab views).
- **`/dotnet/plugins/`** — First-party `EvolutionSimPlugin` and `GraphvizPlugin` targeting `Conlanger.SDK`.
- **`/dotnet/tests/Conlanger.Tests`** (`net10.0`, xUnit) — Automated unit test suite covering phonology/harmony/tone sandhi, non-linear morphology, alignment/polypersonal/CFG syntax, diachronic/discourse engines, writing-system shaping & presets, derivational tools, phrase composer, and sketch export.

---

<img width="843" height="536" alt="A screenshot of the writing system tab" src="https://github.com/user-attachments/assets/85ecb82f-de46-4952-ab37-7ba1090adaba" />


---

## Build & Run

### Web Workspace (Vite + React + TypeScript)
```bash
npm install
npm run dev      # http://localhost:3000
npm run lint     # tsc --noEmit
npm run build
```

### Desktop Solution (.NET 10 LTS + Visual Studio 2026 on Windows)
```bash
cd dotnet
dotnet restore Conlanger.sln
dotnet test Conlanger.sln
dotnet build Conlanger.sln -c Release
dotnet run --project src/Conlanger.Desktop
```
