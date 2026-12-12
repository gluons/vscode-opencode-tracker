# Agent instructions

## Project

This repository contains a VS Code extension that displays OpenCode Go usage in
the left sidebar and a separate panel opened from the status bar. Use
TypeScript for implementation and Yarn 4 with the `node_modules` linker for
dependency management.

## OpenCode Go usage API

- Refer to the [official Go documentation](https://opencode.ai/docs/console/go/#usage)
  for the current API contract and limits.
- Retrieve usage with `GET https://opencode.ai/inference/go/v1/usage` and an
  `Authorization: Bearer <token>` header. Use a key covered by the user's Go
  subscription; the documentation describes which personal and service account
  keys are eligible for each plan.
- The response contains `usage.rolling`, `usage.weekly`, and `usage.monthly`.
  Each meter has `status` (`ok` or `rate-limited`), `percent` (used, 0-100),
  and `resetsAt` (ISO 8601). Show usage as used, not remaining, and preserve
  the distinction between the 5-hour, weekly, and monthly limits.
- Handle HTTP 401 (invalid key), HTTP 403 (key not covered by a subscription),
  network failures, and unexpected responses explicitly. Do not display failed
  requests as successful zero usage. API details and limits may change; verify
  the documentation rather than hard-coding assumptions about plans or models.

## Extension development

- Keep the usage display in the left sidebar and follow VS Code's contribution
  and accessibility conventions. Ensure loading, empty, and error states are
  understandable.
- The right-aligned status bar icon opens the separate `opencodeGoTrackerUsagePanel`
  view via `opencodeGoTracker.showUsage`; it does not open a Quick Pick or editor tab.
  The icon uses the `opencode-go` product icon contribution in `package.json`,
  backed by `resources/opencode-go-icons.woff` at character `U+E000`. Keep the
  glyph visually based on `resources/opencode-go-icon-activity.svg`; a stock
  Codicon or regular Unicode character will not match the extension icon.
- The status bar font must behave like a Codicon: preserve the 300-unit em,
  300-unit ascent, zero descent, 300-unit advance, and centered glyph bounds.
  The current glyph occupies 282 × 282 units at `(9, 9)–(291, 291)` with a
  9-unit left side bearing. Preserve these metrics when regenerating the WOFF;
  matching the SVG shape without matching font metrics causes vertical or
  horizontal misalignment in the status bar.
- Keep the panel's bar-chart design consistent with the sidebar, while
  preserving their separate views and behavior. The sidebar chart style is
  configurable; the panel always displays bars.
- Keep the webview UI in the `resources/` files (`usage.html`, `usage.css`,
  `usage.js`) rather than inline template strings. `UsageViewProvider` loads
  them and fills the `{{BODY}}`, `{{PILL}}`, `{{SIGN_OUT}}`, `{{STYLES}}`, and
  `{{CSP_SOURCE}}` placeholders when building the webview HTML.
- The panel uses `resources/panel.html`, `panel.css`, and `panel.js`.
  `UsagePanelProvider` in `src/statusBar.ts` supplies the `{{CSP_SOURCE}}`,
  `{{CSS_URI}}`, and `{{SCRIPT_URI}}` placeholders and sends display state to
  the webview. Keep API keys out of webview messages.
- The panel refreshes when opened, made visible, or when the stored key
  changes; its Refresh button also requests fresh usage. Preserve request
  generation checks so superseded requests cannot restore stale data after
  sign-out or disposal.
- Accept the user's OpenCode Go API key through a masked input and store it
  using VS Code's secret storage, not source files, ordinary settings, logs,
  or webview content. Never commit credentials or include them in diagnostics.
  Use mocked API responses in automated tests.
- Keep HTTP and response validation separate from presentation so usage
  parsing and error handling can be tested without a live account.
- Cover the three meters, reset times, rate-limited status, authentication and
  entitlement errors, malformed responses, and network failures when the
  implementation and test framework exist.

## Setup, testing, and release

- Install dependencies: `yarn install --immutable`
- Development build: `yarn watch`
- Compile: `yarn compile`
- Format TypeScript, JSON, and webview resources: `yarn format`
- Check formatting: `yarn format:check`
- Unit tests: `yarn test`
- Focused test: `yarn compile && yarn tsc -p tsconfig.test.json && node --test dist/test/test/api.test.js`
- Package VSIX: `yarn package` (production dependencies, including `dayjs`,
  must be included). When changing contributed icons, verify the WOFF is listed
  under `extension/resources/` in the VSIX output before considering the
  package complete.
- Debug: open the repository in VS Code and press `F5` to launch the Extension Development Host.
- TypeScript 7 (native) has no `lib/tsserver.js`, so do not set `js/ts.tsdk.path`
  to `node_modules/typescript/lib`. Install the TypeScript (Native Preview)
  extension for editor support; `yarn compile` uses the workspace TS 7 binary.
- Publish from `.github/workflows/publish-vscode-marketplace.yml` by running the workflow manually
  (`workflow_dispatch`); it has no automatic trigger. It publishes the
  `package.json` version and uses Marketplace Trusted Publishing
  (`vsce publish --oidc`), storing no Personal Access Token. `vsce` compares
  the minimum of the `@types/vscode` range with the minimum of `engines.vscode`
  and rejects a newer declared type range, so keep those minimums aligned.
- Publish to Open VSX from `.github/workflows/publish-openvsx.yml`, also run
  manually via `workflow_dispatch`. It uses Open VSX Trusted Publishing
  (`ovsx publish --trusted-publishing`), so no access token is stored. The
  extension must already have an active version published the ordinary way,
  and the trusted publisher registration must reference this workflow file.
  `ovsx` requires the `publisher` field in `package.json` to match the Open VSX
  namespace case exactly.
- No lint workflow is configured yet.
