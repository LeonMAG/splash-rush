// Exercise the game camera and real replay ring with identical input, clocks
// and score conditions. These controlled cuts are independent of FPS tests.
import {chromium} from 'playwright';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const browser=await chromium.launch({channel:'chrome'});
async function run(variant,sport){
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'no-preference'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,200));});
  await page.context().setOffline(true);
  await page.addInitScript(()=>{
    let seed=8148,now=0,tasks=[];
    document.addEventListener('click',e=>{if(e.target.closest('#play'))seed=8148;},true);
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    window.requestAnimationFrame=fn=>tasks.push(fn);
    window.tick=()=>{
      const work=tasks;
      tasks=[];
      now+=1000/30;
      for(const draw of work)draw(now);
    };
    performance.now=()=>now;
  });
  const file='lab'+(variant?'-'+variant:'')+'-Wake.html';
  await page.goto(new URL('../dist/'+file,import.meta.url).href);
  await page.waitForFunction(()=>window.lab!==undefined,null,{polling:50});
  await page.evaluate(id=>{
    document.querySelector('#sport-'+id).click();
    document.querySelector('#play').click();tick();tick();
  },sport);
  await page.waitForFunction(()=>lab.state==='playing',null,{polling:50});
  const result=await page.evaluate(()=>{
    const {view,match:m}=lab,frames={},trace=[];
    const key=(code,down)=>document.body.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true}));
    const snap=label=>{frames[label]=view.renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1];};
    const advance=n=>{
      for(let i=0;i<n;i++){
        tick();
        trace.push([m.time,m.phase,...m.score,...[...m.ps,m.b].flatMap(p=>[p.x,p.y,p.z,p.vx,p.vy,p.vz])]);
      }
    };
    lab.step(.5);snap('intro');
    lab.step(2.6);
    key('KeyW',true);key('ShiftLeft',true);
    advance(14);key('KeyD',true);advance(6);snap('chase');
    key('KeyD',false);key('ShiftLeft',false);key('Space',true);
    advance(2);key('Space',false);advance(8);snap('jump');
    m.local=true;view.draw(m,0,false,false);snap('shared');m.local=false;
    key('KeyW',false);
    Object.assign(m.b,{x:1,y:3,z:-78,vx:0,vy:4,vz:-23});
    Object.assign(m.ps[0],{x:5,z:-76,angle:0,vx:0,vz:-14});
    for(let i=1;i<m.ps.length;i++)Object.assign(m.ps[i],{x:i*9,z:5*i,vx:0,vz:0});
    advance(77);
    const replay=!!view.replay;
    snap('replay');
    view.draw(m,0,false,true);
    const reduced=!!view.replay;
    advance(65);snap('restart');
    return {frames,trace,replay,reduced,players:m.ps.length,phase:m.phase,score:m.score};
  });
  assert.deepEqual(errors,[]);
  assert.equal(result.players,sport===5?4:2);
  assert.deepEqual(result.score,[1,0]);
  assert.ok(result.replay&&!result.reduced);
  assert.equal(result.phase,'count');
  for(const [name,bytes] of Object.entries(result.frames)){
    writeFileSync('qa/match-'+(variant||'original')+'-'+sport+'-'+name+'.jpg',bytes,'base64');
  }
  await page.close();
  return result;
}
try{
  for(const sport of [1,5]){
    const original=await run('',sport);
    for(const variant of ['SR18','SR18-High']){
      const test=await run(variant,sport);
      assert.deepEqual(test.trace,original.trace);
      assert.notEqual(test.frames.chase,original.frames.chase);
      console.log(sport,variant,'identical trajectories, goal, replay, reduced motion and restart');
    }
  }
}finally{await browser.close();}
