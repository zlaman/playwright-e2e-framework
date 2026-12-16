# Test plan

What the e2e suite tests in Thinkific's AI course creation. Decisions: [DECISIONS.md](DECISIONS.md).

**Scope:** create a course with AI, update it, edit its structure, publish it, delete it. Other products are out.

## Critical user journeys

| Journey                     | Tests                    |
| --------------------------- | ------------------------ |
| **Create a course** (task)  | T1, T2, T3, T4, T11, T14 |
| **Update a course** (task)  | T5, T6, T7, T8, T12, T13 |
| Publish and access a course | T10                      |
| Delete a course             | T9                       |

**AI coverage:** the AI generates **structure** only (chapter and lesson names). No AI option for lesson content or
materials exists on this account, so those can't be tested.

## Constraints

- **1 course per account** (free plan) → tests run one at a time; each starts by deleting any leftover course.
- **AI output varies** → check structure, never the AI's text; compare preview and created course exactly.
- **AI only where AI is tested** → other tests use "Start from scratch".
- **No public API on the free plan** → setup and checks through the UI; only the cleanup uses the app's internal API.
- **Published = public; enrolled courses can't be deleted** → never enroll; always delete a published course.

## Tests

| #   | Test                                               | Course from        | Priority | Smoke |
| --- | -------------------------------------------------- | ------------------ | -------- | ----- |
| T1  | Empty submit in the course creator is rejected     | none               | P1       |       |
| T2  | Create a course with AI from a description         | AI build           | P0       | yes   |
| T3  | Create a course with AI from a pasted curriculum   | AI build           | P1       |       |
| T4  | Rebuild the curriculum                             | AI build ×2        | P2       |       |
| T5  | Rename the course                                  | Start from scratch | P0       |       |
| T6  | Empty course name is rejected                      | Start from scratch | P1       |       |
| T7  | Edit chapters and lessons                          | Start from scratch | P1       |       |
| T8  | Reorder lessons with the keyboard                  | Start from scratch | P1       |       |
| T9  | Delete the course                                  | Start from scratch | P0       |       |
| T10 | Publish the course and access it                   | Start from scratch | P0       | yes   |
| T11 | "Start from scratch" uses the typed title (bug)    | Start from scratch | P2       |       |
| T12 | Text block input has a real accessible name (bug)  | Start from scratch | P2       |       |
| T13 | Deleted lesson leaves the curriculum at once (bug) | Start from scratch | P1       |       |
| T14 | A second course is blocked on the free plan        | Start from scratch | P2       |       |

P0: feature broken without it. P1: important. P2: nice to have. Full suite: every test, ~4–6 min, 4 AI builds.

## Test cases

Tests marked "known bug" (T11, T12, T13) check the expected behaviour and fail until the bug is fixed. Each has a
`known bug` note in the report. Details, screenshots and videos: [BUG_REPORTS.md](BUG_REPORTS.md).

### Create a course

#### T1 – Empty submit is rejected

1. Open the course creator.
2. Click "Build curriculum" with empty fields.

Expect: "Course title is required." and "Curriculum description is required."; both fields invalid.

#### T2 – Create a course with AI from a description

1. Dashboard → "Create" → "Course".
2. Fill a unique title and a description (composting course).
3. Click "Build curriculum"; wait for "Rebuild curriculum" (max 20 s).
4. Click "Create course".
5. Open Products → Courses.

Expect:

- Preview: title as typed, ≥ 1 chapter, each with ≥ 1 lesson; no empty chapter or lesson names.
- Editor: heading "Edit <title>"; curriculum = preview exactly (names and order).
- Course list: course shown as "Draft".
- Report: outline JSON and course URL attached.

#### T3 – Create a course with AI from a pasted curriculum

1. Open the course creator.
2. Fill a unique title; paste a curriculum of 3 chapters and 5 lessons (`Chapter 1: Equipment`, `- Choosing beans`, …).
3. Click "Build curriculum"; wait for "Rebuild curriculum".
4. Click "Create course".

Expect:

- Preview: same rules as T2. Whether the AI keeps the pasted text is not checked here (see "Not covered").
- Editor: curriculum = preview exactly.

#### T4 – Rebuild the curriculum

1. Build a curriculum from a description.
2. Change the title; click "Rebuild curriculum"; wait until ready.

Expect:

- Preview: the new title (it changes only after a rebuild); otherwise the same rules as T2.
- Outline differs from the first one: a user who rebuilds expects something new.

