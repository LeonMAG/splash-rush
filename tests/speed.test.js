import test from 'node:test';
import assert from 'node:assert/strict';
import {DT,Match,idle} from '../src/sim.js';
import {SR18,courses,driveStats} from '../src/craft-stats.js';
import {propel} from '../src/drive.js';

const gas={...idle,throttle:1};
function rig(mode=1,map='coast',options={}){
  const circuit={reset(){},update(){return {};}};
  const m=new Match({map,mode,circuit,local:true,balance:true,waves:false,...options});
  const p=m.ps[0];
  const home=p.z;
  return {m,p,run(n,input=gas){
    for(let i=0;i<n;++i){
      // Hold the test stand away from end walls even on a small court.
      p.z=home;
      m.time+=DT;
      m.drive(p,input,DT);
    }
    return -p.vz;
  }};
}

test('Each open and Classic sport selects its own fixed motor scale',()=>{
  const {court,pitch,circuit}=courses;
  for(const [mode,flags,open,classic] of [
    [0,{},court,court],[1,{},pitch,court],[1,{reef:true},pitch,court],
    [1,{premier:true},pitch,circuit],[2,{},circuit,court],[3,{},circuit,court]
  ]){
    for(const [map,scale] of [['coast',open],['classic',classic]]){
      const {m}=rig(mode,map,flags);
      const stats=m.driveStats;
      assert.ok(Object.isFrozen(stats)&&Object.isFrozen(scale));
      assert.equal(stats.cruise,scale.cruise);
      assert.equal(stats.topSpeed,scale.cruise*1.5);
      assert.ok(stats.topSpeed<stats.boostSpeed&&stats.boostSpeed<stats.overdriveSpeed);
      m.begin();
      assert.equal(m.driveStats,stats);
    }
  }
  assert.ok(Object.isFrozen(courses)&&Object.isFrozen(SR18));
  const setup={open:true,mode:1};
  const other=driveStats(setup,{...SR18,acceleration:1.55,speedRatio:1.32});
  assert.ok(other.acceleration>SR18.acceleration);
  assert.ok(other.topSpeed<driveStats(setup).topSpeed);
  assert.equal(SR18.speedRatio,1.5);
});

test('The launch stays heavy while a straight run reaches the higher limit without fuel',()=>{
  for(const [mode,top,seconds] of [[1,32.25,2.47],[3,23.475,2.06],[0,18.675,1.57]]){
    const {m,p,run}=rig(mode);
    let time90,previous=0;
    for(let i=1;i<=1440;i++){
      const v=run(1);
      assert.ok(v>=previous&&v<=top+1e-10);
      if(i===30)assert.ok(Math.abs(v-m.driveStats.cruise*1.26*.25)<1e-9);
      if(i===60)assert.ok(v<top*.45);
      if(!time90&&v>=top*.9)time90=i*DT;
      previous=v;
    }
    assert.ok(Math.abs(time90-seconds)<.01);
    assert.ok(top-previous<.002);
    assert.equal(p.tank,100);
    assert.equal(p.boost,false);
    const original=rig(mode,'coast',{balance:false});
    assert.ok(Math.abs(original.run(300,{...idle,z:-1})-top/1.5)<.001);
  }
});

test('Partial trigger keeps close control, turbo and overdrive still pull ahead',()=>{
  const {run,p}=rig();
  for(const [throttle,target] of [[.5,10.75],[.75,21.5],[1,32.25]]){
    assert.ok(Math.abs(run(960,{...idle,throttle})-target)<.01);
  }
  assert.ok(run(150,{...gas,boost:true})>38);
  assert.ok(p.tank<70);
  p.overdrive=3;
  const before=p.tank;
  assert.ok(run(150,{...gas,boost:true})>46.5);
  assert.equal(p.tank,before);
  assert.ok(run(180,gas)<33);
  assert.ok(run(60,{...idle,brake:1})<1);
});

test('The extra top end needs water contact and cannot be banked by waiting',()=>{
  const {m,p,run}=rig();
  run(720,idle);
  assert.ok(run(1)<.23);
  p.vz=-m.driveStats.cruise;
  const airborne=run(100,{...gas,jump:true});
  assert.ok(p.y>0);
  assert.equal(airborne,m.driveStats.cruise);
  const still=rig();
  still.run(4,{...idle,jump:true});
  still.run(1,idle);
  assert.ok(still.run(1,{...idle,jump:true})<9);
});

test('Inside lean redirects momentum on a wet turn without injecting speed',()=>{
  const {m}=rig();
  function turn(carve,lean,{air=0,yaw=-.02,throttle=1}={}){
    const p={vx:0,vz:-30,y:air,vy:0,angle:0,lean,carve,flip:0,impact:0,kickTime:0};
    for(let i=0;i<60;i++){
      p.angle+=yaw;
      const before=Math.hypot(p.vx,p.vz);
      propel(p,{throttle},DT,m.driveStats.cruise,m.driveStats,0,yaw);
      if(!throttle)assert.ok(Math.hypot(p.vx,p.vz)<=before+1e-10);
    }
    return [p.vx,p.vz];
  }
  const neutral=turn(0,0),inside=turn(1,1);
  assert.ok(inside[0]>neutral[0]+4);
  assert.ok(Math.hypot(...inside)>Math.hypot(...neutral)+3);
  assert.deepEqual(turn(1,-1),neutral);
  assert.deepEqual(turn(1,1,{yaw:0}),turn(0,0,{yaw:0}));
  assert.deepEqual(turn(1,1,{air:2}),turn(0,0,{air:2}));
  assert.ok(Math.hypot(...turn(1,1,{throttle:0}))<30);
  const mirror=turn(1,-1,{yaw:.02});
  assert.equal(mirror[0],-inside[0]);assert.equal(mirror[1],inside[1]);
});

test('Leaning into a right-angle cut moves the rider farther along the new line',()=>{
  function cut(side,lean){
    const {m,p}=rig();
    p.vz=-30;
    for(let i=0;i<48;i++){
      m.time+=DT;
      m.drive(p,{...gas,x:side,lean},DT);
    }
    assert.equal(p.out,0);
    return {travel:side*p.x,speed:Math.hypot(p.vx,p.vz)};
  }
  for(const side of [-1,1]){
    const upright=cut(side,0),inside=cut(side,side*.7),outside=cut(side,-side*.7);
    assert.ok(inside.travel>upright.travel+1.5);
    assert.ok(inside.speed>upright.speed+4&&inside.speed<30);
    assert.equal(outside.speed,upright.speed);
  }
});
