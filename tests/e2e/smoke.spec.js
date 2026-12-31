import { expect, test } from '@playwright/test';

test('renders every section without console errors', async ({ page }) => {
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  await expect(page).toHaveTitle(/Madhav Dubey/);
  for (const id of ['home', 'about', 'stack', 'featured', 'projects', 'profiles', 'contact']) {
    await expect(page.locator(`#${id}`)).toBeAttached();
  }
  expect(errors).toEqual([]);
});

test('the fonts come from the site itself', async ({ page }) => {
  const outside = [];
  page.on(
    'request',
    (r) => /^http/.test(r.url()) && !r.url().includes('127.0.0.1') && outside.push(r.url()),
  );
  await page.goto('/');
  const loaded = () =>
    page.evaluate(
      () => document.fonts.check('700 20px Poppins') && document.fonts.check('16px Inter'),
    );
  await expect.poll(loaded).toBe(true);
  expect(outside).toEqual([]);
});

test('phone number is shown, copyable, and not a tel: link', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-copy="+91 6006901010"]')).toBeAttached();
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
  await expect(page.locator('a[download]')).toHaveCount(3); // 2 resume links (nav, hero) + the viewer link (hidden until opened)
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

test('the tools keyboard: projects are chords, typing finds a key, links open the book', async ({
  page,
}) => {
  await page.goto('/');
  const card = page.locator('#keyCard');
  await page.locator('#keys').scrollIntoViewIfNeeded();
  await expect(page.locator('#stack')).toHaveClass(/live/);
  await page.getByRole('button', { name: 'URL Shortener', exact: true }).last().click();
  await expect(card).toContainText('Node.js + Express.js + MongoDB');
  await expect(page.locator('#tools button[aria-pressed="true"]')).toHaveCount(3);

  await page.locator('#keys').evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
  await page.waitForTimeout(150); // typing only counts while the keyboard is on screen
  await page.keyboard.type('postgr');
  await expect(card.getByRole('heading')).toHaveText('PostgreSQL');
  await card.getByRole('button', { name: 'SQLMind' }).click();
  await expect(card.getByRole('link')).toHaveAttribute('href', '#featured');

  await page.getByRole('button', { name: 'Take it apart' }).click();
  await expect(page.locator('.key-layer').first()).toHaveCSS('opacity', '1');
  await page.getByRole('button', { name: 'Put it back' }).click();

  await page.locator('#songs').getByRole('button', { name: 'Gemini Clone' }).click();
  await card.getByRole('link', { name: 'See the project' }).click();
  await expect(page.locator('.book[data-demo="bot"]')).toHaveClass(/open/);
});

test('pressing a key on the 3D keyboard itself', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); // every key is in place at once
  await page.goto('/');
  const canvas = page.locator('#keys canvas');
  await page.locator('#stack').scrollIntoViewIfNeeded();
  await expect(canvas).toBeVisible();
  await canvas.scrollIntoViewIfNeeded();
  await expect(page.locator('#keysRain')).toBeVisible();
  const box = await canvas.boundingBox();
  const heading = page.locator('#keyCard h3');
  // the space bar picks a tool, the paper beside the board puts it back
  await expect
    .poll(async () => {
      await canvas.click({ position: { x: box.width * 0.38, y: box.height * 0.64 } });
      await page.waitForTimeout(250);
      return heading.textContent();
    })
    .not.toBe('Press any key');
  await canvas.click({ position: { x: box.width * 0.6, y: box.height * 0.85 } });
  await expect(heading).toHaveText('Press any key');
});

test('the page does not shift when the tools keyboard loads', async ({ page }) => {
  await page.goto('/');
  const height = () => page.locator('#stack').evaluate((el) => el.offsetHeight);
  const before = await height();
  const loaded = page.waitForResponse(/keyboard-.*\.js/);
  await page.locator('#stack').scrollIntoViewIfNeeded();
  await loaded;
  await page.waitForTimeout(400);
  expect(await height()).toBe(before);
});

test('without 3D the tools are a plain list that still works', async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      return type === 'webgl2' ? null : real.call(this, type, ...rest);
    };
  });
  await page.goto('/');
  await page.locator('#stack').scrollIntoViewIfNeeded();
  await expect(page.locator('#tools li')).toHaveCount(20);
  await expect(page.locator('#keys canvas')).toBeHidden();
  await page.locator('#tools').getByRole('button', { name: 'React' }).click();
  await expect(page.locator('#keyCard')).toContainText('ChatXplore');
});

