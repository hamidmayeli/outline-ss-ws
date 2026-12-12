import { expect, test } from '@playwright/test';
import { login } from '../../helpers/auth';
import { readOutlineConfig, readRuntimeFile, resetBackendDataFiles } from '../../helpers/data-files';

test.describe('Clients - CRUD and Outline sync', () => {
  test.beforeEach(async () => {
    await resetBackendDataFiles();
  });

  test('SCN-CLIENT-002: create/edit/delete client and sync outline config file', async ({ page }) => {
    await login(page);

    await page.getByRole('button', { name: 'Add client' }).click();
    await page.getByRole('textbox', { name: 'Client name' }).fill('E2E CRUD Client');
    await page.getByLabel('Data Limit').fill('2GB');
    await page.getByLabel('Expires On').fill('2099-12-31');
    await page.getByRole('button', { name: 'Save' }).click();

    const createdRow = page.getByRole('article', { name: 'E2E CRUD Client' });
    await expect(createdRow).toBeVisible();

    const clientsAfterCreate = JSON.parse(await readRuntimeFile('clients.json')) as Array<{
      Id: string;
      Name: string;
      Secret: string;
      AccessKeyId: number;
      ExpiresOn?: string | null;
    }>;

    const createdClient = clientsAfterCreate.find((client) => client.Name === 'E2E CRUD Client');
    expect(createdClient).toBeDefined();
    expect(createdClient!.ExpiresOn).toContain('2099-12-31');

    await expect.poll(async () => readOutlineConfig()).toContain(`id: ${createdClient!.AccessKeyId}`);
    await expect.poll(async () => readOutlineConfig()).toContain(`secret: ${createdClient!.Secret}`);

    await createdRow.getByRole('button', { name: 'Edit' }).click();
    await page.getByRole('textbox', { name: 'Client name' }).fill('E2E CRUD Client Updated');
    await page.getByLabel('Expires On').fill('2098-12-31');
    await page.getByRole('button', { name: 'Save' }).click();

    const updatedRow = page.getByRole('article', { name: 'E2E CRUD Client Updated' });
    await expect(updatedRow).toBeVisible();
    await expect.poll(async () => readRuntimeFile('clients.json')).toContain('2098-12-31');

    await updatedRow.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('button', { name: 'Delete client' }).click();

    await expect(page.getByRole('article', { name: 'E2E CRUD Client Updated' })).toHaveCount(0);

    await expect.poll(async () => readOutlineConfig()).not.toContain(`secret: ${createdClient!.Secret}`);
  });
});
