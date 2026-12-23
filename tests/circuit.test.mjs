import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from 'three';
import {createCircuit} from '../src/circuit.js';
import {Match,DT} from '../src/sim.js';
const setup=()=>createCircuit(new Scene());
test('El circuito procesa pasos largos, encadena aros y da un segundo en la quinta puerta',()=>{
  const circuit=setup();
  let s=circuit.update(.25,{x:0,z:0});
  assert.equal(s.score,100);
  for(let i=1;i<5;i++){
    s=circuit.update(.25,s.target);
    assert.ok(s.pickup);
    assert.equal(s.combo,i+1);
    circuit.draw(i*.25);
  }
  assert.equal(s.score,1500);assert.equal(s.time,44.75);
  const target=s.target;
  s=circuit.update(2.2,{x:8,z:-7});
  assert.equal(s.combo,0);
  s=circuit.update(.25,target);assert.equal(s.score,1600);
  assert.equal(s.combo,1);
});
test('En solitario se puede cruzar el primer aro y agotar la cuenta atrás sin mover la moto rival',()=>{
  const m=new Match({mode:2,local:true,circuit:setup(),waves:false});
  assert.equal(m.local,false);
  for(let t=0;t<4;t+=DT)m.step(DT,{x:0,z:-1});
  assert.equal(m.score[0],100);
  for(let t=0;t<47;t+=DT)m.step(DT);
  assert.equal(m.phase,'over');assert.equal(m.circuitState.time,0);
  assert.equal(m.score[0],100);
  assert.equal(m.ps[1].z,-14);
});
test('El multiplicador se limita a cinco y reiniciar restablece el reloj y el recorrido',()=>{
  const circuit=setup();
  let s=circuit.update(0,{x:0,z:14});const first=s.target;
  for(let i=0;i<20;i++)s=circuit.update(.55,s.target);
  assert.equal(s.combo,5);assert.equal(s.score,9000);assert.deepEqual(s.target,first);
  circuit.reset();s=circuit.update(0,{x:0,z:14});
  assert.equal(s.score,0);assert.equal(s.time,45);assert.deepEqual(s.target,first);
});
