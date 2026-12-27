import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage({viewport:{width:1200,height:750}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.context().setOffline(true);
  await page.goto(pathToFileURL('dist/Rider-Lab.html').href);
  await page.waitForFunction(()=>document.querySelector('#stats').innerText.includes('triangles'));
  const detail={};
  for(const [mode,time] of [['Near',0],['Far',0],['Current',0],['Near',1.25],['Near',2.25],['Near',4.75]]){
    await page.click('[data-mode="'+mode+'"]');
    await page.locator('input').fill(String(time));
    await page.waitForFunction(t=>parseFloat(document.querySelector('output').value)===t,time);
    await page.screenshot({path:'qa/rider-'+mode+time+'.jpg'});
    detail[mode]=parseInt((await page.textContent('#stats')).replaceAll(',',''));
  }
  assert.ok(detail.Far>0 && detail.Far<detail.Near && detail.Current>0);
  await page.click('#run');
  await page.waitForFunction(()=>parseFloat(document.querySelector('output').value)>5);
  await page.click('#run');
  assert.equal(await page.textContent('#run'),'Play');
  assert.deepEqual(errors,[]);
  console.log('Offline preview, level selection, scrubbing and playback passed',detail);
}finally{await browser.close();}
