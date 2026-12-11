# OpenCode Go Usage Tracker

A VS Code extension that shows OpenCode Go usage in the left sidebar.
Click the OpenCode Go icon in the status bar to open usage in the panel, with bar
charts for the 5-hour, weekly, and monthly limits. Use **Refresh** in the
panel to update the figures.

## Development

```sh
yarn install --immutable
yarn watch
```

Press `F5` to launch the Extension Development Host.

## Formatting

The project uses Prettier with `@gluons/prettier-config` and EditorConfig for
TypeScript and JSON files, including VS Code configuration.

```sh
yarn format
yarn format:check
```

## Tests

```sh
yarn test
```

## Package

```sh
yarn package
```

The generated `.vsix` file is written to the `out/` directory.

The API key is stored in VS Code SecretStorage. It is never written to source files or ordinary settings.
Select **Sign out** in the usage view to remove the stored key from this
extension. A confirmation dialog appears before the key is removed. This does
not revoke the key in OpenCode.

Reset times use the `opencodeGoUsageTracker.resetAtDateTimeFormat` setting,
which defaults to `DD/MM/YYYY HH:mm:ss`. It uses
[Day.js format tokens](https://day.js.org/docs/en/display/format) and local
time. Use square brackets for literal text. If you previously configured
`opencodeGo.resetAtDateTimeFormat`, move its value to the new setting. Formats
configured with the previous token syntax must also be updated (for example,
replace `dd` and `yyyy` with `DD` and `YYYY`).

Choose the usage chart style with the `opencodeGoUsageTracker.chartStyle`
setting. It defaults to `ring`, which preserves the existing circular chart;
set it to `bar` to display horizontal progress bars.

The project uses Yarn 4 with the `node_modules` linker. The package command
uses npm to include production dependencies in the VSIX.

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
