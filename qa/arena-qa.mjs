import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1366,height:768},deviceScaleFactor:1});
const errors=[];
page.on('pageerror',err=>errors.push(err.message));
page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,480));});
await page.context().setOffline(true);
await page.addInitScript(()=>{
  let todo=[],now=0;
  window.requestAnimationFrame=fn=>todo.push(fn);
  window.tick=(s=1/30)=>{now+=s*1000;const work=todo;todo=[];work.forEach(fn=>fn(now));};
  performance.now=()=>now;
  let seed=754895;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  window.keys=new Set();
  window.control=(codes)=>{
    for(const k of keys)if(!codes.includes(k))document.body.dispatchEvent(new KeyboardEvent('keyup',{bubbles:true,code:k}));
    for(const k of codes)if(!keys.has(k))document.body.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,code:k}));
    keys=new Set(codes);
  };
  window.advance=(secs,cmds=[])=>{control(cmds);for(let n=0;n<Math.round(secs*30);n++)tick(1/30);};
});
const snap=async label=>{await page.screenshot({path:'qa/v3-'+label+'.jpg',type:'jpeg',quality:92,timeout:14000})};
try{
  await page.goto(new URL('../dist/laboratorio.html',import.meta.url).href);
  await page.evaluate(()=>document.fonts.ready);
  await page.addStyleTag({content:'*, *::before,*::after{animation:none!important;transition:none!important}'});
  const run=fn=>page.evaluate(fn);
  await run(()=>{for(const id of ['mapChoice','map-classic'])document.getElementById(id).click();});
  const start=async local=>{
    await page.evaluate(local=>{
      const click=id=>document.getElementById(id).click();control([]);
      if(lab.state==='playing'){click('pause');click('exit');}
      click('sport-5');click(local?'local':'cpu');click('play');tick();tick();
    },local);
    await page.waitForFunction(()=>lab.state==='playing',null,{polling:50,timeout:10000});
    assert.deepEqual(await run(()=>[lab.match.map,lab.match.open,lab.match.premier]),['classic',false,true]);
    await run(()=>lab.step(3.2));
  };
  await start(false);
  await run(()=>advance(.29,['KeyW','ShiftLeft','Space']));
  await snap('jump');
  await run(()=>{advance(.066,['KeyW','ShiftLeft']);advance(.235,['KeyD','KeyW','Space','ShiftLeft']);});
  await snap('flip');
  await run(()=>{control([]);lab.step(1.35);});
  await run(()=>{
    const m=lab.match;
    for(const p of m.ps){p.x=15;p.z=20-p.id*8;}
    Object.assign(m.b,{x:-3,z:-16,y:2,vx:4,vz:-23,vy:6});
    m.botClock=3;m.botInputs=m.ps.map(()=>({x:0,z:0,boost:false,jump:false}));
    lab.step(1.32);
  });
  const result=async(phase,replaying=false)=>{
    const state=await run(()=>[lab.match.phase,lab.match.timer,lab.match.score,lab.view.replay?.speed,lab.match.b.z,lab.match.remaining]);
    console.log(state);
    assert.equal(state[0],phase);
    assert.deepEqual(state[2],[1,0]);
    assert.equal(state[3]>0,replaying);
  };
  await result('point');await snap('goal');
  await run(()=>lab.step(.86));await result('point',true);await snap('replay');
  await run(()=>lab.step(.88));await result('point',true);await snap('replay2');
  await run(()=>lab.step(1.14));await result('count');await snap('new');
  await start(true);await snap('local');
  await start(false);
  await run(()=>{document.querySelector('#hud').hidden=true;document.querySelector('#tools').hidden=true;lab.step(.15);});
  if(process.env.COVER)await page.screenshot({path:'assets/bay.jpg',clip:{x:0,y:0,width:1366,height:188},quality:90});
  await run(()=>{document.querySelector('#hud').hidden=false;document.querySelector('#tools').hidden=false;});
  for(const [width,height] of [[390,844],[844,390]]){
    await page.setViewportSize({width,height});await page.waitForTimeout(100);await run(()=>{tick(.1);tick(.1);});await snap('premier'+width);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
