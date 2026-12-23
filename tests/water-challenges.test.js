import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from 'three';
import {prepareDemolition,createDemolition} from '../src/demolition.js';
import {createCircuit} from '../src/circuit.js';
import {Match,DT} from '../src/sim.js';

await prepareDemolition();
const seconds=(n,fn)=>{for(let i=0;i<Math.round(n/DT);i++)fn();};
function assault(t){
  const events=[];
  const d=createDemolition((name,id,pos)=>events.push({name,id,pos}),true);
  t.after(()=>d.dispose());
  const p={x:0,z:36,vx:0,vz:0,y:0,tank:0,boost:false};
  const go=(x,z,vz=-25,y=0,boost=true)=>{
    Object.assign(p,{x,z,vz,y,boost});d.step(DT,p);
  };
  const away=(s=.42)=>{go(0,47,0,0,false);seconds(s,()=>d.step(DT,p));};
  const ram=(f,y=0)=>go(f.x,f.z+f.radius+.9,-25,y);
  return {d,events,p,go,away,ram};
}

test('Demolición abierta exige moverse de torre en torre y combina la conducción con las cargas',t=>{
  const {d,events}=assault(t);
  const m=new Match({map:'coast',mode:3,demolition:d,waves:false});
  assert.equal(d.blocks.length,223);assert.equal(d.goal,3);
  assert.equal(m.ps[0].z,36);assert.equal(d.time,22);
  seconds(2,()=>m.step(DT));assert.equal(d.time,22);
  m.serveBall();
  seconds(1.05,()=>m.step(DT,{x:0,z:-1,boost:true}));
  assert.equal(d.cleared,1);assert.equal(m.score[0],300);assert.equal(d.charges,1);
  assert.equal(events.filter(x=>x.name==='armor').length,1);
  assert.ok(d.blocks.some(b=>b.down&&Math.abs(b.x-b.ox)>.1));
  assert.ok(d.blocks.every(b=>b.down||!b.body));
  seconds(6,()=>m.step(DT,{x:0,z:-1,boost:true}));
  assert.equal(d.cleared,1);assert.equal(m.score[0],300);
  seconds(20,()=>m.step(DT));
  assert.equal(m.phase,'over');assert.equal(d.stage,1);assert.equal(d.time,0);
});

test('El escudo aguanta un choque sin turbo. Vaciar el depósito dirige a una batería y recargar cuesta un desvío',t=>{
  const {d,go,ram,away,p,events}=assault(t);
  go(0,18.3,-17,0,false);
  assert.equal(d.forts[0].hp,1);assert.equal(d.charges,2);
  assert.ok(p.vz>0);assert.ok(events.some(e=>e.name==='ramSlow'));
  away();ram(d.forts[0]);away();ram(d.forts[2]);
  assert.equal(d.charges,0);assert.equal(d.score,900);assert.equal(d.combo,2);
  assert.ok(d.cells.includes(d.target));
  away(1.2);ram(d.forts[1]);assert.equal(d.cleared,2);
  assert.ok(events.some(e=>e.name==='dry'));
  const cell=d.target;go(cell.x,cell.z);
  assert.equal(p.tank,100);assert.equal(d.charges,2);assert.ok(cell.wait>0);
  go(cell.x,cell.z);assert.equal(d.charges,2);assert.equal(d.target,d.forts[1]);
  away();ram(d.forts[1]);assert.ok(d.between);
  assert.equal(d.score,300+600+900+600+100);
  const time=d.time;away(.8);assert.equal(d.time,time);
  away(.85);assert.equal(d.stage,2);assert.equal(d.goal,4);
  assert.equal(d.charges,2);assert.ok(d.time<22);
  assert.equal(events.filter(e=>e.name==='clear').length,1);
});

test('El remate aéreo abre dos capas con una única carga y una pasada normal solo quita una',t=>{
  for(const jump of [false,true]){
    const {d,ram,away,go}=assault(t);
    ram(d.forts[0]);away();ram(d.forts[1]);away();
    go(d.target.x,d.target.z);ram(d.forts[2]);away(1.65);
    const f=d.forts.find(f=>f.hp===2);
    const before=d.score;ram(f,jump?1.35:0);
    assert.equal(d.charges,1);assert.equal(f.hp,jump?0:1);
    assert.equal(d.score-before,jump?400:100);
    if(!jump){
      seconds(.15,()=>ram(f));
      assert.equal(d.charges,1);
      away(.8);ram(f);assert.equal(f.hp,0);assert.equal(d.charges,0);
    }
    d.dispose();assert.equal(d.blocks.length,0);
  }
});

test('Cada mapa tiene un circuito de 15 puertas, 3 relojes y zonas de puntuación de precisión',()=>{
  const circuit=createCircuit(new Scene()),paths=new Set();
  for(const map of ['lagoon','coast','storm']){
    const m=new Match({map,mode:2,circuit});
    const p=m.ps[0];let s=m.circuitState;
    assert.equal(s.total,15);assert.equal(p.z,36);assert.equal(s.target.z,22);
    const points=[];
    for(let i=0;i<15;i++){
      points.push([s.target.x,s.target.z]);
      const prev=s;
      s=circuit.update(.5,s.target);
      assert.equal(s.pickup,true);assert.equal(s.target.x,prev.next.x);
      assert.ok(s.gain===(s.perfect?150:100)*s.combo);
      if(!i){assert.equal(s.perfect,true);assert.equal(s.gain,150);}
      circuit.draw(i*.5,m);
    }
    assert.equal(s.time,45-7.5+3);assert.equal(s.lap,2);
    assert.ok(s.scale<m.circuitState.scale);assert.ok(s.window<2.5);
    assert.ok(points.some(([x,z])=>Math.abs(x)>19&&Math.abs(z)>30));
    paths.add(JSON.stringify(points));
    circuit.reset(m);s=circuit.update(.4,{x:2.33,z:22});
    assert.equal(s.score,100);assert.equal(s.perfect,false);
  }
  assert.equal(paths.size,3);
  circuit.reset();assert.equal(circuit.update(0,{x:0,z:14}).total,10);
});
