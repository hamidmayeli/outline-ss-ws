import { expect, test } from '@playwright/test';
import { login } from '../../helpers/auth';
import {
  readSeededClients,
  resetBackendDataFiles,
  seedClients,
  seedSamples,
} from '../../helpers/data-files';

test.describe('Clients', () => {
  test.beforeEach(async () => {
    await resetBackendDataFiles();
    await seedClients(seedSamples.clientsWithMixedStatus);
  });

  test('SCN-CLIENT-001: shows client list and usage summary', async ({ page }) => {
    await login(page);
    const seededClients = await readSeededClients();

    await expect(page.getByRole('heading', { name: /active clients? on/ })).toBeVisible();
    await expect(page.getByText('used in the last 30 days')).toBeVisible();

    for (const client of seededClients) {
      await expect(page.getByRole('article', { name: client.Name })).toBeVisible();
    }

    const alphaRow = page.getByRole('article', { name: 'E2E Client Alpha' });
    const betaRow = page.getByRole('article', { name: 'E2E Client Beta' });

    await expect(alphaRow.getByText('Active', { exact: true })).toBeVisible();
    await expect(betaRow.getByText('Inactive', { exact: true })).toBeVisible();
  });
});
