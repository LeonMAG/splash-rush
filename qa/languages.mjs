import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {languages} from '../src/i18n.js';

const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({locale:'es-ES',viewport:{width:1280,height:720}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(6000);
  await page.goto(process.argv[2]||pathToFileURL('dist/Splash-Rush.html').href);
  const click=id=>page.locator('#'+id).click();
  assert.equal(await page.locator('html').getAttribute('lang'),'en');
  assert.equal(await page.textContent('#playName'),'Play');
  await click('mapNext');
  const map=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('splashrush.v1')).map);
  const selected=await map();
  const labels=new Set();
  for(const code of [...Object.keys(languages).slice(1),'en']){
    await click('prefs');
    await click('opt-lang');
    assert.equal(await page.locator('.languages button').count(),10);
    await click('lang-'+code);
    await page.waitForFunction(c=>document.documentElement.lang===c&&document.querySelectorAll('.sport-card').length===6,code);
    assert.equal(await map(),selected);
    await click('prefs');
    labels.add(await page.textContent('#opt-lang'));
    assert.ok((await page.textContent('#opt-lang')).includes(languages[code]));
    if(code==='ar')assert.equal(await page.locator('#body').evaluate(el=>getComputedStyle(el).direction),'rtl');
    await click('ok');
    await click('guide');
    assert.doesNotMatch(await page.textContent('#body'),/undefined|\$\{/);
    await click('ok');
    console.log(code,await page.textContent('#mapName'),await page.textContent('#playName'));
  }
  assert.equal(labels.size,10);
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
