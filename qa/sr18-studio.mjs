import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome'});
const suffix=process.argv.includes('--sr18-high')?'-High':'';
try{
 const p=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,200));});
 await p.context().setOffline(true);
 await p.goto(pathToFileURL('dist/SR18-Studio'+suffix+'.html').href);
 await p.waitForFunction(()=>parseInt(document.querySelector('#bones').textContent)>0,null,{timeout:5000});
 const snap=async name=>{
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
   await p.screenshot({path:'qa/sr18'+suffix+'-'+name+'.jpg',quality:94});
 };
 for(const [view,t] of [['Hero',0],['Profile',4.1],['Cockpit',2.2],['Chase',1.9]]){
   await p.click('[data-view="'+view+'"]');
   await p.locator('input').fill(String(t));
   await snap(view);
 }
 await p.click('#skeleton');await snap('bones');await p.click('#skeleton');
 await p.click('[data-team="1"]');await p.click('[data-view="Hero"]');await snap('coral');
 const count=async()=>parseInt((await p.textContent('#tris')).replaceAll(',',''));
 const near=await count();
 await p.click('[data-tier="Mid"]');await snap('mid');const mid=await count();
 await p.click('[data-tier="Far"]');await snap('far');const far=await count();
 assert.ok(near>mid&&mid>far&&far>0);
 await p.click('[data-tier="Near"]');
 await p.locator('input').fill('10.5');await snap('fall');
 await p.click('#original');await snap('original');await p.click('#original');
 await p.locator('input').fill('0');await p.setViewportSize({width:390,height:844});await snap('mobile');
 await p.click('#play');await p.waitForFunction(()=>parseFloat(document.querySelector('output').value)>.1);
 await p.click('#play');
 await p.click('#spill');
 await snap('release');
 assert.equal(await p.textContent('#clip'),'Ejection');
 await p.locator('input').fill('10.5');await snap('splash');
 assert.equal(await p.textContent('#clip'),'Splash');
 await p.locator('input').fill('11.1');await snap('swim');
 assert.equal(await p.textContent('#clip'),'Recovery');
 await p.locator('input').fill('2');
 assert.equal(await p.getAttribute('#spill','aria-pressed'),'false');
 console.log({near,mid,far,errors});assert.deepEqual(errors,[]);
}finally{await browser.close();}
