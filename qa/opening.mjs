import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1366,height:768},deviceScaleFactor:1});
const errors=[];page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)});page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,480))});
await page.context().setOffline(true);
await page.addInitScript(()=>{
  let todo=[],now=0;
  window.realFrame=requestAnimationFrame.bind(window);
  window.requestAnimationFrame=fn=>todo.push(fn);
  window.tick=(s=1/30)=>{now+=s*1000;const work=todo;todo=[];work.forEach(fn=>fn(now));};
  performance.now=()=>now;
  let seed=754895;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  window.pickID=id=>document.getElementById(id).click();
});
const snap=async label=>{await page.screenshot({path:'qa/'+(process.env.TAKE||'grid5')+'-'+label+'.jpg',type:'jpeg',quality:94,timeout:14000})};
const run=fn=>page.evaluate(fn);
try{
  await page.goto(new URL('../dist/laboratorio.html',import.meta.url).href);
  await page.evaluate(()=>document.fonts.ready);
  await page.addStyleTag({content:'*, *::before,*::after{animation:none!important;transition:none!important}'});
  for(const [map,mode,width,height] of [['coast',5,1366,768],['lagoon',0,1366,768],['storm',3,1366,768],['coast',4,390,844],['lagoon',1,844,390],['storm',2,1280,720]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>new Promise(resolve=>realFrame(()=>realFrame(()=>resolve()))));
    await page.evaluate(({map,mode})=>{
      if(lab.state==='playing'){pickID('pause');pickID('exit');}
      pickID('mapChoice');pickID('map-'+map);pickID('sport-'+mode);pickID('play');tick();tick();
    },{map,mode});
    await page.waitForFunction(()=>lab.state==='playing'||lab.state==='home',null,{polling:50,timeout:25000});
    assert.equal(await run(()=>lab.state),'playing',errors.join(' '));
    for(const t of [.43,1.05,1.28,1.52,2.52,3.8]){
      await page.evaluate(t=>{lab.step(Math.max(0,t-lab.match.time));},t);
      if(t<1.17)assert.equal(await page.locator('#opener').isVisible(),true);
      if(t===1.28)assert.equal(await page.locator('#wipe').isVisible(),true);
      if(t>2.5)assert.equal(await page.locator('#opener').isVisible(),false);
      if(mode===5||t===.43||t===2.52)await snap(map+mode+'-'+t);
    }
    console.log(map,mode,await run(()=>[lab.view.renderer.info.render.calls,lab.view.renderer.info.render.triangles]));
  }
  await run(()=>{pickID('pause');pickID('exit');pickID('prefs');pickID('opt-reduce');pickID('ok');pickID('play');tick();tick();});
  await page.waitForFunction(()=>lab.state==='playing',null,{polling:50,timeout:16000});
  for(const t of [.5,.8,1.1]){
    await page.evaluate(t=>lab.step(t),t);assert.ok(await page.locator('#opener').isHidden());assert.ok(await page.locator('#wipe').isHidden());
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
