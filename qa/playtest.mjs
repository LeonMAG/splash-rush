import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

const browser=await chromium.launch({channel:'chrome',headless:true,
  args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']});
const errors=[],network=[];
try {
  const p=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
  p.setDefaultTimeout(20000);
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,600));});
  p.on('request',req=>{if(/^https?:/.test(req.url()))network.push(req.url());});
  await p.context().setOffline(true);
  await p.goto(pathToFileURL(resolve(process.argv[2]||'dist/laboratorio.html')).href);
  await p.waitForFunction(()=>window.lab?.state==='home');
  await p.evaluate(()=>document.fonts.ready);
  const el=id=>p.locator('#'+id),click=id=>el(id).click(),key=k=>p.keyboard.press(k);
  const step=s=>p.evaluate(s=>window.lab.step(s),s);
  const snap=async label=>{
    await p.screenshot({path:'qa/lab-3-'+label+'.jpg',quality:92});
    console.log(label,await p.evaluate(()=>{
      const m=lab.match;return [lab.state,m?.mode,m?.reef,m?.phase,m?.time.toFixed(2),m?.score];
    }));
  };
  async function start(i,local=false){
    await click('sport-'+i);
    if(i!==3&&i!==2)await click(local?'local':'cpu');
    await click('play');await p.waitForFunction(()=>lab.state==='playing');
    assert.deepEqual(await p.evaluate(()=>{
      const m=lab.match;return [m.mode,m.reef,m.local,m.sunset,m.map,m.open];
    }),[i===4||i===5?1:i,i===4,local,i===4||i===2,'classic',false]);
  }
  async function exit(){
    await key('Escape');await click('exit');await p.waitForFunction(()=>lab.state==='home');
  }
  const hold=async (...keys)=>{for(const k of keys)await p.keyboard.down(k);};
  const release=async (...keys)=>{for(const k of keys)await p.keyboard.up(k);};
  const finish=async seconds=>{
    await step(seconds);await p.waitForFunction(()=>lab.state==='end');
    assert.equal(await p.evaluate(()=>lab.match.phase),'over');
  };

  await click('mapChoice');await click('map-classic');
  await snap('portada');
  await click('guide');await snap('help');await key('Escape');
  await click('prefs');await click('opt-level');await click('opt-level');await click('opt-level');await key('Escape');

  await start(5);await step(3.1);await snap('premier');
  assert.equal(await p.evaluate(()=>lab.match.ps.length),4);await exit();
  await start(3);await step(3.35);
  assert.ok(await p.evaluate(()=>lab.match.demolition.blocks.length>0&&lab.match.demolition.score===0));
  await snap('demolicion');
  await hold('w','ShiftLeft');await step(.24);
  assert.ok(await p.evaluate(()=>lab.match.ps[0].boost&&lab.match.ps[0].tank<100));
  await step(.71);await release('ShiftLeft','w');
  await p.waitForFunction(()=>lab.match.demolition.score>0);
  assert.ok(await p.evaluate(()=>lab.match.score[0]>0));
  await snap('derribo');
  await finish(63);await snap('fin-demolicion');
  const demolitionBest=await p.evaluate(()=>lab.match.score[0]);
  await click('exit');
  assert.equal(parseInt(await el('best').textContent()),demolitionBest);
  await click('sport-2');assert.equal(parseInt(await el('best').textContent()),0);

  await start(4);await step(3.1);await snap('arrecife');
  await key('Escape');await click('opts');await click('opt-light');
  assert.equal(await p.evaluate(()=>lab.match.sunset),false);
  await click('ok');await click('resume');await step(.3);await snap('mediodia');
  await key('Escape');await click('opts');await click('opt-light');
  assert.equal(await p.evaluate(()=>lab.match.sunset),true);
  await click('opt-light');await click('ok');await click('resume');
  const rebound=await p.evaluate(()=>{
    const m=lab.match;
    Object.assign(m.b,{x:9.19,z:-6.5,y:1.18,vx:-18,vy:0,vz:0});
    Object.assign(m.ps[1],{x:0,z:-14,vx:0,vz:0});
    lab.step(1/120);
    return [m.b.vx,m.b.vy,m.b.hot];
  });
  assert.ok(rebound.every(value=>value>0),'El balón debe rebotar en el flotador');
  const route=await p.evaluate(()=>{
    const m=lab.match;
    Object.assign(m.b,{x:6.1,z:0,y:1.18,vx:0,vy:0,vz:0});
    Object.assign(m.ps[1],{x:6.1,z:-13,vx:0,vz:0});m.think=0;
    lab.step(.7);return m.ps[1].x;
  });
  assert.ok(Math.abs(route-6.1)>1.2,'La CPU debe rodear el flotador');
  await snap('desvio');await exit();

  await start(0);await step(3.38);await snap('voley');await step(.4);await snap('apex');
  await hold('d','ShiftLeft','Space');await step(.26);await snap('jump');await release('Space','ShiftLeft','d');
  await key('Escape');await snap('pause');const paused=await p.evaluate(()=>lab.match.time);
  await p.waitForTimeout(250);assert.equal(await p.evaluate(()=>lab.match.time),paused);
  await key('Escape');await key('c');await snap('panorama');await key('c');
  await finish(180);await snap('end');await click('exit');

  await start(1);await step(3.1);await hold('w','ShiftLeft');await step(.21);
  await snap('futbol');await release('ShiftLeft','w');await exit();
  await start(4,true);await step(3.3);await hold('d','ArrowLeft');await step(.36);await snap('duo');
  await release('d','ArrowLeft');
  assert.ok(await p.evaluate(()=>lab.match.ps[0].x>1&&lab.match.ps[1].x< -1));await exit();

  await start(2);await step(3);await snap('circuito');
  await hold('w');await step(1.09);await release('w');
  assert.ok(await p.evaluate(()=>lab.match.circuitState.score>=100));
  await snap('ring');await finish(50);await snap('record');await click('exit');
  const circuitBest=parseInt(await el('best').textContent());
  assert.ok(circuitBest>=100);await click('sport-3');
  assert.equal(parseInt(await el('best').textContent()),demolitionBest);
  await p.reload();await p.waitForFunction(()=>window.lab?.state==='home');await click('sport-3');
  assert.equal(parseInt(await el('best').textContent()),demolitionBest);
  await click('sport-2');assert.equal(parseInt(await el('best').textContent()),circuitBest);

  await click('sport-0');await click('cpu');
  for(const [width,height] of [[1440,900],[1024,768],[390,844],[844,390]]){
    await p.setViewportSize({width,height});
    await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(120);
    await snap('menu'+width);
    for(const id of ['play','sport-5','sport-3','sport-4','sport-0','sport-1','sport-2']){
      const box=await el(id).boundingBox();
      assert.ok(box&&box.x>=0&&box.y>=0&&box.x+box.width<=width&&box.y+box.height<=height,
        id+' fuera de la ventana de '+width+' × '+height);
      assert.ok(await el(id).evaluate(node=>{
        const r=node.getBoundingClientRect();
        return node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      }),id+' tapado en '+width+' × '+height);
    }
  }
  await p.setViewportSize({width:1280,height:720});await start(0);await step(3.03);
  await p.evaluate(()=>{
    const m=lab.match;m.waveClock=15;m.playTime=9.6;m.wave=1;m.ps[0].x=-1;m.ps[0].z=13;
    Object.assign(m.b,{y:8,z:4,x:3,vx:2,vz:4,vy:-4});
  });
  await hold('d','w','ShiftLeft');await step(.26);await snap('wave');await release('ShiftLeft','w','d');
  assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
  console.log('PASS seis modos, récords independientes, luz, CPU, rebotes, controles y tamaños de pantalla');
}finally{await browser.close();}
