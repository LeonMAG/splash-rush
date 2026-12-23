import test from 'node:test';
import assert from 'node:assert/strict';
import {Match,DT,idle,R} from '../src/sim.js';
import {prepareBall} from '../src/ball-physics.js';
import {ITEMS,ROLL_TIME} from '../src/items.js';
import {OPEN} from '../src/pitch.js';
import {openGates} from '../src/circuit.js';
import {OPEN_REEFS} from '../src/navigation.js';
import {crestDistance} from '../src/swell.js';

await prepareBall();

function game(t,settings={}){
  const events=[];
  const m=new Match({mode:1,local:true,map:'coast',waves:false,seed:2714,...settings,
    emit:(name,id,p)=>events.push({name,id,x:p?.x,z:p?.z})});
  t.after(()=>m.dispose());
  m.serveBall();
  const run=(n,a=idle,b=idle)=>{for(let i=0;i<n;i++)m.step(DT,a,b);};
  const seen=name=>events.filter(e=>e.name===name);
  return {m,b:m.b,p:m.ps[0],q:m.ps[1],run,seen};
}

test('El campo abierto distribuye cajas entre ambas mitades sin solaparlas con los arrecifes',t=>{
  for(let seed=1;seed<=15;seed++){
    const {m}=game(t,{reef:true,seed:seed*2345});
    assert.equal(m.halfX,64);assert.equal(m.halfZ,104);
    assert.deepEqual(m.pads,[]);
    assert.equal(m.drops.length,40);
    assert.equal(m.drops.filter(d=>d.z>0).length,20);
    for(const d of m.drops){
      assert.ok(Math.abs(d.x)<OPEN.x-1&&Math.abs(d.z)<OPEN.z-1);
      assert.ok(OPEN_REEFS.every(r=>Math.hypot(d.x-r.x,d.z-r.z)>r.r+1.5));
    }
  }
});

test('El saque pasa por una caja. Se conserva hasta pulsar el botón y la nueva caja cambia de posición',t=>{
  const {m,p,run,seen}=game(t);
  const crate=m.drops[0],start=[crate.x,crate.z];
  run(88,{...idle,z:-1,boost:true});
  assert.equal(seen('rollStart').length,1);assert.ok(ITEMS[p.item]);assert.ok(p.rollTime>0);
  assert.equal(seen('loot').length,0);
  const name=p.item;run(Math.ceil(ROLL_TIME/DT));assert.equal(p.item,name);assert.equal(p.active,'');
  assert.equal(seen('loot').length,1);assert.equal(p.rollTime,0);
  run(1,{...idle,item:true});
  assert.equal(p.item,'');assert.equal(p.active,name);
  assert.equal(p.itemTime,ITEMS[name].duration);
  run(16,{...idle,item:true});assert.equal(seen('use').length,1);
  run(1100);assert.equal(p.active,'');
  assert.equal(crate.wait,0);assert.notDeepEqual([crate.x,crate.z],start);
});

test('El imán conserva el balón, permite apuntar y se dispara al segundo toque',t=>{
  const {p,b,run,seen}=game(t);
  p.item='magnet';p.z=2.9;
  run(1,{...idle,item:true});
  assert.equal(b.owner,0);assert.equal(seen('catch').length,1);
  run(20,{...idle,x:1,item:true});
  assert.equal(b.owner,0);assert.ok(b.x>p.x+2);
  run(2,{...idle,x:-1});
  run(1,{...idle,item:true});
  assert.equal(b.owner,-1);assert.ok(b.vx< -37);assert.equal(seen('launch').length,1);
  assert.equal(p.active,'');assert.equal(p.item,'');
});

test('El imán no permite retener la pelota hasta que se agote el partido',t=>{
  const {p,b,run,seen}=game(t);
  p.item='magnet';p.z=2.9;
  run(294,{...idle,item:true});
  assert.equal(b.owner,-1);assert.ok(b.vz< -30);assert.equal(seen('launch').length,1);
});

test('El turbo derriba de frente sin afectar al roce lateral. El piloto reaparece con protección',t=>{
  const a=game(t),b=game(t);
  for(const {p,q} of [a,b]){
    Object.assign(p,{x:10,z:2.4,vz:-38});Object.assign(q,{x:10,z:0});
  }
  a.run(1,{...idle,z:-1,boost:true});assert.equal(a.seen('knockout').length,1);
  assert.equal(a.q.struckBy,0);assert.ok(a.q.out>2);a.run(265);
  assert.ok(a.q.safe>1&&a.q.out===0);assert.equal(a.seen('respawn').length,1);
  Object.assign(b.p,{vx:38,vz:0});
  b.run(1,{...idle,x:1,boost:true});assert.equal(b.seen('knockout').length,0);
});

test('Escudo, ariete, titán y pulso tienen efectos jugables distintos',t=>{
  const shield=game(t),ram=game(t),pulse=game(t),titan=game(t);
  for(const {p,q} of [shield,ram]){
    Object.assign(p,{x:10,z:2.4,vz:-38});Object.assign(q,{x:10,z:0});
  }
  shield.q.item='shield';shield.run(1,{...idle,z:-1,boost:true},{...idle,item:true});
  assert.equal(shield.seen('block').length,1);assert.equal(shield.q.out,0);
  ram.p.vz=-11;ram.p.item='ram';ram.run(1,{...idle,z:-1,item:true});
  assert.equal(ram.seen('knockout').length,1);
  for(const g of [pulse,titan]){
    g.p.item=g===pulse?'pulse':'titan';g.p.z=4.5;
    g.run(1,{...idle,item:true});
  }
  assert.ok(pulse.b.vz< -12);assert.equal(titan.b.vz,0);
  titan.p.z=3.55;titan.run(1);assert.ok(titan.b.vz< -12);
});

