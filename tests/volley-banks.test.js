import test from 'node:test';
import assert from 'node:assert/strict';
import {Match,DT,idle,NET,R} from '../src/sim.js';
import {volleyBanks} from '../src/volley-banks.js';

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} vs ${b}`);
const energy=b=>b.vx**2+b.vz**2+(b.sideBank||0)**2+(b.endBank||0)**2;
function inside(b){
  assert.ok(Math.abs(b.x)<=16-R&&Math.abs(b.z)<=24-R);
}
test('Volley cushions cannot launch an idle ball or speed up a retreating one',()=>{
  for(const s of [-1,1]){
    const b={x:s*(16-R),z:s*(24-R),vx:0,vz:0};
    for(let i=0;i<60;i++)volleyBanks(b,DT);
    close(b.x,s*(16-R));close(b.z,s*(24-R));
    assert.equal(energy(b),0);
    b.vx=-3*s;b.vz=-1*s;
    for(let i=0;i<60;i++)volleyBanks(b,DT);
    close(b.x,s*(16-R-1.5));close(b.z,s*(24-R-.5));
    assert.equal(energy(b),10);
  }
});
test('Volley sideline brakes and releases progressively, preserving the other components',()=>{
  for(const s of [-1,1])for(const speed of [12,25,32]){
    const b={x:s*13.45,z:6,vx:s*speed,vz:3,y:7,vy:-2};
    let braking=0,releasing=0,peak=b.x*s;
    const fans=[];
    for(let i=0;i<60;i++){
      const before=s*b.vx;
      volleyBanks(b,DT,{emit:(event,id,ball)=>fans.push([event,id,ball.fanX,ball.fanZ])});
      const v=s*b.vx;
      if(v>0&&v<before)braking++;
      if(v<0&&before<0&&v<before)releasing++;
      peak=Math.max(peak,s*b.x);
      inside(b);
    }
    assert.ok(braking>=6&&releasing>=5);
    assert.ok(peak>14&&peak<16-R);
    assert.ok(-s*b.vx>.45*speed&&-s*b.vx<.58*speed);
    assert.deepEqual(fans,[['fan',-1,s*18.25,6]]);
    assert.deepEqual([b.vz,b.y,b.vy],[3,7,-2]);close(b.z,7.5);
  }
});
test('Side and end banks share no energy at corners, even on an extreme close-range hit',()=>{
  let seed=2178;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let trial=0;trial<500;trial++){
    const sx=trial&1?1:-1,sz=trial&2?1:-1;
    const b={x:sx*(16-R-random()*3),z:sz*(24-R-random()*3),vx:sx*random()*150,vz:sz*random()*150};
    for(let i=0;i<160;i++){
      const last=energy(b),xEnergy=b.vx**2+(b.sideBank||0)**2;
      volleyBanks(b,i===159?DT*.41:DT);
      inside(b);
      assert.ok(energy(b)<=last+1e-7);
      assert.ok(b.vx**2+(b.sideBank||0)**2<=xEnergy+1e-7);
      assert.ok(b.vz**2+(b.endBank||0)**2<=last-xEnergy+1e-7);
    }
  }
});
function match(map='coast'){
  const fans=[];
  const m=new Match({map,local:true,mode:0,waves:false,balance:true,emit:(name,id,b)=>{
    if(name==='fan')fans.push({...b});
  }});
  m.serveBall();
  return {m,b:m.b,fans};
}
test('Live sideline smashes track the predicted landing through compression and release',()=>{
  for(const map of ['lagoon','coast','storm'])for(const id of [0,1])for(const side of [-1,1]){
    const {m,b,fans}=match(map),end=id?1:-1;
    Object.assign(b,{x:0,z:m.ps[id].z,y:3,vy:-5,vx:0,vz:0});
    const input={...idle,x:side,z:end,boost:true};
    m.step(DT,id?idle:input,id?input:idle);
    const original=structuredClone(b),target=m.landing();
    assert.deepEqual(b,original);assert.equal(fans.length,0);
    let compressed=false,crossed=false;
    for(let i=0;i<360&&m.phase==='live';i++){
      const aim=m.landing();
      close(aim.x,target.x);close(aim.z,target.z);close(aim.t+i*DT,target.t);
      m.step(DT);inside(b);
      if(!crossed&&b.z*end>=0){crossed=true;assert.ok(b.y>NET+R-.05);}
      if(b.sideBank*side>0)compressed=true;
    }
    assert.ok(compressed&&crossed);assert.equal(fans.length,1);
    assert.equal(m.phase,'point');assert.equal(m.score[id],1);
    close(b.x,target.x);close(b.z,target.z);close(b.y,R);
  }
});
test('Both bank states predict the last fractional tick and clear on a new strike',()=>{
  const {m,b}=match();
  Object.assign(b,{x:13.9,z:22.3,y:2.1,vy:-5,vx:16,vz:8,last:0});
  const target=m.landing();
  m.step(DT);
  assert.ok(b.sideBank>0&&b.endBank>0);
  const old=structuredClone(b);
  for(let i=0;i<40&&m.phase==='live';i++){
    const aim=m.landing();
    close(aim.x,target.x);close(aim.z,target.z);
    m.step(DT);inside(b);
  }
  assert.equal(m.phase,'point');close(b.x,target.x);close(b.z,target.z);
  const other=match().m;
  Object.assign(other.b,old);
  other.strike(other.ps[0],idle);
  assert.equal(other.b.sideBank,0);assert.equal(other.b.endBank,0);
});
