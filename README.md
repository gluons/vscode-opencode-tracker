# OpenCode Go Usage

A VS Code extension that shows OpenCode Go usage in the left sidebar.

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

The API key is stored in VS Code SecretStorage. It is never written to source files or ordinary settings.
Select **Sign out** in the usage view to remove the stored key from this
extension. This does not revoke the key in OpenCode.

The project uses Yarn 4 with the `node_modules` linker. The package command
omits dependencies because the extension currently has no runtime dependencies;
revisit that option if runtime dependencies are added.
