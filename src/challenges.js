import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mesh,texture} from './arena.js';
import {REEFS} from './navigation.js';
import {waterY} from './water.js';

const PI=Math.PI,TAU=PI*2;
const basic=color=>new T.MeshBasicMaterial({color});
const coated=(color,map=null)=>new T.MeshPhongMaterial({color,map,shininess:38,specular:0x44464c});
function horizontal(parent,geo,mat,y){
  const n=mesh(parent,geo,mat,0,y,0);
  n.rotation.x=-PI/2;return n;
}
function makeBumpers(scene){
  const parent=new T.Group();scene.add(parent);parent.name='Arrecife · trampolines';
  const base=coated(0x10215e),rim=basic(0x7efcff),ring=coated(0xff4029),sun=basic(0xffeb30);
  const target=texture(256,256,(c,w,h)=>{
    c.translate(128,128);c.fillStyle='#132864';c.fillRect(-128,-128,256,256);
    for(let i=0;i<8;i++){
      c.rotate(PI/4);c.fillStyle='#35ecff';
      c.beginPath();c.moveTo(-26,-74);c.lineTo(0,-100);c.lineTo(26,-74);c.lineTo(0,-84);c.fill();
    }
    c.fillStyle='#fff43a';c.beginPath();
    for(let i=0;i<10;i++){
      const a=i*PI/5,r=i%2?34:66;c.lineTo(Math.sin(a)*r,-Math.cos(a)*r);
    }
    c.fill();
  });
  const canvas=new T.MeshBasicMaterial({map:target});
  const units=REEFS.map(o=>{
    const g=new T.Group();parent.add(g);
    const torus=new T.TorusGeometry(1.48,.465,14,64);
    const pos=torus.attributes.position,col=[];
    for(let i=0;i<pos.count;i++){
      const a=Math.atan2(pos.getY(i),pos.getX(i));
      const rgb=new T.Color(Math.cos(6*a)>.51?0xfffdef:0xff3345);
      col.push(rgb.r,rgb.g,rgb.b);
    }
    torus.setAttribute('color',new T.Float32BufferAttribute(col,3));
    const tire=horizontal(g,torus,new T.MeshPhongMaterial({vertexColors:true,shininess:42,specular:0x7d5855}),.755);
    mesh(g,new T.CylinderGeometry(1.86,1.71,.66,40),base,0,.2,0);
    horizontal(g,new T.TorusGeometry(1.82,.076,7,48),rim,.25);
    horizontal(g,new T.TorusGeometry(1.935,.035,6,56),sun,.75);
    mesh(g,new T.CylinderGeometry(1.143,1.195,.35,40),ring,0,.93,0);
    const top=horizontal(g,new T.CircleGeometry(1.12,40),canvas,1.112);
    horizontal(g,new T.TorusGeometry(1.094,.063,8,48),sun,1.11);
    const pulse=horizontal(g,new T.RingGeometry(1.93,2.035,64),new T.MeshBasicMaterial({color:0xbfffff,side:T.DoubleSide,transparent:true,opacity:.65,depthWrite:false}),.15);
    return {g,tire,top,pulse,o,bounce:0};
  });
  return {
    contact(p){
      if(!p)return;
      for(const u of units)if(Math.hypot(u.o.x-p.x,u.o.z-p.z)<3.6)u.bounce=1;
    },
    draw(m,dt,reduce,reset){
      parent.visible=m.reef;if(!m.reef)return;
      for(const a of units){
        const {g,tire,top,pulse,o}=a;
        a.bounce=reset||reduce?0:Math.max(0,a.bounce-3*dt);
        const t=m.time,hit=a.bounce;
        g.position.set(o.x,waterY(o.x,o.z,t,m.wave)*.8,o.z);
        g.scale.set(1+.075*hit,1-.23*hit*Math.sin(TAU*hit),1+.075*hit);
        tire.rotation.z=t*(o.z>0?.16:-.16);top.rotation.z=t*.65;
        const k=hit?1-hit:(t*.65)%1;
        pulse.scale.setScalar(1+k*(hit?.69:.20));pulse.material.opacity=(1-k)*.84;
      }
    }
  };
}