#### T11 – "Start from scratch" uses the typed title (known bug)

1. Open the course creator; fill a unique title.
2. Click "Start from scratch".

Expect: course named as typed. **Fails today:** created as "New course".

#### T14 – A second course is blocked on the free plan

Needs an account on the **Free** plan; the only test that does.

1. Open the Plans page; check the current plan is "Free" (if not, the test fails with a clear message).
2. Create a course ("Start from scratch").
3. Open the course creator; fill a title; click "Start from scratch".
4. Open the course list.

Expect: "Upgrade now to get unlimited courses"; still one course in the list.

### Update a course

#### T5 – Rename the course

1. Create a course ("Start from scratch").
2. Course settings → change "Course Name" → "Save settings".
3. Reload; open the course list.

Expect: "Settings saved."; new name in the editor and in the list.

#### T6 – Empty course name is rejected

1. Create a course ("Start from scratch").
2. Course settings → clear "Course Name" → "Save settings".
3. Reload.

Expect: "Please enter a valid course name"; old name kept.

#### T7 – Edit chapters and lessons

1. Create a course ("Start from scratch").
2. Add, rename and delete a chapter; add, rename and delete a lesson.
3. Open another lesson (avoids the bug in T13); reload.

Expect: curriculum shows exactly the expected chapters and lessons.

#### T8 – Reorder lessons with the keyboard

1. Create a course ("Start from scratch"); add a second lesson.
2. Focus "Reorder lesson: <second>"; press Space, Arrow Up, Space.
3. Reload.

Expect: lessons swapped; order kept after reload.

#### T12 – Text block input has a real accessible name (known bug)

1. Create a course ("Start from scratch"); open the first lesson.
2. Add a Text block.

Expect: input name not empty and not "undefined". **Fails today:** it is "undefined".

#### T13 – Deleted lesson leaves the curriculum at once (known bug)

1. Create a course ("Start from scratch"); add a second lesson.
2. Open it → "Open lesson settings" → "Delete lesson" → confirm.

Expect: the lesson is gone from the curriculum. **Fails today:** it stays listed until a reload, and reloading shows
"Something went wrong" (the editor is still on the deleted lesson). Deleting the chapter of the open lesson, then
reloading, shows the same message.

### Delete a course

#### T9 – Delete the course

1. Create a course ("Start from scratch").
2. Course settings → "Delete course" → confirm.
3. Click "Create a course".

Expect: course list empty; the creator opens (limit freed).

### Publish and access a course

#### T10 – Publish the course and access it

1. Create a course ("Start from scratch"); give it a unique name.
2. Add a Text block with a unique sentence to the first lesson.
3. "Publish" → "Publish now" → "Publish".
4. Open the public link without login.
5. Open "Preview" in the admin.
6. Delete the course; open the public link again.

Expect:

- "Your course is published"; "Publish changes" button shown.
- Public page: course name, curriculum, enroll link (never clicked).
- Preview: the sentence is shown.
- After delete: public page 404.

Cleanup: the delete runs in the fixture teardown, so it happens even if a step fails.

## Test data

- Unique names: prefix + date-time, e.g. `E2E 2026-12-14 14:05:31 - Composting`.
- Last course kept as evidence (`CLEANUP_AFTER_TEST=false`), except published ones.
- Never archive, never enroll.

## Not covered

| Area                      | Why                                                                |
| ------------------------- | ------------------------------------------------------------------ |
| Very long prompts         | No length limit on the page; tests the backend more                |
| Leaving during generation | A build alone never creates a course                               |
| Video, images, quizzes    | Need upload files; leave assets behind                             |
| 25-lesson limit           | Slow to reach; seen once, details not checked                      |
| Enrolling as a learner    | Enrolled course can't be deleted; needs a paid plan                |
| AI text quality           | Job for LLM evals, not UI tests: on topic? pasted curriculum kept? |
| Visual regression         | AI content changes every run                                       |
| Accessibility scans       | Future addition                                                    |
| Parallel runs             | Need a pool of test accounts                                       |

## Risks

- **Bot check at login** (happened: Cloudflare blocks GitHub's machines) → full runs from a local machine.
- **Published course is public during T10** → an enrollment in those seconds would block deletion.
- **Slow AI** → own 20 s timeout, clear failure.
- **UI changes** → locators only in page objects.
- **Free plan changes on December 31** (notice in the app, details not known yet) → may affect the tests.