test('header shows the MD monogram and working social links', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.nav .logo')).toHaveText('MD');
  await expect(page.locator('.nav .logo')).toHaveAttribute('aria-label', 'Madhav Dubey, home');
  const social = page.locator('.social a');
  await expect(social).toHaveCount(4);
  await expect(social.nth(0)).toHaveAttribute('href', 'https://leetcode.com/u/Madhavdubey13/');
  await expect(social.nth(1)).toHaveAttribute('href', 'https://github.com/Madhav13Dubey');
  await expect(social.nth(2)).toHaveAttribute('href', /linkedin\.com\/in\/madhav-dubey/);
  await expect(social.nth(3)).toHaveAttribute('href', 'mailto:madhavdubey139@gmail.com');
});

test('selected work tour loads its screens only when near and steps with the controls', async ({
  page,
}) => {
  const shots = [];
  page.on('request', (r) => /text2sql\/\d\d-/.test(r.url()) && shots.push(r.url()));
  await page.goto('/');
  await page.waitForLoadState('load');
  expect(shots).toEqual([]); // nothing requested at the top of the page

  const tour = page.locator('#tour');
  await tour.scrollIntoViewIfNeeded();
  await expect(tour.locator('.tour-count')).toHaveText('01 / 12');
  await expect
    .poll(() =>
      tour
        .locator('.tour-slide img')
        .first()
        .evaluate((i) => i.naturalWidth),
    )
    .toBeGreaterThan(10);

  await tour.getByRole('button', { name: /Show screen 2/ }).click();
  await expect(tour.locator('.tour-count')).toHaveText('02 / 12');
  await expect(tour.locator('.tour-title')).toHaveText('Connect your database');
  await tour.getByRole('button', { name: /Show screen 1:/ }).click();
  await expect(tour.locator('.tour-count')).toHaveText('01 / 12');
});

test('the tour has no play, pause or arrow buttons and the query types itself out', async ({
  page,
}) => {
  await page.goto('/');
  const tour = page.locator('#tour');
  await expect(
    tour.getByRole('button', { name: /pause|play|next screen|previous screen/i }),
  ).toHaveCount(0);
  await tour.scrollIntoViewIfNeeded();
  await tour.getByRole('button', { name: /Show screen 10:/ }).click();
  const typed = tour.locator('.tour-slide').nth(9).locator('.tour-type span').first();
  await expect(typed).toHaveText('SELECT COUNT(*) FROM bcbs.asset_master;', { timeout: 9000 });
});

test('hero and contact have the network canvas on a phone as well', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('#home .net-canvas')).toBeAttached();
  await expect(page.locator('#contact .net-canvas')).toBeAttached();
  // it fits the screen: no sideways scrolling
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
});

test('the resume link serves a real PDF (no 404)', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('a.resume').getAttribute('href');
  const res = await request.get(`/${href}`);
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('pdf');
});

test.describe('the resume buttons', () => {
  test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem('welcomed', '1')));

  test('only the clicked one counts to 100, prints the page and saves the file', async ({
    page,
  }) => {
    await page.goto('/');
    const hero = page.locator('.cta a[download]');
    const menu = page.locator('a.resume');
    for (const [button, other] of [
      [hero, menu],
      [menu, hero],
    ]) {
      const width = (await button.boundingBox()).width;
      const file = page.waitForEvent('download');
      await button.click();
      await expect(button.locator('.dl')).toBeVisible();
      await expect(other.locator('.dl')).toHaveCount(0);
      await expect(page.locator('canvas.paper')).toBeAttached();
      const numbers = await button.evaluate(async (el) => {
        const seen = [];
        while (seen.at(-1) !== 100) {
          await new Promise(requestAnimationFrame);
          seen.push(parseInt(el.querySelector('.dl b').textContent, 10));
        }
        return seen;
      });
      expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
      expect((await file).suggestedFilename()).toBe('Madhav_Resume.pdf');
      await expect(page.locator('#resumeStatus')).toHaveText('Resume downloaded.');
      await expect(button.locator('.dl')).toHaveCount(0, { timeout: 15000 });
      await expect(page.locator('canvas.paper')).toHaveCount(0);
      expect((await button.boundingBox()).width).toBe(width);
    }
  });

  test('the file is still saved when the progress cannot be read', async ({ page }) => {
    await page.addInitScript(() => (window.fetch = () => Promise.reject(new Error('blocked'))));
    await page.goto('/');
    const file = page.waitForEvent('download');
    await page.locator('.cta a[download]').click();
    expect((await file).suggestedFilename()).toBe('Madhav_Resume.pdf');
    await expect(page.locator('.dl')).toHaveCount(0);
  });

  test('reduced motion shows the number without the paper', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const file = page.waitForEvent('download');
    await page.locator('.cta a[download]').press('Enter');
    await file;
    await expect(page.locator('.dl-done')).toContainText('Downloaded');
    await expect(page.locator('canvas.paper')).toHaveCount(0);
  });
});

