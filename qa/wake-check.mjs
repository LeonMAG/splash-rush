// Build with node build.mjs --dev, then node build.mjs --dev --wake.
// Run the same controlled Premier sequence with both optical settings.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';

const browser=await chromium.launch({channel:'chrome'});
async function ride(enabled){
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,400));});
  await page.context().setOffline(true);
  await page.addInitScript(()=>{
    let seed=8148,now=0,tasks=[];
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    window.requestAnimationFrame=fn=>tasks.push(fn);
    window.tick=()=>{
      const work=tasks;
      tasks=[];
      now+=1000/30;
      for(const draw of work)draw(now);
    };
    performance.now=()=>now;
  });
  await page.goto(new URL('../dist/lab'+(enabled?'-Wake':'')+'.html',import.meta.url).href);
  await page.evaluate(()=>{
    document.querySelector('#mapNext').click();
    document.querySelector('#sport-5').click();
    document.querySelector('#play').click();tick();tick();
  });
  await page.waitForFunction(()=>lab.state==='playing',null,{polling:50});
  const result=await page.evaluate(()=>{
    const m=lab.match;
    lab.step(3.2);
    const frames=[],trace=[];
    // Start near the center with a descending ball crossing the hull's path.
    Object.assign(m.ps[0],{x:-3,z:18,angle:0,vz:-11});
    Object.assign(m.b,{x:-8,z:6,y:3,vy:-4,vx:12,vz:0});
    const key=(code,down)=>document.body.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true}));
    key('KeyW',true);key('ShiftLeft',true);
    for(let i=0;i<78;i++){
      if(i===11)key('KeyD',true);
      if(i===21)key('KeyW',false);
      if(i===28)key('ShiftLeft',false);
      if(i===34)key('KeyS',true);
      if(i===45)key('KeyD',false);
      if(i===55)key('Space',true);
      if(i===57)key('Space',false);
      tick();
      trace.push([m.time,m.phase,...m.score,...[...m.ps,m.b].flatMap(p=>[p.x,p.y,p.z,p.vx,p.vy,p.vz])]);
      if([18,37,52,74].includes(i))frames.push(lab.view.renderer.domElement.toDataURL('image/png').split(',')[1]);
    }
    return {frames,trace,map:m.map};
  });
  assert.equal(result.map,'lagoon');
  assert.deepEqual(errors,[]);
  for(const [i,png] of result.frames.entries())writeFileSync('qa/wake-'+(enabled?'on':'off')+'-'+i+'.png',png,'base64');
  await page.close();
  return result;
}
try{
  const a=await ride(false),b=await ride(true);
  assert.deepEqual(b.trace,a.trace);
  assert.ok(a.frames.every((image,i)=>image!==b.frames[i]));
  console.log('Identical simulation for 78 frames, distinct water images at all four checkpoints.');
}finally{await browser.close();}
