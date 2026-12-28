import test from 'node:test';
import assert from 'node:assert/strict';
import {DT,Match,idle} from '../src/sim.js';
import {footballStep,planDuel} from '../src/football.js';
import {prepareBall} from '../src/ball-physics.js';
import {crestDistance} from '../src/swell.js';
import {LIMIT} from '../src/balance.js';

await prepareBall();

const feedback=['unsteady','righted','capsize','knockout'];
const reaction=Math.ceil(.18/DT);

// Keep both other bodies away from the test lane until the instant of
// contact. Use real steering, the hull solver, the Jolt ball and match ticks.
function encounter(kind,side,{answer=0,hold=false,turn=true,brace=false,protection='',soft=false,skid=false}={}){
  const events=[];
  let tick=0,cue;
  const m=new Match({map:'coast',balance:true,waves:false,local:true,mode:1,
    emit(name,id,rider){
      if(id!==0)return;
      events.push(name);
      if(name==='unsteady'&&!cue)cue={tick,direction:rider.correction};
    }});
  try{
    m.time=6;m.phase='live';m.breakerGrace=0;
    const [p,q]=m.ps;
    Object.assign(p,{z:0,vz:-32});
    Object.assign(q,{x:40,z:-60});
    Object.assign(m.b,{x:40,z:50});
    if(protection==='shield')p.item='shield';
    if(protection==='safe')p.safe=1.55;
    const steer={...idle,x:turn?side:0,z:turn?0:-1,throttle:1};
    for(let i=0;i<22;i++)m.step(DT,{...steer,lean:brace?.8*side:0,item:i===0&&!!p.item});
    const nx=side*Math.cos(p.angle),nz=-side*Math.sin(p.angle);
    const slip=p.vx*nx+p.vz*nz;
    // A skidding target recedes from the inside rail. A T-bone at
    // 23 m/s closing speed needs the other hull's approach to include
    // that slip. Releasing LB before contact avoids a turbo knockout.
    const ball=kind==='ball';
    const speed=ball?(soft?19:41):skid?23:(soft?6:23)-slip;
    Object.assign(ball?m.b:q,{x:p.x+nx*2.35,z:p.z+nz*2.35,vx:-speed*nx,vz:-speed*nz});
    if(!ball)q.angle=Math.atan2(nx,nz);
    const rate=p.bankRate,exposure=p.exposure;
    footballStep(m,DT);
    const impulse=p.bankRate-rate;
    assert.ok(!q.boost&&!p.out);
    if(ball)assert.equal(m.rally,1);
    else assert.ok(p.impact>0||p.bankHit>0,'Expected a physical hull contact');
    let peak=0,responded=false;
    for(tick=1;tick<=144;tick++){
      const lean=cue&&tick-cue.tick>=reaction?(hold?cue.direction:p.correction)*answer:0;
      if(lean)responded=true;
      m.step(DT,{...steer,lean});
      peak=Math.max(peak,Math.abs(p.bank));
    }
    return {cue,responded,peak,exposure,impulse,closing:speed+slip,
      fallen:p.out>0,side:p.fallSide,feedback:events.filter(name=>feedback.includes(name))};
  }finally{m.dispose();}
}