test('El retorno de cada turbina frena gradualmente, levanta la bola y la devuelve antes de escapar',t=>{
  for(const side of [-1,1])for(const lane of [-72,-24,24,72]){
    const {b,run,seen}=game(t);
    Object.assign(b,{x:51.5*side,z:lane,vx:77*side});
    run(8);assert.ok(b.vx*side>44&&b.vx*side<75);
    let extent=0;for(let i=0;i<41;i++){run(1);extent=Math.max(extent,Math.abs(b.x));}
    assert.ok(extent>60&&extent<64);
    assert.ok(b.vx*side< -38&&b.y>R+.5);
    assert.equal(seen('fan').length,1);
    assert.equal(b.fanX,side*66);assert.equal(b.fanZ,lane);
  }
});

test('Jolt resuelve los marcos a toda velocidad, distingue la red y respeta el paso de gol',t=>{
  for(const s of [-1,1]){
    for(const [x,y,score] of [[12.7,3,false],[0,9.4,false],[0,14,false],[0,4,true]]){
      const {m,b,run}=game(t);
      Object.assign(b,{x,y,z:s*101,vz:s*80});
      run(20);
      assert.equal(m.phase,score?'point':'live');
      if(score)assert.equal(m.winner,s<0?0:1);
      else assert.ok(s*b.vz<0);
      assert.ok(m.ballPhysics);
    }
  }
});

test('Arrecife usa cuerpos de Jolt para las ocho boyas y evita colisiones fantasma por encima',t=>{
  for(const o of OPEN_REEFS)for(const h of [R,5]){
    const {m,b,run,seen}=game(t,{reef:true});
    const s=Math.sign(o.x);
    Object.assign(b,{x:o.x-s*(o.r+4.4),z:o.z,vx:s*68,y:h});run(17);
    if(h===R){assert.ok(s*b.vx<0&&b.vy>0);assert.equal(seen('bumper').length,1);}
    else assert.ok(s*b.vx>0);
    m.dispose();
  }
});

test('La cresta del mar levanta el balón, mientras el lago tranquilo conserva su trayectoria',t=>{
  for(const map of ['storm','lagoon']){
    const {m,b,run}=game(t,{map,waves:true});
    m.time=7.3;
    assert.ok(crestDistance(b.x,b.z,m.time)>0&&crestDistance(b.x,b.z,m.time+.5)<0);
    run(60);
    if(map==='storm')assert.ok(b.y>2&&b.vz>2);
    else assert.ok(Math.abs(b.y-R)<1e-4&&Math.abs(b.vz)<1e-4);
  }
});

test('El mismo paso de simulación combina dos golpes opuestos y una demolición doble sin depender del turno',t=>{
  const {p,q,b,run,seen}=game(t);
  Object.assign(p,{z:2.55,vz:-15});Object.assign(q,{z:-2.55,vz:15});
  run(1,{...idle,z:-1},{...idle,z:1});
  assert.equal(seen('clash').length,1);assert.equal(b.last,-1);assert.ok(b.vy>7);
  Object.assign(p,{x:13,z:1.26,vz:-38});Object.assign(q,{x:13,z:-1.26,vz:38});
  run(1,{...idle,z:-1,boost:true},{...idle,z:1,boost:true});
  assert.equal(seen('knockout').length,2);assert.ok(p.out>0&&q.out>0);
});

test('Las cajas adaptan el inventario a los riesgos del deporte y al oleaje elegido',t=>{
  for(const mode of [0,2])for(const map of ['lagoon','storm']){
    const circuit={reset(){},update(){return {time:40,score:0};}};
    const {m,p,run}=game(t,{mode,map,waves:true,circuit});
    if(mode===2){
      for(const d of m.drops){
        assert.ok(openGates(map).every(g=>Math.hypot(g.x-d.x,g.z-d.z)>=4.7));
      }
    }
    const options=new Set();
    for(let i=0;i<24;i++){
      p.item='';const d=m.drops[0];Object.assign(d,{wait:0,x:p.x,z:p.z});
      run(1);options.add(p.item);
    }
    const expected=mode===0?['titan','pulse','turbo']:['turbo'];
    if(map==='storm')expected.push('shield');
    assert.deepEqual([...options].sort(),expected.sort());
  }
});

test('El piloto con escudo atraviesa una rompiente y los rivales caídos dejan de tocar el balón',t=>{
  const {m,b,p,run}=game(t,{map:'storm',waves:true});
  p.item='shield';p.z=0;p.x=4;
  m.time=7.3;run(86,{...idle,item:true});
  assert.equal(p.tumble,0);assert.ok(p.shield>5);
  p.tumble=.85;
  Object.assign(b,{x:p.x,z:p.z,y:R,vx:0,vy:0,vz:0});
  run(2);
  assert.equal(m.rally,0);
});
