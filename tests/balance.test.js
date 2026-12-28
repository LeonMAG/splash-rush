import test from 'node:test';
import assert from 'node:assert/strict';
import {DT,Match,idle} from '../src/sim.js';
import {crestDistance,swellY} from '../src/swell.js';
import {broadside,LIMIT,OUT_TIME} from '../src/balance.js';
import {ramContact,stepItems,capsize} from '../src/items.js';
import {prepareBall} from '../src/ball-physics.js';
import {fallImpact} from '../src/ejection.js';
import {footballStep} from '../src/football.js';

await prepareBall();

function game(options={}){
  const events=[];
  const m=new Match({map:'storm',mode:1,local:true,balance:true,emit:(name,id,p)=>events.push([name,id,p?.x,p?.z]),...options});
  m.time=6;m.phase='live';m.breakerGrace=0;
  m.drops=[];
  m.events=events;
  return m;
}
function wave(degrees,control=()=>0,map='storm',shield=false){
  const m=game({map}),p=m.ps[0];
  const angle=degrees*Math.PI/180,x=-Math.sin(angle),z=-Math.cos(angle);
  Object.assign(p,{z:6-crestDistance(0,0,m.time),vx:x*21.5,vz:z*21.5,angle,shield:shield?7:0});
  let maxRoll=0,maxY=0,maxPitch=0,flight=0,previous;
  for(let i=0;i<230&&!p.out;i++){
    m.time+=DT;
    m.drive(p,{x,z,lean:control(p,i)},DT);
    const altitude=p.y+swellY(p.x,p.z,m.time,m.wave,m.map);
    if(p.y>0){
      if(previous){
        const world=previous.altitude+previous.vy*DT-11*DT*DT;
        assert.ok(Math.abs(altitude-world)<1e-8);
      }
      flight++;previous={altitude,vy:p.vy};
    }else previous=null;
    maxPitch=Math.max(maxPitch,p.pitch);
    maxRoll=Math.max(maxRoll,Math.abs(p.bank));
    maxY=Math.max(maxY,p.y);
  }
  return {p,maxRoll,maxY,flight,maxPitch,events:m.events.map(e=>e[0])};
}

test('A crest launches the hull into a free arc and the next water contact lands once',()=>{
  const storm=wave(0),coast=wave(0,undefined,'coast'),lake=wave(0,undefined,'lagoon');
  assert.ok(storm.maxY>coast.maxY&&coast.maxY>1&&storm.maxY<8);
  assert.ok(storm.maxPitch>.15&&storm.flight>65&&storm.flight<185);
  assert.deepEqual(storm.events,['surf','splash']);
  assert.ok(!storm.p.y&&!storm.p.out);
  assert.equal(lake.flight,0);
});
test('A transverse storm crossing can be saved using only a counter-lean',()=>{
  const flat=wave(90);
  assert.ok(flat.maxRoll>=LIMIT&&flat.p.out>0&&flat.events.includes('capsize'));
  const corrected=wave(90,p=>Math.abs(p.bankRate)>1||Math.abs(p.bank)>.2?-Math.sign(p.bank+p.bankRate*.17):0);
  assert.ok(corrected.maxRoll<LIMIT*.7&&!corrected.p.out&&corrected.flight>65);
  const shield=wave(90,()=>-1,'storm',true);
  assert.equal(shield.maxRoll,0);
  assert.ok(shield.flight>30&&!shield.p.out);
});
test('Independent lateral input never turns the rudder or steers a second rider',()=>{
  const m=game({waves:false});
  m.wave=0;
  const [a,b]=m.ps;Object.assign(b,{angle:0,z:a.z});
  for(let i=0;i<95;i++){
    m.time+=DT;
    m.drive(a,{x:0,z:-1,lean:.7},DT);
    m.drive(b,{x:0,z:-1,lean:-.7},DT);
    assert.deepEqual([a.x,a.z,a.vx,a.vz,a.angle],[b.x,b.z,b.vx,b.vz,b.angle]);
  }
  assert.ok(a.bank>.43&&b.bank<-.43);
  for(let i=0;i<220;i++)m.drive(a,idle,DT);
  assert.ok(Math.abs(a.bank)<.01);
});

