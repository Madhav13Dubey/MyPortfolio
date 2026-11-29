import { expect, test } from '@playwright/test';

// Keep tests hermetic: never wait on Google Fonts.
test.beforeEach(({ page }) => page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort()));

test('renders every section without console errors', async ({ page }) => {
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  await expect(page).toHaveTitle(/Madhav Dubey/);
  for (const id of ['home', 'about', 'stack', 'featured', 'projects', 'profiles', 'contact']) {
    await expect(page.locator(`#${id}`)).toBeAttached();
  }
  expect(errors.filter((e) => !/fonts\.(googleapis|gstatic)|ERR_/.test(e))).toEqual([]);
});

test('experience tab shows the Truvis roles', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Experience' }).click();
  await expect(page.getByText('Software Development Engineer I', { exact: true })).toBeVisible();
});

test('phone number is masked and no tel: link exists', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('6006XXXXXX')).toBeAttached();
  await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
});

test('every image loads', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() =>
    document.querySelectorAll('img[loading=lazy]').forEach((i) => (i.loading = 'eager')),
  );
  await page.waitForLoadState('load');
  const broken = await page.$$eval('img', (imgs) =>
    imgs.filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src),
  );
  expect(broken).toEqual([]);
});

test('theme toggle switches and persists', async ({ page }) => {
  await page.goto('/');
  const html = page.locator('html');
  const before = await html.getAttribute('data-theme');
  await page.evaluate(() => document.getElementById('themeBtn').click());
  await expect(html).not.toHaveAttribute('data-theme', before);
  await page.reload();
  await expect(html).not.toHaveAttribute('data-theme', before);
});

test('project viewer loads images only on request and steps through the tour', async ({ page }) => {
  const requested = [];
  page.on('request', (r) => /text2sql|architecture/.test(r.url()) && requested.push(r.url()));
  await page.goto('/');
  await page.waitForLoadState('load');
  expect(requested).toEqual([]);

  await page.locator('[data-viewer="arch"]').evaluate((b) => b.click());
  const dlg = page.locator('#viewer');
  await expect(dlg).toBeVisible();
  await expect(page.locator('#viewerTitle')).toHaveText('System architecture');
  await expect
    .poll(() => page.locator('#viewerImg').evaluate((i) => i.naturalWidth))
    .toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect(dlg).toBeHidden();

  await page.locator('[data-viewer="tour"]').evaluate((b) => b.click());
  await expect(page.locator('#viewerCount')).toHaveText('01 / 12');
  await page.locator('#viewerNext').click();
  await expect(page.locator('#viewerCount')).toHaveText('02 / 12');
  await expect
    .poll(() => page.locator('#viewerImg').evaluate((i) => i.naturalWidth))
    .toBeGreaterThan(0);
});

test('presentation viewer opens on request and the PPT download is named correctly', async ({
  page,
}) => {
  await page.goto('/');
  // The download is offered only inside the presentation viewer.
  await expect(page.locator('a[download]')).toHaveCount(3); // 2 résumé links + the viewer link (hidden until opened)
  await page.locator('[data-viewer="deck"]').evaluate((b) => b.click());
  const link = page.locator('#viewerDownload');
  await expect(link).toHaveAttribute('download', 'Project_Detailed_Overview.pptx');
  const res = await page.request.get(await link.evaluate((a) => a.href));
  expect(res.ok()).toBe(true);
  await expect(page.locator('#viewerCount')).toHaveText('01 / 24');
  await page.locator('#viewerNext').click();
  await expect(page.locator('#viewerCount')).toHaveText('02 / 24');
  await expect
    .poll(() => page.locator('#viewerImg').evaluate((i) => i.naturalWidth))
    .toBeGreaterThan(0);
  await expect(page.locator('#viewerDownload')).toBeVisible();
});

test('hero card flips between the illustration and the photo', async ({ page }) => {
  await page.goto('/');
  const card = page.locator('#flip');
  await expect(card).not.toHaveClass(/is-flipped/);
  await expect(card).toHaveClass(/is-flipped/, { timeout: 5000 }); // flips by itself
  await card.click(); // manual click stops the auto-flipping and flips back
  await expect(card).not.toHaveClass(/is-flipped/);
  await page.waitForTimeout(2500);
  await expect(card).not.toHaveClass(/is-flipped/);
});
