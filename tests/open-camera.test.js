import test from 'node:test';
import assert from 'node:assert/strict';
import {Frustum,Matrix4,PerspectiveCamera,Vector3} from 'three';
import {createReplay,createRig} from '../src/camera.js';
import {Match,R,DT,idle} from '../src/sim.js';
import {prepareBall} from '../src/ball-physics.js';
import {openGates} from '../src/circuit.js';
import {openWaterY} from '../src/seascape.js';
import {ballAltitude} from '../src/swell.js';

const maps=['lagoon','coast','storm'];
const screens=[16/9,4/3,3/4,390/844];
const modes=[
  {mode:0},{mode:1},{mode:1,reef:true},{mode:1,premier:true},{mode:2},{mode:3}
];
function match(opts,map,local=false){
  const circuit={reset(){},update(){return {target:openGates(map)[0]};}};
  const m=new Match({...opts,map,local,circuit});
  if(m.mode===3)m.demolition={target:{x:0,z:16}};
  return m;
}

// Visibility is tested against the actual projection including roll, shake,
// spring lag and the rendered water surface. A centre-only test misses clips
// at the edges of a portrait phone.
function lens(aspect){
  const c=new PerspectiveCamera(54,aspect,.15,800),rig=createRig(c);
  const clip=new Matrix4(),frustum=new Frustum(),point=new Vector3();
  function draw(m,{reset=false,wide=false,reduce=false,dt=1/30,shot=null}={}){
    rig(m,dt,wide||m.local,reduce,reset,.16,shot);
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse));
    const water=(x,z)=>openWaterY(x,z,m.time,m.wave,m.map);
    function visible(name,x,y,z,radius=0){
      point.set(x,y,z);
      const distance=Math.min(...frustum.planes.map(plane=>plane.distanceToPoint(point)));
      if(!(distance>=radius)){
        const ndc=point.project(c);
        assert.fail(name+' recortado en '+m.map+' modo '+(m.premier?'Premier':m.reef?'Arrecife':m.mode)+
          ' aspecto '+aspect.toFixed(3)+' t='+m.time.toFixed(3)+' compartida='+(wide||m.local)+
          ' reducido='+reduce+' pantalla=('+ndc.x.toFixed(3)+','+ndc.y.toFixed(3)+') margen='+(distance-radius).toFixed(3));
      }
    }
    const b=m.b;
    if(m.mode<=1)visible('balón',b.x,ballAltitude(b.y,water(b.x,b.z)),b.z,R);
    if(shot)return;
    for(const p of (wide||m.local)&&m.mode<=1?m.ps:[m.ps[0]]){
      const base=water(p.x,p.z)+p.y,scale=p.titan>0?1.44:1;
      const dx=Math.sin(p.angle)*scale,dz=Math.cos(p.angle)*scale;
      for(const [name,len,height] of [['piloto',0,2.25],['proa',-1.82,.38],['popa',1.72,.23]]){
        visible(name+' '+p.id,p.x+dx*len,base+height*scale,p.z+dz*len);
      }
    }
    if(m.mode>=2){
      const p=m.ps[0],target=m.mode===2?m.circuitState.target:m.demolition.target;
      if(target&&(wide||Math.hypot(target.x-p.x,target.z-p.z)<11))
        visible('objetivo',target.x,water(target.x,target.z)+1.5,target.z);
    }
    assert.ok(c.fov>=45&&c.fov<=99);
  }
  return {draw,c};
}

test('Cada deporte abre en seguimiento y vuelve a enfocar al piloto después de la panorámica',()=>{
  for(const map of maps)for(const mode of modes)for(const aspect of screens){
    const m=match(mode,map),{draw,c}=lens(aspect);
    draw(m,{reset:true});
    const p=m.ps[0],distance=c.position.distanceTo(new Vector3(p.x,p.y,p.z));
    assert.ok(distance<30&&c.position.z>p.z,'La salida individual debe verse desde detrás de la moto');
    draw(m,{wide:true});assert.ok(c.position.y>m.halfZ*2);
    draw(m);assert.ok(Math.abs(distance-c.position.distanceTo(new Vector3(p.x,p.y,p.z)))<1e-6);
  }
});

