import test from 'node:test';
import assert from 'node:assert/strict';
import {directShot} from '../src/shot-control.js';
import {ShotPractice} from '../src/shot-practice.js';
import {readTrial} from '../src/shot-options.js';
import {Match,DT,R} from '../src/sim.js';
import {prepareBall} from '../src/ball-physics.js';
import {secondJump} from '../src/aerial.js';
await prepareBall();

const {atan2,abs,hypot,PI}=Math;

// Hold the bow angle, contact height and local offset constant while the
// hull moves. Use the actual 120 Hz flight, ball solver and contact handler.
function strike({style='combo',lean=.5,bank=.25,age=6,offset=0,cross=0,
  wet=false,reverse=false,other=false,correction=0,lateLean=lean,duel=false,
  trim=0,extra={},jumpStyle='normal',approach=26}={}){
  let directed;
  const m=new Match({map:'coast',mode:1,balance:true,longPitch:true,shotStyle:style,
    ride:'manual',jumpStyle,local:true,waves:false,...extra,
    emit:(name,id,info)=>{if(name==='directed')directed=info.style;}});
  try{
    m.serveBall();
    const p=m.ps[other?1:0],sgn=other?-1:1;
    Object.assign(p,{x:0,z:0,y:wet?0:1,vy:0,vz:-sgn*approach,angle:other?PI:0,
      lean,bank,correction,canFlip:!wet});
    if(!wet){
      secondJump(m,p,{lean,trim});
      for(let i=0;i<age;i++)m.drive(p,{x:0,z:0,lean:lateLean,trim},DT);
    }
    const b=m.b;
    Object.assign(b,{x:p.x+sgn*(offset-cross*DT),z:p.z-sgn*(wet?2.36:2.75),y:p.y+R,vx:sgn*cross});
    if(duel)Object.assign(m.ps[1],{x:b.x,z:b.z-2.36,y:p.y,vz:21});
    if(reverse)m.ps.reverse();
    m.soccer(DT);
    return {hits:m.rally,angle:atan2(sgn*b.vx,-sgn*b.vz)*180/PI,speed:hypot(b.vx,b.vz),
      curve:b.curve,lift:b.vy,directed};
  }finally{m.dispose();}
}

test('Trials are opt-in and only change open Football and Premier',()=>{
  assert.deepEqual(readTrial('?shot=constructor'),{practice:false,active:false,longPitch:false,shotStyle:'free'});
  assert.deepEqual(readTrial('?shot=combo&pitch=long'),{practice:false,active:true,longPitch:true,shotStyle:'combo'});
  assert.equal(readTrial('?pitch=long').shotStyle,'free');
  for(const extra of [{reef:true},{mode:0},{map:'classic'},{balance:false}]){
    const m=new Match({map:'coast',balance:true,mode:1,shotStyle:'combo',...extra});
    assert.equal(m.shotStyle,'free');
  }
  assert.equal(strike({extra:{premier:true}}).directed,'air');
  assert.equal(strike({extra:{reef:true}}).directed,undefined);
});

test('Holding the rail shapes a water pass without requiring a jump',()=>{
  for(const style of ['rail','combo']){
    const right=strike({wet:true,lean:1,bank:.48,style});
    const left=strike({wet:true,lean:-1,bank:-.48,style});
    assert.equal(right.directed,'rail');
    assert.ok(right.angle>9&&right.angle<14&&abs(right.angle+left.angle)<.001);
    for(const opts of [{lean:0},{bank:0},{bank:-.5},{correction:-1},{approach:1},{extra:{ride:'assist'}}]){
      const wet={wet:true,...opts};
      assert.deepEqual(strike({...wet,style}),strike({...wet,style:'free'}));
    }
  }
  assert.deepEqual(strike({style:'rail'}),strike({style:'free'}));
});

test('Aim on the second press narrows the spray from offset and crossing passes',()=>{
  for(const key of ['offset','cross']){
    const d=key==='offset'?.8:12;
    const spread=style=>[-d,0,d].map(v=>strike({[key]:v,style}).angle);
    const a=spread('free'),b=spread('combo');
    assert.ok(10<b[0]&&b[0]<b[1]&&b[1]<b[2]&&b[2]<17);
    assert.ok(b[2]-b[0]<(a[2]-a[0])*.25);
  }
});

