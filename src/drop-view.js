import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {FOOTBALL_DROPS,RISE_TIME} from './items.js';
import {mesh,texture} from './arena.js';

const {sin,cos,PI}=Math;
const colors={spring:0xff56ce,turbo:0xe9ff22,shield:0x42ebff,titan:0xfb7d23,ram:0xff2e55,pulse:0xbc5aff,magnet:0x22ffd8};
function treasure(){
  return texture(256,256,(c,w,h)=>{
    const g=c.createLinearGradient(36,0,168,250);
    g.addColorStop(0,'#2bfaff');g.addColorStop(.28,'#358aff');g.addColorStop(.62,'#7530ed');g.addColorStop(1,'#ff278d');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    c.lineJoin='round';
    c.lineWidth=12;c.strokeStyle='#e2ffff';c.strokeRect(12,12,232,232);
    c.lineWidth=7;c.strokeStyle='#25237e';c.strokeRect(24,24,208,208);
    // The foiled upper bevel reads as a corner even at long range.
    c.fillStyle='#c9ffff4d';c.beginPath();c.moveTo(20,21);c.lineTo(219,21);c.lineTo(20,110);c.fill();
    c.fillStyle='#2218738e';c.beginPath();c.moveTo(235,168);c.lineTo(235,235);c.lineTo(106,235);c.fill();
    c.translate(128,129);
    c.beginPath();
    for(let i=0;i<8;i++){
      const a=i*PI/4,r=i%2?38:i%4?96:81;
      c.lineTo(cos(a)*r,sin(a)*r);
    }
    c.closePath();c.fillStyle='#fffc61';c.strokeStyle='#18296f';c.lineWidth=12;c.stroke();c.fill();
    c.beginPath();c.arc(0,0,19,0,2*PI);c.fillStyle='#fff';c.fill();
    c.beginPath();c.arc(60,-55,9,0,2*PI);c.fill();
  });
}

