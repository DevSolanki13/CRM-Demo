import { test, expect } from './fixtures.js';

test('shows minimalistic landing page at / and navigates to simple email/password login', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Every stage verified\. Every reorder on schedule\./i })).toBeVisible();
  await expect(page.locator('aside[aria-label="Main Navigation"]')).toHaveCount(0);

  await page.getByRole('button', { name: 'Sign in to workspace' }).first().click();
  await expect(page.getByRole('heading', { name: /Sign in to ClientDesk/i })).toBeVisible();
  await expect(page.getByLabel('Email')).toBeVisible();
  await expect(page.getByLabel('Password', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Google/i })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Sign up|Create account/i })).toHaveCount(0);

  await page.getByRole('button', { name: /Back to home/i }).click();
  await expect(page.getByRole('heading', { name: /Every stage verified\. Every reorder on schedule\./i })).toBeVisible();
});

test('requires a session cookie for /api/me', async ({ request }) => {
  const response = await request.get('/api/me');
  expect(response.status()).toBe(401);
});
