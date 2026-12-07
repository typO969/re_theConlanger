# Conlanger Plugin Starter Template (`dotnet new conlanger-plugin`)

Install the local starter template directly from the repository root:

```bash
dotnet new install ./dotnet/templates/conlanger-plugin
```

Create a new third-party plugin project:

```bash
dotnet new conlanger-plugin -n MyLinguisticsPlugin --Author "Your Name" --PluginId "org.example.mylinguistics" -o ./dotnet/plugins/MyLinguisticsPlugin
```

Pack as a redistributable NuGet template package:

```bash
dotnet pack ./dotnet/templates/Conlanger.Plugin.Templates.csproj -c Release
```

Each generated plugin implements:
- `IPlugin` & `IPluginAction` for custom exports/generators in the Extensions tab.
- `IPipelineExtensionProvider` (`IPhonoRule`, `IOrthographyRenderer`, `ISyntaxGenerator`, `IMorphologyRealizer`) hot-swappable at runtime.
