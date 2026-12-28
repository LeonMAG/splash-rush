import test from 'node:test';
import assert from 'node:assert/strict';
import {DT,Match,idle} from '../src/sim.js';
import {capsize,stepItems} from '../src/items.js';

const brake={...idle,brake:1};
const speed=p=>Math.hypot(p.vx,p.vz);
function setup(ride='manual',options={}){
  const circuit={reset(){},update(){return {score:0,done:false};}};
  const m=new Match({map:'coast',mode:1,ride,balance:true,waves:false,circuit,...options});
  const p=m.ps[0];
  m.time=5;m.phase='live';
  return {m,p,run(n,input=brake,rider=p){
    for(let i=0;i<n;++i){m.time+=DT;m.drive(rider,input,DT);}
  }};
}

test('Only continuous pressure for 160 ms near rest selects reverse',()=>{
  const {p,run}=setup();
  for(const cancel of [idle,{...brake,brake:.04},{...brake,throttle:.1},{...brake,boost:true}]){
    run(19);
    assert.ok(!p.reversing&&p.reverseHold>0);
    run(1,cancel);
    assert.equal(p.reverseHold,0);
    assert.equal(speed(p),0);
  }
  run(19);
  assert.equal(p.reversing,false);
  run(1);
  assert.equal(p.reversing,true);
  assert.ok(p.vz>0&&p.vz<.25);
  assert.equal(p.tank,100);
});

test('Full braking stops a top-speed run before backing up, including a sideways skid',()=>{
  for(const angle of [0,Math.PI/2,Math.PI]){
    const {m,p,run}=setup();
    p.vz=-m.driveStats.topSpeed;
    p.angle=angle;
    let stop=0,engage=0;
    for(let tick=1;tick<=120;tick++){
      const before=speed(p);
      run(1);
      if(p.reversing){engage=tick;break;}
      assert.ok(speed(p)<=before+1e-10);
      if(before>.25)assert.equal(p.reverseHold,0);
      if(!speed(p)&&!stop)stop=tick;
    }
    assert.ok(stop>0&&engage>stop&&engage*DT<1);
    if(angle===0){
      assert.equal(stop,91);
      assert.equal(engage,99);
    }
    assert.ok(p.vx*Math.sin(angle)+p.vz*Math.cos(angle)>0);
  }
});

test('Every SR-18 solo sport backs up along the stern at a quarter of its own top speed',()=>{
  for(const map of ['classic','coast'])for(const ride of ['manual','assist']){
    for(const sport of [{mode:0},{mode:1},{mode:1,premier:true},{mode:1,reef:true},{mode:2},{mode:3}]){
      const {p,m,run}=setup(ride,{map,...sport});
      const target=m.driveStats.topSpeed*.25;
      p.angle=.7;
      for(const pressure of [1,.5,.1]){
        // Keep the test lane clear of end walls and reef geometry.
        for(let i=0;i<320;i++){
          p.x=0;p.z=10;
          run(1,{...brake,brake:pressure});
          assert.ok(speed(p)<=target);
        }
        assert.ok(p.reversing&&!p.boost);
        assert.ok(Math.abs(p.vx-Math.sin(p.angle)*target*pressure)<.005);
        assert.ok(Math.abs(p.vz-Math.cos(p.angle)*target*pressure)<.005);
      }
    }
  }
});

test('The bars still turn the bow, releasing coasts and throttle takes over smoothly',()=>{
  for(const x of [-1,1]){
    const {p,run}=setup();
    run(110);
    const moving=p.vz;
    assert.ok(moving>7&&moving<8.1);
    run(1,{...brake,x});
    assert.ok(p.reversing&&x*p.angle<0&&x*p.vx<0);
    const angle=p.angle;
    run(1,idle);
    assert.equal(p.reversing,false);
    assert.ok(p.vz>moving*.95&&p.vz<moving);
    run(1,{...idle,throttle:1});
    assert.ok(p.vz>moving*.9);
    run(40,{...idle,throttle:1});
    assert.ok(p.vz<0);
    assert.equal(p.angle,angle);
  }
});

test('Holding both triggers, boost, or a crest pulse cancels reverse and its pending timer',()=>{
  for(const input of [{...brake,throttle:1},{...brake,boost:true},{...brake,boost:true,brake:.4}]){
    const {p,run}=setup();
    run(30);
    assert.ok(p.reversing);
    run(1,input);
    assert.ok(!p.reversing&&!p.reverseHold);
    run(90,input);
    assert.ok(!p.reversing&&!p.reverseHold);
  }
  const {p,run}=setup();
  p.tank=0;p.empty=true;
  run(60,{...brake,boost:true});
  assert.ok(!p.reversing&&!p.reverseHold);
  p.kickTime=.32;
  run(30);
  assert.ok(!p.reversing&&!p.reverseHold);
});

test('Air time, impacts and respawn cannot bank a gear change',()=>{
  const {m,p,run}=setup();
  run(19);
  run(1,{...brake,jump:true});
  assert.ok(p.y>0&&!p.reverseHold);
  for(let i=0;i<180&&p.y>0;i++){
    run(1);
    assert.ok(!p.reversing&&!p.reverseHold);
  }
  assert.equal(p.y,0);
  run(19);
  p.impact=.7;
  run(23);
  assert.ok(!p.reversing&&p.reverseHold<.02);
  run(24);
  assert.ok(p.reversing);
  capsize(m,p,1,.6);
  run(1);
  assert.ok(!p.reversing&&!p.reverseHold);
  for(let i=0;i<300&&p.out>0;i++)stepItems(m,DT);
  assert.equal(p.out,0);
  run(19);
  assert.ok(!p.reversing);
});

test('A following swell can carry the hull without making reverse cycle on and off',()=>{
  const {m,p,run}=setup('manual',{map:'classic',waves:true});
  m.time=14;m.wave=1;p.z=4;
  run(20);
  let peak=0;
  for(let i=0;i<230;i++){
    run(1);
    assert.ok(p.reversing);
    peak=Math.max(peak,p.vz);
  }
  assert.ok(peak>m.driveStats.topSpeed*.25);
  p.vz=-2;
  run(1);
  assert.ok(!p.reversing&&!p.reverseHold);
});

test('A hull collision clears the gear indicator in the contact tick',()=>{
  const {m,p,run}=setup('manual',{map:'classic'});
  run(30);
  assert.ok(p.reversing);
  Object.assign(m.ps[1],{x:p.x+2.35,z:p.z,vx:-15});
  m.soccer(DT);
  assert.ok(p.impact>0&&!p.reversing&&!p.reverseHold);
});

test('Bots, map controls, shared and legacy play have a brake only',()=>{
  for(const [ride,options,id] of [
    ['manual',{},1],['assist',{premier:true},2],['map',{},0],
    ['manual',{local:true},0],['assist',{local:true},1],['manual',{balance:false},0]
  ]){
    const {m,run}=setup(ride,options);
    const pilot=m.ps[id];
    run(90,brake,pilot);
    assert.equal(speed(pilot),0);
    assert.equal(pilot.reversing,false);
  }
  const {m,p,run}=setup();
  run(23);m.ride='map';run(1);
  assert.ok(!p.reversing&&!p.reverseHold);
  m.ride='assist';run(60);
  assert.ok(p.reversing);
  m.point(0);
  assert.ok(!p.reversing&&!p.reverseHold);
  m.begin();
  assert.equal(m.ps[0].reversing,false);
});
