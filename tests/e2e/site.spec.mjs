/**
 * End-to-end checks in a real browser.
 *
 *  - Every page loads at 390 / 834 / 1440, light and dark, with no errors, no failed
 *    requests, no sideways scrolling, the right background, and every image decoded.
 *  - The landing page's wind fields get a size, also with reduced motion.
 *  - Store buttons: one in the top bar, ordered by platform, all pointing at the App Store.
 *  - Google Analytics loads only after the visitor allows it, and stops when they change their mind.
 *  - Footer and back links move between the pages; the privacy PDF is served.
 */
import { test, expect } from '@playwright/test';

const WIDTHS = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'tablet', width: 834, height: 1194 },
  { name: 'desktop', width: 1440, height: 900 }
];

const PAGES = [
  { path: './', heading: 'Sideshore' },
  { path: './privacy/', heading: 'Sideshore Privacy Policy' },
  { path: './support/', heading: 'Help with Sideshore' },
  { path: './spots/', heading: 'Where is it windy?' },
  { path: './spots/hood-river/', heading: 'Hood River wind guide' },
  { path: './spots/galveston/', heading: 'Galveston wind guide' },
  { path: './spots/corpus-christi/', heading: 'Corpus Christi wind guide' },
  { path: './spots/maui/', heading: 'Maui north shore wind guide' }
];

/** Body background from the --paper / --bg tokens. */
const BACKGROUND = { light: 'rgb(242, 242, 240)', dark: 'rgb(18, 18, 18)' };

const APP_STORE = 'https://apps.apple.com/app/sideshore/id6820650870';

/** Collects page errors, console errors and failed requests while a test runs. */
const watchForProblems = (page) => {
  const problems = [];
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
  page.on('console', (message) => { if (message.type() === 'error') { problems.push(`console: ${message.text()}`); } });
  page.on('response', (response) => { if (response.status() >= 400) { problems.push(`${response.status()} ${response.url()}`); } });
  page.on('requestfailed', (request) => problems.push(`failed: ${request.url()}`));
  return problems;
};

/** Scrolls through the page so lazy images load, then returns to the top. */
const scrollThrough = async (page) => {
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 30));
    }
    window.scrollTo(0, 0);
  });
};

const overflowX = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

for (const target of PAGES) {
  for (const size of WIDTHS) {
    for (const colorScheme of ['light', 'dark']) {
      test(`${target.path} renders cleanly · ${size.name} ${size.width} · ${colorScheme}`, async ({ page }) => {
        await page.emulateMedia({ colorScheme });
        await page.setViewportSize({ width: size.width, height: size.height });
        const problems = watchForProblems(page);

        await page.goto(target.path);
        await scrollThrough(page);
        await page.waitForLoadState('networkidle');

        expect(problems).toEqual([]);
        expect(await overflowX(page)).toBeLessThanOrEqual(0);
        await expect(page.locator('h1')).toHaveText(target.heading);

        const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
        expect(background).toBe(BACKGROUND[colorScheme]);

        // Every displayed image actually decodes. Lazy images load only near the viewport,
        // so bring each one into view and wait for it. (Phones hide the second iPhone shot.)
        const images = page.locator('img:visible');
        const count = await images.count();
        for (let index = 0; index < count; index += 1) {
          const image = images.nth(index);
          await image.scrollIntoViewIfNeeded();
          await expect
            .poll(() => image.evaluate((element) => element.complete && element.naturalWidth > 0), {
              message: `image ${await image.getAttribute('src')} should load`
            })
            .toBe(true);
        }
      });
    }
  }
}

