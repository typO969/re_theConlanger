using System.Collections.ObjectModel;
using System.ComponentModel;
using System.IO;
using System.Windows;
using System.Windows.Input;
using System.Windows.Media;
using Conlanger.Core;
using Conlanger.Desktop.Services;
using Conlanger.SDK;

namespace Conlanger.Desktop.ViewModels;

public sealed class RenderedGlyphItem
{
    public double X { get; init; }
    public double Y { get; init; }
    public double Scale { get; init; }
    public Geometry PathGeometry { get; init; } = Geometry.Empty;
    public IReadOnlyList<Geometry> ExtraGeometries { get; init; } = Array.Empty<Geometry>();
    public string TokenLabel { get; init; } = "";
    public string Variant { get; init; } = "";
    public double EnterX { get; init; }
    public double EnterY { get; init; }
    public double ExitX { get; init; }
    public double ExitY { get; init; }
}

public sealed record ParadigmMatrixRow(string FeatureCombo, string UnderlyingForm, string SurfaceForm, string Orthography, string Origin);

public sealed record PendingPluginChangeSet(
    string PluginName,
    string ActionTitle,
    string SummaryLine,
    string ValidationSummary,
    string CapabilityWarning,
    ProjectDiffResult Diff
);

public sealed class HistoricalBranchConfigRow : ViewModelBase
{
    private string _name;
    private string _presetId;
    private bool _useCustomProjectRules;
    private readonly Action _onChanged;

    public string Id { get; }

    public HistoricalBranchConfigRow(string id, string name, string presetId, bool useCustomProjectRules, Action onChanged)
    {
        Id = id;
        _name = name;
        _presetId = presetId;
        _useCustomProjectRules = useCustomProjectRules;
        _onChanged = onChanged;
    }

    public string Name
    {
        get => _name;
        set { if (SetField(ref _name, value)) _onChanged(); }
    }

    public string PresetId
    {
        get => _presetId;
        set { if (SetField(ref _presetId, value)) _onChanged(); }
    }

    public bool UseCustomProjectRules
    {
        get => _useCustomProjectRules;
        set { if (SetField(ref _useCustomProjectRules, value)) _onChanged(); }
    }
}

public sealed record ComparativeCognateDisplayRow(
    string Lemma,
    string Pos,
    string ProtoUr,
    string Branch1Summary,
    string Branch2Summary,
    string Branch3Summary
);

public sealed class PipelineOptionItem(string id, string name, string description)
{
    public string Id { get; } = id;
    public string Name { get; } = name;
    public string Description { get; } = description;
}

public sealed class PipelinePhonoRuleItem(string id, string name, string description, bool isEnabled, Action onChanged) : ViewModelBase
{
    private bool _isEnabled = isEnabled;
    public string Id { get; } = id;
    public string Name { get; } = name;
    public string Description { get; } = description;

    public bool IsEnabled
    {
        get => _isEnabled;
        set
        {
            if (SetField(ref _isEnabled, value))
                onChanged();
        }
    }
}

public sealed class PluginActionArgRow : ViewModelBase
{
    private string _value;
    public string Key { get; }
    public string Label { get; }
    public PluginArgType ArgType { get; }
    public bool Required { get; }
    public string Description { get; }
    public IReadOnlyList<string>? Choices { get; }

    public PluginActionArgRow(PluginArgSpec spec)
    {
        Key = spec.Key;
        Label = spec.Label;
        ArgType = spec.Type;
        Required = spec.Required;
        Description = spec.Description;
        Choices = spec.Choices;
        _value = spec.DefaultValue?.ToString() ?? "";
    }

    public string Value
    {
        get => _value;
        set => SetField(ref _value, value);
    }
}

public sealed class MainViewModel : ViewModelBase
{
    private readonly ProjectHistory _history = new();
    private readonly PipelineRegistry _pipelineRegistry;
    private readonly LangEngine _engine;
    private readonly bool _isDesignMode;
    private bool _isSyncingCollections;
    private LanguageProject _project;
    private CancellationTokenSource? _autosaveCts;
    private AppPreferences _preferences;
    private int _activeTabIndex;

    private static readonly string[] StepperTabTitles =
    [
        "Phonology & Phonotactics",
        "Morphology & Lexicon",
        "Syntax",
        "Orthography",
        "Writing Systems",
        "Output & Generator",
        "Inspectors",
        "Extensions & Pipeline",
        "Evolution"
    ];

    private string _currentFileName = "(unsaved)";
    private string _currentFilePath = "";
    private string _autosaveTime = "";
    private string _statusMessage = "Ready";
    private int _errorCount;
    private int _warningCount;
    private bool _isDarkTheme = ThemeService.CurrentTheme == AppThemeMode.Dark;

    // Phonology tab state
    private string _newPhonemeSymbol = "";
    private int _newPhonemeWeight = 1;
    private bool _newAllowOnset = true;
    private bool _newAllowCoda = true;
    private bool _showFeatureEditor;
    private string _newTemplatePattern = "CCV";
    private int _newTemplateWeight = 1;
    private string _newRuleName = "Voicing assimilation";
    private string _newRuleTarget = "s";
    private string _newRuleReplacement = "z";
    private string _newRulePrev = "";
    private string _newRuleNext = "";
    private string _newRuleCond = "";
    private PhonologyRuleSpec? _selectedRule;
    private string _testWordUr = "a s a";
    private string _derivationResult = "";

    // Morphology tab state
    private string _newLexLemma = "";
    private string _newLexPos = "N";
    private string _newLexUr = "";
    private string _newLexClass = "";
    private string _newLexSpelling = "";
    private string _newLexIrregulars = "";
    private string _newLexProtoUr = "";
    private string _newLexSemanticTags = "";
    private string _newLexGloss = "";
    private string _newLexEtymology = "";
    private DerivationalMode _selectedDerivMode = DerivationalMode.Compound;
    private string _derivBase1 = "";
    private string _derivSecondOrAffix = "";
    private string _derivNewLemma = "";
    private string _derivNewPos = "N";
    private string _derivNewGloss = "";
    private string _derivStatusMessage = "";

    // Evolution tab state
    private IReadOnlyList<DiachronicPresetSpec> _diachronicPresets = DiachronicEngine.GetPresets();
    private string _selectedDiachronicPresetId = "great-vowel-shift";
    private string _newDiachronicName = "";
    private string _newDiachronicEra = "Era 1";
    private string _newDiachronicTarget = "";
    private string _newDiachronicReplacement = "";
    private string _newDiachronicPrev = "";
    private string _newDiachronicNext = "";
    private string _newDiachronicCond = "";
    private string _protoTestUr = "ˈk n iː x t";
    private string _protoTraceOutput = "";
    private string _evolutionDeltaSummary = "";
    private string _daughterLanguageName = "";
    private bool _preserveHistoricalSpelling = true;

    // Discourse tab state
    private int _discourseSentenceCount = 4;
    private int _discourseApproxWords = 6;
    private bool _discourseUseSemantics = true;
    private bool _discourseTrackDefiniteness = true;
    private bool _discourseUsePronouns = true;
    private bool _discourseUseConnectives = true;
    private string _discourseParagraphText = "";
    private string _discourseEntitiesSummary = "";
    private string _newAffixName = "";
    private string _newAffixPos = "N";
    private string _newAffixFeatName = "Number";
    private string _newAffixFeatVal = "Pl";
    private string _newAffixForm = "-i";
    private string _newAffixCondition = "";
    private bool _newAffixIsPrefix;
    private AffixType _newAffixType = AffixType.Suffix;
    private string _morphPreviewLemma = "person";
    private string _morphPreviewPos = "N";
    private string _morphPreviewFeatName = "Number";
    private string _morphPreviewFeatVal = "Pl";
    private string _morphPreviewOutput = "";

    // Numeral generator state
    private int _testNumeralValue = 27;
    private bool _testNumeralOrdinal;
    private string _numeralTestOutput = "";
    private string _numeralSeedStatus = "";

    // Comparative tree state
    private string _comparativeTreeText = "";

    // Syntax tab state
    private int _syntaxPreviewSeed = 1;
    private int _syntaxApproxWords = 6;
    private string _syntaxMoodPreview = "Decl";
    private string _syntaxVoicePreview = "Auto";
    private string _syntaxTensePreview = "Pres";
    private string _syntaxWrittenPreview = "";
    private string _syntaxSurfacePreview = "";
    private string _syntaxIgtPreview = "";
    private string _syntaxLinearPreview = "";
    private string _syntaxTreeSummary = "";

    // Phrase / Gloss Composer state
    private string _composerSubjLemma = "";
    private string _composerSubjDetLemma = "";
    private string _composerSubjAdjLemma = "";
    private string _composerVerbLemma = "";
    private string _composerObjLemma = "";
    private string _composerObjDetLemma = "";
    private string _composerObjAdjLemma = "";
    private string _composerSubjNumber = "Sing";
    private string _composerObjNumber = "Sing";
    private string _composerTense = "Pres";
    private string _composerMood = "Decl";
    private string _composerVoice = "Active";
    private string _composerGlossPrompt = "";
    private string _composerWrittenOutput = "";
    private string _composerSurfaceOutput = "";
    private string _composerIgtOutput = "";
    private string _composerTreeOutput = "";
    private string _composerStatus = "";

    // Orthography tab state
    private string _newOrthPhone = "";
    private string _newOrthGrapheme = "";
    private string _newOrthPrev = "";
    private string _newOrthNext = "";
    private string _newExInput = "";
    private string _newExOutput = "";
    private string _orthPreviewInput = "ʃika taka";
    private string _orthPreviewOutput = "";
    private string _orthPreviewTokens = "";

    // Writing Systems tab state
    private bool _useEngineLayer1;
    private string _shapingInput = "shika taka person";
    private int _wsEngineSeed = 1;
    private string _layer1SourceDisplay = "";
    private string _layer1TokensSummary = "";
    private bool _showAnchors = true;
    private string _selectedGlyphId = "a";
    private string _newGlyphId = "";
    private string _newFeaturicName = "Inter-word Dot";
    private string _newFeaturicTarget = "*";
    private string _newFeaturicContext = "initial";
    private string _newFeaturicPath = "M 48 8 A 3 3 0 1 0 54 8 A 3 3 0 1 0 48 8";
    private double _canvasWidth = 760;
    private double _canvasHeight = 340;
    private string _selectedGlyphVariant = "Default";

    // Output tab state
    private int _sampleCount = 5;
    private int _outputApproxWords = 6;
    private string _outputSeedText = "";
    private string _constraintFeatName = "Tense";
    private string _constraintFeatVal = "Past";
    private string _outputMoodFilter = "Decl";
    private string _outputVoiceFilter = "Auto";
    private string _batchOutputText = "";
    private double _outputScriptCanvasWidth = 640;
    private double _outputScriptCanvasHeight = 140;
    private string _outputScriptSource = "";
    private int _wordCount = 15;
    private int _syllablesPerWord = 2;
    private string _generatedWordsText = "";

    // Inspectors tab state
    private string _selectedInspectorLexeme = "person";
    private string _inspectorLexemeText = "";
    private string _inspectorSyntaxTreeText = "";
    private string _inspectorPhonologyTraceText = "";

    // Visual Syntax & Comparative Phylogeny state
    private double _syntaxTreeCanvasWidth = 420;
    private double _syntaxTreeCanvasHeight = 260;
    private string _syntaxTreeVisualSource = "Syntax Preview Tree";
    private VisualSyntaxTreeLayout? _latestSyntaxTreeLayout;
    private double _familyTreeCanvasWidth = 520;
    private double _familyTreeCanvasHeight = 230;
    private FamilyTreeDiagramLayout? _latestFamilyTreeLayout;

    // Intonation Contour & Compiled Font & Corpus Analytics state
    private IpaAudioPlayer.IntonationContour _selectedIntonationContour = IpaAudioPlayer.IntonationContour.Auto;
    private string _compiledFontSummary = "Compile glyph contours to an installable .ttf file (Single chars → Unicode, multi-char → PUA U+E000+).";
    private readonly List<(string Written, string Surface)> _lastBatchCorpus = new();
    private CorpusAnalyticsReport? _latestAnalytics;
    private string _analyticsOverviewText = "";
    private string _analyticsUnusedText = "(none)";

    // Extensions tab state
    private DiscoveredPlugin? _selectedPlugin;
    private DiscoveredAction? _selectedAction;
    private ExecutedPluginOutput? _selectedPluginOutput;
    private string _pluginLogsText = "";
    private string _newPluginFolderPath = "";
    private string? _selectedCustomPluginFolder;
    private PendingPluginChangeSet? _pendingPluginChanges;

    public MainViewModel()
    {
        _isDesignMode = DesignerProperties.GetIsInDesignMode(new DependencyObject());
        _preferences = _isDesignMode ? new AppPreferences() : ThemeService.GetPreferencesSnapshot();
        IpaAudioPlayer.EnableDeEsser = _preferences.EnableAudioDeEsser;
        IpaAudioPlayer.VoiceProfile = ParseVoiceProfile(_preferences.VoiceProfile);
        IpaAudioPlayer.SpeechRate = _preferences.SpeechRate;
        _selectedIntonationContour = ParseIntonationStyle(_preferences.DefaultIntonationStyle);

        _pipelineRegistry = PipelineRegistry.CreateDefaultWithPlugins();
        _engine = new LangEngine(_pipelineRegistry);
        _project = ProjectFactory.CreateStarterProject();
        _history.PushSnapshot(_project);

        NewProjectCommand = new AsyncRelayCommand(ResetProjectAsync);
        LoadEnglishPresetCommand = new RelayCommand(LoadEnglishPreset);
        LoadTop10PresetCommand = new RelayCommand(LoadTop10Preset);
        LoadPresetByIdCommand = new RelayCommand(p => { if (p is string id) LoadTop10PresetById(id); });
        UndoCommand = new RelayCommand(Undo, () => _history.CanUndo);
        RedoCommand = new RelayCommand(Redo, () => _history.CanRedo);
        RefreshAllCommand = new RelayCommand(() => RefreshDerivedViews(forceValidation: true));
        ToggleThemeCommand = new RelayCommand(ToggleTheme);
        OpenRecentCommand = new AsyncRelayCommand(p => OpenRecentAsync(p as RecentProjectRecord));
        RestoreBackupCommand = new AsyncRelayCommand(p => RestoreBackupAsync(p as BackupSnapshotRecord));
        PreviousTabCommand = new RelayCommand(() => ActiveTabIndex--, () => CanGoPrevTab);
        NextTabCommand = new RelayCommand(() => ActiveTabIndex++, () => CanGoNextTab);
        SetBasicModeCommand = new RelayCommand(() => IsBasicMode = true);
        SetAdvancedModeCommand = new RelayCommand(() => IsBasicMode = false);
        ToggleWorkspaceModeCommand = new RelayCommand(() => IsBasicMode = !IsBasicMode);
        ToggleToolbarCommand = new RelayCommand(() => ShowQuickToolbar = !ShowQuickToolbar);
        ToggleToolbarLabelsCommand = new RelayCommand(() => ShowToolbarLabels = !ShowToolbarLabels);
        ToggleBottomStepperCommand = new RelayCommand(() => ShowBottomStepper = !ShowBottomStepper);
        ToggleDiagnosticsBarCommand = new RelayCommand(() => ShowDiagnosticsBar = !ShowDiagnosticsBar);

        AddConsonantCommand = new RelayCommand(() => AddPhoneme("C"), () => !string.IsNullOrWhiteSpace(NewPhonemeSymbol));
        AddVowelCommand = new RelayCommand(() => AddPhoneme("V"), () => !string.IsNullOrWhiteSpace(NewPhonemeSymbol));
        RemovePhonemeCommand = new RelayCommand(p => RemovePhoneme(p as Phoneme));
        ToggleFeatureEditorCommand = new RelayCommand(() => ShowFeatureEditor = !ShowFeatureEditor);
        AddTemplateCommand = new RelayCommand(AddTemplate, () => !string.IsNullOrWhiteSpace(NewTemplatePattern));
        RemoveTemplateCommand = new RelayCommand(p => RemoveTemplate(p as SyllableTemplate));
        AddRuleCommand = new RelayCommand(AddPhonoRule, () => !string.IsNullOrWhiteSpace(NewRuleName));
        RemoveRuleCommand = new RelayCommand(p => RemovePhonoRule(p as PhonologyRuleSpec));
        MoveRuleUpCommand = new RelayCommand(p => MovePhonoRule(p as PhonologyRuleSpec, -1));
        MoveRuleDownCommand = new RelayCommand(p => MovePhonoRule(p as PhonologyRuleSpec, 1));
        TestDerivationCommand = new RelayCommand(RunDerivationPreview);

        AddLexemeCommand = new RelayCommand(AddLexeme, () => !string.IsNullOrWhiteSpace(NewLexLemma));
        RemoveLexemeCommand = new RelayCommand(p => RemoveLexeme(p as LexemeEntry));
        DeriveLexemeCommand = new RelayCommand(CreateDerivedLexeme);
        SeedSwadeshCommand = new RelayCommand(SeedCoreSwadeshLexicon);
        AddAffixCommand = new RelayCommand(AddAffix, () => !string.IsNullOrWhiteSpace(NewAffixName));
        RemoveAffixCommand = new RelayCommand(p => RemoveAffix(p as AffixEntry));
        MoveAffixUpCommand = new RelayCommand(p => MoveAffix(p as AffixEntry, -1));
        MoveAffixDownCommand = new RelayCommand(p => MoveAffix(p as AffixEntry, 1));
        RefreshMorphPreviewCommand = new RelayCommand(RefreshMorphPreview);
        PronounceMorphPreviewCommand = new RelayCommand(() => IpaAudioPlayer.PlayIpaAsync(MorphPreviewOutput));
        PronounceLexemeCommand = new RelayCommand(p => { if (p is LexemeEntry le) IpaAudioPlayer.PlayIpaAsync((le.UR ?? "").Replace(" ", "", StringComparison.Ordinal)); });
        SeedNumeralsCommand = new RelayCommand(SeedNumeralRoots);
        PronounceNumeralCommand = new RelayCommand(() => IpaAudioPlayer.PlayIpaAsync(NumeralTestOutput));
        PronounceNumeralRowCommand = new RelayCommand(p => { if (p is NumeralEntryResult n) IpaAudioPlayer.PlayIpaAsync(n.SurfaceForm); });

        SampleSyntaxSeedCommand = new RelayCommand(() => { SyntaxPreviewSeed++; RefreshSyntaxPreview(); });
        PronounceSyntaxCommand = new RelayCommand(() => IpaAudioPlayer.PlayIpaAsync(SyntaxSurfacePreview, SelectedIntonationContour, SyntaxWrittenPreview));
        ComposePhraseCommand = new RelayCommand(() => ComposePhraseFromUi(focusVisualTree: true));
        PronounceComposerCommand = new RelayCommand(() => IpaAudioPlayer.PlayIpaAsync(ComposerSurfaceOutput, SelectedIntonationContour, ComposerWrittenOutput));

        AddOrthRuleCommand = new RelayCommand(AddOrthRule, () => !string.IsNullOrWhiteSpace(NewOrthPhone));
        RemoveOrthRuleCommand = new RelayCommand(p => RemoveOrthRule(p as OrthRuleEntry));
        AddOrthExceptionCommand = new RelayCommand(AddOrthException, () => !string.IsNullOrWhiteSpace(NewExInput));
        RemoveOrthExceptionCommand = new RelayCommand(p => RemoveOrthException(p as OrthExceptionEntry));
        RefreshOrthPreviewCommand = new RelayCommand(RefreshOrthPreview);

        ApplyRtlPresetCommand = new RelayCommand(() => ApplyWritingPreset("rtl-western"));
        ApplyVerticalPresetCommand = new RelayCommand(() => ApplyWritingPreset("vertical-mongolian"));
        ApplyBoustrophedonPresetCommand = new RelayCommand(() => ApplyWritingPreset("boustrophedon"));
        ApplyLanguageWritingPresetCommand = new RelayCommand(ApplyLanguageWritingPreset);
        NextEngineSeedCommand = new RelayCommand(() => { WsEngineSeed++; RefreshWritingCanvas(); });
        AddGlyphCommand = new RelayCommand(AddCustomGlyph, () => !string.IsNullOrWhiteSpace(NewGlyphId));
        AutoFillMissingGlyphsCommand = new RelayCommand(AutoFillMissingGlyphs);
        UndoSelectedGlyphStrokeCommand = new RelayCommand(UndoSelectedGlyphStroke);
        ClearSelectedGlyphPathCommand = new RelayCommand(ClearSelectedGlyphPath);
        AddFeaturicRuleCommand = new RelayCommand(AddFeaturicRule, () => !string.IsNullOrWhiteSpace(NewFeaturicName) && !string.IsNullOrWhiteSpace(NewFeaturicPath));
        RemoveFeaturicRuleCommand = new RelayCommand(p => RemoveFeaturicRule(p as FeaturicAssemblyRule));

        GenerateBatchCommand = new RelayCommand(GenerateBatchSentences);
        PronounceCorpusCommand = new RelayCommand(PronounceFirstCorpusSentence);
        AnalyzeCorpusCommand = new RelayCommand(RunCorpusAnalytics);
        GenerateWordsCommand = new RelayCommand(GenerateWords);
        RefreshInspectorsCommand = new RelayCommand(RefreshInspectors);
        PronounceInspectorCommand = new RelayCommand(PronounceInspectorLexeme);

        LoadDiachronicPresetReplaceCommand = new RelayCommand(() => LoadDiachronicPreset(replace: true));
        LoadDiachronicPresetAppendCommand = new RelayCommand(() => LoadDiachronicPreset(replace: false));
        AddDiachronicRuleCommand = new RelayCommand(AddDiachronicRule, () => !string.IsNullOrWhiteSpace(NewDiachronicName));
        RemoveDiachronicRuleCommand = new RelayCommand(p => RemoveDiachronicRule(p as DiachronicRuleSpec));
        MoveDiachronicRuleUpCommand = new RelayCommand(p => MoveDiachronicRule(p as DiachronicRuleSpec, -1));
        MoveDiachronicRuleDownCommand = new RelayCommand(p => MoveDiachronicRule(p as DiachronicRuleSpec, 1));
        TraceProtoFormCommand = new RelayCommand(TraceProtoForm);
        LoadProtoSampleKnightCommand = new RelayCommand(() => { ProtoTestUr = "ˈk n iː x t"; TraceProtoForm(); });
        LoadProtoSampleMouseCommand = new RelayCommand(() => { ProtoTestUr = "ˈm uː s"; TraceProtoForm(); });
        SimulateEvolutionCommand = new RelayCommand(SimulateEvolution);
        ApplyEvolutionCommand = new RelayCommand(ApplyEvolution);
        AddComparativeBranchCommand = new RelayCommand(AddComparativeBranch, () => ComparativeBranches.Count < 3);
        RemoveComparativeBranchCommand = new RelayCommand(p => RemoveComparativeBranch(p as HistoricalBranchConfigRow));
        SimulateComparativeTreeCommand = new RelayCommand(SimulateComparativeTree);
        GenerateDiscourseCommand = new RelayCommand(GenerateDiscourse);

        RefreshPluginsCommand = new RelayCommand(LoadPluginsCatalog);
        AddPluginFolderCommand = new AsyncRelayCommand(() => AddCustomPluginFolderAsync(NewPluginFolderPath), () => !string.IsNullOrWhiteSpace(NewPluginFolderPath));
        RemovePluginFolderCommand = new AsyncRelayCommand(() => RemoveCustomPluginFolderAsync(SelectedCustomPluginFolder), () => !string.IsNullOrWhiteSpace(SelectedCustomPluginFolder));
        RunActionCommand = new AsyncRelayCommand(p => RunPluginActionAsync(p as DiscoveredAction));
        ApplyPendingPluginChangesCommand = new RelayCommand(ApplyPendingPluginChanges, () => _pendingPluginChanges is not null);
        DiscardPendingPluginChangesCommand = new RelayCommand(DiscardPendingPluginChanges, () => _pendingPluginChanges is not null);
        CreateStarterPackCommand = new AsyncRelayCommand(CreateStarterDeclarativePackAsync);
        SamplePackOptions = ClPluginPackEngine.CreateSamplePacks()
            .Select(p => new PipelineOptionItem(p.Id, p.Name, p.Description))
            .ToList();
        _selectedSamplePackId = SamplePackOptions.FirstOrDefault()?.Id ?? "";
        InstallSamplePackCommand = new AsyncRelayCommand(() => InstallSampleDeclarativePackAsync(SelectedSamplePackId));

        ComparativeBranches.Add(new HistoricalBranchConfigRow("b1", "Northern Branch", "grimms-law", false, SimulateComparativeTree));
        ComparativeBranches.Add(new HistoricalBranchConfigRow("b2", "Southern Branch", "romance-lenition", false, SimulateComparativeTree));

        PopulatePipelineOptions();
        SyncCollectionsFromProject();
        RefreshDerivedViews();

        if (!_isDesignMode)
        {
            _ = InitializePersistenceAndPluginsAsync();
        }
        else
        {
            ReplaceCollection(CustomPluginFolders, ProjectPersistence.LoadCustomPluginFolders());
            LoadPluginsCatalog();
        }
    }

