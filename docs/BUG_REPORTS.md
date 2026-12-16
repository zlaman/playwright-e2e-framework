# Bug reports

Three problems found in Thinkific's course creator and editor while building this framework. Each one has a test that
checks the expected behaviour, so it fails until the bug is fixed. The first one may be intended and needs an answer
from the product team.

| Bug                                                                       | Severity | Test |
| ------------------------------------------------------------------------- | -------- | ---- |
| [1. "Start from scratch" ignores the typed course title](#bug-1)          | Low      | T11  |
| [2. Screen readers announce the Text block as "undefined"](#bug-2)        | Medium   | T12  |
| [3. A deleted lesson stays in the curriculum, and a reload fails](#bug-3) | High     | T13  |

**Environment (all three):** free plan, Chromium 160 (Playwright 1.66.0) on Linux, 1920 × 1080. Last seen on 2026-12-15;
they happened in every full run that day. Other browsers were not checked.

**More evidence:** the [test reports](https://zlaman.github.io/playwright-e2e-framework/runs/) → "Local run" has the
steps, video and trace of each failed test.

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

[Video (10 s)](bugs/t11.webm)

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

The bug is not visible on the screen; this is the field it is about ("Some text"):

![Text block in the editor](bugs/t12-text-block.png)

[Video (17 s)](bugs/t12.webm)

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

[Video of steps 1–3 (17 s)](bugs/t13.webm)