test('the welcome curtain opens on a click, then stays away for the visit', async ({ page }) => {
  await page.goto('/');
  const curtain = page.locator('#splash');
  await expect(curtain).toBeVisible();
  await curtain.click();
  await expect(curtain).toHaveCount(0);
  await expect(page.locator('html')).toHaveClass(/welcomed/);
  await page.reload();
  await expect(curtain).toBeHidden();
});

test('reduced motion skips the welcome curtain', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('#splash')).toBeHidden();
});

test('activity graphs read out a day and switch year', async ({ page }) => {
  await page.goto('/');
  const gitlab = page.locator('#gitlab');
  await expect(gitlab.locator('.act-grid i')).toHaveCount(366);
  await expect(gitlab.locator('.act-say')).toHaveText('20 to 29 activities on 27 Oct 2026');

  const leetcode = page.locator('#leetcode');
  const say = leetcode.locator('.act-say');
  await expect(say).toHaveText('38 submissions on 29 Aug 2025');
  await leetcode.locator('.act-grid').press('ArrowDown');
  await expect(say).toContainText('on 30 Aug 2025');
  await leetcode.getByRole('button', { name: '2024' }).click();
  await expect(say).toHaveText('29 submissions on 19 Dec 2024');
  await expect(leetcode.locator('.act-stats b').first()).toHaveText('839');
});

test('a project book opens on a working demo and closes the last one', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('welcomed', '1'));
  await page.goto('/');
  const shelf = page.locator('#shelf');
  const spine = (name) => shelf.getByRole('button', { name, exact: true });
  await expect(shelf.locator('.book.open h3')).toHaveText('ChatXplore');
  await expect(shelf.locator('.demo > *')).not.toHaveCount(0);

  await spine('URL Shortener').click();
  await expect(shelf.locator('.book.open')).toHaveCount(1);
  const shorten = shelf.getByRole('button', { name: 'Shorten', exact: true });
  for (let i = 0; i < 5; i++) await shorten.click();
  await expect(shelf.locator('.link-out')).toHaveText(/^shrink\.ify\/[\w-]{6}$/);
  await shorten.click();
  await expect(shelf.locator('.link-out')).toContainText('Too many requests');

  await spine('Currency Converter').press('Enter');
  await expect(shelf.locator('#book-money .spread')).toBeFocused();
  await expect(shelf.locator('.money-out')).toHaveText('₹8,300.00');
  await shelf.getByRole('button', { name: 'Swap currencies' }).click();
  await expect(shelf.locator('.money-out')).toHaveText('$1.20');
  await expect(shorten).toBeHidden();
});

test('on a phone the project books open one by one without closing each other', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => sessionStorage.setItem('welcomed', '1'));
  await page.goto('/');
  const shelf = page.locator('#shelf');
  await shelf.getByRole('button', { name: 'Gemini Clone' }).click();
  await expect(shelf.locator('.book.open')).toHaveCount(2);
  await expect(shelf.locator('.bot-msg').last()).toContainText('Two slow days beat one long one.');
  await shelf.getByRole('button', { name: 'Gemini Clone' }).click();
  await expect(shelf.locator('#book-bot')).toBeHidden();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
});

