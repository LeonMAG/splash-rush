// Run after a --dev build with node qa/items-qa.mjs. Only the crate locations,
// loot rolls, and starting positions are staged. All commands go through the
// input handlers in the actual offline build, including controller polling.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
let page;
const errors=[];
const run=(fn,arg)=>page.evaluate(fn,arg);
const snap=async label=>page.screenshot({path:fileURLToPath(new URL('items-'+label+'.jpg',import.meta.url)),type:'jpeg',quality:90,timeout:14000});
const tick=()=>run(()=>window.tick());
const key=async (button,down)=>{await page.keyboard[down?'down':'up'](button);await tick();};
const pad=(id,button,pressed)=>run(([i,b,v])=>{
  Object.assign(padsSim[i].buttons[b],{pressed:v,value:Number(v)});tick();
},[id,button,pressed]);
const read=()=>run(()=>{
  const m=lab.match;
  const panel=id=>{
    const node=document.getElementById(id);
    return {on:node.checkVisibility(),text:node.textContent,icon:!!node.querySelector('svg'),time:Number(node.style.getPropertyValue('--time'))};
  };
  return {
    items:m.ps.map(p=>p.item),active:m.ps.map(p=>p.active),owner:m.b.owner,vx:m.b.vx,
    a:panel('item1'),b:panel('item2'),notice:panel('message'),
  };
});
async function start(local,loot,hold=false){
  await run(local=>{
    const click=id=>document.getElementById(id).click();
    if(lab.state==='playing'){click('pause');click('exit');}
    click('sport-5');click(local?'local':'cpu');click('play');tick();tick();
  },local);
  await page.waitForFunction(()=>window.lab?.state==='playing',null,{polling:50,timeout:20000});
  const ready=await run(rolls=>{
    lab.step(lab.match.timer+.075);
    const m=lab.match;
    if(!m.open||!m.premier||m.ps.length!==4||m.phase!=='live')throw Error('Missing open Premier match');
    m.botClock=20;m.botInputs=m.ps.map(()=>({x:0,z:0,jump:false,boost:false}));
    m.time=5;m.playTime=3;
    m.drops.forEach(d=>d.wait=90);
    for(const [i,[x,z]] of [[0,10],[7,-16],[-16,27],[16,-28]].entries()){
      Object.assign(m.ps[i],{x,z,vx:0,vy:0,vz:0,y:0,angle:i%2?Math.PI:0,hitLock:0});
      Object.assign(m.drops[i],{x,z,wait:0});
    }
    const original=m.random,tape=rolls.flatMap(k=>[.5,(k+.5)/6]);
    m.random=()=>tape.length?tape.shift():original.call(m);
    try{tick();}finally{m.random=original;}
    return [m.local,m.drops.slice(0,4).every(d=>d.wait>5),tape.length];
  },loot.map(k=>['turbo','shield','titan','ram','pulse','magnet'].indexOf(k)));
  assert.deepEqual(ready,[local,true,0]);
  const s=await read();
  assert.deepEqual(s.items,loot);
  assert.deepEqual(s.active,['','','','']);
  assert.ok(s.a.on&&s.a.icon);
  assert.equal(s.b.on,local);
  assert.match(s.a.text,/Sorpresa.*Usar al salir/);
  if(local)assert.match(s.b.text,/Sorpresa.*Usar al salir/);
  assert.doesNotMatch(s.notice.text,/Listo/);
  if(hold)return s;
  await run(()=>lab.step(.32));
  const pending=await read();
  assert.ok(pending.a.time>.29&&pending.a.time<.38);
  if(local)await snap('rolling-local');
  else await snap('rolling-'+await run(()=>innerWidth));
  await run(()=>lab.step(.72));
  const result=await read();
  assert.doesNotMatch(result.a.text,/Sorpresa/);
  assert.deepEqual(result.items,loot);
  if(!local){
    assert.ok(result.notice.on);
    assert.match(result.notice.text,/Listo/);
  }
  return result;
}
async function aimBall(id){
  await run(id=>{
    const m=lab.match,p=m.ps[id];
    Object.assign(m.b,{x:p.x,z:p.z+(id?2.55:-2.55),y:1.18,vx:0,vy:0,vz:0});
  },id);
}
function caught(s,id){
  const hud=id?s.b:s.a;
  assert.equal(s.owner,id);
  assert.equal(s.active[id],'magnet');
  assert.match(hud.text,/Lanzar.*Apunta/);
  assert.ok(hud.icon&&hud.on&&hud.time>0&&hud.time<=1);
  assert.ok(s.notice.on);
  assert.match(s.notice.text,/Apunta y vuelve/);
}
function shot(s,id,sign){
  assert.equal(s.owner,-1);
  assert.equal(s.active[id],'');
  assert.equal((id?s.b:s.a).on,false);
  assert.ok(s.vx*sign>37,'Wrong launch direction or speed, vx='+s.vx);
}

