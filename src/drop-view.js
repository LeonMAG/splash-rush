import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mesh,texture} from './arena.js';

const {sin,cos,PI}=Math;
const colors={turbo:0xe9ff22,shield:0x42ebff,titan:0xfb7d23,ram:0xff2e55,pulse:0xbc5aff,magnet:0x22ffd8};
function treasure(){
  return texture(256,256,(c,w,h)=>{
    const g=c.createLinearGradient(36,0,168,250);
    g.addColorStop(0,'#2bfaff');g.addColorStop(.28,'#358aff');g.addColorStop(.62,'#7530ed');g.addColorStop(1,'#ff278d');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    c.lineJoin='round';
    c.lineWidth=12;c.strokeStyle='#e2ffff';c.strokeRect(12,12,232,232);
    c.lineWidth=7;c.strokeStyle='#25237e';c.strokeRect(24,24,208,208);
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
  const crate=new T.InstancedMesh(new RoundedBoxGeometry(1.48,1.48,1.48,2,.19),new T.MeshBasicMaterial({map:treasure()}),18);
  const ring=new T.InstancedMesh(new T.RingGeometry(1.07,1.22,32),new T.MeshBasicMaterial({color:0x93faff,transparent:true,opacity:.87,depthWrite:false,side:T.DoubleSide}),18);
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
  return (m,surface,reduce)=>{
    pool.visible=!!m.open&&m.mode!==3;
    if(!pool.visible)return;
    const t=reduce?0:m.time;
    let count=0;
    for(const d of m.drops){
      if(d.wait>0)continue;
      const {x,z}=d,y=surface(x,z);
      tmp.position.set(x,y+1.53+sin(t*3+x)*.18,z);
      tmp.rotation.set(.21+sin(z+t)*.084,t*.88+x,.18);
      tmp.scale.setScalar(m.mode===0?.81:1);tmp.updateMatrix();
      crate.setMatrixAt(count,tmp.matrix);
      tmp.position.y=y+.13;tmp.rotation.set(-PI/2,0,0);
      tmp.scale.setScalar(1+.12*sin(t*4+z));tmp.updateMatrix();ring.setMatrixAt(count++,tmp.matrix);
    }
    for(const mesh of [ring,crate]){mesh.count=count;mesh.instanceMatrix.needsUpdate=true;}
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
  };
}