test('a visitor can merge the pull request and say hello', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('welcomed', '1'));
  await page.goto('/');
  const pr = page.locator('#pr');
  await expect(pr.locator('.pr-dot')).toHaveCount(5);
  await pr.locator('.pr-dot').nth(3).focus();
  await expect(pr.locator('.pr-commits .on')).toContainText('Build SQLMind');
  await pr.getByRole('button', { name: /speak up quickly/ }).click();
  await expect(pr.locator('mark.on')).toHaveText('I’ll speak up quickly when I’m stuck,');

  await pr.getByLabel('Your name (optional)').fill('<b>Priya</b>');
  await pr.getByRole('button', { name: 'Approve and merge' }).click();
  await expect(pr.getByRole('status')).toContainText('<b>Priya</b>, you have a new teammate');
  await pr.getByRole('button', { name: 'Undo merge' }).click();
  await expect(pr).not.toHaveClass(/merged/);

  await pr.getByLabel('Your name (optional)').fill('Priya');
  await page.keyboard.press('Enter');
  const hello = pr.getByRole('link', { name: 'Say hello to Madhav' });
  await expect(hello).toBeFocused();
  await page.locator('#form [name=Name]').fill('Priya S');
  await hello.click();
  await expect(page.locator('#contact')).toBeInViewport();
  await expect(page.locator('#form [name=Name]')).toHaveValue('Priya S'); // kept as typed
  await expect(page.locator('#form [name=Message]')).toHaveValue(/^Hi Madhav, it's Priya\. I just/);
});

test('the letter is signed once it is in view', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('welcomed', '1'));
  await page.goto('/');
  const signature = page.getByRole('img', { name: 'Signature of Madhav Dubey' });
  const unwritten = signature.locator('[data-mask][mask]');
  await expect(unwritten).toHaveCount(11);
  await signature.scrollIntoViewIfNeeded();
  await expect(signature.locator('.sig-pen')).toHaveClass(/on/);
  await expect(unwritten).toHaveCount(0, { timeout: 9000 });
  await expect(signature.locator('.sig-pen')).not.toHaveClass(/on/);
});

test('reduced motion shows the signature already written', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('#signature [data-mask]')).toHaveCount(11);
  await expect(page.locator('#signature [data-mask][mask]')).toHaveCount(0);
});

test.describe('the contact card', () => {
  test.use({ timezoneId: 'Europe/London' });
  const fillIn = async (form) => {
    await form.getByLabel('Message').fill('Can we talk about SQLMind?');
    await form.getByLabel('From').fill('Priya Sharma');
    await form.getByLabel('Reply to').fill('priya@example.com');
  };
  test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem('welcomed', '1')));

  test('says what is missing, then flies across the globe once it is sent', async ({ page }) => {
    let posted = '';
    await page.route(/api\.web3forms\.com/, (route) => {
      posted = route.request().postData();
      return route.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, body: '{}' });
    });
    await page.goto('/');
    const form = page.locator('#form');
    await form.scrollIntoViewIfNeeded();
    await expect(page.locator('#clock')).toContainText(/h 30 min behind me\.$/);
    await expect(page.locator('.globe-tag').first()).toHaveText('You, in United Kingdom');
    await page.getByLabel('Pretend I am in').selectOption('India');
    await expect(page.locator('#clock')).toContainText('We share the same clock.');
    await page.getByLabel('State', { exact: true }).selectOption('Punjab');
    await expect(page.locator('.globe-tag').first()).toHaveText('You, in Punjab');
    await expect(page.locator('#distance')).toHaveText(/^1,\d00 km to fly\.$/);

    const post = form.getByRole('button', { name: 'Post it' });
    await post.click();
    await expect(page.locator('#msg')).toHaveText('Write a line or two first.');
    await expect(form.getByLabel('Message')).toBeFocused();

    await fillIn(form);
    await expect(form.locator('#stamp')).toHaveAttribute('data-topic', 'hi');
    await form.getByRole('radio', { name: 'A project' }).check();
    await expect(form.locator('#stamp')).toHaveAttribute('data-topic', 'project');
    await post.click();
    await expect(page.locator('#sent')).toContainText('Thank you, Priya.', { timeout: 15000 });
    await expect(page.locator('#sent')).toContainText('flew from Punjab, India to me in Pune');
    expect(posted).toContain('Can we talk about SQLMind?');
    expect(posted).toContain('Portfolio: A project from Priya Sharma');
    expect(posted).toContain('name="access_key"');

    await page.getByRole('button', { name: 'Write another' }).click();
    await expect(form.getByLabel('Message')).toHaveValue('');
  });

  test('keeps what was written when sending fails', async ({ page }) => {
    await page.route(/api\.web3forms\.com/, (route) => route.abort());
    await page.goto('/');
    const form = page.locator('#form');
    await fillIn(form);
    await form.getByRole('button', { name: 'Post it' }).click();
    await expect(page.locator('#msg')).toContainText('didn’t go through');
    await expect(form.getByLabel('Message')).toHaveValue('Can we talk about SQLMind?');
  });
});

