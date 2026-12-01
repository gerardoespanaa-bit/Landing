const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');
const cp = require('node:child_process');
const marker = '<section class="content-section about" id="sobre-mi">';
const previous = cp.execFileSync('git',['show','HEAD:index.html'],{encoding:'utf8'}).replace(/\r\n/g,'\n');
const current = fs.readFileSync('index.html','utf8').replace(/\r\n/g,'\n');
assert.equal(current.slice(current.indexOf(marker)),previous.slice(previous.indexOf(marker)));
const output = path.resolve('..','portada-altura-pantalla');
fs.mkdirSync(output,{recursive:true});
const server = http.createServer((req,res) => {
  const uri = new URL(req.url,'http://localhost').pathname;
  const file = path.resolve('.','.' + uri + (uri.endsWith('/') ? 'index.html' : ''));
  if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file)){res.writeHead(404);return res.end();}
  res.setHeader('content-type',({'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const records=[];
  try {
    for(const [width,height] of [[1280,720],[1366,768],[1440,900],[1920,1080],[2560,1440],[3840,2160],[1024,768],[390,844],[360,640]]){
      const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
      const errors=[];
      page.on('pageerror',e=>errors.push(String(e)));
      await page.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
      await page.goto(base+'/');
      await page.locator('#openMeasurementPreferences').click();
      await page.locator('#measurementDetails [data-consent-action="essential"]').click();
      const geometry=await page.evaluate(()=>{
        const r=s=>document.querySelector(s).getBoundingClientRect();
        return {stripBottom:r('.trust-strip').bottom,stripTop:r('.trust-strip').top,ctaBottom:r('.ppr-main-cta').bottom,aboutTop:r('#sobre-mi').top,videoWidth:r('.video-slot').width,videoHeight:r('.video-slot').height,fontSize:getComputedStyle(document.querySelector('#ppr-title')).fontSize,overflow:document.body.scrollWidth>innerWidth};
      });
      assert(!geometry.overflow);
      if(width>=1000){
        assert(Math.abs(geometry.stripBottom-height)<2,JSON.stringify({width,height,...geometry}));
        assert.equal(geometry.aboutTop,geometry.stripBottom);
        assert(geometry.ctaBottom<geometry.stripTop);
      }
      assert(Math.abs(geometry.videoWidth/geometry.videoHeight-16/9)<.02);
      assert.equal(await page.locator('.trust-items span').count(),3);
      await page.screenshot({path:path.join(output,'inicio-'+width+'x'+height+'.png')});
      await page.getByRole('link',{name:'Quiero comenzar a construir mi retiro',exact:true}).click();
      await page.waitForLoadState('load');
      assert.equal(new URL(page.url()).pathname,'/solicitar-asesoria/');
      assert.deepEqual(errors,[]);
      records.push({width,height,...geometry});
      await page.close();
    }
    fs.writeFileSync(path.join(output,'medidas.json'),JSON.stringify(records,null,2));
    console.log(JSON.stringify(records,null,2));
  }finally{await browser.close();server.closeAllConnections();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
