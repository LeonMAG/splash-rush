import test from 'node:test';
import assert from 'node:assert/strict';
import {Match,DT,idle} from '../src/sim.js';
import {itemPool,stepItems} from '../src/items.js';
import {prepareBall} from '../src/ball-physics.js';
import {secondJump} from '../src/aerial.js';
import {Vector3} from 'three';

await prepareBall();

function rig(t,options={}){
  const events=[];
  const m=new Match({map:'coast',mode:1,waves:false,balance:true,ride:'manual',
    emit:k=>events.push(k),...options});
  m.serveBall();events.length=0;
  t.after(()=>m.dispose());
  const p=m.ps[0];
  const step=(input={},n=1)=>{
    for(let i=0;i<n;i++){
      m.time+=DT;
      m.drive(p,{...idle,...input},DT);
    }
  };
  return {m,p,step,events};
}

test('Hull thrust follows the displayed deck normal, including a tilted or inverted ski',t=>{
  for(const angle of [0,-.8,Math.PI,4.2]){
    for(const [bank,pitch] of [[0,0],[.5,.4],[-.65,-.48],[.2,2.4],[2.5,0]]){
      const {m,p}=rig(t,{jumpStyle:'normal'});
      Object.assign(p,{angle,bank,pitch});
      secondJump(m,p,{lean:-1,trim:1});
      const axis=new Vector3(pitch,0,-bank);
      const normal=new Vector3(0,1,0);
      if(axis.lengthSq())normal.applyAxisAngle(axis.clone().normalize(),axis.length());
      normal.applyAxisAngle(new Vector3(0,1,0),angle);
      const actual=new Vector3(p.vx,p.vy,p.vz);
      const speed=m.driveStats.hullThrust+m.driveStats.hullTiltGain*Math.hypot(normal.x,normal.z);
      assert.ok(actual.distanceTo(normal.multiplyScalar(speed))<1e-10);
      assert.equal(p.flipAhead,0);assert.equal(p.flipRight,0);
    }
  }
});

test('A partial diagonal is weaker than a full one and the left stick cannot retarget it',t=>{
  function fly(weight){
    const {p,step,events}=rig(t);
    step({jump:true},30);step();
    step({jump:true,lean:.6*weight,trim:.8*weight,x:-1});
    const result={lateral:p.vx,ahead:-p.vz,lift:p.vy};
    const heading=[p.airX,p.airZ];
    step({x:1,lean:-1},3);step({jump:true,x:1,trim:-1});
    assert.deepEqual(heading,[p.airX,p.airZ]);
    assert.deepEqual(events,['jump','dodge']);
    return result;
  }
  const up=fly(0),part=fly(.5),full=fly(1);
  assert.ok(Math.abs(up.ahead)+Math.abs(up.lateral)<.01);
  assert.ok(full.lateral>6&&full.ahead>8&&up.lift>=part.lift&&part.lift>=full.lift);
  assert.ok(Math.abs(part.lateral*2-full.lateral)<.01);
  assert.ok(Math.abs(part.ahead*2-full.ahead)<.01);
});

test('The flip can place a football shot on either side or trade speed for a lob',t=>{
  function aim(lean,trim){
    const {m,p,step}=rig(t);
    Object.assign(p,{z:2.55,vz:-21.5,y:.55,vy:1,canFlip:true});
    step({lean,trim,jump:true});
    m.soccer(DT);
    assert.equal(m.b.last,0);
    return m.b;
  }
  const left=aim(-1,0),right=aim(1,0),scoop=aim(0,-1),nose=aim(0,1);
  assert.ok(left.vx< -9&&right.vx>9);
  assert.ok(Math.abs(left.vx+right.vx)<.02);
  assert.ok(scoop.vy>nose.vy+5&&-scoop.vz< -nose.vz*.55);
});

