// SR-18 uses a single bind pose across all detail tiers. Solve in craft-local
// metres so yaw, surf motion and the Titan multiplier cannot alter hand reach.
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {
  BufferGeometry, Color, DataTexture, Euler, Float32BufferAttribute,
  LinearFilter, LinearMipmapLinearFilter, Mesh,
  Quaternion, RepeatWrapping, Vector3
} from 'three';
import model from '../qa/sr18.glb';

const {abs,exp,max,min,sin,sqrt}=Math;
const clamp=(x,lo=0,hi=1)=>max(lo,min(hi,x));
const smooth=x=>x*x*(3-2*x);
const coral=[
  [0x1451ff,0xff293a],[0x112481,0xa51538],[0x00dffa,0xff923a],
  [0xe9ff1a,0xffce14],[0x04bfdc,0xff923a]
].map(pair=>pair.map(value=>new Color(value)));
const ink=new Color(0x091328),white=new Color(0xf6fdff);
const segments=[0xfedcee,0xdefef0,0xdedfff].map(v=>new Color(v));
const numbers=[18,10,19,16];
// Blender exports linear vertex colors as normalized integers. Matching
// quantized channels avoids allocating a Color and searching the palette
// separately for every vertex.
const key=(r,g,b)=>(Math.round(r*255)<<16)|(Math.round(g*255)<<8)|Math.round(b*255);
const palettes=numbers.map((number,id)=>{
  const palette=new Map();
  if(id%2)for(const [from,to] of coral)palette.set(key(from.r,from.g,from.b),to);
  segments.forEach((v,j)=>palette.set(key(v.r,v.g,v.b),number===numbers[j+1]?ink:white));
  return palette;
});

// A short repeating twill. Mipmaps filter the weave down to a smooth normal
// when the rider occupies only a few pixels. No remote texture or canvas.
function fabric(){
  const n=64,data=new Uint8Array(n*n*4),k=2*Math.PI/n;
  function h(x,y){
    const bias=.5+.5*sin(2*k*(x+y));
    return bias*sin(8*k*x)+(1-bias)*sin(8*k*y);
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=4*(y*n+x),u=(h(x-1,y)-h(x+1,y))*.42,v=(h(x,y-1)-h(x,y+1))*.42;
    const gain=127/sqrt(1+u*u+v*v);
    data[i]=128+u*gain;data[i+1]=128+v*gain;data[i+2]=128+gain;data[i+3]=255;
  }
  const tex=new DataTexture(data,n,n);
  tex.name='SR-18 twill';
  tex.repeat.set(8,8);tex.wrapS=tex.wrapT=RepeatWrapping;
  tex.magFilter=LinearFilter;tex.minFilter=LinearMipmapLinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}

let source,scan;
export async function prepare(){
  const bytes=await model;
  const {scene,animations}=await new GLTFLoader().parseAsync(bytes.buffer,'');
  scan=animations.find(clip=>clip.name==='CourseScan');
  if(!scan)throw Error('Missing CourseScan');
  const normal=fabric();
  scene.traverse(mesh=>{
    if(!mesh.isMesh||!mesh.geometry.attributes.uv)return;
    const m=mesh.material;
    if(m.name==='Neoprene'){
      m.normalMap=normal;
      m.normalScale.set(.27,.27);
    }
  });
  source=scene;
}

// Only the color attribute varies across riders. The considerably larger
// position, normal, index and skinning buffers stay shared.
function livery(mesh,palette){
  const g=mesh.geometry,a=g.attributes.color;
  if(!a)return;
  let replacement;
  for(let i=0;i<a.count;i++){
    const next=palette.get(key(a.getX(i),a.getY(i),a.getZ(i)));
    if(next){
      replacement??=a.clone();
      replacement.setXYZ(i,next.r,next.g,next.b);
    }
  }
  if(replacement){
    const skin=new g.constructor();
    skin.setIndex(g.index);
    for(const key in g.attributes)skin.setAttribute(key,key==='color'?replacement:g.attributes[key]);
    skin.boundingBox=g.boundingBox;skin.boundingSphere=g.boundingSphere;
    mesh.geometry=skin;
  }
}

