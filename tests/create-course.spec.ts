import { expect, test } from '../fixtures/test';

test.describe('Create a course', () => {
  test('T1 – empty submit in the course creator is rejected', async ({ courseCreatorPage }) => {
    await courseCreatorPage.goto();
    await courseCreatorPage.buildCurriculum();

    // The error message is the field's accessible description, so it must sit under the right field
    await expect(courseCreatorPage.titleInput).toHaveAccessibleDescription('Course title is required.');
    await expect(courseCreatorPage.descriptionInput).toHaveAccessibleDescription('Curriculum description is required.');
    await expect(courseCreatorPage.titleInput).toHaveAttribute('aria-invalid', 'true');
    await expect(courseCreatorPage.descriptionInput).toHaveAttribute('aria-invalid', 'true');
  });
});
