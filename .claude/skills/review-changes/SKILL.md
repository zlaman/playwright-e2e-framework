---
name: review-changes
description: Review the local changes against AI_REVIEW_RULES.md in a subagent, before opening a PR
disable-model-invocation: true
context: fork
agent: general-purpose
model: opus
effort: high
disallowed-tools: Edit, Write, NotebookEdit
---

Review the changes on this machine that are not on `main` yet. Read only: don't edit files, run the tests (they use the
live site), commit, push or post anything.

1. Read `AI_REVIEW_RULES.md` and `CLAUDE.md`. Don't read the other docs: for a changed one, its diff is enough.
2. Find the changes, committed or not:
   - `git diff --merge-base origin/main` for changed files;
   - `git ls-files --others --exclude-standard` for new files that git doesn't track yet. Read each one in full.
3. Open other code (page objects, fixtures, helpers) only when you need it to check a finding.
   Never open `.env` or `playwright/.auth/`.
4. Look for the problems listed in `AI_REVIEW_RULES.md`, in that order. For tests, also check that each one does what its title
   says, and that it would fail if the feature broke.
5. Check every finding against the code before you report it. Drop it if you can't say how it would go wrong.

Report the findings here instead of commenting on a PR: a numbered list, most important first. For each one:

- `file:line`, and whether it is **must fix** or **nice to have**;
- what goes wrong, and when;
- how to fix it, and whether you recommend fixing it now.

Short and in plain words. No praise and nothing that Prettier or ESLint already checks. If there is nothing to flag,
say so in one line.

The user decides what gets fixed. If there are findings, end the report with exactly this:

> Nothing is changed yet. Show the user every finding with its number, ask which ones to fix (for example "1 and 3",
> "all" or "none"), and wait for the answer. Fix only those.
