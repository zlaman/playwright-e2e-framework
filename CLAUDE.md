# CLAUDE.md

Conventions for AI assistants (and humans) working on this repo. Decisions and their reasons are in
`docs/DECISIONS.md`; follow them, and record any new decision there.

## What this is

A Playwright + TypeScript end-to-end framework for an AI-powered course creation feature (a live web app owned
by Thinkific). Page Object Model, run in GitHub Actions inside a custom Docker image, HTML reports on GitHub Pages.

## Code rules

- **Readable over clever.** Every line must be easy to explain. Use a small TypeScript subset: `import`/`export`,
  `async`/`await`, page classes with `readonly` locators, simple type annotations, plain `type`s, and
  `test.extend<{...}>()` for fixtures (and `step<T>()`, which returns what its body returns). No decorators, complex
  generics, enums or deep class hierarchies.
- **Page objects** (`pages/`): one class per screen. Locators live in the page object, never in tests. Methods are
  user actions or reads (`createCourse()`, `chapterTitles()`); assertions stay in tests. Every method wraps its body
  in `step()` (`utils/step.ts`) with a title saying what it does and its parameter values, e.g.
  `Filling 'xyz' in 'Course title' field`: a named step in the report and a line in the terminal (live in the CI log too). Never
  put a secret in a title. Tests act through these methods (never `locator.click()` in a test), so every action is
  logged; tests use locators only in assertions.
- **Dialogs** get their own class in `pages/dialogs/` (`*-dialog.ts`), with locators scoped inside the dialog. Only the page
  method that opens a dialog creates it and returns it (`openCourseSettings()` → `CourseSettingsDialog`); tests and
  fixtures never create one (ESLint blocks importing `pages/dialogs/` there). One class per dialog: if several pages
  open the same dialog, they all return that class, so its constructor takes only `page`.
- **Locators:** `getByTestId` (the app's `data-qa`) wherever the element has one; otherwise `getByRole` /
  `getByLabel`. No XPath, no CSS chains tied to layout.
- **Waiting:** never `waitForTimeout` or fixed sleeps. Use web-first assertions (`await expect(locator)...`). Only AI
  generation gets a longer, explicit timeout.
- **AI output varies per run:** assert structure (title present, at least N chapters, lessons not empty), never the
  exact generated text.
- **Always `await`** Playwright calls; the linter enforces it (`no-floating-promises`).
- **Test data:** unique names (prefix + timestamp); tests are independent and can run in parallel. Cleanup follows
  `CLEANUP_AFTER_TEST` (default `false`: keep data as evidence).
- **API** (`api/`): only the cleanup in `fixtures/` uses it (the app's own API, can change). Tests go through the UI
  (ESLint blocks importing `api/` there).
- **LLM eval** (`evals/`): its own npm project, so Promptfoo never gets into the root `package.json`. After a change to
  `rubric.txt`, judge the borderline curricula several times (`--repeat 3`): one run can be luck.
- **Tags:** only `@smoke` (a few critical, fast tests). Regression = the whole suite, no tag.

## Configuration and secrets

- `config/env.ts` is the only file that reads `process.env`. Everything else imports from it.
- Locally values come from `.env` (git-ignored; template in `.env.example`); in CI from GitHub Secrets/Variables.
- Never print, log or commit `.env`, credentials, cookies or the saved login state (`playwright/.auth/`).
- The repo, logs, image and reports are public: no secrets in code, Docker build args, test titles or step names.
- `private/` is git-ignored personal working material: don't reference it from committed files.

## Versions

Playwright 1.66.0 (pinned exactly), TypeScript 6.0.3 (not 7: typescript-eslint supports TS < 6.1), Node 26 LTS in
CI and Docker. Chrome for Testing only (`channel: 'chromium'`, no headless shell); headless in CI, headed locally unless
`HEADLESS=true`.

## Git

- Conventional Commits (`feat:`, `fix:`, `test:`, `ci:`, `docs:`, `chore:`, `refactor:`).
- Work arrives on `main` through PRs that pass the required checks.
