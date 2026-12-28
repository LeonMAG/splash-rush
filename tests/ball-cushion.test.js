import test from 'node:test';
import assert from 'node:assert/strict';
import {Match,DT,R} from '../src/sim.js';
import {prepareBall} from '../src/ball-physics.js';
import {OPEN} from '../src/pitch.js';
import {openStep} from '../src/open-ball.js';
import {compressBank,containBall} from '../src/air-cushion.js';
import {crestDistance} from '../src/swell.js';

await prepareBall();

function game(t,settings={}){
  const events=[];
  const m=new Match({map:'coast',mode:1,waves:false,local:true,seed:2714,
    balance:true,emit:name=>events.push(name),...settings});
  m.serveBall();
  t.after(()=>m.dispose());
  return {m,b:m.b,events};
}

function strike(t,{speed=38.5,angle=0,duel=false,reverse=false,time=0,...settings}={}){
  const {m,b}=game(t,settings);
  m.time=time;
  const vz=-speed*Math.cos(angle),vx=speed*Math.sin(angle);
  for(const p of m.ps)p.x=26;
  Object.assign(m.ps[0],{x:0,z:2.3,vz,vx,boost:speed>24,flip:speed>50?.2:0});
  if(duel)Object.assign(m.ps[1],{x:0,z:-2.3,vz:-vz,vx:-vx,boost:speed>24});
  if(reverse)m.ps.reverse();
  m.soccer(DT);
  assert.equal(m.rally,1);
  return {b,m};
}

test('A heavier ball takes longer to travel but turbo can still score from midfield',t=>{
  for(const sport of [{},{premier:true},{reef:true}])for(const speed of [10,21.5,38.5,53]){
    const old=strike(t,{speed,balance:false,...sport});
    const trial=strike(t,{speed,...sport});
    const ratio=trial.b.vz/old.b.vz;
    assert.ok(ratio>.70&&ratio<.81);
    assert.ok(Math.hypot(trial.b.vx,trial.b.vy,trial.b.vz)<=62.0001);
    if(speed===38.5){
      let ticks=0;
      while(ticks<360&&trial.m.phase==='live'){
        trial.m.soccer(DT);ticks++;
      }
      assert.equal(trial.m.score[0],1);
      assert.ok(ticks*DT>2&&ticks*DT<2.6);
      assert.equal(trial.b.z,-OPEN.z);
    }
    old.m.dispose();trial.m.dispose();
  }
});

test('Shoulder hits, crest ramps and simultaneous challenges retain their shape',t=>{
  const flat=strike(t,{speed:35}).b;
  const left=strike(t,{speed:35,angle:-Math.PI/4}).b;
  const right=strike(t,{speed:35,angle:Math.PI/4}).b;
  assert.ok(left.vy>flat.vy+2&&left.vz>flat.vz+6);
  assert.ok(left.curve<0&&right.curve>0);
  assert.ok(Math.abs(left.vx+right.vx)<1e-6);
  const wave={speed:35,map:'storm',waves:true,time:7.45};
  const rising=strike(t,wave).b;
  const falling=strike(t,{...wave,time:7.85}).b;
  assert.ok(rising.vy>flat.vy+7&&falling.vy<flat.vy-3);
  const a=strike(t,{...wave,duel:true}).b;
  const b=strike(t,{...wave,duel:true,reverse:true}).b;
  assert.deepEqual(a,b);assert.ok(a.vy>10&&a.vy<=23);
});

test('Lean changes the struck rail while pitch changes a direct shot on either team',t=>{
  for(const id of [0,1]){
    function hit(side,bank,pitch=0){
      const {m,b}=game(t);
      const sign=id===0?1:-1;
      Object.assign(m.ps[id],{x:-side*1.35*sign,z:1.9*sign,vz:-29*sign,bank,pitch,boost:true});
      m.soccer(DT);
      assert.equal(m.rally,1);
      m.dispose();
      return b.vy;
    }
    const right=hit(1,.65),left=hit(-1,-.65);
    assert.ok(Math.abs(right-left)<1e-6);
    assert.ok(hit(1,-.65)>right+2&&hit(-1,.65)>left+2);
    assert.ok(Math.abs(hit(0,-.8)-hit(0,.8))<1e-6);
    assert.ok(hit(0,0,.4)>hit(0,0,-.4)+3);
  }
});

test('A lob above a wave only contacts a hull high enough to reach it',t=>{
  for(const time of [7.3,7.65]){
    const {m,b}=game(t,{map:'storm',waves:true});
    m.time=time;
    Object.assign(m.ps[0],{z:1.9,vz:-35,boost:true});
    b.y=5;
    m.soccer(DT);
    assert.equal(m.rally,time===7.3?0:1);
  }
});

