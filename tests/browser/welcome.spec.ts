import { expect, test } from '@playwright/test';

test('welcomes a first visit, then supports replay and keyboard dismissal', async ({
  page,
}) => {
  await page.goto('/');
  const intro = page.getByRole('dialog', {
    name: 'Welcome, Cyber Space by ANMOL!',
  });
  await expect(intro).toBeVisible();
  await expect(intro).toBeHidden({ timeout: 19000 });
  const domain = page.getByLabel('Domain to review');
  await domain.fill('example.org');
  await page.getByRole('button', { name: 'Start review' }).click();
  await expect(page.locator('#review-title')).toContainText('example.org');
  await page.goto('/');
  await expect(intro).toBeHidden();
  await page.getByRole('button', { name: 'Replay intro' }).click();
  await expect(intro).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(intro).toBeHidden();
});
