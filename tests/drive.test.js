import test from 'node:test';
import assert from 'node:assert/strict';
import {Match,DT,idle} from '../src/sim.js';
import {crestDistance} from '../src/swell.js';
import {capsize,stepItems} from '../src/items.js';
import {CREST_WINDOW} from '../src/drive.js';

function setup(options={}){
  const events=[];
  const m=new Match({map:'coast',mode:1,local:true,balance:true,waves:false,
    emit:name=>events.push(name),...options});
  const p=m.ps[0];
  m.time=6;m.breakerGrace=0;m.phase='live';
  const step=(input=idle,n=1)=>{
    for(let i=0;i<n;++i){m.time+=DT;m.drive(p,{...idle,...input},DT);}
    return Math.hypot(p.vx,p.vz);
  };
  return {m,p,step,events};
}
const gas={throttle:1};

test('The rudder can steer in place. Throttle builds speed, coasts and brakes separately',()=>{
  const {p,step}=setup();
  assert.equal(step({x:1,throttle:0},120),0);
  assert.ok(p.angle< -1.5);
  assert.ok(step(gas,30)<7);
  const middle=step(gas,30);
  assert.ok(middle>11&&middle<14);
  assert.ok(step(gas,90)>19);
  assert.ok(step({throttle:0},60)>11);
  assert.ok(step({brake:1},60)<.4);
  assert.ok(Math.abs(step({throttle:.5},240)-10.75)<.25);
  const before=p.vx;
  step({x:-1,throttle:1});
  assert.ok(p.vx>before*.94);
});
test('Auto throttle from WASD matches a held trigger, independent of right-stick lean',()=>{
  const pad=setup(),keys=setup();
  for(let i=0;i<140;i++){
    pad.step({throttle:1,lean:.34});
    keys.step({z:-1});
    assert.equal(pad.p.z,keys.p.z);
  }
  assert.notEqual(pad.p.bank,keys.p.bank);
});

function flight(hold,boost=false){
  const {step,p,events}=setup();
  p.vz=-21.5;
  let peak=0,distance=0,air=0;
  for(let i=0;i<200;++i){
    step({jump:i<hold,throttle:1,boost:boost&&i>=10});
    peak=Math.max(peak,p.y);
    if(p.y>0){air++;distance=46-p.z;}
    if(events.includes('splash'))break;
  }
  return {peak,distance,air,p,events};
}
test('Base jump rises with press length, caps at a quarter second and lands exactly once',()=>{
  const low=flight(1),mid=flight(15),high=flight(30),held=flight(200);
  assert.ok(low.peak>1.45&&low.peak<1.7);
  assert.ok(mid.peak>low.peak+.8&&mid.peak<high.peak-.8);
  assert.ok(high.peak>3.5&&high.peak<3.7);
  assert.equal(held.peak,high.peak);
  assert.ok(held.p.landing>low.p.landing);
  assert.deepEqual(held.events,['jump','splash']);
  assert.ok(held.air>low.air+40);
});
test('LB gives extra range and drains fuel in midair, without buying height',()=>{
  const a=flight(30),b=flight(30,true);
  assert.ok(b.distance>a.distance+14);
  assert.equal(b.peak,a.peak);
  assert.ok(b.p.tank<75&&b.p.vz< -39);
  assert.deepEqual(b.events,['jump','turbo','splash']);
});
test('Releasing and tapping jump again commits one airborne dodge',()=>{
  const {step,p,events}=setup();
  step({jump:true},12);step();step({jump:true},22);step();step({jump:true},18);
  assert.ok(!p.canFlip&&p.y>0);
  assert.deepEqual(events,['jump','dodge']);
});

// Reconstruct one head-on crossing in world coordinates. Locate the first
// zero crossing with the real wave sampler instead of a render timestamp.
function crossing(map,offset,spill=false){
  const {step,p,m,events}=setup({waves:true,map});
  // Hold a steady cruise to isolate the reward from ordinary run-up.
  const {cruise}=m.driveStats;
  p.z=12-crestDistance(0,0,m.time);p.vz=-cruise;p.tank=0;
  let cross=0;
  while(crestDistance(0,p.z-(cross+1)*cruise*DT,m.time+(cross+1)*DT)>0)cross++;
  let landed=0,kick=0;
  for(let i=0;i<340;i++){
    const speed=step({throttle:.75,jump:i>=cross+offset&&i<cross+offset+30});
    if(spill&&events.includes('perfect')){
      capsize(m,p,1,.6);
      for(let j=0;j<310;j++)stepItems(m,DT);
      break;
    }
    if(!landed&&p.kickTime>0)landed=speed;
    if(landed)kick=Math.max(kick,speed);
  }
  return {landed,kick,p,m,events};
}
test('One fresh press on either side of the lip rewards one clean landing',()=>{
  const edge=Math.round(CREST_WINDOW/DT);
  for(const map of ['storm','coast'])for(const ticks of [-edge,-5,0,1,7,edge]){
    const {events,p,landed,kick}=crossing(map,ticks);
    assert.deepEqual(events.filter(e=>['perfect','landBoost','splash','dodge'].includes(e)),
      ['perfect','landBoost','splash'],map+' '+ticks+' ticks');
    assert.equal(p.kickTime,0);
    assert.ok(kick>landed+3&&kick<landed+5);
    assert.ok(Math.abs(p.tank-(25+340*DT*19))<1e-8);
  }
});
test('Rising Storm water cannot create a false landing on the way up the lip',()=>{
  for(const ticks of [-14,-18,-25]){
    const {events}=crossing('storm',ticks);
    assert.deepEqual(events,['jump','surf','splash']);
  }
});
test('Misses, holding through an earlier jump, calm water and a midair fall earn no boost',()=>{
  for(const offset of [-40,-13,13,Infinity]){
    const {events}=crossing('coast',offset);
    assert.ok(!events.includes('perfect')&&!events.includes('landBoost'));
  }
  const {p,events,m}=crossing('coast',-1,true);
  assert.ok(events.includes('perfect')&&events.includes('respawn')&&!events.includes('landBoost'));
  assert.equal(p.kickTime,0);
  assert.ok(!Number.isFinite(p.trickAt));
  m.begin();
  assert.equal(m.ps[0].kickTime,0);
  assert.ok(!crossing('lagoon',0).events.includes('perfect'));
});

test('A higher jump reaches a descending Volley ball out of range of a tap',()=>{
  function reach(held){
    const {m,p,step}=setup({mode:0});
    for(let i=0;i<60;i++)step({jump:i<held});
    Object.assign(m.b,{x:p.x,z:p.z,y:6.5,vy:-2,last:1});
    m.volley(DT,[idle,idle]);
    return m.rally;
  }
  assert.equal(reach(1),0);
  assert.equal(reach(30),1);
});

test('A Volley spike needs a straight boosted run to deliver its shortest flight',()=>{
  function pace(boost,speed,lateral=0){
    const {m,p}=setup({mode:0});
    Object.assign(m.b,{y:4.7,z:p.z});
    Object.assign(p,{boost,vz:-speed,vx:lateral,kick:.4,y:1.75});
    m.strike(p,{x:0,z:-1});
    return -m.b.vz;
  }
  const quick=pace(true,21.8),tap=pace(true,1);
  assert.ok(quick>tap*1.14);
  assert.ok(quick>pace(false,21.8)*1.14);
  assert.ok(quick>pace(true,15.4,15.4)*1.14);
});
