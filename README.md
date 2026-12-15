# OpenCode Go Usage Tracker
[![Visual Studio Marketplace Version](https://vsmarketplacebadges.dev/version/gluons.opencode-go-usage-tracker.svg?style=flat-square)](https://marketplace.visualstudio.com/items?itemName=gluons.opencode-go-usage-tracker)
[![Open VSX Version](https://img.shields.io/open-vsx/v/gluons/opencode-go-usage-tracker?style=flat-square)](https://open-vsx.org/extension/gluons/opencode-go-usage-tracker)

A VS Code extension that shows your [OpenCode Go](https://opencode.ai/docs/console/go/)
subscription usage inside the editor. It reports the 5-hour rolling, weekly,
and monthly limits as used percentages, with reset times and a rate-limited
indicator for each meter.

![OpenCode Go Usage Tracker screenshot](docs/screenshot.png)

## Features

- **Sidebar view** in an **OpenCode Go Usage Tracker** activity bar container. The usage
  chart style is configurable: a ring gauge (default) or horizontal bars.
- **Status bar shortcut**: the right-aligned OpenCode Go icon opens a separate
  **OpenCode Go Usage Tracker** panel view with bar charts for all three limits.
  The panel refreshes when opened, when it becomes visible, when the stored key changes, or when
  **Refresh** is selected.
- **Three limits kept distinct**: the 5-hour, weekly, and monthly meters each
  show the percentage used, the reset time, and a **Rate limited** badge when
  the meter reports `rate-limited`.
- **Clear states**: loading skeletons, an unconfigured prompt, and explicit
  error messages instead of a misleading zero usage.
- **Secure key handling**: the API key is entered in a masked input and stored
  in VS Code's secret storage.

Usage is always shown as **used**, not remaining.

## Getting started

1. Install **OpenCode Go Usage Tracker** from the
   [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=gluons.opencode-go-usage-tracker)
   or [Open VSX](https://open-vsx.org/extension/gluons/opencode-go-usage-tracker).

2. Connect an API key with **OpenCode Go Usage Tracker: Configure API Key** from the
   Command Palette, or the **Configure API key** button in the sidebar or panel.
   The input is masked and is not echoed or logged.
3. The sidebar view and the status bar panel show the current usage. Use the
   refresh icon in the sidebar view title, or **Refresh** in the panel, to
   fetch fresh figures.

The key must be covered by an OpenCode Go subscription. See the
[Go usage documentation](https://opencode.ai/docs/console/go/#usage) for the
current API contract, which keys are eligible for each plan, and the current
limits.

## Commands

| Command                                        | Description                                        |
| ---------------------------------------------- | -------------------------------------------------- |
| `OpenCode Go Usage Tracker: Configure API Key` | Prompt for a masked API key and store it securely. |
| `OpenCode Go Usage Tracker: Refresh Usage`     | Reload usage in the sidebar view.                  |

The status bar icon calls `opencodeGoTracker.showUsage`, which focuses the
panel view; that command is not contributed to the Command Palette, and it
does not open a Quick Pick or an editor tab. The view focus commands VS Code
generates (`opencodeGoTrackerUsage.focus` and `opencodeGoTrackerUsagePanel.focus`) appear in
the Command Palette as `Focus on OpenCode Go Usage Tracker View` for both
views.

## Settings

| Setting                                   | Default               | Description                                                                                                                                         |
| ----------------------------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `opencodeGoTracker.chartStyle`            | `ring`                | Chart style for the sidebar view. `bar` shows horizontal progress bars. The status bar panel always uses bars.                                      |
| `opencodeGoTracker.resetAtDateTimeFormat` | `DD/MM/YYYY HH:mm:ss` | Format for reset times, using [Day.js format tokens](https://day.js.org/docs/en/display/format) in local time. Square brackets escape literal text. |

Changes to these settings apply immediately to both views.

## Error states

The extension distinguishes the following failures and reports them in the
usage views:

- **Missing key**: no API key is stored, so the view prompts you to configure
  one.
- **Invalid key (HTTP 401)**: the stored key is rejected as invalid.
- **Key not entitled (HTTP 403)**: the key is not covered by an active OpenCode
  Go subscription.
- **Network failure**: the usage API could not be reached, or returned an
  unexpected HTTP status.
- **Malformed response**: the API returned invalid JSON or data that does not
  match the expected usage schema.

## Data and privacy

- The API key is stored with VS Code's `SecretStorage` and is never written to
  source files, ordinary settings, logs, or webview content.
- Usage is fetched directly from `https://opencode.ai/inference/go/v1/usage`
  with an `Authorization: Bearer` header. The extension sends no other data and
  collects no telemetry.
- **Sign out** (in the sidebar or panel) asks for confirmation, then removes
  the stored key from this editor. It does not revoke the key in OpenCode.
