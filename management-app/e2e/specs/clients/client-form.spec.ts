import { expect, test } from '@playwright/test';
import { login } from '../../helpers/auth';
import { resetBackendDataFiles, seedClients, seedSamples } from '../../helpers/data-files';

const EXISTING_CLIENT = 'E2E Client Alpha';

test.describe('Client form', () => {
  test.beforeEach(async ({ page }) => {
    await resetBackendDataFiles();
    await seedClients(seedSamples.clientsWithMixedStatus);
    await login(page);
  });

  test('shows why the server rejected the client', async ({ page }) => {
    await page.getByRole('button', { name: 'Add client' }).click();
    await page.getByLabel('Client name').fill(EXISTING_CLIENT);
    await page.getByRole('button', { name: 'Save' }).click();

    await expect(page.getByRole('alert')).toHaveText('The client could not be saved: Client name already exists');
  });

  test('returns focus to the button that opened it', async ({ page }) => {
    const opener = page.getByRole('button', { name: `Edit ${EXISTING_CLIENT}` });
    await opener.click();
    await expect(page.getByLabel('Client name')).toBeFocused();

    await page.keyboard.press('Escape');

    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(opener).toBeFocused();
  });

  test('stays open while a save is in flight', async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route('**/api/v1/clients', async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      await held;
      await route.fulfill({ status: 500 });
    });

    await page.getByRole('button', { name: 'Add client' }).click();
    await page.getByLabel('Client name').fill('Never saved');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('button', { name: 'Saving…' })).toBeVisible();

    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await page.mouse.click(5, 5);
    await expect(page.getByRole('dialog')).toBeVisible();

    release();
    await expect(page.getByRole('alert')).toContainText('server error');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
  });
});
