import test from 'node:test';
import assert from 'node:assert/strict';
import {Match,DT,R} from '../src/sim.js';
import {prepareBall} from '../src/ball-physics.js';
import {secondJump} from '../src/aerial.js';

await prepareBall();

const {abs,atan2,hypot,PI}=Math;

// Local right and forward are mirrored for the second team. Use the actual
// launch, then set the pose seen at contact independently from that launch.
function shot({bank=0,pitch=0,impactBank=bank,impactPitch=pitch,speed=22,
    offset=0,side=0,z=2.33,height=.82,ballY=2,ballVz=0,boost=false,overdrive=0,
    id=0,duel=false,reverse=false,landed=false,sport={}}={}){
  const events=[];
  const m=new Match({map:'coast',mode:1,waves:false,balance:true,ride:'manual',
    jumpStyle:'normal',local:true,emit:name=>events.push(name),...sport});
  try{
    m.serveBall();
    const b=m.b;
    Object.assign(b,{y:ballY,vz:id?-ballVz:ballVz});
    for(const p of m.ps){
      if(p.id!==id&&!(duel&&p.id===1))continue;
      const s=p.id?-1:1;
      Object.assign(p,{x:-s*offset,z:s*z,y:height,vx:s*side,vz:-s*speed,vy:1,
        bank,pitch,boost,overdrive,canFlip:true});
      secondJump(m,p,{});
      p.bank=impactBank;p.pitch=impactPitch;
      if(landed)p.y=p.vy=0;
    }
    const rider=m.ps[id],launch=[rider.airX,rider.airLift,rider.airZ];
    if(reverse)m.ps.reverse();
    m.soccer(DT);
    assert.deepEqual([rider.airX,rider.airLift,rider.airZ],launch);
    return {hits:m.rally,owner:b.last,events,vx:b.vx,vy:b.vy,vz:b.vz,
      angle:atan2(id?-b.vx:b.vx,id?b.vz:-b.vz),pace:hypot(b.vx,b.vy,b.vz)};
  }finally{m.dispose();}
}

test('Hull thrust turns a small bank into a fine cut and a deep bank into a hard cut',()=>{
  for(const sport of [{},{reef:true},{premier:true}]){
    let last=-1;
    for(const bank of [0,.15,.45,.75,1]){
      const right=shot({sport,bank}),left=shot({sport,bank:-bank});
      assert.equal(right.hits,1);
      assert.ok(abs(right.vx+left.vx)<1e-6&&abs(right.vy-left.vy)<1e-6&&abs(right.vz-left.vz)<1e-6);
      assert.ok(right.angle>last&&right.vz<0);
      if(bank===.15)assert.ok(right.angle>0&&right.angle<PI/12);
      if(bank===.75)assert.ok(right.angle>PI/6);
      last=right.angle;
    }
  }
});

test('The launch sets momentum while the rail and bow at impact can still redirect the ball',()=>{
  for(const id of [0,1]){
    const cut=impactBank=>shot({bank:.75,impactBank,id});
    const held=cut(.75),released=cut(0),reversed=cut(-.9);
    assert.ok(held.angle>released.angle&&released.angle>0&&reversed.angle<0);
    const lift=impactPitch=>shot({id,impactPitch,height:1.55});
    const down=lift(-1),flat=lift(0),pop=lift(.8);
    assert.ok(down.vy<0&&down.vy<flat.vy&&flat.vy<pop.vy);
    assert.ok(shot({id,bank:PI}).vy<0,'an inverted hull must be able to spike');
  }
});

test('Relative approach, lateral drift and the contact point shape each cut',()=>{
  const cut=options=>shot({bank:.75,...options});
  const center=cut({}),inside=cut({offset:.9}),outside=cut({offset:-.9});
  assert.ok(outside.angle<center.angle&&center.angle<inside.angle);
  assert.ok(outside.vy>center.vy&&center.vy>inside.vy);
  assert.ok(cut({ballVz:-11}).angle<cut({ballVz:8}).angle-.1);
  assert.ok(cut({side:-9}).angle<cut({side:9}).angle);
  const mirror=shot({bank:-.75,offset:-.9});
  assert.ok(abs(mirror.angle+inside.angle)<1e-6&&abs(mirror.vy-inside.vy)<1e-6);
});

test('A thrust never extends the active hit volume or leaves an aerial hit after landing',()=>{
  assert.equal(shot({bank:.6,z:3.13}).hits,1);
  assert.equal(shot({bank:.6,z:3.15}).hits,0);
  assert.equal(shot({bank:.6,ballY:4.4}).hits,0);
  assert.equal(shot({bank:.6,ballY:R,height:2.1}).hits,0);
  assert.equal(shot({bank:.6,landed:true,ballY:R,z:2.7}).hits,0);
  assert.equal(shot({bank:.6,landed:true,ballY:R,z:2.35}).hits,1);
});

test('Hull thrust respects the pace budgets and resolves simultaneous challenges once',()=>{
  for(const [boost,overdrive,limit] of [[false,0,34],[true,0,49],[true,1,53]]){
    for(const [bank,pitch] of [[0,0],[.7,0],[-.65,-.7],[.3,.8],[0,-1.7]]){
      const hit=shot({speed:44,boost,overdrive,bank,pitch});
      assert.equal(hit.hits,1);
      assert.ok(hit.pace<=limit+.0001&&hit.vy<=23&&hit.vy>=-16);
    }
  }
  const options={bank:.75,duel:true};
  const a=shot(options),b=shot({...options,reverse:true});
  assert.deepEqual(a,b);
  assert.equal(a.hits,1);
  assert.equal(a.owner,-1);
  assert.equal(a.events.filter(e=>e==='clash').length,1);
  assert.ok(hypot(a.vx,a.vz)<1e-5&&a.vy>10&&a.vy<=23);
});

test('The Classic pool uses the contact angle within its arcade shot limits',()=>{
  const send=impactBank=>shot({bank:.58,impactBank,sport:{map:'classic'}});
  const right=send(.81),left=send(-.81);
  assert.ok(right.angle>.45&&left.angle<-.2);
  assert.ok(right.vy<=16&&left.vy<=16);
});