test('Volley accepts right-stick placement from both sides of the net',t=>{
  for(const id of [0,1]){
    const {m}=rig(t,{mode:0,local:true});
    const p=m.ps[id],s=id?-1:1;
    Object.assign(m.b,{x:0,z:s*8,y:4,last:-1});
    secondJump(m,p,{lean:.9,trim:.2});
    m.strike(p,{...idle,x:-s});
    assert.ok(s*m.b.vx>3&&s*m.b.vz<0);
  }
});

test('The second press works with either steering scheme and both pool types',t=>{
  for(const map of ['classic','coast'])for(const ride of ['manual','assist','map']){
    for(const jumpStyle of ['normal','flip']){
      const {p,step,events}=rig(t,{map,ride,mode:0,jumpStyle});
      step({jump:true},5);step();step({jump:true,lean:1});
      assert.equal(p.dodgeStyle,jumpStyle);
      assert.equal(p.canFlip,false);
      step();step({jump:true});
      assert.deepEqual(events,['jump','dodge']);
    }
  }
});

test('A small hop has a short recovery and cannot rearm before touching water',t=>{
  const {p,step,events}=rig(t);
  step({jump:true});
  while(p.y>0)step();
  step({},11);
  step({jump:true});
  assert.deepEqual(events,['jump','splash','jump']);
  step();
  Object.assign(p,{jumpLock:-1,y:.021,vy:-2,canFlip:false});
  step({jump:true});
  assert.equal(events.filter(n=>n==='jump').length,2);
});

test('Super jump is confined to crate sports, expires and only boosts one takeoff',t=>{
  for(const mode of [0,1,2,3])for(const map of ['coast','lagoon','storm']){
    assert.ok(!itemPool(mode,map,true).includes('spring'));
    assert.equal(itemPool(mode,map,true,true).includes('spring'),mode!==3);
  }
  function arm(){
    const game=rig(t);
    const {m,p}=game;
    p.item='spring';
    stepItems(m,DT,[{item:true}]);
    assert.equal(p.active,'spring');
    assert.equal(p.itemTime,8);
    return game;
  }
  function apex({step,p}){
    let high=0;
    for(let i=0;i<240;i++){
      step({jump:i<30});high=Math.max(high,p.y);
    }
    return high;
  }
  const charged=arm(),expired=arm();
  for(let i=0;i<961;i++)stepItems(expired.m,DT);
  const base=apex(expired),high=apex(charged);
  assert.ok(base>4.8&&base<5&&high>7.5&&high<8.5);
  assert.equal(charged.p.active,'');
  assert.equal(apex(charged),base);
  assert.equal(charged.events.filter(e=>e==='spring').length,1);
});

test('A stationary backflip can scoop a ball on the bow, never one escaping or abeam',t=>{
  for(const [x,z,vz,hit] of [[0,2.38,0,true],[2.38,0,0,true],[0,2.38,-4,false],[0,3.8,0,false]]){
    const {m,p,step}=rig(t);
    Object.assign(p,{z,y:.4,vy:1,canFlip:true});
    Object.assign(m.b,{x,vz});
    step({jump:true,trim:-1});
    m.soccer(DT);
    assert.equal(m.b.last===0,hit);
    if(x)assert.ok(m.b.vy<6); // Ordinary hull contact can still nudge it.
    else if(hit)assert.ok(m.b.vy>8&&p.vz>10);
  }
});

test('Flight and landing resolve identically at 30, 60 and 120 rendering frames per second',t=>{
  function sample(hz,jumpStyle){
    const {p,step,events}=rig(t,{jumpStyle});
    const result=[];
    for(let i=0;i<2.5*hz;i++){
      const time=i/hz;
      step({jump:time<.2||time>=1/3&&time<.4,lean:time<.4?.45:0,
        trim:time<.4?-.5:0,boost:time<.5},120/hz);
      if((i+1)%(hz/10)===0)result.push([p.x,p.y,p.z,p.pitch,p.bank,p.vy,p.tank]);
    }
    assert.ok(events.includes('dodge')&&events.includes('splash'));
    assert.equal(p.out,0);
    return result;
  }
  for(const style of ['flip','normal']){
    assert.deepEqual(sample(30,style),sample(60,style));
    assert.deepEqual(sample(60,style),sample(120,style));
  }
});

