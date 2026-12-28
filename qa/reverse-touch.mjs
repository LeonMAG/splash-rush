// Check the standalone trial with touch controls in portrait orientation.
import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  await page.context().setOffline(true);
  await page.addInitScript(()=>localStorage.setItem('splashrush.language','es'));
  await page.goto(pathToFileURL('dist/Splash-Rush-SR18-Wake-Balance.html').href+'?ride=assist&camera=ball');
  await page.tap('#sport-1');
  await page.tap('#play');
  await page.waitForSelector('#brakeTouch');
  await page.waitForFunction(()=>document.querySelector('#callout').hidden);
  await page.tap('#cam');
  await page.waitForSelector('#cam[aria-pressed=false]');
  const cdp=await page.context().newCDPSession(page);
  const press=async(id,pct)=>{
    const {x,y,width,height}=await page.locator('#'+id).boundingBox();
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x+width*.5,y:y+height*pct}]});
    await page.waitForSelector('#turbo1 .skiSpeed span:not([hidden])',{timeout:3500});
    await page.waitForFunction(()=>Number(document.querySelector('#turbo1 .skiSpeed strong').textContent)>9);
    await page.screenshot({path:'qa/arc-touch-'+id+'.jpg'});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await page.waitForSelector('#turbo1 .skiSpeed span[hidden]',{state:'attached'});
    console.log('PASS',id,'reverse, coast, R');
  }
  await press('brakeTouch',.5);
  await page.tap('#cam');
  await press('stick',.87);
  await page.tap('#pause');
  assert.match(await page.textContent('#rideHelp'),/marcha atrás/);
  await page.waitForTimeout(330);
  await page.screenshot({path:'qa/arc-touch-pause.jpg'});
}finally{await browser.close();}
