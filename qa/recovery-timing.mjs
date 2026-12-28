// Measure the first recovery cue separately from collisions or waves.
// Use a fresh browser page per run. Timings are diagnostic, never a CI
// threshold. The page uses the dev build's match and its real HUD.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';

const browser=await chromium.launch({channel:'chrome'});
try{
  for(const direction of [1,-1]){
    const page=await browser.newPage({viewport:{width:1366,height:768}});
    await page.context().setOffline(true);
    await page.goto(new URL('../dist/lab-SR18-Wake-Balance.html',import.meta.url).href);
    await page.click('#sport-1');
    await page.click('#play');
    await page.waitForFunction(()=>window.lab?.match?.phase==='live');
    const timings=await page.evaluate(async direction=>{
      const m=lab.match,p=m.ps[0];
      m.step=()=>{};
      const peaks=[];
      let last=performance.now(),seen=0;
      for(let i=0;i<128;i++){
        await new Promise(resolve=>requestAnimationFrame(resolve));
        const now=performance.now(),phase=i%32,cycle=Math.floor(i/32);
        if(phase===12){
          p.correction=direction;p.bank=-direction*.8;
          m.emit('unsteady',0,p);
        }
        if(phase>12&&phase<20){
          peaks[cycle]=Math.max(peaks[cycle]||0,now-last);
          if(phase===16){
            const badge=document.querySelector('#turbo1 + .leanBadge');
            if(!badge.hidden&&badge.classList.contains('left')===(direction<0))seen++;
          }
        }
        if(phase===22){p.correction=0;p.bank=0;}
        last=now;
      }
      return {seen,worstMsPerCue:peaks.map(ms=>+ms.toFixed(1))};
    },direction);
    assert.equal(timings.seen,4);
    console.log(direction<0?'Left':'Right',timings.worstMsPerCue);
    await page.close();
  }
}finally{await browser.close();}