function crash(speed,boost,angle=0){
  const m=game({waves:false});
  const [a,b]=m.ps;
  Object.assign(a,{x:-2.3,z:8,angle:-Math.PI/2,vx:speed,boost});
  Object.assign(b,{x:0,z:8,angle});
  return {m,a,b,hit:()=>ramContact(m,a,b,1,0,speed)};
}
test('Only a fast square boosted side hit is an immediate knockout',()=>{
  const slow=crash(10,false),fast=crash(24,false),turbo=crash(34,true);
  assert.equal(slow.hit(),false);assert.equal(fast.hit(),false);
  assert.ok(fast.b.bankRate>slow.b.bankRate&&slow.b.bankRate>0);
  const first=fast.b.bankRate;
  fast.hit();assert.equal(fast.b.bankRate,first);
  assert.equal(turbo.hit(),true);assert.equal(turbo.b.out,OUT_TIME);
  assert.equal(turbo.b.struckBy,0);assert.equal(turbo.a.out,0);
  assert.equal(crash(38,true,Math.PI/2).hit(),false);
  assert.equal(crash(38,true,Math.PI/3).hit(),false);
  const miss=crash(38,true);
  miss.a.angle=Math.PI;assert.equal(miss.hit(),false);
  const friendly=crash(38,true);friendly.b.id=2;assert.equal(friendly.hit(),false);
  assert.equal(broadside(turbo.b,turbo.a,1,0,1),0);
});
test('The actual collision solver applies the same knockout when pilot iteration reverses',()=>{
  function run(reverse){
    const {m,a,b}=crash(36,true);
    try{
      if(reverse)m.ps.reverse();
      footballStep(m,DT);
      assert.equal(b.out,OUT_TIME);
      return [a.vx,b.out,b.fallSide,m.events];
    }finally{m.dispose();}
  }
  assert.deepEqual(run(false),run(true));
});
test('A stabilizer resists repeated turbo rams for the full power-up duration',()=>{
  const {m,hit,b}=crash(36,true);
  b.item='shield';
  stepItems(m,DT,[idle,{...idle,item:true}]);
  for(let i=0;i<840;i++){
    assert.ok(b.shield>0);
    if(i%35===0)assert.equal(hit(),false);
    stepItems(m,DT);
  }
  stepItems(m,DT);
  assert.equal(b.bankRate,0);assert.ok(!b.shield);
  assert.ok(hit());
});
test('A fall drops a carried ball, triggers one splash, and returns to a clear home corner',()=>{
  const {m,b,hit}=crash(36,true);
  m.b.owner=b.id;Object.assign(b,{active:'magnet',magnet:3,itemTime:3,aimZ:1});
  assert.ok(hit());
  assert.equal(m.b.owner,-1);assert.equal(b.active,'');
  const contact=fallImpact(b.fallSide,b.fallForce,b.fallHeight);
  let impact=0;
  for(let i=1;i<=260;i++){
    const n=m.events.length;
    stepItems(m,DT);
    if(m.events[n]?.[0]==='splash')impact=i*DT;
  }
  assert.ok(Math.abs(impact-contact.time)<=DT);
  assert.deepEqual(m.events.map(e=>e[0]),['knockout','splash','respawn']);
  assert.ok(!b.out&&b.safe>1&&Math.abs(b.x)>.75*m.halfX&&b.z<-.75*m.halfZ);
  assert.equal(hit(),false);
});
test('Turn-based and court sports use their own boundaries for re-entry',()=>{
  for(const mode of [0,1,2,3]){
    const m=game({mode,circuit:{reset(){},update(){return {};}}});
    const p=m.ps[0];
    capsize(m,p,-1,.4);
    for(let i=0;i<262;i++)stepItems(m,DT);
    assert.ok(p.x!==0&&Math.abs(p.x)<m.halfX-1.42);
    assert.ok(p.z>.75*m.halfZ&&p.z<m.halfZ-1.54);
    assert.ok(!p.out&&p.safe>0);
  }
});
test('Fixed input and match seeds survive different presentation rates in Storm Cape',()=>{
  function run(hz){
    const m=game({local:false,premier:true});
    try{
      let i=0;
      for(let f=0;f<10*hz;f++)for(let sub=0;sub<120/hz;sub++,i++){
        const p=m.ps[0];
        m.step(DT,{x:Math.sin(i/135),z:-.75,boost:i%350<170,jump:i%420===240,lean:-p.bank*.8});
        for(const rider of m.ps)assert.ok(Number.isFinite(rider.x+rider.y+rider.z+rider.bank+rider.pitch));
      }
      return [m.score,m.ps.map(p=>[p.x,p.y,p.z,p.bank,p.out]),m.b,m.events];
    }finally{m.dispose();}
  }
  assert.deepEqual(run(30),run(60));assert.deepEqual(run(120),run(60));
});
