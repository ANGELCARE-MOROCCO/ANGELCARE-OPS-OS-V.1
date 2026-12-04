const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), os = require('node:os');
require('./preview.cjs');
const { chromium } = require(process.env.KIDFLIX_QA_PLAYWRIGHT || 'playwright');
const origin = 'http://127.0.0.1:' + (process.env.KIDFLIX_HOME_QA_PORT || 4326);
const evidence = process.env.KIDFLIX_HOME_QA_EVIDENCE || fs.mkdtempSync(path.join(os.tmpdir(), 'kidflix-home-evidence-'));
fs.mkdirSync(evidence, { recursive: true });
let browser, server, active, checks = 0;
const errors = [];
const check = async (name, fn) => { await fn(); checks++; console.log('PASS ' + name); };
(async () => {
  server = await globalThis.__kidflixHomeQAReady;
  browser = await chromium.launch({ headless: true, ...(process.env.KIDFLIX_QA_CHROME ? { executablePath: process.env.KIDFLIX_QA_CHROME } : {}), args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] });
  for (const locale of ['fr', 'en', 'ar']) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
    const page = active = await context.newPage(); page.on('pageerror', error => errors.push(locale + ': ' + error.message));
    await page.goto(origin + '/kidflix/' + locale, { waitUntil: 'networkidle' });
    await page.locator('[data-home-merchandising="r2"]').waitFor();
    await check(locale + ' exposes every native category without any published library', async () => {
      assert.equal(await page.locator('[data-home-merchandising] h1').count(), 1);
      assert.equal(await page.locator('[data-kf-native-world]').count(), 16);
      assert.equal(await page.locator('[data-home-native-family]').count(), 16);
      assert.equal(await page.locator('[data-kf-prepared-family][data-published="false"]').count(), 16);
      assert.equal(await page.locator('[data-home-merchandising] [data-kidflix-card-360]').count(), 0);
      assert.equal(await page.locator('[data-planned-topic]').count(), 48);
      assert.equal(await page.locator('[data-home-audiences="quick"] article').count(), 6);
      assert.equal(await page.locator('[data-home-audiences="detailed"] article').count(), 6);
      assert.equal(await page.locator('[data-home-promotion]').count(), 6);
      assert.equal(await page.locator('[data-home-merchandising]').getAttribute('dir'), locale === 'ar' ? 'rtl' : 'ltr');
      const links = await page.locator('[data-planned-topic]').evaluateAll(els => els.map(a => a.getAttribute('href')));
      assert.ok(links.every(h => h.startsWith('/kidflix/' + locale + '/explore/') && h.includes('?q=')), JSON.stringify(links));
      const slots = await page.evaluate(() => window.__homeQA.slots.filter(s => s.id.startsWith('home.broad.r2.')).map(s => s.id));
      assert.equal(slots.length, 24);
    });
    await check(locale + ' remains dense and has no page overflow at desktop and small mobile sizes', async () => {
      for (const width of [1440, 390, 320]) {
        await page.setViewportSize({ width, height: 844 }); await page.waitForTimeout(80);
        const size = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: innerWidth }));
        assert.ok(size.scroll <= size.width + 1, JSON.stringify(size));
      }
    });
    await page.setViewportSize({ width: 1440, height: 1100 });
    await page.screenshot({ path: path.join(evidence, locale + '-empty-desktop-top.png') });
    if (locale === 'fr') await page.screenshot({ path: path.join(evidence, 'fr-empty-desktop-full.png'), fullPage: true });
    await page.goto(origin + '/kidflix/' + locale + '?future=1', { waitUntil: 'networkidle' });
    await check(locale + ' automatically fills all 16 prepared rails with native future-publication fixtures', async () => {
      assert.equal(await page.locator('[data-home-native-family]').count(), 16);
      assert.equal(await page.locator('[data-kf-prepared-family][data-published="true"]').count(), 16);
      assert.equal(await page.locator('[data-planned-topic]').count(), 0);
      assert.equal(await page.locator('[data-home-merchandising] [data-kidflix-card-360]').count(), 32);
      const card = page.locator('[data-home-merchandising] [data-kidflix-card-360]').first();
      assert.ok((await card.boundingBox()).width <= 149);
      assert.equal(await card.locator('[data-card360-actions] > *').count(), 3);
      assert.ok((await card.locator('[data-card360-explore]').getAttribute('href')).startsWith('/kidflix/' + locale + '/experience/'));
      const rails = await page.locator('[data-home-merchandising] [data-kf-discovery-track]').evaluateAll(rails => rails.map(r => [...r.querySelectorAll('[data-resource-key]')].map(c => c.dataset.resourceKey)));
      assert.ok(rails.every(keys => keys.length <= 20 && new Set(keys).size === keys.length));
      assert.ok((await page.locator('[data-kf-discovery-track]').evaluateAll(rails => rails.map(r => r.dir))).every(dir => dir === 'ltr'));
    });
    await check(locale + ' retains the native bookmark and preview controls', async () => {
      const card = page.locator('[data-home-merchandising] [data-kidflix-card-360]').first();
      const bookmark = card.locator('[data-card360-bookmark]');
      await bookmark.click(); assert.equal(await bookmark.getAttribute('aria-pressed'), 'true');
      await card.locator('[data-card360-actions] button').first().click(); await page.locator('[role="dialog"]').waitFor();
      await page.keyboard.press('Escape'); await page.locator('[role="dialog"]').waitFor({ state: 'detached' });
    });
    await page.screenshot({ path: path.join(evidence, locale + '-future-desktop-top.png') });
    if (locale === 'fr') await page.screenshot({ path: path.join(evidence, 'fr-future-desktop-full.png'), fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(80);
    await check(locale + ' preserves small native card anatomy on mobile', async () => {
      assert.ok((await page.locator('[data-home-merchandising] [data-kidflix-card-360]').first().boundingBox()).width <= 137);
      const size = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: innerWidth }));
      assert.ok(size.scroll <= size.width + 1, JSON.stringify(size));
    });
    await page.screenshot({ path: path.join(evidence, locale + '-future-mobile.png') });
    await context.close();
  }
  const page = active = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on('pageerror', error => errors.push('motion: ' + error.message));
  await page.goto(origin + '/kidflix/fr?future=1&stress=1', { waitUntil: 'networkidle' });
  const rail = page.locator('#home-family-visual-cards [data-kf-discovery-track]');
  await check('a large shelf contains exactly 20 unique native cards', async () => assert.equal(await rail.locator('[data-kidflix-card-360]').count(), 20));
  await rail.scrollIntoViewIfNeeded(); await page.mouse.move(0, 0);
  await check('overflow auto-scrolls slowly from right to left', async () => {
    await page.waitForTimeout(3300); const before = await rail.evaluate(el => el.scrollLeft);
    await page.waitForTimeout(900); const after = await rail.evaluate(el => el.scrollLeft);
    assert.ok(after > before + 5 && after - before < 35, JSON.stringify({ before, after }));
  });
  await check('hover pauses motion and leaving resumes after the idle delay', async () => {
    await rail.hover(); const before = await rail.evaluate(el => el.scrollLeft);
    await page.waitForTimeout(400); assert.ok(Math.abs(await rail.evaluate(el => el.scrollLeft) - before) < 2);
    await page.mouse.move(0, 0); await page.waitForTimeout(3300);
    assert.ok(await rail.evaluate(el => el.scrollLeft) > before + 2);
  });
  await check('reduced motion freezes the same rail', async () => {
    await page.emulateMedia({ reducedMotion: 'reduce' }); await page.waitForTimeout(50); const before = await rail.evaluate(el => el.scrollLeft);
    await page.waitForTimeout(400); assert.ok(Math.abs(await rail.evaluate(el => el.scrollLeft) - before) < 2);
  });
  await page.goto(origin + '/kidflix/fr?future=1&hidden=visual-cards', { waitUntil: 'networkidle' });
  await check('operator-hidden native families remain hidden throughout the page', async () => {
    assert.equal(await page.locator('[data-home-native-family]').count(), 15);
    assert.equal(await page.locator('[data-kf-native-world]').count(), 15);
    assert.equal(await page.locator('[data-home-merchandising] [data-card-family="visual-cards"]').count(), 0);
  });
  await page.goto(origin + '/__qa/studio', { waitUntil: 'networkidle' });
  const frame = page.frameLocator('iframe');
  await frame.locator('[data-imagery-slot="home.broad.r2.family.tools"]').waitFor();
  await check('Imagery Studio lists all 24 placements and replaces an actual showcase via its existing preview channel', async () => {
    const slots = await frame.locator('body').evaluate(() => window.__homeQA.slots.map(s => s.id));
    assert.equal(slots.filter(id => id.startsWith('home.broad.r2.')).length, 24);
    assert.ok(slots.includes('home.opening.hero'));
    await page.evaluate(() => {
      const w = document.querySelector('iframe').contentWindow, p = w.__homeQA.placement();
      p.mode = 'single'; p.autoplay = false;
      p.images = [{ id: 'qa-image', assetId: '', mobileAssetId: '', src: '/kidflix/home-merchandising-r1/fruits.webp', mobile: '', enabled: true, alt: 'QA native imagery replacement', focal: { x: 50, y: 50 }, mobileFocal: { x: 50, y: 50 }, fit: 'cover', zoom: 1, mobileZoom: 1, duration: 2000 }];
      w.postMessage({ type: 'kidflix-imagery-preview', page: 'home', config: { version: 1, slots: { 'home.broad.r2.family.tools': p } }, shared: { version: 1, slots: {} }, editing: true }, location.origin);
    });
    await frame.locator('[data-imagery-slot="home.broad.r2.family.tools"] img[alt="QA native imagery replacement"]').waitFor();
  });
  await check('no component runtime errors', async () => assert.deepEqual(errors, []));
  fs.writeFileSync(path.join(evidence, 'browser-results.json'), JSON.stringify({ checksPassed: checks, errors, scope: 'Real homepage, shell, cards, rails and imagery preview; empty catalogue plus clearly isolated simulated future publications. No production catalogue writes, build or publication.' }, null, 2));
  console.log('BROWSER_CHECKS=' + checks + ' EVIDENCE=' + evidence);
})().catch(async error => {
  console.error(error);
  if (active) await active.screenshot({ path: path.join(evidence, 'failure.png'), fullPage: true }).catch(() => {});
  process.exitCode = 1;
}).finally(async () => { if (browser) await browser.close(); if (server) server.close(); });
