// Run after node build.mjs --dev --sr18 --wake --balance.
// Clock the actual frame loop and Gamepad API path in Chrome. This measures
// simulated sample-to-physics latency, not USB/Bluetooth or display latency.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';

const browser=await chromium.launch({channel:'chrome'});
const near=(x,y,label)=>assert.ok(Math.abs(x-y)<1e-8,label+' ('+x+' vs '+y+')');
const results=[];

async function measure(ride){
  const page=await browser.newPage({viewport:{width:1024,height:576}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,200));});
  try{
    await page.context().setOffline(true);
    await page.addInitScript(()=>{
      let now=0,tasks=[];
      window.requestAnimationFrame=fn=>tasks.push(fn);
      performance.now=()=>now;
      window.frameAt=hz=>{
        const pending=tasks;
        tasks=[];now+=1000/hz;
        for(const draw of pending)draw(now);
      };
      const pad=window.testPad={id:'GameSir Nova Lite (simulated)',index:0,connected:true,
        mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
      window.samples=0;
      Object.defineProperty(navigator,'getGamepads',{value:()=>{samples++;return [pad];}});
    });
    const target=new URL('../dist/lab-SR18-Wake-Balance.html',import.meta.url);
    target.searchParams.set('ride',ride);
    await page.goto(target.href);
    await page.waitForFunction(()=>window.lab!==undefined,null,{polling:50});
    await page.evaluate(()=>{
      document.querySelector('#mapChoice').click();
      document.querySelector('#map-coast').click();
      document.querySelector('#sport-1').click();
      document.querySelector('#play').click();
      frameAt(60);frameAt(60);
    });
    await page.waitForFunction(()=>lab.state==='playing',null,{polling:50});
    assert.equal(await page.evaluate(()=>lab.match.ride),ride);
    for(const hz of [30,60,120]){
      const runs=await page.evaluate(hz=>{
        const m=lab.match,view=lab.view;
        const step=m.step,draw=view.draw;
        const trace={};
        let row;
        // Only isolate the opponent and swell. Controller sampling,
        // input decoding, integration and rendering all run normally.
        m.cpu=()=>({x:0,z:0});m.waves=false;
        m.step=function(dt,input,other){
          const p=this.ps[0],angle=p.angle,vx=p.vx;
          step.call(this,dt,input,other);
          const data={angle,yaw:p.angle-angle,bar:p.turn,vx:p.vx,dvx:p.vx-vx,
            speed:Math.hypot(p.vx,p.vz),throttle:input.throttle,brake:input.brake,
            lean:input.lean,trim:input.trim,jump:input.jump,item:input.item};
          if(!row.steps)row.first=data;
          row.last=data;row.steps++;
        };
        view.draw=function(match,...args){
          row.displayed=match.ps[0].angle;row.draws++;
          return draw.call(this,match,...args);
        };
        function pose(speed){
          m.begin();m.phase='live';m.wave=0;
          m.ps[0].vz=-speed;
          testPad.buttons[7]={pressed:speed>0,value:Number(speed>0)};
        }
        function sample(name,x,z=0){
          testPad.axes[0]=x;testPad.axes[1]=z;
          row=trace[name]={steps:0,draws:0};
          const before=samples;
          frameAt(hz);
          row.samples=samples-before;
        }
        try{
          pose(0);
          sample('still',1);sample('stillReverse',-1);sample('stillRelease',0);
          pose(0);sample('vertical',0,1);
          pose(0);sample('drift',.09);
          pose(0);sample('fine',.14);sample('fineReverse',-.14);
          pose(0);sample('diagonal',.14,-.96);
          pose(m.driveStats.topSpeed);
          sample('straight',0);sample('steer',1);
          // Keep the command for 100 ms before reversing, independent of Hz.
          for(let i=1;i<hz/10;i++)sample('hold'+i,1);
          sample('reverse',-1);
          for(let i=1;i<hz/10;i++)sample('reverseHold'+i,-1);
          sample('release',0);
          pose(m.driveStats.topSpeed);sample('fineThrottle',.14);
          // Keep the stick deflected through both clicks. At every render
          // rate the very first physics step must see the complete command.
          pose(0);
          testPad.axes[2]=1;testPad.axes[3]=-.5;
          testPad.buttons[7]={pressed:true,value:.75};
          testPad.buttons[11].pressed=true;sample('jump',0);
          testPad.buttons[11].pressed=false;sample('letGo',0);
          testPad.buttons[11].pressed=true;sample('jumpAgain',0);
          testPad.buttons[11].pressed=false;
          testPad.axes[2]=testPad.axes[3]=0;
          testPad.buttons[7]={pressed:false,value:0};
          testPad.buttons[6]={pressed:true,value:.5};
          testPad.buttons[5].pressed=true;sample('item',0);
          testPad.buttons[5].pressed=false;
          testPad.buttons[6]={pressed:false,value:0};
          return trace;
        }finally{m.step=step;view.draw=draw;}
      },hz);
      const label=ride+' '+hz+' Hz';
      for(const [name,r] of Object.entries(runs)){
        const frame=label+' '+name;
        assert.equal(r.samples,1,frame+' poll count');
        assert.equal(r.steps,120/hz,frame+' fixed-step count');
        assert.equal(r.draws,1,frame+' draw count');
        near(r.displayed,r.last.angle+r.last.yaw,frame+' rendered angle');
        if(name.startsWith('still'))near(r.last.speed,0,frame+' throttle closed');
      }
      const {still,stillReverse,stillRelease,vertical,drift,fine,fineReverse,diagonal,straight,steer,reverse,release,fineThrottle}=runs;
      for(const [r,sign] of [[still,-1],[stillReverse,1],[steer,-1],[reverse,1]]){
        assert.ok(sign*r.first.yaw>0&&sign*(r.displayed-r.first.angle)>0,label+' turn');
      }
      for(const r of [stillRelease,drift,straight,release]){
        near(r.first.yaw,0,label+' no residual yaw');
        near(r.displayed,r.first.angle,label+' heading held');
      }
      for(const r of [steer,reverse,release,fineThrottle])assert.equal(r.first.throttle,1,label+' full throttle');
      for(const name of ['jump','letGo','jumpAgain']){
        const input=runs[name].first;
        assert.equal(input.jump,name!=='letGo',label+' '+name);
        assert.ok(input.lean>.8&&input.trim>.2&&!input.item,label+' independent roll, pitch and jump');
        near(input.throttle,.75,label+' analog throttle');
        near(input.brake,0,label+' brake released');
      }
      const item=runs.item.first;
      assert.ok(item.item&&!item.jump&&!item.throttle&&!item.lean&&!item.trim,label+' independent item');
      near(item.brake,.5,label+' analog brake');
      if(ride==='map'){
        assert.ok(Math.abs(vertical.first.yaw)>0,label+' absolute heading');
        for(const r of [fine,fineReverse,fineThrottle])near(r.first.yaw,0,label+' map dead zone');
      }else{
        near(vertical.first.yaw,0,label+' isolated vertical axis');
        near(fine.first.yaw,diagonal.first.yaw,label+' no Y coupling');
        assert.ok(fine.first.yaw<0&&fineReverse.first.yaw>0&&fineThrottle.first.yaw<0,label+' fine steering');
        near(steer.first.bar,1,label+' initial command');
        near(reverse.first.bar,-1,label+' reverse command');
        near(release.first.bar,0,label+' release');
        // Momentum persists. Its change must respond immediately, while
        // velocity itself must not jump to the opposite side.
        assert.ok(steer.first.dvx>0&&reverse.first.dvx<0&&reverse.first.vx>0,label+' lateral impulse');
      }
      const round=x=>Number(x.toFixed(4));
      const measurement={reverseBar:round(reverse.first.bar),releaseBar:round(release.first.bar),
        firstYawDeg:round(steer.first.yaw*180/Math.PI),
        reverseYawDeg:round(reverse.first.yaw*180/Math.PI),releaseYawDeg:round(release.first.yaw*180/Math.PI),
        fineYawDeg:round(fineThrottle.first.yaw*180/Math.PI),reverseDeltaVx:round(reverse.first.dvx),
        retainedVx:round(reverse.first.vx)};
      const baseline=results.find(r=>r.ride===ride);
      if(baseline)for(const key of Object.keys(measurement)){
        assert.equal(measurement[key],baseline[key],label+' rate dependence in '+key);
      }
      results.push({ride,hz,...measurement});
    }
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}
try{
  for(const ride of ['manual','assist','map'])await measure(ride);
  console.table(results);
  console.log('PASS',browser.version(),'first tick and draw at 30, 60 and 120 Hz');
}finally{await browser.close();}
