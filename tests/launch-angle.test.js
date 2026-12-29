import test from 'node:test';
import assert from 'node:assert/strict';
import {DT,Match,idle} from '../src/sim.js';
import {HOLD_TIME,jumpHull} from '../src/drive.js';
import {deckNormal} from '../src/aerial.js';

function setup(options={},id=0){
  const events=[];
  const m=new Match({map:'coast',mode:1,waves:false,balance:true,ride:'manual',
    emit:name=>events.push(name),...options});
  m.time=6;m.phase='live';m.breakerGrace=0;
  const p=m.ps[id];
  const run=(input={},ticks=1)=>{
    for(let i=0;i<ticks;i++){
      m.time+=DT;
      m.drive(p,{...idle,...input},DT);
    }
  };
  return {m,p,events,run};
}

test('The held jet retains the takeoff azimuth and divides a single impulse between travel and lift',()=>{
  for(const angle of [0,.83,-1.7,Math.PI])for(const side of [-1,1]){
    const {m,p}=setup();
    Object.assign(p,{angle,bank:.69*side,pitch:-.19});
    const deck=deckNormal(p);
    const {jumpSpeed,jumpJet}=m.driveStats;
    for(let i=0;i<35;i++){
      // Isolate the jet from drag and gravity. Reverse the hull in flight.
      jumpHull(m,p,{jump:true},DT);
      p.held=true;p.angle=angle+Math.PI;p.bank=-.9*side;p.pitch=.68;
      const speed=Math.hypot(p.vx,p.vy,p.vz);
      assert.ok(Math.abs(speed-jumpSpeed-jumpJet*Math.min(HOLD_TIME,(i+1)*DT))<1e-10);
      assert.ok(Math.abs(p.vx*deck.z-p.vz*deck.x)<1e-10);
      assert.ok(p.vx*deck.x+p.vz*deck.z>0&&p.vy>speed*.85);
    }
  }
});

test('A wet lean gives a graded, mirrored first jump in either second-press style',()=>{
  function fly(side,hold,jumpStyle){
    const {p,run,events}=setup({jumpStyle});
    run({lean:side},180);
    assert.ok(p.bank*side>.65);
    let peak=0;
    for(let i=0;i<210;i++){
      run({jump:i<hold});
      peak=Math.max(peak,p.y);
      if(!p.y)break;
    }
    assert.deepEqual(events,['jump','splash']);
    return {travel:p.x*side,peak};
  }
  for(const side of [-1,1]){
    const tap=fly(side,1,'normal'),mid=fly(side,15,'normal'),full=fly(side,30,'normal');
    assert.ok(tap.travel>.2&&tap.travel<mid.travel&&mid.travel<full.travel&&full.travel>6);
    assert.ok(tap.peak>.18&&tap.peak<mid.peak&&mid.peak<full.peak&&full.peak>3.5);
    assert.deepEqual(full,fly(-side,90,'flip'));
  }
});

test('The first jump uses the physical pitch, not the current stick or cruising bob',()=>{
  for(const direction of [-1,1]){
    const {p,run}=setup();
    run({trim:direction},150);
    run({jump:true,trim:-direction},15);
    assert.ok(-p.vz*direction>.8);
    for(const bank of [0,2.6,-2.6]){
      const neutral=setup();
      Object.assign(neutral.p,{pitch:direction*2.6*Math.PI/180,bank:bank*Math.PI/180});
      neutral.run({jump:true,lean:1,trim:1},30);
      assert.equal(Math.hypot(neutral.p.vx,neutral.p.vz),0);
    }
  }
});

test('Local riders can launch to either side of the court while CPU jumps stay vertical',()=>{
  for(const map of ['classic','coast'])for(const local of [true,false]){
    const {p,run}=setup({map,local,mode:0,ride:'map'},1);
    p.bank=.68;
    run({jump:true},15);
    assert.ok(p.y>0);
    if(local)assert.ok(p.vx< -2);
    else assert.equal(Math.hypot(p.vx,p.vz),0);
  }
});

test('A second press adds travel on the same side once, with either technique',()=>{
  for(const jumpStyle of ['normal','flip'])for(const side of [-1,1]){
    const {p,run,events}=setup({jumpStyle});
    run({lean:side},90);
    run({jump:true,lean:.38*side},16);
    run({lean:.38*side});
    const first=p.vx*side;
    run({jump:true,lean:.38*side});
    assert.ok(first>3&&p.vx*side>first+3);
    run();run({jump:true});
    assert.deepEqual(events,['jump','dodge']);
  }
});

test('A boost, held tilted jump and second press share the horizontal air speed limit',()=>{
  for(const jumpStyle of ['normal','flip'])for(const overdrive of [0,4]){
    const {p,m,run}=setup({jumpStyle});
    const limit=(overdrive?m.driveStats.overdriveSpeed:m.driveStats.boostSpeed)*1.12;
    Object.assign(p,{bank:.75,pitch:-.2,vz:-limit,overdrive});
    for(let i=0;i<100;i++){
      run({jump:i<30||i===33,boost:true,lean:i===33?1:0});
      assert.ok(Math.hypot(p.vx,p.vz)<=limit+1e-9);
    }
    assert.ok(p.x>1&&p.y>0);
  }
});

test('A late crest keeps the wave velocity and redirects only the new jet',()=>{
  const {m,p,events}=setup();
  Object.assign(p,{crestAt:m.time-.05,y:.2,vy:9,canFlip:true,bank:.68});
  jumpHull(m,p,{jump:true},DT);
  assert.deepEqual(events,['perfect']);
  assert.ok(p.vx>0&&p.vx<.2);
  assert.ok(p.vy>10.2&&p.vy<10.2+27*DT);
});