test('The cut mirrors for both riders, keeps the lift and speed budget and scales with stick travel',()=>{
  for(const other of [false,true])for(const jumpStyle of ['normal','flip']){
    let last=0;
    for(const lean of [.25,.5,.75,1]){
      const bank=lean*.48;
      const shot={lean,bank,other,jumpStyle};
      const right=strike(shot),left=strike({...shot,lean:-lean,bank:-bank});
      const free=strike({...shot,style:'free'});
      assert.equal(right.directed,'air');
      assert.ok(abs(right.angle+left.angle)<.001&&right.angle>last);
      assert.ok(abs(right.speed-free.speed)<1e-6&&abs(right.lift-free.lift)<1e-6);
      assert.ok(abs(right.curve)<=abs(free.curve));
      last=right.angle;
    }
  }
});

test('The direction commits on the second press and expires smoothly before a late contact',()=>{
  const early=strike({age:6,lateLean:-1});
  assert.ok(early.angle>9);
  // Hold the normal and bow fixed. In flight, the unguided deck continues
  // to roll, so the gap from an unguided shot can widen as control fades.
  const p={id:0,y:1,angle:0,shot:{x:.5,z:-.866}};
  const weight=ticks=>directShot({shotStyle:'combo'},{...p,flip:.46-ticks*DT},0,-1,0,-1,25)?.weight||0;
  assert.ok(abs(weight(0)-weight(12))<1e-8);
  assert.ok(weight(12)>weight(18)&&weight(18)>weight(24)&&weight(24)>0);
  assert.equal(weight(27),0);
  assert.deepEqual(strike({age:27}),strike({age:27,style:'free'}));
  assert.deepEqual(strike({lean:0}),strike({lean:0,style:'free'}));
});

test('A 50:50, an unearned side glance and a missed jump cannot be steered',()=>{
  for(const params of [{duel:true},{duel:true,reverse:true},{offset:4},{approach:0,age:0,bank:0}]){
    const free=strike({...params,style:'free'});
    assert.deepEqual(strike(params),free);
  }
  assert.equal(directShot({shotStyle:'combo'},{id:0,y:0,lean:1,bank:.4,angle:0},1,0,1,0,30),undefined);
  assert.equal(strike({duel:true}).hits,1);
  assert.equal(strike({offset:4}).hits,0);
});


test('Practice repeats a missed feed, then counts three goals with the ordinary solver',t=>{
  const trial=readTrial('?pitch=long&drill=shots');
  assert.equal(trial.practice,true);
  const hits=[];
  const m=new ShotPractice({mode:1,map:'coast',balance:true,ride:'manual',jumpStyle:'normal',...trial,
    emit:(name,id,o)=>{if(name==='directed')hits.push(o.style);}});
  t.after(()=>m.dispose());
  m.serveBall();
  for(let i=0;i<5/DT;i++)m.step(DT);
  assert.equal(m.feedAt,null);
  for(let i=0;i<10/DT&&!m.round;i++)m.step(DT,{x:0,z:0,throttle:1,helmX:1});
  assert.deepEqual(m.score,[0,1]);
  const goals=[];
  for(let i=0;i<26/DT&&m.phase!=='over';i++){
    const d=m.feedAt===null?-100:m.time-m.feedAt-.66;
    const lean=d>=-.11&&d<.26?(goals.length%2?-.68:.68):0;
    const jump=d>=0&&d<.1||d>=.14&&d<.18;
    m.step(DT,{x:0,z:0,throttle:1,lean,jump});
    if(m.score[0]>goals.length)goals.push(m.b.x);
  }
  assert.equal(m.phase,'over');
  assert.deepEqual(m.score,[3,1]);
  assert.deepEqual(hits,['air','air','air']);
  assert.ok(goals[0]>6&&goals[1]<-6&&goals[2]>6);
  assert.equal(m.drops.length,0);
});
