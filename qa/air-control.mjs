// Run from the repository root with an SR-18 lab build in dist.
// Drive the real game loop at 60 Hz. Only the clock and a standard pad are virtual.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const url=new URL('../dist/lab-SR18-Wake-Balance.html?camera=ball&ride=manual&jump=flip',import.meta.url);
const errors=[];
const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'no-preference'});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,200));});
  await page.context().setOffline(true);
  await page.addInitScript(()=>{
    let now=0,tasks=[];
    window.requestAnimationFrame=fn=>tasks.push(fn);
    window.tick=()=>{
      const work=tasks;tasks=[];now+=1000/60;
      for(const draw of work)draw(now);
    };
    performance.now=()=>now;
    const pad={id:'GameSir Nova Lite (simulated)',index:0,connected:true,mapping:'standard',
      axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    window.weight=(x,forward)=>{pad.axes[2]=x;pad.axes[3]=-forward;};
    window.button=(index,pressed)=>{pad.buttons[index]={pressed,value:Number(pressed)};};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
  });
  await page.goto(url.href);
  await page.waitForFunction(()=>window.lab!==undefined,null,{polling:50});
  await page.evaluate(()=>{
    for(const id of ['mapChoice','map-storm','sport-1','cpu','play'])document.getElementById(id).click();
    tick();tick();
  });
  await page.waitForFunction(()=>lab.state==='playing',null,{polling:50});
  const snap=name=>page.screenshot({path:'qa/air-'+name+'.jpg',quality:94});
  const sample=(n,lean=0,trim=0,jump=false,boost=false,item=false)=>page.evaluate(
    ([count,x,y,a,lb,use])=>{
      button(0,a);button(4,lb);button(2,use);weight(x,y);
      for(let i=0;i<count;i++)tick();
      const p=lab.match.ps[0];
      const meter=document.querySelector('#turbo1 .balanceGauge');
      const style=getComputedStyle(meter);
      return {style:lab.match.jumpStyle,h:p.y,vx:p.vx,vy:p.vy,out:p.out,
        roll:p.bank,pitch:p.pitch,flip:p.flip,lean:p.lean,trim:p.trim,tank:p.tank,
        direction:[p.flipRight,p.flipAhead],used:p.dodgeStyle,armed:p.active,
        pos:parseFloat(style.getPropertyValue('--pos')),vertical:parseFloat(style.getPropertyValue('--trim')),
        percent:+meter.getAttribute('aria-valuenow')};
    },[n,lean,trim,jump,boost,item]);
  await page.evaluate(()=>{
    const m=lab.match;
    m.cpu=()=>({x:0,z:0});m.waves=false;
    lab.step(5.65);
    const p=m.ps[0];
    Object.assign(p,{z:31,vz:-11,x:0,angle:0,item:'spring',rollTime:0});
    Object.assign(m.b,{x:0,z:0,vx:0,vz:0});
  });
  const ready=await sample(5,0,0,false,false,true);
  assert.equal(ready.armed,'spring');
  await snap('ready');
  const launch=await sample(15,.84,.54,true,true);
  console.log('Launch',launch);
  assert.equal(launch.armed,'');
  assert.ok(launch.roll>.4&&launch.pos>60&&launch.vertical<50&&launch.tank<100);
  await snap('lean');
  await sample(2);
  const mid=await sample(13,-.8,.6,true);
  console.log('Flip',mid);
  assert.equal(mid.used,'flip');
  assert.ok(mid.direction[0]<-.6&&mid.direction[1]>.4&&mid.vx<0&&mid.h>5);
  await snap('flip');
  await sample(110);
  assert.equal((await sample(2)).out,0);
  const changed=await page.evaluate(()=>{
    for(const id of ['pause','opts','opt-jump'])document.getElementById(id).click();
    return [lab.match.jumpStyle,localStorage.getItem('splashrush.jump')];
  });
  assert.deepEqual(changed,['normal','normal']);
  await snap('settings');
  await page.evaluate(()=>{
    // Settings rewrites the match preferences, including waves. Isolate
    // the landing from random storm crests until the final scene.
    if(lab.match.waves)document.getElementById('opt-waves').click();
    for(const id of ['ok','resume'])document.getElementById(id).click();
  });
  await sample(2);
  await sample(16,1,0,true);
  const bank=await sample(1,1);
  const rocket=await sample(2,0,0,true);
  console.log('Thrust',rocket);
  assert.equal(rocket.used,'normal');
  assert.ok(rocket.vx-bank.vx>10&&rocket.vy>bank.vy);
  assert.deepEqual(rocket.direction,[0,0]);
  assert.ok(rocket.percent>70);
  await snap('normal');
  const drift=await sample(12);
  assert.ok(drift.roll>rocket.roll&&drift.vx>9);
  const corrected=await sample(14,-1,0,false,true);
  assert.ok(corrected.roll<drift.roll-.36&&corrected.vx<drift.vx);
  const landing=await sample(100);
  console.log('Landing',landing);
  assert.ok(!landing.h&&!landing.out&&!landing.used);
  await page.evaluate(()=>{
    const m=lab.match;m.waves=true;m.time=12;m.wave=1;
    Object.assign(m.ps[0],{x:0,z:14,angle:0,vx:0,vz:0});
  });
  await sample(6);
  await snap('storm');
  assert.deepEqual(errors,[]);
  console.log('PASS',browser.version(),'Super jump, HUD, roll, hull thrust, storm');
}finally{await browser.close();}
