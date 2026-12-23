import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const file = new URL('../dist/laboratorio.html', import.meta.url).href;
const browser = await chromium.launch({channel:'chrome',headless:true,
  args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']});
const errors=[],network=[];
const captures=!!process.env.QA_IMAGE;
async function open({width=960,height=540,touch=false}={}){
  const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,hasTouch:touch,isMobile:touch});
  p.setDefaultTimeout(20000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',req=>{if(/^https?:/.test(req.url()))network.push(req.url());});
  p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,320));});
  await p.context().setOffline(true);
  await p.addInitScript(()=>{
    // Same interface as the Standard Gamepad mapping, with mutable test inputs.
    const pads=[];
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>pads});
    window.simulatePads=states=>{
      const old=pads.length;
      pads.length=states.length;
      for(const [index,{x=0,z=0,buttons=[]}] of states.entries()){
        pads[index]={id:'Test '+index,mapping:'standard',connected:true,index,axes:[x,z,0,0],
          buttons:Array.from({length:17},(_,i)=>({pressed:buttons.includes(i),value:+buttons.includes(i)}))};
      }
      if(old>pads.length)window.dispatchEvent(new Event('gamepaddisconnected'));
      else if(old<pads.length)window.dispatchEvent(new Event('gamepadconnected'));
    };
  });
  await p.goto(file);
  await p.waitForFunction(()=>window.lab?.state==='home');
  for(const id of ['mapChoice','map-classic']){
    const button=p.locator('#'+id);
    if(touch)await button.tap();else await button.click();
  }
  return p;
}

async function capture(p,label){
  if(captures)console.log('IMAGE '+label+' '+(await p.screenshot({type:'jpeg',quality:68})).toString('base64'));
}

const pads=(p,...states)=>p.evaluate(async a=>{
  window.simulatePads(a);
  // Wait for the game's own poll, including the empty update after a button press.
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
},states);
const ready=async p=>{
  await p.waitForFunction(()=>window.lab.state==='playing');
  assert.deepEqual(await p.evaluate(()=>[lab.match.map,lab.match.open]),['classic',false]);
  await p.evaluate(()=>{window.lab.step(2.95);});
  assert.equal(await p.evaluate(()=>window.lab.match.phase),'live');
};
const read=(p,seconds=0)=>p.evaluate(t=>{
  if(t>0)window.lab.step(t);
  const m=window.lab.match;
  return {state:window.lab.state,time:m?.time,mode:m?.mode,reef:m?.reef,local:m?.local,players:m?.ps.map(
    ({x,z,y,vx,vz,boost,tank,held})=>({x,z,y,vx,vz,boost,tank,held}))};
},seconds);

async function gamepads(){
  const p=await open();
  await pads(p,{});
  assert.equal(await p.locator('#sport-5').getAttribute('aria-pressed'),'true');
  for(const id of [3,4,0,1,2,5,3]){
    await pads(p,{buttons:[15]});await pads(p,{});
    assert.equal(await p.locator('#sport-'+id).getAttribute('aria-pressed'),'true');
    assert.equal(await p.locator('#players').isVisible(),id!==2&&id!==3);
  }
  console.log('PASS selección de los seis modos con la cruceta');
  await pads(p,{buttons:[0]});
  await pads(p,{});
  await ready(p);
  await pads(p,{x:1,buttons:[0,7]});
  const single=await read(p,.18);
  const [pilot]=single.players;
  assert.equal(single.mode,3);
  assert.ok(!single.local && pilot.x>1 && pilot.y>0 && pilot.boost && pilot.tank<100);
  console.log('PASS mando individual, inicio, stick, salto y gatillo',pilot);
  await pads(p,{});
  await pads(p,{buttons:[9]});
  assert.equal((await read(p)).state,'paused');
  await pads(p,{});
  await p.locator('#exit').click();
  await pads(p,{},{});
  await pads(p,{buttons:[15]},{});await pads(p,{},{});
  assert.equal(await p.locator('#sport-4').getAttribute('aria-pressed'),'true');
  await pads(p,{buttons:[13]},{});
  assert.equal(await p.locator('#local').getAttribute('aria-pressed'),'true');
  await pads(p,{buttons:[0]},{});
  await pads(p,{},{});
  await ready(p);
  await pads(p,{x:1,buttons:[7]},{x:-1,buttons:[0]});
  const duo=await read(p,.18);
  const [one,two]=duo.players;
  assert.equal(duo.mode,1);assert.equal(duo.reef,true);
  assert.ok(duo.local && one.x>1 && two.x<-.5);
  assert.ok(one.boost && !two.boost && one.tank<100 && two.tank===100);
  assert.ok(one.y===0 && two.y>0);
  console.log('PASS dos mandos independientes, turbo J1 y salto J2',duo.players);
  await capture(p,'duo');
  await pads(p,{});
  const paused=await read(p);
  assert.equal(paused.state,'paused');
  await p.waitForTimeout(300);
  assert.equal((await read(p)).time,paused.time);
  await pads(p,{},{});
  assert.deepEqual(await read(p),paused);
  console.log('PASS desconexión de J2, reloj congelado y reconexión en reposo');
  await pads(p,{},{buttons:[9]});
  assert.equal((await read(p)).state,'playing');
  await pads(p);
  assert.equal((await read(p)).state,'paused');
  await pads(p,{buttons:[0]},{});
  const reconnect=await read(p);
  assert.equal(reconnect.state,'paused','Reconectar con A no debe cerrar la pausa');
  await pads(p,{},{});
  const released=await read(p);
  assert.equal(released.state,'paused');
  assert.equal(released.time,reconnect.time);
  await pads(p,{buttons:[0]},{});
  assert.equal((await read(p)).state,'playing');
  console.log('PASS reconectar con A, soltar y confirmar explícitamente');
  await pads(p,{});
  await p.locator('#again').click();
  await ready(p);
  await p.keyboard.down('ArrowLeft');
  await p.keyboard.down('ShiftRight');
  await pads(p,{x:1,buttons:[0]});
  const [a,b]=(await read(p,.2)).players;
  assert.ok(a.x>0 && a.held && !a.boost && b.x<0 && !b.held && b.boost);
  await p.keyboard.up('ArrowLeft');
  await p.keyboard.up('ShiftRight');
  console.log('PASS mando J1 y teclado J2 combinados');
  await p.close();
}