    private async Task InitializePersistenceAndPluginsAsync()
    {
        try
        {
            var loaded = await ProjectPersistence.LoadAutosaveOrStarterAsync().ConfigureAwait(true);
            var recents = await ProjectPersistence.LoadRecentProjectsAsync().ConfigureAwait(true);
            var customFolders = await ProjectPersistence.LoadCustomPluginFoldersAsync().ConfigureAwait(true);
            var backups = ProjectPersistence.LoadBackupSnapshots();

            _project = loaded;
            _history.PushSnapshot(_project);
            ReplaceCollection(RecentProjects, recents);
            ReplaceCollection(CustomPluginFolders, customFolders);
            ReplaceCollection(BackupSnapshots, backups);
            SyncCollectionsFromProject();
            RefreshDerivedViews();
            LoadPluginsCatalog();
        }
        catch
        {
            // Keep starter workspace if startup disk read fails
        }
    }

    public LanguageProject Project
    {
        get => _project;
        private set => _project = value;
    }

    public void LoadProject(LanguageProject project, string fileName, string filePath, bool recordHistory = true)
    {
        ProjectFactory.SyncLegacyLists(project);
        _project = project;
        CurrentFileName = fileName;
        CurrentFilePath = filePath;
        if (recordHistory) _history.PushSnapshot(_project);
        GeneratedSentences.Clear();
        SyncCollectionsFromProject();
        RefreshDerivedViews();
        ScheduleAutosave();
    }

    public ObservableCollection<Phoneme> Phonemes { get; } = new();
    public ObservableCollection<Phoneme> Consonants { get; } = new();
    public ObservableCollection<Phoneme> Vowels { get; } = new();
    public ObservableCollection<SyllableTemplate> SyllableTemplates { get; } = new();
    public ObservableCollection<PhonologyRuleSpec> PhonologyRules { get; } = new();
    public ObservableCollection<LexemeEntry> Lexemes { get; } = new();
    public ObservableCollection<string> LexemeIds { get; } = new();
    public ObservableCollection<AffixEntry> Affixes { get; } = new();
    public ObservableCollection<OrthRuleEntry> OrthographyRules { get; } = new();
    public ObservableCollection<OrthExceptionEntry> OrthographyExceptions { get; } = new();
    public ObservableCollection<DiagnosticIssue> Diagnostics { get; } = new();
    public ObservableCollection<RenderedGlyphItem> ShapedGlyphs { get; } = new();
    public ObservableCollection<RenderedGlyphItem> OutputScriptGlyphs { get; } = new();
    public ObservableCollection<ShapingTraceEntry> ShapingTrace { get; } = new();
    public ObservableCollection<string> GlyphIds { get; } = new();
    public ObservableCollection<FeaturicAssemblyRule> FeaturicRules { get; } = new();
    public ObservableCollection<string> GeneratedSentences { get; } = new();
    public ObservableCollection<RecentProjectRecord> RecentProjects { get; } = new();
    public ObservableCollection<BackupSnapshotRecord> BackupSnapshots { get; } = new();

    public ObservableCollection<PipelineOptionItem> SyntaxModuleOptions { get; } = new();
    public ObservableCollection<PipelineOptionItem> MorphologyModuleOptions { get; } = new();
    public ObservableCollection<PipelineOptionItem> OrthographyModuleOptions { get; } = new();
    public ObservableCollection<PipelinePhonoRuleItem> PipelinePhonoRuleItems { get; } = new();

    public ObservableCollection<DiscoveredPlugin> Plugins { get; } = new();
    public ObservableCollection<DiscoveredAction> Actions { get; } = new();
    public ObservableCollection<PluginActionArgRow> ActionArgs { get; } = new();
    public ObservableCollection<ExecutedPluginOutput> PluginOutputs { get; } = new();
    public ObservableCollection<ProjectDiffEntry> PendingPluginDiffEntries { get; } = new();
    public ObservableCollection<string> CustomPluginFolders { get; } = new();
    public ObservableCollection<string> ActivePluginSearchPaths { get; } = new();
    public ObservableCollection<DiachronicRuleSpec> DiachronicRulesCollection { get; } = new();
    public ObservableCollection<DiachronicCognateDiff> DiachronicCognateDiffs { get; } = new();
    public ObservableCollection<DiachronicAffixDiff> DiachronicAffixDiffs { get; } = new();
    public ObservableCollection<NumeralEntryResult> NumeralTableRows { get; } = new();
    public ObservableCollection<HistoricalBranchConfigRow> ComparativeBranches { get; } = new();
    public ObservableCollection<ComparativeCognateDisplayRow> ComparativeCognateRows { get; } = new();
    public ObservableCollection<ParadigmMatrixRow> InspectorParadigmRows { get; } = new();
    public ObservableCollection<string> ComposerSubjectOptions { get; } = new();
    public ObservableCollection<string> ComposerDetOptions { get; } = new();
    public ObservableCollection<string> ComposerAdjOptions { get; } = new();
    public ObservableCollection<string> ComposerVerbOptions { get; } = new();
    public ObservableCollection<string> ComposerObjectOptions { get; } = new();
    public ObservableCollection<VisualSyntaxNodeLayout> SyntaxTreeNodes { get; } = new();
    public ObservableCollection<VisualTreeEdgeLayout> SyntaxTreeEdges { get; } = new();
    public ObservableCollection<FamilyBranchNodeLayout> FamilyTreeNodes { get; } = new();
    public ObservableCollection<VisualTreeEdgeLayout> FamilyTreeEdges { get; } = new();
    public ObservableCollection<CompiledGlyphMapping> CompiledFontMappings { get; } = new();
    public ObservableCollection<PosCountEntry> AnalyticsPosRows { get; } = new();
    public ObservableCollection<ZipfWordEntry> AnalyticsZipfRows { get; } = new();
    public ObservableCollection<PhonemeFreqEntry> AnalyticsPhoneRows { get; } = new();
    public ObservableCollection<SyllablePatternEntry> AnalyticsSyllableRows { get; } = new();
    public ObservableCollection<HomophoneCollisionEntry> AnalyticsCollisions { get; } = new();

    public IReadOnlyList<DiachronicPresetSpec> DiachronicPresets => _diachronicPresets;
    public string SelectedDiachronicPresetId
    {
        get => _selectedDiachronicPresetId;
        set
        {
            if (SetField(ref _selectedDiachronicPresetId, value))
            {
                var preset = _diachronicPresets.FirstOrDefault(p => p.Id == value);
                if (preset?.SampleProtoForms is { Count: > 0 } samples)
                {
                    ProtoTestUr = samples[0];
                    TraceProtoForm();
                }
            }
        }
    }
    public string NewDiachronicName { get => _newDiachronicName; set => SetField(ref _newDiachronicName, value); }
    public string NewDiachronicEra { get => _newDiachronicEra; set => SetField(ref _newDiachronicEra, value); }
    public string NewDiachronicTarget { get => _newDiachronicTarget; set => SetField(ref _newDiachronicTarget, value); }
    public string NewDiachronicReplacement { get => _newDiachronicReplacement; set => SetField(ref _newDiachronicReplacement, value); }
    public string NewDiachronicPrev { get => _newDiachronicPrev; set => SetField(ref _newDiachronicPrev, value); }
    public string NewDiachronicNext { get => _newDiachronicNext; set => SetField(ref _newDiachronicNext, value); }
    public string NewDiachronicCond { get => _newDiachronicCond; set => SetField(ref _newDiachronicCond, value); }
    public string ProtoTestUr { get => _protoTestUr; set => SetField(ref _protoTestUr, value); }
    public string ProtoTraceOutput { get => _protoTraceOutput; set => SetField(ref _protoTraceOutput, value); }
    public string EvolutionDeltaSummary { get => _evolutionDeltaSummary; set => SetField(ref _evolutionDeltaSummary, value); }
    public string DaughterLanguageName { get => _daughterLanguageName; set => SetField(ref _daughterLanguageName, value); }
    public bool PreserveHistoricalSpelling { get => _preserveHistoricalSpelling; set => SetField(ref _preserveHistoricalSpelling, value); }
    public string ComparativeTreeText { get => _comparativeTreeText; set => SetField(ref _comparativeTreeText, value); }

    public int DiscourseSentenceCount { get => _discourseSentenceCount; set => SetField(ref _discourseSentenceCount, value); }
    public int DiscourseApproxWords { get => _discourseApproxWords; set => SetField(ref _discourseApproxWords, value); }
    public bool DiscourseUseSemantics { get => _discourseUseSemantics; set => SetField(ref _discourseUseSemantics, value); }
    public bool DiscourseTrackDefiniteness { get => _discourseTrackDefiniteness; set => SetField(ref _discourseTrackDefiniteness, value); }
    public bool DiscourseUsePronouns { get => _discourseUsePronouns; set => SetField(ref _discourseUsePronouns, value); }
    public bool DiscourseUseConnectives { get => _discourseUseConnectives; set => SetField(ref _discourseUseConnectives, value); }
    public string DiscourseParagraphText { get => _discourseParagraphText; set => SetField(ref _discourseParagraphText, value); }
    public string DiscourseEntitiesSummary { get => _discourseEntitiesSummary; set => SetField(ref _discourseEntitiesSummary, value); }

    public string NewLexProtoUr { get => _newLexProtoUr; set => SetField(ref _newLexProtoUr, value); }
    public string NewLexSemanticTags { get => _newLexSemanticTags; set => SetField(ref _newLexSemanticTags, value); }

    public ICommand LoadDiachronicPresetReplaceCommand { get; }
    public ICommand LoadDiachronicPresetAppendCommand { get; }
    public ICommand AddDiachronicRuleCommand { get; }
    public ICommand RemoveDiachronicRuleCommand { get; }
    public ICommand MoveDiachronicRuleUpCommand { get; }
    public ICommand MoveDiachronicRuleDownCommand { get; }
    public ICommand TraceProtoFormCommand { get; }
    public ICommand LoadProtoSampleKnightCommand { get; }
    public ICommand LoadProtoSampleMouseCommand { get; }
    public ICommand SimulateEvolutionCommand { get; }
    public ICommand ApplyEvolutionCommand { get; }
    public RelayCommand AddComparativeBranchCommand { get; }
    public RelayCommand RemoveComparativeBranchCommand { get; }
    public RelayCommand SimulateComparativeTreeCommand { get; }
    public ICommand GenerateDiscourseCommand { get; }

    public IReadOnlyList<LanguagePresetInfo> Top10Presets { get; } = ProjectFactory.GetTop10Presets();
    private string _selectedTop10PresetId = "english";
    public string SelectedTop10PresetId
    {
        get => _selectedTop10PresetId;
        set => SetField(ref _selectedTop10PresetId, string.IsNullOrWhiteSpace(value) ? "english" : value);
    }
    private string _selectedWritingPresetId = "english";
    public string SelectedWritingPresetId
    {
        get => _selectedWritingPresetId;
        set => SetField(ref _selectedWritingPresetId, string.IsNullOrWhiteSpace(value) ? "english" : value);
    }
    public ICommand LoadTop10PresetCommand { get; }
    public RelayCommand ApplyLanguageWritingPresetCommand { get; }

    public Array WordOrders => Enum.GetValues(typeof(WordOrder));
    public Array ClauseTemplates => Enum.GetValues(typeof(ClauseTemplate));
    public Array CapitalizationModes => Enum.GetValues(typeof(CapitalizationMode));
    public Array StressPatterns => Enum.GetValues(typeof(StressPattern));
    public Array FlowDirections => Enum.GetValues(typeof(Conlanger.SDK.FlowDirection));
    public Array AffixTypes => Enum.GetValues(typeof(AffixType));
    public Array AlignmentSystems => Enum.GetValues(typeof(AlignmentSystem));
    public Array SplitErgativityModes => Enum.GetValues(typeof(SplitErgativityMode));
    public Array ModifierOrders => Enum.GetValues(typeof(ModifierOrder));
    public Array AdpositionOrders => Enum.GetValues(typeof(AdpositionOrder));
    public Array QuestionStrategies => Enum.GetValues(typeof(QuestionStrategy));
    public IReadOnlyList<string> SyntaxMoodOptions { get; } = ["Decl", "YNQuestion", "Imp"];
    public IReadOnlyList<string> SyntaxVoiceOptions { get; } = ["Auto", "Active", "Passive"];
    public IReadOnlyList<string> SyntaxTenseOptions { get; } = ["Pres", "Past", "Fut"];
    public IReadOnlyList<string> FeaturicContexts { get; } = ["any", "initial", "medial", "final"];
    public IReadOnlyList<string> GlyphVariantOptions { get; } = ["Default", "Initial", "Medial", "Final"];
    public Array DerivationalModes => Enum.GetValues(typeof(DerivationalMode));
    public IReadOnlyList<string> NumberOptions { get; } = ["Sing", "Pl"];
    public IReadOnlyList<int> NumeralBaseOptions { get; } = [2, 5, 8, 10, 12, 16, 20, 60];
    public IReadOnlyList<int> NumeralSubBaseOptions { get; } = [0, 5, 10, 20];
    public Array NumeralOrders => Enum.GetValues(typeof(NumeralOrder));
    public Array IntonationContourOptions => Enum.GetValues(typeof(IpaAudioPlayer.IntonationContour));

    public IpaAudioPlayer.IntonationContour SelectedIntonationContour
    {
        get => _selectedIntonationContour;
        set => SetField(ref _selectedIntonationContour, value);
    }
    public double SyntaxTreeCanvasWidth { get => _syntaxTreeCanvasWidth; set => SetField(ref _syntaxTreeCanvasWidth, value); }
    public double SyntaxTreeCanvasHeight { get => _syntaxTreeCanvasHeight; set => SetField(ref _syntaxTreeCanvasHeight, value); }
    public string SyntaxTreeVisualSource { get => _syntaxTreeVisualSource; set => SetField(ref _syntaxTreeVisualSource, value); }
    public double FamilyTreeCanvasWidth { get => _familyTreeCanvasWidth; set => SetField(ref _familyTreeCanvasWidth, value); }
    public double FamilyTreeCanvasHeight { get => _familyTreeCanvasHeight; set => SetField(ref _familyTreeCanvasHeight, value); }
    public string CompiledFontSummary { get => _compiledFontSummary; set => SetField(ref _compiledFontSummary, value); }
    public string AnalyticsOverviewText { get => _analyticsOverviewText; set => SetField(ref _analyticsOverviewText, value); }
    public string AnalyticsUnusedText { get => _analyticsUnusedText; set => SetField(ref _analyticsUnusedText, value); }

    // Toolbar properties
    public string ProjectName
    {
        get => _project.Name;
        set { if (_project.Name != value) { _project.Name = value; OnPropertyChanged(); ScheduleAutosave(); } }
    }

    public string CurrentFileName { get => _currentFileName; set => SetField(ref _currentFileName, value); }
    public string CurrentFilePath { get => _currentFilePath; set => SetField(ref _currentFilePath, value); }
    public string AutosaveTime { get => _autosaveTime; set => SetField(ref _autosaveTime, value); }
    public string StatusMessage { get => _statusMessage; set => SetField(ref _statusMessage, value); }
    public bool IsDarkTheme
    {
        get => _isDarkTheme;
        set
        {
            if (SetField(ref _isDarkTheme, value))
            {
                OnPropertyChanged(nameof(ThemeToggleLabel));
                var mode = value ? AppThemeMode.Dark : AppThemeMode.Light;
                ThemeService.ApplyTheme(mode);
                _ = PersistThemeSafeAsync(mode);
            }
        }
    }
    public string ThemeToggleLabel => IsDarkTheme ? "Light Mode" : "Dark Mode";
    public string DiagnosticsSummary =>
        $"Diagnostics: {_errorCount} Error(s), {_warningCount} Warning(s)  |  Unified Schema v{_project.SchemaVersion}" +
        (_preferences.RunLiveValidation ? "" : " (Live validation paused)");

    public AppPreferences Preferences => _preferences.Clone();

    public bool IsBasicMode
    {
        get => string.Equals(_preferences.WorkspaceMode, "Basic", StringComparison.OrdinalIgnoreCase);
        set
        {
            var next = value ? "Basic" : "Advanced";
            if (string.Equals(_preferences.WorkspaceMode, next, StringComparison.OrdinalIgnoreCase)) return;
            _preferences.WorkspaceMode = next;
            OnPropertyChanged();
            OnPropertyChanged(nameof(IsAdvancedMode));
            OnPropertyChanged(nameof(WorkspaceModeLabel));
            _ = PersistPreferencesSafeAsync();
            StatusMessage = value
                ? "Basic Mode enabled (technical panels hidden, all project rules preserved)"
                : "Advanced Mode enabled (all linguistics panels visible)";
        }
    }

    public bool IsAdvancedMode
    {
        get => !IsBasicMode;
        set => IsBasicMode = !value;
    }

    public string WorkspaceModeLabel => IsBasicMode ? "Mode: Basic" : "Mode: Advanced";

    public bool ShowQuickToolbar
    {
        get => _preferences.ShowQuickToolbar;
        set
        {
            if (_preferences.ShowQuickToolbar == value) return;
            _preferences.ShowQuickToolbar = value;
            OnPropertyChanged();
            _ = PersistPreferencesSafeAsync();
        }
    }

