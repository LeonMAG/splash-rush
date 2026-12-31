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
    const [confirm,back,camera]=xbox?[0,1,3]:[1,0,2];
    await open(url.href+(xbox?'&pad=xbox':''));
    assert.match(await selected(),xbox?/xbox/i:/switch|pro controller/i);
    assert.equal(await saved(),'switch');
    await page.evaluate(back=>{
      // A stick click should never accept the currently focused menu option.
      const option=document.getElementById('opt-controller');
      option.focus();run(2,undefined,[11]);run();
      if(option!==document.getElementById('opt-controller'))throw Error('R3 activated a menu option');
      run(1,undefined,[back]);run();
      if(document.getElementById('modal').open)throw Error('Back did not close Settings');
      clickId('pads');
      pad.connected=false;dispatchEvent(new Event('gamepaddisconnected'));run();
      pad.connected=true;dispatchEvent(new Event('gamepadconnected'));run(2);
    },back);
    const binding=key=>page.locator('#bind-'+key+' b').textContent();
    assert.equal(await binding('throttle'),xbox?'RT':'ZR');
    assert.equal(await binding('brake'),xbox?'LT':'ZL');
    assert.match(await binding('jump'),/R3|RS/);
    assert.equal(await binding('confirm'),'A');
    assert.equal(await binding('back'),'B');
    assert.equal(await binding('item'),xbox?'RB':'R');
    assert.equal(await binding('camera'),'Y');
    assert.match(await binding('leanRight'),/RS.*→/);
    assert.match(await binding('leanLeft'),/RS.*←/);
    assert.match(await binding('leanForward'),/RS.*↑/);
    assert.match(await binding('leanBack'),/RS.*↓/);
    await snap(label+'-bindings');
    await page.evaluate(confirm=>{
      for(const id of ['padDone','mapChoice','map-coast','sport-1','cpu'])clickId(id);
      run(1,undefined,[confirm]);run(3);
    },confirm);
    await page.waitForFunction(()=>lab.state==='playing',null,{polling:50});
    const launch=await page.evaluate(confirm=>{
      const m=lab.match;
      m.cpu=()=>({x:0,z:0});m.waves=false;
      lab.step(7.5);
      const p=m.ps[0];
      Object.assign(p,{z:58,vz:0,x:0,angle:0});
      Object.assign(m.b,{x:-26,z:-45,y:1.18,vy:0,vx:0,vz:0});
      // A confirms menus. Even under full stick travel it cannot fire a jump.
      p.item='spring';p.rollTime=0;
      run(8,[0,0,-1,0],[confirm]);
      const idle=[p.angle,p.trim,p.vx,p.vz,p.y,p.vy];
      if(p.lean>-.99||p.held)throw Error('A jumped or interrupted the left lean');
      const bank=[0,0,1,0];
      run(8,bank);run(16,bank,[7]);
      const moving={lean:p.lean,speed:-p.vz,bank:p.bank};
      run(15,bank,[11,7]);
      if(!p.held||p.secondSpin||!p.canFlip||p.y<1)throw Error('Held R3 did not charge one jump');
      run(2,bank,[7]);run(4,bank,[11,7]);
      if(p.lean<.99||p.item!=='spring'||m.ballCam)throw Error('R3 interfered with lean, item or camera');
      return {idle,moving,height:p.y,spin:p.manualSpin,second:p.secondSpin};
    },confirm);
    assert.ok(launch.idle.every(n=>Math.abs(n)<1e-8),JSON.stringify(launch.idle));
    assert.ok(launch.moving.speed>5&&launch.moving.lean>.9&&launch.moving.bank>.2);
    assert.ok(launch.height>1&&launch.second&&launch.spin);
    await snap(label+'-jump');
    const result=await page.evaluate(camera=>{
      const m=lab.match,p=m.ps[0],bank=[0,0,1,0];
      let crossed=false,upright=false;
      for(let i=0;i<125;i++){
        run(1,upright?undefined:bank,[7]);
        if(p.bank< -2)crossed=true;
        if(crossed&&p.bank>-.12&&p.y>0)upright=true;
        if(p.out||m.phase!=='live')throw Error('Failed to land');
      }
      const landed=upright&&!p.y&&Math.abs(p.bank)<.2;
      const brake=[6];
      const speed=-p.vz;
      run(9,undefined,brake);
      const braking=p.vz<0&&-p.vz<speed&&!p.reversing;
      run(90,undefined,brake);
      const reverse=p.reversing&&p.vz>2;
      run(3,[.5,0,-1,-.5]);
      const separate=p.angle<0&&p.trim>.2&&p.lean<-.6&&!p.reversing;
      run(2,undefined,[camera]);
      const cameraOnly=m.ballCam&&p.item==='spring'&&!p.y;
      run(2,undefined,[5]);
      const itemOnly=m.ballCam&&p.active==='spring'&&!p.y&&!p.held;
      run(2,undefined,[camera]);
      const unlocked=!m.ballCam;
      run(3,undefined,[4]);
      return {landed,braking,reverse,separate,cameraOnly,itemOnly,unlocked,boost:p.boost};
    },camera);
    for(const [key,value] of Object.entries(result))assert.ok(value,label+' '+key);
    console.log('PASS',label,launch.moving,result);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