export function createDrops(parent){
  const pool=new T.Group();parent.add(pool);
  const foil=treasure();
  const crate=new T.InstancedMesh(new RoundedBoxGeometry(1.48,1.48,1.48,2,.19),new T.MeshPhongMaterial({map:foil,emissiveMap:foil,emissive:0xffffff,emissiveIntensity:.32,specular:0xa8efff,shininess:54}),FOOTBALL_DROPS);
  const ring=new T.InstancedMesh(new T.RingGeometry(1.07,1.22,32),new T.MeshBasicMaterial({color:0x93faff,transparent:true,opacity:.87,depthWrite:false,side:T.DoubleSide}),FOOTBALL_DROPS);
  // At most four pilots can each be collecting a crate in this half-second.
  const shards=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({toneMapped:false}),48);
  const gold=new T.Color(0xfff463),cyan=new T.Color(0x75fbff),rose=new T.Color(0xf19bff);
  for(let i=0;i<48;i++)shards.setColorAt(i,i%3===0?gold:i%3===1?cyan:rose);
  shards.frustumCulled=false;pool.add(shards);
  const tmp=new T.Object3D();
  crate.frustumCulled=ring.frustumCulled=false;pool.add(crate,ring);
  const effects=Array.from({length:4},()=>{
    const root=new T.Group();pool.add(root);
    const bubble=mesh(root,new T.SphereGeometry(2.07,24,16),new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{tint:{value:new T.Color()}},
      vertexShader:'varying vec3 n; varying vec3 v; void main(){vec4 q=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-q.xyz;gl_Position=projectionMatrix*q;}',
      fragmentShader:`varying vec3 n;varying vec3 v;uniform vec3 tint;void main(){float rim=1.-abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(tint,.045+.94*pow(rim,2.1));
      #include <colorspace_fragment>
      }`
    }));
    const trail=mesh(root,new T.TorusGeometry(1,.041,6,56),new T.MeshBasicMaterial({depthWrite:false,transparent:true}));
    trail.rotation.x=PI/2;
    const aim=new T.Group();root.add(aim);
    const mat=new T.MeshBasicMaterial({color:0xeeff34});
    mesh(aim,new T.CylinderGeometry(.10,.10,4.2,8),mat,0,0,-4.4).rotation.x=PI/2;
    mesh(aim,new T.ConeGeometry(.54,1.48,8),mat,0,0,-7).rotation.x=-PI/2;
    return {root,bubble,trail,aim};
  });
  // Compile the hidden shards and item materials with the venue lights
  // during loading. The first collection is otherwise a shader cold start.
  draw.warm=(renderer,camera,stage)=>renderer.compile(pool,camera,stage);
  return draw;
  function draw(m,surface,reduce){
    pool.visible=!!m.open&&m.mode!==3;
    if(!pool.visible)return;
    const t=reduce?0:m.time;
    let boxes=0,rings=0,pieces=0;
    const size=m.mode===1?1.19:m.mode===0?.81:1;
    for(const d of m.drops){
      if(d.wait>0&&!d.rising){
        const age=(m.time-d.collectedAt)/.49;
        if(!reduce&&age>=0&&age<1&&pieces<48){
          const water=surface(d.x,d.z),h=water+(m.balance?size*.68:1.4);
          if(m.balance){
            // The six panels pop off, tumble and sink. Both crates can break
            // in the same frame and still fit in the original instance pool.
            for(let j=0;j<6;j++){
              const a=d.x+j*PI/3,r=size*(.46+age*(1.9+.38*(j%3)));
              tmp.position.set(d.x+r*sin(a),h+age*(3.4+j%3-6.4*age),d.z+r*cos(a));
              tmp.rotation.set(age*(5+j),a-age*4,age*8);
              const k=size*(1-age*age);
              tmp.scale.set(.55*k,.47*k,.12*k);tmp.updateMatrix();
              crate.setMatrixAt(boxes++,tmp.matrix);
            }
          }
          for(let j=0;j<12;j++){
            const angle=j*PI/6+.72*age;
            const r=(.62+age*(2.5+.43*(j%3)))*size;
            tmp.position.set(d.x+r*sin(angle),h+age*(4+j%4)-5*age*age,d.z+r*cos(angle));
            tmp.rotation.set(angle+age*7,j+age*12,angle*.6);
            const k=.27*(1-age)*size;tmp.scale.set(k*.55,k*1.72,k*.68);tmp.updateMatrix();
            shards.setMatrixAt(pieces++,tmp.matrix);
          }
        }
        continue;
      }
      const {x,z}=d,y=surface(x,z);
      if(m.balance){
        // Fit the waterline from opposite edges. Tilt before adding local
        // yaw so a rotating crate leans downhill even on the steepest face.
        const dz=surface(x,z+size)-surface(x,z-size);
        const tiltX=Math.atan2(-dz,2*size);
        const tiltZ=Math.atan2(surface(x+size,z)-surface(x-size,z),Math.hypot(2*size,dz));
        const rise=1-d.wait/RISE_TIME;
        const bob=reduce?0:.12*sin(t*3+x)+.045*sin(t*5+z);
        const lift=.56+bob-2.3*(1-rise)**2+(reduce?0:.47*sin(PI*rise));
        tmp.position.set(x,y+size*lift,z);
        tmp.rotation.set(tiltX,0,tiltZ);
        tmp.rotateY(x+t*.55);
        tmp.scale.setScalar(size);tmp.updateMatrix();
        crate.setMatrixAt(boxes++,tmp.matrix);
        tmp.position.y=y+.12;tmp.rotation.set(tiltX,0,tiltZ);tmp.rotateX(-PI/2);
        tmp.scale.setScalar(size*(.32+.81*rise+(reduce?0:.39*sin(PI*rise)+.068*sin(t*4+z))));
      }else{
        tmp.position.set(x,y+1.53+sin(t*3+x)*.18,z);
        tmp.rotation.set(.21+sin(z+t)*.084,t*.88+x,.18);
        tmp.scale.setScalar(size);tmp.updateMatrix();
        crate.setMatrixAt(boxes++,tmp.matrix);
        tmp.position.y=y+.13;tmp.rotation.set(-PI/2,0,0);
        tmp.scale.setScalar(size*(1+.12*sin(t*4+z)));
      }
      tmp.updateMatrix();ring.setMatrixAt(rings++,tmp.matrix);
    }
    shards.visible=pieces>0;shards.count=pieces;if(pieces)shards.instanceMatrix.needsUpdate=true;
    ring.count=rings;crate.count=boxes;
    if(rings)ring.instanceMatrix.needsUpdate=true;
    if(boxes)crate.instanceMatrix.needsUpdate=true;
    effects.forEach(({root,aim,bubble,trail},i)=>{
      const p=m.ps[i],key=p?.active||(p?.safe>0?'shield':'');
      root.visible=!!key&&!p.out;
      if(!root.visible)return;
      root.position.set(p.x,surface(p.x,p.z)+p.y,p.z);
      const tint=colors[key];bubble.visible=key==='shield';
      bubble.position.y=.95;bubble.material.uniforms.tint.value.setHex(tint);
      trail.position.y=key==='pulse'?1.02:.3;
      const r=key==='pulse'?4.4:key==='titan'?2.8:1.9;
      trail.scale.setScalar(r+.08*sin(t*6));trail.material.color.setHex(tint);
      trail.material.opacity=.8+.17*sin(t*7);
      aim.visible=m.b.owner===p.id;
      if(aim.visible){aim.position.y=1.6;aim.rotation.y=Math.atan2(-p.aimX,-p.aimZ);}
    });
  }
}