// Opaque froth at the mouth of the pump. Reuse the hull program so the first
// boost does not compile another shader. Spray beyond this is world-space FX.
function nozzle(root){
  const vertices=[],colors=[],indices=[];
  for(let strand=0;strand<7;strand++){
    const angle=Math.PI*strand/3,dx=Math.cos(angle),dy=sin(angle);
    const start=vertices.length/3,core=strand===0;
    for(let i=0;i<4;i++){
      const d=i/3,r=(core?.097:.022)*(1.02-d*d);
      const spread=core?0:.092+d*.135;
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4;
        vertices.push(dx*spread+r*Math.cos(a),dy*spread+r*sin(a)+d*.088,
          d*(core?.86:.36+.19*sin(3.6*strand)));
        colors.push(.09+1.6*d,1.32,1.85,1);
        if(i>0){
          const p=start+8*(i-1)+j,next=start+8*(i-1)+(j+1)%8;
          indices.push(p,next,p+8,next,next+8,p+8);
        }
      }
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new Float32BufferAttribute(colors,4));
  geo.setIndex(indices);geo.computeVertexNormals();
  const mesh=new Mesh(geo,root.getObjectByName('NearHull').material);
  mesh.name='Pump jet';
  mesh.position.set(0,.103,1.841);
  mesh.visible=false;root.add(mesh);
  return mesh;
}