async function open(touch=false){
  page=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1280,height:720},deviceScaleFactor:1,hasTouch:touch,isMobile:touch});
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,320));});
  await page.context().setOffline(true);
  await page.addInitScript(()=>{
    let todo=[],now=0;
    window.requestAnimationFrame=fn=>todo.push(fn);
    window.tick=()=>{now+=1000/30;const callbacks=todo;todo=[];for(const fn of callbacks)fn(now);};
    performance.now=()=>now;
    let seed=754895;
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    window.padsSim=[];
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>padsSim});
  });
  await page.goto(new URL(process.env.LAB_HTML||'../dist/laboratorio.html',import.meta.url).href);
  await run(()=>document.fonts.ready);
  await page.addStyleTag({content:'*, *::before,*::after{animation:none!important;transition:none!important}'});
}

async function touchControls(){
  await open(true);
  const cdp=await page.context().newCDPSession(page);
  const touch=async (type,...touchPoints)=>{
    await cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    await tick();
  };
  for(const [width,height] of [[844,390],[390,844]]){
    await page.setViewportSize({width,height});
    const s=await start(false,['magnet','shield','turbo','shield']);
    assert.match(s.a.text,/Imán.*Toca.*Usar/);
    const point=async (name,id,dx=0)=>{
      const box=await page.locator('#'+name).boundingBox();
      assert.ok(box&&box.x>=0&&box.y>=0&&box.x+box.width<=width&&box.y+box.height<=height);
      const {x,y}=box,pt={id,x:x+box.width*(.5+dx),y:y+box.height*.5};
      assert.ok(await run(([name,p])=>document.getElementById(name).contains(document.elementFromPoint(p.x,p.y)),[name,pt]),name+' obscured');
      return pt;
    };
    const button=await point('itemTouch',1),stick=await point('stick',0),right=await point('stick',0,.35);
    assert.ok(await run(()=>document.querySelector('#itemTouch.ready[data-icon="magnet"] svg')!==null));
    await aimBall(0);
    await page.touchscreen.tap(button.x,button.y);await tick();
    caught(await read(),0);
    await touch('touchStart',stick);
    await touch('touchMove',right);
    const holding=await read();
    caught(holding,0);
    assert.match(holding.a.text,/Apunta.*Toca/);
    await snap('touch-'+width);
    await touch('touchStart',right,button);
    shot(await read(),0,1);
    assert.ok(await run(()=>!document.getElementById('itemTouch').classList.contains('ready')));
    await touch('touchEnd');
    console.log('Touch '+width+'×'+height+': tap caught the ball, stick and second tap fired right.');
  }
}

