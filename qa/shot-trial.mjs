// Run after node build.mjs --dev --sr18 --wake --balance.
// Repeat a central falling pass, changing only the direction of the lean.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const url=new URL('../dist/lab-SR18-Wake-Balance.html?pitch=long&shot=combo&pad=switch&ride=manual&jump=normal&camera=chase',import.meta.url);
const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage({viewport:{width:1366,height:768}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,200));});
  await page.context().setOffline(true);
  await page.addInitScript(()=>{
    localStorage.setItem('splashrush.language','es');
    let now=0,tasks=[];
    window.requestAnimationFrame=fn=>tasks.push(fn);
    performance.now=()=>now;
    const pad={id:'GameSir Nova Lite (simulated)',index:0,connected:true,mapping:'standard',
      axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
    window.run=(frames,lean=0,held=[])=>{
      pad.axes[2]=lean;
      pad.buttons.forEach((b,i)=>{b.pressed=held.includes(i);b.value=Number(b.pressed);});
      for(let i=0;i<frames;i++){
        const pending=tasks;tasks=[];now+=1000/60;
        for(const draw of pending)draw(now);
      }
    };
  });

  async function start(mode){
    await page.goto(url.href);
    await page.waitForFunction(()=>window.lab!==undefined,null,{polling:50});
    await page.evaluate(mode=>{
      run(2);
      for(const id of ['mapChoice','map-coast','sport-'+mode,'cpu','play'])document.getElementById(id).click();
      run(3);
    },mode);
    await page.waitForFunction(()=>lab.state==='playing',null,{polling:50});
    const field=await page.evaluate(()=>{
      const m=lab.match;
      return [m.premier,m.reef,m.halfX,m.halfZ];
    });
    assert.deepEqual(field,[mode===5,mode===4,...(mode===4?[64,104]:[80,168])]);
  }

  async function shoot(side){
    await start(1);
    const shot=await page.evaluate(side=>{
      const m=lab.match,p=m.ps[0],b=m.b;
      m.cpu=()=>({x:0,z:0});m.waves=false;
      p.z=39.45-m.halfZ;
      lab.step(6);
      if(m.phase!=='live'||m.shotStyle!=='combo')throw Error('Missing live shot trial');
      // Identical approach and ball drop. After this point, drive only with
      // the physical button positions and axes exposed by the browser.
      Object.assign(p,{vz:-25,item:'spring',rollTime:0});
      Object.assign(b,{z:23-m.halfZ,x:0,y:4.8,vx:0,vy:0,vz:0});
      const calls=[],emit=m.emit;
      m.emit=(name,id,data)=>{
        if(name==='directed')calls.push([id,data.style]);
        emit(name,id,data);
      };
      const stick=.8*side;
      run(11,0,[7]);run(7,stick,[7]);
      run(6,stick,[7,11]);run(2,stick,[7]);
      if(!p.canFlip||p.held||p.y<=0||m.rally)throw Error('First jump did not set up a clean pass');
      const press=m.time;
      run(1,stick,[7,11]);
      if(!p.secondSpin||!p.manualSpin||p.canFlip)throw Error('Second stick click did not launch');
      for(let i=0;i<6&&!m.rally;i++)run(1,stick,[7]);
      const message=document.getElementById('message');
      return {calls,label:message.hidden?'':message.textContent.trim(),delay:m.time-press,hits:m.rally,owner:b.last,angle:Math.atan2(b.vx,-b.vz)*180/Math.PI,
        lift:b.vy,pace:Math.hypot(b.vx,b.vy,b.vz),lean:p.lean,item:p.item};
    },side);
    assert.equal(shot.hits,1);
    assert.equal(shot.owner,0);
    assert.deepEqual(shot.calls,[[0,'air']]);
    assert.equal(shot.label,'Remate aéreo');
    assert.ok(shot.delay>0&&shot.delay<=.1);
    assert.ok(shot.lean*side>.6&&shot.angle*side>8&&shot.angle*side<45,JSON.stringify(shot));
    assert.equal(shot.item,'spring');
    await page.evaluate(()=>run(35,0,[7]));
    await page.screenshot({path:'qa/shot-trial-'+(side<0?'left':'right')+'.jpg',quality:94,animations:'disabled'});
    const finish=await page.evaluate(()=>{
      run(28,0,[7]);
      const m=lab.match;
      return {score:m.score,x:m.b.x};
    });
    assert.deepEqual(finish.score,[1,0]);
    assert.ok(side*finish.x>5);
    return {...shot,goalX:finish.x};
  }

  const left=await shoot(-1),right=await shoot(1);
  assert.ok(Math.abs(left.angle+right.angle)<.05);
  for(const key of ['delay','lift','pace'])assert.ok(Math.abs(left[key]-right[key])<.001,key);
  assert.ok(Math.abs(left.goalX+right.goalX)<.01);
  await start(5);
  await start(4);
  assert.deepEqual(errors,[]);
  console.log('PASS Switch Pro double jump, mirrored shots, Premier and Reef dimensions',{left,right});
}finally{await browser.close();}