function poseDriver(root,phase){
  const plume=nozzle(root);
  root.updateMatrixWorld(true);
  function node(name){
    const object=root.getObjectByName(name);
    if(!object)throw Error('Missing SR-18 anchor '+name);
    return object;
  }
  const position=name=>node(name).getWorldPosition(new Vector3());
  const euler=new Euler(0,0,0,'YXZ');
  const q=new Quaternion(),offset=new Vector3();
  const joints=[];
  // Delta is a world-space rotation from rest, expressed in the model's
  // reference frame. Remove the parent's rotation before applying it locally.
  function joint(name,parent){
    const bone=node(name),origin=position(name);
    const rest=bone.getWorldQuaternion(new Quaternion());
    const invParent=bone.parent.getWorldQuaternion(new Quaternion()).invert();
    const delta=new Quaternion(),point=origin.clone();
    const base=bone.position.clone();
    const local=bone.quaternion.clone();
    const start=new Quaternion();
    function orient(){
      if(parent){
        point.subVectors(origin,parent.origin).applyQuaternion(parent.delta).add(parent.point);
        q.copy(parent.delta).invert().multiply(delta);
      }else q.copy(delta);
      bone.quaternion.copy(invParent).multiply(q).multiply(rest);
    }
    function rotate(x,y,z){
      delta.setFromEuler(euler.set(x,y,z));
      orient();
    }
    const item={bone,origin,delta,point,base,invParent,local,start,orient,rotate};
    joints.push(item);return item;
  }
  const pelvis=joint('Pelvis'),spine=joint('Spine',pelvis),chest=joint('Chest',spine);
  const neck=joint('Neck',chest),head=joint('Head',neck);
  const steering=joint('Steering');
  // Sample only the authored head and neck tracks. The exported clip also
  // contains constant limb keys that would otherwise overwrite the IK solve.
  const scanTrack=name=>scan.tracks.find(track=>track.name===name+'.quaternion').createInterpolant();
  const headScan=scanTrack('Head'),neckScan=scanTrack('Neck');
  function moveHips(x,y,z){
    offset.set(x,y,z);
    pelvis.point.copy(pelvis.origin).add(offset);
    pelvis.bone.position.copy(pelvis.base).add(offset.applyQuaternion(pelvis.invParent));
  }
  function limb(side,arm){
    const s=side==='L'?-1:1;
    const socket=arm?joint('Clavicle'+side,chest):pelvis;
    const upper=joint((arm?'UpperArm':'Thigh')+side,socket);
    const lower=joint((arm?'Forearm':'Shin')+side,upper);
    const end=joint((arm?'Hand':'Foot')+side,lower);
    const a=lower.origin.clone().sub(upper.origin),b=end.origin.clone().sub(lower.origin);
    const l1=a.length(),l2=b.length();a.normalize();b.normalize();
    const target=position((arm?'Grip':'Boot')+side),goal=target.clone();
    const axis=new Vector3(),pole=new Vector3(),elbow=new Vector3(),dir=new Vector3();
    return function solve(turn,crouch){
      if(arm){
        socket.rotate(-crouch*.85,-turn*.09,-turn*.25);
        goal.subVectors(target,steering.origin).applyQuaternion(steering.delta).add(steering.origin);
      }
      const start=upper.point.subVectors(upper.origin,socket.origin)
        .applyQuaternion(socket.delta).add(socket.point);
      axis.subVectors(goal,start);
      const d=clamp(axis.length(),abs(l1-l2)+.0001,l1+l2-.0001);
      axis.normalize();
      // Project elbow/knee hints into the plane perpendicular to the target.
      // Keep knees outside the seat, elbows back and away from the jacket.
      if(arm)pole.set(.93*s,-.88,1.08);
      else pole.set(.69*s,-.04,-1);
      pole.addScaledVector(axis,-pole.dot(axis)).normalize();
      const along=(l1*l1-l2*l2+d*d)/(2*d);
      elbow.copy(start).addScaledVector(axis,along).addScaledVector(pole,sqrt(max(0,l1*l1-along*along)));
      upper.delta.setFromUnitVectors(a,dir.subVectors(elbow,start).normalize());
      upper.orient();
      lower.delta.setFromUnitVectors(b,dir.subVectors(goal,elbow).normalize());
      lower.orient();
      if(arm)end.delta.copy(steering.delta);
      else end.delta.identity();
      end.orient();
    };
  }
  const arms=[limb('L',true),limb('R',true)],legs=[limb('L',false),limb('R',false)];
  // Retain closed hands while a wrist follows its grip. During ejection
  // relax the finger tips and let the limbs swing free from the hull.
  const fingerNames=['Index','Middle','Ring','Little'];
  const fingers=[],loose=[];
  for(const side of ['L','R']){
    const sign=side==='L'?-1:1;
    for(const name of fingerNames){
      const tip=node(name+'Tip'+side);
      fingers.push({tip,rest:tip.quaternion.clone(),axis:new Vector3(1,0,0)
        .applyQuaternion(tip.parent.getWorldQuaternion(new Quaternion()).invert())});
    }
    const add=(name,x,y,z)=>{
      const j=joints.find(entry=>entry.bone.name===name+side);
      loose.push({j,x,y,z,inverse:j.invParent.clone().invert()});
    };
    add('UpperArm',.75,.12*sign,.56*sign);
    add('Forearm',.24,-.34*sign,.12*sign);
    add('Thigh',-.25*sign,.08*sign,.09*sign);
    add('Shin',.24*sign,.06*sign,0);
  }
  function curl(amount){
    for(let i=0;i<fingers.length;i++){
      const {tip,rest,axis}=fingers[i];
      tip.quaternion.setFromAxisAngle(axis,amount).multiply(rest);
    }
  }
  let previous=-Infinity,lean=0,throttle=0,drive=0,flight=0,recoil=0;
  let height=0,landing=0,roll=0,falling=false;
  function animate(t=0,speed=0,turn=0,boost=false,air=0,impact=0,bend=0,dt=t-previous,reduce=false){
    // Use elapsed seconds, not frames. Discard history after a replay cut.
    const reset=t<previous||t-previous>.22||dt<0;
    previous=t;
    const h=reset?1:clamp(dt,0,.12);
    const fast=reset?1:1-exp(-h*24),soft=reset?1:1-exp(-h*13);
    const motion=reduce?.25:1;
    if(reset)landing=0;
    else if(air<=.001&&height>.001)landing=clamp((height-air)/max(.001,h)*.3);
    height=air;
    landing*=exp(-h*8);
    lean+=(clamp(turn,-1,1)-lean)*fast;
    drive+=(clamp(speed)-drive)*soft;
    throttle+=(Number(!!boost)-throttle)*soft;
    recoil+=(clamp(impact)-recoil)*fast;
    flight+=(clamp(air)-flight)*soft;
    roll+=(clamp(bend)-roll)*fast;
    const load=lean*motion;
    const shock=motion*(.58*recoil+.72*landing+.29*roll);
    const breath=motion*(.008*sin(t*3.1+phase)+.006*drive*sin(t*14.3+phase));
    const crouch=.143*drive+.12*throttle+.16*shock+.051*abs(load)-.044*flight;
    // Load the footrests at speed. The seat stops down travel smoothly, so
    // severe hits compress the torso instead of sinking through the saddle.
    const travel=.017*drive+.075*flight-.062*shock+breath;
    // The inseam sits lower than the pelvic pivot. Keep a 30 mm offset at
    // rest and shift the load to the outer boot in a turn or hard landing.
    const brace=.015*(1-flight)*clamp(abs(load)+shock);
    const rise=.030+.32*(travel+sqrt(travel*travel+.0001))+brace;
    moveHips(.055*load,rise,-.035*drive-.032*flight);
    pelvis.rotate(-.27*crouch,-.04*load,-.106*load);
    spine.rotate(-.78*crouch,-.08*load,-.19*load);
    chest.rotate(-crouch,-.118*load,-.275*load);
    neck.rotate(-.53*crouch,-.25*load,-.18*load);
    head.rotate(-.17*crouch+.035*motion*sin(3*t+phase),-.39*load+.22*(1-drive)*motion*sin(2*t+phase),-.125*load);
    const idle=(1-drive)*(1-abs(lean))*(1-flight)*(1-recoil)*(1-throttle);
    if(!reduce&&idle>.01){
      const time=(t+phase)%scan.duration;
      neck.bone.quaternion.slerp(q.fromArray(neckScan.evaluate(time)),idle*.84);
      head.bone.quaternion.slerp(q.fromArray(headScan.evaluate(time)),idle*.84);
    }
    steering.rotate(0,-.224*lean,0);
    curl(-.065*throttle);
    plume.visible=boost&&root.userData.lod!==2;
    if(plume.visible){
      plume.scale.z=.59+.53*throttle+(reduce?0:.105*sin(t*34));
      plume.rotation.z=reduce?0:t*4;
    }
    for(let i=0;i<2;i++){arms[i](load,crouch);legs[i](load,crouch);}
  }

  // The knockout timer drives the motion so a paused or replayed game cannot
  // run the rider ahead of the match. Release the grips, lift, then roll clear.
  const initial=pelvis.base.clone(),spin=new Quaternion();
  function fall(remaining){
    if(!(remaining>0)){
      if(falling){falling=false;previous=-Infinity;animate(0);}
      return false;
    }
    if(!falling){
      falling=true;plume.visible=false;initial.copy(pelvis.bone.position);
      for(const j of joints)j.start.copy(j.bone.quaternion);
    }
    const elapsed=clamp(2.15-remaining,0,1.87);
    const release=smooth(clamp(elapsed/.4));
    const side=smooth(clamp((elapsed-.19)/1.07));
    const splash=smooth(clamp((elapsed-1.04)/.28));
    for(const j of joints)j.bone.quaternion.copy(j.start).slerp(j.local,release);
    const swing=release*(1-.63*splash);
    curl(.75*swing);
    for(const {j,x,y,z,inverse} of loose){
      q.setFromEuler(euler.set(swing*x,swing*y,swing*z));
      q.premultiply(j.invParent).multiply(inverse);
      j.bone.quaternion.premultiply(q);
    }
    spin.setFromEuler(euler.set(-.37*side,.23*side,-1.62*side));
    pelvis.bone.quaternion.copy(pelvis.invParent).multiply(spin)
      .multiply(q.copy(pelvis.invParent).invert()).multiply(q.copy(pelvis.start).slerp(pelvis.local,release));
    moveHips(2.45*side,(1-splash)*max(0,elapsed*(3.92-3.49*elapsed))-1.11*splash,.74*side);
    pelvis.bone.position.lerp(initial,1-release);
    return remaining>.28;
  }
  animate();
  return {animate,fall};
}