for (const reducedMotion of ['no-preference', 'reduce']) {
  test(`wind fields get a size · reduced motion ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    const problems = watchForProblems(page);
    await page.goto('./');

    const fields = page.locator('canvas[data-field]');
    await expect(fields).toHaveCount(2);
    for (let index = 0; index < 2; index += 1) {
      const field = fields.nth(index);
      await field.scrollIntoViewIfNeeded();
      await expect.poll(() => field.evaluate((canvas) => canvas.width * canvas.height)).toBeGreaterThan(0);
    }
    expect(problems).toEqual([]);
  });
}

test('store buttons: one in the top bar, ordered by platform, all on the App Store', async ({ page, browserName }) => {
  await page.goto('./');

  await expect(page.locator('.top [data-store]')).toHaveCount(1);
  for (const href of await page.locator('a[data-store]').evaluateAll((links) => links.map((link) => link.href))) {
    expect(href.startsWith(APP_STORE)).toBe(true);
  }

  // Desktop Safari's user agent is a Mac; Playwright's Chromium on Linux CI is "other".
  const hero = page.locator('.hero [data-store]');
  if (browserName === 'webkit') {
    await expect(page.locator('html')).toHaveAttribute('data-platform', 'mac');
    await expect(hero.first()).toHaveAttribute('data-store', 'mac');
    await expect(page.locator('.top [data-store]')).toHaveAttribute('data-store', 'mac');
  } else {
    await expect(hero.first()).toHaveAttribute('data-store', 'ios');
  }
});

test('footer and back links move between the pages', async ({ page }) => {
  await page.goto('./');
  await page.locator('footer a[href="privacy/"]').click();
  await expect(page).toHaveURL(/\/privacy\/$/);
  await expect(page.locator('h1')).toHaveText('Sideshore Privacy Policy');

  await page.locator('a.back').click();
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/);

  await page.locator('footer a[href="support/"]').click();
  await expect(page).toHaveURL(/\/support\/$/);
  await expect(page.locator('h1')).toHaveText('Help with Sideshore');

  await page.locator('a[href="../privacy/"]').click();
  await expect(page).toHaveURL(/\/privacy\/$/);
});

test('spot guides are linked from the landing page and from each other', async ({ page }) => {
  await page.goto('./');
  await page.locator('footer a[href="spots/"]').click();
  await expect(page.locator('h1')).toHaveText('Where is it windy?');

  await page.locator('main a[href="maui/"]').click();
  await expect(page).toHaveURL(/\/spots\/maui\/$/);
  await expect(page.locator('.months tbody tr')).toHaveCount(12);

  await page.locator('main a[href="../galveston/"]').click();
  await expect(page.locator('h1')).toHaveText('Galveston wind guide');
});

test('the privacy policy PDF is served', async ({ request }) => {
  const response = await request.get('./privacy/Sideshore-Privacy-Policy.pdf');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('application/pdf');
  expect((await response.body()).subarray(0, 5).toString()).toBe('%PDF-');
});

test('/privacy and /privacy/index.html redirect to /privacy/', async ({ request }) => {
  for (const path of ['./privacy', './privacy/index.html']) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(307);
    expect(response.headers().location, path).toBe('/privacy/');
  }
});

test.describe('analytics choice', () => {
  /** Answers Google's tag with an empty script, so tests never send real visits. */
  const stubGoogle = async (page) => {
    const requests = [];
    await page.route(/googletagmanager\.com|google-analytics\.com/, (route) => {
      requests.push(route.request().url());
      return route.fulfill({ contentType: 'text/javascript', body: '' });
    });
    return requests;
  };
  const banner = (page) => page.getByRole('region', { name: 'Website analytics' });
  const events = (page) => page.evaluate(() => (window.dataLayer || []).map((entry) => Array.from(entry)));

  test('nothing loads before a choice, or after No thanks', async ({ page }) => {
    const requests = await stubGoogle(page);
    await page.goto('./');
    await expect(banner(page)).toBeVisible();
    await banner(page).getByRole('button', { name: 'No thanks' }).click();
    await expect(banner(page)).toHaveCount(0);

    await page.goto('./support/');
    await page.waitForLoadState('networkidle');
    await expect(banner(page)).toHaveCount(0);
    expect(requests).toEqual([]);
    expect(await page.context().cookies()).toEqual([]);
  });

  test('Allow loads the tag, is remembered, and counts App Store clicks', async ({ page }) => {
    const requests = await stubGoogle(page);
    await page.goto('./');
    await banner(page).getByRole('button', { name: 'Allow' }).click();
    await expect.poll(() => requests.length).toBe(1);

    await page.reload();
    await expect.poll(() => requests.length).toBe(2);
    await expect(banner(page)).toHaveCount(0);

    await page.evaluate(() => document.addEventListener('click', (event) => event.preventDefault()));
    await page.locator('.hero [data-store="ios"]').click();
    expect(await events(page)).toContainEqual(['event', 'app_store_click', { store: 'ios', placement: 'hero' }]);
  });

  test('changing to No thanks deletes the cookies and disables the tag', async ({ page }) => {
    await stubGoogle(page);
    await page.goto('./privacy/');
    await banner(page).getByRole('button', { name: 'Allow' }).click();
    await page.evaluate(() => { document.cookie = '_ga=GA1.1.1; path=/'; document.cookie = '_ga_TEST=1; path=/'; });

    await page.locator('#website ~ ul [data-analytics-choices]').click();
    await banner(page).getByRole('button', { name: 'No thanks' }).click();
    expect(await page.context().cookies()).toEqual([]);
    expect(await page.evaluate(() => Object.keys(window).filter((key) => key.startsWith('ga-disable-') && window[key]).length)).toBe(1);
  });
});
