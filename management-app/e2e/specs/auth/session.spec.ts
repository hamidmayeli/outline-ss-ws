import { expect, test } from '@playwright/test';
import { login } from '../../helpers/auth';
import { resetBackendDataFiles } from '../../helpers/data-files';

test.describe('Session', () => {
  test.beforeEach(async () => {
    await resetBackendDataFiles();
  });

  test('reload sends the stored token on the first request', async ({ page }) => {
    await login(page);
    const statuses: number[] = [];
    page.on('response', (response) => {
      if (response.url().includes('/api/v1/')) statuses.push(response.status());
    });

    await page.reload();

    await expect(page.getByRole('heading', { name: /active clients? on/ })).toBeVisible();
    expect(statuses).not.toContain(401);
  });

  test('logging out revokes the refresh token', async ({ page, context }) => {
    await login(page);
    const refreshCookie = (await context.cookies()).find(({ name }) => name === 'refreshToken');
    expect(refreshCookie).toBeDefined();

    const revoked = page.waitForResponse((response) => response.request().method() === 'DELETE');
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page).toHaveURL(/\/login$/);
    expect((await revoked).status()).toBe(204);

    // Replay the old cookie, as someone who had copied it would.
    const response = await context.request.get('/api/v1/auth/refreshToken', {
      headers: { Cookie: `refreshToken=${refreshCookie!.value}` },
    });
    expect(response.status()).toBe(401);
  });
});
