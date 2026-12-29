# Repository Guidelines

## Project Structure & Module Organization

Nge-Gembel is in the design phase. Read `NgeGembel.txt` for the project brief and `solution-design.md` for gameplay, architecture, and milestones. Section 13 proposes the following layout once implementation begins.

- Put C# gameplay rules in `src/NgeGembel.Core/` and NPC, weather, and traffic simulation in `src/NgeGembel.Simulation/`.
- Keep Razor components in `src/NgeGembel.SharedUI/` and Blazor interop in `src/NgeGembel.Rendering/`. Batch updates across the C# and JavaScript boundary to avoid per-object calls each frame.
- Use `web/` for Three.js rendering, shaders, physics, animation, and input. Group GLB models, KTX2 textures, and OGG audio by category under `assets/`.

## Build, Test, and Development Commands

No solution, package manifest, or runnable game exists yet. From the repository root, use PowerShell to review the design and check prerequisites.

- `Get-Content -Encoding UTF8 .\NgeGembel.txt` displays the brief.
- `Select-String -Path .\solution-design.md -Pattern '^## '` lists major design sections.
- `dotnet --list-sdks` checks for the planned .NET 10 SDK.

Document verified build, launch, and test commands here when the projects are added.

## Coding Style & Naming Conventions

No formatter or linter is configured. Suggested defaults are four spaces for C# and two for JavaScript and CSS. Use PascalCase for C# types, methods, and Razor components, and camelCase for JavaScript functions and variables.

Keep documentation in English and Bahasa Indonesia. Track milestones in `PLAN.md` and completed work in `Progress.md` when creating those files.

## Testing Guidelines

Preview edited Markdown and check tables, paths, and section references. No test framework or coverage threshold is configured. Plan automated tests under `src/NgeGembel.Tests/` using names such as `LoadGame_RestoresInventory`. Prioritize offline saves, survival rules, and economy calculations. Test the first playable build on Windows and Android.

## Commit & Pull Request Guidelines

Git history is unavailable in this workspace. Use short, imperative commit subjects such as `Clarify Kampung Senggol prototype scope`. In pull requests, summarize the change, link related issues or design sections, and list checks performed. Include screenshots for visible changes.
