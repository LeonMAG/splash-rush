import * as T from 'three';
import {mesh,texture} from './arena.js';
import {waterY} from './water.js';

// Low-profile turbo buoys. The lightning sign faces the camera so the
// refill remains identifiable in both the follow and shared cameras.
export function makePower(scene) {
  const sign=texture(128,128,c=>{
    c.lineJoin='round';c.lineWidth=12;c.strokeStyle='#071644';c.fillStyle='#f6ff21';
    c.beginPath();c.moveTo(65,9);c.lineTo(103,9);c.lineTo(74,49);
    c.lineTo(104,49);c.lineTo(36,119);c.lineTo(53,70);c.lineTo(25,70);c.closePath();c.stroke();c.fill();
    c.strokeStyle='white';c.lineWidth=3;c.stroke();
  });
  const bases=[];
  for(let i=0;i<8;i++){
    const g=new T.Group();scene.add(g);
    mesh(g,new T.CylinderGeometry(1.05,1.08,.22,12),new T.MeshPhongMaterial({color:0x102561}));
    const band=mesh(g,new T.TorusGeometry(.90,.093,6,24),new T.MeshBasicMaterial({color:0xf7ff1c}),0,.139,0);
    band.rotation.x=-Math.PI*.5;
    const ring=mesh(g,new T.RingGeometry(1.1,1.18,30),new T.MeshBasicMaterial({color:0xb6ffff,side:T.DoubleSide,transparent:true,opacity:.8,depthWrite:false}),0,.10,0);
    ring.rotation.x=-Math.PI*.5;
    const bolt=new T.Sprite(new T.SpriteMaterial({map:sign,depthWrite:false}));bolt.scale.set(1.93,1.93,1);g.add(bolt);
    bases.push({g,ring,band,bolt});
  }
  return (m)=>{
    for(let i=0;i<8;i++){
      const {g,ring,bolt,band}=bases[i];g.visible=m.mode===1&&i<m.pads.length;if(!g.visible)continue;
      const {x,z,wait}=m.pads[i],phase=(m.time*1.1+i*.36)%1;
      g.position.set(x,waterY(x,z,m.time,m.wave,m.premier)+.12,z);
      bolt.visible=ring.visible=wait<=0;
      bolt.position.y=1.28+.18*Math.sin(m.time*4+i);
      ring.scale.setScalar(1+phase*.47);ring.material.opacity=(1-phase)*.82;
      band.material.color.setHex(wait>0?0x457bc6:0xf7ff1c);
    }
  };
}

// A tapered, two-tone streak records the real trajectory including gravity.
export function makeStreak(scene) {
  const N=32,pos=new T.BufferAttribute(new Float32Array(N*9),3);
  const col=new T.BufferAttribute(new Float32Array(N*12),4),geo=new T.BufferGeometry(),indices=[];
  for(let i=0;i<N-1;i++){
    const k=3*i;
    indices.push(k,k+1,k+3,k+3,k+1,k+4,k+1,k+2,k+4,k+4,k+2,k+5);
  }
  geo.setAttribute('position',pos);geo.setAttribute('color',col);geo.setIndex(indices);
  const streak=mesh(scene,geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,forceSinglePass:true,side:T.DoubleSide,depthWrite:false}));
  streak.frustumCulled=false;
  const path=[],up=new T.Vector3(),eye=new T.Vector3(),dir=new T.Vector3();
  return (m,cam,reset)=>{
    const b=m.b;
    if(reset||m.phase!=='live'||m.mode===2||b.hot<=.02||path[0]?.last!==b.last){path.length=0;streak.visible=false;}
    if(m.phase!=='live'||m.mode===2||b.hot<=.02)return;
    const p=new T.Vector3(b.x,b.y,b.z);
    path.unshift({p,t:m.time,last:b.last});if(path.length>N)path.pop();
    const length=b.hot>.78?.35:.26;
    while(path.length&&m.time-path[path.length-1].t>length)path.pop();
    if(path.length<2)return;
    streak.visible=true;geo.setDrawRange(0,12*(path.length-1));
    for(let i=0;i<path.length;i++){
      const q=path[i].p,life=(m.time-path[i].t)/length;
      dir.subVectors(path[Math.max(i-1,0)].p,path[Math.min(i+1,path.length-1)].p);
      eye.subVectors(cam.position,q);up.crossVectors(eye,dir).normalize();
      const f=1-life,opacity=Math.min(1,b.hot*3)*f*.77;
      for(let j=0;j<3;j++){
        const a=i*3+j,k=(j-1)*f*1.04;
        pos.setXYZ(a,q.x+k*up.x,q.y+k*up.y,q.z+k*up.z);
        if(j===1)col.setXYZW(a,1,b.last===1?.15:1,b.last===1?.18:.17,opacity);
        else col.setXYZW(a,b.last===1?1:.2,b.last===1?.025:.85,b.last===1?.04:1,.015);
      }
    }
    pos.needsUpdate=col.needsUpdate=true;
  };
}