test('the contact details fit a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  for (const part of ['.contact-list', '#form']) {
    const { x, width } = await page.locator(`#contact ${part}`).boundingBox();
    expect(x + width).toBeLessThanOrEqual(320);
  }
});

test('the liquid drop runs to the clicked link and the bar stays on screen', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('welcomed', '1'));
  await page.goto('/');
  const link = page.locator('#links a', { hasText: 'Projects' });
  await link.click();
  await expect(page.locator('#links a.active')).toHaveText('Projects');
  await expect(page.locator('#bar')).toBeInViewport({ ratio: 1 }); // it stays while scrolling
  const gap = async () => {
    const [a, b] = [await link.boundingBox(), await page.locator('.drop path').boundingBox()];
    return Math.abs(a.x - b.x) + Math.abs(a.width - b.width);
  };
  await expect.poll(gap).toBeLessThan(1);
  await page.waitForTimeout(1800); // and it stays there, though the bar folds under the mouse
  expect(await gap()).toBeLessThan(1);
  await expect(page.locator('.message')).toHaveCSS('opacity', '0'); // small screens only
});

test('the phone menu opens, jumps to a section and closes', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => sessionStorage.setItem('welcomed', '1'));
  await page.goto('/');
  const menu = page.locator('#menu');
  await expect(menu).toBeHidden();
  await page.locator('#menuBtn').click();
  await expect(menu.locator('.social a').first()).toBeVisible();
  await menu.getByRole('link', { name: 'Stack' }).click();
  await expect(menu).toBeHidden();
  await expect(page.locator('.message')).toHaveCSS('opacity', '1');
  await expect(page.locator('.message b')).toHaveText('Stack');
  await expect(page.locator('.here')).toHaveText('Stack');
  await expect(page.locator('.message')).toHaveCSS('opacity', '0');
  await page.locator('#menuBtn').click();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
});

test.describe('the About film', () => {
  const goTo = (page, name) => page.locator('.film-marks').getByRole('button', { name }).click();

  test('tells its chapters, counts the grades and runs the first heading', async ({ page }) => {
    await page.goto('/');
    await page.locator('#about').evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
    await expect(page.locator('.chapter.on h3')).toContainText('I come from');
    const soon = { timeout: 15000 }; // test machines draw the film without a graphics card
    await expect(page.locator('.ending.now')).toContainText('mountains begin.', soon);
    await expect(page.locator('.ending.now')).toContainText('meet cultures.', soon);

    await goTo(page, 'Education');
    const facts = page.locator('.chapter.on .fact');
    await expect(facts).toHaveCount(3, soon);
    await expect(facts.first()).toHaveClass(/now/);
    await expect(facts.locator('em')).toHaveText(['CGPA 8.51', '97.6%', '98%']);
    await expect(page.locator('.film-marks [aria-current]')).toHaveText('Education');

    await expect(page.locator('.film-marks button').last()).toHaveText('Experience');
    await goTo(page, 'Experience'); // the story ends here
    await expect(page.locator('.chapter.on h3')).toContainText('Now I build', soon);
  });

  test('a link past the film still lands on its section', async ({ page }) => {
    await page.goto('/#projects');
    await expect(page.locator('#about')).toHaveClass(/live/);
    const top = () => page.locator('#projects').evaluate((el) => el.getBoundingClientRect().top);
    await expect.poll(async () => Math.abs(await top())).toBeLessThan(120);
  });

  test('is a plain page to read with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('#about')).not.toHaveClass(/live/);
    await expect(page.locator('.film-points')).toBeHidden();
    await expect(page.locator('#about .chapter h3:visible')).toHaveCount(6);
    for (const text of ['CGPA 8.51', 'Software Development Engineer Intern', 'Fast Learner'])
      await expect(page.locator('.chapters').getByText(text)).toBeVisible();
  });
});
