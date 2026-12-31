import test from 'node:test';
import assert from 'node:assert/strict';
import {Match,DT,R} from '../src/sim.js';
import {LONG,OPEN} from '../src/pitch.js';
import {prepareBall} from '../src/ball-physics.js';
import {openStep,warmBallWorld} from '../src/open-ball.js';
import {attach,capsize,stepItems} from '../src/items.js';
import {planDuel} from '../src/football.js';

await prepareBall();

function game(t,settings={}){
  const m=new Match({map:'coast',mode:1,local:true,longPitch:true,waves:false,
    balance:true,seed:9346,...settings});
  t.after(()=>m.dispose());
  m.serveBall();
  return m;
}

test('Only open Football and Premier opt into the longer field',t=>{
  for(const premier of [false,true]){
    const m=game(t,{premier}),old=game(t,{premier,longPitch:false});
    assert.equal(m.pitch,LONG);assert.equal(old.pitch,OPEN);
    assert.deepEqual([2*m.halfX,2*m.halfZ],[160,336]);
    assert.ok(m.halfX*m.halfZ>=2*old.halfX*old.halfZ);
    assert.deepEqual(m.ps.slice(0,2).map(p=>p.z),old.ps.slice(0,2).map(p=>p.z));
    if(premier)assert.ok(m.ps[2].z>old.ps[2].z&&m.ps[3].z<old.ps[3].z);
  }
  for(const [settings,x,z] of [[{reef:true},64,104],[{mode:0},16,24],
    [{mode:3},32,52],[{map:'classic'},14,22],[{map:'classic',premier:true},24,38]]){
    const m=game(t,settings);
    assert.deepEqual([m.halfX,m.halfZ],[x,z]);
    assert.equal(m.pitch,OPEN);
  }
});

test('The old baseline is playable water and both new goals have solid frames',t=>{
  for(const s of [-1,1]){
    const m=game(t,{premier:s===1});
    warmBallWorld(m);
    Object.assign(m.b,{x:OPEN.mouth,y:4,z:s*(OPEN.z-2),vz:s*40});
    for(let i=0;i<24;i++)openStep(m,DT);
    assert.ok(s*m.b.z>OPEN.z+4&&s*m.b.vz>0);
    for(const [x,y] of [[12.7,3],[0,9.4],[0,14],[0,4]]){
      Object.assign(m.b,{x,y,z:s*(LONG.z-4),vx:0,vy:0,vz:s*60,compression:0});
      for(let i=0;i<42&&m.phase==='live';i++)openStep(m,DT);
      if(x===0&&y===4){
        assert.equal(m.phase,'point');assert.equal(m.winner,s<0?0:1);
        assert.equal(m.b.z,s*LONG.z);
      }else{
        assert.equal(m.phase,'live');assert.ok(s*m.b.vz<0);
      }
    }
  }
});

test('The wide sidelines return the ball at the four visible fan rows',t=>{
  const m=game(t),b=m.b;
  for(const side of [-1,1])for(const lane of [-120,-40,40,120]){
    Object.assign(b,{x:side*(OPEN.x-2),z:lane,vx:side*51,vz:0,vy:0,curve:0,fanCooldown:0,compression:0});
    let far=0;
    for(let tick=0;tick<84;tick++){
      openStep(m,DT);far=Math.max(far,Math.abs(b.x));
    }
    assert.ok(far>LONG.x-5&&far<=LONG.x-R);
    assert.ok(side*b.vx<0&&side*b.vx>-51);
    assert.equal(b.fanX,side*(LONG.x+2));assert.equal(b.fanZ,lane);
  }
});

test('Crates, magnet carries and respawns can reach the new corners',t=>{
  const m=game(t),p=m.ps[0];
  m.firstDrop=0;stepItems(m,DT);
  assert.equal(m.drops.length,2);
  assert.ok(m.drops.some(d=>Math.abs(d.z)>OPEN.z));
  const edge=LONG.corner-1.6;
  Object.assign(p,{x:LONG.x-LONG.corner+Math.SQRT1_2*edge,z:LONG.z-LONG.corner+Math.SQRT1_2*edge,
    aimX:Math.SQRT1_2,aimZ:Math.SQRT1_2,magnet:3});
  attach(m,p);m.soccer(DT);
  assert.ok(m.b.x>OPEN.x&&m.b.z>OPEN.z);
  assert.ok(Math.hypot(m.b.x-LONG.x+LONG.corner,m.b.z-LONG.z+LONG.corner)<=LONG.corner-R+1e-6);
  capsize(m,p,1,.5);
  for(let i=0;i<480&&p.out;i++)stepItems(m,DT);
  assert.equal(p.out,0);
  assert.ok(p.z>OPEN.z&&p.z<LONG.z);
});

test('Bots pursue a loose ball past the original corner and take over idle kickoffs',t=>{
  const duel=game(t,{local:false});
  Object.assign(duel.b,{x:74,z:150});
  Object.assign(duel.ps[1],{x:68,z:120});
  const cmd=planDuel(duel);
  assert.ok(cmd.x>0&&cmd.z>0);
  for(const level of [0,1,2]){
    const m=game(t,{premier:true,level});
    for(let i=0;i<8/DT;i++)m.step(DT);
    assert.ok(m.rally>0);
    assert.deepEqual(m.strikers,[2,3]);
    assert.ok(Math.abs(m.remaining-112)<1e-6);
  }
});