async function touchscreen(){
  const p=await open({width:844,height:390,touch:true});
  await p.locator('#sport-0').tap();
  assert.equal(await p.locator('#sport-0').getAttribute('aria-pressed'),'true');
  await p.locator('#play').tap();
  await ready(p);
  assert.equal((await read(p)).mode,0);
  assert.ok(await p.locator('#touch').isVisible());
  const cdp=await p.context().newCDPSession(p);
  const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const point=async (name,id,dx=0,dz=0)=>{
    const r=await p.locator('#'+name).boundingBox();
    assert.ok(r && r.x>=0 && r.y>=0 && r.x+r.width<=844 && r.y+r.height<=390);
    return {id,x:r.x+r.width*(.5+dx),y:r.y+r.height*(.5+dz)};
  };
  const center=await point('stick',0),right=await point('stick',0,.36);
  const turbo=await point('boost',1),jump=await point('leap',2);
  await touch('touchStart',center);
  await touch('touchMove',right);
  await touch('touchStart',right,turbo);
  await touch('touchStart',right,turbo,jump);
  const [pilot]=(await read(p,.15)).players;
  assert.ok(pilot.x>1 && pilot.y>0 && pilot.boost && pilot.tank<100);
  console.log('PASS multitáctil, dirección + turbo + salto',pilot);
  await capture(p,'touch');
  await touch('touchEnd');
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const [off]=(await read(p,.27)).players;
  assert.ok(!off.boost && !off.held && off.tank>pilot.tank && Math.abs(off.vx)<Math.abs(pilot.vx));
  await p.locator('#pause').tap();
  assert.equal((await read(p)).state,'paused');
  await p.locator('#resume').tap();
  assert.equal((await read(p)).state,'playing');
  console.log('PASS soltar los tres controles, pausar y reanudar al tocar');
  await p.setViewportSize({width:390,height:844});
  await p.waitForTimeout(200);
  for(const name of ['stick','leap','boost','pause']){
    const r=await p.locator('#'+name).boundingBox();
    assert.ok(r && r.x>=0 && r.y>=0 && r.x+r.width<=390 && r.y+r.height<=844);
    const interactive=await p.evaluate(({r,name})=>document.getElementById(name).contains(
      document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),{r,name});
    assert.ok(interactive,name+' oculto al rotar a vertical');
  }
  await capture(p,'portrait');
  console.log('PASS controles accesibles tras rotar a 390 × 844');
  await p.close();
}

try {
  await gamepads();
  await touchscreen();
  assert.deepEqual(network,[]);
  assert.deepEqual(errors,[]);
  console.log('PASS sin errores de ejecución, Chrome',browser.version());
} finally {
  if(errors.length)console.error(errors);
  await browser.close();
}
