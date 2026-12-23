import test from 'node:test';
import assert from 'node:assert/strict';
import {Match,DT,idle,R} from '../src/sim.js';
import {prepareBall} from '../src/ball-physics.js';
import {prepareReef,OPEN_REEFS} from '../src/navigation.js';
import {OPEN} from '../src/pitch.js';
import {crestDistance} from '../src/swell.js';

await prepareBall();

function strike({angle=0,speed=35,water=false,map='coast',t=0,player={},ball={},duel=false,reverse=false,mode={}}={}){
  const m=new Match({map,mode:1,local:true,waves:water,seed:2714,...mode});
  try{
    m.serveBall();m.time=t;
    const p=m.ps[0],b=m.b,a=angle*Math.PI/180;
    Object.assign(p,{z:2.3,vz:-speed*Math.cos(a),vx:speed*Math.sin(a),boost:speed>24,...player});
    if(duel)Object.assign(m.ps[1],{z:-2.3,vz:speed*Math.cos(a),vx:-speed*Math.sin(a),boost:speed>24});
    if(reverse)m.ps.reverse();
    Object.assign(b,ball);
    m.soccer(DT);
    return {...b,rally:m.rally};
  }finally{m.dispose();}
}

test('Los tres deportes de fútbol abierto convierten el ángulo en altura y efecto, y el tiro recto conserva velocidad',()=>{
  for(const mode of [{},{premier:true},{reef:true}]){
    const direct=strike({mode}),left=strike({angle:-45,mode}),right=strike({angle:45,mode});
    assert.ok(left.vy>direct.vy+3&&direct.vy>5);
    assert.ok(direct.vz<left.vz-9);
    assert.ok(left.curve<0&&right.curve>0);
    assert.ok(Math.abs(left.vy-right.vy)<1e-6&&Math.abs(left.vx+right.vx)<1e-6);
    const slow=strike({speed:15,mode}),skim=strike({angle:86,mode});
    assert.ok(slow.vy<direct.vy*.65);
    assert.ok(skim.vy<left.vy*.55,'Rozar la bola apenas debe levantarla');
  }
});
test('Una proa que sube la ola convierte parte de la velocidad en un globo. La bajada permite un tiro raso',()=>{
  const calm=strike(),up=strike({water:true,map:'storm',t:7.45});
  const down=strike({water:true,map:'storm',t:7.85});
  const coast=strike({water:true,map:'coast',t:7.45});
  assert.ok(crestDistance(0,2.3,7.45)>0&&crestDistance(0,2.3,7.85)<0);
  assert.ok(up.vy>18&&up.vy<=23&&up.vy>coast.vy);
  assert.ok(coast.vy>calm.vy+4&&down.vy<calm.vy-3);
  assert.ok(Math.abs(up.vz)<Math.abs(calm.vz));
  assert.equal(strike({map:'storm',t:7.45}).vy,calm.vy);
});
test('El ascenso y el remate descendente transmiten velocidades verticales opuestas',()=>{
  const rising=strike({player:{y:.63,vy:8,kick:.52},ball:{y:2.1}});
  const diving=strike({player:{y:1.55,vy:-5,kick:.4,flip:.25},ball:{y:1.84}});
  const lob=strike({ball:{y:2,vy:-3}});
  const low=strike({ball:{y:R}});
  assert.ok(rising.vy>10&&diving.vy< -6);
  assert.ok(lob.vy>low.vy+6&&lob.rally===1);
  assert.ok(strike({speed:10,player:{z:1.7},ball:{vz:-49}}).rally===0);
});
test('Dos proas opuestas forman una sola jugada en cualquier orden, incluso sobre una rompiente',()=>{
  for(const water of [true,false]){
    const args={duel:true,angle:18,map:'storm',water,t:7.45};
    const a=strike(args),b=strike({...args,reverse:true});
    assert.deepEqual(a,b);assert.equal(a.rally,1);
    assert.ok(a.vy>10&&a.vy<=23);
    if(!water)assert.ok(Math.hypot(a.vx,a.vz)<1e-6);
  }
});
test('Los disparos en el límite de velocidad de voltereta conservan una energía acotada',()=>{
  for(const angle of [0,20,45,65,84])for(const y of [1.18,1.9,2.45])for(const t of [7.05,7.45,7.85]){
    const b=strike({angle,speed:53,t,water:true,map:'storm',
      player:{z:2.21,kick:.5,flip:.31,vy:7},ball:{y,vz:55,vy:3}});
    assert.equal(b.rally,1);
    assert.ok(Math.hypot(b.vx,b.vy,b.vz)<=82.00001);
    assert.ok(b.vy<=23&&b.vy>=-16);
  }
});

