const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const server=http.createServer((req,res)=>{
 let uri=new URL(req.url,'http://localhost').pathname;
 let file=path.resolve('.','.'+uri+(uri.endsWith('/')?'index.html':''));
 if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file)){res.writeHead(404);return res.end();}
 res.setHeader('content-type',({'.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;let browser;
try{
 browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'chrome',headless:true});
 for(const [width,height] of [[390,844],[1366,900]]){
 const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'}); page.setDefaultTimeout(4500);
 const errors=[],blocked=[];
 await page.route('**/*',r=>{if(r.request().url().startsWith(base+'/'))return r.continue();blocked.push(r.request().url());return r.abort();});
 page.on('pageerror',e=>errors.push(String(e))); 
 await page.goto(base+'/');assert(await page.getByText('Construye tu retiro con un PPR Allianz. Aporta desde $2,000 al mes.').count());await page.getByRole('link',{name:'Quiero comenzar a construir mi retiro'}).click();await page.waitForLoadState('load');
 assert.equal(await page.locator('.advisory-step').count(),6);
 assert(await page.locator('.question-title').first().evaluate(el=>el.getBoundingClientRect().top<innerHeight));
 assert(await page.locator('body').evaluate(el=>el.scrollWidth<=innerWidth));
 await page.getByText('Menos de $2,000',{exact:true}).click();
 assert(await page.locator('#options0').isHidden());await page.getByText('Todavía estoy explorando opciones',{exact:true}).click();await page.getByText('Continuar',{exact:true}).first().click();
 await page.locator('[name=first]').fill('Muestra');await page.locator('[name=last]').fill('Prueba');await page.locator('[name=age]').fill('38');
 await page.getByRole('button',{name:'Volver'}).click();assert(await page.getByText('Menos de $2,000',{exact:true}).first().isVisible());await page.getByRole('button',{name:'Continuar'}).click();
 assert.equal(await page.locator('[name=age]').inputValue(),'38');await page.getByRole('button',{name:'Continuar'}).click();await page.locator('[name=phone]').fill('1234567890');assert(!await page.locator('[name=phone]').evaluate(el=>el.checkValidity()));await page.locator('[name=phone]').fill('5523417609');assert(await page.locator('[name=phone]').evaluate(el=>el.checkValidity()));assert.equal(await page.getByRole('progressbar').getAttribute('aria-valuenow'),'5');assert(await page.getByRole('button',{name:'Solicitar mi asesoría gratuita'}).isDisabled());
 await page.goto(base+'/solicitud-enviada/');await page.waitForURL('**/solicitar-asesoria/');
 await page.goto(base+'/?asesoria=1');assert(await page.locator('#projectionLeadDialog').evaluate(el=>el.open));await page.locator('#closeProjectionLead').click();
 await page.goto(base+'/simulador/');await page.evaluate(()=>{document.querySelector('#monthlyContribution').value='2000';document.querySelector('#ageNow').value='35';document.querySelector('#retirementForm').requestSubmit()});await page.waitForFunction(()=>window.ProjectionCalculator?.current()?.from?.amount>0);assert.equal(await page.locator('.advisory-step').count(),0);
 await page.goto(base+'/simulador/?registro=1');assert(await page.locator('#directProjectionDialog').evaluate(el=>el.open));
 assert.deepEqual(errors,[]);assert(!blocked.some(url=>/googletagmanager|google-analytics|googleadservices|hsforms/.test(url)));console.log(width+'px: recorrido, respuestas, validación, simulación, formularios vigentes y bloqueo de confirmación comprobados');await page.close();
 }
}finally{await browser?.close();server.closeAllConnections();server.close();}})().catch(e=>{console.error(e);process.exitCode=1});

