import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prepareDemolition,createDemolition} from '../src/demolition.js';
import {Match,DT} from '../src/sim.js';
await prepareDemolition();
function round(){
  const ev=[];
  const d=createDemolition((n,id,p)=>ev.push({n,id,p}));
  const m=new Match({mode:3,demolition:d,local:true,waves:false});
  const run=(s,input)=>{for(let i=0;i<Math.round(s/DT);i++)m.step(DT,input);};
  return {d,m,ev,run};
}
test('Jolt mantiene el castillo intacto si no hay impacto y la cuenta atrás no resta tiempo',()=>{
  const {m,d,run}=round();
  try{
    run(2);assert.equal(d.time,18);assert.equal(m.local,false);
    run(3);assert.equal(d.score,0);assert.equal(d.cleared,0);assert.equal(d.blocks.length,75);
    for(const b of d.blocks)assert.ok(Math.abs(b.y-b.oy)<.001);
  }finally{d.dispose();}
});
test('Una embestida desencadena derribos, premios de oro y otra formación sin duplicar la bonificación',()=>{
  const {m,d,run,ev}=round();
  try{
    m.serveBall();run(1.38,{x:0,z:-1,boost:true});
    assert.ok(d.cleared>=d.goal);assert.equal(d.combo,5);
    assert.ok(d.blocks.some(b=>b.down&&Math.abs(b.qx)+Math.abs(b.qz)>.01));
    assert.ok(d.score>1200);assert.equal(m.score[0],d.score);assert.equal(ev.filter(e=>e.n==='clear').length,1);
    run(1.45);assert.equal(d.stage,2);assert.equal(d.platforms.length,3);assert.ok(d.target);
    assert.ok(ev.some(e=>e.n==='break'&&e.p.gold));assert.equal(d.cleared,0);
    run(59);assert.equal(m.phase,'over');assert.equal(d.time,0);
    const total=d.score;run(.5);assert.equal(d.score,total);
  }finally{d.dispose();d.dispose();}
});
test('Las oleadas se pueden encadenar con controles de conducción normales',()=>{
  const {m,d,run}=round();
  try{
    m.serveBall();
    for(let i=0;i<120*32;i++){
      const p=m.ps[0],a=d.target;
      const x=a?a.x-p.x:0,z=a?a.z-p.z:0,k=Math.max(1,Math.hypot(x,z));
      m.step(DT,{x:x/k,z:z/k,boost:!!a});
      if(d.stage>=6)break;
    }
    assert.ok(d.stage>=6,'oleada '+d.stage);
    assert.ok(Number.isFinite(d.score));
  }finally{d.dispose();}
});
test('Un reinicio descarta los cuerpos de la partida anterior',()=>{
  for(let i=0;i<12;i++){
    const {d,m,run}=round();
    assert.equal(d.score,0);assert.equal(d.stage,1);m.serveBall();run(.96,{x:0,z:-1,boost:true});
    assert.ok(d.score>0);d.dispose();assert.equal(d.blocks.length,0);
  }
});
