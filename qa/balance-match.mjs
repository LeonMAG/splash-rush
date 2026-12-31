// Fixed 30 Hz display and 120 Hz match. One synthetic standard pad drives
// the game through the real input path. No gameplay hooks in the release.
import {chromium} from 'playwright';
import {crestDistance} from '../src/swell.js';
import assert from 'node:assert/strict';

const browser=await chromium.launch({channel:'chrome'});
async function crossing(correct){
  const page=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'no-preference'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,200));});
  await page.context().setOffline(true);
  await page.addInitScript(()=>{
    let now=0,tasks=[],seed=358;
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    window.requestAnimationFrame=fn=>tasks.push(fn);
    window.tick=()=>{
      const work=tasks;tasks=[];now+=1000/30;
      for(const draw of work)draw(now);
    };
    performance.now=()=>now;
    window.axes=[0,0,0,0];
    const pad={id:'GameSir Nova Lite (simulated)',index:0,connected:true,mapping:'standard',
      axes,buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    window.buttons=pad.buttons;
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
  });
  const file='lab-SR18-Wake-Balance.html';
  await page.goto(new URL('../dist/'+file+'?pad=switch&ride=map',import.meta.url).href);
  await page.waitForFunction(()=>window.lab!==undefined,null,{polling:50});
  await page.evaluate(()=>{
    document.querySelector('#mapChoice').click();
    document.querySelector('#map-storm').click();
    document.querySelector('#sport-1').click();
    document.querySelector('#play').click();tick();tick();
  });
  await page.waitForFunction(()=>lab.state==='playing',null,{polling:50});
  await page.evaluate(z=>{
    const m=lab.match;lab.step(3.1);
    m.time=6;m.drops=[];m.breakerGrace=0;
    Object.assign(m.ps[0],{x:0,z,vx:-21.5,vz:0,angle:Math.PI/2,turn:0,
      bank:0,bankRate:0,crest:undefined,lastWater:undefined,waterSpeed:0});
    Object.assign(m.ps[1],{x:40,z:-70});
    Object.assign(m.b,{x:-20,z:z-10,y:1.18});
    window.log=[];
    const send=m.emit;
    m.emit=(...args)=>{if(args[1]===0)log.push(args[0]);send(...args);};
    axes[0]=-1;axes[3]=-1;
  },6-crestDistance(0,0,6));
  const trace=[];
  for(let i=0;i<88;i++){
    const sample=await page.evaluate(correct=>{
      const p=lab.match.ps[0];
      const lean=correct&&(Math.abs(p.bankRate)>1||Math.abs(p.bank)>.2)?-Math.sign(p.bank+p.bankRate*.17):0;
      buttons[6].pressed=lean<0;buttons[7].pressed=lean>0;
      tick();
      const badge=document.querySelector('#turbo1 + .leanBadge');
      return [p.bank,p.lean,p.y,p.out,p.x,p.z,p.safe,p.correction,
        !badge.hidden&&badge.classList.contains('saved'),badge.hidden||badge.lastChild.getBoundingClientRect().width===0?0:badge.classList.contains('left')?-1:1,badge.firstChild.textContent];
    },correct);
    trace.push(sample);
    const label=(correct?{19:'save',30:'flight',45:'landing'}:{15:'risk',27:'ejection',43:'splash',85:'respawn'})[i];
    if(label)await page.screenshot({path:'qa/balance-'+label+'.jpg',quality:94});
  }
  const events=await page.evaluate(()=>log);
    const peak=Math.max(...trace.map(row=>Math.abs(row[0])))*180/Math.PI;
    console.log({correct,peak,events,last:trace.at(-1)});
    assert.deepEqual(errors,[]);
    assert.ok(events.includes('unsteady'));
    assert.equal(events.includes('righted'),correct);
    assert.equal(trace.some(row=>row[8]),correct);
    if(correct){
      assert.ok(trace.some(row=>row[1]>.8));
      assert.ok(peak<55&&trace.every(row=>!row[3]));
      assert.ok(trace.some(row=>row[2]>2));
    }else{
      assert.ok(trace.some(row=>row[2]>0&&row[7]===1&&row[9]===1&&row[10]==='ZR'));
      assert.ok(peak>=62&&events.includes('capsize')&&events.includes('respawn'));
      assert.ok(trace.at(-1)[6]>0&&trace.at(-1)[5]>70);
    }
    await page.close();
    return trace;
}
try{
  const a=await crossing(false),b=await crossing(true);
  for(let i=0;i<14;i++)assert.deepEqual(a[i].slice(4,6),b[i].slice(4,6));
}finally{await browser.close();}