export function createRider(team=0,wing=false){
  const root=clone(source),id=team+(wing?2:0),number=numbers[id];
  root.name='SR-18 #'+number;
  const levels=[[],[],[]],skeletons=[];
  root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const tier=mesh.name.startsWith('Near')?0:mesh.name.startsWith('Mid')?1:mesh.name.startsWith('Far')?2:-1;
    if(tier>=0)levels[tier].push(mesh);
    livery(mesh,palettes[id]);
    if(mesh.isSkinnedMesh){
      mesh.frustumCulled=false;
      // The GLB may bind several surfaces to the same armature. Let Three
      // upload a single bone texture for each distinct bone ordering.
      const sk=mesh.skeleton;
      const shared=skeletons.find(s=>s.bones.length===sk.bones.length&&s.bones.every((b,i)=>b===sk.bones[i]&&s.boneInverses[i].equals(sk.boneInverses[i])));
      if(shared)mesh.skeleton=shared;
      else skeletons.push(sk);
    }
  });
  if(levels.some(list=>!list.length))throw Error('Missing SR-18 detail tier');
  let tier=-1;
  function detail(near,distance=near?0:60){
    const next=distance<(tier===0?16:12)?0:distance<(tier===2?38:46)?1:2;
    if(tier===next)return;
    tier=next;
    for(let i=0;i<levels.length;i++)for(const mesh of levels[i])mesh.visible=i===tier;
    root.userData.lod=tier;
  }
  root.userData={...poseDriver(root,id*1.6),number,detail};
  detail(true);
  return root;
}