// A padded vinyl skin. A single UV layout serves the different block sizes.
function skin(kind){
  const pairs=[['#42efff','#0871f3'],['#ff8459','#f82261'],['#ffffff','#93dafa'],['#fff84b','#ff9820']];
  return texture(256,256,c=>{
    const [hi,lo]=pairs[kind],fill=c.createLinearGradient(0,0,20,256);
    fill.addColorStop(0,hi);fill.addColorStop(.85,lo);fill.addColorStop(1,hi);
    c.fillStyle=fill;c.fillRect(0,0,256,256);
    c.lineJoin='round';
    c.lineWidth=7;c.strokeStyle='#0418505c';c.strokeRect(5,5,246,246);
    c.strokeStyle='#ffffff99';c.lineWidth=3;c.strokeRect(11,11,234,234);
    c.fillStyle='#fff3';
    for(let i=-1;i<5;i++){
      c.beginPath();c.moveTo(i*78,231);c.lineTo(i*78+33,231);c.lineTo(i*78+108,24);c.lineTo(i*78+75,24);c.fill();
    }
    c.fillStyle='#01184035';c.fillRect(0,218,256,12);
    if(kind===3){
      c.translate(128,126);c.scale(.79,1);
      c.fillStyle='#fff62e';c.lineJoin='round';c.lineWidth=14;c.strokeStyle='#211c53';c.beginPath();
      for(let j=0;j<10;j++){const a=j*Math.PI/5,r=j%2?45:89;c.lineTo(Math.sin(a)*r,-Math.cos(a)*r);}
      c.closePath();c.stroke();c.fill();
    }
  });
}
function makeFort(scene){
  const group=new T.Group();scene.add(group);group.name='Demolición · bloques flotantes';
  const block=new RoundedBoxGeometry(1,1,1,1,.088),tmp=new T.Object3D();
  const cap=400;
  const sets=Array.from({length:4},(_,i)=>{
    const mat=coated(0xffffff,skin(i)),n=new T.InstancedMesh(block,mat,cap);
    n.instanceMatrix.setUsage(T.DynamicDrawUsage);n.frustumCulled=false;n.count=0;group.add(n);return n;
  });
  const pads=[];
  const base=new RoundedBoxGeometry(1,1,1,1,.10);
  const skirt=coated(0x081850),racing=basic(0xf6ff21),deck=coated(0x2d61bc);
  function platform(){
    const a=new T.Group();group.add(a);
    mesh(a,base,skirt,0,-.08,0).scale.set(1,.51,1);
    mesh(a,base,racing,0,.118,0).scale.set(1.016,.093,1.034);
    mesh(a,base,deck,0,.175,0).scale.set(.987,.112,.977);
    return a;
  }
  const arrowTex=texture(128,160,c=>{
    for(const dy of [0,56]){
      c.fillStyle=dy?'#f4fcff':'#ebff12';c.strokeStyle='#04276a';c.lineJoin='round';c.lineWidth=9;
      c.beginPath();c.moveTo(64,dy+9);c.lineTo(118,dy+57);c.lineTo(118,dy+89);
      c.lineTo(64,dy+47);c.lineTo(10,dy+89);c.lineTo(10,dy+57);c.closePath();c.stroke();c.fill();
    }
  });
  const pointer=horizontal(group,new T.PlaneGeometry(1.34,1.66),new T.MeshBasicMaterial({map:arrowTex,transparent:true,depthWrite:false,side:T.DoubleSide}),.1);
  function draw(m,reduce){
    const d=m.demolition;
    group.visible=!!d;if(!d)return;
    for(const n of sets)n.count=0;
    for(const b of d.blocks){
      if(b.active===false||b.y< -2)continue;
      const n=sets[b.kind];
      tmp.position.set(b.x,b.y+.16,b.z);
      tmp.quaternion.set(b.qx,b.qy,b.qz,b.qw);
      tmp.scale.set(b.w*.992,b.h*.993,b.d*.992);
      tmp.updateMatrix();n.setMatrixAt(n.count++,tmp.matrix);
    }
    for(const n of sets){
      n.instanceMatrix.clearUpdateRanges();n.instanceMatrix.addUpdateRange(0,n.count*16);
      n.instanceMatrix.needsUpdate=true;
    }
    const a=d.platforms;
    while(pads.length<a.length)pads.push(platform());
    for(let i=0;i<pads.length;i++){
      const n=pads[i],o=a[i];n.visible=!!o;
      if(o){n.position.set(o.x,0,o.z);n.scale.set(o.w,1,o.d);}
    }
    const p=m.ps[0],target=d.target;
    pointer.visible=false;
    if(target&&m.phase==='live'){
      const dx=target.x-p.x,dz=target.z-p.z,len=Math.hypot(dx,dz);
      if(len>5){
        const l=(3.05+(reduce?0:.18*Math.sin(m.time*7)))/len,x=p.x+dx*l,z=p.z+dz*l;
        pointer.position.set(x,waterY(x,z,m.time,m.wave)+.31,z);
        pointer.rotation.set(-PI*.5,0,Math.atan2(-dx,-dz),'YXZ');pointer.visible=true;
      }
    }
  }
  return draw;
}
export function makeChallenges(scene){
  let reef,fort;
  return {
    event(name,p){if(name==='bumper')reef?.contact(p);},
    draw(m,dt,reduce,reset){
      if(m.reef&&!reef)reef=makeBumpers(scene);
      if(m.demolition&&!fort)fort=makeFort(scene);
      reef?.draw(m,dt,reduce,reset);fort?.(m,reduce);
    }
  };
}
