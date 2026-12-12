import { expect, test } from '@playwright/test';
import { login } from '../../helpers/auth';
import { resetBackendDataFiles, seedClients, seedSamples } from '../../helpers/data-files';

test.describe('Reports - 30 Day Usage', () => {
  test.beforeEach(async () => {
    await resetBackendDataFiles();
    await seedClients(seedSamples.clientsWithMixedStatus);
  });

  test('SCN-REP-D-001: shows daily usage for the last 30 days', async ({ page }) => {
    await login(page);

    // Old report links redirect to the combined usage page.
    await page.goto('/reports/piechart');
    await expect(page).toHaveURL(/\/usage$/);

    await page.getByRole('button', { name: 'Daily', exact: true }).click();
    await page.getByRole('button', { name: '30d', exact: true }).click();

    await expect(page.getByRole('region', { name: 'All users' })).toContainText('per day, last 30d');
    await expect(page.getByRole('region', { name: 'Per user' })).toContainText('E2E Client Alpha');
  });

  test('SCN-REP-D-002: user share covers all data whatever range is selected', async ({ page }) => {
    await login(page);
    await page.goto('/usage');

    const share = page.getByRole('region', { name: 'Share by user' });
    await expect(share.getByRole('row', { name: /E2E Client Alpha/ })).toContainText('100.0%');

    const before = await share.innerText();
    await page.getByRole('button', { name: '6h', exact: true }).click();
    await expect(page.getByRole('region', { name: 'All users' })).toContainText('last 6h');
    expect(await share.innerText()).toBe(before);
  });
});
