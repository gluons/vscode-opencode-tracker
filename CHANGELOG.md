# Changelog

All notable changes to this project are documented here. See also the [GitHub releases](https://github.com/gluons/vscode-opencode-tracker/releases).

## v0.0.7

### 📝 Documentation

- Added Visual Studio Marketplace and Open VSX version badges to the README.

### 🔧 Maintenance

- Added the repository homepage and version badges to the extension manifest.
- Excluded the `.agents` directory from packaged VSIX files.

This release contains no functional or behavior changes to the extension.

**Full changelog:** [v0.0.6...v0.0.7](https://github.com/gluons/vscode-opencode-tracker/compare/v0.0.6...v0.0.7)

## v0.0.6

### ✨ Improvements

- Added OpenCode, usage, quota, tracker, AI, and monitor keywords to improve the extension's discoverability in the Marketplace.

**Full changelog:** [v0.0.5...v0.0.6](https://github.com/gluons/vscode-opencode-tracker/compare/v0.0.5...v0.0.6)

## v0.0.5

### ✨ Improvements

- Renamed the sidebar and panel views from **Usage (Sidebar)** and **Usage (Panel)** to **OpenCode Go Usage Tracker**.

### 📝 Documentation

- Added a screenshot to the README.
- Updated the README's OpenCode Go link, installation steps, and view names.
- Added the `generate-changelog` skill and aligned the `github-release` skill with it.

**Full changelog:** [v0.0.4...v0.0.5](https://github.com/gluons/vscode-opencode-tracker/compare/v0.0.4...v0.0.5)

## v0.0.4

### 📝 Documentation

- The README installation steps now list Open VSX alongside the Visual Studio Marketplace.
- Documented the Open VSX publishing workflow, its Trusted Publishing requirements, and the `publisher` field constraint in `AGENTS.md`.
- Added a GitHub release skill (`.agents/skills/github-release/SKILL.md`) covering how release notes are written and published.

### 🔧 Maintenance

- Added a **Publish Open VSX** workflow (`.github/workflows/publish-openvsx.yml`) that publishes the extension with Open VSX Trusted Publishing (`ovsx publish --trusted-publishing --skip-duplicate`), so no access token is stored. Like the Marketplace workflow, it only runs on manual dispatch.
- Renamed the Marketplace publishing workflow to `.github/workflows/publish-vscode-marketplace.yml` so both publishing workflows are named consistently.
- Added `ovsx` as a development dependency for Open VSX publishing.

This release contains no functional or behavior changes to the extension.

**Full changelog:** [v0.0.3...v0.0.4](https://github.com/gluons/vscode-opencode-tracker/compare/v0.0.3...v0.0.4)

## v0.0.3

### 📝 Documentation

- Added `CONTRIBUTING.md` with local development setup, common commands, test instructions, and an overview of the project layout.
- Slimmed the README down to user-facing documentation; requirements, development, and publishing guidance now live in `CONTRIBUTING.md` and `AGENTS.md`.

This release contains no functional or behavior changes to the extension.

**Full changelog:** [v0.0.2...v0.0.3](https://github.com/gluons/vscode-opencode-tracker/compare/v0.0.2...v0.0.3)

## v0.0.2

### ✨ Improvements

- Distinguished the two webviews as **Usage (Sidebar)** and **Usage (Panel)** so they're easier to tell apart in the view menu.
- Updated display names and command categories to **OpenCode Go Usage Tracker**.
- The usage panel now refreshes when the Refresh command runs, not only from its own Refresh button.
- Expanded the README with usage instructions, settings documentation, project details, and Marketplace installation steps.

### ⚠️ Breaking changes

Extension identifiers were renamed to `opencodeGoTracker`. Update any keybindings, settings, or scripts that use the old IDs:

| Kind                   | Old                                                                                 | New                                                                       |
| ---------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Activity bar container | `opencodeGo`                                                                        | `opencodeGoTracker`                                                       |
| Panel container        | `opencodeGoPanel`                                                                   | `opencodeGoTrackerPanel`                                                  |
| Sidebar view           | `opencodeGoUsage`                                                                   | `opencodeGoTrackerUsage`                                                  |
| Panel view             | `opencodeGoUsagePanel`                                                              | `opencodeGoTrackerUsagePanel`                                             |
| Commands               | `opencodeGo.configure`, `opencodeGo.refresh`                                        | `opencodeGoTracker.configure`, `opencodeGoTracker.refresh`                |
| Settings               | `opencodeGoUsageTracker.resetAtDateTimeFormat`, `opencodeGoUsageTracker.chartStyle` | `opencodeGoTracker.resetAtDateTimeFormat`, `opencodeGoTracker.chartStyle` |

**Full changelog:** [v0.0.1...v0.0.2](https://github.com/gluons/vscode-opencode-tracker/compare/v0.0.1...v0.0.2)

## v0.0.1

First release. 🎉
