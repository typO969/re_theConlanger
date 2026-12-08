# Conlanger (.NET 10 LTS)

Clean, unified C# / WPF solution sharing Schema v2 `.clproj.json` compatibility with the web workspace, built for offline local compilation and full Visual Studio 2026 XAML Designer support.

## Solution Architecture

- **`src/Conlanger.SDK`** (`net10.0`) — Zero-dependency plugin contracts (`IPlugin`, `IPluginAction`, `ILabContext`), extensible linguistics pipeline interfaces (`ISyntaxGenerator`, `IPhonoRule`, `IMorphologyRealizer`, `IOrthographyRenderer`), and the unified Schema v2 `LanguageProject` DTOs (including lexeme glosses, etymology, irregulars, semantic tags, and proto-forms).
- **`src/Conlanger.Core`** (`net10.0`) — Complete linguistics engine:
  - `PhonologyEngine.cs`: Distinctive features, weighted maximal-onset syllabification, phonotactics, stress assignment, ordered feature/natural-class rewrite rules (`∅` epenthesis/deletion, α-harmony, Chao tone sandhi).
  - `MorphologyAndSyntax.cs`: Prefix/suffix/infix/circumfix/template morphology, irregular overrides, all 6 word orders, `NomAcc`/`ErgAbs`/`Tripartite` alignment, polypersonal/pro-drop/lexical-class agreement, recursive clauses, CFG rules, and Leipzig IGT formatting.
  - `OrthographyAndGenerator.cs`: Context-aware orthography, `WordGenerator` (weighted templates, optional syllable hyphenation), and central `ProjectValidator` (covering writing-system glyph coverage).
  - `WritingSystemEngine.cs`: 3-layer shaping graph (`LTR`, `RTL`, `TTB_LTR`, `TTB_RTL`, `Boustrophedon`), cursive anchor bonding, featuric assembly rules, SVG export, and 11 language-tailored script presets (including Ancient Sumerian cuneiform logograms).
  - `FontCompiler.cs`: Binary TrueType SFNT (`.ttf`) compiler converting Layer 2/3 vector SVG glyphs to stroke ribbons with BMP Unicode + PUA (`U+E000+`) mappings plus OpenType `GSUB` (`init`/`medi`/`fina` contextual variants, `liga` ligatures) and `GPOS` (`kern`) tables.
  - `TreeDiagramEngine.cs`: Hierarchical CFG syntax-tree and diachronic comparative family-tree node/edge layout + SVG exporter.
  - `CorpusAnalytics.cs`: Lexicon & corpus statistics (TTR, Guiraud R, POS/phoneme/syllable distributions, Zipf rank comparison, homophone/homograph collision detection, and Markdown export).
  - `DiachronicAndDiscourse.cs`: Historical sound-change simulation, proto-form tracing, cognate diffs, and multi-sentence entity-tracking discourse generation.
  - `LinguisticTools.cs`: Derivational word formation (`Compound`/`Prefix`/`Suffix`), Swadesh core lexicon seeder, flexible base-N / sexagesimal Numeral & Counting generator, and the `PhraseComposer`.
  - `SketchExporter.cs`: Unified Markdown (`.md`) and self-contained printable HTML (`.html`, with optional embedded compiled `.ttf` `@font-face` webfont + custom-script `<svg>`) reference grammar & dictionary export.
  - `ExpressLanguageBuilder.cs`: Guided plain-English language recipe builder (`BuildFromRecipe`) and multi-preset Sound × Grammar × Script remixer (`BlendPresets`).
- **`src/Conlanger.PluginHost`** (`net10.0`) — Isolated collectible `AssemblyLoadContext` runner executing plugins out-of-process with timeout protection directly against `LanguageProject` JSON.
- **`src/Conlanger.Desktop`** (`net10.0-windows`, WPF) — MVVM desktop studio featuring a full top `Menu` bar (`File`, `Edit`, `Project`, `Mode`, `View`, `Help`), compact 4-icon toolbar (`Open`, `Save`, `Undo`, `Settings`) + `Basic | Advanced` mode toggle, `PreferencesWindow`, `ExpressWizardWindow` (Express Wizard + Preset Blender), toggleable Bottom Stepper bar, plain-English tooltips across all 9 XAML views (`PhonologyTab`, `MorphologyTab`, `SyntaxTab`, `OrthographyTab`, `WritingSystemsTab`, `EvolutionTab`, `OutputTab`, `InspectorsTab`, `ExtensionsTab`) with runtime draggable `GridSplitter` handles + persistent window/split/UI layout across `%LocalAppData%\Conlanger\settings.json`, fully themed Dark Mode dropdowns/`ComboBox`/`MenuItem`/`ContextMenu` templates, versioned backups, CSV/JSON lexicon import/export, and `IpaAudioPlayer` (zero-dependency Klatt-style source-filter PCM WAV synthesizer & one-click `.wav` export with de-esser and sentence intonation contours via `System.Media.SoundPlayer`).
- **`plugins/EvolutionSimPlugin`** & **`plugins/GraphvizPlugin`** (`net10.0`) — First-party plugins targeting `Conlanger.SDK` directly.
- **`templates/`** — `dotnet new conlanger-plugin` template pack (`dotnet new install ./templates/conlanger-plugin`) for scaffolding third-party `Conlanger.SDK` plugins.
- **`tests/Conlanger.Tests`** (`net10.0`, xUnit) — Unit tests covering phonology/harmony/tone sandhi, non-linear morphology, alignment/CFG/recursive syntax, diachronic evolution, discourse, preset writing systems, `.ttf` font compilation, corpus analytics, visual tree SVG export, Swadesh/compounding/numeral tools, phrase composition, sketch export, Express Language Wizard, Preset Blender, and hyphenation.

## Build & Run (Local Windows + Visual Studio 2026)

```bash
dotnet restore Conlanger.sln
dotnet test Conlanger.sln
dotnet build Conlanger.sln -c Release
dotnet run --project src/Conlanger.Desktop
```