test('El balón vuelve al agua con botes de altura decreciente sin vibrar una vez en reposo',()=>{
  const m=new Match({map:'lagoon',mode:1,local:true,waves:false});
  try{
    m.serveBall();m.b.y=11;
    const peaks=[];
    let vy=0;
    for(let i=0;i<120*8;i++){
      m.step(DT,idle,idle);
      if(vy>0&&m.b.vy<=0)peaks.push(m.b.y);
      vy=m.b.vy;
    }
    assert.ok(peaks.length>=2&&peaks[0]<8);
    assert.ok(peaks.every((y,i)=>!i||y<peaks[i-1]));
    assert.equal(m.b.y,R);assert.equal(m.b.vy,0);
  }finally{m.dispose();}
});
test('En las nuevas bandas la IA llega hasta la pelota y un disparo central puede recorrer medio campo',async()=>{
  await prepareReef(true);
  for(const variant of [{},{premier:true},{reef:true}]){
    const m=new Match({map:'coast',mode:1,waves:false,level:2,...variant});
    try{
      m.serveBall();
      const p=m.ps[1];p.x=41;p.z=57;
      Object.assign(m.b,{x:51,z:80});
      for(let i=0;i<120*6&&m.rally===0;i++)m.step(DT);
      assert.ok(m.rally>0&&m.b.last===1&&m.b.vz>0);
      m.begin();m.serveBall();
      m.local=true;m.botInputs=m.ps.map(()=>idle);m.botClock=10;
      for(const q of m.ps)q.x=24;
      Object.assign(m.ps[0],{z:2.32,vz:-37,boost:true,x:0});
      m.soccer(DT);
      for(let i=0;i<120*3&&m.phase==='live';i++)m.step(DT);
      assert.equal(m.score[0],1);assert.ok(m.b.z<=-OPEN.z);
      if(variant.reef)assert.ok(OPEN_REEFS.some(r=>Math.abs(r.z)>52));
    }finally{m.dispose();}
  }
});
test('La pérdida de velocidad en el agua crece con la componente vertical de la caída',()=>{
  function bounce(speed){
    const m=new Match({map:'coast',mode:1,local:true,waves:false});
    try{
      m.serveBall();m.b.y=R+.17;m.b.vy=-speed;
      for(let i=0;i<30;i++){
        const incoming=m.b.vy;
        m.step(DT);
        if(m.b.vy>0)return -m.b.vy/incoming;
      }
      assert.fail('Sin rebote');
    }finally{m.dispose();}
  }
  const short=bounce(3),medium=bounce(14),high=bounce(22);
  assert.ok(Math.abs(short-.58)<.01&&Math.abs(high-.44)<.01);
  assert.ok(short>medium&&medium>high);
});
test('Tras un gol, el primer avance sigue pasando al alcance del balón en aguas abiertas',()=>{
  for(const premier of [true,false]){
    const m=new Match({map:'coast',mode:1,local:true,waves:false,premier});
    try{
      for(let round=1;round<=100;round++){
        m.round=round;m.begin();
        assert.ok(Math.abs(m.b.x)<=2.15);
        assert.equal(m.ps[0].z,premier?52:46);
        assert.equal(m.ps[1].z,-m.ps[0].z);
      }
    }finally{m.dispose();}
  }
});
