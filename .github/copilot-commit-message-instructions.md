# Gitmoji Commit Message Instructions

Use Gitmoji in commit messages to make the purpose of each change recognizable at a glance. Choose one emoji that best describes the primary intent of the commit.

## Common Gitmojis

| Gitmoji | Meaning |
| --- | --- |
| 🎨 | Improve code structure or formatting |
| ⚡ | Improve performance |
| 🔥 | Remove code or files |
| 🐛 | Fix a bug |
| 🚑 | Apply a critical hotfix |
| ✨ | Introduce a feature |
| 📝 | Add or update documentation |
| 🚀 | Deploy changes |
| 💄 | Add or update UI and style |
| 🎉 | Begin a project |
| ✅ | Add, update, or pass tests |
| 🔒 | Fix security or privacy issues |
| 🏷️ | Add or update release or version tags |
| 🚨 | Fix compiler or linter warnings |
| 🚧 | Make work-in-progress changes |
| 👷 | Add or update CI build configuration |
| ⬇️ | Downgrade dependencies |
| ⬆️ | Upgrade dependencies |
| 📌 | Pin dependency versions |
| ♻️ | Refactor code |
| ➕ | Add a dependency |
| ➖ | Remove a dependency |
| 🔧 | Add or update configuration |
| 🔨 | Add or update development scripts |
| 🌐 | Internationalize or localize the application |
| ✏️ | Fix typos |
| ⏪ | Revert changes |
| 🔀 | Merge branches |
| 👽 | Update code for an external API change |
| 🚚 | Move or rename resources |
| 📄 | Add or update a license |
| 💥 | Introduce a breaking change |
| 🍱 | Add or update assets |
| ♿ | Improve accessibility |
| 💬 | Add or update text and literals |
| 🗃️ | Make database-related changes |
| 🚸 | Improve user experience or usability |
| 🏗️ | Make architectural changes |
| 🔍 | Improve SEO |
| 🧑‍💻 | Improve developer experience |

## Choosing a Gitmoji

- Always use the actual Unicode emoji character in the commit message (for example, `✨`). Never use an emoji code or shortcode such as `:sparkles:`.
- Select the emoji based on the change's primary purpose, not every file or side effect in the commit.
- Use one Gitmoji per commit. If a change has multiple unrelated purposes, split it into focused commits when practical.
- Prefer the most specific match: use 🐛 for a normal bug fix and 🚑 for a critical hotfix; use ⬆️, ⬇️, or 📌 for the kind of dependency change rather than a generic code-change emoji.
- Use ♻️ for behavior-preserving refactoring. Use ✨, 🐛, or 💥 when the commit's main purpose is a feature, a bug fix, or a breaking change.
- Add an optional short scope when it helps identify the affected area. Keep the subject concise, specific, and imperative.
- Do not force an emoji when no listed Gitmoji accurately describes the change; consult the [Gitmoji guide](https://gitmoji.dev/) for the full list.

## Message Format

```text
<gitmoji> [<optional-scope>:] <imperative summary>
```

Keep the summary focused on what the commit does. Use a body for necessary context, such as the reason for a change or an important trade-off.

## Examples

```text
✨ Add usage reset countdown
🐛 api: Preserve weekly usage when refreshing
📝 Document setup in `README.md`
♿ Improve keyboard navigation in the usage panel
✅ Add tests for malformed usage responses
⬆️ Upgrade TypeScript dependency
🚚 Move settings view to `src/views/settings.ts`
💥 Replace the public configuration key format
⏪ Revert "✨ Add usage reset countdown"
```

For the Gitmoji catalog and rationale, see [gitmoji.dev](https://gitmoji.dev/) and the [Gitmoji repository](https://github.com/carloscuesta/gitmoji).
