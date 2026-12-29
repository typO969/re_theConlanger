# re_the.Conlanger

## From articulatory phonology, to custom vector scripts, and accurate IPA speech synthesis.

A dual-platform (**React + TypeScript Web** and **.NET 10 LTS WPF Desktop**) computational linguistics workbench and constructed-language studio sharing a unified Schema v2 `.clproj.json` project format, deterministic generation pipeline, and custom writing-system shaping engine.

---
### <a href="https://typo969.github.io/re_theConlanger" target="_blank">Check out the live version</a>!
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
- **Numeral & Counting System Generator**: Configurable base (`5`, `8`, `10`, `12`, `20`), `AddFirst` / `MultFirst` ordering, additive & multiplier linkers, ordinal prefixes/suffixes, optional classifiers, live `0–9999` testing with IPA audio playback, and one-click lexicon seeding.
- **Swadesh Core Starter Generator**: Populates missing core N/V/ADJ/PRON Swadesh slots using active phonemes, syllable weights, and phonotactics.

### Syntax, Discourse & Interactive Phrase Composer
- **Configurable Typology & Alignment**: All 6 basic word orders (`SVO`, `SOV`, `VSO`, `VOS`, `OVS`, `OSV`), `NomAcc` / `ErgAbs` / `Tripartite` case alignment, head-initial/head-final NP modifiers (`Det`/`Adj`), prepositions/postpositions, yes/no question inversion or particles, imperatives, passives, pro-drop, polypersonal agreement, lexical class agreement, recursive complement/relative clauses, and user-authored CFG rules (`NP -> DET N ADJ`, `PP -> NP POSTP`).
- **Interactive Phrase / Gloss Composer**: Construct targeted utterances via structured slot pickers (`Subject`, `Det`, `Adj`, `Verb`, `Object`, `Tense`, `Mood`, `Voice`, `Number`) or freeform gloss/lemma prompts (`"past dog see cat?"`) realized through the full Syntax → Morphology → Phonology → Orthography → Writing System pipeline with Leipzig IGT glosses and syntax trees.
- **Coherent Multi-Sentence Discourse**: Entity definiteness tracking, anaphoric pronoun substitution, discourse connectives, and selectional restriction checks.

### Orthography, Writing Systems & Diachronic Evolution
- **Context-Aware Orthography**: Phoneme-to-grapheme mappings with left/right contexts, word-level orthographic exceptions, capitalization modes (`None`, `SentenceInitial`, `AllWords`), and broad IPA rendering.
- **3-Layer Vector Writing System Engine**:
  1. *Layer 1*: Context-tagged `GraphemeToken[]` stream (`isolated`, `initial`, `medial`, `final`).
  2. *Layer 2*: Script layout & shaping graph supporting `LTR`, `RTL`, `TTB_LTR`, `TTB_RTL` (Vertical Mongolian), and `Boustrophedon`, cursive `#entering`/`#exiting` anchor bonding, contextual variants, and featuric diacritic/assembly rules.
  3. *Layer 3*: Crisp SVG rendering and export + interactive visual glyph & anchor curve editor + one-click auto-generation of missing graphemes.
