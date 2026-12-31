// Exercise the gamepad path in the actual browser, without physical hardware.
// Build the development standalone with --sr18 --wake --balance --dev.
import {chromium} from 'playwright';
import {crestDistance} from '../src/swell.js';
import assert from 'node:assert/strict';

const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'no-preference'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,200));});
  await page.context().setOffline(true);
  await page.addInitScript(()=>{
    let now=0,tasks=[];
    window.requestAnimationFrame=fn=>tasks.push(fn);
    window.ticks=(n=1)=>{
      for(let i=0;i<n;i++){
        const work=tasks;tasks=[];now+=1000/60;
        for(const draw of work)draw(now);
      }
    };
    performance.now=()=>now;
    const pad={id:'GameSir Nova Lite (simulated)',index:0,connected:true,mapping:'standard',
      axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    window.press=(id,value)=>pad.buttons[id]={pressed:value>.45,value};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
  });
  const file='lab-SR18-Wake-Balance.html';
  await page.goto(new URL('../dist/'+file+'?pad=classic',import.meta.url).href);
  await page.waitForFunction(()=>window.lab!==undefined,null,{polling:50});
  await page.evaluate(()=>{
    document.querySelector('#mapChoice').click();
    document.querySelector('#map-coast').click();
    document.querySelector('#sport-1').click();
    document.querySelector('#play').click();ticks(2);
  });
  await page.waitForFunction(()=>lab.state==='playing',null,{polling:50});
  const snap=name=>page.screenshot({path:'qa/crest-'+name+'.jpg',quality:94});
  const start=await page.evaluate(()=>{
    const m=window.game=lab.match;
    const p=window.rider=m.ps[0];
    m.cpu=()=>({x:0,z:0});m.waves=false;
    const emit=m.emit;window.events=[];
    m.emit=(name,id,pos)=>{if(!id)events.push(name);emit(name,id,pos);};
    lab.step(3.1);ticks();
    const empty=m.drops.length;
    press(7,1);ticks(30);const speed=-p.vz;
    press(7,0);ticks(15);const coast=-p.vz;
    press(6,1);ticks(18);const brake=-p.vz;
    press(6,0);press(0,1);ticks(17);press(4,1);ticks(17);
    return {empty,speed,coast,brake,high:p.y,boost:p.boost,v:-p.vz,tank:p.tank};
  });
  console.log('Analog drive',start);
  assert.equal(start.empty,0);
  assert.ok(start.speed>10&&start.speed<14&&start.coast>8&&start.brake<1.6);
  assert.ok(start.high>3.4&&start.boost&&start.v>13&&start.tank<95);
  await snap('air');
  await page.evaluate(z=>{
    press(0,0);press(4,0);press(7,1);ticks();
    const m=game;m.begin();m.phase='live';m.time=6;m.waves=true;m.wave=1;m.breakerGrace=0;
    window.rider=m.ps[0];
    Object.assign(rider,{x:0,z,vx:0,vz:-21.5,angle:0});
    Object.assign(m.b,{x:5,z:z-36,y:1.18});
    Object.assign(m.ps[1],{x:40,z:-70});
    events.length=0;
    ticks(19);press(0,1);ticks(18);
  },12-crestDistance(0,0,6));
  await snap('perfect');
  const landed=await page.evaluate(()=>{
    press(0,0);
    for(let i=0;i<120&&!events.includes('landBoost');i++)ticks();
    ticks(5);
    return {events,kick:rider.kickTime,v:-rider.vz};
  });
  console.log('Crest',landed);
  assert.ok(landed.kick>0&&landed.v>22);
  assert.deepEqual(landed.events.filter(e=>['perfect','landBoost','splash'].includes(e)),['perfect','landBoost','splash']);
  await snap('landing');
  const drop=await page.evaluate(()=>{
    press(7,0);ticks();
    const m=game;m.begin();m.phase='live';m.breakerGrace=0;m.waves=false;
    window.rider=m.ps[0];events.length=0;
    lab.step(19.95);const before=m.drops.length;
    lab.step(.1);const d=m.drops[0];
    Object.assign(rider,{x:d.x,z:d.z+6});
    Object.assign(m.b,{x:d.x,z:d.z-22});
    ticks(16);return {before,count:m.drops.length,rising:d.rising};
  });
  assert.deepEqual(drop,{before:0,count:2,rising:true});
  await snap('rise');
  await page.evaluate(()=>{ticks(33);});
  await snap('crate');
  const broken=await page.evaluate(()=>{
    press(7,1);
    for(let i=0;i<70&&!events.includes('crateBreak');i++)ticks();
    press(7,0);ticks(6);
    return {events,d:game.dropPeriod,roll:rider.rollTime};
  });
  console.log('Crate',broken);
  assert.ok(broken.events.includes('crateBreak')&&broken.d===18&&broken.roll>0);
  await snap('break');
  const used=await page.evaluate(()=>{press(2,1);ticks(2);press(2,0);ticks(62);return events;});
  assert.ok(used.includes('use'));assert.deepEqual(errors,[]);
  console.log('PASS',browser.version(),used);
}finally{await browser.close();}
