# Contributing

This document covers local development and project layout.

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

## Project layout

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
