# Conlanger (.NET 10 LTS)

Clean, unified C# / WPF solution sharing Schema v2 `.clproj.json` compatibility with the web workspace, built for offline local compilation and full Visual Studio 2026 XAML Designer support.

## Solution Architecture

- **`src/Conlanger.SDK`** (`net10.0`) — Zero-dependency plugin contracts (`IPlugin`, `IPluginAction`, `ILabContext`), extensible linguistics pipeline interfaces (`ISyntaxGenerator`, `IPhonoRule`, `IMorphologyRealizer`, `IOrthographyRenderer`), and the unified Schema v2 `LanguageProject` DTOs (including lexeme glosses, etymology, irregulars, semantic tags, and proto-forms).
- **`src/Conlanger.Core`** (`net10.0`) — Complete linguistics engine:
  - `PhonologyEngine.cs`: Distinctive features, weighted maximal-onset syllabification, phonotactics, stress assignment, ordered feature/natural-class rewrite rules (`∅` epenthesis/deletion, α-harmony, Chao tone sandhi).
  - `MorphologyAndSyntax.cs`: Prefix/suffix/infix/circumfix/template morphology, irregular overrides, all 6 word orders, `NomAcc`/`ErgAbs`/`Tripartite` alignment, polypersonal/pro-drop/lexical-class agreement, recursive clauses, CFG rules, and Leipzig IGT formatting.
  - `OrthographyAndGenerator.cs`: Context-aware orthography, `WordGenerator` (weighted templates, optional syllable hyphenation), and central `ProjectValidator` (covering writing-system glyph coverage).
  - `WritingSystemEngine.cs`: 3-layer shaping graph (`LTR`, `RTL`, `TTB_LTR`, `TTB_RTL`, `Boustrophedon`), cursive anchor bonding, featuric assembly rules, SVG export, and 10 language-tailored script presets.
  - `DiachronicAndDiscourse.cs`: Historical sound-change simulation, proto-form tracing, cognate diffs, and multi-sentence entity-tracking discourse generation.
  - `LinguisticTools.cs`: Derivational word formation (`Compound`/`Prefix`/`Suffix`), Swadesh core lexicon seeder, and the `PhraseComposer` (slot & freeform gloss-prompt realization).
  - `SketchExporter.cs`: Unified Markdown (`.md`) and self-contained printable HTML (`.html`, with embedded custom-script `<svg>`) reference grammar & dictionary export.
- **`src/Conlanger.PluginHost`** (`net10.0`) — Isolated collectible `AssemblyLoadContext` runner executing plugins out-of-process with timeout protection directly against `LanguageProject` JSON.
- **`src/Conlanger.Desktop`** (`net10.0-windows`, WPF) — MVVM desktop studio featuring 9 XAML views (`PhonologyTab`, `MorphologyTab`, `SyntaxTab`, `OrthographyTab`, `WritingSystemsTab`, `EvolutionTab`, `OutputTab`, `InspectorsTab`, `ExtensionsTab`), versioned backups, CSV/JSON lexicon import/export, and `IpaAudioPlayer` (zero-dependency Klatt-style source-filter PCM WAV synthesizer with de-esser via `System.Media.SoundPlayer`).
- **`plugins/EvolutionSimPlugin`** & **`plugins/GraphvizPlugin`** (`net10.0`) — First-party plugins targeting `Conlanger.SDK` directly.
- **`tests/Conlanger.Tests`** (`net10.0`, xUnit) — Unit tests covering phonology/harmony/tone sandhi, non-linear morphology, alignment/CFG/recursive syntax, diachronic evolution, discourse, preset writing systems, Swadesh/compounding tools, phrase composition, sketch export, and hyphenation.

## Build & Run (Local Windows + Visual Studio 2026)

```bash
dotnet restore Conlanger.sln
dotnet test Conlanger.sln
dotnet build Conlanger.sln -c Release
dotnet run --project src/Conlanger.Desktop
```