for(const kind of ['ball','ski']){
  test('A fast '+kind+' impact on either rail gives one chance to recover',()=>{
    for(const side of [-1,1]){
      const miss=encounter(kind,side);
      assert.ok(miss.exposure>.8&&miss.impulse*side<0);
      assert.ok(miss.fallen&&miss.side===-side);
      assert.equal(miss.cue.direction,side);
      assert.deepEqual(miss.feedback,['unsteady','capsize']);
      const wrong=encounter(kind,side,{answer:-1});
      assert.ok(wrong.responded&&wrong.fallen);
      assert.deepEqual(wrong.feedback,['unsteady','capsize']);
      const save=encounter(kind,side,{answer:1});
      assert.deepEqual(save.cue,miss.cue);
      assert.ok(save.responded&&!save.fallen);
      assert.deepEqual(save.feedback,['unsteady','righted']);
      const held=encounter(kind,side,{answer:1,hold:true});
      assert.ok(held.responded&&!held.fallen);
      assert.deepEqual(held.feedback,['unsteady','righted']);
    }
  });

  test('A '+kind+' hit punishes a loaded turn more than a straight or a supported cut',()=>{
    for(const side of [-1,1]){
      const straight=encounter(kind,side,{turn:false});
      const braced=encounter(kind,side,{brace:true});
      const gentle=encounter(kind,side,{soft:true});
      for(const result of [straight,braced,gentle]){
        assert.ok(!result.fallen&&result.peak<LIMIT);
        assert.ok(Math.abs(result.impulse)>0);
      }
      assert.ok(braced.exposure<.25);
      assert.deepEqual(gentle.feedback,[]);
    }
  });

  test('Stabilizer and respawn protection absorb a '+kind+' hit while turning',()=>{
    for(const protection of ['shield','safe'])for(const side of [-1,1]){
      const result=encounter(kind,side,{protection});
      assert.equal(result.impulse,0);
      assert.ok(!result.fallen);
      assert.deepEqual(result.feedback,[]);
    }
  });
}

test('A 23 m/s hull following an outward skid only grazes the moving target',()=>{
  for(const side of [-1,1]){
    const graze=encounter('ski',side,{skid:true});
    assert.ok(graze.closing>0&&graze.closing<8);
    assert.ok(!graze.fallen);
    assert.deepEqual(graze.feedback,[]);
  }
});

test('Steering and leaning alone cannot capsize a hull or trigger rescue cues',()=>{
  const events=[];
  const m=new Match({map:'coast',mode:1,local:true,balance:true,waves:false,
    emit:(name,id)=>{if(!id&&feedback.includes(name))events.push(name);}});
  const p=m.ps[0];
  Object.assign(p,{z:0,vz:-32});
  m.time=6;m.phase='live';m.breakerGrace=0;
  let peak=0;
  for(let i=0;i<2400;i++){
    const angle=Math.PI/2*(Math.floor(i/54)%4);
    const steer={...idle,x:Math.sin(angle),z:-Math.cos(angle),throttle:1,
      lean:i%180<90?1:-1,boost:i%300<140};
    m.time+=DT;
    m.drive(p,steer,DT);
    peak=Math.max(peak,Math.abs(p.bank));
    assert.ok(!p.out&&Math.abs(p.bank)<LIMIT);
  }
  assert.ok(peak>.6);
  assert.deepEqual(events,[]);
});

test('A chasing bot waits for a useful reserve before restarting boost',()=>{
  const m=new Match({map:'coast',mode:1,level:2,balance:true,waves:false});
  try{
    const p=m.ps[1];
    Object.assign(m.b,{x:0,z:0});
    Object.assign(p,{x:0,z:-45,tank:6,boost:true});
    assert.equal(planDuel(m).boost,true);
    p.boost=false;
    assert.equal(planDuel(m).boost,false);
    p.tank=m.driveStats.boostRestart;
    assert.equal(planDuel(m).boost,true);
  }finally{m.dispose();}
});

test('The Storm Cape cross wave can be saved 250 ms after the arrow appears',()=>{
  function cross(delay){
    const events=[];
    const m=new Match({map:'storm',mode:1,local:true,balance:true,
      emit:name=>{if(feedback.includes(name))events.push(name);}});
    try{
      m.time=6;m.phase='live';m.breakerGrace=0;
      const p=m.ps[0];
      Object.assign(p,{z:6-crestDistance(0,0,m.time),vx:-21.5,vz:0,angle:Math.PI/2});
      let cue;
      for(let i=0;i<230&&!p.out;i++){
        m.time+=DT;
        if(p.correction&&cue===undefined)cue=i;
        const lean=cue!==undefined&&i-cue>=delay?p.correction:0;
        m.drive(p,{...idle,x:-1,throttle:1,lean},DT);
      }
      return events;
    }finally{m.dispose();}
  }
  assert.deepEqual(cross(30),['unsteady','righted']);
  assert.deepEqual(cross(40),['unsteady','capsize']);
});
