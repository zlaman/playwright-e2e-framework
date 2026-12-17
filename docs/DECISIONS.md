# Decisions

A short log of the technical decisions in this project: what was chosen, why, and which alternatives were
considered. It ends with the challenges met along the way and ideas for future improvements.

Format: **Decision** – why – alternatives considered.

## Framework

- **Playwright + TypeScript, Page Object Model.** Required by the task. Each page object wraps one screen, so a UI
  change is fixed in one place. Locators live inside the page objects: that is the "selectors" layer. Dialogs are
  separate classes, created only by the page method that opens them (enforced by ESLint), so a test can't use a
  dialog that isn't open.
- **The app's own test ids first, then user-facing locators.** Thinkific marks most controls with `data-qa`
  (`testIdAttribute: 'data-qa'`, so `getByTestId()` finds them). They survive wording and language changes and are
  made for tests by the app's team. Where there is none (the sign-in page, error messages), `getByRole` /
  `getByLabel`. _Alternatives:_ role and name everywhere – also checks what users see and hear, but breaks on any
  wording or language change (accessibility gets its own tests, e.g. T12); CSS/XPath – brittle when the markup
  changes.
- **No fixed sleeps.** Web-first assertions retry until the UI reaches the expected state. Only AI generation gets a
  longer, explicit timeout.
- **Wait for the editor's own "saved" label.** Edits show on screen before they are saved, so a reload right after one
  could lose it. Page-object methods wait for "Saving..." and then "Last saved" in the top bar, as a user would.
  "Saving..." shows for only ~0.3 s, so that one check runs on every frame (`page.waitForFunction`); a normal locator
  wait missed it in 14 of 15 Text block edits. _Alternative:_ wait for the GraphQL response that saves the edit –
  rejected: it's internal to the app and can change, and the screen already shows the save.
- **Every test attaches the browser console to the report** (`browser-console.txt`), passed or failed. The app shows
  its errors as red messages that vanish within seconds and never reach the console, so a small read-only script in
  each page adds them (`RED MESSAGE: ...`). They don't fail the test; they help explain a failure. The report is public,
  so the log hides the email and password and cuts URL parameters.
- **UI tests check the app, not the AI's answer.** The generated text differs on every run, so tests check its shape
  (title, at least one chapter with a lesson, no empty names) and that the created course matches the preview, never
  its words. Whether the text is good is a job for the LLM eval (see
  "AI in the project"). I first checked that a pasted curriculum came back
  unchanged (T3), but in 2 of 10 builds the AI split a lesson or added some, so that test would have failed at random
  while the app worked. One comparison stays: after "Rebuild curriculum" the curriculum must differ from the first one
  (T4), because that is what a user expects from the button; it doesn't judge the text.
- **Page-object methods are named steps, also printed in the terminal.** Each method runs through `step()`: the
  report and trace show "Clicking 'Build curriculum' button" with the Playwright actions nested inside, and the
  terminal prints the same line, parameter values included, so a running test can be followed locally and in the
  live CI log. Each line starts with the worker (`[worker-0]`; `[global]` for login and logout), like a thread name
  in a log4j line, so parallel runs stay readable. An automatic fixture logs each test's start and end (with its
  status): the list reporter prints a test only when it ends. Secrets never go in a title (sign-in shows just "Signing in"). _Alternative:_ Playwright's default steps only
  (`Click getByTestId(...)`) – precise but hard to read for a long journey; `DEBUG=pw:api` – too noisy.
- **A small TypeScript subset.** Classes, `async`/`await`, simple types, two simple generics (fixtures and `step()`).
  Strict mode on. Readable over clever.
- **UI for everything under test, API only for the cleanup.** AI course creation has no API and is the tested feature, so it is
  always driven through the UI. The plan was to use an API for cleanup and checks, but Thinkific's public APIs need an
  API Access Token, which requires a paid plan ("Grow" or above); the free plan has no API section at all. Even then
  the REST Admin API is read-only for courses, and the public GraphQL API can create and duplicate courses but shows
  no course delete. So setup ("Start from scratch") and checks go through the UI too. The one exception is the cleanup
  (next point). _Future:_ with a paid plan, GraphQL `createCourse` for fast setup and REST
  `GET /courses/{id}/chapters` for quick checks.
