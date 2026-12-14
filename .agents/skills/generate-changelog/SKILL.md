---
name: generate-changelog
description: Generate or update CHANGELOG.md for the OpenCode Go Usage Tracker VS Code extension (gluons/vscode-opencode-tracker) from git tags, in the style of the repository's GitHub releases. Use when the user asks to create, generate, update, or refresh the changelog or CHANGELOG.md.
---

# Changelog for vscode-opencode-tracker

Write `CHANGELOG.md` at the repository root with one entry per git tag, newest first, matching the style of <https://github.com/gluons/vscode-opencode-tracker/releases>. If the file already exists, add the missing tags and leave existing entries alone.

## Gather the facts

1. Refresh tags and list them newest first:
   ```sh
   git fetch --tags --prune
   git tag --list --sort=-v:refname
   ```
   Only `vX.Y.Z` tags are versions. Ignore any other tag and mention it in the final report.
2. Read the existing file, if any. List the versions it already covers with `grep -n '^## ' CHANGELOG.md`.
3. For each tag that needs an entry, find the previous tag: the next lower `vX.Y.Z` tag from the sorted list. The lowest tag has no previous tag.
4. Prefer the published release notes, which are the canonical text:
   ```sh
   gh release view <tag> --json body
   ```
   Reuse the body's sections and bullets as written. Drop the `**Full changelog:**` line and rewrite it in the changelog's link style described below.
5. When a tag has no release, or `gh` is unavailable or unauthenticated, compose the entry from the history instead:
   ```sh
   git log --oneline <prev>..<tag>
   git diff --stat <prev>..<tag>
   ```
   Read the diffs for anything user-facing or breaking. Never invent changes.

## Entry format

```markdown
## v0.0.2

### ✨ Improvements

- Distinguished the two webviews as **Usage (Sidebar)** and **Usage (Panel)** so they're easier to tell apart in the view menu.

### ⚠️ Breaking changes

Extension identifiers were renamed to `opencodeGoTracker`. Update any keybindings, settings, or scripts that use the old IDs:

| Kind                   | Old          | New               |
| ---------------------- | ------------ | ----------------- |
| Activity bar container | `opencodeGo` | `opencodeGoTracker` |

**Full changelog:** [v0.0.1...v0.0.2](https://github.com/gluons/vscode-opencode-tracker/compare/v0.0.1...v0.0.2)
```

- The file starts with `# Changelog`, a blank line, and one line linking the releases page: `All notable changes to this project are documented here. See also the [GitHub releases](https://github.com/gluons/vscode-opencode-tracker/releases).`
- Each version heading is the bare tag, `## <tag>`, with no emoji before it, followed by a blank line. Do not add release dates.
- Sections use `###` with an emoji, in this order, and empty sections are omitted: `### ✨ Improvements`, `### 🐛 Fixes`, `### 📝 Documentation`, `### 🔧 Maintenance`, then `### ⚠️ Breaking changes` last when present.
- Bullets are `-` and describe user-visible effects in past tense, not commit subjects. Bold settings, commands, and view names.
- A release with only documentation and maintenance changes ends with the line: `This release contains no functional or behavior changes to the extension.`
- The first release has no sections and no compare link. Its body is `First release. 🎉`.
- Every other entry ends with `**Full changelog:** [<prev>...<tag>](https://github.com/gluons/vscode-opencode-tracker/compare/<prev>...<tag>)`.
- Entries are separated by a blank line. Do not add an `Unreleased` section unless the user asks for one.

## Update an existing file

- Keep entries that are already present, including their wording, unless the user asks to rewrite them.
- Insert each missing entry at its version position, newest first, so a missing older tag goes below newer entries rather than at the top.
- When the file exists but does not follow this format, ask before rewriting it.

## Verify

- Every `vX.Y.Z` tag has exactly one `## ` heading: compare `grep '^## ' CHANGELOG.md` with the tag list.
- Headings are in descending version order and no heading has an emoji before the tag.
- No entry has a date line, and every entry except the first release has a compare link to its previous tag.
- Report the tags added and any tags without a GitHub release whose entries came from git history.

## Constraints

- Do not change source, `package.json`, README, or other documentation while writing the changelog.
- Do not create or edit GitHub releases; that is the `github-release` skill.
- Do not commit unless the user asks.
- Keep credentials out of the changelog and command output.
