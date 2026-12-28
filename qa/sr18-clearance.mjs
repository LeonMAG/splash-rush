// Run from the repository root after exporting both GLBs. CPU only.
// Probe actual skinned suit vertices against the hull's triangle envelope.
// The saddle probe projects vertically. The knees project laterally towards
// the central fairing. These signed axial gaps are not Euclidean distances.
// No sampling between frames, edge-to-edge tests or fall poses are included.
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {sr18Bundle} from '../tools/sr18-bundle.mjs';

function envelope(hull,side){
  // Spatial hash of triangle projections in the contact region. Use the
  // outermost hit, including upholstery, on the designated side of the hull.
  const table=new Map(),cell=x=>Math.floor(25*x);
  const {index,attributes}=hull.geometry;
  const point=new Vector3();
  function project(i){
    const p=point.fromBufferAttribute(attributes.position,index?index.getX(i):i)
      .applyMatrix4(hull.matrixWorld);
    return {u:side?p.y:p.x,v:p.z,h:side?p.x*side:p.y};
  }
  for(let i=0;i<(index??attributes.position).count;i+=3){
    const a=project(i),b=project(i+1),c=project(i+2);
    const u0=Math.min(a.u,b.u,c.u),u1=Math.max(a.u,b.u,c.u);
    const v0=Math.min(a.v,b.v,c.v),v1=Math.max(a.v,b.v,c.v);
    if(v1<-.36||v0>.75||u1<(side?.59:-.32)||u0>(side?1.12:.32))continue;
    const bu=b.u-a.u,bv=b.v-a.v,cu=c.u-a.u,cv=c.v-a.v,det=bu*cv-bv*cu;
    if(Math.abs(det)<1e-10)continue;
    const tri={a,bu,bv,cu,cv,det,bh:b.h-a.h,ch:c.h-a.h};
    for(let u=cell(u0);u<=cell(u1);u++)for(let v=cell(v0);v<=cell(v1);v++){
      const key=u*256+v;
      if(!table.has(key))table.set(key,[]);
      table.get(key).push(tri);
    }
  }
  return p=>{
    const u=side?p.y:p.x, triangles=table.get(cell(u)*256+cell(p.z));
    let outer=-Infinity;
    if(triangles)for(const {a,bu,bv,cu,cv,det,bh,ch} of triangles){
      const x=u-a.u,y=p.z-a.v;
      const s=(x*cv-y*cu)/det,t=(y*bu-x*bv)/det;
      if(s>=-1e-7&&t>=-1e-7&&s+t<=1.0000001)outer=Math.max(outer,a.h+s*bh+t*ch);
    }
    return (side?side*p.x:p.y)-outer;
  };
}

function makeProbe(root,tier){
  const suit=root.getObjectByName(tier+'Suit'),hull=root.getObjectByName(tier+'Hull');
  const p=new Vector3(),positions=suit.geometry.attributes.position;
  const regions=['saddle','leftKnee','rightKnee'].map((name,i)=>{
    const side=[0,-1,1][i],vertices=[];
    const rest=suit.bindMatrix;
    // Select contact patches once, in the undeformed vertex cloud. For the
    // knees this includes the pad, adjacent shin and bottom of the thigh.
    for(let j=0;j<positions.count;j++){
      p.fromBufferAttribute(positions,j).applyMatrix4(rest);
      if(side?side*p.x>.24&&p.y>.69&&p.y<.97&&Math.abs(p.z+.063)<.16:
        Math.abs(p.x)<.24&&Math.abs(p.z-.372)<.215&&p.y>.95&&p.y<1.135)vertices.push(j);
    }
    assert.ok(vertices.length>0);
    return {name,vertices,gap:envelope(hull,side),min:Infinity,hits:0,overlapFrames:0};
  });
  return {
    sample(frame){
      for(const r of regions){
        let min=Infinity;
        for(const i of r.vertices){
          suit.getVertexPosition(i,p).applyMatrix4(suit.matrixWorld);
          const d=r.gap(p);
          if(Number.isFinite(d)){
            r.hits++;
            min=Math.min(min,d);
          }
        }
        assert.ok(Number.isFinite(min),r.name+' had no hull samples');
        if(min<0)r.overlapFrames++;
        if(frame===0)r.idle=min;
        if(min<r.min){r.min=min;r.frame=frame;}
      }
    },
    report(){
      for(const r of regions){
        // At contact permit up to 2 mm of soft fabric compression. Check
        // seated appearance at rest too, allowing for the sparse far mesh.
        const saddle=r.name==='saddle';
        assert.ok(r.min>=(saddle?-.002:0),tier+' '+r.name+' penetration '+r.min);
        if(saddle){
          const limit={Near:.012,Mid:.025,Far:.035}[tier];
          assert.ok(r.idle<limit,tier+' hovering at rest '+r.idle);
          console.log(tier,'idle saddle gap',(r.idle*1000).toFixed(2),'mm');
        }
        console.log(tier,r.name,r.vertices.length,'vertices',r.hits,'projected samples',
          (1000*r.min).toFixed(2),'mm minimum gap at frame',r.frame,r.overlapFrames,'frames below surface');
      }
    }
  };
}

for(const high of [false,true]){
  const bundle=await build({entryPoints:['tools/sr18-runtime.js'],bundle:true,
    format:'cjs',plugins:[sr18Bundle(high)],write:false});
  const module={};
  Function('module',bundle.outputFiles[0].text)(module);
  await module.exports.prepare();
  const root=module.exports.createRider(0);
  root.updateMatrixWorld(true);
  const probes=(high?['Near']:['Near','Mid','Far']).map(name=>makeProbe(root,name));
  // Drive the real rig at 60 Hz. Sample 120 poses at 20 Hz across idle,
  // full-lock turns, boost, airborne extension, landing and collision recoil.
  for(let frame=0;frame<360;frame++){
    const t=frame/60,air=Math.max(0,1-((t-3.1)/.55)**2);
    const turn=t<.6||t>5.5?0:Math.sin((t-.6)*3);
    const hit=Math.max(0,1-Math.abs(t-4.5)*5);
    root.userData.animate(t,t<.5?0:1,turn,t>1&&t<3.7,air,hit,0,1/60,false);
    if(frame%3===0){
      root.updateMatrixWorld(true);
      for(const probe of probes)probe.sample(frame);
    }
  }
  for(const probe of probes)probe.report();
}
