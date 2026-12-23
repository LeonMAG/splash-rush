import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, DT, R, NET, idle } from '../src/sim.js';

const input = (x=0, z=0, boost=false, jump=false) => ({x,z,boost,jump});
const seconds = t => Math.round(t/DT);

function fixture(opts={}) {
  const events=[];
  const m=new Match({local:true, waves:false, seed:45253, ...opts,
    emit:(name,id)=>events.push([name,id])});
  const count = name => events.filter(e=>e[0]===name).length;
  const step = (n=1,a=idle,b=idle) => { for(let i=0;i<n;i++)m.step(DT,a,b); };
  function until(predicate,limit=5) {
    for(let i=0;i<seconds(limit)&&!predicate();i++)m.step(DT);
    assert.ok(predicate(),`Se agotó el tiempo en fase ${m.phase}, tanteo ${m.score}`);
  }
  return {m,events,count,step,until};
}

test('La cuenta atrás bloquea los controles, el saque y el consumo de turbo',()=>{
  const {m,count,step,until}=fixture();
  const start=structuredClone(m.ps);
  step(seconds(1),input(1,0,true,true),input(-1,0,true,true));
  assert.deepEqual(m.ps,start);
  assert.equal(m.playTime,0);
  until(()=>m.phase==='live');
  assert.equal(count('go'),1);
  assert.equal(count('count'),3);
  assert.ok(m.b.vz>0 && m.b.vy>0);
  const aim=m.landing();
  assert.ok(Math.hypot(aim.x-m.ps[0].x,aim.z-m.ps[0].z)<2.8);
});

test('Los dos pilotos reciben mandos independientes y la red separa sus mitades',()=>{
  const {m,step}=fixture();
  m.serveBall();
  step(seconds(1.7),input(1,-1,true),input(-1,1,true));
  const [p,q]=m.ps;
  assert.ok(p.x>10 && q.x< -10);
  assert.ok(p.z>0 && p.z<3 && q.z<0 && q.z> -3);
  assert.ok(p.x<=12.58 && q.x>=-12.58);
  assert.equal(p.tank,q.tank);
});

test('Turbo acelera en la dirección del morro, agota el depósito y se recarga',()=>{
  const normal=fixture({mode:1}), turbo=fixture({mode:1});
  for(const f of [normal,turbo])f.m.serveBall();
  normal.step(seconds(.3),input(0,-1));
  turbo.step(seconds(.3),input(0,0,true));
  const p=turbo.m.ps[0];
  assert.ok(-p.vz > -normal.m.ps[0].vz * 1.4);
  assert.equal(turbo.count('turbo'),1);
  assert.ok(p.tank<100 && p.tank>0);
  for(let i=0;i<seconds(4)&&p.boost;i++)turbo.m.drive(p,input(1,0,true),DT);
  assert.equal(p.boost,false);
  assert.ok(p.tank>=0 && p.tank<2);
  for(let i=0;i<seconds(8);i++)turbo.m.drive(p,idle,DT);
  assert.equal(p.tank,100);
});

test('El salto exige una nueva pulsación tras el aterrizaje',()=>{
  const {m,step,count}=fixture({mode:1});
  m.serveBall();
  const jump=input(0,0,false,true);
  step(seconds(.32),jump);
  assert.ok(m.ps[0].y>1);
  step(seconds(1.1),jump);
  assert.equal(m.ps[0].y,0);
  assert.equal(count('splash'),1);
  assert.equal(count('jump'),1);
  step();
  step(1,jump);
  assert.equal(count('jump'),2);
});

test('El oleaje se anuncia, empuja la moto y permite saltar más alto',()=>{
  function sea(waves) {
    const {m,step,count}=fixture({mode:1,waves});
    m.serveBall();
    step(seconds(9));
    const drift=Math.abs(m.ps[0].z-12);
    step(seconds(.35),input(0,0,false,true));
    const high=m.ps[0].y;
    step(seconds(6));
    return {alerts:count('wave'),drift,high,wave:m.wave};
  }
  const calm=sea(false),surf=sea(true);
  assert.equal(calm.alerts,0);
  assert.equal(surf.alerts,1);
  assert.ok(surf.drift>calm.drift);
  assert.ok(surf.high>calm.high+.35);
  assert.equal(surf.wave,0);
});