test('El seguimiento conserva el casco, la moto y la pelota en cruces, saltos y crestas del mar',()=>{
  for(const map of maps)for(const mode of modes)for(const aspect of screens)for(const reduce of [false,true]){
    const m=match(mode,map),{draw}=lens(aspect),p=m.ps[0],b=m.b;
    const volley=m.mode===0;
    for(let i=0;i<450;i++){
      const t=m.time=i/30;
      const sx=volley?12:m.mode===1?55:23,sz=volley?9:m.mode===1?94:38;
      Object.assign(p,{x:sx*Math.sin(t),vx:sx*Math.cos(t),z:(volley?12:0)+sz*Math.cos(.58*t),
        vz:-.58*sz*Math.sin(.58*t),y:2.1*Math.max(0,Math.sin(4*t)),angle:t,
        boost:Math.sin(t)>.2,titan:t>5&&t<9?3:0});
      if(m.mode<=1){
        const bx=volley?12.5:60,bz=volley?19:97,flight=t*(volley?1.53:.74);
        Object.assign(b,{x:-bx*Math.sin(1.1*t),vx:-1.1*bx*Math.cos(1.1*t),
          z:-bz*Math.cos(flight),vz:bz*(volley?1.53:.74)*Math.sin(flight),
          y:R+(volley?11.8:14)*Math.sin(flight)**2});
      }else if(m.mode===2)m.circuitState.target=openGates(map)[Math.floor(t)%15];
      else m.demolition.target=t>14?null:{x:Math.cos(Math.floor(t/2))*17,z:22-Math.floor(t/2)*7};
      draw(m,{reset:i===0,reduce});
    }
  }
});

test('La cámara compartida incluye a todos los pilotos y el balón en las dos líneas de fondo',()=>{
  for(const map of maps)for(const mode of modes.filter(o=>o.mode<=1))for(const aspect of screens){
    const m=match(mode,map,true),{draw}=lens(aspect);
    for(const side of [-1,1])for(const end of [-1,1]){
      for(const p of m.ps){
        const s=p.id%2?-1:1;
        Object.assign(p,{x:side*(p.id<2?1:-1)*(m.halfX-(m.mode?7:2)),z:s*(m.halfZ-2.1),y:1.55,angle:s*.55});
      }
      for(let i=0;i<30;i++){
        m.time=i/2;
        Object.assign(m.b,{x:side*(m.mode?7:13),y:R,z:end*(m.halfZ-(m.mode?0:1.6))});
        draw(m);
        Object.assign(m.b,{x:-side*(m.halfX-2),z:0,y:m.mode?9:13});
        draw(m);
      }
    }
  }
});

test('El saque real de vóley sigue dentro del encuadre durante toda la parábola',()=>{
  for(const aspect of screens)for(const local of [false,true]){
    const m=match({mode:0},'storm',local),{draw}=lens(aspect);
    m.time=6.9;m.serveBall();
    for(let i=0;i<240;i++){m.step(DT);if(i%2===0)draw(m,{dt:1/60});}
  }
});

test('La repetición de cada portería sigue el balón y devuelve la cámara al siguiente saque',async()=>{
  await prepareBall();
  for(const mode of modes.filter(o=>o.mode===1))for(const end of [-1,1]){
    const m=match(mode,'storm',true),film=createReplay();
    const portrait=lens(390/844),landscape=lens(16/9);
    try{
      m.serveBall();
      m.botInputs=m.ps.map(()=>idle);m.botClock=8;
      for(const p of m.ps)p.x=p.id<2?15:-15;
      Object.assign(m.b,{x:end*2,y:1.9,z:end*(m.halfZ-27),vy:4,vz:end*34});
      let replayFrames=0;
      for(let i=0;i<600&&m.phase!=='count';i++){
        m.step(DT);film.record(m);
        if(i%2!==0)continue;
        const shot=film.sample(m,false);
        if(shot)replayFrames++;
        const view=shot?Object.assign(Object.create(m),{ps:shot.ps,b:shot.b,time:shot.clock}):m;
        portrait.draw(view,{shot,dt:1/60});
        landscape.draw(Object.assign(Object.create(view),{local:false}),{shot,dt:1/60});
      }
      assert.equal(m.phase,'count');
      assert.equal(m.score[end<0?0:1],1);
      assert.ok(replayFrames>90);
      assert.equal(film.sample(m,false),null);
      portrait.draw(m,{reset:true});landscape.draw(m,{reset:true});
    }finally{m.dispose();}
  }
});
