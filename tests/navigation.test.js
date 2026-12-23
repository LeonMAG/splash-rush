import test from 'node:test';
import assert from 'node:assert/strict';
import {DT,Match} from '../src/sim.js';
import {REEFS,prepareReef,steerReef,collideReef} from '../src/navigation.js';

test('El arrecife comparte una malla y mantiene despejados los saques por el centro',async()=>{
  const ready=prepareReef();
  assert.equal(prepareReef(),ready);
  await ready;
  assert.equal(REEFS.length,4);
  for(const z of [-20,20]){
    assert.deepEqual(steerReef({x:0,z},0,-z),{x:0,z:-z,detour:false});
  }
});

test('Recast guía la moto por los dos laterales sin chocar en las tres dificultades',async()=>{
  await prepareReef();
  for(const level of [0,1,2])for(const x of [-6.1,6.1])for(const z of [-14,14]){
    const m=new Match({mode:1,local:true,level,waves:false});
    const p=m.ps[1];p.x=x;p.z=z;
    let turns=0,clock=0,cmd;
    for(let i=0;i<6/DT&&Math.hypot(p.x-x,p.z+z)>.9;i++){
      if((clock-=DT)<=0){
        clock=[.13,.09,.055][level];
        const aim=steerReef(p,x,-z);
        if(aim.detour)turns++;
        const dx=aim.x-p.x,dz=aim.z-p.z,d=Math.hypot(dx,dz)||.001;
        const speed=[.59,.77,.94][level]*Math.min(1,d/2.5);
        cmd={x:dx/d*speed,z:dz/d*speed,boost:!aim.detour&&d>4.5&&level===2};
      }
      m.drive(p,cmd,DT);
      assert.equal(collideReef(p,false,assert.fail),false);
    }
    assert.ok(turns>0);
    assert.ok(Math.hypot(p.x-x,p.z+z)<1);
  }
});

test('El piloto no persigue un objetivo estimado dentro del flotador',async()=>{
  await prepareReef();
  for(const o of REEFS){
    const aim=steerReef({x:o.x,z:o.z-6},o.x,o.z);
    assert.ok(Math.hypot(aim.x-o.x,aim.z-o.z)>o.r+1.14);
  }
});

test('La CPU busca el lateral del balón cuando vuelve de atacar y se abre para rematar',async()=>{
  await prepareReef();
  const b={x:0,z:0,vx:0,vz:0};
  const returning=steerReef({x:.2,z:5},0,0,b,2);
  assert.ok(returning.x>3&&returning.z>0);
  const flank=steerReef({x:3.3,z:.5},0,0,b,1);
  assert.ok(flank.z< -2.5);
  const shot=steerReef({x:.2,z:-3},0,0,b,1);
  assert.equal(shot.x,0);assert.equal(shot.z,0);
});

test('El flotador devuelve el balón y la moto sin frenar la componente tangencial',()=>{
  const o=REEFS[0];
  for(const isBall of [true,false]){
    const body={x:o.x+o.r+1,y:isBall?1.18:0,z:o.z,vx:-18,vy:0,vz:3,id:1};
    const events=[];
    assert.equal(collideReef(body,isBall,(name,id)=>events.push([name,id])),true);
    assert.ok(body.vx>0&&body.vx<=18);
    assert.equal(body.vz,3);
    assert.ok(body.x>o.x+o.r+1);
    if(isBall)assert.ok(body.vy>0&&body.hot>0);
    body.x-=.05;
    collideReef(body,isBall,(name,id)=>events.push([name,id]));
    assert.deepEqual(events,[['bumper',isBall?-1:1]]);
  }
});

test('Los globos y saltos superan el obstáculo y un aterrizaje en la cima produce rebote',()=>{
  const o=REEFS[0];
  for(const isBall of [true,false]){
    const high=o.h+(isBall?1.18:0);
    const body={x:o.x,y:high+.1,z:o.z,vx:0,vy:-5,vz:7,id:0};
    assert.equal(collideReef(body,isBall,assert.fail),false);
    body.y=high-.02;
    assert.equal(collideReef(body,isBall,()=>{}),true);
    assert.ok(body.vy>0);
    assert.equal(body.y,high);
    assert.equal(body.x,o.x);assert.equal(body.z,o.z);
  }
});