test('Vóley admite remates dirigidos a las dos esquinas desde ambos campos',()=>{
  for(const id of [0,1])for(const side of [-1,1]){
    const {m,step,count,until}=fixture();
    m.serveBall();
    const p=m.ps[id],b=m.b;
    Object.assign(b,{x:p.x,z:p.z,y:3,vy:-5,vx:0,vz:0});
    const hit=input(side,0,true,true);
    step(1,id===0?hit:idle,id===1?hit:idle);
    assert.equal(count('smash'),1);
    assert.equal(b.last,id);
    assert.equal(m.rally,1);
    assert.ok(m.landing().x*side>9);
    assert.ok(m.landing().z*p.z<0);
    until(()=>b.z*p.z<=0);
    assert.ok(b.y>NET+R-.05);
    until(()=>m.phase==='point');
    assert.equal(m.score[id],1);
    assert.equal(count('point'),1);
    assert.equal(m.serve,1-id);
    until(()=>m.phase==='live');
    assert.ok(m.b.vz*p.z<0);
    assert.equal(m.rally,0);
  }
});

test('Una pelota baja rebota en la red y puntúa para el otro campo al caer',()=>{
  const {m,count,step,until}=fixture();
  m.serveBall();
  Object.assign(m.b,{x:6,z:.02,y:2,vx:0,vz:-8,vy:-2,last:0});
  step();
  assert.ok(m.b.z>0 && m.b.vz>0);
  assert.equal(count('hit'),1);
  until(()=>m.phase==='point');
  assert.deepEqual(m.score,[0,1]);
});

test('El toque de agua cierra el punto sin conceder un remate en ese mismo paso',()=>{
  for(const id of [0,1]){
    const {m,step,count}=fixture();
    m.serveBall();
    const p=m.ps[id];
    Object.assign(m.b,{x:p.x,z:p.z,y:R+.001,vx:0,vz:0,vy:-2,last:1-id});
    const hit=input(1,0,true,true);
    step(1,hit,hit);
    assert.equal(m.b.y,R);
    assert.equal(m.b.last,1-id);
    assert.equal(m.rally,0);
    assert.equal(count('smash')+count('hit'),0);
    assert.equal(count('point'),1);
    assert.equal(m.score[1-id],1);
  }
});

test('Vóley normal se puede ganar con colocación, salto y remates a contrapié',()=>{
  // El piloto solo usa las entradas públicas cada 158 ms y el punto de caída.
  const {m,step,count}=fixture({local:false,waves:true,level:1});
  for(let i=0;i<seconds(180)&&m.phase!=='over';i+=19){
    const [p,q]=m.ps,b=m.b;
    const a=input();
    if(b.vz>0){
      const {x,z,t}=m.landing();
      const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);
      if(d>.5){a.x=dx/d;a.z=dz/d;}
      a.boost=d>6;
      a.jump=t<.47;
      if(t<.31){a.x=Math.sign(-q.x)||1;a.z=0;a.boost=true;}
    }else if(b.vz<0){
      const dx=-p.x,dz=13-p.z,d=Math.hypot(dx,dz);
      if(d>.3){a.x=dx/d;a.z=dz/d;}
    }
    step(19,a);
  }
  assert.equal(m.phase,'over');
  assert.equal(m.winner,0);
  assert.ok(count('smash')>0);
});

test('Tras un gol, la nueva salida de fútbol varía de posición y sigue en la piscina',()=>{
  const {m,step,until}=fixture({mode:1,local:false});
  const first=m.ps[1];
  m.serveBall();
  Object.assign(m.b,{x:0,y:R,z:-21.99,vz:-10});
  step();
  until(()=>m.phase==='live');
  assert.notEqual(m.b.x,0);
  assert.ok(Math.abs(m.b.x)<12);
  assert.notEqual(m.ps[1].x,first.x);
});

