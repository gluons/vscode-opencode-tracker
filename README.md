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
