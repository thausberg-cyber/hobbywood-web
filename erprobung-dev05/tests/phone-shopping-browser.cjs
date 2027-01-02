const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const { chromium, webkit } = require('playwright');

const root = path.resolve(__dirname, '..');
const server = http.createServer(async (request, response) => {
  try {
    const file = path.resolve(root, '.' + new URL(request.url, 'http://localhost').pathname);
    if (!file.startsWith(root + path.sep)) throw Error('Invalid path');
    const mime = { '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript', '.js': 'text/javascript', '.png': 'image/png' };
    const contents = await fs.readFile(file);
    response.setHeader('content-type', mime[path.extname(file)] || 'application/octet-stream');
    response.end(contents);
  } catch {
    response.writeHead(404).end();
  }
});

async function run() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const engine = process.env.BROWSER === 'webkit' ? webkit : chromium;
  const browser = await engine.launch({
    executablePath: engine === chromium ? process.env.CHROMIUM_EXECUTABLE || undefined : undefined
  });
  const errors = [];
  const origin = 'http://127.0.0.1:' + server.address().port;
  const open = async options => {
    const page = await browser.newPage(options);
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const url = route.request().url();
      if (url.startsWith(origin + '/')) return route.continue();
      if (url.endsWith('/__auth_probe')) return route.fulfill({
        status: 200, json: {}, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
      });
      return route.abort();
    });
    await page.goto(origin + '/index.html');
    await signIn(page);
    return page;
  };
  const signIn = async page => {
    const gate = page.locator('#secureGate');
    if (await gate.isVisible()) {
      await page.locator('#secureCode').fill('local-test');
      await page.locator('#secureSubmit').click();
    }
    await gate.waitFor({ state: 'hidden' });
  };

  try {
    const phone = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await phone.locator('#phoneHome.active').waitFor();
    await phone.locator('#openPhoneShopping').click();
    await phone.getByText('Sobald du ein Projekt', { exact: false }).waitFor();
    await phone.evaluate(async () => {
      await dbPutProject({
        id: 'cabinet-phone', title: 'Referenzschrank', dimensions: { width: 600, height: 850 },
        reconstruction: { materials: [{ item: 'Eiche', quantity: '2 Stück', spec: '19 mm' }] },
        purchasedParts: [{ item: 'Topfbänder', quantity: '2 Stück', product: '71B3550' }]
      });
      await dbPutProject({
        id: 'shelf-phone', title: 'Leiterregal', purchasedParts: [{ item: 'Stahlseil', quantity: '1 Stück' }]
      });
    });
    await phone.locator('#backToPhoneHome').click();
    await phone.locator('#openPhoneStock').click();
    await phone.locator('#phoneProject').selectOption('cabinet-phone');
    await phone.getByLabel('Eiche', { exact: true }).selectOption('have');
    await phone.getByLabel('Topfbänder', { exact: true }).selectOption('buy');
    await phone.waitForFunction(() => !document.querySelector('#phoneProject').disabled);
    await phone.locator('#backToPhoneHome').click();
    await phone.locator('#openPhoneShopping').click();
    const bought = phone.getByRole('checkbox', { name: 'Topfbänder – gekauft' });
    await bought.check();
    await phone.waitForFunction(() => !document.querySelector('#phoneProject').disabled);
    assert.equal(await phone.locator('#phoneMaterialsList').getByText('Eiche').count(), 0);
    await phone.reload();
    await signIn(phone);
    await phone.locator('#openPhoneShopping').click();
    await bought.waitFor();
    assert.equal(await bought.isChecked(), true);
    await bought.uncheck();
    await phone.waitForFunction(() => !document.querySelector('#phoneProject').disabled);
    await phone.locator('#phoneProject').selectOption('shelf-phone');
    await phone.getByRole('button', { name: 'Stahlseil zum Einkauf hinzufügen' }).click();
    await phone.getByRole('checkbox', { name: 'Stahlseil – gekauft' }).waitFor();
    await phone.locator('#phoneProject').selectOption('cabinet-phone');
    await bought.waitFor();
    assert.equal(await bought.isChecked(), false);
    assert.deepEqual(await phone.evaluate(async () => (await dbGetProjects()).find(project => project.id === 'cabinet-phone').dimensions),
      { width: 600, height: 850 });
    await phone.setViewportSize({ width: 844, height: 390 });
    await phone.locator('#phoneMaterials.active').waitFor();
    await phone.setViewportSize({ width: 390, height: 844 });
    await phone.locator('#backToPhoneHome').click();
    await phone.locator('#openPhoneWorkshop').click();
    await phone.locator('#start.active').waitFor();
    await phone.reload();
    await signIn(phone);
    await phone.locator('#start.active').waitFor();
    await phone.locator('#openPhoneHome').click();
    await phone.locator('#phoneHome.active').waitFor();

    for (const options of [
      { viewport: { width: 768, height: 1024 }, isMobile: true, hasTouch: true },
      { viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true },
      { viewport: { width: 1440, height: 900 } }
    ]) {
      const page = await open(options);
      await page.locator('#start.active').waitFor();
      await page.locator('#startConstruction').click();
      await page.locator('#constructionStart.active').waitFor();
      await page.locator('#navProjects').click();
      await page.locator('#projects.active').waitFor();
      await page.locator('#navStart').click();
      await page.locator('#start.active').waitFor();
      await page.close();
    }
    assert.deepEqual(errors, []);
    console.log('Handy: Bestand, Einkauf, Wiederöffnen, Projektwechsel und Rotation. Werkstatt: Tablet und Desktop.');
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => server.close());