- **Trade-off: the cleanup uses the API that the app's own pages use.** Leftover courses are deleted with two GraphQL requests
  that these pages send: one lists the courses, one is what the "Delete course" button sends. They use the
  logged-in session and need no open page, so they run before the test opens one.
  - _When it runs:_ before every test; after a test only when it published a course (T10) or with
    `CLEANUP_AFTER_TEST=true`.
  - _The gain_ (full local runs, 2026-12-15): deleting a course takes about 1.5 s (up to 7 s for one built with AI)
    instead of about 9 s through the UI, and finding nothing to delete 0.2 s instead of 2 s. All cleanups of a run together: 25 s instead of 112 s; the whole
    run: 3.5 instead of 4.8 minutes. Fewer clicks before each test also means fewer places to fail.
  - _The risk:_ the API is undocumented and can change without notice. Then the cleanup stops with the API's answer
    in the error, and the old UI cleanup is in the git history.
  - _The limit:_ only the cleanup may use it. Deleting through the UI must stay tested: T9 does it, and T10 at its end.
  - _Node's `fetch`, not Playwright's `page.request`:_ when a `page.request` call times out, its error lists all request
    headers, so the login cookies would be in the public log and report (it happened in a local run). Every call is
    logged with its method, URL, operation, status and time, never with headers.
- **TypeScript 6.0.3, not the newest 7.x.** TypeScript 7 (the compiler rewritten in Go) is out, but typescript-eslint
  supports only TypeScript < 6.1. This project relies on its `no-floating-promises` rule to catch a missing `await`, the most
  common cause of random failures in Playwright TypeScript code. TypeScript doesn't affect test runs (Playwright
  compiles test files itself); it is only used for type checks and linting. _Alternative:_ TS 7 for type checks plus
  TS 6 for linting – two versions is confusing, and the speed gain doesn't matter at this size. Upgrade when
  typescript-eslint supports TS 7.
- **Everything else on the latest version.** Playwright 1.66.0 pinned exactly (the browser build and Docker image
  depend on it), Node 26 LTS in Docker and CI, ESLint 10, Prettier 3. The lockfile fixes versions; Dependabot
  proposes upgrades.

## Test design

- **Explore first, then automate.** Manual exploration of the feature, a recording script for stable locators, then
  a short agreed test plan. A senior SDET decides what is worth automating before writing code.
