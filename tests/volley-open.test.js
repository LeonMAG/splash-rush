import test from 'node:test';
import assert from 'node:assert/strict';
import {Match,DT,idle,NET,R} from '../src/sim.js';

function game(map='coast'){
  const fans=[];
  const m=new Match({map,local:true,waves:false,emit:(name,id,b)=>{
    if(name==='fan')fans.push({...b});
  }});
  m.serveBall();
  return {m,b:m.b,fans};
}
function close(a,b){assert.ok(Math.abs(a-b)<1e-6,`${a} ≠ ${b}`);}
function hit(m,id,input){
  const p=m.ps[id];
  Object.assign(m.b,{x:p.x,z:p.z,y:3,vy:-5,vx:0,vz:0});
  m.step(DT,id?idle:input,id?input:idle);
  assert.equal(m.b.last,id);
}

test('Los remates a banda vuelven desde la turbina correspondiente en las tres pistas abiertas',()=>{
  for(const map of ['lagoon','coast','storm'])for(const id of [0,1]){
    for(const side of [-1,1])for(const deep of [false,true]){
      const {m,b,fans}=game(map),end=id?1:-1;
      assert.deepEqual([m.halfX,m.halfZ],[16,24]);
      hit(m,id,{...idle,x:side,z:deep?end:0,boost:true});
      const snapshot=structuredClone(b),aim=m.landing();
      assert.ok((b.x+b.vx*aim.t)*side>m.halfX);
      assert.deepEqual(b,snapshot);
      assert.equal(fans.length,0);
      let crossed=false,peak=0,ticks=0;
      for(;ticks<360&&m.phase==='live';ticks++){
        if(ticks%5===0){
          const marker=m.landing();
          close(marker.x,aim.x);close(marker.z,aim.z);close(marker.t+ticks*DT,aim.t);
        }
        m.step(DT);
        if(!crossed&&b.z*end>=0){crossed=true;assert.ok(b.y>NET+R-.05);}
        peak=Math.max(peak,side*b.x);
      }
      assert.equal(crossed,true);
      assert.equal(fans.length,1);
      const event=fans[0];
      assert.equal(event.fanX,18.25*side);
      assert.equal(event.fanZ,(deep?18:6)*end);
      assert.ok(Math.abs(event.fanZ-event.z)<6&&event.fanCooldown>0);
      assert.ok(peak>14&&peak<m.halfX&&peak-side*b.x>1.5);
      assert.ok(b.vx*side<0);
      close(b.x,aim.x);close(b.z,aim.z);close(b.y,R);
      assert.equal(m.phase,'point');assert.equal(m.score[id],1);
      assert.ok(Math.abs(ticks*DT-aim.t)<=DT);
    }
  }
});

test('El chorro frena durante varios pasos y devuelve sin alterar el tiempo de vuelo ni la altura',()=>{
  for(const side of [-1,1])for(const z of [-18,-6,6,18]){
    const {m,b,fans}=game();
    Object.assign(b,{x:13.45*side,z,vx:32*side,y:6,vy:1,vz:0});
    const aim=m.landing();
    let braking=0;
    for(let i=0;i<38;i++){
      const before=side*b.vx;
      m.step(DT);
      if(side*b.vx>0&&side*b.vx<before)braking++;
      assert.ok(Math.abs(b.x)<m.halfX);
      close(b.z,z);close(m.landing().t,aim.t-(i+1)*DT);
    }
    assert.ok(braking>=4&&side*b.vx< -15);
    assert.equal(fans.length,1);assert.equal(fans[0].fanZ,z);
    assert.ok(b.fanCooldown<fans[0].fanCooldown);
    close(m.landing().x,aim.x);
  }
});

test('Los saques, los globos a la esquina y los remates normales conservan su parábola',()=>{
  for(const input of [null,{...idle,x:1},{...idle,x:-.65,boost:true}]){
    const {m,b,fans}=game('lagoon');
    if(input)hit(m,0,input);
    else m.ps[0].x=11;
    const start={...b},aim=m.landing();
    close(aim.x,b.x+b.vx*aim.t);close(aim.z,b.z+b.vz*aim.t);
    for(let i=0;i<360&&m.phase==='live';i++){
      m.step(DT);
      close(b.vx,start.vx);close(b.vz,start.vz);
    }
    assert.equal(m.phase,'point');assert.equal(fans.length,0);
    close(b.x,aim.x);close(b.z,aim.z);
  }
});

test('El estadio clásico conserva sus esquinas y no activa las turbinas',()=>{
  for(const side of [-1,1]){
    const {m,b,fans}=game('classic');
    hit(m,0,{...idle,x:side,boost:true});
    close(m.landing().x,side*11.7);
    for(let i=0;i<360&&m.phase==='live';i++)m.step(DT);
    assert.equal(m.score[0],1);assert.equal(fans.length,0);
    assert.ok(side*b.vx>0);
  }
});
