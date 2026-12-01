const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const cp = require('node:child_process');
const assert = require('node:assert/strict');
const output = path.resolve('..', 'revision-composicion');
fs.mkdirSync(output, {recursive: true});
const server = http.createServer((req, res) => {
  let uri = new URL(req.url, 'http://localhost').pathname;
  const before = uri.startsWith('/before/');
  if (before) uri = uri.slice(7);
  const file = path.resolve('.', '.' + uri + (uri.endsWith('/') ? 'index.html' : ''));
  if (!file.startsWith(process.cwd() + path.sep) || !fs.existsSync(file)) {res.writeHead(404); return res.end();}
  res.setHeader('content-type', ({'.js':'text/javascript', '.css':'text/css', '.html':'text/html; charset=utf-8', '.svg':'image/svg+xml'})[path.extname(file)] || 'application/octet-stream');
  if (before) {
    try {return res.end(cp.execFileSync('git', ['show', 'HEAD:' + path.relative('.', file).replaceAll('\\', '/')], {maxBuffer: 8e6}));}
    catch {res.writeHead(404); return res.end();}
  }
  fs.createReadStream(file).pipe(res);
});
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({channel:'chrome', headless:true});
  const records = [];
  try {
    for (const [width, height] of [[1366,768], [1440,900], [1280,720], [390,844], [360,640]]) {
      const page = await browser.newPage({viewport:{width,height}});
      const errors = [];
      page.on('pageerror', error => errors.push(String(error)));
      await page.route('**/*', route => route.request().url().startsWith(base + '/') ? route.continue() : route.abort());
      await page.goto(base + '/');
      await page.screenshot({path: path.join(output, 'inicio-' + width + '.png')});
      if(width >= 1000) {
        await page.locator('#openMeasurementPreferences').click();
        await page.locator('#measurementDetails [data-consent-action="essential"]').click();
        await page.screenshot({path:path.join(output,'inicio-sin-aviso-' + width + '.png')});
      }
      const hero = await page.locator('.ppr-hero').evaluate(el => ({bottom:el.getBoundingClientRect().bottom, width:innerWidth, height:innerHeight}));
      if (width >= 1000) assert(hero.bottom <= height, JSON.stringify(hero));
      assert.equal(await page.locator('#sobre-mi').count(), 1);
      assert.equal(await page.locator('#servicios').count(), 1);
      await page.getByRole('link', {name:'Quiero comenzar a construir mi retiro', exact:true}).click();
      await page.waitForLoadState('load');
      const geometry = await page.evaluate(() => {
        const rect = selector => document.querySelector(selector).getBoundingClientRect();
        return {header:rect('header').height, headerCenter:rect('header').width / 2, logoCenter:rect('header img').x + rect('header img').width / 2, questionTop:rect('.question-title').top, optionsBottom:rect('#options0').bottom, cardBottom:rect('.card').bottom, overflow:document.body.scrollWidth > innerWidth};
      });
      assert.equal(await page.locator('header a').count(), 1);
      console.log(width, geometry);
      assert(Math.abs(geometry.logoCenter - geometry.headerCenter) < 1);
      assert(geometry.questionTop < height);
      if (width >= 1000) assert(geometry.cardBottom <= height);
      assert(!geometry.overflow);
      await page.screenshot({path:path.join(output, 'cuestionario-' + width + '.png')});
      await page.getByText('Menos de $2,000', {exact:true}).click();
      await page.waitForTimeout(220);
      assert(await page.locator('#options0').isHidden());
      assert(await page.locator('#options1').isVisible());
      await page.getByText('Todavía estoy explorando opciones', {exact:true}).click();
      await page.waitForTimeout(220);
      await page.getByRole('button', {name:'Continuar',exact:true}).click();
      await page.locator('[name=first]').fill('Prueba');
      await page.locator('[name=last]').fill('Diseño');
      await page.locator('[name=age]').fill('38');
      await page.getByRole('button', {name:'Volver'}).click();
      assert(await page.locator('.question-title').first().innerText().then(s => s.includes('Menos de $2,000')));
      await page.getByRole('button', {name:'Continuar',exact:true}).click();
      assert.equal(await page.locator('[name=age]').inputValue(),'38');
      await page.getByRole('button', {name:'Continuar',exact:true}).click();
      await page.locator('[name=phone]').fill('5523417609');
      await page.waitForTimeout(350);
      assert.equal(await page.getByRole('progressbar').getAttribute('aria-valuenow'),'5');
      assert.equal(await page.getByRole('progressbar').evaluate(el => Math.round(el.firstElementChild.getBoundingClientRect().width / el.getBoundingClientRect().width * 100)),100);
      assert(await page.getByRole('button',{name:'Solicitar mi asesoría gratuita'}).isDisabled());
      await page.goto(base+'/solicitud-enviada/');
      await page.waitForURL('**/solicitar-asesoria/');
      // Render the protected design only inside this isolated browser test.
      await page.route(base+'/solicitud-enviada/', route => route.fulfill({contentType:'text/html', body:fs.readFileSync('solicitud-enviada/index.html','utf8').replace('lang="es-MX" hidden','lang="es-MX"').replace(/<script>[\s\S]*?<\/script>/,'')}));
      await page.goto(base+'/solicitud-enviada/');
      await page.screenshot({path:path.join(output,'confirmacion-diseno-' + width + '.png')});
      assert.equal(await page.getByRole('link',{name:/WhatsApp/}).count(),0);
      assert.equal(await page.locator('main li').count(),3);
      assert.deepEqual(errors,[]);
      records.push({width,height,hero,questionnaire:geometry});
      await page.close();
    }
    fs.writeFileSync(path.join(output,'medidas.json'),JSON.stringify(records,null,2));
    console.log(JSON.stringify(records));
  } finally {await browser.close();server.closeAllConnections();server.close();}
})().catch(error => {console.error(error);process.exitCode=1;});
