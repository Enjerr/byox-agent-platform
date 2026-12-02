import { expect, test } from '@playwright/test';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPlatformServer } from '../../src/ui/server.ts';

test('dashboard renders fleet grid and runs agent evals via UI button', async ({ page }) => {
  const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
  const server = await createPlatformServer(repoRoot);
  await new Promise<void>((resolveListen) => server.listen(0, '127.0.0.1', () => resolveListen()));

  try {
    const addr = server.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Invalid ephemeral port');
    }
    await page.goto(`http://127.0.0.1:${addr.port}/`);
    await expect(page.locator('#fleet-grid')).toBeVisible();
    await page.click('#run-eval-btn');
    await expect(page.locator('#evals-chart')).toContainText('Converged: true');
  } finally {
    await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
  }
});
