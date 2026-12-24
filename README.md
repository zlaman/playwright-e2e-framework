# Playwright E2E Framework + Promptfoo LLM Eval

Playwright + TypeScript end-to-end tests for an AI-powered course creation feature: Page Object Model, CI in GitHub
Actions with a custom Docker image, HTML reports on GitHub Pages.  
Plus a small [LLM eval](#bonus---llm-eval) ([Promptfoo](https://www.promptfoo.dev)) that checks whether the AI's curriculum (chapters and lessons) is on topic.

**Test report:** [last 5 runs](https://zlaman.github.io/playwright-e2e-framework/runs/) ·
[latest Playwright run](https://zlaman.github.io/playwright-e2e-framework/) ·
[LLM eval](https://zlaman.github.io/playwright-e2e-framework/evals/)

The "Local run" has the real results: 11 tests pass and 3 fail, because of the [bugs found](#bugs-found). The
runs on GitHub stop at the login, because Cloudflare blocks it with a bot protection page with a captcha.

## Contents

- [What is tested](#what-is-tested)
- [Local setup](#local-setup)
- [Running tests](#running-tests)
- [Project structure](#project-structure)
- [CI/CD and reports](#cicd-and-reports)
- [BONUS - LLM eval](#bonus---llm-eval)
- [Security](#security)
- [Bugs found](#bugs-found)
- [Design decisions](#design-decisions)
- [How AI was used](#how-ai-was-used)
- [License](#license)

## What is tested

The app is an AI course creator on a live online course platform. After exploring it by hand, I chose four user journeys (14 tests):

| Journey                     | What the tests check                                                                    |
| --------------------------- | --------------------------------------------------------------------------------------- |
| Create a course             | With AI from a description or a pasted curriculum, rebuild, empty form, free plan limit |
| Update a course             | Rename it; add, rename, reorder and delete chapters and lessons; text content           |
| Publish and access a course | A visitor can open the published course                                                 |
| Delete a course             | It is gone, and a new one can be created                                                |

Three tests (T11, T12, T13) fail because of [bugs in the app](docs/BUG_REPORTS.md). AI output changes every time,
so the tests check its structure, never its exact text.

The content of the AI output is checked by the [Promptfoo eval](#bonus---llm-eval): do the chapters and lessons fit the
course title and description?

All tests, priorities and what is left out: [docs/TEST_PLAN.md](docs/TEST_PLAN.md).

## Local setup

Works on **macOS** and on **Windows with WSL2** (run all commands in the Ubuntu terminal, not in PowerShell). On Ubuntu
itself, skip step 1.

### 1. Check the display (Windows with WSL2 only)

To see the browser window during local runs, WSLg must be on. It is on by default on Windows 11; check it:

```bash
echo $DISPLAY    # should print something like :0
```

If it prints nothing, add `guiApplications=true` under `[wsl2]` in `%UserProfile%\.wslconfig`, then run
`wsl --shutdown` in Windows and reopen the Ubuntu terminal.

With VS Code on Windows, install its WSL extension and open the project from the Ubuntu terminal with `code .`.

### 2. Node.js

Use Node.js 26 LTS, the same version as CI and the Docker image (Playwright needs at least Node 20).
To install it with nvm:

1. Install nvm with the command from its [install guide](https://github.com/nvm-sh/nvm#installing-and-updating),
   then open a new terminal.
2. Install and select Node 26:

   ```bash
   nvm install 26
   nvm use 26
   node --version   # v26.x
   ```

   The project's `.nvmrc` names Node 26, so later, inside the project folder, `nvm use` is enough.

### 3. Project and dependencies

```bash
git clone https://github.com/zlaman/playwright-e2e-framework.git
cd playwright-e2e-framework
npm ci
```

`npm ci` installs the exact versions from `package-lock.json`.

### 4. Browser

The tests use only Chrome for Testing, which Playwright installs under the name `chromium` (no separate headless shell).

```bash
npx playwright install --with-deps --no-shell chromium
```

`--with-deps` also installs the Linux system libraries the browser needs. On macOS it changes nothing.

Check that the browser starts (a window opens; close it when done):

```bash
npx playwright open https://playwright.dev
```

### 5. Configuration (`.env`)

Settings and credentials come from a `.env` file in the project root. It is git-ignored: never commit it.

```bash
cp .env.example .env
```

Then fill in the values:

| Variable             | Meaning                                                                            | Example                       |
| -------------------- | ---------------------------------------------------------------------------------- | ----------------------------- |
| `BASE_URL`           | Admin URL of the school under test, no trailing slash                              | `https://your-school.example` |
| `USER_EMAIL`         | Email of the test account                                                          | `you@example.com`             |
| `USER_PASSWORD`      | Password of the test account                                                       |                               |
| `CLEANUP_AFTER_TEST` | `true`: delete each test's course at its end; `false`: keep it until the next test | `false`                       |
| `HEADLESS`           | Local runs only. `false`: show the browser; `true`: no window. CI is headless.     | `false`                       |
| `WORKERS`            | Number of parallel workers. Keep 1: one account, one course                        | `1`                           |

Every test first deletes **all courses** of the account, whatever `CLEANUP_AFTER_TEST` says. With `false` you can open the
course of the last test and look at it. A published course is always deleted at the end of its test.

In CI the values come from the GitHub environment chosen for the run (`personal`): `USER_EMAIL` and `USER_PASSWORD` are
secrets, `BASE_URL` is a variable. `WORKERS` is chosen when starting the run.

### 6. Check the setup

```bash
npm run test:unit    # no account needed
npm run test:smoke   # logs in to the site from .env and runs the two smoke tests
```

## Running tests

| Command                       | What it does                                                                             |
| ----------------------------- | ---------------------------------------------------------------------------------------- |
| `npm test`                    | Run all tests (regression)                                                               |
| `npm run test:smoke`          | Run only the `@smoke` tests                                                              |
| `npm run report`              | Open the HTML report of the last run                                                     |
| `npm run report:hide-secrets` | Hide the login and cookies in the report's traces                                        |
| `npm run report:check`        | Fail if the report still holds the login or a cookie                                     |
| `npm run report:add-local`    | Clean and check the report, then add it to the Pages site                                |
| `npm run test:unit`           | Unit tests of the project's scripts (fake data, no browser)                              |
| `npm run outlines:build`      | Build new AI curricula for the [LLM eval](#bonus---llm-eval)                             |
| `npm run typecheck`           | Check the TypeScript types, based on `tsconfig.json`                                     |
| `npm run lint`                | Lint (e.g. a missing `await`, `waitForTimeout`), based on `eslint.config.mjs`            |
| `npm run format`              | Format all files with Prettier (`format:check` only checks), based on `.prettierrc.json` |

Any Playwright option can be added after `--`, e.g. `npm test -- --headed` or `npm test -- --repeat-each=10`.

### Running tests in VS Code

Instead of the commands above, you can start tests from VS Code with the
[Playwright extension](https://playwright.dev/docs/getting-started-vscode).

The extension and the commands share one saved login. `npm test` deletes it after its last test. If you then start a test
from VS Code, it can fail with "Not logged in". To fix it:

1. In VS Code, open the **Testing** panel.
2. Under **Playwright** → **Setup**, click **Run global setup**. This logs in again.
3. Start your test again.

## Project structure

| Folder               | What is in it                                                                                                 |
| -------------------- | ------------------------------------------------------------------------------------------------------------- |
| `tests/`             | The e2e tests, one file per journey, plus the login before and the logout after a run                         |
| `pages/`             | Page objects: one class per screen, with its locators and actions                                             |
| `pages/dialogs/`     | One class per dialog; the page that opens a dialog returns it                                                 |
| `fixtures/`          | What every test gets: the page objects and an account without courses                                         |
| `api/`               | The requests the app's own pages send, used only to delete leftover courses                                   |
| `config/`            | `env.ts`, the only file that reads environment variables                                                      |
| `utils/`, `types/`   | Small helpers (steps, logging, unique names, report tools) and shared types                                   |
| `scripts/`           | Clean and check the report, build the GitHub Pages site, build curricula for the eval                         |
| `unit-tests/`        | Tests of the report tools, with fake data                                                                     |
| `evals/`             | LLM eval of the AI's curricula: its own npm project with Promptfoo                                            |
| `docs/`              | Test plan, decisions, bug reports                                                                             |
| `.github/workflows/` | `ci.yml` (checks, Docker image), `e2e.yml` (tests, reports), `review.yml` (AI review), `evals.yml` (LLM eval) |

## CI/CD and reports

Every pull request and every push to `main` runs these checks ([`ci.yml`](.github/workflows/ci.yml)); they don't
need secrets and don't touch the live site:

| Check             | What it runs                                                                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Compile           | `npm run typecheck`                                                                                                                               |
| Lint              | `npm run lint`                                                                                                                                    |
| Format            | `npm run format:check`                                                                                                                            |
| Test discovery    | `npx playwright test --list`: every test file loads                                                                                               |
| Unit tests        | `npm run test:unit`: the scripts that keep secrets out of the report                                                                              |
| Workflow lint     | `actionlint`: mistakes in the workflow files                                                                                                      |
| Eval setup        | The [LLM eval](#bonus---llm-eval) installs and its config loads (no model is called)                                                              |
| Dependency review | Flags new dependencies with known vulnerabilities (PRs only)                                                                                      |
| Docker build      | Builds the test runner image for amd64 and arm64, checks that Chrome starts in it, and pushes it to `ghcr.io` as `sha-<commit>`, `PR-<n>`, `main` |

Pull requests also get an AI code review by Claude Code ([`review.yml`](.github/workflows/review.yml)),
following [AI_REVIEW_RULES.md](AI_REVIEW_RULES.md). To get one before opening the PR, see
[Review your changes before a PR](#review-your-changes-before-a-pr). Dependabot proposes dependency updates weekly.

Three sample pull requests have problems on purpose, to show what the checks and the AI review catch. They are never merged:

| Sample PR                                                                     | What it shows                                                                                |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| [#32 Code checks](https://github.com/zlaman/playwright-e2e-framework/pull/32) | Compile, Lint and Format fail: a wrong type, a missing `await`, bad formatting               |
| [#33 Unit tests](https://github.com/zlaman/playwright-e2e-framework/pull/33)  | Unit tests fail: an email in capital letters would no longer be hidden in the reports        |
| [#34 AI review](https://github.com/zlaman/playwright-e2e-framework/pull/34)   | All checks pass, but Claude finds a flaky test; its comments must be resolved before merging |

**E2E tests** run against the live site only when someone starts them ([`e2e.yml`](.github/workflows/e2e.yml)):
Actions → **E2E tests** → **Run workflow**. Keep the branch on `main` and fill in:

| Field         | Value                                                                 |
| ------------- | --------------------------------------------------------------------- |
| `tag`         | The image to test: `main` (default), `PR-<number>` for a pull request |
| `suite`       | `smoke` or `regression`                                               |
| `environment` | The GitHub environment with the site and the test account             |
| `workers`     | Number of tests running at the same time                              |

After a push, wait for the "Docker build" check before you start: until then `main` and `PR-<number>` still point to the
previous build.

The workflow doesn't limit parallel runs or workers; the test account does. With one account, start one run at a time with
1 worker, and don't run tests locally meanwhile: tests delete leftover courses, and the logout at the end of a run ends
all sessions of the account.

**Reports.** Every run that wasn't cancelled gives an HTML report, also when tests failed. The run's Summary page links to it:

- **Artifact** (every run): download the zip, unzip it and open it with `npx playwright show-report <folder>`.
- **GitHub Pages** (runs with the branch and the tag on `main`): the
  [last 5 runs](https://zlaman.github.io/playwright-e2e-framework/runs/).

**Known limit:** Cloudflare's bot check blocks the login from GitHub's machines, so the e2e runs there stop at the login
("Just a moment..."). That is why the list also has a "Local run" with the real results. To publish a newer one:

```bash
npm test
git clone --depth 1 --branch gh-pages https://github.com/zlaman/playwright-e2e-framework.git site
npm run report:add-local -- --suite regression --result failure   # or success
python3 -m http.server 8099 --bind 127.0.0.1 -d site              # look at it first: http://localhost:8099
cd site && git checkout --orphan new-site && git add --all
git commit -m "Report of a local run" && git push --force-with-lease origin new-site:gh-pages
```

If the push is refused, a CI run has published a report in the meantime: delete `site/` and start again from the clone.

Traces record everything the browser sends, including cookies and the account's email. The workflow hides these and checks
the report before it uploads anything. `npm run report:add-local` does the same. To share a local report in another way, run
`npm run report:hide-secrets` and `npm run report:check` first. Publishing traces is a trade-off for this demo; in a company project, keep them private (see
[DECISIONS](docs/DECISIONS.md)).

## BONUS - LLM eval

In the app, the "Build curriculum" button lets the AI write the chapters and lessons of a course. The UI tests check only the
structure of this curriculum. The eval checks its content: does every chapter and lesson fit the course title and description?
[Promptfoo](https://www.promptfoo.dev) asks Claude Haiku, which answers pass or fail with a reason.

| File in `evals/`        | What is in it                                                                    |
| ----------------------- | -------------------------------------------------------------------------------- |
| `topics.json`           | 20 course titles and descriptions                                                |
| `outlines.json`         | The curricula the app's AI built for them ("outline" is the app's internal name) |
| `made-up-outlines.json` | 3 curricula that are wrong on purpose: the judge must fail them                  |
| `rubric.txt`            | The question for the judge: when to pass and when to fail                        |
| `promptfooconfig.yaml`  | Puts it all together                                                             |

```bash
cd evals
npm ci
npm run eval     # about 2 minutes; the judge's reasons are in results.html
```

It uses your [Claude Code](https://code.claude.com/docs) login. If `ANTHROPIC_API_KEY` is set, that key is used and billed
instead.

**On GitHub:** Actions → **LLM eval** → **Run workflow**. The run's Summary page shows a table with the judge's answer and
reason for each curriculum. A run on `main` also publishes [Promptfoo's HTML report](https://zlaman.github.io/playwright-e2e-framework/evals/),
which always shows the latest run.

**The run is red when a curriculum fails.** Of the 20 saved curricula, 2 do: the SQL course for reading data also teaches changing
it, and the course on the night sky without a telescope teaches binoculars and photography. The judge is an AI too, so its answer
can vary: it has let the second one pass once.

`npm run outlines:build` in the project root builds the curricula again (about 3 minutes, needs `.env`). It creates no course
and deletes none, but logs out at the end like a test run.

## Security

This repo is public on GitHub, and so are its logs, Docker image and test reports. That is why I took extra measures.

**In the code and the workflows:**

- **Secrets stay out of the code.** They are in a git-ignored `.env` locally and in GitHub environment secrets in CI, never
  in the Docker image.
- **The login is never recorded:** no trace, video or screenshot. Each run ends with a logout, so a leaked session cookie
  would no longer work as all sessions get invalidated.
- **Reports are cleaned and checked before they are published.** The email, password and cookies are hidden in the traces,
  and a report that still holds one is not published.
- **Workflows have only the rights they need.** Third-party actions are pinned to an exact commit, and new dependencies are
  checked for known vulnerabilities.

**In the GitHub settings:**

- **Only collaborators can open pull requests.** Code from a fork never gets the secrets, and starting the e2e tests needs
  write access.
- **`main` is protected:** changes only through a pull request with passing checks and resolved comments, no force push, no
  deletion. The `gh-pages` branch with the reports can't be deleted either.
- **Secret scanning with push protection** blocks a push that contains a known type of secret.
- **Dependabot** reports vulnerable dependencies and opens pull requests that update them.
- **Workflow tokens are read-only by default;** a job that needs to write has to ask for it.
- **Security problems can be reported privately.** Issues, wiki and discussions are switched off.

Details and limits: [DECISIONS, "Security"](docs/DECISIONS.md#security).

## Bugs found

Four bugs in the app, with steps, screenshots and videos: [docs/BUG_REPORTS.md](docs/BUG_REPORTS.md). Three of them have a
test (T11, T12, T13).

## Design decisions

What was chosen and why, with the alternatives considered: [docs/DECISIONS.md](docs/DECISIONS.md) (long document). The main
parts:

- [Flaky tests and retries](docs/DECISIONS.md#reliability-and-flaky-tests): one retry in CI to record a trace; a test that
  passes only on retry still fails the run.
- [Parallel runs and sharding](docs/DECISIONS.md#parallel-runs-and-sharding): the tests are ready for parallel runs, but the
  free plan allows one course per account, so they run on one worker. With a pool of multiple accounts, I would first add
  workers, and shards only when one machine can't handle more workers.
- [Challenges](docs/DECISIONS.md#challenges) and [future improvements](docs/DECISIONS.md#future-improvements).

## How AI was used

- **Building it:** with Claude Code as a pair programmer. It wrote the code and docs; I explored the app,
  made the decisions, watched the test runs and reviewed the changes.
- **Reviewing it:** Claude reviews every pull request, and can review local changes before one (below). It found real
  problems, e.g. an error text that could leak a cookie. Some of its suggestions were wrong, so each one was checked first.
- **Rules for the AI** are in the repo: [CLAUDE.md](CLAUDE.md) (conventions) and [AI_REVIEW_RULES.md](AI_REVIEW_RULES.md) (review rules).

### Review your changes before a PR

In [Claude Code](https://code.claude.com/docs), opened in the project folder, type `/review-changes`. It reviews
everything that is not on `main` yet, committed or not.

It follows the same rules as the PR review ([AI_REVIEW_RULES.md](AI_REVIEW_RULES.md)) and lists the problems it finds, most important
first. It runs in a subagent, which doesn't see your chat context, and doesn't change files or run tests. The findings are
numbered: you choose which ones Claude fixes, e.g. "fix 1 and 3".
The command is a skill: [`.claude/skills/review-changes/SKILL.md`](.claude/skills/review-changes/SKILL.md).

## License

[MIT](LICENSE)