test('Fútbol distingue el larguero y el lateral de la línea de gol',()=>{
  for(const sign of [-1,1]){
    const {m,step,count}=fixture({mode:1});
    m.serveBall();
    for(const [x,y] of [[7,2],[0,6]]){
      Object.assign(m.b,{x,y,z:sign*(22-R-.01),vz:sign*12,vx:0,vy:0});
      step();
      assert.ok(m.b.vz*sign<0);
      assert.deepEqual(m.score,[0,0]);
    }
    Object.assign(m.b,{x:0,y:2,z:sign*21.6,vz:sign*12,vx:0,vy:0});
    step();
    assert.equal(count('point'),0);
    step(8);
    assert.deepEqual(m.score,sign<0?[1,0]:[0,1]);
    assert.equal(count('point'),1);
  }
});

test('Fútbol aplica el impulso del golpe una sola vez y permite cruzar el centro',()=>{
  const {m,step,count}=fixture({mode:1});
  m.serveBall();
  Object.assign(m.ps[0],{x:0,z:2,vz:-9});
  Object.assign(m.b,{x:0,y:R,z:0});
  step(2,input(0,-1,true,true));
  assert.ok(m.b.vz< -10 && m.b.vy>0);
  assert.equal(m.b.last,0);
  assert.equal(count('smash'),1);
  step(seconds(.25),input(0,-1,true));
  assert.ok(m.ps[0].z<0);
});

test('Se cierra el partido al alcanzar cinco puntos o tres goles y queda congelado',()=>{
  for(const mode of [0,1])for(const id of [0,1]){
    const {m,step,until,count}=fixture({mode,local:false});
    const goal=mode===0?5:3;
    assert.equal(m.goal,goal);
    for(let k=1;k<=goal;k++){
      until(()=>m.phase==='live');
      const sign=id===0?-1:1;
      Object.assign(m.b,mode===0
        ?{x:10,z:sign*6,y:R+.01,vx:0,vy:-3,vz:0}
        :{x:0,z:sign*21.99,y:R,vx:0,vy:0,vz:sign*8});
      step();
      assert.equal(m.phase,'point');
      assert.equal(m.score[id],k);
    }
    until(()=>m.phase==='over');
    assert.equal(count('point'),goal);
    assert.equal(count(id?'lose':'win'),1);
    assert.equal(m.winner,id);
    const end=JSON.stringify(m);
    step(240,input(1,1,true,true));
    assert.equal(JSON.stringify(m),end);
  }
});

test('La CPU juega de forma reproducible y no acepta las entradas del segundo teclado',()=>{
  function play(mode,level,other){
    const {m,step,events}=fixture({mode,level,local:false,waves:true});
    step(seconds(30),idle,other);
    assert.ok(events.some(([name,id])=>(name==='smash'||name==='hit')&&id===1));
    for(const body of [m.b,...m.ps]){
      for(const field of ['x','y','z','vx','vy','vz'])assert.ok(Number.isFinite(body[field]));
    }
    return {events,b:m.b,ps:m.ps,score:m.score,phase:m.phase};
  }
  for(const mode of [0,1])for(const level of [0,1,2]){
    assert.deepEqual(play(mode,level,idle),play(mode,level,input(1,1,true,true)));
  }
});

test('Una boya de fútbol rellena el turbo, concede impulso extra y vuelve a aparecer',()=>{
  const {m,count,step}=fixture({mode:1});
  m.serveBall();
  const p=m.ps[0],pad=m.pads[0];
  Object.assign(p,{x:pad.x,z:pad.z,tank:8});
  step();
  assert.equal(p.tank,100);assert.ok(p.overdrive>=2);assert.equal(count('pickup'),1);
  step(seconds(.5),input(1,0,true));
  assert.equal(p.tank,100);assert.ok(p.vx>22);
  step(seconds(7));
  assert.equal(pad.wait,0);assert.equal(p.overdrive,0);
});