test('A fast deck cut carries sideways under boost and a counter input arrests the roll',t=>{
  function launch(speed,counter){
    const {m,p,step}=rig(t,{jumpStyle:'normal'});
    Object.assign(p,{z:58,vz:-speed,bank:.8,pitch:0,y:2,vy:1,canFlip:true});
    step({jump:true});
    const impulse=p.vx;
    assert.ok(p.bankRate>0);
    for(let i=0;i<36;i++){
      step({boost:true,lean:counter?-1:0});
      assert.ok(Math.hypot(p.vx,p.vz)<=m.driveStats.boostSpeed*1.12+.0001);
      if(!i&&counter)assert.ok(p.vx<impulse);
    }
    return {impulse,drift:p.vx,bank:p.bank};
  }
  const slow=launch(0,false),fast=launch(33,false),recover=launch(33,true);
  assert.ok(fast.impulse>slow.impulse+1.5);
  assert.ok(fast.drift>10&&fast.bank>.75);
  assert.ok(recover.bank<.16&&recover.drift<fast.drift-2);
});

test('Countersteering can save a late deck strike and its effects clear on landing',t=>{
  for(const sign of [-1,1])for(const counter of [false,true]){
    const {p,step,events}=rig(t,{jumpStyle:'normal'});
    step({jump:true},30);step({},130);
    Object.assign(p,{bank:sign*70*Math.PI/180,bankRate:0,pitch:0,pitchRate:0,vz:-24});
    for(let i=0;i<55&&p.y>0&&!p.out;i++){
      step({jump:i===0,lean:counter?-sign:0});
    }
    assert.equal(p.y,0);
    assert.equal(p.out>0,!counter);
    assert.equal(p.flip,0);
    assert.equal(p.dodgeStyle,null);
    assert.equal(events.at(-1),counter?'splash':'capsize');
  }
});

test('Volley responds to the deck at impact while the original thrust stays fixed',t=>{
  for(const id of [0,1]){
    const {m}=rig(t,{mode:0,local:true,jumpStyle:'normal'});
    const p=m.ps[id],s=id?-1:1;
    Object.assign(p,{y:.71,bank:.4});
    secondJump(m,p,idle);
    const launch=p.airX;
    for(const direction of [1,-1]){
      Object.assign(m.b,{x:0,z:s*8,y:4,last:-1});
      p.bank=direction*.85;
      m.strike(p,idle);
      assert.ok(direction*s*m.b.vx>2&&s*m.b.vz<0);
      assert.equal(p.airX,launch);
    }
  }
});

test('A diagonal hull thrust reaches a dropping pass without an enlarged contact radius',t=>{
  const {m,p}=rig(t,{jumpStyle:'normal'});
  m.cpu=()=>idle;m.time=7.5;
  Object.assign(p,{z:58,vz:-11});
  Object.assign(m.b,{x:6.65,z:28,y:7,vy:10.7,vz:0});
  // Standard pad input (.84, .50) after the .19 per-axis deadzone.
  for(let i=0;i<175;i++){
    const aim=i>=54&&i<96;
    m.step(DT,{...idle,throttle:1,jump:i>=54&&i<84||i>=90&&i<100,
      boost:i>=54&&i<92,lean:aim?.65/.81:0,trim:aim?.31/.81:0});
    if(i===89)assert.ok(p.canFlip&&p.y>0);
    if(i===90){
      const cut=Math.atan2(p.vx,-p.vz)*180/Math.PI;
      assert.ok(cut>20&&cut<23);
    }
    if(m.b.last===0){
      assert.ok(i>=128&&i<137&&p.y>6);
      assert.ok(m.b.vx>19&&m.b.vz<0);
      assert.ok(Math.hypot(m.b.vx,m.b.vy,m.b.vz)<=34.001);
      return;
    }
  }
  assert.fail('Missed the dropping pass');
});
