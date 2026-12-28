// Inspect full turns, landmarks and switching controls without restarting.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome'});
try{
  const errors=[];
  for(const [width,height,touch] of [[1366,768,false],[390,844,true],[844,390,true]]){
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch});
    await page.context().setOffline(true);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,200));});
    await page.addInitScript(()=>{
      let now=0,tasks=[];
      window.requestAnimationFrame=fn=>tasks.push(fn);
      window.tick=()=>{const work=tasks;tasks=[];now+=1000/60;work.forEach(fn=>fn(now));};
      performance.now=()=>now;
    });
    const snap=label=>page.screenshot({path:'qa/helm-'+width+'-'+label+'.jpg',quality:94});
    await page.goto(new URL('../dist/lab-SR18-Wake-Balance.html?camera=chase',import.meta.url).href);
    await page.waitForFunction(()=>window.lab!==undefined,null,{polling:50});
    await page.evaluate(()=>{
      document.querySelector('#sport-1').click();
      document.querySelector('#play').click();tick();tick();
    });
    await page.waitForFunction(()=>lab.state==='playing',null,{polling:50});
    await page.evaluate(()=>{
      const m=lab.match;
      m.cpu=()=>({x:0,z:0});m.waves=false;
      lab.step(5.5);
    });
    assert.equal(await page.evaluate(()=>lab.match.ride),'manual');
    for(const [name,x,z,angle,bx,bz] of [
      ['open',0,50,0,0,23],['right',0,35,-Math.PI/2,36,32],
      ['behind',0,32,Math.PI,12,-5],['net',0,100,0,3,80],
      ['far',2,-100,Math.PI,0,-80],['side',60,0,Math.PI/2,40,0]
    ]){
      if(touch&&!['open','behind'].includes(name))continue;
      const pose=await page.evaluate(({x,z,angle,bx,bz})=>{
        const {match:m,view}=lab;
        Object.assign(m.ps[0],{x,z,vz:0,vx:0,angle});
        Object.assign(m.b,{x:bx,z:bz,y:1.18,vz:0,vx:0});
        Object.assign(m.ps[1],{x:bx+3,z:bz-4});
        for(let i=0;i<8;i++)view.draw(m,1/15,false,false);
        lab.step(0);
        const point=view.project(x,1,z);
        return {x:point.x/innerWidth,y:point.y/innerHeight,yaw:view.heading,
          arrow:!document.querySelector('#direction').hidden};
      },{x,z,angle,bx,bz});
      await snap(name);
      console.log(width,name,pose);
      assert.ok(Math.abs(pose.x-.5)<.065&&pose.y>.48&&pose.y<.85);
      if(name==='behind')assert.equal(pose.arrow,true);
    }
    await page.evaluate(()=>document.querySelector('#pause').click());
    const time=await page.evaluate(()=>lab.match.time);
    await page.evaluate(()=>document.querySelector('#ride').click());
    await page.waitForTimeout(330);
    await snap('pause');
    assert.equal(await page.evaluate(()=>lab.match.ride),'assist');
    await page.evaluate(()=>{document.querySelector('#resume').click();lab.step(0);});
    assert.equal(await page.evaluate(()=>lab.match.time),time);
    assert.equal(await page.locator('#leanTouch').isVisible(),touch);
    await page.keyboard.press('v');
    assert.equal(await page.evaluate(()=>lab.match.ride),'map');
    await page.keyboard.press('v');
    assert.equal(await page.evaluate(()=>lab.match.ride),'manual');
    assert.equal(await page.locator('#leanTouch').isVisible(),touch);
    await page.close();
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
