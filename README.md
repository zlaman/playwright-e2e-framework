# Playwright E2E Framework

Playwright + TypeScript end-to-end tests for an AI-powered course creation feature: Page Object Model, CI in GitHub
Actions with our own Docker image, HTML reports on GitHub Pages. Plus a small [LLM eval](#bonus---llm-eval) (Promptfoo) that checks
whether the AI's course outlines are on topic.

**Test report:** [latest run](https://zlaman.github.io/playwright-e2e-framework/) ·
[last 5 runs](https://zlaman.github.io/playwright-e2e-framework/runs/) ·
[LLM eval](https://zlaman.github.io/playwright-e2e-framework/evals/)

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

The app is Thinkific's AI course creator. After exploring it by hand, we chose four user journeys (14 tests):

| Journey                     | What the tests check                                                                    |
| --------------------------- | --------------------------------------------------------------------------------------- |
| Create a course             | With AI from a description or a pasted curriculum, rebuild, empty form, free plan limit |
| Update a course             | Rename it; add, rename, reorder and delete chapters and lessons; text content           |
| Publish and access a course | A visitor can open the published course                                                 |
| Delete a course             | It is gone, and a new one can be created                                                |

Three tests (T11, T12, T13) fail on purpose: each one shows a [bug we found](docs/BUG_REPORTS.md). AI output changes every
time, so the tests check its structure, never its exact text. All tests, priorities and what is left out:
[docs/TEST_PLAN.md](docs/TEST_PLAN.md).

## Local setup

Works on **macOS** and on **Windows with WSL2** (Ubuntu inside Windows). On Ubuntu itself, follow the WSL2 steps from
"In the Ubuntu terminal". Only steps 1 and 4 differ between the systems.

### 1. Prepare the system

**macOS**

1. Install Apple's command line tools, which include Git:

   ```bash
   xcode-select --install
   ```

2. Make sure the settings file of the terminal exists, because nvm (step 2) adds itself to it:

   ```bash
   touch ~/.zshrc
   ```

**Windows with WSL2**

1. In PowerShell, opened as administrator, install Ubuntu. Restart Windows if it asks, then open "Ubuntu" from the Start menu
   and choose a user name and password:

   ```powershell
   wsl --install -d Ubuntu-24.04
   ```

2. In the Ubuntu terminal, install Git and curl. **All later commands run in this terminal too**, not in PowerShell:

   ```bash
   sudo apt update && sudo apt install -y git curl
   ```

3. Keep the project in the Linux file system (e.g. `~/projects`), not under `/mnt/c`: it is much faster.
4. To see the browser window during local runs, WSLg must be on. It is on by default on Windows 11; check it:

   ```bash
   echo $DISPLAY    # should print something like :0
   ```

   If it prints nothing, add `guiApplications=true` under `[wsl2]` in `%UserProfile%\.wslconfig`, then run
   `wsl --shutdown` in Windows and reopen the Ubuntu terminal.

With VS Code on Windows, install its WSL extension and open the project from the Ubuntu terminal with `code .`.

### 2. Node.js

Use Node.js 26 LTS, the same version as CI and the Docker image (Playwright needs at least Node 20).
We recommend [nvm](https://github.com/nvm-sh/nvm), which installs Node in your home folder:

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

We use only full Chromium (no separate headless shell).

**macOS**

```bash
npx playwright install --no-shell chromium
```

**Windows with WSL2.** `--with-deps` also installs the Linux system libraries the browser needs. It asks for your password
because it uses `sudo apt-get`:

```bash
npx playwright install --with-deps --no-shell chromium
```

**Both:** check that the browser starts (a window opens; close it when done):

```bash
npx playwright open https://playwright.dev
```

### 5. Configuration (`.env`)

Settings and credentials come from a `.env` file in the project root. It is git-ignored: never commit it.

```bash
cp .env.example .env
```

Then fill in the values:

| Variable             | Meaning                                                                        | Example                       |
| -------------------- | ------------------------------------------------------------------------------ | ----------------------------- |
| `BASE_URL`           | Admin URL of the school under test, no trailing slash                          | `https://your-school.example` |
| `USER_EMAIL`         | Email of the test account                                                      | `you@example.com`             |
| `USER_PASSWORD`      | Password of the test account                                                   |                               |
| `CLEANUP_AFTER_TEST` | `true`: delete each test's course; `false`: keep the last one as evidence      | `false`                       |
| `HEADLESS`           | Local runs only. `false`: show the browser; `true`: no window. CI is headless. | `false`                       |
| `WORKERS`            | Optional. Number of parallel workers (default 1: one account, one course)      | `1`                           |

In CI they come from the GitHub environment chosen for the run (`personal`): `USER_EMAIL` and `USER_PASSWORD` are
secrets, `BASE_URL` is a variable. `WORKERS` is chosen when starting the run.

### 6. Check the setup

```bash
npm run test:unit    # no account needed
npm run test:smoke   # logs in to the site from .env and runs the two smoke tests
```

## Running tests

| Command                       | What it does                                                |
| ----------------------------- | ----------------------------------------------------------- |
| `npm test`                    | Run all tests (regression)                                  |
| `npm run test:smoke`          | Run only the `@smoke` tests                                 |
| `npm run report`              | Open the HTML report of the last run                        |
| `npm run report:hide-secrets` | Hide the login and cookies in the report's traces           |
| `npm run report:check`        | Fail if the report still holds the login or a cookie        |
| `npm run report:add-local`    | Clean and check the report, then add it to the Pages site   |
| `npm run test:unit`           | Unit tests of our own scripts (fake data, no browser)       |
| `npm run outlines:build`      | Build new AI outlines for the [LLM eval](#bonus---llm-eval) |
| `npm run typecheck`           | Check the TypeScript types                                  |
| `npm run lint`                | Lint (e.g. a missing `await`, `waitForTimeout`)             |
| `npm run format`              | Format all files with Prettier (`format:check` only checks) |

Any Playwright option can be added after `--`, e.g. `npm test -- --headed` or `npm test -- --repeat-each=10`.

**VS Code (Playwright extension):** the extension logs in (global setup) only once per VS Code session, while every
terminal or CI run logs out at its end, which ends all sessions of the account. If a test fails with "Not logged in",
open Testing → Playwright → Setup → **Run global setup**, then run the test again.

## Project structure

| Folder               | What is in it                                                                                                 |
| -------------------- | ------------------------------------------------------------------------------------------------------------- |
| `tests/`             | The e2e tests, one file per journey, plus the login before and the logout after a run                         |
| `pages/`             | Page objects: one class per screen, with its locators and actions                                             |
| `pages/dialogs/`     | One class per dialog; the page that opens a dialog returns it                                                 |
| `fixtures/`          | What every test gets: the page objects and an account without courses                                         |
| `api/`               | Thinkific's internal API, used only to delete leftover courses                                                |
| `config/`            | `env.ts`, the only file that reads environment variables                                                      |
| `utils/`, `types/`   | Small helpers (steps, logging, unique names, report tools) and shared types                                   |
| `scripts/`           | Clean and check the report, build the GitHub Pages site, build outlines for the eval                          |
| `unit-tests/`        | Tests of the report tools, with fake data                                                                     |
| `evals/`             | LLM eval of the AI's outlines: its own npm project with Promptfoo                                             |
| `docs/`              | Test plan, decisions, bug reports                                                                             |
| `.github/workflows/` | `ci.yml` (checks, Docker image), `e2e.yml` (tests, reports), `review.yml` (AI review), `evals.yml` (LLM eval) |

## CI/CD and reports

Every pull request and every push to `main` runs these checks ([`ci.yml`](.github/workflows/ci.yml)); they don't
need secrets and don't touch the live site:

| Check             | What it runs                                                                                                    |
| ----------------- | --------------------------------------------------------------------------------------------------------------- |
| Compile           | `npm run typecheck`                                                                                             |
| Lint              | `npm run lint`                                                                                                  |
| Format            | `npm run format:check`                                                                                          |
| Test discovery    | `npx playwright test --list`: every test file loads                                                             |
| Unit tests        | `npm run test:unit`: the scripts that keep secrets out of the report                                            |
| Dependency review | Flags new dependencies with known vulnerabilities (PRs only)                                                    |
| Docker build      | Builds the test runner image for amd64 and arm64 and pushes it to `ghcr.io` as `sha-<commit>`, `PR-<n>`, `main` |

Pull requests also get an AI code review by Claude Code ([`review.yml`](.github/workflows/review.yml)),
following [REVIEW.md](REVIEW.md). To get one before opening the PR, see
[Review your changes before a PR](#review-your-changes-before-a-pr). Dependabot proposes dependency updates weekly.

**E2E tests** run against the live site only when someone starts them ([`e2e.yml`](.github/workflows/e2e.yml)):
Actions → **E2E tests** → **Run workflow**. Keep the branch on `main` and fill in:

| Field         | Value                                                                                                          |
| ------------- | -------------------------------------------------------------------------------------------------------------- |
| `tag`         | The image to test: `main` (default), `PR-<number>` for a pull request, or `sha-<full 40-character commit SHA>` |
| `suite`       | `smoke` or `regression`                                                                                        |
| `environment` | The GitHub environment with the site and the test account                                                      |
| `workers`     | Number of tests running at the same time                                                                       |

After a push, wait for the "Docker build" check before you start: until then `main` and `PR-<number>` still point to the
previous build.

The workflow doesn't limit parallel runs or workers; the test account does. With one account, start one run at a time with
1 worker, and don't run tests locally meanwhile: tests delete leftover courses, and the logout at the end of a run ends
all sessions of the account.

**Reports.** Every run that wasn't cancelled gives an HTML report, also when tests failed. The run's Summary page links to it:

- **Artifact** (every run): download the zip, unzip it and open it with `npx playwright show-report <folder>`.
- **GitHub Pages** (runs with the branch and the tag on `main`): the
  [last 5 runs](https://zlaman.github.io/playwright-e2e-framework/runs/).

  One-time setup in a new repo or fork: create an empty `gh-pages` branch, then choose it in Settings → Pages → "Deploy from
  a branch".

  ```bash
  git push origin "$(git commit-tree "$(git hash-object -w -t tree /dev/null)" -m "Empty Pages site")":refs/heads/gh-pages
  ```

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

UI tests check the structure of an AI outline. The eval checks its content: does every chapter and lesson fit the course title
and description? [Promptfoo](https://www.promptfoo.dev) asks Claude Haiku, which answers pass or fail with a reason.

| File in `evals/`        | What is in it                                                  |
| ----------------------- | -------------------------------------------------------------- |
| `topics.json`           | 20 course titles and descriptions                              |
| `outlines.json`         | The outlines the app's AI built for them                       |
| `made-up-outlines.json` | 3 outlines that are wrong on purpose: the judge must fail them |
| `rubric.txt`            | The question for the judge: when to pass and when to fail      |
| `promptfooconfig.yaml`  | Puts it all together                                           |

```bash
cd evals
npm ci           # about 1.1 GB, only needed for the eval
npm run eval     # about 2 minutes; the judge's reasons are in results.html
```

It uses your [Claude Code](https://code.claude.com/docs) login. If `ANTHROPIC_API_KEY` is set, that key is used and billed
instead.

**On GitHub:** Actions → **LLM eval** → **Run workflow**. The run's Summary page shows a table with the judge's answer and
reason for each outline. A run on `main` also publishes [Promptfoo's HTML report](https://zlaman.github.io/playwright-e2e-framework/evals/),
which always shows the latest run.

**The run is red when an outline fails.** In the saved outlines 2 of 20 do: the SQL course for reading data also teaches changing
it, and the course on the night sky without a telescope teaches binoculars and photography. The judge is an AI too, so its answer
can vary: it has let the second one pass once.

`npm run outlines:build` in the project root builds the outlines again (about 3 minutes, needs `.env`). It creates no course
and deletes none, but logs out at the end like a test run.

## Security

This repo is public on GitHub, and so are its logs, Docker image and test reports. That is why we took extra measures.

**In the code and the workflows:**

- **Secrets stay out of the code.** They are in a git-ignored `.env` locally and in GitHub environment secrets in CI, never
  in the Docker image.
- **The login is never recorded:** no trace, video or screenshot. Each run ends with a logout, so a leaked session cookie
  would no longer work.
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

What was chosen and why, with the alternatives considered: [docs/DECISIONS.md](docs/DECISIONS.md).

## How AI was used

- **Building it:** with Claude Code as a pair programmer. It wrote drafts of the code and docs; a person explored the app,
  made the decisions, watched the test runs and reviewed every change.
- **Reviewing it:** Claude reviews every pull request, and can review local changes before one (below). It found real
  problems, e.g. an error text that could leak a cookie. Some of its suggestions were wrong, so each one was checked first.
- **Rules for the AI** are in the repo: [CLAUDE.md](CLAUDE.md) (conventions) and [REVIEW.md](REVIEW.md) (review rules).

### Review your changes before a PR

In [Claude Code](https://code.claude.com/docs), opened in the project folder, type `/review-changes`. It reviews
everything that is not on `main` yet, committed or not.

It follows the same rules as the PR review ([REVIEW.md](REVIEW.md)) and lists the problems it finds, most important
first. It runs in a subagent, which doesn't see your chat, and doesn't change files or run tests. The findings are
numbered: you choose which ones Claude fixes, e.g. "fix 1 and 3".
The command is a skill: [`.claude/skills/review-changes/SKILL.md`](.claude/skills/review-changes/SKILL.md).

## License

[MIT](LICENSE)