- **A found bug stays in the suite as a failing test.** The test checks the expected behaviour, fails while the bug
  exists, and passes by itself once it is fixed. Each bug gets its own test, so it doesn't stop a journey's other
  checks; the journeys work around it. The report names the bug in the test title and in a `known bug` annotation
  (a short description, or a ticket link), so a known failure is easy to tell from a new one.
  _Alternative:_ `test.fail()` (Playwright's "expected to fail") keeps the run green and flags the fix when it comes,
  but a green run hides that the product still has the bug. _Trade-off:_ the e2e run stays red while known bugs
  exist, so a reader must check which tests failed: a new failure next to the known ones is the signal.
- **Tags: only `@smoke`.** Smoke = a few critical, fast tests. Regression = the whole suite with no filter, so a new
  test is included automatically. _Alternative:_ an `@regression` tag on every test – carries no information, and a
  forgotten tag silently drops a test from the nightly run.

## Configuration

- **Same code, any environment; only configuration changes.** Locally `.env` (git-ignored) with `.env.example`
  committed; `TEST_ENV=staging` would load `.env.staging`. In CI, values come from GitHub Secrets (sensitive),
  Variables (plain settings) and run inputs (per-run choices, never secrets). `config/env.ts` is the only file that
  reads `process.env`; it fails fast with a clear message when a value is missing.
- **Email as a Secret – a trade-off of the public repo.** The repo is public and the email is a personal address
  (public logs attract spam, and it is half of the login). In a private work repo with a dedicated test account I
  would keep the email as a Variable: easier to see and change, and not really sensitive. Secrets are masked in
  logs only; screenshots may still show it.
- **Browser: Chrome for Testing,** Google's build of Chrome for automated tests. CI always headless; locally headed by
  default, `HEADLESS=true` to hide the window. Playwright installs it under the name `chromium`, here without the
  separate headless shell. `channel: 'chromium'` makes headless runs use the real browser too: headless and headed
  behave the same.
- **Full HD viewport (1920×1080), locally and in CI.** The page layout, screenshots and videos don't depend on the
  machine. Videos are recorded at full HD too (default: scaled down to 800×450, text hard to read); only failed tests
  keep them, so the size cost is small.

## Auth and test data

- **Log in once in `globalSetup` and reuse `storageState`.** Faster, and avoids hitting the login page in every
  test. `globalTeardown` logs out after the run, even when tests failed (see Security). _Alternative:_ a setup
  project (Playwright's recommended way) – rejected: the login would then be a test, and the HTML report lists every
  step with the value typed, e.g. `Fill "<password>"`.
- **Unique test data, tests independent of each other.** Names use a prefix + timestamp; no test depends on another
  or on run order, so tests can run in parallel.
- **Each test starts from an account with zero courses.** The free plan allows one course at a time, and a leftover
  course (from an earlier test, a failed run or a manual check) would block the course creator. So a fixture first
  deletes any existing course through the API, then the test runs. This is the only option with one account on the
  free plan. _Alternative:_ cleanup only at the end of each test – a crashed or interrupted test would block every
  later test and run.
- **Keep the last test's course by default (`CLEANUP_AFTER_TEST=false`).** It stays as evidence until the next test
  needs the slot; the course URL and the generated curriculum are also attached to the report. `CLEANUP_AFTER_TEST=true`
  also deletes each test's course at the end of the test, leaving the account empty after the run.
- **Never enroll, and always delete a published course at the end of its test.** A published course is public and
  free to enroll in by default, and a course with enrollments can't be deleted. One stranger's enrollment would lock
  the account's only course slot. So the publish test always deletes its course in the fixture teardown
  (`test.use({ alwaysDeleteCourse: true })`), which runs even when a step fails or times out, and even with
  `CLEANUP_AFTER_TEST=false`. "Access" is checked through the
  public page and the admin preview, not by enrolling.
- **Never archive a course in tests.** An archived course disappears from the course list but still counts toward
  the limit (see [bug 4](BUG_REPORTS.md#bug-4)), so cleanup could not find it.

## Reliability and flaky tests

- **Retries: 0 locally, 1 in CI, and flaky fails the build.** A test that passes only on retry is reported as
  "flaky", not "passed", and `--fail-on-flaky-tests` fails the build, so nothing is hidden. The retry exists to
  record a trace (`on-first-retry`; `retain-on-failure` locally). _Alternative:_ no retries at all – no trace of the
  failure, and network noise on a live site outside my control would fail runs.
- **Time limits: 60 s per test, 20 s per AI build, 15 s per other action, 30 s per page load.** A normal AI build
  takes 5-6 s, and two builds (T4) still fit in one test. By default Playwright has no limit per action, so one stuck
  step used up the whole test's time (3 minutes in one run, when AI tests still had 180 s). Now it fails within
  seconds and names the step. The course cleanup has its own 120 s, shared by the deletes before and after the test,
  so it doesn't use up the test's time.
- **No time limit for the whole run in Playwright; the CI job allows 2 hours.** A job stopped by GitHub skips the
  logout, so its limit is above the worst case: every test failing slowly, twice (about 85 minutes). A normal run
  takes a few minutes. _Alternative:_ Playwright's `globalTimeout` – rejected: when it is reached, Playwright 1.66
  skips `globalTeardown`, so there is no logout (checked with a small test project).
- **Wait until the course creator's code runs before using it.** The server sends the form ready-made, so it shows a
  moment before its buttons work, and a click made then is lost (seen once in T4; with the page's scripts slowed down
  by 2 s, it happened every time). The page object waits for `next-route-announcer`, an element that Next.js adds once
  the code runs. _Alternatives:_ click again until something happens – could start two AI builds; wait for the `load`
  event – depends on third-party scripts (see below).
- **Handling a flaky test:** find the cause in the trace → reproduce with `--repeat-each=20` → fix. If it can't be
  fixed now, quarantine with `test.fixme()` and a reason, so it stays visible as skipped.
- **Let third-party traffic run; don't block it.** The admin keeps calling analytics, tracking and chat services
  (product tours, a support chat widget, ad and visitor trackers) for as long as a page is open. Tests run the app
  as a real user gets it. Blocking these hosts would be faster, but the app might behave differently, and a test
  could pass only because something was switched off. _Alternative:_ block the hosts with `page.route()` – rejected
  for now; possible later as an opt-in setting if traces or run time become a problem. What this traffic rules out:
  - **No "wait until the network is quiet"** (`waitForLoadState('networkidle')`): the network never goes quiet, so
    the wait only ends at the timeout. Tests wait for a specific UI state instead (a heading, a button, a URL), or
    for one named app request when needed.
  - **No waiting for the page's `load` event** in page objects: one slow third-party script can delay it, although the
    page is usable. They wait for `domcontentloaded`, then for the UI they need.
  - **No "no failed requests" or "no console errors" checks across the page:** third-party calls fail or log errors
    on their own (blocked trackers, timeouts), which would make such checks flaky. Only the app's own requests may be
    checked.
  - **Bigger, noisier traces and reports:** every trace also records the third-party calls, with their cookies and
    visitor IDs. Redaction and the secret check have more to scan, and the report grows.
  - **Timing numbers include their load:** step durations in reports are not pure Thinkific performance.

## Parallel runs and sharding

- **Parallel by design, 1 worker in practice.** Tests are independent (`fullyParallel: true`, unique data, no order
  dependency), but they run with **1 worker** (one test at a time) because there is **one test account** and its free
  plan allows **only one course at a time**. While a course exists, "Create a course" shows an upgrade popup instead
  of the creator. Two tests running at once would delete each other's course or be blocked by it: random failures.
  `WORKERS` is a required setting: 1 in `.env.example`, and 1 by default when starting a CI run.
- **More workers or shards need a pool of test accounts, one account per running worker.** Each worker logs in with
  its own account, so tests never compete for the same course slot. Shards are separate CI machines, so they need
  the same pool. The pool keeps a **`currently_used` flag per account**: a worker claims a free account at start
  (check-and-set, so two workers can't take the same one) and releases it at the end. The flags must live in a store
  that every machine can reach, and a claim needs an expiry time, so a crashed run doesn't keep an account forever.
  _Alternative:_ a fixed mapping without flags (account = shard index × workers + worker index): simpler, but safe
  only while a single run uses the pool at a time. _Also:_ a paid plan with a higher course limit would allow
  parallel tests on one account, but tests would still have to avoid touching each other's courses.
- **Measure when the pool exists.** Then run the suite with 1, 2, 4 and 8 workers and record duration and errors here.
  UI tests mostly wait, so workers can exceed the CPU count; the likely limit is Thinkific (AI rate limits), not the
  runner. Add shards only when one machine is at its best worker count and the suite is still slower than ~10
  minutes.
- **No shards yet.** With one account only one shard could run, so the pipeline would have a merge job and a field that
  nobody can use. Shards also pass raw results between jobs as artifacts, which are public here, with the login cookies
  still in the traces: each shard would have to hide the secrets before its upload. To add them once there is an account
  pool: a `shards` input, blob reports, hiding in each shard, and a job that merges the reports.

## CI

- **E2E tests run only on request.** `workflow_dispatch` with `tag`, `suite`, `environment` and `workers` inputs (the
  only environment so far is `personal`: my own free school on the live Thinkific site, not a company's production or
  staging). No nightly `schedule` yet: Cloudflare blocks the login from GitHub's machines (see Challenges), so
  every run would fail. No e2e runs on push/PR: a test repo can have many
  PRs a day, and each run uses AI credits on a live site. _Not used:_ `repository_dispatch` – in a real setup the
  product's deploy pipeline would call it after each release; I don't own Thinkific's deploys.
- **PR checks without the live site.** On every PR and push to `main`: compile (`tsc --noEmit`), lint, format, test
  discovery (`playwright test --list`), unit tests for the scripts, `actionlint` for the workflow
  files, the setup of the LLM eval and the Docker build. Each is a separate required
  status check. Pushes to branches without a PR run nothing. Dependency review runs on PRs only and
  also checks development dependencies: by default it checks only runtime ones, and all npm packages here are
  `devDependencies`.
- **`actionlint` checks the workflow files,** because `e2e.yml` and `evals.yml` run only by hand: without it, a mistake
  there shows up after the merge. Its Docker image is pinned by digest. Version 1.7.12 doesn't know the Ubuntu 26.04 runners and
  `queue: max` yet, so `.github/actionlint.yaml` allows them.
- **Every job has a time limit.** GitHub's default is 6 hours, and a stuck publish job would block the next one.
- **CI first, then code.** The first PR after the bootstrap commit (`.gitignore` only, pushed directly because a
  PR needs an existing `main`) brought the scaffold, all CI checks and the AI review, so every later PR is checked,
  built and reviewed. `main` is protected by a ruleset: PR required, all review comments resolved, no force
  pushes or deletion, linear history, squash merges only (the PR title becomes the Conventional Commit on `main`).
- **Running e2e tests on PR code: choose the image by its tag.** The run has a `tag` field, `main` by default; `PR-16`
  runs the code of pull request 16. It says directly what is tested. `main` and `PR-<n>` move with every build, so
  right after a push they still point to the previous one: wait for the Docker build first. The log prints the image's
  digest, so it is always clear which build ran. The workflow file comes from `main` as long as "Use workflow from"
  stays on `main`; another branch is only for testing a change to the workflow itself. _Alternative:_ find the image by
  the selected branch's last commit (`sha-<commit>`) – never outdated, but you choose a branch when you mean a PR. Only
  branches of this repo get an image (see Security for forks).
- **The pipeline doesn't limit parallel runs or workers; the test account does.** Today I start one run at a time
  with 1 worker, by choice, because two runs on one account would delete each other's course and log each other out.
  With more accounts, the workflow only has to pass them to the tests (each worker needs its own, see "Parallel runs
  and sharding"). _Alternative:_ a `concurrency` group that queues the runs – protects against starting two by
  mistake, but builds today's account limit into the pipeline.
- **`docker run` in a step, not the job's `container:` setting.** The workflow can check first that the image exists and
  say what to do if not, and the same command works on any machine with Docker. _Alternative:_ `container:` – shorter,
  but a missing image fails with Docker's own error before any step runs.
- **Docker image per commit, used by the e2e run.** One `Dockerfile`: Ubuntu 26.04 + Node 26 → Chrome for Testing →
  `npm ci` → code, so the layer cache rebuilds only the code on a normal commit. Pushed to `ghcr.io` with tags
  `sha-<commit>` (fixed), `PR-<n>` and `main` (moving). The e2e run never builds: it stops with a clear message if
  there is no image with the chosen tag. The image is the exact code, dependencies and browser that were tested.
  _Alternatives:_ no Docker (runner installs browsers) – simpler, but no reproducible artifact; the official
  Playwright image – twice as big, as it holds
  all browsers: 1,067 MB compressed against 516 MB for this image (amd64, measured 2026-12-15).
- **The image is checked before it is pushed.** The e2e runs are started by hand, so a broken image could stay unnoticed for
  long. CI runs the unit tests in it and starts Chrome once, without the live site.
- **Base image: Ubuntu 26.04 LTS, pinned exactly** (`ubuntu:resolute-<date>@sha256:...`). Playwright supports it
  (`v1.66.0-resolute` official image). The `26.04` tag moves with every Ubuntu rebuild; the dated tag names the
  build for readers, and the digest guarantees it (tags can be moved, digests can't). Dependabot proposes both when
  Ubuntu publishes a new build. _Alternative:_ 24.04 – older, also
  supported until 2029; I took 26.04 when Dependabot proposed it, since Playwright already supports it.
- **Multi-platform image (amd64 + arm64), built natively.** Each platform is built on its own runner
  (`ubuntu-26.04` and `ubuntu-26.04-arm`) and pushed as `sha-<commit>-<arch>`; a final job joins them with
  `docker buildx imagetools create` into `sha-<commit>` and `PR-<n>`/`main`, so `docker pull` picks the right
  platform (x86 machines, Apple Silicon, ARM runners). That final job is the required "Docker build" check and fails
  if a platform build failed (a skipped required check would count as passed). _Alternatives:_ one runner with QEMU
  emulation – much slower, the browser's system packages install under emulation; Docker's reusable
  `docker/github-builder` workflow – less YAML, but harder to read and explain.
- **CI runs on ARM64 runners** (`ubuntu-26.04-arm`, same Ubuntu as the image): free for public repos with the
  same CPU and memory as x64, and cheaper per minute for private repos. Only the amd64 image build uses an x64
  runner.
- **Inside the image.** Node 26 from NodeSource's apt repository, version pinned: apt verifies the repository's
  signature and picks the right build for amd64 or arm64. The signing key is checked against a pinned SHA-256, so
  the version and the signer are both fixed. _Alternatives:_ Ubuntu's own `nodejs` package – Node 22
  with npm 9, too old; the official tarball checked against its SHA-256 – works, but needs per-architecture download
  code; NodeSource's setup script – runs a downloaded script as root. The browser is installed with
  `npx playwright@<version>` before `npm ci`, so a dependency change doesn't re-download the browser; a build step
  fails if that version differs from `@playwright/test` in `package.json`. Images are pushed only from this repo,
  not from forks or Dependabot PRs (their token can't write packages); those are only built.
- **Dependabot** proposes weekly updates for npm packages, GitHub Actions (it updates the SHA pins) and the base
  image. TypeScript is held below 6.1 until typescript-eslint supports TypeScript 7. It doesn't update the
  `NODE_VERSION` and `PLAYWRIGHT_VERSION` build arguments in the Dockerfile: those are changed by hand. A Playwright
  bump from Dependabot fails the image build until `PLAYWRIGHT_VERSION` matches, which is the reminder. A new version
  of an npm package or an action waits 7 days (`cooldown`), so a hacked release can be found first. Security updates for
  npm packages don't wait. The base image has no cooldown: Dependabot has no security updates for Docker images, so it
  would also delay Ubuntu's security fixes.
- **One e2e workflow with two jobs:** `test` (tests, redaction, secret check, zip artifact, run summary) → `publish`
  (Pages). Only `publish` may write; it runs even when tests fail, but only with the workflow from `main`, and it runs
  no npm packages: a hacked one could misuse the write permission. Its script uses only Node's own modules, and only
  GitHub's own actions (pinned) and the push step get the token. The tests, the redaction and the check run in one
  container, and only a clean report is copied out of it. A cancelled run gives no report: it skips the logout, so its
  cookies would still work. _Alternatives:_ a separate publish workflow (`workflow_run`) – two files to connect and
  the report fetched from another run; building the site in a third job – `concurrency` works per job, so two runs
  could overwrite each other's reports.
- **Reports in two places.** The zip artifact on every run (90 days, for debugging) and GitHub Pages with history for
  runs with the tag `main`: a `gh-pages` branch in the same repo with `/runs/<run>-<attempt>/`, an index of the last 5
  runs, and `/` redirecting to the latest. The branch is force-pushed as a single commit so videos don't pile up in
  git history (so its ruleset blocks only deletion, not force pushes); `concurrency` with `queue: max` publishes one report at a time, so runs that finish together all get
  their report online; only this job waits, not the tests. Each run's Summary page links to everything.
- **A report of a local run on Pages.** Cloudflare's bot check blocks the login from GitHub's machines, so the CI
  reports show only the blocked login. To show real results, one full run from my own network is published too, with
  the same cleaning and check, and marked "Local run" in the list. The last local run always stays; it doesn't count
  toward the 5 runs. One command, `npm run report:add-local`, cleans and checks the report and adds it to the site, so
  the check can't be forgotten; it stops when a secret is left. Pushing stays a manual step, after a look at the site.
- **Free-tier limits (public repo, GitHub docs checked 2026-12-13).** Standard runners (x64 and ARM), `ghcr.io`
  images and Pages are free. The limits that matter here:
  - Pages site: at most 1 GB. A report with three failed tests measured 102 MB (three traces of 20-42 MB), so 5
    runs take about 0.5 GB. The first plan, 20 runs, would not fit.
  - Artifact storage: 500 MB on the Free plan. The docs don't say whether public repos count it; if they do, keep
    report artifacts about 14 days instead of 90 (Pages keeps the history).
  - Actions cache: 10 GB per repo, entries unused for 7 days are deleted. The Docker layer cache for two platforms
    fits; when it's full, the oldest entries go first, so the worst case is a slower build.
  - 20 concurrent jobs on the Free plan, shared by x64 and ARM. One push to a PR runs 12 jobs.

## Security

The repo, its logs, the Docker image and the report are public, so sensitive data is protected in layers.

- **E2E tests on PR code run only from branches in this repo, never from forks.** Anyone can fork a public repo and
  open a PR. The e2e tests need secrets; running a stranger's code with them would let them print or send the
  credentials. Enforced by GitHub's default (no secrets for fork PRs), and starting a manual run needs write access.
  To test a fork PR, a team member reviews the code and pushes it to a branch here first.
  On top of that, the repo allows pull requests from collaborators only, so outsiders can't open them at all.
  _Alternatives:_ `pull_request_target` – gives secrets to fork code, a well-known trap; disabling forks – not
  possible on a public repo, and not needed.
- **Login is never recorded.** Login runs in `globalSetup`, outside any test: no trace, video, screenshot or report
  step. The saved login file is deleted after logout. A failed fill would repeat the typed value in Playwright's
  error (`Call log: - fill("<value>")`), so the login hides the email and password in any error before it is
  printed, and cuts everything after `?` or `#` in addresses, which can hold tokens (checked by forcing failures). As
  nothing is recorded, the error names the page the login stopped on, e.g. a bot check. Never run CI with
  `DEBUG=pw:api`: it can print the same details.
- **Traces are redacted, and the redaction is tested.** After the run, the email, password, cookies and authorization
  headers are replaced with `***` in every trace, also in their URL form (`%40`), in upper or lower case, and inside
  gzip-compressed requests: in a real report the analytics tools sent the email that way, where a plain text search
  can't see it. The same headers are also hidden where Playwright writes them down for a `page.request` call: in its
  error and in the trace's log. One more header is hidden: an ad network sends back the visitor's IP address, which
  after a local run is my own. Before publishing, a check unpacks the whole report, also the results packed inside
  `index.html`; if anything is left, it names the file and publishing stops. The check wants every cookie to be `***`
  instead of searching for the real session cookie, because that one is already deleted after the logout. Tested with
  known cookies in Playwright 1.66.0; repeat that when upgrading. Unit tests with fake data cover both scripts.
  _Limits:_ cookies passed to `addCookies()` and headers passed to `page.request` in test code are not found, so don't
  use these with real secrets; text inside screenshots and videos can't be hidden (the account's name is visible), and
  one advertising request holds a hash of the email. _Tools:_ `fflate` because Node can't read zip files, `tsx` to run
  the TypeScript scripts.
- **Trade-off: traces are public.** They are in the reports on Pages and in the workflow artifacts, which anyone with
  a GitHub account can download from a public repo. I keep them because this is a demo project: a reviewer can open a
  failed test and follow it step by step, and a failure that happens only in CI can be understood.
  - _The risk:_ a trace records almost everything (page content, requests, headers, third-party traffic). Hiding covers
    only the known places, and while building it I found new ones several times. So it can't be guaranteed.
  - _Why it is acceptable here:_ a free-plan account used for the tests, secrets hidden and checked before publishing,
    the session ended after the run, and only the last 5 CI runs and the last local run on the site.
  - _In a company project:_ no public traces. Keep them in private storage, or publish the report without them (steps,
    log, screenshots and videos stay).
  - _If a secret gets out anyway:_ change the password first, then delete the report from the site and the artifact.
- **Logout after the run.** Published traces may still contain session data; ending the session on the server makes
  it useless. _Limit:_ if a run crashes hard, the session stays valid until it expires.
- **No secrets in the image or the repo.** `.env` and the saved login state are git- and docker-ignored; secrets are
  passed only at `docker run`, never as build arguments.
- **Workflow hardening.** Third-party actions pinned to a commit SHA (tags can be moved, as in the 2025
  `tj-actions/changed-files` incident); least-privilege `GITHUB_TOKEN` per job; event data and inputs passed through
  `env:`, never directly into `run:` (script injection); `npm ci` from the lockfile with dependency review.
- **Repo settings.** Ruleset on `main` (see CI), secret scanning with push protection, Dependabot alerts and
  security updates, private vulnerability reporting, Actions read-only by default, PRs from collaborators only. Issues,
  wiki, projects and discussions are off: nobody uses them, and strangers can't post there.
- **AI reviewer** has limited tools (read the diff, comment), doesn't run for forks, and doesn't run on a PR that
  changes its own workflow file: the action requires `review.yml` to match `main`, so a PR can't change the reviewer's
  prompt, model or tools. Such PRs need extra care from a human reviewer. _Limit:_ the rules in `AI_REVIEW_RULES.md` and
  `CLAUDE.md` are read from the PR itself, so a PR could weaken them for its own review. I accept this: only people
  with write access get a review, the change is visible in the diff, and the AI review never blocks or approves a
  merge. With more contributors, read both files from `main`.
- **Test account.** A real setup would use a dedicated test account with the minimum role; here it is the account
  Thinkific provided. When the project ends: change the password, revoke tokens, delete secrets or archive the repo.

## AI in the project

- **Claude Code PR review** against the project's rules in `CLAUDE.md` / `AI_REVIEW_RULES.md`; authenticated with a Claude Pro
  subscription token. Set up in the first PR, so every later PR is reviewed. Without the token the job is skipped with
  a notice instead of failing. Its tools are limited to reading the PR and commenting. It is a required check for now:
  it passes when skipped and also when it finds problems, but `main` requires every inline comment to be resolved, so a
  person has to look at each one before merging. If the check itself fails, e.g. on usage limits or an outage, make it
  advisory again. Model: Claude Opus with high effort, set in `review.yml`, because finding subtle
  bugs matters more than speed with this few PRs. It uses more of the subscription's limit; if that gets in the way,
  lower the effort or switch to Sonnet. Each push starts a new review of the whole PR, and it can find new points in
  old code every time. So the first review comments on everything, and later ones only on secrets, bugs and workflow
  security. _Limit:_ a convention or readability problem added by a later commit can be missed; ESLint and the human
  review remain for that.
- **`/review-changes`: the same review before a PR.** A skill that checks local changes against `AI_REVIEW_RULES.md`, so problems
  are found before the PR's own AI review. It runs in a subagent, which sees the code but not the conversation that
  wrote it, so it judges the code with fresh eyes. Read only, and started only by hand. The
  findings are numbered, and a person chooses which ones get fixed.
  Opus with high effort, like the PR review, to catch subtle bugs. To save tokens it reads only `AI_REVIEW_RULES.md` and
  `CLAUDE.md` as background, not the longer docs.
- **An LLM eval checks whether the AI's curricula are on topic**, which UI tests can't judge. A script builds 20
  curricula through the UI and saves them in `evals/outlines.json` ("outline" is the app's internal name); Promptfoo
  then asks Claude Haiku about each one: does every chapter and lesson fit the title and description? Pass or fail,
  with a reason. Building and judging are separate, so the eval needs no browser or login and runs in CI, where
  Cloudflare blocks the login.
  - _Result:_ 18 of 20 pass. "Introduction to SQL" fails because a course on reading data also teaches changing it, and
    "The night sky without a telescope" because it teaches binoculars and long-exposure photography.
  - _Can the judge be trusted?_ Three made-up curricula are wrong on purpose, one of them in a single lesson, and the
    judge must fail them (`not-llm-rubric`). When the judge itself breaks, these checks fail too, so an outage can't look
    like a pass. The first rubric didn't say whether extra topics are allowed, and answers on borderline curricula
    changed between runs. A person decided which curricula should fail, and the rubric now names the reasons to fail and
    the reasons not to. The 5 borderline curricula were then judged 3 times each: 15 of 15 as the person decided.
    Later, on GitHub, the judge let "The night sky without a telescope" pass once (5 of 6 right), because it overlooked
    the lesson on binoculars. So one run is a hint, not a proof: read the reason before trusting a changed answer.
    _Limit:_ the rubric was tuned on these same curricula, so new topics may show new gaps.
  - _Why a plain rubric and not Promptfoo's `answer-relevance`:_ that one needs an embedding model, is made for questions
    and answers, and could miss one wrong lesson in a long curriculum.
  - _Its own npm project in `evals/`:_ Promptfoo installs about 1.1 GB, the tests 94 MB. In one `package.json`, every
    CI job and the Docker image would carry it. The eval also doesn't run in that image: the image is there for the
    browser, and the eval has none. _Alternative:_ npm workspaces – a plain `npm ci` would still install everything.
  - _By hand and not a required check:_ the answer of a model can vary, and it uses the same Claude subscription as the AI
    review (about 100,000 tokens per run). One curriculum at a time, to stay clear of the usage limits.
  - _The report is on GitHub Pages,_ at `/evals/`, only the latest one. The eval and the e2e tests publish to the same
    branch and each publish replaces it, so both jobs wait in one `concurrency` group. The eval job changes only
    `evals/`. The e2e job changes `runs/` and the start page, and never touches `evals/`.
  - _CI checks only its setup:_ `npm ci` and `promptfoo validate` on every PR, so a Dependabot update that doesn't install
    is noticed. _Limit:_ an update that breaks the judge itself shows only in a real run, so start one after updating.
  - _What leaves the machine:_ the curricula go to Claude. Sharing and telemetry are off; Promptfoo still sends one
    "telemetry disabled" message with a random ID and its version, without any project data.
  - _The Claude token in CI:_ only the step that runs the eval gets it, not `npm ci`. The judge has no tools, so a text in a
    curriculum can't make it read the token. I ran the eval with a fake token and found it in no output file. Still, the
    workflow looks for a token in the results before it publishes them, because GitHub hides secrets only in logs.
- **Open about AI use.** Claude Code wrote the code and the docs. I explored the app, chose what to test, made the decisions,
  watched the test runs and reviewed the changes.

## Challenges

- **One course per account on the free plan.** Found during exploration. It turned a parallel suite into a
  sequential one (1 worker); see "Parallel runs and sharding" for the account pool that would lift it.
- **Cloudflare blocks the login in CI.** The first runs on GitHub stopped at a page called "Just a moment...". I made the
  login error name the page it stops on, so the cause is visible at once. I don't try to get around the check: it is the
  app's protection. The fix is an exception from the app's team; until then, full runs come from a local machine.
- **Secrets in public reports.** Traces held cookies, the account's email in several encodings, and my own IP address.
  Each was found by scanning real reports. See "Traces are redacted" and the trade-off below it.
- **Slow cleanup.** Deleting leftover courses through the UI took 112 s per run; the app's own API does it in 25 s.

## Future improvements

- **A pool of test accounts with `currently_used` flags**, to run with several workers and shards (see "Parallel
  runs and sharding"). Each account needs its own login state and its own logout at the end.

- **An eval for pasted curricula:** is the user's own curriculum kept? In the saved curricula, the AI added two chapters to
  both pasted ones. The current eval allows that, because the chapters are on topic. First ask the product team what is
  intended.

- **More Claude Code skills:** `new-test` (adds a test in this project's style) and `triage-failure` (classifies a failed run and
  suggests the next step).

- **Component classes for the app's UI library widgets.** Thinkific is built on its design system (Chalk), so its
  selects, text fields and modals share one structure. A small class per widget that takes a root locator (like
  HtmlElements blocks in Java + Selenium), e.g. `ChalkSelect`, would remove repeated code. Add one only when a
  non-trivial widget is used in two or more places (likely: the Instructor select, the AG Grid course list); for now
  Playwright's role and test-id locators cover every element the tests use.

- **Clean up old images on `ghcr.io`.** Every commit adds three tags (`sha-<commit>`, `-amd64`, `-arm64`). Storage
  is free for public packages, but a scheduled job could delete `sha-` images older than a few weeks.