test('A breaker lifts a floating ball more than it pushes it and ignores overhead lobs',t=>{
  for(const y of [R,8]){
    const {m,b,events}=game(t,{map:'storm',waves:true});
    m.time=7.3;b.y=y;
    assert.ok(crestDistance(b.x,b.z,m.time)>0);
    for(let i=0;i<60;i++){m.time+=DT;openStep(m,DT);}
    if(y===R){
      assert.ok(b.y>2&&b.vz>0&&Math.hypot(b.vx,b.vz)<2);
      assert.ok(events.includes('splash'));
    }else{
      assert.equal(b.vz,0);assert.equal(b.vx,0);
      assert.ok(!events.includes('splash'));
    }
  }
});

test('Every rotor dissipates speed smoothly, with no unsolicited sideways or vertical kick',t=>{
  const {m,b,events}=game(t);
  for(const side of [-1,1])for(const lane of [-72,-24,24,72]){
    events.length=0;
    Object.assign(b,{x:side*55,z:lane,vx:side*51,vz:0,vy:0,curve:0,fanCooldown:0,compression:0});
    let maxX=0,compressed=0,maxChange=0;
    for(let tick=0;tick<60;tick++){
      const before=b.vx;
      openStep(m,DT);
      if(b.compression>0)compressed++;
      maxX=Math.max(maxX,Math.abs(b.x));
      maxChange=Math.max(maxChange,Math.abs(before-b.vx));
      assert.equal(b.vz,0);assert.equal(b.y,R);
    }
    assert.ok(maxX>60&&maxX<OPEN.x-R);
    assert.ok(compressed>=20&&compressed<36);
    assert.ok(maxChange<7&&-side*b.vx>23&&-side*b.vx<32);
    assert.equal(events.filter(e=>e==='fan').length,1);
    assert.equal(b.fanX,side*(OPEN.x+2));assert.equal(b.fanZ,lane);
  }
});

test('A resting or retreating ball gets no free energy from a nearby fan',t=>{
  for(const vx of [0,-5]){
    const {m,b,events}=game(t);
    Object.assign(b,{x:OPEN.x-R-.02,z:11,vx});
    for(let i=0;i<120;i++){
      openStep(m,DT);
      assert.ok(Math.abs(b.vx)<=Math.abs(vx));
      assert.equal(b.vz,0);assert.equal(b.y,R);
    }
    assert.ok(!events.includes('fan'));
  }
});

test('The guard respects both goal frames, scoring lanes and high lobs',t=>{
  for(const side of [1,-1])for(const [x,y,score] of [[0,4,true],[12.7,3,false],[0,9.4,false],[0,14,false],[13.9,3,false],[14.4,3,false],[25,3,false]]){
    const {m,b}=game(t);
    Object.assign(b,{x,y,z:side*100,vz:side*80});
    for(let i=0;i<42&&m.phase==='live';i++){
      openStep(m,DT);
      assert.ok(Math.abs(b.z)<=OPEN.z);
    }
    assert.equal(m.phase,score?'point':'live');
    if(score)assert.equal(m.winner,side>0?1:0);
    else assert.ok(side*b.vz<0);
    m.dispose();
  }
});

function withinField(b){
  const x=Math.abs(b.x),z=Math.abs(b.z);
  const u=Math.max(0,x-OPEN.x+OPEN.corner),v=Math.max(0,z-OPEN.z+OPEN.corner);
  if(x<OPEN.mouth&&b.y<OPEN.bar)return z<=OPEN.z;
  return Math.hypot(u,v)<=OPEN.corner-R+1e-6;
}

test('A magnet catch followed by a carry cannot take the ball outside the curved corners',t=>{
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const {m,b}=game(t);
    const p=m.ps[0],d=Math.SQRT1_2;
    const corner=OPEN.corner-1.6;
    Object.assign(p,{x:sx*(OPEN.x-OPEN.corner+d*corner),z:sz*(OPEN.z-OPEN.corner+d*corner),
      magnet:3,aimX:sx*d,aimZ:sz*d});
    Object.assign(b,{x:p.x,z:p.z});
    for(let i=0;i<2;i++){
      m.soccer(DT);
      assert.equal(b.owner,0);assert.ok(withinField(b));
    }
  }
});

test('Curved banks are passive even during extreme diagonal contact and repeated compression',t=>{
  const {m,b}=game(t);
  // Stress the geometric guard independently of Jolt, with no external
  // work from gravity, other riders, wind, the goal frame or the surface.
  const energy=()=>b.vx*b.vx+b.vz*b.vz+b.compression*b.compression;
  for(let shot=0;shot<1000;shot++){
    const angle=m.random()*2*Math.PI,speed=1+m.random()*169;
    Object.assign(b,{x:(m.random()-.5)*140,z:(m.random()-.5)*230,y:14,
      vx:speed*Math.cos(angle),vz:speed*Math.sin(angle),compression:0});
    for(let i=0;i<60;i++){
      const before=energy();
      compressBank(m,DT);
      b.x+=b.vx*DT;b.z+=b.vz*DT;
      containBall(m);
      assert.ok(withinField(b));
      assert.ok(energy()<=before+1e-8);
    }
  }
});
