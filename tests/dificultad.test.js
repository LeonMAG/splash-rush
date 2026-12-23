import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from 'three';
import {shadowScale} from '../src/view.js';
import {R,Match,DT} from '../src/sim.js';
import {createCircuit} from '../src/circuit.js';
import {prepareDemolition,createDemolition} from '../src/demolition.js';

test('La sombra se reduce en todo el vuelo y vuelve al tamaño inicial al caer',()=>{
  let last=shadowScale(R);
  for(let i=1;i<=200;i++){
    const current=shadowScale(R+i/10);
    assert.ok(current<last&&current>.13);last=current;
  }
  assert.ok(shadowScale(R+9)<shadowScale(R)*.3);
});
test('En voleibol se puede leer el vuelo antes de que aparezca la ayuda',()=>{
  for(const level of [0,1,2]){
    const m=new Match({level});m.serveBall();assert.equal(m.showLanding(),level===0);
    for(let i=0;i<1.2/DT;i++)m.step(DT);
    assert.equal(m.showLanding(),level!==2);
    for(let i=0;i<.35/DT;i++)m.step(DT);
    assert.equal(m.showLanding(),true);
  }
});
test('Los aros se estrechan y el margen baja tras cada vuelta',()=>{
  const circuit=createCircuit(new Scene());
  let s=circuit.update(0,{x:0,z:14});
  for(let lap=1;lap<=6;lap++){
    const {scale,window}=s;
    for(let i=0;i<10;i++)s=circuit.update(.5,s.target);
    assert.ok(s.scale<scale&&s.window<window);
    assert.equal(s.lap,lap+1);
  }
  circuit.reset();assert.equal(circuit.update(0,{x:0,z:14}).window,2);
});
test('La pausa entre oleadas no gasta reloj y la nueva cuota exige más precisión',async()=>{
  await prepareDemolition();
  const d=createDemolition(),m=new Match({mode:3,demolition:d,waves:false});
  try{
    m.serveBall();const fraction=d.goal/d.blocks.length;
    for(let i=0;i<160&&!d.between;i++)m.step(DT,{x:0,z:-1,boost:true});
    assert.ok(d.between);
    const remaining=d.time;for(let i=0;i<120;i++)m.step(DT);
    assert.equal(d.time,remaining);
    for(let i=0;i<60;i++)m.step(DT);
    assert.equal(d.stage,2);assert.ok(d.time<18&&d.goal/d.blocks.length>fraction);
    for(let i=0;i<2000;i++)m.step(DT);
    assert.equal(m.phase,'over');assert.equal(d.time,0);
  }finally{d.dispose();}
});
