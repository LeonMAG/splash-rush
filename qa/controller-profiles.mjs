// Run after node build.mjs --dev --sr18 --wake --balance.
// Exercise the same physical pad with a saved Switch profile and a one-visit
// Xbox override. Only the API device and frame clock are virtual.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const url=new URL('../dist/lab-SR18-Wake-Balance.html?ride=manual&jump=normal&camera=chase',import.meta.url);
const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,200));});
  await page.context().setOffline(true);
  await page.addInitScript(()=>{
    let now=0,tasks=[];
    window.requestAnimationFrame=fn=>tasks.push(fn);
    performance.now=()=>now;
    const pad=window.pad={id:'GameSir Nova Lite (simulated)',index:0,connected:true,
      mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    Object.defineProperty(navigator,'getGamepads',{value:()=>pad.connected?[pad]:[]});
    window.run=(frames=1,axes=[0,0,0,0],held=[])=>{
      pad.axes=axes;
      pad.buttons.forEach((b,i)=>{b.pressed=held.includes(i);b.value=Number(b.pressed);});
      for(let i=0;i<frames;i++){
        const pending=tasks;tasks=[];now+=1000/60;
        for(const draw of pending)draw(now);
      }
    };
    window.clickId=id=>document.getElementById(id).click();
  });
  const open=async target=>{
    await page.goto(target);
    await page.waitForFunction(()=>window.lab!==undefined,null,{polling:50});
    await page.evaluate(()=>{run(2);clickId('prefs');});
  };
  const snap=name=>page.screenshot({path:'qa/controller-'+name+'.jpg',quality:90,animations:'disabled'});
  const saved=()=>page.evaluate(()=>localStorage.getItem('splashrush.controller'));
  const selected=()=>page.locator('#opt-controller b').textContent();
  await open(url.href);
  for(const name of ['xbox','switch','classic','auto','xbox','switch']){
    await page.evaluate(()=>clickId('opt-controller'));
    assert.equal(await saved(),name);
  }
  assert.match(await selected(),/switch|pro controller/i);
  await snap('settings');

  for(const xbox of [true,false]){
    const label=xbox?'xbox':'switch';
    const [confirm,back,item,camera]=xbox?[0,1,2,3]:[1,0,3,2];
    await open(url.href+(xbox?'&pad=xbox':''));
    assert.match(await selected(),xbox?/xbox/i:/switch|pro controller/i);
    assert.equal(await saved(),'switch');
    await page.evaluate(back=>{
      run(1,undefined,[back]);run();
      if(document.getElementById('modal').open)throw Error('Back did not close Settings');
      clickId('pads');
      pad.connected=false;dispatchEvent(new Event('gamepaddisconnected'));run();
      pad.connected=true;dispatchEvent(new Event('gamepadconnected'));run(2);
    },back);
    assert.match(await page.locator('#bind-leanRight b').textContent(),xbox?/RT/:/ZR/);
    assert.match(await page.locator('#bind-leanLeft b').textContent(),xbox?/LT/:/ZL/);
    await snap(label+'-bindings');
    await page.evaluate(confirm=>{
      for(const id of ['padDone','mapChoice','map-coast','sport-1','cpu'])clickId(id);
      run(1,undefined,[confirm]);run(3);
    },confirm);
    await page.waitForFunction(()=>lab.state==='playing',null,{polling:50});
    const launch=await page.evaluate(()=>{
      const m=lab.match;
      m.cpu=()=>({x:0,z:0});m.waves=false;
      lab.step(7.5);
      const p=m.ps[0];
      Object.assign(p,{z:58,vz:0,x:0,angle:0});
      Object.assign(m.b,{x:-26,z:-45,y:1.18,vy:0,vx:0,vz:0});
      // Horizontal right-stick travel must not affect turn, tilt or speed.
      run(8,[0,0,-1,0]);run(8,[0,0,1,0]);
      const idle=[p.angle,p.lean,p.trim,p.vx,p.vz];
      const gas=[0,0,0,-1];
      run(16,gas,[7]);
      const moving={lean:p.lean,speed:-p.vz,bank:p.bank};
      run(15,gas,[5,7]);run(2,gas,[7]);run(4,gas,[5,7]);
      return {idle,moving,height:p.y,spin:p.manualSpin,second:p.secondSpin};
    });
    assert.ok(launch.idle.every(n=>Math.abs(n)<1e-8),JSON.stringify(launch.idle));
    assert.ok(launch.moving.speed>5&&launch.moving.lean>.9&&launch.moving.bank>.2);
    assert.ok(launch.height>1&&launch.second&&launch.spin);
    await snap(label+'-jump');
    const result=await page.evaluate(({camera,item})=>{
      const m=lab.match,p=m.ps[0],gas=[0,0,0,-1];
      let crossed=false,upright=false;
      for(let i=0;i<125;i++){
        run(1,gas,upright?[]:[7]);
        if(p.bank< -2)crossed=true;
        if(crossed&&p.bank>-.12&&p.y>0)upright=true;
        if(p.out||m.phase!=='live')throw Error('Failed to land');
      }
      const landed=upright&&!p.y&&Math.abs(p.bank)<.2;
      const brake=[0,0,0,1];
      const speed=-p.vz;
      run(9,brake);
      const braking=p.vz<0&&-p.vz<speed&&!p.reversing;
      run(90,brake);
      const reverse=p.reversing&&p.vz>2;
      run(3,[.5,-.5,0,0],[6]);
      const separate=p.angle<0&&p.trim>.2&&p.lean<-.6&&!p.reversing;
      p.item='spring';p.rollTime=0;
      run(2,undefined,[camera]);
      const cameraOnly=m.ballCam&&p.item==='spring';
      run(2,undefined,[item]);
      const itemOnly=m.ballCam&&p.active==='spring';
      run(3,undefined,[4]);
      return {landed,braking,reverse,separate,cameraOnly,itemOnly,boost:p.boost};
    },{camera,item});
    for(const [key,value] of Object.entries(result))assert.ok(value,label+' '+key);
    console.log('PASS',label,launch.moving,result);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