    public bool ShowToolbarLabels
    {
        get => _preferences.ShowToolbarLabels;
        set
        {
            if (_preferences.ShowToolbarLabels == value) return;
            _preferences.ShowToolbarLabels = value;
            OnPropertyChanged();
            _ = PersistPreferencesSafeAsync();
        }
    }

    public bool ShowBottomStepper
    {
        get => _preferences.ShowBottomStepper;
        set
        {
            if (_preferences.ShowBottomStepper == value) return;
            _preferences.ShowBottomStepper = value;
            OnPropertyChanged();
            _ = PersistPreferencesSafeAsync();
        }
    }

    public bool ShowDiagnosticsBar
    {
        get => _preferences.ShowDiagnosticsBar;
        set
        {
            if (_preferences.ShowDiagnosticsBar == value) return;
            _preferences.ShowDiagnosticsBar = value;
            OnPropertyChanged();
            _ = PersistPreferencesSafeAsync();
        }
    }

    public bool ShowDetailedTooltips => _preferences.ShowDetailedTooltips;

    public bool StrictCustomFontOnly
    {
        get => _preferences.StrictCustomFontOnly;
        set
        {
            if (_preferences.StrictCustomFontOnly == value) return;
            _preferences.StrictCustomFontOnly = value;
            OnPropertyChanged();
            OnPropertyChanged(nameof(Preferences));
            _ = PersistPreferencesSafeAsync();
            StatusMessage = value
                ? "Strict custom glyphs only enabled for TrueType export"
                : "Fallback Latin A–Z glyphs enabled for TrueType export";
        }
    }

    public int ActiveTabIndex
    {
        get => _activeTabIndex;
        set
        {
            int clamped = Math.Clamp(value, 0, StepperTabTitles.Length - 1);
            if (SetField(ref _activeTabIndex, clamped))
            {
                OnPropertyChanged(nameof(CanGoPrevTab));
                OnPropertyChanged(nameof(CanGoNextTab));
                OnPropertyChanged(nameof(CurrentTabStepLabel));
                PreviousTabCommand.RaiseCanExecuteChanged();
                NextTabCommand.RaiseCanExecuteChanged();
            }
        }
    }

    public bool CanGoPrevTab => _activeTabIndex > 0;
    public bool CanGoNextTab => _activeTabIndex < StepperTabTitles.Length - 1;
    public string CurrentTabStepLabel => $"Step {_activeTabIndex + 1} of {StepperTabTitles.Length} · {StepperTabTitles[_activeTabIndex]}";

    public void ApplyPreferences(AppPreferences updated, bool persist = true)
    {
        _preferences = updated.Clone();
        IpaAudioPlayer.EnableDeEsser = _preferences.EnableAudioDeEsser;
        IpaAudioPlayer.VoiceProfile = ParseVoiceProfile(_preferences.VoiceProfile);
        IpaAudioPlayer.SpeechRate = _preferences.SpeechRate;
        SelectedIntonationContour = ParseIntonationStyle(_preferences.DefaultIntonationStyle);

        OnPropertyChanged(nameof(Preferences));
        OnPropertyChanged(nameof(IsBasicMode));
        OnPropertyChanged(nameof(IsAdvancedMode));
        OnPropertyChanged(nameof(WorkspaceModeLabel));
        OnPropertyChanged(nameof(ShowQuickToolbar));
        OnPropertyChanged(nameof(ShowToolbarLabels));
        OnPropertyChanged(nameof(ShowBottomStepper));
        OnPropertyChanged(nameof(ShowDiagnosticsBar));
        OnPropertyChanged(nameof(ShowDetailedTooltips));
        OnPropertyChanged(nameof(StrictCustomFontOnly));
        OnPropertyChanged(nameof(DiagnosticsSummary));

        if (_preferences.RunLiveValidation)
            RefreshDiagnostics();

        if (persist)
            _ = PersistPreferencesSafeAsync();

        StatusMessage = "Preferences saved";
    }

    private static IpaAudioPlayer.VoiceProfileKind ParseVoiceProfile(string? profile) => profile switch
    {
        "Baritone" => IpaAudioPlayer.VoiceProfileKind.Baritone,
        "Tenor" => IpaAudioPlayer.VoiceProfileKind.Tenor,
        "Alto" => IpaAudioPlayer.VoiceProfileKind.Alto,
        _ => IpaAudioPlayer.VoiceProfileKind.Neutral
    };

    private static IpaAudioPlayer.IntonationContour ParseIntonationStyle(string? style) => style switch
    {
        "Declarative" => IpaAudioPlayer.IntonationContour.Declarative,
        "Question" or "QuestionRise" => IpaAudioPlayer.IntonationContour.QuestionRise,
        "Imperative" => IpaAudioPlayer.IntonationContour.Imperative,
        "ListContinuation" => IpaAudioPlayer.IntonationContour.ListContinuation,
        "Flat" => IpaAudioPlayer.IntonationContour.Flat,
        _ => IpaAudioPlayer.IntonationContour.Auto
    };

    private Task PersistPreferencesSafeAsync()
        => _isDesignMode ? Task.CompletedTask : ThemeService.SavePreferencesAsync(_preferences);

    private void ToggleTheme() => IsDarkTheme = !IsDarkTheme;

    private static async Task PersistThemeSafeAsync(AppThemeMode mode)
    {
        try
        {
            await ThemeService.SaveThemeAsync(mode).ConfigureAwait(false);
        }
        catch
        {
            // Silent UI persistence guard
        }
    }

    // Phonology properties
    public string NewPhonemeSymbol
    {
        get => _newPhonemeSymbol;
        set { if (SetField(ref _newPhonemeSymbol, value)) { AddConsonantCommand.RaiseCanExecuteChanged(); AddVowelCommand.RaiseCanExecuteChanged(); } }
    }
    public int NewPhonemeWeight { get => _newPhonemeWeight; set => SetField(ref _newPhonemeWeight, Math.Max(1, value)); }
    public bool NewAllowOnset { get => _newAllowOnset; set => SetField(ref _newAllowOnset, value); }
    public bool NewAllowCoda { get => _newAllowCoda; set => SetField(ref _newAllowCoda, value); }
    public bool ShowFeatureEditor { get => _showFeatureEditor; set => SetField(ref _showFeatureEditor, value); }
    public string NewTemplatePattern
    {
        get => _newTemplatePattern;
        set { if (SetField(ref _newTemplatePattern, value)) AddTemplateCommand.RaiseCanExecuteChanged(); }
    }
    public int NewTemplateWeight { get => _newTemplateWeight; set => SetField(ref _newTemplateWeight, Math.Max(1, value)); }

