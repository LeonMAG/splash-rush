// Run from the repository root against an existing SR-18 lab build.
// Use a real solo match, real input events and the camera sent to WebGL.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';

const url=new URL('../dist/lab-SR18-Wake-Balance.html?camera=ball&ride=manual',import.meta.url);
const errors=[];
const delta=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const visible=({x,y,depth})=>x>0&&x<1&&y>0&&y<1&&depth>=-1&&depth<=1;

function check(label,s,settled=true){
  const context=label+' '+JSON.stringify(s);
  assert.ok(s.lock&&s.active&&s.phase==='live',context);
  assert.ok(visible(s.rider)&&visible(s.ball),context);
  assert.ok(Number.isFinite(s.yaw)&&delta(s.yaw,s.heading)<.001,context);
  if(settled){
    assert.ok(delta(s.yaw,s.bearing)<.55,context);
    assert.ok(Math.abs(s.ball.x-.5)<.2&&visible(s.top),context);
  }
}

async function start(page,map,sport){
  await page.context().setOffline(true);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,200));});
  await page.addInitScript(()=>{
    let now=0,tasks=[];
    window.requestAnimationFrame=fn=>tasks.push(fn);
    window.tick=()=>{const work=tasks;tasks=[];now+=1000/60;work.forEach(fn=>fn(now));};
    performance.now=()=>now;
  });
  await page.goto(url.href);
  await page.waitForFunction(()=>window.lab!==undefined,null,{polling:50});
  await page.evaluate(({map,sport})=>{
    const click=id=>document.getElementById(id).click();
    click('mapChoice');click('map-'+map);click('sport-'+sport);click('cpu');click('play');
    tick();tick();
  },{map,sport});
  await page.waitForFunction(()=>lab.state==='playing',null,{polling:50});
  const setup=await page.evaluate(()=>{
    const {match:m,view}=lab;
    let cam;
    const render=view.renderer.render;
    view.renderer.render=function(scene,camera){cam=camera;return render.call(this,scene,camera);};
    m.cpu=()=>({x:0,z:0});m.waves=false;
    lab.step(m.premier?3.9:5.65);
    const screen=({x,y,depth})=>({x:x/innerWidth,y:y/innerHeight,depth});
    window.inspectFrame=()=>{
      const p=m.ps[0],b=m.b;
      return {phase:m.phase,lock:m.ballCam,active:cam.userData.ballCam,yaw:cam.userData.helmYaw,
        heading:view.heading,bearing:Math.atan2(p.x-b.x,p.z-b.z),angle:p.angle,behind:b.z-p.z,
        rider:screen(view.riderScreen(0)),ball:screen(view.project(b.x,b.y,b.z)),
        top:screen(view.project(b.x,b.y+1.18,b.z))};
    };
    // Only the lens moves while staging a still. The crossing and scoring
    // tests below tick the normal input/physics/render loop instead.
    window.settle=()=>{
      for(let i=0;i<18;i++)view.draw(m,1/15,false,false);
      lab.step(0);
      return inspectFrame();
    };
    window.pose=([z,x,bz,y=1.18])=>{
      Object.assign(m.ps[0],{x:0,z,y:0,angle:0,vx:0,vz:0,vy:0});
      Object.assign(m.b,{x,z:bz,y,vx:0,vz:0,vy:0,curve:0});
      return settle();
    };
    return [m.map,m.mode,m.premier,m.local,m.ride,m.ballCam];
  });
  assert.deepEqual(setup,[map,sport>=4?1:sport,sport===5,false,'manual',true]);
}

const browser=await chromium.launch({channel:'chrome'});
try{
  for(const [name,map,sport,portrait=false] of [
    ['football','coast',1],['portrait','coast',1,true],['volley','coast',0],
    ['premier','coast',5],['reef','lagoon',4],['classic-premier','classic',5],['classic','classic',1],['classic-volley','classic',0]
  ]){
    const viewport=portrait?{width:390,height:844}:{width:1366,height:768};
    const page=await browser.newPage({viewport,hasTouch:portrait,isMobile:portrait});
    const snap=label=>page.screenshot({path:'qa/ball-camera-'+name+'-'+label+'.jpg',quality:94});
    await start(page,map,sport);
    const end=await page.evaluate(()=>lab.match.halfZ);
    const scenes=[
      ['lob',[13,-5,4,14]],
      ['behind',[7,3,end-3,sport===0?5:1.18]]
    ];
    if(sport===0)scenes.push(['net',[1.65,0,14]]);
    else scenes.push(['net',[-end+2,1,-end+18]]);
    if(sport!==0)scenes.unshift(['attack',[-end+16,2,-end+2]],['defend',[end-17,-2,end-2]]);
    for(const [label,pose] of scenes){
      const s=await page.evaluate(p=>window.pose(p),pose);
      await snap(label);
      console.log(name,label,'ball',s.ball.x.toFixed(3),s.ball.y.toFixed(3),'yaw',s.yaw.toFixed(3));
      check(name+' '+label,s);
    }
    if(name==='football'){
      await page.keyboard.press('c');
      const chase=await page.evaluate(()=>{tick();return settle();});
      await snap('chase');
      assert.ok(!chase.lock&&!chase.active&&delta(chase.yaw,chase.angle)<.08,JSON.stringify(chase));
      await page.keyboard.press('c');
      const locked=await page.evaluate(()=>{tick();return settle();});
      check('C restores ball camera',locked);
      assert.ok(delta(locked.yaw,chase.yaw)>2);
    }
    if(name==='football'||portrait){
      const first=await page.evaluate(()=>{
        const frame=pose([25,5,14]);
        lab.match.b.vz=25;
        return frame;
      });
      const frames=[first];
      for(const [label,count] of [['cross',30],['past',42]]){
        frames.push(...await page.evaluate(n=>Array.from({length:n},()=>{tick();return inspectFrame();}),count));
        await snap(label);
      }
      let peak=0;
      for(const [i,s] of frames.entries()){
        check(name+' crossing frame '+i,s,false);
        if(i)peak=Math.max(peak,delta(s.yaw,frames[i-1].yaw));
      }
      console.log(name,'crossing peak degrees/frame',(peak*180/Math.PI).toFixed(2));
      assert.ok(first.behind<0&&frames.at(-1).behind>5&&peak<.35);
      check(name+' after pass',frames.at(-1));
    }
    if(name==='football'){
      const point=await page.evaluate(()=>{
        const m=lab.match;
        pose([-m.halfZ+16,0,-m.halfZ+.22]);
        m.b.vz=-24;
        tick();tick();
        return [m.phase,...m.score];
      });
      await snap('goal');
      assert.deepEqual(point,['point',1,0]);
      const kickoff=await page.evaluate(()=>{lab.step(4.5);return settle();});
      await snap('restart');
      check('camera after goal and kickoff',kickoff);
    }
    await page.close();
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