- **23 Language Presets with Tailored Scripts**: General American English, Spanish, German, Mandarin Chinese (`TTB_RTL`), Modern Standard Arabic (`RTL` cursive), Japanese, Turkish, Swahili, Russian, Indonesian, **Ancient Sumerian (Eme-ĝir)** (`base-60` / sub-base `10` sexagesimal numerals + cuneiform logograms), Classical Latin, Old English, Ancient Greek, Proto-Indo-European, Korean (Hangul blocks), Welsh (vigesimal + Coelbren), Aramaic (`RTL` Estrangelo), Cherokee (Sequoyah syllabary), **Mongolian** (vowel harmony + `TTB_LTR` Traditional Vertical Script), **Middle Egyptian** (VSO + Egyptian Hieroglyphs), **Coptic Egyptian** (Coptic Alphabet), and **Navajo** (ejectives, nasal/tone vowels, sibilant harmony + Diné Bizaad orthography), each loading matching typography and vector script presets.
- **Direct `.ttf` Font Compiler with OpenType Shaping (`GSUB` / `GPOS`)**: Binary TrueType SFNT compiler (`FontCompiler`) generating installable `.ttf` desktop/web fonts straight from Layer 2/3 vector stroke paths (`.notdef`, space, BMP Unicode characters, ASCII uppercase fallback, Private Use Area `U+E000+` codepoints, `GSUB` `init`/`medi`/`fina` contextual substitutions, `liga` multi-character ligatures, and curated optical/anchor `GPOS` `kern` pairs).
- **Diachronic Sound-Change & Visual Comparative Tree**: Historical presets (e.g., Great Vowel Shift, Grimm's Law, Romance Lenition) with proto-to-daughter cognate diffs, affix shifts, emergent/lost phoneme inventories, step-by-step evolution traces, daughter project forking, multi-branch **Comparative Tree** divergence tables (`.md` / `.csv`), and interactive **Visual Family Tree** SVG node graphs.

---

## Software & Workbench Features

### Shell, Guided Express Modes & 9-Tab Neutral Studio Workbench (Web & WPF Desktop)
- **Neutral Studio Workbench Aesthetic**: True neutral graphite/zinc Light & Dark palettes with a single steel-teal precision accent, flat bottom-underline tabs, `IBM Plex Sans` / `IBM Plex Mono` / `Gentium Plus` typography (with safe Windows fallbacks on WPF), and a top-bar Dark/Light toggle button alongside the `Basic | Advanced` switch.
- **Quick Jump Command Palette (`Ctrl+K`)**: Keyboard-first search dialog across both Web and WPF Desktop for jumping directly to any tab, lexeme (in Inspectors), showcase preset, sound rule, or workspace action.
- **Unified Menu Bar + Minimal Quick Strip**: Organized top menu (`File`, `Edit`, `Project`, `Mode`, `View`, `Help`) paired with a toggleable compact toolbar showing the `the.Conlanger` mark, active project name, **Open**, **Save**, **Undo**, **Settings**, **Jump (`Ctrl+K`)**, `Basic | Advanced`, and **Dark/Light**.
- **Express Creation Wizard & Preset Blender**: Build a valid Schema v2 language from plain-English sound, syllable, grammar, and script choices—or remix Sound × Grammar × Writing System presets from any three built-in languages—even with zero linguistics background.
- **Basic vs. Advanced Workspace Mode & Bottom Stepper**: Toggle `Basic` mode to focus every tab on everyday essentials with plain-English tooltips, and enable the optional bottom `← Previous · Step N of 9 · Next →` stepper bar for guided linear workflows.
- **Preferences / Settings Dialog**: Toggle toolbar visibility/labels, bottom stepper, detailed plain-English tooltips, autosave, backup snapshots, destructive-reset confirmations, Klatt audio de-esser & default intonation contour, live diagnostics, and embedded fonts in HTML sketch exports.

1. **Phonology**: Phoneme feature editor, syllable templates, phonotactics, stress pattern, and ordered rewrite rules.
2. **Morphology**: Lexicon table (with glosses, etymology, & tags), Swadesh starter generator, derivational compounding/affixation, **Numeral & Counting System Generator** (with arbitrary custom typed bases plus Base-60 / Sub-base 10 sexagesimal support), inflectional/non-linear affix rules, and live realization preview with audio playback.
3. **Syntax**: Typological alignment/CFG/clause parameters, **Intonation Contour** selector (`Auto`, `Declarative`, `QuestionRise`, `Imperative`, `ListContinuation`, `Flat`), **Visual CFG Graph** canvas with SVG export, live sentence preview, and the **Interactive Phrase / Gloss Composer** with IGT & tree inspection.
4. **Orthography**: Context-sensitive grapheme rules, exceptions, and capitalization controls.
5. **Writing Systems**: Visual SVG glyph & anchor drawer, shaping trace inspector, flow-direction presets, auto-fill missing glyphs, SVG export, and direct **TrueType (`.ttf`) Font Compiler** with live preview & codepoint mapping table.
6. **Evolution**: Historical sound-law editor, proto-form tracer, cognate/affix diffs, daughter project forking, and multi-branch **Comparative Family Tree** simulator with interactive **Visual Family Tree** canvas & SVG export.
7. **Output**: Seeded `WordGenerator` (with syllable hyphenation & uniqueness), batch `N`-sentence corpus generation with feature constraints, **Corpus & Lexicon Analytics** dashboard (Zipf rank table, TTR/Guiraud R, POS/phoneme/syllable distributions, unused-phone audit, homophone collision detector, Markdown `.md` export), discourse paragraph synthesis, live embedded **Writing System script preview**, TXT/CSV/SVG export, and intonation-aware audio playback.
8. **Inspectors**: Per-lexeme UR → SR → Orthography breakdown, compact full auto-generated **Inflectional Paradigm Matrix** (`.md` / `.csv` export), syntax trees, Leipzig IGT, and syllabified bracket traces.
9. **Extensions**: Runtime pipeline switcher (syntax, morphology, orthography, phonology plugins), **declarative cross-platform `.clplugin.json` packs** (with **One-Click Pack Builder Wizard** and bundled sample packs: *Nasal Place Assimilation*, *Romance Lenition*, *Front/Back Vowel Harmony*, and *Semitic Triconsonantal Templates*), isolated diff preview & Undo approval, out-of-process `.NET` plugin discovery & action runner (`Conlanger.PluginHost`), and `dotnet new conlanger-plugin` template pack quickstart.

### Export, Audio Preview, Resizable WPF Panels & Project Safety
- **Light & Dark Modes + Persistent Resizable WPF Panels**: System-aware Light/Dark theme toggle across both Web (`localStorage` + CSS dark mode) and Windows Desktop (swappable WPF `ResourceDictionary` themes including themed dark dropdown menus + native Win32 `DwmSetWindowAttribute` immersive dark title bar), unified neutral workbench surfaces, and Windows runtime `GridSplitter` handles across every tab and drawer whose ratios and window placement persist in `%LocalAppData%\Conlanger\settings.json` with a one-click **Reset Layout** toolbar action.
- **Klatt-Style IPA Pronunciation Preview & `.wav` Audio Export**: Zero-dependency source-filter vocal tract synthesizer (Rosenberg glottal pulses, lip radiation, 4-stage cascaded formant resonators with smooth coarticulation, softened stop release bursts, place-shaped fricative noise, split-band de-esser, tone/diacritic filtering, and sentence-level intonation pitch envelopes) with live playback and one-click `22,050 Hz` 16-bit PCM `.wav` download/export across Morphology, Syntax, Output, and Inspectors.
- **Unified Grammar & Dictionary Sketch Export**: One-click export of a complete language reference grammar as **Markdown (`.md`)** or **self-contained printable HTML (`.html`)** including typology, phonology tables, morphology, orthography, Leipzig IGT samples, embedded vector script `<svg>`, an inline Base64 `@font-face` OpenType webfont specimen (`ConlangerScript` with `liga`/`kern`), and the full alphabetical lexicon with glosses and etymology.
- **Project Persistence & Diagnostics**: Schema v2 `.clproj.json` save/load, Undo/Redo history, recent projects, automatic autosave (`localStorage` on web; `%LocalAppData%\Conlanger\autosave.clproj.json` on Windows), versioned backup snapshots, CSV/JSON lexicon import/export, and a live collapsible diagnostics bar (`ProjectValidator`).

---

## Architecture & Repository Layout

- **`/src`** — Web workspace (React 18, TypeScript, Vite, Tailwind CSS v4) with shared core engine (`src/core/languageEngine.ts`, `writingSystem.ts`, `treeDiagrams.ts`, `fontCompiler.ts`, `corpusAnalytics.ts`, `sketchExporter.ts`, `audioPreview.ts`, `projectHistory.ts`).
- **`/dotnet/src/Conlanger.SDK`** (`net10.0`) — Plugin contracts (`IPlugin`, `IPluginAction`, `ILabContext`), pipeline interfaces (`ISyntaxGenerator`, `IPhonoRule`, `IMorphologyRealizer`, `IOrthographyRenderer`), and Schema v2 `LanguageProject` DTOs.
- **`/dotnet/src/Conlanger.Core`** (`net10.0`) — Complete C# linguistics engine (`PhonologyEngine`, `MorphologyAndSyntax`, `OrthographyAndGenerator`, `WritingSystemEngine`, `TreeDiagramEngine`, `FontCompiler`, `CorpusAnalyticsEngine`, `LinguisticTools`, `SketchExporter`, `ProjectFactory`).
- **`/dotnet/src/Conlanger.PluginHost`** (`net10.0`) — Isolated collectible `AssemblyLoadContext` runner executing plugins out-of-process with timeout protection.
- **`/dotnet/src/Conlanger.Desktop`** (`net10.0-windows`, WPF) — MVVM desktop application (`MainViewModel`, `IpaAudioPlayer`, `ProjectServices`, `ThemeService` with Win32 DWM interop, Light/Dark `ResourceDictionary` themes, runtime `GridSplitter` panels across all 9 Visual Studio XAML Designer-compatible tab views).
- **`/dotnet/plugins/`** & **`/dotnet/templates/`** — First-party `EvolutionSimPlugin` and `GraphvizPlugin` targeting `Conlanger.SDK`, plus the `dotnet new conlanger-plugin` template pack.
- **`/dotnet/tests/Conlanger.Tests`** (`net10.0`, xUnit) — Automated unit test suite covering phonology/harmony/tone sandhi, non-linear morphology, alignment/polypersonal/CFG syntax, diachronic/comparative tree/discourse engines, numeral systems (including Sumerian base-60), writing-system shaping & `.ttf` font compilation, corpus & lexicon analytics, visual tree layout & SVG export, derivational tools, phrase composer, paradigm matrices, and sketch export.

---

## Overall Progress Mini-Roadmap

- [x] **Unified Schema v2 Core**: Feature-driven phonology, prosody/tone sandhi, linear & non-linear morphology, alignment/CFG syntax, and context-aware orthography across C# and TypeScript.
- [x] **Authoring & Analytical Tools**: Swadesh seeder, derivational word formation, Numeral & Counting System generator, Interactive Phrase / Gloss Composer, Discourse engine, Diachronic Evolution & Comparative Family Tree, and full Paradigm Matrix export.
- [x] **Custom Writing Systems & IPA Speech**: 3-layer vector script shaping engine (LTR/RTL/vertical/boustrophedon + SVG export) and real-time Klatt-style articulatory IPA speech synthesis with de-essed fricatives and softened stops.
- [x] **Dual-Platform UX & Extensibility**: 9-tab studio on Web and WPF Desktop, Light/Dark themes with Win32 title-bar sync, runtime WPF `GridSplitter` panel resizing, grammar sketch exports (`.md`/`.html`), and isolated `.NET` SDK plugins.
- [x] **Visual Syntax & Family Tree Diagrams**: Interactive node-graph canvas for CFG syntax trees and diachronic family trees alongside text trees with SVG export.
- [x] **Font Compiler & Corpus Analytics**: Direct binary `.ttf` font compilation from Layer 2/3 vector glyphs and lexicon/corpus Zipf frequency, distribution, & homophone diagnostics.
- [x] **Intonation Contours & Plugin Templates**: Sentence-level pitch/prosody envelopes in the IPA synthesizer and `dotnet new conlanger-plugin` starter templates for third-party plugins.
- [x] **Structured Menu Bar, Preferences, Express Wizard & Basic Mode**: Top application menus, quick toolbar, configurable Preferences, guided Express Wizard + Preset Blender, Basic/Advanced tab filtering, toggleable Bottom Stepper, plain-English tooltips, and themed Dark Mode WPF menus/popups.
- [x] **Declarative Packs, Pack Builder & Neutral Studio Workbench (`v2.1.0`)**: Cross-platform `.clplugin.json` packs with Diff Preview & Undo, One-Click Pack Builder Wizard, 4 bundled sample packs, Neutral Studio Workbench Light/Dark theme with flat underline tabs and top-bar theme toggle, and `Ctrl+K` Quick Jump Command Palette across Web and WPF.
- [x] **23 Language Presets & Multi-Script Showcase (`v2.2.0`)**: Added **Mongolian** (`TTB_LTR` cursive Traditional Vertical Script + vowel harmony), **Middle Egyptian** (Egyptian Hieroglyphs + Afroasiatic VSO), **Coptic Egyptian** (Coptic Alphabet + prefixal tense-aspect), and **Navajo** (lateral affricates, ejectives, nasal/high-tone vowels, sibilant harmony), with full Express Wizard ScriptLook options and Klatt IPA synthesis (`ɢ`, `tɬ`).

---

## Screenshots

*WPF Desktop (`v2.1.0`, Neutral Studio Workbench Light Mode — Korean preset)*

<table>
  <tr>
    <td width="50%" align="center">
      <img src="assets/rtclv2_3-syntax.png" alt="Syntax tab showing typology controls, phrase composer, and syntax tree diagram" />
      <br /><strong>Syntax</strong>
    </td>
    <td width="50%" align="center">
      <img src="assets/rtclv2_5-writing.png" alt="Writing Systems tab showing Hangul featural syllable blocks and the vector glyph and anchor editor" />
      <br /><strong>Writing Systems (Vector Shaping)</strong>
    </td>
  </tr>
</table>

<details>
<summary>More screenshots (Phonology, Morphology, Orthography, Output)</summary>

<br />

<table>
  <tr>
    <td width="50%" align="center">
      <img src="assets/rtclv2_1-phon.png" alt="Phonology & Phonotactics tab showing phoneme inventories, syllable templates, and rewrite rules" />
      <br /><strong>Phonology &amp; Phonotactics</strong>
    </td>
    <td width="50%" align="center">
      <img src="assets/rtclv2_2-morph.png" alt="Morphology & Lexicon tab showing inflection rules, lexicon table, and realization preview" />
      <br /><strong>Morphology &amp; Lexicon</strong>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="assets/rtclv2_4-orthography.png" alt="Orthography tab showing context-sensitive grapheme rules and exception mappings" />
      <br /><strong>Orthography</strong>
    </td>
    <td width="50%" align="center">
      <img src="assets/rtclv2_6-output.png" alt="Output & Generator tab showing word generator, sentence corpus generator, and preview controls" />
      <br /><strong>Output &amp; Generator</strong>
    </td>
  </tr>
</table>

</details>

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

### Packaging & GitHub Releases
- **Web Static Bundle (`dist/`)**: Running `npm run build` outputs a self-contained static site into `dist/` (configured with `base: './'` for GitHub Pages, CDN hosting, or serving locally with `npx serve dist`).
- **Automated CI & Releases (`.github/workflows/`)**:
  - `ci.yml` typechecks and builds the Web app and runs `dotnet test` + Release build on Windows on every push/PR.
  - Pushing a version tag (`git tag v2.2.1 && git push origin v2.2.1`) runs `release.yml`, packaging both `conlanger-web-v*.zip` and the self-contained Windows portable bundle `conlanger-desktop-win-x64-v*.zip` (including `Conlanger.PluginHost`, first-party plugins, and templates) into a GitHub Release.
  - `pages.yml` can be triggered manually from GitHub **Actions** to publish `dist/` to GitHub Pages.

