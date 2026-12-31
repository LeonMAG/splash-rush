// Run from the repository root with an SR-18 lab build in dist.
// Drive the real game loop at 60 Hz. Only the clock and a standard pad are virtual.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const url=new URL('../dist/lab-SR18-Wake-Balance.html?pad=classic&camera=chase&ride=manual',import.meta.url);
const errors=[];
const arc=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const degrees=x=>Math.round(x*180/Math.PI*10)/10;
const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'no-preference'});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,200));});
  await page.context().setOffline(true);
  await page.addInitScript(()=>{
    let now=0,tasks=[];
    window.requestAnimationFrame=fn=>tasks.push(fn);
    window.tick=()=>{
      const work=tasks;tasks=[];now+=1000/60;
      for(const draw of work)draw(now);
    };
    performance.now=()=>now;
    const pad={id:'GameSir Nova Lite (simulated)',index:0,connected:true,mapping:'standard',
      axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    window.button=(index,pressed)=>{pad.buttons[index]={pressed,value:Number(pressed)};};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
  });
  await page.goto(url.href);
  await page.waitForFunction(()=>window.lab!==undefined,null,{polling:50});
  await page.evaluate(()=>{
    for(const id of ['mapChoice','map-coast','sport-1','cpu','play'])document.getElementById(id).click();
    tick();tick();
  });
  await page.waitForFunction(()=>lab.state==='playing',null,{polling:50});
  const setup=await page.evaluate(()=>{
    const {view,match:m}=lab;
    m.cpu=()=>({x:0,z:0});m.waves=false;
    lab.step(5.65);
    const p=m.ps[0];
    Object.assign(p,{x:0,z:24,angle:0,vx:0,vz:0});
    Object.assign(m.b,{x:0,z:47,y:1.18,vx:0,vy:0,vz:0});
    // Measure the world-space optical axis of the WebGL camera. UI flags
    // alone cannot tell an animated orbit from a one-frame cut.
    const render=view.renderer.render;
    let camera,draws=0;
    view.renderer.render=function(scene,cam){
      const result=render.call(this,scene,cam);
      camera=cam;draws++;
      return result;
    };
    window.sample=()=>{
      const before=draws;
      tick();
      if(draws===before||m.phase!=='live')throw Error('Missing live render');
      const matrix=camera.matrixWorld.elements;
      const rider=view.riderScreen(0);
      return {yaw:Math.atan2(matrix[8],matrix[10]),lock:m.ballCam,active:view.ballCam,
        riderVisible:rider.depth>=-1&&rider.depth<=1&&rider.x>0&&rider.x<innerWidth&&rider.y>0&&rider.y<innerHeight,
        angle:p.angle,z:p.z,reverse:p.reversing===true,speed:-Math.sin(p.angle)*p.vx-Math.cos(p.angle)*p.vz};
    };
    return [m.ride,m.map,m.ballCam];
  });
  assert.deepEqual(setup,['manual','coast',false]);
  const frames=n=>page.evaluate(n=>Array.from({length:n},()=>sample()),n);
  const pad=(index,held)=>page.evaluate(([i,v])=>button(i,v),[index,held]);
  const snap=label=>page.screenshot({path:'qa/orbit-reverse-'+label+'.jpg',quality:94});

  // Keep the ball directly astern. The two camera bearings differ by 180 degrees.
  let previous=(await frames(6)).at(-1);
  assert.ok(arc(previous.yaw,0)<.05);
  await snap('chase');
  async function toggle(key,locked,count,label){
    const from=previous.yaw;
    if(key==='Y')await pad(3,true);
    else await page.keyboard.press('c');
    const trace=[];
    for(const n of label?[5,4,count-9]:[count]){
      trace.push(...await frames(n));
      if(label)await snap(label+'-'+trace.length);
    }
    if(key==='Y')await pad(3,false);
    let peak=0,travel=0;
    for(const [i,s] of trace.entries()){
      const context=key+' frame '+(i+1)+' '+JSON.stringify(s);
      assert.equal(s.lock,locked,context);
      assert.ok(s.riderVisible&&arc(s.angle,0)<.01,context);
      const step=arc(previous.yaw,s.yaw);
      assert.ok(step<.42,context+' abrupt yaw change');
      peak=Math.max(peak,step);
      travel+=step;previous=s;
    }
    if(count>=24){
      assert.equal(previous.active,locked);
      assert.ok(arc(previous.yaw,locked?Math.PI:0)<.07,JSON.stringify(previous));
    }
    if(label){
      const halfway=arc(trace[8].yaw,from);
      assert.ok(halfway>.65&&halfway<2.5,label+' midpoint '+degrees(halfway));
      assert.ok(travel>3.05&&travel<3.35,label+' travel '+degrees(travel));
    }
    console.log(key,locked?'ball':'chase',count+' frames',{travel:degrees(travel),peak:degrees(peak)});
  }
  await toggle('Y',true,24,'to-ball');
  await toggle('C',false,24,'to-chase');
  // Reverse the orbit several times before it settles. A fresh switch
  // must start from the last displayed position, even on a different device.
  await toggle('Y',true,8);
  await toggle('C',false,4);
  await toggle('Y',true,6);
  await toggle('C',false,24);

  // In each pass the RT recovery from the standing test supplies real
  // forward momentum for the next braking test, with no reset in between.
  for(const key of ['LT','S']){
    await page.evaluate(()=>{Object.assign(lab.match.ps[0],{z:24,vx:0,vz:0});});
    let start=(await frames(2)).at(-1);
    for(const rolling of [false,true]){
      const label=key+(rolling?' moving':' standing');
      assert.ok(rolling?start.speed>5:Math.abs(start.speed)<.01,label);
      if(key==='LT')await pad(6,true);
      else await page.keyboard.down('s');
      const held=await frames(rolling?75:37);
      const engaged=held.findIndex(s=>s.reverse);
      const ms=Math.round((engaged+1)*1000/60);
      assert.ok(engaged>0,label+' missing brake interval or reverse');
      if(rolling){
        assert.ok(held[0].speed>0&&held[0].speed<start.speed,label+' brake first');
        assert.ok(engaged>10&&held[engaged-1].speed<1.6,label+' reversed at speed');
      }else assert.ok(ms>=125&&ms<=205,label+' reverse engaged at '+ms+' ms');
      const end=held.at(-1);
      assert.ok(held.slice(engaged).every(s=>s.reverse),label+' reverse dropped');
      assert.ok(end.speed< -12&&end.speed> -16.2&&end.z>held[engaged].z,label+' reverse '+JSON.stringify(end));
      assert.equal(await page.locator('#turbo1 .skiSpeed span').isVisible(),true);
      if(!rolling)await snap('backing-'+key);
      if(key==='LT')await pad(6,false);
      else await page.keyboard.up('s');
      const released=await frames(3);
      assert.ok(!released[0].reverse&&released.at(-1).speed>=end.speed,label+' release');
      assert.equal(await page.locator('#turbo1 .skiSpeed span').isVisible(),false);
      await pad(7,true);
      const recover=await frames(75);
      await pad(7,false);
      start=recover.at(-1);
      assert.ok(recover.every(s=>!s.reverse)&&start.speed>5,label+' forward recovery');
      console.log(label,{engagedMs:ms,reverseSpeed:end.speed.toFixed(2),resumedSpeed:start.speed.toFixed(2)});
    }
  }
  assert.deepEqual(errors,[]);
  console.log('PASS',browser.version(),'orbit toggles and reverse');
}finally{await browser.close();}