    public string AllowedOnsetsText
    {
        get => string.Join(", ", _project.Phonotactics.AllowedOnsets);
        set
        {
            _project.Phonotactics.AllowedOnsets = value.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).ToList();
            OnPropertyChanged();
            CommitAndRefresh("Phonotactics updated");
        }
    }

    public string AllowedCodasText
    {
        get => string.Join(", ", _project.Phonotactics.AllowedCodas);
        set
        {
            _project.Phonotactics.AllowedCodas = value.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).ToList();
            OnPropertyChanged();
            CommitAndRefresh("Phonotactics updated");
        }
    }

    public int MaxOnsetCluster
    {
        get => _project.Phonotactics.MaxOnsetCluster;
        set { _project.Phonotactics.MaxOnsetCluster = Math.Clamp(value, 0, 6); OnPropertyChanged(); CommitAndRefresh("Phonotactics updated"); }
    }

    public int MaxCodaCluster
    {
        get => _project.Phonotactics.MaxCodaCluster;
        set { _project.Phonotactics.MaxCodaCluster = Math.Clamp(value, 0, 6); OnPropertyChanged(); CommitAndRefresh("Phonotactics updated"); }
    }

    public string ForbiddenPatternsText
    {
        get => string.Join(Environment.NewLine, _project.Phonotactics.ForbiddenPatterns);
        set
        {
            _project.Phonotactics.ForbiddenPatterns = value.Split(["\r\n", "\n"], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).ToList();
            OnPropertyChanged();
            CommitAndRefresh("Phonotactics updated");
        }
    }

    public StressPattern SelectedStressPattern
    {
        get => _project.StressPattern;
        set { _project.StressPattern = value; OnPropertyChanged(); CommitAndRefresh("Stress pattern updated"); }
    }

    public string NewRuleName { get => _newRuleName; set { if (SetField(ref _newRuleName, value)) AddRuleCommand.RaiseCanExecuteChanged(); } }
    public string NewRuleTarget { get => _newRuleTarget; set => SetField(ref _newRuleTarget, value); }
    public string NewRuleReplacement { get => _newRuleReplacement; set => SetField(ref _newRuleReplacement, value); }
    public string NewRulePrev { get => _newRulePrev; set => SetField(ref _newRulePrev, value); }
    public string NewRuleNext { get => _newRuleNext; set => SetField(ref _newRuleNext, value); }
    public string NewRuleCond { get => _newRuleCond; set => SetField(ref _newRuleCond, value); }
    public PhonologyRuleSpec? SelectedRule { get => _selectedRule; set => SetField(ref _selectedRule, value); }
    public string TestWordUr { get => _testWordUr; set { if (SetField(ref _testWordUr, value)) RunDerivationPreview(); } }
    public string DerivationResult { get => _derivationResult; set => SetField(ref _derivationResult, value); }

    // Morphology properties
    public string NewLexLemma { get => _newLexLemma; set { if (SetField(ref _newLexLemma, value)) AddLexemeCommand.RaiseCanExecuteChanged(); } }
    public string NewLexPos { get => _newLexPos; set => SetField(ref _newLexPos, value); }
    public string NewLexUr { get => _newLexUr; set => SetField(ref _newLexUr, value); }
    public string NewLexClass { get => _newLexClass; set => SetField(ref _newLexClass, value); }
    public string NewLexSpelling { get => _newLexSpelling; set => SetField(ref _newLexSpelling, value); }
    public string NewLexIrregulars { get => _newLexIrregulars; set => SetField(ref _newLexIrregulars, value); }
    public string NewLexGloss { get => _newLexGloss; set => SetField(ref _newLexGloss, value); }
    public string NewLexEtymology { get => _newLexEtymology; set => SetField(ref _newLexEtymology, value); }
    public DerivationalMode SelectedDerivMode { get => _selectedDerivMode; set => SetField(ref _selectedDerivMode, value); }
    public string DerivBase1 { get => _derivBase1; set => SetField(ref _derivBase1, value); }
    public string DerivSecondOrAffix { get => _derivSecondOrAffix; set => SetField(ref _derivSecondOrAffix, value); }
    public string DerivNewLemma { get => _derivNewLemma; set => SetField(ref _derivNewLemma, value); }
    public string DerivNewPos { get => _derivNewPos; set => SetField(ref _derivNewPos, value); }
    public string DerivNewGloss { get => _derivNewGloss; set => SetField(ref _derivNewGloss, value); }
    public string DerivStatusMessage { get => _derivStatusMessage; set => SetField(ref _derivStatusMessage, value); }
    public string NewAffixName { get => _newAffixName; set { if (SetField(ref _newAffixName, value)) AddAffixCommand.RaiseCanExecuteChanged(); } }
    public string NewAffixPos { get => _newAffixPos; set => SetField(ref _newAffixPos, value); }
    public string NewAffixFeatName { get => _newAffixFeatName; set => SetField(ref _newAffixFeatName, value); }
    public string NewAffixFeatVal { get => _newAffixFeatVal; set => SetField(ref _newAffixFeatVal, value); }
    public string NewAffixForm { get => _newAffixForm; set => SetField(ref _newAffixForm, value); }
    public string NewAffixCondition { get => _newAffixCondition; set => SetField(ref _newAffixCondition, value); }
    public bool NewAffixIsPrefix
    {
        get => _newAffixIsPrefix;
        set
        {
            if (SetField(ref _newAffixIsPrefix, value))
            {
                _newAffixType = value ? AffixType.Prefix : AffixType.Suffix;
                OnPropertyChanged(nameof(NewAffixType));
            }
        }
    }
    public AffixType NewAffixType
    {
        get => _newAffixType;
        set
        {
            if (SetField(ref _newAffixType, value))
            {
                _newAffixIsPrefix = value == AffixType.Prefix;
                OnPropertyChanged(nameof(NewAffixIsPrefix));
            }
        }
    }
    public string MorphPreviewLemma { get => _morphPreviewLemma; set { if (SetField(ref _morphPreviewLemma, value)) RefreshMorphPreview(); } }
    public string MorphPreviewPos { get => _morphPreviewPos; set { if (SetField(ref _morphPreviewPos, value)) RefreshMorphPreview(); } }
    public string MorphPreviewFeatName { get => _morphPreviewFeatName; set { if (SetField(ref _morphPreviewFeatName, value)) RefreshMorphPreview(); } }
    public string MorphPreviewFeatVal { get => _morphPreviewFeatVal; set { if (SetField(ref _morphPreviewFeatVal, value)) RefreshMorphPreview(); } }
    public string MorphPreviewOutput { get => _morphPreviewOutput; set => SetField(ref _morphPreviewOutput, value); }

    // Numeral system properties
    public int SelectedNumeralBase
    {
        get => _project.NumeralConfig.Base;
        set
        {
            int clamped = Math.Clamp(value, 2, 100);
            if (_project.NumeralConfig.Base != clamped)
            {
                _project.NumeralConfig.Base = clamped;
                if (_project.NumeralConfig.SubBase >= clamped)
                    _project.NumeralConfig.SubBase = 0;
                OnPropertyChanged();
                OnPropertyChanged(nameof(NumeralBaseText));
                OnPropertyChanged(nameof(SelectedNumeralSubBase));
                OnPropertyChanged(nameof(NumeralSubBaseText));
                CommitAndRefresh("Numeral base updated");
            }
        }
    }
    public string NumeralBaseText
    {
        get => _project.NumeralConfig.Base.ToString();
        set
        {
            if (int.TryParse(value?.Trim(), out int parsed) && parsed is >= 2 and <= 100)
                SelectedNumeralBase = parsed;
        }
    }
    public int SelectedNumeralSubBase
    {
        get => _project.NumeralConfig.SubBase;
        set
        {
            int valid = value >= 2 && value < _project.NumeralConfig.Base ? value : 0;
            if (_project.NumeralConfig.SubBase != valid)
            {
                _project.NumeralConfig.SubBase = valid;
                OnPropertyChanged();
                OnPropertyChanged(nameof(NumeralSubBaseText));
                CommitAndRefresh("Numeral sub-base updated");
            }
        }
    }
    public string NumeralSubBaseText
    {
        get => _project.NumeralConfig.SubBase.ToString();
        set
        {
            if (int.TryParse(value?.Trim(), out int parsed) && (parsed == 0 || (parsed >= 2 && parsed < _project.NumeralConfig.Base)))
                SelectedNumeralSubBase = parsed;
        }
    }
    public NumeralOrder SelectedNumeralOrder
    {
        get => _project.NumeralConfig.Order;
        set { _project.NumeralConfig.Order = value; OnPropertyChanged(); CommitAndRefresh("Numeral order updated"); }
    }
    public string NumeralAdditiveLinker
    {
        get => _project.NumeralConfig.AdditiveLinker;
        set { _project.NumeralConfig.AdditiveLinker = value ?? ""; OnPropertyChanged(); CommitAndRefresh("Additive linker updated"); }
    }
    public string NumeralMultiplierLinker
    {
        get => _project.NumeralConfig.MultiplierLinker;
        set { _project.NumeralConfig.MultiplierLinker = value ?? ""; OnPropertyChanged(); CommitAndRefresh("Multiplier linker updated"); }
    }
    public string NumeralOrdinalPrefix
    {
        get => _project.NumeralConfig.OrdinalPrefix;
        set { _project.NumeralConfig.OrdinalPrefix = value ?? ""; OnPropertyChanged(); CommitAndRefresh("Ordinal prefix updated"); }
    }
    public string NumeralOrdinalSuffix
    {
        get => _project.NumeralConfig.OrdinalSuffix;
        set { _project.NumeralConfig.OrdinalSuffix = value ?? ""; OnPropertyChanged(); CommitAndRefresh("Ordinal suffix updated"); }
    }
    public string NumeralClassifier
    {
        get => _project.NumeralConfig.Classifier;
        set { _project.NumeralConfig.Classifier = value ?? ""; OnPropertyChanged(); CommitAndRefresh("Numeral classifier updated"); }
    }
    public int TestNumeralValue
    {
        get => _testNumeralValue;
        set { if (SetField(ref _testNumeralValue, Math.Clamp(value, 0, 9999))) RefreshNumeralPreview(); }
    }
    public bool TestNumeralOrdinal
    {
        get => _testNumeralOrdinal;
        set { if (SetField(ref _testNumeralOrdinal, value)) RefreshNumeralPreview(); }
    }
    public string NumeralTestOutput { get => _numeralTestOutput; set => SetField(ref _numeralTestOutput, value); }
    public string NumeralSeedStatus { get => _numeralSeedStatus; set => SetField(ref _numeralSeedStatus, value); }

    // Syntax properties
    public WordOrder SelectedWordOrder
    {
        get => _project.WordOrder;
        set { _project.WordOrder = value; OnPropertyChanged(); CommitAndRefresh("Word order updated"); }
    }
    public ClauseTemplate SelectedClauseTemplate
    {
        get => _project.ClauseTemplate;
        set { _project.ClauseTemplate = value; OnPropertyChanged(); CommitAndRefresh("Clause template updated"); }
    }
    public AlignmentSystem SelectedAlignment
    {
        get => _project.SyntaxConfig.Alignment;
        set { _project.SyntaxConfig.Alignment = value; OnPropertyChanged(); CommitAndRefresh("Case alignment updated"); }
    }
    public SplitErgativityMode SelectedSplitErgativity
    {
        get => _project.SyntaxConfig.SplitErgativity;
        set { _project.SyntaxConfig.SplitErgativity = value; OnPropertyChanged(); CommitAndRefresh("Split ergativity updated"); }
    }
    public ModifierOrder SelectedAdjectiveOrder
    {
        get => _project.SyntaxConfig.AdjectiveOrder;
        set { _project.SyntaxConfig.AdjectiveOrder = value; OnPropertyChanged(); CommitAndRefresh("Adjective order updated"); }
    }
    public ModifierOrder SelectedDeterminerOrder
    {
        get => _project.SyntaxConfig.DeterminerOrder;
        set { _project.SyntaxConfig.DeterminerOrder = value; OnPropertyChanged(); CommitAndRefresh("Determiner order updated"); }
    }
    public AdpositionOrder SelectedAdpositionType
    {
        get => _project.SyntaxConfig.AdpositionType;
        set { _project.SyntaxConfig.AdpositionType = value; OnPropertyChanged(); CommitAndRefresh("Adposition order updated"); }
    }
    public QuestionStrategy SelectedQuestionStrategy
    {
        get => _project.SyntaxConfig.QuestionStrategy;
        set { _project.SyntaxConfig.QuestionStrategy = value; OnPropertyChanged(); CommitAndRefresh("Question strategy updated"); }
    }
    public bool ProDrop
    {
        get => _project.SyntaxConfig.ProDrop;
        set { _project.SyntaxConfig.ProDrop = value; OnPropertyChanged(); CommitAndRefresh("Pro-drop setting updated"); }
    }
    public bool PolypersonalAgreement
    {
        get => _project.SyntaxConfig.PolypersonalAgreement;
        set { _project.SyntaxConfig.PolypersonalAgreement = value; OnPropertyChanged(); CommitAndRefresh("Polypersonal agreement updated"); }
    }
    public bool AllowNounIncorporation
    {
        get => _project.SyntaxConfig.AllowNounIncorporation;
        set { _project.SyntaxConfig.AllowNounIncorporation = value; OnPropertyChanged(); CommitAndRefresh("Noun incorporation setting updated"); }
    }
    public bool AllowEmbeddedClauses
    {
        get => _project.SyntaxConfig.AllowEmbeddedClauses;
        set { _project.SyntaxConfig.AllowEmbeddedClauses = value; OnPropertyChanged(); CommitAndRefresh("Embedded clause setting updated"); }
    }
    public bool AllowRelativeClauses
    {
        get => _project.SyntaxConfig.AllowRelativeClauses;
        set { _project.SyntaxConfig.AllowRelativeClauses = value; OnPropertyChanged(); CommitAndRefresh("Relative clause setting updated"); }
    }
    public bool AllowPassive
    {
        get => _project.SyntaxConfig.AllowPassive;
        set { _project.SyntaxConfig.AllowPassive = value; OnPropertyChanged(); CommitAndRefresh("Passive voice setting updated"); }
    }
    public int MaxClauseDepth
    {
        get => _project.SyntaxConfig.MaxClauseDepth;
        set { _project.SyntaxConfig.MaxClauseDepth = Math.Clamp(value, 0, 3); OnPropertyChanged(); CommitAndRefresh("Max clause depth updated"); }
    }
    public string CustomSyntaxRulesText
    {
        get => string.Join(Environment.NewLine, _project.SyntaxConfig.CustomRules);
        set
        {
            _project.SyntaxConfig.CustomRules = value.Split(["\r\n", "\n"], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).ToList();
            OnPropertyChanged();
            CommitAndRefresh("Custom CFG rules updated");
        }
    }
    public int SyntaxApproxWords { get => _syntaxApproxWords; set { if (SetField(ref _syntaxApproxWords, Math.Clamp(value, 1, 10))) RefreshSyntaxPreview(); } }
    public int SyntaxPreviewSeed { get => _syntaxPreviewSeed; set { if (SetField(ref _syntaxPreviewSeed, value)) RefreshSyntaxPreview(); } }
    public string SyntaxMoodPreview { get => _syntaxMoodPreview; set { if (SetField(ref _syntaxMoodPreview, value)) RefreshSyntaxPreview(); } }
    public string SyntaxVoicePreview { get => _syntaxVoicePreview; set { if (SetField(ref _syntaxVoicePreview, value)) RefreshSyntaxPreview(); } }
    public string SyntaxTensePreview { get => _syntaxTensePreview; set { if (SetField(ref _syntaxTensePreview, value)) RefreshSyntaxPreview(); } }
    public string SyntaxWrittenPreview { get => _syntaxWrittenPreview; set => SetField(ref _syntaxWrittenPreview, value); }
    public string SyntaxSurfacePreview { get => _syntaxSurfacePreview; set => SetField(ref _syntaxSurfacePreview, value); }
    public string SyntaxIgtPreview { get => _syntaxIgtPreview; set => SetField(ref _syntaxIgtPreview, value); }
    public string SyntaxLinearPreview { get => _syntaxLinearPreview; set => SetField(ref _syntaxLinearPreview, value); }
    public string SyntaxTreeSummary { get => _syntaxTreeSummary; set => SetField(ref _syntaxTreeSummary, value); }

    // Phrase / Gloss Composer properties
    public string ComposerSubjLemma { get => _composerSubjLemma; set => SetField(ref _composerSubjLemma, value); }
    public string ComposerSubjDetLemma { get => _composerSubjDetLemma; set => SetField(ref _composerSubjDetLemma, value); }
    public string ComposerSubjAdjLemma { get => _composerSubjAdjLemma; set => SetField(ref _composerSubjAdjLemma, value); }
    public string ComposerVerbLemma { get => _composerVerbLemma; set => SetField(ref _composerVerbLemma, value); }
    public string ComposerObjLemma { get => _composerObjLemma; set => SetField(ref _composerObjLemma, value); }
    public string ComposerObjDetLemma { get => _composerObjDetLemma; set => SetField(ref _composerObjDetLemma, value); }
    public string ComposerObjAdjLemma { get => _composerObjAdjLemma; set => SetField(ref _composerObjAdjLemma, value); }
    public string ComposerSubjNumber { get => _composerSubjNumber; set => SetField(ref _composerSubjNumber, value); }
    public string ComposerObjNumber { get => _composerObjNumber; set => SetField(ref _composerObjNumber, value); }
    public string ComposerTense { get => _composerTense; set => SetField(ref _composerTense, value); }
    public string ComposerMood { get => _composerMood; set => SetField(ref _composerMood, value); }
    public string ComposerVoice { get => _composerVoice; set => SetField(ref _composerVoice, value); }
    public string ComposerGlossPrompt { get => _composerGlossPrompt; set => SetField(ref _composerGlossPrompt, value); }
    public string ComposerWrittenOutput { get => _composerWrittenOutput; set => SetField(ref _composerWrittenOutput, value); }
    public string ComposerSurfaceOutput { get => _composerSurfaceOutput; set => SetField(ref _composerSurfaceOutput, value); }
    public string ComposerIgtOutput { get => _composerIgtOutput; set => SetField(ref _composerIgtOutput, value); }
    public string ComposerTreeOutput { get => _composerTreeOutput; set => SetField(ref _composerTreeOutput, value); }
    public string ComposerStatus { get => _composerStatus; set => SetField(ref _composerStatus, value); }

    // Orthography properties
    public CapitalizationMode SelectedCapitalization
    {
        get => _project.Capitalization;
        set { _project.Capitalization = value; OnPropertyChanged(); CommitAndRefresh("Capitalization updated"); }
    }
    public string NewOrthPhone { get => _newOrthPhone; set { if (SetField(ref _newOrthPhone, value)) AddOrthRuleCommand.RaiseCanExecuteChanged(); } }
    public string NewOrthGrapheme { get => _newOrthGrapheme; set => SetField(ref _newOrthGrapheme, value); }
    public string NewOrthPrev { get => _newOrthPrev; set => SetField(ref _newOrthPrev, value); }
    public string NewOrthNext { get => _newOrthNext; set => SetField(ref _newOrthNext, value); }
    public string NewExInput { get => _newExInput; set { if (SetField(ref _newExInput, value)) AddOrthExceptionCommand.RaiseCanExecuteChanged(); } }
    public string NewExOutput { get => _newExOutput; set => SetField(ref _newExOutput, value); }
    public string OrthPreviewInput { get => _orthPreviewInput; set { if (SetField(ref _orthPreviewInput, value)) RefreshOrthPreview(); } }
    public string OrthPreviewOutput { get => _orthPreviewOutput; set => SetField(ref _orthPreviewOutput, value); }
    public string OrthPreviewTokens { get => _orthPreviewTokens; set => SetField(ref _orthPreviewTokens, value); }

    // Writing systems properties
    public bool UseEngineLayer1
    {
        get => _useEngineLayer1;
        set { if (SetField(ref _useEngineLayer1, value)) { OnPropertyChanged(nameof(UseSandboxLayer1)); RefreshWritingCanvas(); } }
    }
    public bool UseSandboxLayer1 => !_useEngineLayer1;
    public string ShapingInput { get => _shapingInput; set { if (SetField(ref _shapingInput, value)) RefreshWritingCanvas(); } }
    public int WsEngineSeed { get => _wsEngineSeed; set { if (SetField(ref _wsEngineSeed, value)) RefreshWritingCanvas(); } }
    public string Layer1SourceDisplay { get => _layer1SourceDisplay; set => SetField(ref _layer1SourceDisplay, value); }
    public string Layer1TokensSummary { get => _layer1TokensSummary; set => SetField(ref _layer1TokensSummary, value); }
    public bool ShowAnchors { get => _showAnchors; set => SetField(ref _showAnchors, value); }
    public string ActiveWritingSystemName => _project.WritingSystem.Name;
    public Conlanger.SDK.FlowDirection SelectedFlowDirection
    {
        get => _project.WritingSystem.FlowDirection;
        set { _project.WritingSystem.FlowDirection = value; OnPropertyChanged(); RefreshWritingCanvas(); ScheduleAutosave(); }
    }
    public bool CursiveBonding
    {
        get => _project.WritingSystem.CursiveBonding;
        set { _project.WritingSystem.CursiveBonding = value; OnPropertyChanged(); RefreshWritingCanvas(); ScheduleAutosave(); }
    }
    public bool ContextualVariants
    {
        get => _project.WritingSystem.ContextualVariants;
        set { _project.WritingSystem.ContextualVariants = value; OnPropertyChanged(); RefreshWritingCanvas(); ScheduleAutosave(); }
    }
    public double GlyphScale
    {
        get => _project.WritingSystem.GlyphScale;
        set { _project.WritingSystem.GlyphScale = Math.Clamp(value, 0.3, 1.5); OnPropertyChanged(); RefreshWritingCanvas(); ScheduleAutosave(); }
    }
    public double LetterSpacing
    {
        get => _project.WritingSystem.LetterSpacing;
        set { _project.WritingSystem.LetterSpacing = Math.Clamp(value, -20, 40); OnPropertyChanged(); RefreshWritingCanvas(); ScheduleAutosave(); }
    }
    public double WrapLimit
    {
        get => _project.WritingSystem.WrapLimit;
        set { _project.WritingSystem.WrapLimit = Math.Clamp(value, 200, 1000); OnPropertyChanged(); RefreshWritingCanvas(); ScheduleAutosave(); }
    }

    public string SelectedGlyphId
    {
        get => _selectedGlyphId;
        set
        {
            var next = value ?? "";
            if (SetField(ref _selectedGlyphId, next))
                RaiseSelectedGlyphPropertiesChanged();
        }
    }

    private void RaiseSelectedGlyphPropertiesChanged()
    {
        OnPropertyChanged(nameof(SelectedGlyphId));
        OnPropertyChanged(nameof(SelectedGlyphSvgPath));
        OnPropertyChanged(nameof(SelectedGlyphInitialPath));
        OnPropertyChanged(nameof(SelectedGlyphMedialPath));
        OnPropertyChanged(nameof(SelectedGlyphFinalPath));
        OnPropertyChanged(nameof(SelectedGlyphPreviewGeometry));
        OnPropertyChanged(nameof(SelectedGlyphEnterX));
        OnPropertyChanged(nameof(SelectedGlyphEnterY));
        OnPropertyChanged(nameof(SelectedGlyphExitX));
        OnPropertyChanged(nameof(SelectedGlyphExitY));
        OnPropertyChanged(nameof(SelectedGlyphAdvanceWidth));
        OnPropertyChanged(nameof(SelectedGlyphAdvanceHeight));
    }

    public string SelectedGlyphVariant
    {
        get => _selectedGlyphVariant;
        set
        {
            var next = string.IsNullOrWhiteSpace(value) ? "Default" : value;
            if (SetField(ref _selectedGlyphVariant, next))
                OnPropertyChanged(nameof(SelectedGlyphPreviewGeometry));
        }
    }

    private GlyphDefinition? ActiveGlyph =>
        !string.IsNullOrEmpty(_selectedGlyphId) && _project.WritingSystem.Glyphs.TryGetValue(_selectedGlyphId, out var g) ? g : null;

    public string SelectedGlyphSvgPath
    {
        get => ActiveGlyph?.SvgPath ?? "";
        set
        {
            if (ActiveGlyph is null) return;
            ActiveGlyph.SvgPath = value;
            OnPropertyChanged();
            OnPropertyChanged(nameof(SelectedGlyphPreviewGeometry));
            RefreshWritingCanvas();
            RefreshOutputScriptPreview();
            ScheduleAutosave();
        }
    }

    public string SelectedGlyphInitialPath
    {
        get => ActiveGlyph?.InitialPath ?? "";
        set
        {
            if (ActiveGlyph is null) return;
            ActiveGlyph.InitialPath = string.IsNullOrWhiteSpace(value) ? null : value.Trim();
            OnPropertyChanged();
            OnPropertyChanged(nameof(SelectedGlyphPreviewGeometry));
            RefreshWritingCanvas();
            RefreshOutputScriptPreview();
            ScheduleAutosave();
        }
    }

    public string SelectedGlyphMedialPath
    {
        get => ActiveGlyph?.MedialPath ?? "";
        set
        {
            if (ActiveGlyph is null) return;
            ActiveGlyph.MedialPath = string.IsNullOrWhiteSpace(value) ? null : value.Trim();
            OnPropertyChanged();
            OnPropertyChanged(nameof(SelectedGlyphPreviewGeometry));
            RefreshWritingCanvas();
            RefreshOutputScriptPreview();
            ScheduleAutosave();
        }
    }

    public string SelectedGlyphFinalPath
    {
        get => ActiveGlyph?.FinalPath ?? "";
        set
        {
            if (ActiveGlyph is null) return;
            ActiveGlyph.FinalPath = string.IsNullOrWhiteSpace(value) ? null : value.Trim();
            OnPropertyChanged();
            OnPropertyChanged(nameof(SelectedGlyphPreviewGeometry));
            RefreshWritingCanvas();
            RefreshOutputScriptPreview();
            ScheduleAutosave();
        }
    }

    public Geometry SelectedGlyphPreviewGeometry
    {
        get
        {
            var rawPath = SelectedGlyphVariant switch
            {
                "Initial" when !string.IsNullOrWhiteSpace(SelectedGlyphInitialPath) => SelectedGlyphInitialPath,
                "Medial" when !string.IsNullOrWhiteSpace(SelectedGlyphMedialPath) => SelectedGlyphMedialPath,
                "Final" when !string.IsNullOrWhiteSpace(SelectedGlyphFinalPath) => SelectedGlyphFinalPath,
                _ => SelectedGlyphSvgPath
            };
            try { return string.IsNullOrWhiteSpace(rawPath) ? Geometry.Empty : Geometry.Parse(rawPath); }
            catch { return Geometry.Empty; }
        }
    }

    public double SelectedGlyphEnterX
    {
        get => ActiveGlyph?.EnteringAnchor.X ?? 15;
        set { if (ActiveGlyph is null) return; ActiveGlyph.EnteringAnchor = ActiveGlyph.EnteringAnchor with { X = value }; OnPropertyChanged(); RefreshWritingCanvas(); RefreshOutputScriptPreview(); ScheduleAutosave(); }
    }
    public double SelectedGlyphEnterY
    {
        get => ActiveGlyph?.EnteringAnchor.Y ?? 55;
        set { if (ActiveGlyph is null) return; ActiveGlyph.EnteringAnchor = ActiveGlyph.EnteringAnchor with { Y = value }; OnPropertyChanged(); RefreshWritingCanvas(); RefreshOutputScriptPreview(); ScheduleAutosave(); }
    }
    public double SelectedGlyphExitX
    {
        get => ActiveGlyph?.ExitingAnchor.X ?? 85;
        set { if (ActiveGlyph is null) return; ActiveGlyph.ExitingAnchor = ActiveGlyph.ExitingAnchor with { X = value }; OnPropertyChanged(); RefreshWritingCanvas(); RefreshOutputScriptPreview(); ScheduleAutosave(); }
    }
    public double SelectedGlyphExitY
    {
        get => ActiveGlyph?.ExitingAnchor.Y ?? 55;
        set { if (ActiveGlyph is null) return; ActiveGlyph.ExitingAnchor = ActiveGlyph.ExitingAnchor with { Y = value }; OnPropertyChanged(); RefreshWritingCanvas(); RefreshOutputScriptPreview(); ScheduleAutosave(); }
    }
    public double SelectedGlyphAdvanceWidth
    {
        get => ActiveGlyph?.AdvanceWidth ?? 72;
        set { if (ActiveGlyph is null) return; ActiveGlyph.AdvanceWidth = Math.Max(10, value); OnPropertyChanged(); RefreshWritingCanvas(); RefreshOutputScriptPreview(); ScheduleAutosave(); }
    }
    public double SelectedGlyphAdvanceHeight
    {
        get => ActiveGlyph?.AdvanceHeight ?? 76;
        set { if (ActiveGlyph is null) return; ActiveGlyph.AdvanceHeight = Math.Max(10, value); OnPropertyChanged(); RefreshWritingCanvas(); RefreshOutputScriptPreview(); ScheduleAutosave(); }
    }

    public string NewGlyphId { get => _newGlyphId; set { if (SetField(ref _newGlyphId, value)) AddGlyphCommand.RaiseCanExecuteChanged(); } }
    public string NewFeaturicName { get => _newFeaturicName; set { if (SetField(ref _newFeaturicName, value)) AddFeaturicRuleCommand.RaiseCanExecuteChanged(); } }
    public string NewFeaturicTarget { get => _newFeaturicTarget; set => SetField(ref _newFeaturicTarget, value); }
    public string NewFeaturicContext { get => _newFeaturicContext; set => SetField(ref _newFeaturicContext, value); }
    public string NewFeaturicPath { get => _newFeaturicPath; set { if (SetField(ref _newFeaturicPath, value)) AddFeaturicRuleCommand.RaiseCanExecuteChanged(); } }
    public double CanvasWidth { get => _canvasWidth; set => SetField(ref _canvasWidth, value); }
    public double CanvasHeight { get => _canvasHeight; set => SetField(ref _canvasHeight, value); }

    // Output properties
    public int SampleCount { get => _sampleCount; set => SetField(ref _sampleCount, Math.Max(1, value)); }
    public int OutputApproxWords { get => _outputApproxWords; set => SetField(ref _outputApproxWords, Math.Max(1, value)); }
    public string OutputSeedText { get => _outputSeedText; set => SetField(ref _outputSeedText, value); }
    public string ConstraintFeatName { get => _constraintFeatName; set => SetField(ref _constraintFeatName, value); }
    public string ConstraintFeatVal { get => _constraintFeatVal; set => SetField(ref _constraintFeatVal, value); }
    public string OutputMoodFilter { get => _outputMoodFilter; set => SetField(ref _outputMoodFilter, value); }
    public string OutputVoiceFilter { get => _outputVoiceFilter; set => SetField(ref _outputVoiceFilter, value); }
    public string BatchOutputText { get => _batchOutputText; set => SetField(ref _batchOutputText, value); }
    public double OutputScriptCanvasWidth { get => _outputScriptCanvasWidth; set => SetField(ref _outputScriptCanvasWidth, value); }
    public double OutputScriptCanvasHeight { get => _outputScriptCanvasHeight; set => SetField(ref _outputScriptCanvasHeight, value); }
    public string OutputScriptSource { get => _outputScriptSource; set => SetField(ref _outputScriptSource, value); }
    public int WordCount { get => _wordCount; set => SetField(ref _wordCount, Math.Max(1, value)); }
    public int SyllablesPerWord { get => _syllablesPerWord; set => SetField(ref _syllablesPerWord, Math.Max(1, value)); }
    public bool HyphenateSyllables
    {
        get => _project.GeneratorOptions.HyphenateSyllables;
        set { _project.GeneratorOptions.HyphenateSyllables = value; OnPropertyChanged(); ScheduleAutosave(); }
    }
    public bool AllowDuplicates
    {
        get => _project.GeneratorOptions.AllowDuplicates;
        set { _project.GeneratorOptions.AllowDuplicates = value; OnPropertyChanged(); ScheduleAutosave(); }
    }
    public string GeneratedWordsText { get => _generatedWordsText; set => SetField(ref _generatedWordsText, value); }

    // Inspectors properties
    public string SelectedInspectorLexeme
    {
        get => _selectedInspectorLexeme;
        set
        {
            var next = value ?? "";
            if (SetField(ref _selectedInspectorLexeme, next) && !_isSyncingCollections && !string.IsNullOrEmpty(next))
                RefreshInspectors();
        }
    }
    public string InspectorLexemeText { get => _inspectorLexemeText; set => SetField(ref _inspectorLexemeText, value); }
    public string InspectorSyntaxTreeText { get => _inspectorSyntaxTreeText; set => SetField(ref _inspectorSyntaxTreeText, value); }
    public string InspectorPhonologyTraceText { get => _inspectorPhonologyTraceText; set => SetField(ref _inspectorPhonologyTraceText, value); }

    // Pipeline & Extensions properties
    public string SelectedSyntaxGeneratorId
    {
        get => _project.Pipeline.SyntaxGeneratorId;
        set { if (!string.IsNullOrWhiteSpace(value)) { _project.Pipeline.SyntaxGeneratorId = value; OnPropertyChanged(); if (!_isSyncingCollections) CommitAndRefresh("Swapped syntax generator"); } }
    }
    public string SelectedMorphologyRealizerId
    {
        get => _project.Pipeline.MorphologyRealizerId;
        set { if (!string.IsNullOrWhiteSpace(value)) { _project.Pipeline.MorphologyRealizerId = value; OnPropertyChanged(); if (!_isSyncingCollections) CommitAndRefresh("Swapped morphology realizer"); } }
    }
    public string SelectedOrthographyRendererId
    {
        get => _project.Pipeline.OrthographyRendererId;
        set { if (!string.IsNullOrWhiteSpace(value)) { _project.Pipeline.OrthographyRendererId = value; OnPropertyChanged(); if (!_isSyncingCollections) CommitAndRefresh("Swapped orthography renderer"); } }
    }
    public DiscoveredPlugin? SelectedPlugin { get => _selectedPlugin; set => SetField(ref _selectedPlugin, value); }
    public DiscoveredAction? SelectedAction
    {
        get => _selectedAction;
        set
        {
            if (SetField(ref _selectedAction, value))
            {
                ActionArgs.Clear();
                if (value is not null)
                {
                    foreach (var a in value.Args) ActionArgs.Add(new PluginActionArgRow(a));
                }
            }
        }
    }
    public ExecutedPluginOutput? SelectedPluginOutput { get => _selectedPluginOutput; set => SetField(ref _selectedPluginOutput, value); }
    public string PluginLogsText { get => _pluginLogsText; set => SetField(ref _pluginLogsText, value); }
    public string NewPluginFolderPath
    {
        get => _newPluginFolderPath;
        set { if (SetField(ref _newPluginFolderPath, value)) AddPluginFolderCommand.RaiseCanExecuteChanged(); }
    }
    public string? SelectedCustomPluginFolder
    {
        get => _selectedCustomPluginFolder;
        set { if (SetField(ref _selectedCustomPluginFolder, value)) RemovePluginFolderCommand.RaiseCanExecuteChanged(); }
    }
    public PendingPluginChangeSet? PendingPluginChanges
    {
        get => _pendingPluginChanges;
        private set
        {
            if (SetField(ref _pendingPluginChanges, value))
            {
                OnPropertyChanged(nameof(HasPendingPluginChanges));
                ApplyPendingPluginChangesCommand.RaiseCanExecuteChanged();
                DiscardPendingPluginChangesCommand.RaiseCanExecuteChanged();
            }
        }
    }
    public bool HasPendingPluginChanges => _pendingPluginChanges is not null;

    // Commands
    public AsyncRelayCommand NewProjectCommand { get; }
    public RelayCommand LoadEnglishPresetCommand { get; }
    public RelayCommand LoadPresetByIdCommand { get; }
    public RelayCommand UndoCommand { get; }
    public RelayCommand RedoCommand { get; }
    public RelayCommand RefreshAllCommand { get; }
    public RelayCommand ToggleThemeCommand { get; }
    public AsyncRelayCommand OpenRecentCommand { get; }
    public AsyncRelayCommand RestoreBackupCommand { get; }
    public RelayCommand PreviousTabCommand { get; }
    public RelayCommand NextTabCommand { get; }
    public RelayCommand SetBasicModeCommand { get; }
    public RelayCommand SetAdvancedModeCommand { get; }
    public RelayCommand ToggleWorkspaceModeCommand { get; }
    public RelayCommand ToggleToolbarCommand { get; }
    public RelayCommand ToggleToolbarLabelsCommand { get; }
    public RelayCommand ToggleBottomStepperCommand { get; }
    public RelayCommand ToggleDiagnosticsBarCommand { get; }
    public RelayCommand AddConsonantCommand { get; }
    public RelayCommand AddVowelCommand { get; }
    public RelayCommand RemovePhonemeCommand { get; }
    public RelayCommand ToggleFeatureEditorCommand { get; }
    public RelayCommand AddTemplateCommand { get; }
    public RelayCommand RemoveTemplateCommand { get; }
    public RelayCommand AddRuleCommand { get; }
    public RelayCommand RemoveRuleCommand { get; }
    public RelayCommand MoveRuleUpCommand { get; }
    public RelayCommand MoveRuleDownCommand { get; }
    public RelayCommand TestDerivationCommand { get; }
    public RelayCommand AddLexemeCommand { get; }
    public RelayCommand RemoveLexemeCommand { get; }
    public RelayCommand DeriveLexemeCommand { get; }
    public RelayCommand SeedSwadeshCommand { get; }
    public RelayCommand AddAffixCommand { get; }
    public RelayCommand RemoveAffixCommand { get; }
    public RelayCommand MoveAffixUpCommand { get; }
    public RelayCommand MoveAffixDownCommand { get; }
    public RelayCommand RefreshMorphPreviewCommand { get; }
    public RelayCommand PronounceMorphPreviewCommand { get; }
    public RelayCommand PronounceLexemeCommand { get; }
    public RelayCommand SeedNumeralsCommand { get; }
    public RelayCommand PronounceNumeralCommand { get; }
    public RelayCommand PronounceNumeralRowCommand { get; }
    public RelayCommand SampleSyntaxSeedCommand { get; }
    public RelayCommand PronounceSyntaxCommand { get; }
    public RelayCommand ComposePhraseCommand { get; }
    public RelayCommand PronounceComposerCommand { get; }
    public RelayCommand AddOrthRuleCommand { get; }
    public RelayCommand RemoveOrthRuleCommand { get; }
    public RelayCommand AddOrthExceptionCommand { get; }
    public RelayCommand RemoveOrthExceptionCommand { get; }
    public RelayCommand RefreshOrthPreviewCommand { get; }
    public RelayCommand ApplyRtlPresetCommand { get; }
    public RelayCommand ApplyVerticalPresetCommand { get; }
    public RelayCommand ApplyBoustrophedonPresetCommand { get; }
    //public RelayCommand ApplyLanguageWritingPresetCommand { get; }
    public RelayCommand NextEngineSeedCommand { get; }
    public RelayCommand AddGlyphCommand { get; }
    public RelayCommand AutoFillMissingGlyphsCommand { get; }
    public RelayCommand UndoSelectedGlyphStrokeCommand { get; }
    public RelayCommand ClearSelectedGlyphPathCommand { get; }
    public RelayCommand AddFeaturicRuleCommand { get; }
    public RelayCommand RemoveFeaturicRuleCommand { get; }
    public RelayCommand GenerateBatchCommand { get; }
    public RelayCommand PronounceCorpusCommand { get; }
    public RelayCommand AnalyzeCorpusCommand { get; }
    public RelayCommand GenerateWordsCommand { get; }
    public RelayCommand RefreshInspectorsCommand { get; }
    public RelayCommand PronounceInspectorCommand { get; }
    public RelayCommand RefreshPluginsCommand { get; }
    public AsyncRelayCommand AddPluginFolderCommand { get; }
    public AsyncRelayCommand RemovePluginFolderCommand { get; }
    public AsyncRelayCommand RunActionCommand { get; }
    public RelayCommand ApplyPendingPluginChangesCommand { get; }
    public RelayCommand DiscardPendingPluginChangesCommand { get; }
    public AsyncRelayCommand CreateStarterPackCommand { get; }
    public IReadOnlyList<PipelineOptionItem> SamplePackOptions { get; }
    private string _selectedSamplePackId = "";
    public string SelectedSamplePackId
    {
        get => _selectedSamplePackId;
        set => SetField(ref _selectedSamplePackId, value);
    }
    public AsyncRelayCommand InstallSamplePackCommand { get; }

    private void PopulatePipelineOptions()
    {
        ReplaceCollection(SyntaxModuleOptions, _pipelineRegistry.SyntaxGenerators.Select(m => new PipelineOptionItem(m.Id, m.Name, m.Description)));
        ReplaceCollection(MorphologyModuleOptions, _pipelineRegistry.MorphologyRealizers.Select(m => new PipelineOptionItem(m.Id, m.Name, m.Description)));
        ReplaceCollection(OrthographyModuleOptions, _pipelineRegistry.OrthographyRenderers.Select(m => new PipelineOptionItem(m.Id, m.Name, m.Description)));
    }

    private void RebuildPipelinePhonoItems()
    {
        var enabled = _project.Pipeline.EnabledPhonoPluginRules.ToHashSet(StringComparer.OrdinalIgnoreCase);
        var items = _pipelineRegistry.PhonoRules.Select(r =>
            new PipelinePhonoRuleItem(r.Id, r.Name, r.Description, enabled.Contains(r.Id), SyncPipelinePhonoFromUi));
        ReplaceCollection(PipelinePhonoRuleItems, items);
    }

    private void SyncPipelinePhonoFromUi()
    {
        _project.Pipeline.EnabledPhonoPluginRules = PipelinePhonoRuleItems.Where(i => i.IsEnabled).Select(i => i.Id).ToList();
        CommitAndRefresh("Toggled plugin phonology rule");
    }

    private void CommitAndRefresh(string reason)
    {
        PushCollectionsBackToProject();
        _history.PushSnapshot(_project);
        UndoCommand.RaiseCanExecuteChanged();
        RedoCommand.RaiseCanExecuteChanged();
        RefreshDerivedViews();
        StatusMessage = reason;
    }

    public void PushCollectionsBackToProject()
    {
        _project.Phonemes = Phonemes.ToList();
        _project.SyllableTemplates = SyllableTemplates.ToList();
        _project.PhonologyRules = PhonologyRules.ToList();
        _project.DiachronicRules = DiachronicRulesCollection.ToList();
        _project.Lexemes = Lexemes.ToList();
        _project.Affixes = Affixes.ToList();
        _project.OrthographyRules = OrthographyRules.ToList();
        _project.OrthographyExceptions = OrthographyExceptions.ToList();
        _project.WritingSystem.FeaturicRules = FeaturicRules.ToList();
        ProjectFactory.SyncLegacyLists(_project);
        ScheduleAutosave();
    }

    private void SyncCollectionsFromProject()
    {
        _isSyncingCollections = true;
        try
        {
            var preferredLexeme = _selectedInspectorLexeme;
            var preferredGlyph = _selectedGlyphId;

            ReplaceCollection(Phonemes, _project.Phonemes);
            ReplaceCollection(Consonants, _project.Phonemes.Where(p => p.Type == "C"));
            ReplaceCollection(Vowels, _project.Phonemes.Where(p => p.Type == "V"));
            ReplaceCollection(SyllableTemplates, _project.SyllableTemplates);
            ReplaceCollection(PhonologyRules, _project.PhonologyRules);
            ReplaceCollection(DiachronicRulesCollection, _project.DiachronicRules ?? new());
            ReplaceCollection(Lexemes, _project.Lexemes);
            ReplaceCollection(LexemeIds, _project.Lexemes.OrderBy(l => l.Lemma).Select(l => l.Lemma));
            var nominals = _project.Lexemes.Where(l => string.Equals(l.Pos, "N", StringComparison.OrdinalIgnoreCase) || string.Equals(l.Pos, "PRON", StringComparison.OrdinalIgnoreCase)).Select(l => l.Lemma).Distinct(StringComparer.OrdinalIgnoreCase).OrderBy(x => x).ToList();
            var verbsList = _project.Lexemes.Where(l => string.Equals(l.Pos, "V", StringComparison.OrdinalIgnoreCase)).Select(l => l.Lemma).Distinct(StringComparer.OrdinalIgnoreCase).OrderBy(x => x).ToList();
            var detList = new List<string> { "" };
            detList.AddRange(_project.Lexemes.Where(l => string.Equals(l.Pos, "DET", StringComparison.OrdinalIgnoreCase)).Select(l => l.Lemma).Distinct(StringComparer.OrdinalIgnoreCase).OrderBy(x => x));
            var adjList = new List<string> { "" };
            adjList.AddRange(_project.Lexemes.Where(l => string.Equals(l.Pos, "ADJ", StringComparison.OrdinalIgnoreCase)).Select(l => l.Lemma).Distinct(StringComparer.OrdinalIgnoreCase).OrderBy(x => x));
            var objList = new List<string> { "" };
            objList.AddRange(nominals);

            ReplaceCollection(ComposerSubjectOptions, nominals);
            ReplaceCollection(ComposerVerbOptions, verbsList);
            ReplaceCollection(ComposerDetOptions, detList);
            ReplaceCollection(ComposerAdjOptions, adjList);
            ReplaceCollection(ComposerObjectOptions, objList);

            if (string.IsNullOrWhiteSpace(ComposerSubjLemma) || !nominals.Contains(ComposerSubjLemma))
                _composerSubjLemma = nominals.FirstOrDefault() ?? "";
            if (string.IsNullOrWhiteSpace(ComposerVerbLemma) || !verbsList.Contains(ComposerVerbLemma))
                _composerVerbLemma = verbsList.FirstOrDefault() ?? "";
            if (!objList.Contains(ComposerObjLemma))
                _composerObjLemma = nominals.Skip(1).FirstOrDefault() ?? "";
            if (string.IsNullOrWhiteSpace(DerivBase1) && LexemeIds.Count > 0)
                _derivBase1 = LexemeIds[0];
            if (string.IsNullOrWhiteSpace(DerivSecondOrAffix) && LexemeIds.Count > 1)
                _derivSecondOrAffix = LexemeIds[1];

            _selectedInspectorLexeme = !string.IsNullOrEmpty(preferredLexeme) && LexemeIds.Contains(preferredLexeme)
                ? preferredLexeme
                : (LexemeIds.Count > 0 ? LexemeIds[0] : "");

            ReplaceCollection(Affixes, _project.Affixes);
            ReplaceCollection(OrthographyRules, _project.OrthographyRules);
            ReplaceCollection(OrthographyExceptions, _project.OrthographyExceptions);
            ReplaceCollection(GlyphIds, _project.WritingSystem.Glyphs.Keys.OrderBy(k => k));
            var nextGlyph = !string.IsNullOrEmpty(preferredGlyph) && _project.WritingSystem.Glyphs.ContainsKey(preferredGlyph)
                ? preferredGlyph
                : (GlyphIds.Count > 0 ? GlyphIds[0] : "");
            _selectedGlyphId = "";
            SelectedGlyphId = nextGlyph;
            ReplaceCollection(FeaturicRules, _project.WritingSystem.FeaturicRules);
            RebuildPipelinePhonoItems();
        }
        finally
        {
            _isSyncingCollections = false;
        }

        OnPropertyChanged(nameof(ProjectName));
        OnPropertyChanged(nameof(AllowedOnsetsText));
        OnPropertyChanged(nameof(AllowedCodasText));
        OnPropertyChanged(nameof(MaxOnsetCluster));
        OnPropertyChanged(nameof(MaxCodaCluster));
        OnPropertyChanged(nameof(ForbiddenPatternsText));
        OnPropertyChanged(nameof(SelectedStressPattern));
        OnPropertyChanged(nameof(SelectedWordOrder));
        OnPropertyChanged(nameof(SelectedClauseTemplate));
        OnPropertyChanged(nameof(SelectedAlignment));
        OnPropertyChanged(nameof(SelectedSplitErgativity));
        OnPropertyChanged(nameof(SelectedAdjectiveOrder));
        OnPropertyChanged(nameof(SelectedDeterminerOrder));
        OnPropertyChanged(nameof(SelectedAdpositionType));
        OnPropertyChanged(nameof(SelectedQuestionStrategy));
        OnPropertyChanged(nameof(ProDrop));
        OnPropertyChanged(nameof(PolypersonalAgreement));
        OnPropertyChanged(nameof(AllowNounIncorporation));
        OnPropertyChanged(nameof(AllowEmbeddedClauses));
        OnPropertyChanged(nameof(AllowRelativeClauses));
        OnPropertyChanged(nameof(AllowPassive));
        OnPropertyChanged(nameof(MaxClauseDepth));
        OnPropertyChanged(nameof(CustomSyntaxRulesText));
        OnPropertyChanged(nameof(SelectedCapitalization));
        OnPropertyChanged(nameof(SelectedWritingPresetId));
        OnPropertyChanged(nameof(ActiveWritingSystemName));
        OnPropertyChanged(nameof(SelectedFlowDirection));
        OnPropertyChanged(nameof(CursiveBonding));
        OnPropertyChanged(nameof(ContextualVariants));
        OnPropertyChanged(nameof(GlyphScale));
        OnPropertyChanged(nameof(LetterSpacing));
        OnPropertyChanged(nameof(WrapLimit));
        OnPropertyChanged(nameof(UseEngineLayer1));
        OnPropertyChanged(nameof(UseSandboxLayer1));
        OnPropertyChanged(nameof(ShapingInput));
        OnPropertyChanged(nameof(Layer1SourceDisplay));
        OnPropertyChanged(nameof(Layer1TokensSummary));
        OnPropertyChanged(nameof(CanvasWidth));
        OnPropertyChanged(nameof(CanvasHeight));
        OnPropertyChanged(nameof(OutputScriptCanvasWidth));
        OnPropertyChanged(nameof(OutputScriptCanvasHeight));
        OnPropertyChanged(nameof(OutputScriptSource));
        OnPropertyChanged(nameof(HyphenateSyllables));
        OnPropertyChanged(nameof(AllowDuplicates));
        OnPropertyChanged(nameof(SelectedSyntaxGeneratorId));
        OnPropertyChanged(nameof(SelectedMorphologyRealizerId));
        OnPropertyChanged(nameof(SelectedOrthographyRendererId));
        OnPropertyChanged(nameof(SelectedInspectorLexeme));
        OnPropertyChanged(nameof(ComposerSubjLemma));
        OnPropertyChanged(nameof(ComposerVerbLemma));
        OnPropertyChanged(nameof(ComposerObjLemma));
        OnPropertyChanged(nameof(DerivBase1));
        OnPropertyChanged(nameof(DerivSecondOrAffix));
        OnPropertyChanged(nameof(SelectedNumeralBase));
        OnPropertyChanged(nameof(NumeralBaseText));
        OnPropertyChanged(nameof(SelectedNumeralSubBase));
        OnPropertyChanged(nameof(NumeralSubBaseText));
        OnPropertyChanged(nameof(SelectedNumeralOrder));
        OnPropertyChanged(nameof(NumeralAdditiveLinker));
        OnPropertyChanged(nameof(NumeralMultiplierLinker));
        OnPropertyChanged(nameof(NumeralOrdinalPrefix));
        OnPropertyChanged(nameof(NumeralOrdinalSuffix));
        OnPropertyChanged(nameof(NumeralClassifier));
        RaiseSelectedGlyphPropertiesChanged();
    }

    public void RefreshDerivedViews() => RefreshDerivedViews(forceValidation: false);

    public void RefreshDerivedViews(bool forceValidation)
    {
        try { RunDerivationPreview(); } catch { }
        try { RefreshMorphPreview(); } catch { }
        try { RefreshNumeralPreview(); } catch { }
        try { RefreshSyntaxPreview(); } catch { }
        try { RefreshOrthPreview(); } catch { }
        try { RefreshWritingCanvas(); } catch { }
        try { RefreshInspectors(); } catch { }
        if (forceValidation || _preferences.RunLiveValidation)
        {
            try { RefreshDiagnostics(); } catch { }
        }
        try { SimulateComparativeTree(); } catch { }
        try
        {
            if (GeneratedSentences.Count == 0) GenerateBatchSentences();
            else { RefreshOutputScriptPreview(); RunCorpusAnalytics(); }
        }
        catch
        {
            try { RefreshOutputScriptPreview(); } catch { }
        }
    }

    private void AddPhoneme(string kind)
    {
        var sym = NewPhonemeSymbol.Trim();
        if (string.IsNullOrEmpty(sym)) return;
        var existing = _project.Phonemes.FirstOrDefault(p => p.Symbol == sym && p.Type == kind);
        var created = ProjectFactory.CreatePhoneme(sym, kind, NewPhonemeWeight, NewAllowOnset, NewAllowCoda);
        if (existing is not null) created.Features = existing.Features;

        _project.Phonemes.RemoveAll(p => p.Symbol == sym && p.Type == kind);
        _project.Phonemes.Add(created);
        NewPhonemeSymbol = "";
        SyncCollectionsFromProject();
        CommitAndRefresh($"Added phoneme '{sym}'");
    }

    private void RemovePhoneme(Phoneme? p)
    {
        if (p is null) return;
        _project.Phonemes.Remove(p);
        SyncCollectionsFromProject();
        CommitAndRefresh($"Removed phoneme '{p.Symbol}'");
    }

    private void AddTemplate()
    {
        if (string.IsNullOrWhiteSpace(NewTemplatePattern)) return;
        SyllableTemplates.Add(new SyllableTemplate { Pattern = NewTemplatePattern.Trim(), Weight = Math.Max(1, NewTemplateWeight) });
        NewTemplatePattern = "";
        CommitAndRefresh("Added syllable template");
    }

    private void RemoveTemplate(SyllableTemplate? t)
    {
        if (t is null) return;
        SyllableTemplates.Remove(t);
        CommitAndRefresh("Removed syllable template");
    }

    private void AddPhonoRule()
    {
        if (string.IsNullOrWhiteSpace(NewRuleName)) return;
        PhonologyRules.Add(new PhonologyRuleSpec
        {
            Name = NewRuleName.Trim(),
            Target = string.IsNullOrWhiteSpace(NewRuleTarget) ? "∅" : NewRuleTarget.Trim(),
            Replacement = string.IsNullOrWhiteSpace(NewRuleReplacement) ? "∅" : NewRuleReplacement.Trim(),
            PrevPhone = string.IsNullOrWhiteSpace(NewRulePrev) ? null : NewRulePrev.Trim(),
            NextPhone = string.IsNullOrWhiteSpace(NewRuleNext) ? null : NewRuleNext.Trim(),
            Condition = NewRuleCond.Trim(),
            Enabled = true
        });
        CommitAndRefresh("Added phonological rule");
    }

    private void RemovePhonoRule(PhonologyRuleSpec? r)
    {
        var target = r ?? SelectedRule;
        if (target is null) return;
        PhonologyRules.Remove(target);
        CommitAndRefresh("Removed phonological rule");
    }

    private void MovePhonoRule(PhonologyRuleSpec? r, int delta)
    {
        var target = r ?? SelectedRule;
        if (target is null) return;
        int idx = PhonologyRules.IndexOf(target);
        int next = idx + delta;
        if (idx < 0 || next < 0 || next >= PhonologyRules.Count) return;
        PhonologyRules.Move(idx, next);
        SelectedRule = target;
        CommitAndRefresh("Reordered phonological rule");
    }

    private void RunDerivationPreview()
    {
        var ur = MorphologyEngine.SplitPhones(TestWordUr);
        var res = PhonologyEngine.Derive(ur, _project, _engine.ResolvePluginRules(_project));
        var sylText = string.Join(".", res.Syllables.Select((s, idx) =>
            (idx == res.StressIndex ? "ˈ" : "") + string.Concat(s.Onset) + string.Concat(s.Nucleus) + string.Concat(s.Coda)));
        var lines = res.Steps.Select(s => $"{s.Label}: {s.Value}").ToList();
        lines.Add($"Syllables: {(string.IsNullOrEmpty(sylText) ? "(none)" : sylText)}");
        DerivationResult = string.Join(Environment.NewLine, lines);
    }

    private void AddLexeme()
    {
        var lemma = NewLexLemma.Trim();
        if (string.IsNullOrEmpty(lemma)) return;
        _project.Lexemes.RemoveAll(l => string.Equals(l.Lemma, lemma, StringComparison.OrdinalIgnoreCase));
        var entry = new LexemeEntry
        {
            Lemma = lemma,
            Pos = string.IsNullOrWhiteSpace(NewLexPos) ? "N" : NewLexPos.Trim(),
            UR = string.Join(" ", MorphologyEngine.SplitPhones(NewLexUr)),
            Gloss = string.IsNullOrWhiteSpace(NewLexGloss) ? null : NewLexGloss.Trim(),
            Etymology = string.IsNullOrWhiteSpace(NewLexEtymology) ? null : NewLexEtymology.Trim(),
            LexClass = string.IsNullOrWhiteSpace(NewLexClass) ? null : NewLexClass.Trim(),
            Spelling = string.IsNullOrWhiteSpace(NewLexSpelling) ? null : NewLexSpelling.Trim(),
            ProtoUR = string.IsNullOrWhiteSpace(NewLexProtoUr) ? null : string.Join(" ", MorphologyEngine.SplitPhones(NewLexProtoUr)),
            SemanticTagsSummary = NewLexSemanticTags
        };
        if (!string.IsNullOrWhiteSpace(NewLexIrregulars))
            entry.IrregularsSummary = NewLexIrregulars.Trim();

        _project.Lexemes.Add(entry);
        NewLexLemma = "";
        NewLexUr = "";
        NewLexGloss = "";
        NewLexEtymology = "";
        NewLexClass = "";
        NewLexSpelling = "";
        NewLexIrregulars = "";
        NewLexProtoUr = "";
        NewLexSemanticTags = "";
        SyncCollectionsFromProject();
        CommitAndRefresh($"Added lexeme '{lemma}'");
    }

    private void CreateDerivedLexeme()
    {
        if (string.IsNullOrWhiteSpace(DerivBase1) || string.IsNullOrWhiteSpace(DerivSecondOrAffix))
        {
            DerivStatusMessage = "Enter base stem and second stem/affix.";
            return;
        }
        PushCollectionsBackToProject();
        var res = LexiconTools.CreateDerivedLexeme(
            _project,
            SelectedDerivMode,
            DerivBase1,
            DerivSecondOrAffix,
            DerivNewLemma,
            DerivNewPos,
            DerivNewGloss,
            _pipelineRegistry);
        _project.Lexemes.RemoveAll(l => string.Equals(l.Lemma, res.Entry.Lemma, StringComparison.OrdinalIgnoreCase));
        _project.Lexemes.Add(res.Entry);
        DerivStatusMessage = res.PhonotacticIssues.Count == 0
            ? $"Created '{res.Entry.Lemma}' [{res.SurfacePronunciation}] -> {res.OrthographicForm}"
            : $"Created '{res.Entry.Lemma}' ({res.PhonotacticIssues.Count} phonotactic note(s))";
        DerivNewLemma = "";
        DerivNewGloss = "";
        SyncCollectionsFromProject();
        CommitAndRefresh($"Derived lexeme '{res.Entry.Lemma}'");
    }

    private void SeedCoreSwadeshLexicon()
    {
        PushCollectionsBackToProject();
        var res = LexiconTools.GenerateCoreSwadeshStarter(_project, Environment.TickCount, overwriteExisting: false, _pipelineRegistry);
        SyncCollectionsFromProject();
        CommitAndRefresh($"Seeded {res.AddedLexemes.Count} Swadesh core lexemes ({res.SkippedExistingCount} already present)");
    }

    private void RemoveLexeme(LexemeEntry? l)
    {
        if (l is null) return;
        _project.Lexemes.Remove(l);
        SyncCollectionsFromProject();
        CommitAndRefresh($"Removed lexeme '{l.Lemma}'");
    }

    private void AddAffix()
    {
        if (string.IsNullOrWhiteSpace(NewAffixName)) return;
        Affixes.Add(new AffixEntry
        {
            Name = NewAffixName.Trim(),
            Pos = string.IsNullOrWhiteSpace(NewAffixPos) ? "N" : NewAffixPos.Trim(),
            FeatureName = NewAffixFeatName.Trim(),
            FeatureValue = NewAffixFeatVal.Trim(),
            Affix = NewAffixForm.Trim(),
            IsPrefix = NewAffixType == AffixType.Prefix,
            AffixType = NewAffixType,
            Condition = string.IsNullOrWhiteSpace(NewAffixCondition) ? null : NewAffixCondition.Trim(),
            Enabled = true
        });
        NewAffixName = "";
        NewAffixCondition = "";
        CommitAndRefresh("Added affix rule");
    }

    private void RemoveAffix(AffixEntry? a)
    {
        if (a is null) return;
        Affixes.Remove(a);
        CommitAndRefresh("Removed affix rule");
    }

    private void MoveAffix(AffixEntry? a, int delta)
    {
        if (a is null) return;
        int idx = Affixes.IndexOf(a);
        int next = idx + delta;
        if (idx < 0 || next < 0 || next >= Affixes.Count) return;
        Affixes.Move(idx, next);
        CommitAndRefresh("Reordered affix rule");
    }

    private void RefreshMorphPreview()
    {
        var morph = _engine.ResolveMorphology(_project);
        IReadOnlyList<Feat> feats = string.IsNullOrWhiteSpace(MorphPreviewFeatName)
            ? Array.Empty<Feat>()
            : new[] { new Feat(MorphPreviewFeatName.Trim(), MorphPreviewFeatVal.Trim()) };
        MorphPreviewOutput = morph.RealizeForPreview(MorphPreviewLemma, MorphPreviewPos, feats, _project);
    }

    private void RefreshNumeralPreview()
    {
        var res = NumeralTools.GenerateNumeral(_project, TestNumeralValue, TestNumeralOrdinal, _pipelineRegistry);
        NumeralTestOutput = $"{res.Written}  [{res.SurfaceForm}]  ({res.GlossBreakdown})";
        var rows = NumeralTools.GenerateNumeralTable(_project, null, TestNumeralOrdinal, _pipelineRegistry);
        ReplaceCollection(NumeralTableRows, rows);
    }

    private void SeedNumeralRoots()
    {
        PushCollectionsBackToProject();
        var res = NumeralTools.SeedNumeralLexemes(_project, Environment.TickCount, overwriteExisting: false, _pipelineRegistry);
        NumeralSeedStatus = $"Seeded {res.AddedLexemes.Count} base-{SelectedNumeralBase} root(s) ({res.SkippedExistingCount} existing)";
        SyncCollectionsFromProject();
        CommitAndRefresh(NumeralSeedStatus);
    }

    private void RefreshSyntaxPreview()
    {
        var constraints = new Dictionary<string, string>
        {
            ["Tense"] = SyntaxTensePreview,
            ["Mood"] = SyntaxMoodPreview
        };
        if (SyntaxVoicePreview is "Active" or "Passive")
            constraints["Voice"] = SyntaxVoicePreview;

        var res = _engine.GenerateSentence(_project, SyntaxPreviewSeed, SyntaxApproxWords, constraints);
        SyntaxWrittenPreview = res.Written;
        SyntaxSurfacePreview = string.Join(" ", res.SurfaceWords.Select(w => string.Concat(w)));
        SyntaxLinearPreview = string.Join(" ", res.Tree.Leaves().Select(l => $"{l.Lemma}/{l.Category}"));
        SyntaxIgtPreview = LangEngine.FormatInterlinearGloss(_engine, res.Tree, _project);
        SyntaxTreeSummary = ConfigurableSyntaxGenerator.FormatSyntaxTree(res.Tree.Root, 0, false);
        ApplyVisualSyntaxTreeLayout(res.Tree.Root, $"Syntax Preview: {res.Written}");
        ComposePhraseFromUi(focusVisualTree: false);
    }

    private void ApplyVisualSyntaxTreeLayout(SyntaxNode root, string sourceLabel)
    {
        try
        {
            var layout = TreeDiagramEngine.BuildSyntaxTreeLayout(root);
            _latestSyntaxTreeLayout = layout;
            SyntaxTreeCanvasWidth = layout.Width;
            SyntaxTreeCanvasHeight = layout.Height;
            SyntaxTreeVisualSource = sourceLabel;
            ReplaceCollection(SyntaxTreeNodes, layout.Nodes);
            ReplaceCollection(SyntaxTreeEdges, layout.Edges);
        }
        catch
        {
            // Keep UI resilient
        }
    }

    private void ComposePhraseFromUi(bool focusVisualTree = false)
    {
        try
        {
            var req = new PhraseComposerRequest(
                SubjectLemma: ComposerSubjLemma,
                SubjectDetLemma: string.IsNullOrWhiteSpace(ComposerSubjDetLemma) ? null : ComposerSubjDetLemma,
                SubjectAdjLemma: string.IsNullOrWhiteSpace(ComposerSubjAdjLemma) ? null : ComposerSubjAdjLemma,
                VerbLemma: ComposerVerbLemma,
                ObjectLemma: string.IsNullOrWhiteSpace(ComposerObjLemma) ? null : ComposerObjLemma,
                ObjectDetLemma: string.IsNullOrWhiteSpace(ComposerObjDetLemma) ? null : ComposerObjDetLemma,
                ObjectAdjLemma: string.IsNullOrWhiteSpace(ComposerObjAdjLemma) ? null : ComposerObjAdjLemma,
                GlossPrompt: string.IsNullOrWhiteSpace(ComposerGlossPrompt) ? null : ComposerGlossPrompt,
                Tense: ComposerTense,
                Mood: ComposerMood,
                Voice: ComposerVoice,
                SubjectNumber: ComposerSubjNumber,
                ObjectNumber: ComposerObjNumber);
            var comp = PhraseComposer.Compose(_engine, _project, req);
            ComposerWrittenOutput = comp.Sentence.Written;
            ComposerSurfaceOutput = string.Join(" ", comp.Sentence.SurfaceWords.Select(w => string.Concat(w)));
            ComposerIgtOutput = comp.InterlinearGloss;
            ComposerTreeOutput = comp.SyntaxTreeText;
            ComposerStatus = comp.ResolvedSlotsSummary;
            if (focusVisualTree)
            {
                ApplyVisualSyntaxTreeLayout(comp.Sentence.Tree.Root, $"Composed Phrase: {comp.Sentence.Written}");
            }
        }
        catch (Exception ex)
        {
            ComposerStatus = $"Composer error: {ex.Message}";
        }
    }

    private void AddOrthRule()
    {
        if (string.IsNullOrWhiteSpace(NewOrthPhone)) return;
        OrthographyRules.Add(new OrthRuleEntry
        {
            Phone = NewOrthPhone.Trim(),
            Grapheme = NewOrthGrapheme,
            PrevContext = string.IsNullOrWhiteSpace(NewOrthPrev) ? null : NewOrthPrev.Trim(),
            NextContext = string.IsNullOrWhiteSpace(NewOrthNext) ? null : NewOrthNext.Trim(),
            Enabled = true
        });
        NewOrthPhone = "";
        NewOrthGrapheme = "";
        NewOrthPrev = "";
        NewOrthNext = "";
        CommitAndRefresh("Added orthography mapping");
    }

    private void RemoveOrthRule(OrthRuleEntry? r)
    {
        if (r is null) return;
        OrthographyRules.Remove(r);
        CommitAndRefresh("Removed orthography mapping");
    }

    private void AddOrthException()
    {
        if (string.IsNullOrWhiteSpace(NewExInput)) return;
        OrthographyExceptions.Add(new OrthExceptionEntry { Input = NewExInput.Trim(), Output = NewExOutput.Trim() });
        NewExInput = "";
        NewExOutput = "";
        CommitAndRefresh("Added orthography exception");
    }

    private void RemoveOrthException(OrthExceptionEntry? e)
    {
        if (e is null) return;
        OrthographyExceptions.Remove(e);
        CommitAndRefresh("Removed orthography exception");
    }

    private void RefreshOrthPreview()
    {
        var orth = _engine.ResolveOrthography(_project);
        var words = OrthPreviewInput
            .Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries)
            .Select(w => (IReadOnlyList<string>)w.Select(c => c.ToString()).ToList())
            .ToList();
        var res = orth.Render(words, _project);
        OrthPreviewOutput = res.Text;
        OrthPreviewTokens = "Layer 1 Tokens: " + string.Join(" ", res.Tokens.Select(t => $"[{t.Id}:{t.PositionInWord}]"));
    }

    private void ApplyWritingPreset(string key)
    {
        _project.WritingSystem = WritingSystemEngine.CreatePreset(key);
        _shapingInput = WritingSystemEngine.GetSampleInput(null);
        OnPropertyChanged(nameof(ShapingInput));
        SyncCollectionsFromProject();
        CommitAndRefresh($"Applied writing preset: {key}");
    }

    private void ApplyLanguageWritingPreset()
    {
        var presetId = string.IsNullOrWhiteSpace(SelectedWritingPresetId) ? "english" : SelectedWritingPresetId;
        _project.WritingSystem = WritingSystemEngine.CreateForLanguage(presetId);
        _shapingInput = WritingSystemEngine.GetSampleInput(presetId);
        OnPropertyChanged(nameof(ShapingInput));
        SyncCollectionsFromProject();
        CommitAndRefresh($"Applied writing system: {_project.WritingSystem.Name}");
    }

    private void AddCustomGlyph()
    {
        var id = NewGlyphId.Trim().ToLowerInvariant();
        if (string.IsNullOrEmpty(id) || _project.WritingSystem.Glyphs.ContainsKey(id)) return;
        bool isVert = _project.WritingSystem.FlowDirection is Conlanger.SDK.FlowDirection.TTB_LTR or Conlanger.SDK.FlowDirection.TTB_RTL;
        _project.WritingSystem.Glyphs[id] = new GlyphDefinition
        {
            Id = id,
            Label = id,
            SvgPath = isVert ? "M 50 10 L 50 38 L 72 52 L 50 66 L 50 90" : "M 15 55 L 40 30 L 65 70 L 85 55",
            EnteringAnchor = isVert ? new(50, 10) : new(15, 55),
            ExitingAnchor = isVert ? new(50, 90) : new(85, 55),
            AdvanceWidth = 74,
            AdvanceHeight = 80
        };
        NewGlyphId = "";
        ReplaceCollection(GlyphIds, _project.WritingSystem.Glyphs.Keys.OrderBy(k => k));
        SelectedGlyphId = id;
        CommitAndRefresh($"Added glyph '{id}'");
    }

    private void AutoFillMissingGlyphs()
    {
        int added = WritingSystemEngine.EnsureMissingGlyphs(_project);
        SyncCollectionsFromProject();
        CommitAndRefresh(added > 0
            ? $"Auto-generated {added} missing glyph(s) for active phonology & orthography"
            : "All active phonemes and graphemes already have glyph definitions");
    }

    private string GetActiveVariantPath() => SelectedGlyphVariant switch
    {
        "Initial" => SelectedGlyphInitialPath,
        "Medial" => SelectedGlyphMedialPath,
        "Final" => SelectedGlyphFinalPath,
        _ => SelectedGlyphSvgPath
    };

    private void SetActiveVariantPath(string path)
    {
        switch (SelectedGlyphVariant)
        {
            case "Initial":
                SelectedGlyphInitialPath = path;
                break;
            case "Medial":
                SelectedGlyphMedialPath = path;
                break;
            case "Final":
                SelectedGlyphFinalPath = path;
                break;
            default:
                SelectedGlyphSvgPath = path;
                break;
        }
    }

    public void AppendGlyphStroke(string svgSubpath)
    {
        if (ActiveGlyph is null || string.IsNullOrWhiteSpace(svgSubpath)) return;
        var current = GetActiveVariantPath().Trim();
        var next = string.IsNullOrEmpty(current) ? svgSubpath.Trim() : $"{current} {svgSubpath.Trim()}";
        SetActiveVariantPath(next);
        StatusMessage = $"Added stroke to '{SelectedGlyphId}' ({SelectedGlyphVariant})";
    }

    private void UndoSelectedGlyphStroke()
    {
        if (ActiveGlyph is null) return;
        var current = GetActiveVariantPath().Trim();
        if (string.IsNullOrEmpty(current)) return;
        int lastMove = current.LastIndexOf('M');
        if (lastMove <= 0)
        {
            SetActiveVariantPath("");
        }
        else
        {
            SetActiveVariantPath(current[..lastMove].TrimEnd());
        }
        StatusMessage = $"Undid last stroke on '{SelectedGlyphId}'";
    }

    private void ClearSelectedGlyphPath()
    {
        if (ActiveGlyph is null) return;
        SetActiveVariantPath("");
        StatusMessage = $"Cleared {SelectedGlyphVariant} path on '{SelectedGlyphId}'";
    }

    public void SetSelectedGlyphAnchor(bool isEntering, double x, double y)
    {
        if (ActiveGlyph is null) return;
        double cx = Math.Round(Math.Clamp(x, 0, 100), 1);
        double cy = Math.Round(Math.Clamp(y, 0, 100), 1);
        if (isEntering)
        {
            ActiveGlyph.EnteringAnchor = new AnchorPoint(cx, cy);
            OnPropertyChanged(nameof(SelectedGlyphEnterX));
            OnPropertyChanged(nameof(SelectedGlyphEnterY));
        }
        else
        {
            ActiveGlyph.ExitingAnchor = new AnchorPoint(cx, cy);
            OnPropertyChanged(nameof(SelectedGlyphExitX));
            OnPropertyChanged(nameof(SelectedGlyphExitY));
        }
        RefreshWritingCanvas();
        RefreshOutputScriptPreview();
        ScheduleAutosave();
    }

    private void AddFeaturicRule()
    {
        if (string.IsNullOrWhiteSpace(NewFeaturicName) || string.IsNullOrWhiteSpace(NewFeaturicPath)) return;
        FeaturicRules.Add(new FeaturicAssemblyRule
        {
            Id = $"rule-{DateTime.UtcNow.Ticks}",
            Name = NewFeaturicName.Trim(),
            TargetGlyphId = string.IsNullOrWhiteSpace(NewFeaturicTarget) ? "*" : NewFeaturicTarget.Trim(),
            ContextPosition = NewFeaturicContext,
            AppendSvgPath = NewFeaturicPath.Trim(),
            Enabled = true
        });
        CommitAndRefresh("Added featuric assembly rule");
    }

    private void RemoveFeaturicRule(FeaturicAssemblyRule? r)
    {
        if (r is null) return;
        FeaturicRules.Remove(r);
        CommitAndRefresh("Removed featuric assembly rule");
    }

    public IReadOnlyList<GraphemeToken> BuildCurrentLayer1Tokens(out string sourceLabel)
    {
        if (UseEngineLayer1)
        {
            var res = _engine.GenerateSentence(_project, WsEngineSeed, 4, new Dictionary<string, string> { ["Tense"] = "Past" });
            sourceLabel = res.Written;
            return res.Tokens;
        }
        sourceLabel = ShapingInput;
        return WritingSystemEngine.TokenizeRawInput(ShapingInput, _project.WritingSystem.Glyphs.Keys);
    }

    private void RefreshWritingCanvas()
    {
        var tokens = BuildCurrentLayer1Tokens(out var sourceLabel);
        Layer1SourceDisplay = sourceLabel;
        Layer1TokensSummary = string.Join("  ", tokens.Select(t => $"{t.Id}:{(t.PositionInWord.Length > 0 ? t.PositionInWord[0] : 'i')}"));

        var result = WritingSystemEngine.RunShapingGraph(tokens, _project.WritingSystem);
        CanvasWidth = result.Width;
        CanvasHeight = result.Height;
        double scale = _project.WritingSystem.GlyphScale > 0 ? _project.WritingSystem.GlyphScale : 0.72;

        ShapedGlyphs.Clear();
        foreach (var g in result.Glyphs)
        {
            Geometry geom;
            try { geom = Geometry.Parse(g.SvgPath); }
            catch { geom = Geometry.Empty; }

            var extras = new List<Geometry>();
            foreach (var ep in g.ExtraPaths)
            {
                try { extras.Add(Geometry.Parse(ep)); } catch { }
            }

            ShapedGlyphs.Add(new RenderedGlyphItem
            {
                X = g.X,
                Y = g.Y,
                Scale = scale,
                PathGeometry = geom,
                ExtraGeometries = extras,
                TokenLabel = g.Token.Id,
                Variant = g.VariantUsed,
                EnterX = g.EnteringWorld.X,
                EnterY = g.EnteringWorld.Y,
                ExitX = g.ExitingWorld.X,
                ExitY = g.ExitingWorld.Y
            });
        }

        ReplaceCollection(ShapingTrace, result.Trace);
    }

    private void RefreshOutputScriptPreview(string? sourceText = null)
    {
        var raw = string.IsNullOrWhiteSpace(sourceText)
            ? (GeneratedSentences.FirstOrDefault() ?? (string.IsNullOrWhiteSpace(DiscourseParagraphText) ? ShapingInput : DiscourseParagraphText))
            : sourceText;
        OutputScriptSource = raw;

        var tokens = WritingSystemEngine.TokenizeRawInput(raw, _project.WritingSystem.Glyphs.Keys);
        var result = WritingSystemEngine.RunShapingGraph(tokens, _project.WritingSystem);
        OutputScriptCanvasWidth = Math.Max(320, result.Width);
        OutputScriptCanvasHeight = Math.Max(110, result.Height);
        double scale = _project.WritingSystem.GlyphScale > 0 ? _project.WritingSystem.GlyphScale : 0.72;

        OutputScriptGlyphs.Clear();
        foreach (var g in result.Glyphs)
        {
            Geometry geom;
            try { geom = Geometry.Parse(g.SvgPath); }
            catch { geom = Geometry.Empty; }

            var extras = new List<Geometry>();
            foreach (var ep in g.ExtraPaths)
            {
                try { extras.Add(Geometry.Parse(ep)); } catch { }
            }

            OutputScriptGlyphs.Add(new RenderedGlyphItem
            {
                X = g.X,
                Y = g.Y,
                Scale = scale,
                PathGeometry = geom,
                ExtraGeometries = extras,
                TokenLabel = g.Token.Id,
                Variant = g.VariantUsed,
                EnterX = g.EnteringWorld.X,
                EnterY = g.EnteringWorld.Y,
                ExitX = g.ExitingWorld.X,
                ExitY = g.ExitingWorld.Y
            });
        }
    }

    private void GenerateBatchSentences()
    {
        PushCollectionsBackToProject();
        var constraints = new Dictionary<string, string>();
        if (!string.IsNullOrWhiteSpace(ConstraintFeatName) && !string.IsNullOrWhiteSpace(ConstraintFeatVal))
            constraints[ConstraintFeatName.Trim()] = ConstraintFeatVal.Trim();
        if (!constraints.ContainsKey("Mood"))
            constraints["Mood"] = OutputMoodFilter;
        if (OutputVoiceFilter is "Active" or "Passive" && !constraints.ContainsKey("Voice"))
            constraints["Voice"] = OutputVoiceFilter;

        int baseSeed = int.TryParse(OutputSeedText, out var parsed) ? parsed : Environment.TickCount;
        var list = new List<string>(SampleCount);
        _lastBatchCorpus.Clear();
        for (int i = 0; i < SampleCount; i++)
        {
            var res = _engine.GenerateSentence(_project, baseSeed + i, OutputApproxWords, constraints);
            list.Add(res.Written);
            _lastBatchCorpus.Add((res.Written, string.Join(" ", res.SurfaceWords.Select(w => string.Concat(w)))));
        }

        ReplaceCollection(GeneratedSentences, list);
        BatchOutputText = string.Join(Environment.NewLine, list.Select((s, idx) => $"{idx + 1}. {s}"));
        RefreshOutputScriptPreview(list.FirstOrDefault());
        RunCorpusAnalytics();
        StatusMessage = $"Generated {list.Count} sentence(s)";
    }

    public CompiledFontResult BuildCompiledFont()
    {
        PushCollectionsBackToProject();
        var res = FontCompiler.CompileToTrueType(_project.WritingSystem, _project.Name, StrictCustomFontOnly);
        ReplaceCollection(CompiledFontMappings, res.Mappings);
        int puaCount = res.Mappings.Count(m => m.IsPua);
        CompiledFontSummary = $"Compiled '{res.FamilyName}' ({res.FileName}): {res.GlyphCount} glyphs, {res.MappedCount} mapped ({puaCount} PUA), {res.LigatureCount} liga, {res.ContextualVariantCount} init/medi/fina, {res.KerningPairCount} kern, {res.Bytes.Length:N0} bytes.";
        return res;
    }

    private void RunCorpusAnalytics()
    {
        try
        {
            PushCollectionsBackToProject();
            var report = CorpusAnalyticsEngine.Analyze(
                _project,
                _engine,
                _lastBatchCorpus.Count > 0 ? _lastBatchCorpus : null);
            _latestAnalytics = report;
            AnalyticsOverviewText =
                $"Lexemes: {report.LexiconCount}  |  Sentences: {report.SentenceCount}  |  Tokens/Types: {report.TokenCount}/{report.TypeCount}  |  TTR: {report.Ttr:F3}  |  Guiraud R: {report.GuiraudR:F2}  |  Means: {report.MeanWordsPerSentence:F1} w/sent, {report.MeanSyllablesPerWord:F2} syl/w, {report.MeanWordLengthChars:F1} ch/w  |  C/V: {report.ConsonantSharePercent:F1}% / {report.VowelSharePercent:F1}%";
            AnalyticsUnusedText = report.UnusedInventoryText;
            ReplaceCollection(AnalyticsPosRows, report.PosCounts);
            ReplaceCollection(AnalyticsZipfRows, report.ZipfTopWords);
            ReplaceCollection(AnalyticsPhoneRows, report.PhonemeFrequencies);
            ReplaceCollection(AnalyticsSyllableRows, report.SyllablePatterns);
            ReplaceCollection(AnalyticsCollisions, report.Collisions);
        }
        catch (Exception ex)
        {
            AnalyticsOverviewText = $"Analytics error: {ex.Message}";
        }
    }

    public string ExportAnalyticsMarkdown()
    {
        var report = _latestAnalytics ?? CorpusAnalyticsEngine.Analyze(
            _project,
            _engine,
            _lastBatchCorpus.Count > 0 ? _lastBatchCorpus : null);
        return CorpusAnalyticsEngine.FormatMarkdown(report, _project.Name);
    }

    private void GenerateWords()
    {
        PushCollectionsBackToProject();
        int seed = int.TryParse(OutputSeedText, out var parsed) ? parsed : Environment.TickCount;
        var words = WordGenerator.GenerateWords(_project, WordCount, SyllablesPerWord, seed, _pipelineRegistry);
        GeneratedWordsText = string.Join(Environment.NewLine, words);
        StatusMessage = $"Generated {words.Count} candidate word(s)";
    }

    private InflectedWord RealizeSingleWordDetailed(IMorphologyRealizer morph, string lemma, string pos, IReadOnlyList<Feat> features) =>
        morph.RealizeDetailed(new SyntaxTree(new SyntaxNode(pos, lemma, features)), _project).FirstOrDefault()
        ?? new InflectedWord(Array.Empty<string>(), lemma, pos, features);

    private void RefreshInspectors()
    {
        var targetLemma = string.IsNullOrWhiteSpace(SelectedInspectorLexeme)
            ? (_project.Lexemes.FirstOrDefault()?.Lemma ?? "person")
            : SelectedInspectorLexeme;
        var lex = _project.Lexemes.FirstOrDefault(l => string.Equals(l.Lemma, targetLemma, StringComparison.OrdinalIgnoreCase))
            ?? new LexemeEntry { Lemma = targetLemma, Pos = "N", UR = targetLemma };

        var morph = _engine.ResolveMorphology(_project);
        var orth = _engine.ResolveOrthography(_project);
        var pluginRules = _engine.ResolvePluginRules(_project);

        var presWord = RealizeSingleWordDetailed(morph, lex.Lemma, lex.Pos, Array.Empty<Feat>());
        var pastFeats = new[] { new Feat("Tense", "Past") };
        var pastWord = RealizeSingleWordDetailed(morph, lex.Lemma, lex.Pos, pastFeats);
        var plurFeats = new[] { new Feat("Number", "Pl") };
        var plurWord = RealizeSingleWordDetailed(morph, lex.Lemma, lex.Pos, plurFeats);
        var sg3Feats = new[] { new Feat("Tense", "Pres"), new Feat("Person", "3"), new Feat("Number", "Sing"), new Feat("Agreement", "3sg") };
        var sg3Word = RealizeSingleWordDetailed(morph, lex.Lemma, lex.Pos, sg3Feats);
        var accFeats = new[] { new Feat("Case", "Acc") };
        var accWord = RealizeSingleWordDetailed(morph, lex.Lemma, lex.Pos, accFeats);

        var presDerived = PhonologyEngine.Derive(presWord.Phones, _project, pluginRules);
        var presCtx = new RealizedWordContext(presDerived.SurfacePhones, lex.Lemma, lex.Pos, Array.Empty<Feat>(), lex.Spelling, presWord.IsIrregular);

        var lines = new List<string>
        {
            $"Lemma: {lex.Lemma}",
            $"POS: {lex.Pos}",
            $"Gloss: {(string.IsNullOrWhiteSpace(lex.Gloss) ? "(none)" : lex.Gloss)}",
            $"Etymology: {(string.IsNullOrWhiteSpace(lex.Etymology) ? "(none)" : lex.Etymology)}",
            $"Class: {(string.IsNullOrWhiteSpace(lex.LexClass) ? "(none)" : lex.LexClass)}",
            $"UR: {lex.UR}",
            $"Spelling: {(string.IsNullOrWhiteSpace(lex.Spelling) ? "(phonemic)" : lex.Spelling)}",
            $"Irregulars: {(lex.Irregulars is { Count: > 0 } ? lex.IrregularsSummary : "(none)")}",
            $"SR(Pres): {string.Join(" ", presWord.Phones)}",
            $"SR(Past): {string.Join(" ", pastWord.Phones)}",
            $"SR(Plural): {string.Join(" ", plurWord.Phones)}",
            $"SR(3sg): {string.Join(" ", sg3Word.Phones)}",
            $"SR(Acc): {string.Join(" ", accWord.Phones)}",
            $"Orth(Pres): {orth.RenderWords(new[] { presCtx }, _project).Text}",
            "",
            "-- Enabled Affix Paradigm --"
        };

        foreach (var afx in _project.Affixes.Where(a => a.Enabled && string.Equals(a.Pos, lex.Pos, StringComparison.OrdinalIgnoreCase)))
        {
            var feats = afx.FeatureName == "Agreement" && afx.FeatureValue == "3sg"
                ? sg3Feats
                : new[] { new Feat(afx.FeatureName, afx.FeatureValue) };
            var inflected = RealizeSingleWordDetailed(morph, lex.Lemma, lex.Pos, feats);
            var derivedForm = PhonologyEngine.Derive(inflected.Phones, _project, pluginRules);
            var ctx = new RealizedWordContext(derivedForm.SurfacePhones, lex.Lemma, lex.Pos, feats, lex.Spelling, inflected.IsIrregular);
            var writtenForm = orth.RenderWords(new[] { ctx }, _project).Text;
            var condStr = string.IsNullOrWhiteSpace(afx.Condition) ? "" : $" / {afx.Condition}";
            lines.Add($"[{afx.EffectiveAffixType}] {afx.Name} [{afx.FeatureName}={afx.FeatureValue}{condStr}]: {string.Join(" ", derivedForm.SurfacePhones)} -> {writtenForm}");
        }
        InspectorLexemeText = string.Join(Environment.NewLine, lines);

        // Dynamic Full Inflectional Paradigm Matrix via ParadigmExporter
        var exportedRows = ParadigmExporter.BuildLexemeParadigm(_project, lex, _pipelineRegistry);
        ReplaceCollection(
            InspectorParadigmRows,
            exportedRows.Select(r => new ParadigmMatrixRow(r.FeatureCombo, r.UnderlyingForm, r.SurfaceForm, r.Orthography, r.Origin)));

        var syntax = _engine.ResolveSyntax(_project);
        var tree = syntax.Generate(new SentenceSpec(_project.ClauseTemplate.ToString(), 6, new Dictionary<string, string> { ["Tense"] = "Past" }), _project, new Random(3));
        InspectorSyntaxTreeText = ConfigurableSyntaxGenerator.FormatSyntaxTree(tree.Root, 0, true)
            + Environment.NewLine + Environment.NewLine
            + "-- Interlinear Gloss (IGT) --" + Environment.NewLine
            + LangEngine.FormatInterlinearGloss(_engine, tree, _project);

        var urPhones = MorphologyEngine.SplitPhones(lex.UR);
        var derived = PhonologyEngine.Derive(urPhones, _project, pluginRules);
        var syls = string.Join(" . ", derived.Syllables.Select((s, idx) =>
            $"{(idx == derived.StressIndex ? "ˈ" : "")}[{string.Concat(s.Onset)}|{string.Concat(s.Nucleus)}|{string.Concat(s.Coda)}]"));
        InspectorPhonologyTraceText = string.Join(Environment.NewLine, derived.Steps.Select(s => $"{s.Label}: {s.Value}").Append($"Syllabified: {syls}"));
    }

    private void PronounceInspectorLexeme()
    {
        var ipa = ResolveInspectorLexemeSurface();
        if (!string.IsNullOrEmpty(ipa)) IpaAudioPlayer.PlayIpaAsync(ipa);
    }

    private string ResolveInspectorLexemeSurface()
    {
        var targetLemma = string.IsNullOrWhiteSpace(SelectedInspectorLexeme)
            ? (_project.Lexemes.FirstOrDefault()?.Lemma ?? "person")
            : SelectedInspectorLexeme;
        var lex = _project.Lexemes.FirstOrDefault(l => string.Equals(l.Lemma, targetLemma, StringComparison.OrdinalIgnoreCase));
        if (lex is null) return "";
        var derived = PhonologyEngine.Derive(MorphologyEngine.SplitPhones(lex.UR), _project, _engine.ResolvePluginRules(_project));
        return string.Concat(derived.SurfacePhones);
    }

    private void PronounceFirstCorpusSentence()
    {
        var (surface, written) = ResolveCorpusSentenceSpeech();
        IpaAudioPlayer.PlayIpaAsync(surface, SelectedIntonationContour, written);
    }

    private (string Surface, string Written) ResolveCorpusSentenceSpeech()
    {
        int baseSeed = int.TryParse(OutputSeedText, out var parsed) ? parsed : 1;
        var constraints = new Dictionary<string, string>();
        if (!string.IsNullOrWhiteSpace(ConstraintFeatName) && !string.IsNullOrWhiteSpace(ConstraintFeatVal))
            constraints[ConstraintFeatName.Trim()] = ConstraintFeatVal.Trim();
        if (!constraints.ContainsKey("Mood")) constraints["Mood"] = OutputMoodFilter;
        if (OutputVoiceFilter is "Active" or "Passive" && !constraints.ContainsKey("Voice")) constraints["Voice"] = OutputVoiceFilter;
        var res = _engine.GenerateSentence(_project, baseSeed, OutputApproxWords, constraints);
        return (string.Join(" ", res.SurfaceWords.Select(w => string.Concat(w))), res.Written);
    }

    public Task<byte[]> SynthesizeMorphPreviewWavAsync() =>
        Task.Run(() => IpaAudioPlayer.SynthesizeIpaWavBytes(MorphPreviewOutput));

    public Task<byte[]> SynthesizeLexemeWavAsync(LexemeEntry lex) =>
        Task.Run(() => IpaAudioPlayer.SynthesizeIpaWavBytes((lex.UR ?? "").Replace(" ", "", StringComparison.Ordinal)));

    public Task<byte[]> SynthesizeNumeralWavAsync() =>
        Task.Run(() => IpaAudioPlayer.SynthesizeIpaWavBytes(NumeralTestOutput));

    public Task<byte[]> SynthesizeNumeralRowWavAsync(NumeralEntryResult row) =>
        Task.Run(() => IpaAudioPlayer.SynthesizeIpaWavBytes(row.SurfaceForm));

    public Task<byte[]> SynthesizeSyntaxPreviewWavAsync()
    {
        string surface = SyntaxSurfacePreview;
        string written = SyntaxWrittenPreview;
        var contour = SelectedIntonationContour;
        return Task.Run(() => IpaAudioPlayer.SynthesizeIpaWavBytes(surface, contour, written));
    }

    public Task<byte[]> SynthesizeComposerWavAsync()
    {
        string surface = ComposerSurfaceOutput;
        string written = ComposerWrittenOutput;
        var contour = SelectedIntonationContour;
        return Task.Run(() => IpaAudioPlayer.SynthesizeIpaWavBytes(surface, contour, written));
    }

    public Task<byte[]> SynthesizeCorpusWavAsync()
    {
        var (surface, written) = ResolveCorpusSentenceSpeech();
        var contour = SelectedIntonationContour;
        return Task.Run(() => IpaAudioPlayer.SynthesizeIpaWavBytes(surface, contour, written));
    }

    public Task<byte[]> SynthesizeInspectorLexemeWavAsync()
    {
        string ipa = ResolveInspectorLexemeSurface();
        return Task.Run(() => IpaAudioPlayer.SynthesizeIpaWavBytes(ipa));
    }

    private void RefreshDiagnostics()
    {
        var issues = ProjectValidator.Validate(_project, _pipelineRegistry.Validators);
        ReplaceCollection(Diagnostics, issues);
        _errorCount = issues.Count(i => i.Severity == DiagnosticSeverity.Error);
        _warningCount = issues.Count(i => i.Severity == DiagnosticSeverity.Warning);
        OnPropertyChanged(nameof(DiagnosticsSummary));
    }

    public async Task AddCustomPluginFolderAsync(string? folderPath)
    {
        if (string.IsNullOrWhiteSpace(folderPath)) return;
        string trimmed = folderPath.Trim();
        if (!CustomPluginFolders.Contains(trimmed, StringComparer.OrdinalIgnoreCase))
            CustomPluginFolders.Add(trimmed);
        NewPluginFolderPath = "";
        await ProjectPersistence.SaveCustomPluginFoldersAsync(CustomPluginFolders);
        LoadPluginsCatalog();
        StatusMessage = $"Added plugin folder: {trimmed}";
    }

    private async Task RemoveCustomPluginFolderAsync(string? folderPath)
    {
        if (string.IsNullOrWhiteSpace(folderPath)) return;
        var match = CustomPluginFolders.FirstOrDefault(f => string.Equals(f, folderPath, StringComparison.OrdinalIgnoreCase));
        if (match is null) return;
        CustomPluginFolders.Remove(match);
        await ProjectPersistence.SaveCustomPluginFoldersAsync(CustomPluginFolders);
        LoadPluginsCatalog();
        StatusMessage = $"Removed plugin folder: {match}";
    }

    private void LoadPluginsCatalog()
    {
        var searchPaths = PluginService.GetPluginSearchPaths(CustomPluginFolders);
        ReplaceCollection(ActivePluginSearchPaths, searchPaths);

        var discovered = new PluginService().DiscoverPlugins(CustomPluginFolders);
        ReplaceCollection(Plugins, discovered);
        var acts = discovered.SelectMany(p => p.Actions).ToList();
        ReplaceCollection(Actions, acts);
        if (SelectedPlugin is null && Plugins.Count > 0) SelectedPlugin = Plugins[0];
        if (SelectedAction is null && Actions.Count > 0) SelectedAction = Actions[0];

        if (!_isDesignMode)
        {
            _pipelineRegistry.ResetToBuiltIns();
            foreach (var p in discovered)
            {
                if (p.IsDeclarativePack && p.DeclarativePack is not null)
                    _pipelineRegistry.LoadDeclarativePack(p.DeclarativePack);
                else
                    _pipelineRegistry.LoadExtensionAssembly(p.DllPath);
            }
            foreach (var dir in CustomPluginFolders)
                _pipelineRegistry.LoadExtensionsFromDirectory(dir);

            ProjectValidator.SetDefaultValidators(_pipelineRegistry.Validators);
            PopulatePipelineOptions();
            RebuildPipelinePhonoItems();
            RefreshDiagnostics();
        }
        AppendPluginLog($"Discovered {Plugins.Count} plugin(s), {Actions.Count} action(s) across {ActivePluginSearchPaths.Count} search folder(s); {_pipelineRegistry.PhonoRules.Count} phono hook(s), {_pipelineRegistry.OrthographyRenderers.Count} orthography renderer(s), {_pipelineRegistry.Validators.Count} plugin validator(s).");
    }

    public async Task ImportDeclarativePackFromFileAsync(string filePath)
    {
        try
        {
            var dest = await PluginService.ImportDeclarativePackAsync(filePath);
            LoadPluginsCatalog();
            AppendPluginLog($"[Pack Imported] Installed {Path.GetFileName(dest)} to {ProjectPersistence.UserPluginsDir}");
            StatusMessage = $"Imported plugin pack {Path.GetFileName(dest)}";
        }
        catch (Exception ex)
        {
            AppendPluginLog($"[Pack Import Error] {ex.Message}");
            StatusMessage = $"Failed to import plugin pack: {ex.Message}";
        }
    }

    public async Task InstallBuiltPackAsync(ClPluginPack pack)
    {
        try
        {
            var dest = await PluginService.SaveDeclarativePackToUserPluginsAsync(pack);
            LoadPluginsCatalog();
            AppendPluginLog($"[Pack Built] Saved & mounted {pack.Name} ({Path.GetFileName(dest)}) to {ProjectPersistence.UserPluginsDir}");
            StatusMessage = $"Built & installed plugin pack {pack.Name}";
        }
        catch (Exception ex)
        {
            AppendPluginLog($"[Pack Builder Error] {ex.Message}");
            StatusMessage = $"Failed to install pack: {ex.Message}";
        }
    }

    public async Task CreateStarterDeclarativePackAsync()
    {
        try
        {
            var dest = await PluginService.CreateStarterDeclarativePackAsync();
            LoadPluginsCatalog();
            AppendPluginLog($"[Pack Created] Starter .clplugin.json written to {dest}");
            StatusMessage = $"Created starter pack: {Path.GetFileName(dest)}";
        }
        catch (Exception ex)
        {
            AppendPluginLog($"[Pack Error] {ex.Message}");
            StatusMessage = $"Failed to create starter pack: {ex.Message}";
        }
    }

    public async Task InstallSampleDeclarativePackAsync(string packId)
    {
        try
        {
            var dest = await PluginService.InstallSamplePackAsync(packId);
            LoadPluginsCatalog();
            AppendPluginLog($"[Pack Installed] Sample .clplugin.json written to {dest}");
            StatusMessage = $"Installed sample pack: {Path.GetFileName(dest)}";
        }
        catch (Exception ex)
        {
            AppendPluginLog($"[Pack Error] {ex.Message}");
            StatusMessage = $"Failed to install sample pack: {ex.Message}";
        }
    }

    private async Task RunPluginActionAsync(DiscoveredAction? action)
    {
        var act = action ?? SelectedAction;
        if (act is null) return;
        var plugin = Plugins.FirstOrDefault(p => string.Equals(p.Manifest.Id, act.PluginId, StringComparison.OrdinalIgnoreCase));
        if (plugin is null) return;

        PushCollectionsBackToProject();
        var argDict = new Dictionary<string, object?>(StringComparer.OrdinalIgnoreCase);
        foreach (var row in ActionArgs) argDict[row.Key] = ParsePluginArgValue(row);

        StatusMessage = $"Running {act.Title}...";
        using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(12));
        var (res, files, logLine) = await PluginService.ExecutePluginActionAsync(plugin, act, _project, argDict, cts.Token);

        AppendPluginLog(logLine);
        foreach (var f in files) PluginOutputs.Insert(0, f);
        if (files.Count > 0) SelectedPluginOutput = files[0];

        if (res.Success && !string.IsNullOrWhiteSpace(res.ModifiedProjectJson))
        {
            try
            {
                var candidate = ProjectFactory.FromJson(res.ModifiedProjectJson);
                var diff = ProjectDiffEngine.ComputeDiff(_project, candidate);
                if (diff.HasChanges)
                {
                    int errs = diff.ValidationIssues.Count(i => i.Severity == DiagnosticSeverity.Error);
                    int warns = diff.ValidationIssues.Count(i => i.Severity == DiagnosticSeverity.Warning);
                    bool lacksCap = !plugin.Manifest.Capabilities.Any(c =>
                        string.Equals(c, "UnifiedProjectWrite", StringComparison.OrdinalIgnoreCase) ||
                        string.Equals(c, "ProjectWrite", StringComparison.OrdinalIgnoreCase));

                    ReplaceCollection(PendingPluginDiffEntries, diff.Entries);
                    PendingPluginChanges = new PendingPluginChangeSet(
                        plugin.Manifest.Name,
                        act.Title,
                        string.IsNullOrWhiteSpace(res.ChangeSummary) ? diff.SummaryLine : $"{res.ChangeSummary} ({diff.SummaryLine})",
                        $"Post-apply diagnostics: {errs} error(s), {warns} warning(s)",
                        lacksCap ? "Notice: plugin manifest does not declare UnifiedProjectWrite capability — inspect diff carefully before applying." : "",
                        diff);

                    AppendPluginLog($"[Diff Preview Staged] {plugin.Manifest.Name} → {act.Title}: {diff.SummaryLine}");
                    StatusMessage = $"Staged {diff.SummaryLine} — review Diff Preview to Apply or Discard.";
                    return;
                }
            }
            catch (Exception ex)
            {
                AppendPluginLog($"[Diff Error] Failed to parse modified project JSON: {ex.Message}");
            }
        }

        StatusMessage = res.Message;
    }

    private static object? ParsePluginArgValue(PluginActionArgRow row) =>
        row.ArgType switch
        {
            PluginArgType.Bool => bool.TryParse(row.Value, out var b) ? b : false,
            PluginArgType.Number => int.TryParse(row.Value, out var i) ? i : (double.TryParse(row.Value, out var d) ? d : row.Value),
            _ => row.Value
        };

    private void ApplyPendingPluginChanges()
    {
        var pending = PendingPluginChanges;
        if (pending is null) return;

        LoadProject(pending.Diff.NormalizedProject, CurrentFileName, CurrentFilePath, recordHistory: true);
        UndoCommand.RaiseCanExecuteChanged();
        RedoCommand.RaiseCanExecuteChanged();
        AppendPluginLog($"[Applied] {pending.PluginName} ({pending.ActionTitle}): {pending.Diff.SummaryLine} (Undo available).");
        PendingPluginDiffEntries.Clear();
        PendingPluginChanges = null;
        StatusMessage = $"Applied plugin changes ({pending.Diff.SummaryLine}). Press Ctrl+Z to Undo.";
    }

    private void DiscardPendingPluginChanges()
    {
        var pending = PendingPluginChanges;
        if (pending is null) return;

        AppendPluginLog($"[Discarded] {pending.PluginName} ({pending.ActionTitle}): {pending.Diff.SummaryLine}");
        PendingPluginDiffEntries.Clear();
        PendingPluginChanges = null;
        StatusMessage = "Discarded pending plugin changes.";
    }

    private void AppendPluginLog(string line)
    {
        var entry = $"{DateTime.Now:HH:mm:ss} {line}";
        PluginLogsText = string.IsNullOrEmpty(PluginLogsText) ? entry : $"{PluginLogsText}{Environment.NewLine}{entry}";
    }

    public async Task SaveBackupAndRecordRecentAsync(string filePath, string reason)
    {
        var recents = await ProjectPersistence.RecordRecentProjectAsync(filePath, _project);
        ReplaceCollection(RecentProjects, recents);
        if (_preferences.AutoBackupOnSaveAndReset)
        {
            var backups = await ProjectPersistence.SaveVersionedBackupAsync(_project, reason);
            ReplaceCollection(BackupSnapshots, backups);
        }
    }

    private async Task ResetProjectAsync()
    {
        if (_preferences.AutoBackupOnSaveAndReset)
        {
            var backups = await ProjectPersistence.SaveVersionedBackupAsync(_project, "before-reset");
            ReplaceCollection(BackupSnapshots, backups);
        }
        _shapingInput = WritingSystemEngine.GetSampleInput(null);
        OnPropertyChanged(nameof(ShapingInput));
        LoadProject(ProjectFactory.CreateStarterProject(), "(unsaved)", "");
        StatusMessage = "Reset project to starter defaults";
    }

    private void LoadEnglishPreset()
    {
        SelectedTop10PresetId = "english";
        SelectedWritingPresetId = "english";
        _shapingInput = WritingSystemEngine.GetSampleInput("english");
        OnPropertyChanged(nameof(ShapingInput));
        LoadProject(ProjectFactory.CreateEnglishPresetProject(), "general-american-english.clproj.json", "");
        TestWordUr = "ˈw ɔː t ɚ";
        MorphPreviewLemma = "fox";
        MorphPreviewPos = "N";
        MorphPreviewFeatName = "Number";
        MorphPreviewFeatVal = "Pl";
        OnPropertyChanged(nameof(TestWordUr));
        OnPropertyChanged(nameof(MorphPreviewLemma));
        OnPropertyChanged(nameof(MorphPreviewPos));
        OnPropertyChanged(nameof(MorphPreviewFeatName));
        OnPropertyChanged(nameof(MorphPreviewFeatVal));
        GenerateBatchSentences();
        StatusMessage = "Loaded General American English showcase preset";
    }

    private async Task OpenRecentAsync(RecentProjectRecord? rec)
    {
        if (rec is null || !File.Exists(rec.FilePath)) return;
        try
        {
            var json = await File.ReadAllTextAsync(rec.FilePath);
            LoadProject(ProjectFactory.FromJson(json), rec.FileName, rec.FilePath);
            StatusMessage = $"Opened {rec.FileName}";
        }
        catch
        {
            StatusMessage = $"Failed to open {rec.FileName}";
        }
    }

    private async Task RestoreBackupAsync(BackupSnapshotRecord? snap)
    {
        if (snap is null || !File.Exists(snap.FilePath)) return;
        try
        {
            var json = await File.ReadAllTextAsync(snap.FilePath);
            LoadProject(ProjectFactory.FromJson(json), CurrentFileName, CurrentFilePath);
            StatusMessage = $"Restored backup {snap.Label}";
        }
        catch
        {
            StatusMessage = "Failed to restore backup";
        }
    }

    private void Undo()
    {
        var prev = _history.Undo(_project);
        if (prev is null) return;
        LoadProject(prev, CurrentFileName, CurrentFilePath, recordHistory: false);
        UndoCommand.RaiseCanExecuteChanged();
        RedoCommand.RaiseCanExecuteChanged();
        StatusMessage = "Undo";
    }

    private void Redo()
    {
        var next = _history.Redo();
        if (next is null) return;
        LoadProject(next, CurrentFileName, CurrentFilePath, recordHistory: false);
        UndoCommand.RaiseCanExecuteChanged();
        RedoCommand.RaiseCanExecuteChanged();
        StatusMessage = "Redo";
    }

    private void ScheduleAutosave()
    {
        if (_isDesignMode || !_preferences.EnableAutosave) return;
        _autosaveCts?.Cancel();
        _autosaveCts?.Dispose();
        _autosaveCts = new CancellationTokenSource();
        var token = _autosaveCts.Token;
        _ = DebouncedAutosaveAsync(token);
    }

    private async Task DebouncedAutosaveAsync(CancellationToken ct)
    {
        try
        {
            await Task.Delay(350, ct);
            await ProjectPersistence.SaveAutosaveAsync(_project, ct);
            AutosaveTime = $"Autosaved {DateTime.Now:HH:mm:ss}";
        }
        catch (OperationCanceledException)
        {
            // Superseded by newer edit
        }
        catch
        {
            // Keep UI resilient
        }
    }

    private static void ReplaceCollection<T>(ObservableCollection<T> target, IEnumerable<T> source)
    {
        target.Clear();
        foreach (var item in source) target.Add(item);
    }

    private void LoadDiachronicPreset(bool replace)
    {
        var preset = _diachronicPresets.FirstOrDefault(p => p.Id == SelectedDiachronicPresetId);
        if (preset is null) return;
        if (replace) DiachronicRulesCollection.Clear();
        foreach (var r in preset.Rules)
        {
            DiachronicRulesCollection.Add(new DiachronicRuleSpec
            {
                Name = r.Name,
                Era = r.Era,
                Target = r.Target,
                Replacement = r.Replacement,
                PrevPhone = r.PrevPhone,
                NextPhone = r.NextPhone,
                Condition = r.Condition,
                Enabled = r.Enabled
            });
        }
        if (preset.SampleProtoForms is { Count: > 0 } samples)
            ProtoTestUr = samples[0];
        
        PushEvolutionRulesBack();
        SimulateEvolution();
    }

    private void AddDiachronicRule()
    {
        if (string.IsNullOrWhiteSpace(NewDiachronicName)) return;
        DiachronicRulesCollection.Add(new DiachronicRuleSpec
        {
            Name = NewDiachronicName.Trim(),
            Era = string.IsNullOrWhiteSpace(NewDiachronicEra) ? "Era 1" : NewDiachronicEra.Trim(),
            Target = NewDiachronicTarget.Trim(),
            Replacement = NewDiachronicReplacement.Trim(),
            PrevPhone = string.IsNullOrWhiteSpace(NewDiachronicPrev) ? null : NewDiachronicPrev.Trim(),
            NextPhone = string.IsNullOrWhiteSpace(NewDiachronicNext) ? null : NewDiachronicNext.Trim(),
            Condition = string.IsNullOrWhiteSpace(NewDiachronicCond) ? null : NewDiachronicCond.Trim(),
            Enabled = true
        });
        NewDiachronicName = "";
        NewDiachronicTarget = "";
        NewDiachronicReplacement = "";
        PushEvolutionRulesBack();
        SimulateEvolution();
    }

    private void RemoveDiachronicRule(DiachronicRuleSpec? r)
    {
        if (r is null) return;
        DiachronicRulesCollection.Remove(r);
        PushEvolutionRulesBack();
        SimulateEvolution();
    }

    private void MoveDiachronicRule(DiachronicRuleSpec? r, int direction)
    {
        if (r is null) return;
        int idx = DiachronicRulesCollection.IndexOf(r);
        int newIdx = idx + direction;
        if (newIdx < 0 || newIdx >= DiachronicRulesCollection.Count) return;
        DiachronicRulesCollection.Move(idx, newIdx);
        PushEvolutionRulesBack();
        SimulateEvolution();
    }

    private void PushEvolutionRulesBack()
    {
        _project.DiachronicRules = DiachronicRulesCollection.ToList();
    }

    private void TraceProtoForm()
    {
        try
        {
            var traces = DiachronicEngine.TraceProtoForm(ProtoTestUr, DiachronicRulesCollection, _project);
            ProtoTraceOutput = string.Join(Environment.NewLine, traces.Select(t => $"[{t.Era}] {t.RuleName} → {t.SurfaceForm}"));
        }
        catch (Exception ex)
        {
            ProtoTraceOutput = $"Error tracing proto form: {ex.Message}";
        }
    }

    private void SimulateEvolution()
    {
        try
        {
            var res = DiachronicEngine.SimulateEvolution(_project, DiachronicRulesCollection, DaughterLanguageName);
            ReplaceCollection(DiachronicCognateDiffs, res.CognateDiffs);
            ReplaceCollection(DiachronicAffixDiffs, res.AffixDiffs);
            EvolutionDeltaSummary = $"Emergent Phones: {(res.EmergentPhones.Count > 0 ? string.Join(", ", res.EmergentPhones) : "(none)")}\n" +
                                     $"Lost Phones: {(res.LostPhones.Count > 0 ? string.Join(", ", res.LostPhones) : "(none)")}";
            TraceProtoForm();
        }
        catch (Exception ex)
        {
            EvolutionDeltaSummary = $"Simulation error: {ex.Message}";
        }
    }

    private void ApplyEvolution()
    {
        try
        {
            PushCollectionsBackToProject();
            var daughter = DiachronicEngine.ApplyEvolutionToProject(_project, DiachronicRulesCollection, DaughterLanguageName, PreserveHistoricalSpelling);
            _project = daughter;
            _history.PushSnapshot(_project);
            SyncCollectionsFromProject();
            RefreshDerivedViews();
            StatusMessage = $"Applied evolution! Created daughter language '{daughter.Name}'.";
        }
        catch (Exception ex)
        {
            StatusMessage = $"Evolution error: {ex.Message}";
        }
    }

    private void GenerateDiscourse()
    {
        try
        {
            PushCollectionsBackToProject();
            var res = DiscourseEngine.GenerateDiscourse(
                _project,
                seed: 42,
                sentenceCount: DiscourseSentenceCount,
                approxWords: DiscourseApproxWords,
                enforceSelectionalRestrictions: DiscourseUseSemantics,
                trackDefiniteness: DiscourseTrackDefiniteness,
                useAnaphoricPronouns: DiscourseUsePronouns,
                useConnectives: DiscourseUseConnectives
            );
            DiscourseParagraphText = res.ParagraphText;
            DiscourseEntitiesSummary = string.Join(", ", res.TrackedEntities);
            RefreshOutputScriptPreview(res.Sentences.FirstOrDefault()?.Written);
            StatusMessage = $"Generated discourse paragraph ({res.Sentences.Count} sentences).";
        }
        catch (Exception ex)
        {
            DiscourseParagraphText = $"Discourse generation error: {ex.Message}";
        }
    }

    public void LoadTop10PresetById(string id)
    {
        SelectedTop10PresetId = string.IsNullOrWhiteSpace(id) ? "english" : id;
        LoadTop10Preset();
    }

    private void LoadTop10Preset()
    {
        try
        {
            var presetId = string.IsNullOrWhiteSpace(SelectedTop10PresetId) ? "english" : SelectedTop10PresetId;
            var prj = ProjectFactory.CreatePresetProject(presetId);
            SelectedWritingPresetId = presetId;
            _shapingInput = WritingSystemEngine.GetSampleInput(presetId);
            OnPropertyChanged(nameof(ShapingInput));

            var sampleLex = prj.Lexemes.FirstOrDefault(l => l.Pos == "N") ?? prj.Lexemes.FirstOrDefault();
            var sampleRule = prj.Affixes.FirstOrDefault(a => a.Enabled);
            _testWordUr = sampleLex?.UR ?? "k a t a";
            _morphPreviewLemma = sampleLex?.Lemma ?? "person";
            _morphPreviewPos = sampleLex?.Pos ?? "N";
            _morphPreviewFeatName = sampleRule?.FeatureName ?? "Number";
            _morphPreviewFeatVal = sampleRule?.FeatureValue ?? "Pl";
            _orthPreviewInput = _shapingInput;
            DiscourseParagraphText = "";
            DiscourseEntitiesSummary = "";

            LoadProject(prj, "(unsaved)", "");
            OnPropertyChanged(nameof(TestWordUr));
            OnPropertyChanged(nameof(MorphPreviewLemma));
            OnPropertyChanged(nameof(MorphPreviewPos));
            OnPropertyChanged(nameof(MorphPreviewFeatName));
            OnPropertyChanged(nameof(MorphPreviewFeatVal));
            OnPropertyChanged(nameof(OrthPreviewInput));
            StatusMessage = $"Loaded preset: {prj.Name} ({_project.WritingSystem.Name})";
        }
        catch (Exception ex)
        {
            StatusMessage = $"Preset load error: {ex.Message}";
        }
    }

    private void AddComparativeBranch()
    {
        if (ComparativeBranches.Count >= 3) return;
        int n = ComparativeBranches.Count + 1;
        string fallbackPreset = _diachronicPresets[(n - 1) % _diachronicPresets.Count].Id;
        ComparativeBranches.Add(new HistoricalBranchConfigRow(
            $"b{DateTime.UtcNow.Ticks}",
            n == 3 ? "Eastern Branch" : $"Branch {n}",
            fallbackPreset,
            false,
            SimulateComparativeTree));
        AddComparativeBranchCommand.RaiseCanExecuteChanged();
        SimulateComparativeTree();
    }

    private void RemoveComparativeBranch(HistoricalBranchConfigRow? row)
    {
        if (row is null || ComparativeBranches.Count <= 1) return;
        ComparativeBranches.Remove(row);
        AddComparativeBranchCommand.RaiseCanExecuteChanged();
        SimulateComparativeTree();
    }

    public ComparativeTreeResult BuildComparativeTreeResult()
    {
        var specs = ComparativeBranches
            .Select(b => new HistoricalBranchSpec(b.Id, b.Name, b.PresetId, b.UseCustomProjectRules))
            .ToList();
        return DiachronicEngine.SimulateBranchSplit(_project, specs, DiachronicRulesCollection);
    }

    private void SimulateComparativeTree()
    {
        try
        {
            var res = BuildComparativeTreeResult();
            ComparativeTreeText = res.TreeAscii;
            var rows = res.Cognates.Select(c => new ComparativeCognateDisplayRow(
                c.Lemma,
                c.Pos,
                c.ProtoUr,
                c.Branches.Count > 0 ? $"/{c.Branches[0].DaughterUr}/ ({c.Branches[0].DaughterWritten})" : "",
                c.Branches.Count > 1 ? $"/{c.Branches[1].DaughterUr}/ ({c.Branches[1].DaughterWritten})" : "",
                c.Branches.Count > 2 ? $"/{c.Branches[2].DaughterUr}/ ({c.Branches[2].DaughterWritten})" : ""));
            ReplaceCollection(ComparativeCognateRows, rows);
            var diagram = TreeDiagramEngine.BuildFamilyTreeLayout(_project.Name, _project.Lexemes.Count, res);
            _latestFamilyTreeLayout = diagram;
            FamilyTreeCanvasWidth = diagram.Width;
            FamilyTreeCanvasHeight = diagram.Height;
            ReplaceCollection(FamilyTreeNodes, diagram.Nodes);
            ReplaceCollection(FamilyTreeEdges, diagram.Edges);
        }
        catch (Exception ex)
        {
            ComparativeTreeText = $"Comparative tree error: {ex.Message}";
        }
    }

    public string ExportSyntaxTreeSvg()
    {
        if (_latestSyntaxTreeLayout is null) RefreshSyntaxPreview();
        return _latestSyntaxTreeLayout is null
            ? "<svg xmlns=\"http://www.w3.org/2000/svg\"/>"
            : TreeDiagramEngine.ExportSyntaxTreeSvg(_latestSyntaxTreeLayout, SyntaxTreeVisualSource);
    }

    public string ExportFamilyTreeSvg()
    {
        if (_latestFamilyTreeLayout is null) SimulateComparativeTree();
        return _latestFamilyTreeLayout is null
            ? "<svg xmlns=\"http://www.w3.org/2000/svg\"/>"
            : TreeDiagramEngine.ExportFamilyTreeSvg(_latestFamilyTreeLayout);
    }

    public string ExportSelectedLexemeParadigmMarkdown()
    {
        var targetLemma = string.IsNullOrWhiteSpace(SelectedInspectorLexeme)
            ? (_project.Lexemes.FirstOrDefault()?.Lemma ?? "person")
            : SelectedInspectorLexeme;
        var lex = _project.Lexemes.FirstOrDefault(l => string.Equals(l.Lemma, targetLemma, StringComparison.OrdinalIgnoreCase))
            ?? new LexemeEntry { Lemma = targetLemma, Pos = "N", UR = targetLemma };
        return ParadigmExporter.ExportSingleLexemeMarkdown(_project, lex, _pipelineRegistry);
    }

    public string ExportAllParadigmsMarkdown() =>
        ParadigmExporter.ExportAllParadigmsMarkdown(_project, _pipelineRegistry);

    public string ExportAllParadigmsCsv() =>
        ParadigmExporter.ExportParadigmsCsv(_project, _project.Lexemes, _pipelineRegistry);

    public string ExportComparativeTreeMarkdown() =>
        DiachronicEngine.FormatComparativeMarkdown(_project, BuildComparativeTreeResult());

    public string ExportComparativeTreeCsv() =>
        DiachronicEngine.FormatComparativeCsv(BuildComparativeTreeResult());
}
