---
name: github-release
description: Write and publish a GitHub release for the OpenCode Go Usage Tracker VS Code extension (gluons/vscode-opencode-tracker), using the release tag given as an argument. Use when the user asks to write, draft, or create a release for a version tag, or to write release notes.
---

# GitHub release for vscode-opencode-tracker

The release tag is an argument, a tag like `vX.Y.Z`. Use that exact tag in every step below. If no tag was given, ask for it instead of defaulting to the newest tag or the `package.json` version.

Write notes from the actual changes between the previous `vX.Y.Z` tag and the given tag, match the established note style, and publish with `gh`. Never invent changes or let `gh` create the tag implicitly. The notes follow the same style as `CHANGELOG.md`, which the `generate-changelog` skill maintains from these releases.

Exclude all changes under `.agents/` and `.github/` from release notes and changelog entries. When a commit changes both excluded and in-scope files, describe only its in-scope changes.

## Gather the facts

1. Validate the argument: it should look like `vX.Y.Z`. Check that `package.json` `version` equals the tag without the leading `v`; if they disagree, stop and ask which one is correct.
2. Refresh tags and compare local and remote:
   ```sh
   git fetch --tags --prune
   git ls-remote --tags origin
   ```
   Verify the given tag's dereferenced commit (`<tag>^{}`) is the commit you intend, normally `main` HEAD (`git log --oneline -5`). If the tag does not exist, create it after asking. If it already exists, force-push it to the intended commit:
   ```sh
   git tag -f <tag> <commit>
   git push --force origin refs/tags/<tag>
   ```
3. Determine the previous tag: from `git tag --list --sort=-v:refname`, the next lower `vX.Y.Z` tag, whether or not it has a release. Ignore tags that are not `vX.Y.Z`. `generate-changelog` uses this same rule, so the compare link here matches the one in `CHANGELOG.md`. If there is no lower `vX.Y.Z` tag, this is the first release: its body is `First release. 🎉`, with no sections and no compare link, and the steps about a previous tag do not apply.
4. List existing releases so you do not duplicate one: `gh release list --limit 10`. If the given tag already has a release, edit it instead, or ask.
5. Read the most recent existing release body for tone and structure: `gh release view <tag of that release> --json body`.
6. Collect the in-scope changes, excluding `.agents/` and `.github/`:
   ```sh
   git log --oneline <prev>..<tag> -- . ':(exclude).agents/**' ':(exclude).github/**'
   git diff --stat <prev>..<tag> -- . ':(exclude).agents/**' ':(exclude).github/**'
   git diff <prev>..<tag> -- . ':(exclude).agents/**' ':(exclude).github/**'
   ```
   Read the in-scope diffs for anything user-facing or breaking. For commits that also touch excluded paths, describe only their in-scope changes.
7. Check whether `CHANGELOG.md` already has an entry for the tag: `grep -n '^## <tag>$' CHANGELOG.md`. If it does, use that entry as the basis for the notes: keep its in-scope sections and bullets, drop any content describing changes under `.agents/` or `.github/`, drop the `## <tag>` heading (the release title replaces it), and write the compare link in the release style below. Then check it against the in-scope diff and correct anything it misses or gets wrong.

## Compose the notes

- Title is the tag itself, matching earlier releases.
- Use `###` sections with an emoji: `### ✨ Improvements`, `### 🐛 Fixes`, `### 📝 Documentation`, `### 🔧 Maintenance`; omit empty sections. Put `### ⚠️ Breaking changes` last when present, with a migration table if identifiers changed.
- Describe user-visible effects in past-tense bullets, not commit subjects. Never write a bullet for the version bump itself, such as `Bump version to <version>`; the title already says it. Skip such commits when collecting the changes.
- When the only sections are `### 📝 Documentation` and `### 🔧 Maintenance` (a version-only bump counts as maintenance), add the line `This release contains no functional or behavior changes to the extension.` after the last section, before the compare link.
- Bold settings, commands, and view names. Mention engine, dependency, or Node changes only when they affect users.
- End with the compare link:
  `**Full changelog:** https://github.com/gluons/vscode-opencode-tracker/compare/<prev>...<tag>`
  `CHANGELOG.md` writes the same link as `[<prev>...<tag>](https://github.com/gluons/vscode-opencode-tracker/compare/<prev>...<tag>)`. Apart from that link and the heading, a release body and its changelog entry are identical.
- Do not add Marketplace install instructions or links to assets that are not attached.

## Publish

```sh
gh auth status
# write the body to a file, then:
gh release create <tag> --verify-tag --title "<tag>" --notes-file /tmp/opencode/release-<tag>.md
```

`--verify-tag` fails if the tag is missing instead of creating it. Do not use `--generate-notes`; its groups do not match this repo's style. Leave the release published (not `--draft`) unless the user asks for a draft, because earlier releases are published immediately.

Confirm the result with `gh release view <tag> --json name,url,isDraft,body` and report the URL.

## Update the changelog

After creating or editing the release, when `CHANGELOG.md` exists at the repository root, bring its entry for `<tag>` in line with the release body by following the `generate-changelog` skill (`.agents/skills/generate-changelog/SKILL.md`): add the entry if it is missing, or replace it if it differs from the release. Both the release body and changelog entry must omit changes under `.agents/` and `.github/`. Do not edit other entries, do not commit unless the user asks, and mention the update in the final report. If `CHANGELOG.md` does not exist, leave it alone and mention that `generate-changelog` can create it.

## Constraints

- The argument defines the release; never substitute a different tag, and tag and version must agree. Ask before creating a new tag. If the tag already exists, force-push it to the intended commit instead of refusing or leaving a stale tag, and mention the move in the final report.
- Do not claim breaking changes or features that are not in the diff.
- Marketplace publishing is separate and manual (`.github/workflows/publish-vscode-marketplace.yml`, `workflow_dispatch`); a GitHub release does not publish the extension.
- Do not edit `CHANGELOG.md` in any other way than the **Update the changelog** step; its format belongs to the `generate-changelog` skill.
- Do not change source, README, or `package.json` while writing a release. Report unrelated problems (for example a section dropped from the README) as a side note instead of fixing them in the same task.
- Keep credentials out of notes and command output.
