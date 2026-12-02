# OpenCode Go Usage

A VS Code extension that shows OpenCode Go usage in the left sidebar.

## Development

```sh
corepack yarn install --immutable
corepack yarn watch
```

Press `F5` to launch the Extension Development Host.

## Formatting

The project uses Prettier with `@gluons/prettier-config` and EditorConfig for
TypeScript and JSON files, including VS Code configuration.

```sh
corepack yarn format
corepack yarn format:check
```

## Tests

```sh
corepack yarn test
```

## Package

```sh
corepack yarn package
```

The API key is stored in VS Code SecretStorage. It is never written to source files or ordinary settings.
Select **Sign out** in the usage view to remove the stored key from this
extension. This does not revoke the key in OpenCode.

The project uses Yarn 4 through Corepack with the `node_modules` linker. Install
Corepack separately if your Node.js distribution does not include it. The package
command omits dependencies because the extension currently has no runtime
dependencies; revisit that option if runtime dependencies are added.