try{
  await open();
  let s=await start(true,['magnet','pulse','turbo','shield'],true);
  await key('q',true);await key('q',false);
  await run(()=>lab.step(.37));
  s=await read();
  assert.match(s.a.text,/Uso automático/);
  assert.match(s.b.text,/Usar al salir/);
  await page.keyboard.press('Escape');
  await tick();await tick();
  assert.equal((await read()).a.time,s.a.time);
  await page.keyboard.press('Escape');
  await run(()=>lab.step(.6));
  s=await read();
  assert.equal(s.active[0],'magnet');assert.equal(s.items[1],'pulse');
  await snap('queued');
  await run(()=>{const click=id=>document.getElementById(id).click();click('pause');click('opts');click('opt-reduce');click('ok');click('resume');});
  await start(false,['pulse','shield','turbo','shield'],true);
  assert.equal(await run(()=>document.querySelectorAll('#item1 .belt').length),0);
  assert.equal(await run(()=>document.querySelectorAll('#item1 .reel.still').length),1);
  await run(()=>{lab.step(1.05);const click=id=>document.getElementById(id).click();click('pause');click('opts');click('opt-reduce');click('ok');click('resume');});
  console.log('Queued use, pause, independent second player, reduced motion OK.');
  s=await start(false,['pulse','shield','turbo','shield']);
  assert.match(s.a.text,/Pulso/);
  await key('q',true);await key('q',false);
  await run(()=>lab.step(.93));
  s=await read();
  assert.deepEqual(s.active,['pulse','shield','turbo','shield']);
  assert.ok(s.a.time>0&&s.a.time<1);
  assert.match(s.a.text,/Amplía el golpeo/);
  await snap('solo');
  console.log('Premier solo: all three CPU pilots collected and used their own items.');

  s=await start(true,['magnet','shield','turbo','shield']);
  assert.match(s.a.text,/Imán.*Q.*LB.*Usar/);
  assert.match(s.b.text,/Escudo.*\..*LB.*Usar/);
  assert.doesNotMatch(s.notice.text,/J2.*Escudo/);
  await snap('local');
  await aimBall(0);
  await key('q',true);
  caught(await read(),0);
  await tick();await tick();
  caught(await read(),0); // Holding Q must not launch the ball.
  await key('q',false);
  await key('.',true);await key('.',false);
  await key('d',true);
  s=await read();
  caught(s,0);
  assert.equal(s.active[1],'shield');
  assert.match(s.b.text,/Protege de golpes y olas/);
  await snap('magnet');
  await key('q',true);
  s=await read();shot(s,0,1);
  assert.equal(s.active[1],'shield');
  await key('q',false);await key('d',false);
  console.log('Local keyboard: Q caught and fired right, Period activated J2 shield. vx='+s.vx.toFixed(2));

  await run(()=>{
    window.padsSim=[0,1].map(index=>({id:'Test Pad '+index,index,connected:true,mapping:'standard',
      axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}));
    tick();
  });
  await start(true,['titan','magnet','shield','turbo']);
  await pad(0,4,true);await pad(0,4,false);
  s=await read();
  assert.equal(s.active[0],'titan');assert.equal(s.items[1],'magnet');
  assert.match(s.a.text,/Titán.*Más tamaño y alcance/);
  await aimBall(1);
  await pad(1,4,true);caught(await read(),1);
  await pad(1,4,false);
  await run(()=>{padsSim[1].axes[0]=-1;tick();});
  await snap('pad');
  await pad(1,4,true);
  s=await read();shot(s,1,-1);
  assert.equal(s.active[0],'titan');
  await pad(1,4,false);
  console.log('Two standard controllers: J1 used Titan, J2 caught and fired left with LB. vx='+s.vx.toFixed(2));

  await run(()=>{
    padsSim[1].axes[0]=0;tick();
    for(const id of ['pause','exit','pads','padNext','bind-item'])document.getElementById(id).click();
  });
  await pad(1,10,true);await pad(1,10,false);
  const binding=await run(()=>['padName','bind-item'].map(id=>document.getElementById(id).textContent));
  assert.match(binding[0],/J2/);assert.match(binding[1],/B10/);
  await run(()=>document.getElementById('padDone').click());
  s=await start(true,['turbo','ram','shield','turbo']);
  const hint=s.b.text;
  assert.match(hint,/Ariete.*\..*B10.*Usar/);
  assert.doesNotMatch(hint,/LB/);
  assert.match(s.a.text,/Superturbo.*Q.*LB.*Usar/);
  await snap('remap');
  await pad(1,4,true);await pad(1,4,false);
  assert.equal((await read()).items[1],'ram');
  await pad(1,10,true);await pad(1,10,false);
  await pad(0,4,true);await pad(0,4,false);
  s=await read();
  assert.deepEqual(s.active.slice(0,2),['turbo','ram']);
  console.log('Remap: J2 uses B10, J1 still uses LB. J2 HUD hint: '+hint);
  await page.close();
  await touchControls();
  assert.deepEqual(errors,[]);
}finally{
  if(errors.length)console.error(errors);
  await browser.close();
}
