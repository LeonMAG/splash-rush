import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1366,height:768},deviceScaleFactor:1});
const errors=[];page.on('pageerror',err=>errors.push(err.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,480))});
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
const snap=async label=>{await page.screenshot({path:'qa/v5-'+label+'.jpg',type:'jpeg',quality:92,timeout:14000})};
try{
  await page.goto(new URL('../dist/laboratorio.html',import.meta.url).href);
  await page.evaluate(()=>document.fonts.ready);
  await page.addStyleTag({content:'*, *::before,*::after{animation:none!important;transition:none!important}'});
  for(const [width,height] of [[1366,768],[390,844],[844,390],[1024,768]]){await page.setViewportSize({width,height});await snap('home'+width);}
  await page.setViewportSize({width:1366,height:768});
  const run=fn=>page.evaluate(fn);
  const click=id=>page.evaluate(id=>document.getElementById(id).click(),id);
  await click('mapChoice');await snap('maps');await click('map-coast');
  const requested=process.argv.slice(2),all=['coast','lagoon','storm'].flatMap(k=>Array.from({length:6},(_,i)=>k+'-'+i));
  for(const spec of requested.length?requested:[...all,'storm-0-local','coast-1-local','lagoon-4-local','storm-5-local']){
    const [map,m,local]=spec.split('-'),mode=Number(m);
    await page.evaluate(({map,mode,local})=>{
      const click=id=>document.getElementById(id).click();control([]);
      if(lab.state==='playing'){click('pause');click('exit');}
      click('mapChoice');click('map-'+map);click('sport-'+mode);click(local?'local':'cpu');click('play');tick();tick();
    },{map,mode,local});
    await page.waitForFunction(()=>lab.state==='playing'||lab.state==='home',null,{polling:50,timeout:14000});
    assert.equal(await run(()=>lab.state),'playing',spec+' '+errors.join(', '));
    assert.deepEqual(await run(()=>[lab.match.map,lab.match.halfX,lab.match.halfZ,lab.match.local]),[map,mode===0?16:[1,4,5].includes(mode)?64:32,mode===0?24:[1,4,5].includes(mode)?104:52,!!local]);
    await run(()=>{lab.step(3.43);tick(.016)});
    console.log(spec,await run(()=>[lab.match.mode,lab.match.halfX,lab.match.map,lab.view.renderer.info.render.calls]));
    await snap(spec);
    await run(()=>{advance(.71,['KeyW','ShiftLeft']);});await snap(spec+'-speed');
    await run(()=>{advance(.47,['KeyW','ShiftLeft','Space']);});await snap(spec+'-jump');
    await run(()=>{control([]);lab.step(4.2);tick(.03)});await snap(spec+'-play');
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
