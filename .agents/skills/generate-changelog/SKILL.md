---
name: generate-changelog
description: Generate or update CHANGELOG.md for the OpenCode Go Usage Tracker VS Code extension (gluons/vscode-opencode-tracker) from git tags, in the style of the repository's GitHub releases, then commit it and move the release tag onto the commit when applicable. Use when the user asks to create, generate, update, or refresh the changelog or CHANGELOG.md.
---

# Changelog for vscode-opencode-tracker

Write `CHANGELOG.md` at the repository root with one entry per git tag, newest first, matching the style of <https://github.com/gluons/vscode-opencode-tracker/releases>. If the file already exists, add the missing tags and leave existing entries alone.

Exclude all changes under `.agents/` and `.github/` from changelog entries. When a commit changes both excluded and in-scope files, describe only its in-scope changes.

## Gather the facts

1. Refresh tags and list them newest first:
   ```sh
   git fetch --tags --prune
   git tag --list --sort=-v:refname
   ```
   Only `vX.Y.Z` tags are versions. Ignore any other tag and mention it in the final report.
2. Read the existing file, if any. List the versions it already covers with `grep -n '^## ' CHANGELOG.md`.
3. For each tag that needs an entry, find the previous tag: the next lower `vX.Y.Z` tag from the sorted list, whether or not that tag has a GitHub release. The lowest tag has no previous tag. `github-release` uses this same rule for its compare link, so a release and its changelog entry always cover the same range.
4. Prefer the GitHub release notes, which are the canonical text. A draft release counts too, but mention it in the final report:
   ```sh
   gh release view <tag> --json body
   ```
   Reuse the body's in-scope sections and bullets as written, omitting any content that describes changes under `.agents/` or `.github/`, so the entry matches the format below:
   - Drop the release title; the `## <tag>` heading replaces it.
   - Order the sections as listed below, even when the release lists them in another order.
   - Drop the `**Full changelog:**` line and write the compare link in the changelog's style described below.
5. When a tag has no release, or `gh` is unavailable or unauthenticated, compose the entry from the history instead:
   ```sh
   git log --oneline <prev>..<tag> -- . ':(exclude).agents/**' ':(exclude).github/**'
   git diff --stat <prev>..<tag> -- . ':(exclude).agents/**' ':(exclude).github/**'
   git diff <prev>..<tag> -- . ':(exclude).agents/**' ':(exclude).github/**'
   ```
   Read the in-scope diffs for anything user-facing or breaking. For commits that also touch excluded paths, describe only their in-scope changes. Never invent changes.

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
- Never write a bullet for the version bump itself, such as `Bump version to <version>`; the `## <tag>` heading already says it. Skip such commits when composing an entry from git history.
- When the only sections are `### 📝 Documentation` and `### 🔧 Maintenance` (a version-only bump counts as maintenance), add the line `This release contains no functional or behavior changes to the extension.` after the last section, before the compare link. `github-release` writes the same line.
- The first release has no sections and no compare link. Its body is `First release. 🎉`.
- Every other entry ends with `**Full changelog:** [<prev>...<tag>](https://github.com/gluons/vscode-opencode-tracker/compare/<prev>...<tag>)`.
- Entries are separated by a blank line. Do not add an `Unreleased` section unless the user asks for one.

## Update an existing file

- Keep entries that are already present, including their wording, unless the user asks to rewrite them. The one exception is an entry whose tag now has a GitHub release with a different body: replace the entry with the release body, because the release is canonical. This is how an entry first written from git history, or one left stale by an edited release, catches up. List every replaced entry in the final report so the user can review the diff.
- Insert each missing entry at its version position, newest first, so a missing older tag goes below newer entries rather than at the top.
- When the file exists but does not follow this format, ask before rewriting it.

## Verify

- Every `vX.Y.Z` tag has exactly one `## ` heading: compare `grep '^## ' CHANGELOG.md` with the tag list.
- Headings are in descending version order and no heading has an emoji before the tag.
- No entry has a date line, and every entry except the first release has a compare link to its previous tag.
- Every compare link points at the previous `vX.Y.Z` tag, the same range as the tag's GitHub release.
- Report the tags added, any tags without a GitHub release whose entries came from git history, and any entries replaced to match a release.

## Working with `github-release`

- `github-release` writes release notes in this same style. When `CHANGELOG.md` already has an entry for the tag, it uses that entry as the basis for the release body, so an entry written ahead of a release becomes the release notes.
- Do not create or edit GitHub releases; that is the `github-release` skill. If a release's notes are wrong, fix the release with that skill and rerun this one instead of correcting only the changelog.

## Commit and move the tag

After the changelog is written and verified, commit it, then move the release tag onto the commit when the previous HEAD was tagged. Never push anything to the remote.

1. Stage only the changelog: `git add CHANGELOG.md`. If other changes are already staged, unstage them first (`git restore --staged .`) and mention them in the final report; commit only `CHANGELOG.md`.
2. Commit with a Gitmoji message following `.github/copilot-commit-message-instructions.md`:
   - `📝 Add changelog` when the file is new, `📝 Update changelog` when it already existed.
   - Sign the commit if possible. Check `git config --get commit.gpgsign` and `git config user.signingkey`; if a signing key is configured, sign with `git commit -S`. If signing fails or no key is configured, commit unsigned and say so in the final report.
   - Do not add a co-author trailer to the commit.
3. Check whether the commit before the changelog commit (the parent of the new commit) carries a tag:
   ```sh
   git tag --points-at <parent>
   ```
   If it does, move that tag to the changelog commit so the release includes the changelog:
   - Annotated tag: reuse its exact message from `git tag -l --format='%(contents)' <tag>` (the message without the signature block). If the old tag was signed (`git tag -v <tag>` succeeds or its contents contain a PGP signature), re-sign the new tag with `git tag -f -s -m "<message>" <tag> <new-commit>`; otherwise recreate it unsigned with `git tag -f -a -m "<message>" <tag> <new-commit>`. If re-signing fails, fall back to an unsigned annotated tag and say so.
   - Lightweight tag: `git tag -f <tag> <new-commit>`.
   - Verify with `git tag --points-at <new-commit>` and, for a signed tag, `git tag -v <tag>`.
   - Mention the tag move in the final report; do not force-push the tag to the remote.
4. If the parent commit has no tag, leave the tags alone.

## Constraints

- Do not change source, `package.json`, README, or other documentation while writing the changelog.
- Commit the changelog as described above, but never push commits or tags to the remote.
- Keep credentials out of the changelog and command output.
