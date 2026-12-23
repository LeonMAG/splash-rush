import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1366,height:768}});
const errors=[];
page.on('pageerror',err=>errors.push(err.message));
page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,480))});
await page.context().setOffline(true);
await page.addInitScript(()=>{
  window.realFrame=requestAnimationFrame.bind(window);
  let frames=[],now=0;
  window.requestAnimationFrame=fn=>frames.push(fn);
  window.tick=()=>{now+=16.67;const list=frames;frames=[];list.forEach(fn=>fn(now));};
  performance.now=()=>now;
  window.select=id=>document.getElementById(id).click();
  window.device=[];
  Object.defineProperty(navigator,'getGamepads',{value:()=>device});
});
const read=id=>page.locator('#'+id).textContent();
const click=id=>page.evaluate(id=>select(id),id);
const snap=async label=>page.screenshot({path:'qa/duel-'+label+'.jpg',type:'jpeg',quality:90});
async function launch(id){
  await page.evaluate(id=>{select(id);tick();tick();},id);
  await page.waitForFunction(()=>lab.state==='playing',null,{polling:50,timeout:14000});
  return page.evaluate(()=>{
    const m=lab.match;
    return [m.map,m.seed,m.local,m.drops,m.circuitState.target,m.demolition?.charges,m.demolition?.forts.map(f=>[f.x,f.z,f.hp])];
  });
}
try{
  await page.goto(new URL('../dist/laboratorio.html',import.meta.url).href);
  await page.evaluate(()=>document.fonts.ready);
  await page.addStyleTag({content:'*, *::before,*::after{animation:none!important;transition:none!important}'});
  for(const mode of [3,2]){
    await click('sport-'+mode);
    if(mode===3)await page.keyboard.press('ArrowDown');
    assert.equal(await page.locator('#duel').getAttribute('aria-pressed'),'true');
    await snap('menu'+mode);
    const first=await launch('play');
    assert.equal(first[2],false);
    assert.match(await read('turnGoal'),/J1/);
    await click('pause');await click('opts');
    assert.equal(await page.locator('#opt-waves').count(),0);
    await click('ok');await click('resume');
    await page.keyboard.down('w');await page.keyboard.down('Shift');
    await page.evaluate(()=>{lab.step(4.2);tick()});
    await page.keyboard.up('Shift');await page.keyboard.up('w');
    await page.evaluate(()=>{lab.step(50);tick()});
    assert.equal(await read('heading'),'Turno de J2');
    const score=await page.evaluate(()=>lab.match.score[0]);
    if(mode===3)assert.ok(score>0);
    await snap('pass'+mode);
    if(mode===2)await page.evaluate(()=>{window.device=[0,1].map(index=>({id:'J'+index,index,mapping:'standard',connected:true,axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false,value:0}))}));});
    const second=await launch('pass');
    assert.deepEqual(second,first);
    assert.equal(await read('turnGoal'),'J2 · A superar '+score+' pts');
    await page.evaluate(()=>{lab.step(3.2);tick();});
    for(const [width,height] of [[390,844],[844,390],[1366,768]]){
      await page.setViewportSize({width,height});
      await page.evaluate(()=>new Promise(resolve=>realFrame(()=>{tick();realFrame(()=>{tick();resolve();});})));
      const a=await page.locator('#turnGoal').boundingBox(),b=await page.locator('#radar').boundingBox();
      assert.ok(a.x>=0&&a.x+a.width<width&&a.y+a.height<height);
      assert.ok(a.x>=b.x+b.width||a.y+a.height<=b.y,'El radar tapa la puntuación del duelo');
      await snap('play'+mode+'-'+width);
    }
    if(mode===2){
      const x=await page.evaluate(()=>{device[1].axes[0]=1;tick();lab.step(.45);device[1].axes[0]=0;tick();return lab.match.ps[0].x;});
      assert.ok(x>1);
    }
    await page.evaluate(()=>{lab.step(55);tick()});
    assert.equal(await read('heading'),score>0?'¡Gana J1!':'¡Empate!');
    await snap('result'+mode);
    await launch('again');assert.match(await read('turnGoal'),/J1/);
    if(mode===3){
      await page.evaluate(()=>{lab.step(27);tick()});
      await launch('pass');
      await page.keyboard.down('ArrowUp');await page.keyboard.down('ShiftRight');
      await page.evaluate(()=>{lab.step(4.2);tick()});
      await page.keyboard.up('ShiftRight');await page.keyboard.up('ArrowUp');
      await page.evaluate(()=>{lab.step(23);tick()});
      assert.equal(await read('heading'),'¡Gana J2!');
    }else{
      await page.evaluate(()=>{lab.step(50);tick()});await launch('pass');
      await page.evaluate(()=>{lab.step(50);tick()});
      assert.equal(await read('heading'),'¡Empate!');
    }
    await click('exit');
    console.log('Turnos OK',mode,score,await read('mood'));
  }
  await click('solo');await launch('play');
  assert.ok(await page.locator('#turnGoal').isHidden());
  await page.evaluate(()=>{lab.step(52);tick()});
  assert.ok(await page.locator('#pass').count()===0);
  assert.deepEqual(errors,[]);
}finally{
  await browser.close();
  if(errors.length)console.error(errors);
}
