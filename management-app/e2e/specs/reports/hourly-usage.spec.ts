import { expect, test } from '@playwright/test';
import { login } from '../../helpers/auth';
import { resetBackendDataFiles, seedClients, seedSamples } from '../../helpers/data-files';

test.describe('Reports - Hourly', () => {
  test.beforeEach(async () => {
    await resetBackendDataFiles();
    await seedClients(seedSamples.clientsWithMixedStatus);
  });

  test('SCN-REP-H-001: renders hourly usage for all users and per user', async ({ page }) => {
    await login(page);

    await page.goto('/usage');

    await expect(page.getByRole('heading', { name: 'Usage', exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: 'All users' })).toContainText('per hour, last 24h');
    await expect(page.getByRole('region', { name: 'Weekly comparison' })).toContainText('This week');
    await expect(page.getByText('No usage data available')).toHaveCount(0);

    const perUser = page.getByRole('region', { name: 'Per user' });
    await expect(perUser.getByLabel('E2E Client Alpha')).toBeChecked();
    await perUser.getByRole('button', { name: 'Hide all' }).click();
    await expect(perUser.getByText('Pick a user to see their usage.')).toBeVisible();
    await perUser.getByLabel('E2E Client Alpha').check();
    await expect(perUser.getByText('Pick a user to see their usage.')).toHaveCount(0);
  });

  test('SCN-REP-H-002: 24 hour total matches mocked metric values', async ({ page }) => {
    await login(page);
    await page.goto('/usage');

    const uploadedTotal = 2676000;
    const downloadedTotal = 5076000;
    const expectedMegabytes = ((uploadedTotal + downloadedTotal) / 1024 ** 2).toFixed(1);

    await expect(page.getByRole('region', { name: 'All users' })).toContainText(`${expectedMegabytes} MB`);
  });
});
