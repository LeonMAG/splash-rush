import test from 'node:test';
import assert from 'node:assert/strict';
import {Match,DT} from '../src/sim.js';
import {FOOTBALL_DROPS,ITEMS,ROLL_STOPS,ROLL_TIME,ramContact,stepItems,attach} from '../src/items.js';
import {OPEN} from '../src/pitch.js';

function setup(mode=1,local=true){
  const events=[];
  const m=new Match({map:'coast',mode,local,waves:false,seed:207,
    circuit:{reset(){},update(){return {time:42,score:0};}},
    emit(name,id,p){events.push({name,id,item:p.item,time:m.time,index:p.rollIndex});}
  });
  for(const d of m.drops)d.wait=100;
  const [a,b]=m.ps;
  function collect(i=0){
    const p=m.ps[i];Object.assign(m.drops[i],{x:p.x,z:p.z,wait:0});
  }
  function run(steps,j1=false,j2=false){
    for(let i=0;i<steps;i++){
      m.time+=DT;
      stepItems(m,DT,[{x:0,z:0,item:j1},{x:0,z:0,item:j2}]);
    }
  }
  const count=(name,id=0)=>events.filter(e=>e.name===name&&e.id===id).length;
  return {m,a,b,collect,run,count,events};
}

test('La ruleta tarda un segundo de simulación y desacelera sin volver a sortear el premio',()=>{
  for(const mode of [0,1,2]){
    const {m,a,collect,run,count,events}=setup(mode);
    collect();run(1);
    const item=a.item,seed=m.seed;
    assert.ok(ITEMS[item]);assert.equal(a.rollTime,ROLL_TIME);assert.equal(count('rollStart'),1);
    run(119);assert.equal(count('loot'),0);assert.equal(a.active,'');
    run(1);assert.equal(count('loot'),1);assert.equal(a.rollTime,0);assert.ok(a.rollFlash>0);
    assert.equal(a.item,item);assert.equal(m.seed,seed);
    assert.equal(count('rollTick'),ROLL_STOPS.length-2);
    for(const [i,e] of events.entries())assert.ok(Math.abs(e.time-DT-ROLL_STOPS[i])<1e-8);
    run(70);assert.equal(a.rollFlash,0);assert.equal(a.item,item);
    assert.equal(count('loot'),1);
  }
});
test('Pulsar al recoger o durante el giro activa una sola vez. No gasta el objeto del segundo piloto',()=>{
  for(const sameTick of [false,true]){
    const {a,b,collect,run,count}=setup();
    collect();collect(1);run(1,sameTick);
    const item=a.item,other=b.item;
    run(22);run(1,true);run(6);run(90,true);
    assert.equal(a.rollQueued,true);assert.equal(a.active,'');
    run(1,true);
    assert.equal(a.active,item);assert.equal(a.item,'');assert.equal(a.itemTime,ITEMS[item].duration);
    assert.equal(count('loot'),1);assert.equal(count('loot',1),1);
    assert.equal(b.item,other);assert.equal(b.active,'');assert.equal(count('use',1),0);
    run(35,true);assert.equal(count('use'),1);
    run(1,false,true);assert.equal(count('use',1),1);
  }
});
test('Si la moto vuelca, conserva la orden. Si la derriban se cancela la ruleta y no suena el premio',()=>{
  const {m,a,b,collect,run,count}=setup();
  collect();run(1);run(17,true);a.tumble=1;run(120);
  assert.equal(count('loot'),1);assert.equal(count('use'),0);assert.equal(a.rollQueued,true);
  a.tumble=0;run(1);assert.equal(count('use'),1);assert.equal(a.rollQueued,false);
  collect(1);run(1);run(32,false,true);
  Object.assign(a,{boost:true,vx:36,vz:0});
  assert.equal(ramContact(m,a,b,1,0,36),true);
  assert.equal(b.rollTime,0);assert.equal(b.rollQueued,false);assert.equal(b.item,'');
  run(300);assert.equal(count('loot',1),0);assert.equal(count('use',1),0);
  assert.ok(b.safe>0);assert.ok(Math.abs(b.z)>OPEN.z*.65);
});
test('La IA espera a la revelación y un imán lanzado junto a una caja no dispara el siguiente objeto',()=>{
  const {m,a,b,collect,run,count}=setup(1,false);
  collect(1);run(1);b.item='shield';run(119);assert.equal(count('use',1),0);
  run(120);assert.equal(count('use',1),1);
  a.active='magnet';a.itemTime=3;a.magnet=3;a.aimX=1;a.aimZ=0;
  a.x=OPEN.x-2;a.z=OPEN.z-1;attach(m,a);
  assert.ok(m.b.x>OPEN.x*.95&&m.b.x<OPEN.x);
  assert.ok(m.b.z>OPEN.z*.95&&m.b.z<OPEN.z);
  collect();run(1,true);
  assert.equal(m.b.vx,63);assert.equal(m.b.owner,-1);assert.equal(a.rollTime,ROLL_TIME);
  assert.equal(a.rollQueued,false);run(140,true);assert.equal(count('use'),0);
});
test('Las cajas cubren los cuatro cuadrantes del campo grande y dejan espacio de maniobra',()=>{
  for(let seed=1;seed<=60;seed++){
    const m=new Match({mode:1,premier:true,map:'coast',seed:991*seed});
    assert.equal(m.drops.length,FOOTBALL_DROPS);
    for(const x of [-1,1])for(const z of [-1,1]){
      const group=m.drops.filter(d=>d.x*x>0&&d.z*z>0);
      assert.ok(group.length>=8);
      assert.ok(group.some(d=>d.x*x>OPEN.x*.63&&d.z*z>OPEN.z*.7));
    }
    for(const [i,d] of m.drops.entries()){
      assert.equal(d.wait,0);
      assert.ok(m.drops.every((q,j)=>i===j||Math.hypot(d.x-q.x,d.z-q.z)>=10));
    }
  }
});
