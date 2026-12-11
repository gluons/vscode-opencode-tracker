# OpenCode Go Usage Tracker

A VS Code extension that shows your [OpenCode Go](https://opencode.ai/docs/console/go/#usage)
subscription usage inside the editor. It reports the 5-hour rolling, weekly,
and monthly limits as used percentages, with reset times and a rate-limited
indicator for each meter.

## Features

- **Sidebar view** in an **OpenCode Go Usage Tracker** activity bar container. The usage
  chart style is configurable: a ring gauge (default) or horizontal bars.
- **Status bar shortcut**: the right-aligned OpenCode Go icon opens a separate
  **Usage (Panel)** view with bar charts for all three limits. The panel refreshes
  when opened, when it becomes visible, when the stored key changes, or when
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
   [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=gluons.opencode-go-usage-tracker),
   or run:

    ```sh
    code --install-extension gluons.opencode-go-usage-tracker
    ```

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
**Usage (Panel)** view; that command is not contributed to the Command Palette, and it
does not open a Quick Pick or an editor tab. The view focus commands VS Code
generates (`opencodeGoTrackerUsage.focus` and `opencodeGoTrackerUsagePanel.focus`) appear in
the Command Palette as `Focus on Usage (Sidebar) View` and
`Focus on Usage (Panel) View`.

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

## Requirements

- VS Code 1.96 or newer.
- An OpenCode Go subscription and an eligible API key.

## Development

```sh
yarn install --immutable
yarn watch
```

Press `F5` to launch the Extension Development Host. The project uses Yarn 4
with the `node_modules` linker. TypeScript 7 (native) has no `lib/tsserver.js`,
so do not point `js/ts.tsdk.path` at `node_modules/typescript/lib`; install the
TypeScript (Native Preview) extension for editor support.

Common commands:

```sh
yarn compile      # clean build with tsc
yarn format       # format TypeScript, JSON, and webview resources
yarn format:check # verify formatting without writing
yarn test         # compile, build tests, and run node --test
yarn package      # build the VSIX into out/
```

A focused test run is useful while iterating:

```sh
yarn compile && yarn tsc -p tsconfig.test.json && node --test dist/test/test/api.test.js
```

The formatting setup uses Prettier with `@gluons/prettier-config` and
EditorConfig for TypeScript and JSON, including VS Code configuration.

### Project layout

- [src/api.ts](src/api.ts) validates the API response and maps HTTP and
  network failures to errors, separate from presentation.
- [src/usageViewProvider.ts](src/usageViewProvider.ts) renders the sidebar
  webview and manages the stored key, sign-out, and refresh state.
- [src/statusBar.ts](src/statusBar.ts) defines the status bar panel provider.
- [src/extension.ts](src/extension.ts) registers commands, the status bar item,
  and both webview views.
- [resources/](resources) contains the sidebar and panel webview HTML, CSS, and
  scripts plus the activity bar and product icons.
- [test/](test) covers response parsing, error handling, and view state with
  mocked API responses.

## Publishing

Publishing runs from GitHub Actions in
[`.github/workflows/publish.yml`](.github/workflows/publish.yml) with
[Marketplace Trusted Publishing](https://code.visualstudio.com/api/working-with-extensions/publishing-extension#secure-automated-publishing-to-visual-studio-marketplace).
The workflow exchanges a GitHub OIDC token for a short-lived Marketplace
credential, so no Personal Access Token is stored in the repository.

Configure the `gluons` publisher once before the first release:

1. Open the publisher in the
   [Marketplace management page](https://marketplace.visualstudio.com/manage)
   and select **Trusted Publishing**.
2. Create a policy with repository owner `gluons`, repository
   `vscode-opencode-tracker`, workflow `publish.yml`, and an empty
   **Environment** field.

To release, update `version` in `package.json` and commit the change. Then open
the **Actions** tab, select **Publish**, and choose **Run workflow**. The
workflow checks formatting and tests, builds the VSIX, uploads it as an artifact,
and publishes the `package.json` version. It has no automatic trigger.

## License

Released into the public domain under the [Unlicense](LICENSE).
