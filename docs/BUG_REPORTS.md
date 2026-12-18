# Bug reports

Four problems found in Thinkific's course creator, editor and course list while building this framework. The first three
have a test that checks the expected behaviour, so it fails until the bug is fixed. The fourth has no test on purpose.
The first one may be intended and needs an answer from the product team.

| Bug                                                                             | Severity | Test |
| ------------------------------------------------------------------------------- | -------- | ---- |
| [1. "Start from scratch" ignores the typed course title](#bug-1)                | Low      | T11  |
| [2. Screen readers announce the Text block as "undefined"](#bug-2)              | Medium   | T12  |
| [3. A deleted lesson stays in the curriculum, and a reload fails](#bug-3)       | High     | T13  |
| [4. The only course disappears when archived, and still uses the limit](#bug-4) | High     | –    |

**Environment:** free plan, Chrome for Testing 160 (Playwright 1.66.0) on Linux, 1920 × 1080. Last seen on 2026-12-15:
bugs 1–3 in every full run that day, bug 4 both times I tried it. Other browsers were not checked.

**More evidence:** the [test reports](https://zlaman.github.io/playwright-e2e-framework/runs/) → "Local run" has the
steps, video and trace of each failed test (bugs 1–3).

<a id="bug-1"></a>

## 1. "Start from scratch" ignores the typed course title

**Severity:** Low. It may even be intended (see the question below). Nothing else is lost, and the course is easy to
rename.

**Steps**

1. Courses → create a course.
2. Type a title in "Course title (required)", e.g. "My course".
3. Click "Start from scratch".

**Expected:** the course is named "My course".

**Actual:** the course is named "New course". If it is published like this, its public address is `/courses/new-course`.

**Likely cause:** the page doesn't send the title. The `CreateCourse` request always contains `"name": "New course"`.

**Workaround:** rename the course in "Course settings".

**Question for the product team:** is "Start from scratch" meant to ignore the form? If so, this is not a bug but a
confusing screen: the button is on the same page as a required title field, and nothing says the title won't be used.

| Before: the typed title                                    | After: "New course"                                   |
| ---------------------------------------------------------- | ----------------------------------------------------- |
| ![Course creator with a title](bugs/t11-1-typed-title.png) | ![Editor shows New course](bugs/t11-2-new-course.png) |

https://github.com/user-attachments/assets/22bea136-f73f-4982-bbcd-fb0ece964b90

<a id="bug-2"></a>

## 2. Screen readers announce the Text block as "undefined"

**Severity:** Medium. Sighted users don't notice it, but a screen reader user can't tell what the field is for.

**Steps**

1. Create a course and open a lesson.
2. Click "Text" in the toolbar on the right.
3. Inspect the new text field, or move to it with a screen reader.

**Expected:** the field has a name that describes it, e.g. "Lesson text".

**Actual:** its name is the word "undefined":

```html
<div role="textbox" aria-multiline="true" contenteditable="true" aria-label="undefined" ...></div>
```

This breaks WCAG 2.2, success criterion 4.1.2 "Name, Role, Value" (level A).

**Likely cause:** the code fills `aria-label` from a value that is not set.

**Workaround:** none.

The field ("Some text") looks fine; DevTools shows its label:

![DevTools: the Text block has aria-label="undefined"](bugs/t12-text-block.png)

https://github.com/user-attachments/assets/8cb511b4-1d84-4872-8370-56c2d84a104d

<a id="bug-3"></a>

## 3. A deleted lesson stays in the curriculum, and a reload fails

**Severity:** High. The delete works, but it looks as if it didn't, and reloading the page to check shows an error.

**Steps**

1. Create a course and add a second lesson, e.g. "Second lesson". The editor opens it.
2. Open the lesson settings (gear icon) → "Delete lesson" → "Delete".
3. Look at the curriculum on the left.
4. Reload the page.

**Expected:** the lesson disappears from the curriculum at once, and the editor opens another lesson. The reload works.

**Actual:**

- After step 3 the lesson is still listed and still open, next to "Last saved less than a minute ago".
- After step 4 the lesson is gone, but the message "Something went wrong, please try again later or contact support."
  appears.

Deleting the **chapter** of the open lesson and then reloading shows the same message.

**Likely cause:** the server deletes the lesson (`DeleteLesson` answers without errors), but the page doesn't update its
list and its address still points to the deleted lesson. After the reload it asks for that lesson and gets "Record not
found".

**Workaround:** open another lesson, then reload.

| After the delete: still listed                              | After the reload: error                                    |
| ----------------------------------------------------------- | ---------------------------------------------------------- |
| ![Deleted lesson still listed](bugs/t13-1-still-listed.png) | ![Something went wrong](bugs/t13-2-error-after-reload.png) |

Video of steps 1–4:

https://github.com/user-attachments/assets/be224f18-607f-4cb0-833d-7ee5ea5fd300

<a id="bug-4"></a>

## 4. The only course disappears when archived, and still uses the free plan's limit

**Severity:** High. The course can't be restored as promised, and the user can't create another one. The app offers only a
paid upgrade.

**Steps** (free plan, which allows one course)

1. Create a course and open Products → Courses.
2. Select the course (checkbox on its tile) → "Archive courses" → "Archive".
3. Look for the archived course.
4. Click "Create a course".

**Expected:** the dialog in step 2 says: "Archived courses move from the Courses tab to the Archive tab. [...] You can
unarchive at any time." So there is an "Archive" tab with the course, where it can be restored or deleted.

**Actual:**

- After step 3 there is no "Archive" tab. The page shows "Build impactful and profitable courses", as if the account
  never had a course.
- After step 4 the dialog "More courses at your fingertips" asks to upgrade the plan. On the page "Build a course
  curriculum", "Start from scratch" shows the error "Upgrade now to get unlimited courses". Neither says that an archived
  course uses the limit.

**Likely cause:** the page for an account without courses replaces the whole list, tabs included, and it ignores archived
courses. The plan limit counts them.

**Workaround:** Learner hub → "Continue learning" → "Edit" on the course → "Course settings" → "Delete course". Nothing in
the app points to this.

**Why there is no test:** if a test archives the account's only course and then fails, the cleanup doesn't find the
course, and every test after it is blocked.

| The dialog promises an "Archive" tab                | After: no tabs, no course                               | "Create a course" asks for an upgrade         |
| --------------------------------------------------- | ------------------------------------------------------- | --------------------------------------------- |
| ![Archive course dialog](bugs/archive-1-dialog.png) | ![Page without tabs](bugs/archive-2-no-archive-tab.png) | ![Upgrade dialog](bugs/archive-3-upgrade.png) |

https://github.com/user-attachments/assets/99bd7fb8-a283-4854-8ca4-60f15f6d08b9
