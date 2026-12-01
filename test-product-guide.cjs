// Focused integration checks for the advisory section; optional prior-site directory.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = __dirname;
const routes = ['solicitar-asesoria/index.html'];
let checks = 0;
function check(value, message) { assert.ok(value, message); checks++; }
function section(html) {
  const start = html.indexOf('<section class="product-overview');
  assert.ok(start >= 0, 'Information section exists');
  const tags = /<\/?section\b[^>]*>/g;
  tags.lastIndex = start;
  let depth = 0, match;
  while ((match = tags.exec(html))) {
    depth += match[0].startsWith('</') ? -1 : 1;
    if (!depth) {
      let end = tags.lastIndex;
      const marker = /^<!-- \/(?:product|advisory)-guide -->/.exec(html.slice(end));
      if (marker) end += marker[0].length;
      return {before: html.slice(0, start), body: html.slice(start, end), after: html.slice(end)};
    }
  }
  throw new Error('Unbalanced information section');
}
const pages = routes.map(route => section(fs.readFileSync(path.join(root, route), 'utf8')));
for (const page of pages) {
  check((page.body.match(/<li class="advisory-step\b/g) || []).length === 6, 'Six moments of the advisory journey');
  check(page.body.includes('<h2 id="productOverviewTitle">¿Cómo se vería tu asesoría?</h2>'), 'The existing section identifier has the requested new title');
  check(page.body.includes('Compartes solo lo que quieras.'), 'Sharing context remains voluntary');
  check(page.body.includes('Si decides contratar,') && page.body.includes('sin obligación de contratar'), 'Later contracting remains optional');
  check(page.body.includes('Las proyecciones son ilustrativas.'), 'Scenarios are identified as illustrative');
  check(!/AMIB|CNSF|CONDUSEF|advisory-trust/.test(page.body), 'Credentials and regulatory details are deferred to the advisory');
  check(page.body.includes('<span>Asesoría Gratis</span>') && !/inicial/i.test(page.body), 'The offer uses exactly the requested short label');
  check((page.body.match(/class="advisory-art [^"]+" aria-hidden="true"/g)||[]).length===6, 'Each step has a decorative illustration with an equivalent text explanation');
  check(!/<script\b|\bonclick\s*=|<iframe\b|<input\b/.test(page.body), 'No additional scripts, forms, tracking or interactive financial inputs');
  check(!/guide-tax|tax151Title|tax93Title|plan-timeline|investment-basket/.test(page.body), 'Previous plan explainer has been replaced completely');
  const ids = [...page.body.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  check(new Set(ids).size === ids.length, 'No duplicate information IDs');
  for (const [, id] of page.body.matchAll(/aria-labelledby="([^"]+)"/g)) check(ids.includes(id), 'Accessible section title exists');
}
const css = fs.readFileSync(path.join(root, 'product-guide.css'), 'utf8');
check(!/@import|url\(/.test(css), 'No added remote dependencies');
check(css.includes('@media(max-width:760px)'), 'Mobile layout is provided');
check(css.includes('@media(prefers-reduced-motion:reduce)'), 'Decorative animation respects reduced-motion preferences');
console.log(checks + ' focused advisory content and change-boundary checks passed.');
