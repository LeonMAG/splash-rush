import * as T from 'three';
import {R} from './sim.js';

// Truncate a regular icosahedron along each edge. Each face has a curved
// crown, a narrow chamfer, and an illuminated channel between neighbours.
export function matchBall(parent){
  const ball=new T.Group();parent.add(ball);
  const base=new T.IcosahedronGeometry(1,0),raw=base.attributes.position;
  const vertices=[],ids=[],neighbours=[],polys=[];
  for(let i=0;i<raw.count;i++){
    const p=new T.Vector3().fromBufferAttribute(raw,i);
    let id=vertices.findIndex(v=>v.distanceToSquared(p)<1e-6);
    if(id===-1){id=vertices.push(p)-1;neighbours.push(new Set());}
    ids.push(id);
  }
  base.dispose();
  const split=(a,b)=>vertices[a].clone().lerp(vertices[b],1/3).normalize();
  for(let i=0;i<ids.length;i+=3){
    const face=[];
    for(let j=0;j<3;j++){
      const a=ids[i+j],b=ids[i+(j+1)%3];neighbours[a].add(b);neighbours[b].add(a);
      face.push(split(a,b),split(b,a));
    }
    polys.push(face);
  }
  neighbours.forEach((set,i)=>{
    const pts=[...set].map(j=>split(i,j)),n=vertices[i],u=pts[0].clone().projectOnPlane(n).normalize(),v=n.clone().cross(u);
    const angle=p=>Math.atan2(v.dot(p),u.dot(p));pts.sort((a,b)=>angle(a)-angle(b));polys.push(pts);
  });
  const points=[],colors=[],normals=[],faces=[];
  for(const poly of polys){
    const n=poly.reduce((n,p)=>n.add(p),new T.Vector3()).normalize();
    const dark=poly.length===5;
    const rings=dark?[[.02,1.012,0x71edff],[.38,1.01,0x11548a],[.44,1.01,0x071847],[.8,1,0x112864],[.88,.996,0x93f6ff],[.96,.97,0x122457]]:
      [[.02,1.009,0xffffff],[.53,1.008,0xfffcf4],[.86,1,0xeaf9ff],[.93,.995,0xc0e1fc],[.967,.97,0x366595]];
    const count=poly.length*4,first=points.length/3;
    for(const [k,r,hex] of rings){
      const color=new T.Color(hex);
      for(let j=0;j<count;j++){
        const a=Math.floor(j/4);
        const dir=poly[a].clone().lerp(poly[(a+1)%poly.length],j%4/4).normalize();
        const q=n.clone().lerp(dir,k).normalize();
        normals.push(...q.clone().lerp(n,.18).normalize().toArray());
        points.push(...q.multiplyScalar(r*R).toArray());colors.push(...color.toArray());
      }
    }
    for(let j=0;j<count;j++){
      const next=(j+1)%count;
      if(j>0&&j<count-1)faces.push(first,first+j,first+next);
      for(let k=0;k<rings.length-1;k++){
        const a=first+k*count+j,b=first+k*count+next;
        faces.push(a,a+count,b,b,a+count,b+count);
      }
    }
  }
  const geo=new T.BufferGeometry();
  for(const [name,data] of [['position',points],['normal',normals],['color',colors]])geo.setAttribute(name,new T.Float32BufferAttribute(data,3));
  geo.setIndex(faces);
  const body=new T.Mesh(geo,new T.MeshPhysicalMaterial({vertexColors:true,metalness:.085,roughness:.42,clearcoat:.44,clearcoatRoughness:.22,envMapIntensity:.73,emissive:0x101324}));
  const core=new T.Mesh(new T.SphereGeometry(R*.959,48,32),new T.MeshBasicMaterial({color:0x42ebff}));
  const edge=new T.Mesh(new T.SphereGeometry(R*1.037,48,32),new T.MeshBasicMaterial({color:0x13245b,side:T.BackSide}));
  ball.add(core,body,edge);
  const axis=new T.Vector3(),delta=new T.Quaternion();
  ball.userData.roll=(b,dt,reset)=>{
    if(reset)ball.rotation.set(.16,.76,.14);
    axis.set(b.vz/R,b.curve*3,-b.vx/R);
    const theta=axis.length()*dt;
    if(theta>0)ball.quaternion.premultiply(delta.setFromAxisAngle(axis.normalize(),theta)).normalize();
    core.material.color.setHex(b.hot>.12?(b.last===1?0xff5322:0xedff22):0x49efff);
  };
  return ball;
}
