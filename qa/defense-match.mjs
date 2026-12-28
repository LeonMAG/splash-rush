// Dev build only. Inspect occlusion and the actual HUD with the same
// attacking play at several aspect ratios, independent of CPU tactics.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';

const browser=await chromium.launch({channel:'chrome'});
try{
  const errors=[];
  for(const [width,height,touch] of [[1366,768,false],[390,844,true],[844,390,true]]){
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch});
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,200));});
    await page.context().setOffline(true);
    await page.addInitScript(()=>{
      let tasks=[];
      window.requestAnimationFrame=fn=>tasks.push(fn);
      window.tick=()=>{const work=tasks;tasks=[];work.forEach(fn=>fn(performance.now()));};
    });
    await page.goto(new URL('../dist/lab-SR18-Wake-Balance.html?ride=map',import.meta.url).href);
    await page.waitForFunction(()=>window.lab!==undefined,null,{polling:50});
    await page.evaluate(()=>{
      document.querySelector('#sport-1').click();
      document.querySelector('#play').click();tick();tick();
    });
    await page.waitForFunction(()=>lab.state==='playing',null,{polling:50});
    await page.evaluate(()=>{
      const m=lab.match;
      m.cpu=()=>({x:0,z:0});m.waves=false;
      lab.step(5.2);
    });
    for(const [name,x,z,bx,bz,bvz] of [
      ['open',1,22,6,6,-14],['chase',5,70,0,85,14],['line',-7,97,5,100,16],
      ['clear',1,22,6,6,-14]
    ]){
      const pose=await page.evaluate(({x,z,bx,bz,bvz})=>{
        const {match:m,view}=lab;
        Object.assign(m.ps[0],{x,z,vz:18,vx:0,angle:Math.PI});
        Object.assign(m.b,{x:bx,z:bz,y:1.18,vz:bvz,vx:0});
        Object.assign(m.ps[1],{x:bx+2,z:bz-4,vz:16});
        for(let i=0;i<32;i++)view.draw(m,1/15,false,false);
        lab.step(0);
        const point=(x,y,z)=>{
          const s=view.project(x,y,z);
          const blocked=[...document.querySelectorAll('#touch > *,#turbo1')].some(control=>{
            const bounds=control.getBoundingClientRect();
            return s.x>bounds.left&&s.x<bounds.right&&s.y>bounds.top&&s.y<bounds.bottom;
          });
          return [s.x/innerWidth,s.y/innerHeight,s.depth,blocked];
        };
        return {posts:[point(-13,10,104),point(13,10,104),point(-13,0,104),point(13,0,104)],
          ball:point(bx,1.18,bz),rider:point(x,1,z),opponent:point(bx+2,1,bz-4)};
      },{x,z,bx,bz,bvz});
      const visible=([u,v,d])=>d>0&&d<1&&u>.01&&u<.99&&v>.01&&v<.99;
      await page.screenshot({path:'qa/home-'+width+'-'+name+'.jpg',quality:94});
      if(name==='line'||name==='chase'){
        assert.ok([...pose.posts,pose.ball,pose.rider,pose.opponent].every(visible));
        for(const target of [pose.ball,pose.rider,pose.opponent])assert.equal(target[3],false);
      }else assert.ok(!pose.posts.every(visible));
      console.log(width,name,pose.posts.at(-1),pose.ball);
    }
    await page.close();
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
