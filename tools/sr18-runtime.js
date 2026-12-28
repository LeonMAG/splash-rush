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
import {fallPosition,OUT_TIME} from '../src/ejection.js';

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
    // Compose a rotation about the joint in the parent's unposed axes.
    // Once the grips are released, local offsets accumulate down the chain.
    const parentRest=invParent.clone().invert();
    function swing(weight,x,y,z){
      q.setFromEuler(euler.set(x,y,z)).premultiply(invParent).multiply(parentRest).multiply(local);
      bone.quaternion.copy(start).slerp(q,weight);
    }
    const item={bone,origin,delta,point,base,invParent,local,start,orient,rotate,swing};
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
    return function solve(turn,crouch,pump=0){
      if(arm){
        socket.rotate(-crouch*.85,-turn*.09,-turn*.25);
        goal.subVectors(target,steering.origin).applyQuaternion(steering.delta).add(steering.origin);
      }
      const start=upper.point.subVectors(upper.origin,socket.origin)
        .applyQuaternion(socket.delta).add(socket.point);
      // Take one hand off the grip in a curved path outside the visor.
      // Solving the same two segments keeps both bones at their bind length.
      if(pump>0){
        goal.x+=(start.x+.31-goal.x)*pump+.12*sin(Math.PI*pump);
        goal.y+=(start.y+.57-goal.y)*pump;
        goal.z+=(start.z-.15-goal.z)*pump;
      }
      axis.subVectors(goal,start);
      const d=clamp(axis.length(),abs(l1-l2)+.0001,l1+l2-.0001);
      axis.normalize();
      // Project elbow/knee hints into the plane perpendicular to the target.
      // Keep knees outside the seat, elbows back and away from the jacket.
      if(arm)pole.set(.93*s,-.88,1.08-.66*pump);
      else pole.set(.69*s,-.04,-1);
      pole.addScaledVector(axis,-pole.dot(axis)).normalize();
      const along=(l1*l1-l2*l2+d*d)/(2*d);
      elbow.copy(start).addScaledVector(axis,along).addScaledVector(pole,sqrt(max(0,l1*l1-along*along)));
      upper.delta.setFromUnitVectors(a,dir.subVectors(elbow,start).normalize());
      upper.orient();
      lower.delta.setFromUnitVectors(b,dir.subVectors(goal,elbow).normalize());
      lower.orient();
      if(pump>0)end.delta.copy(steering.delta).slerp(lower.delta,pump);
      else if(arm)end.delta.copy(steering.delta);
      else end.delta.identity();
      end.orient();
    };
  }
  const arms=[limb('L',true),limb('R',true)],legs=[limb('L',false),limb('R',false)];
  // Retain closed hands while a wrist follows its grip. During ejection
  // relax the finger tips and let the limbs swing free from the hull.
  const fingerNames=['Index','Middle','Ring','Little'];
  const fingers=[],limbs=[];
  for(const side of ['L','R']){
    const sign=side==='L'?-1:1;
    for(const [index,name] of fingerNames.entries()){
      const tip=node(name+'Tip'+side);
      fingers.push({tip,sign,index,rest:tip.quaternion.clone(),start:new Quaternion(),
        axis:new Vector3(1,0,0).applyQuaternion(tip.parent.getWorldQuaternion(new Quaternion()).invert())});
    }
    const get=name=>joints.find(entry=>entry.bone.name===name+side);
    limbs.push({sign,collar:get('Clavicle'),arm:get('UpperArm'),fore:get('Forearm'),hand:get('Hand'),
      thigh:get('Thigh'),shin:get('Shin'),foot:get('Foot')});
  }
  function curl(amount){
    for(let i=0;i<fingers.length;i++){
      const {tip,rest,axis}=fingers[i];
      tip.quaternion.setFromAxisAngle(axis,amount).multiply(rest);
    }
  }
  let previous=-Infinity,lean=0,fore=0,shift=0,throttle=0,drive=0,flight=0,recoil=0;
  let height=0,landing=0,roll=0,falling=false;
  function animate(t=0,speed=0,turn=0,boost=false,air=0,impact=0,bend=0,dt=t-previous,reduce=false,balance=0,trick=0,helm=false,trim=0){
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
    fore+=(clamp(trim,-1,1)-fore)*soft;
    shift+=(clamp(balance,-1,1)-shift)*soft;
    drive+=(clamp(speed)-drive)*soft;
    throttle+=(Number(!!boost)-throttle)*soft;
    recoil+=(clamp(impact)-recoil)*fast;
    flight+=(clamp(air)-flight)*soft;
    roll+=(clamp(bend)-roll)*fast;
    // Separate the bars from body weight. Full counter-lean can move the
    // torso through the centre even with the bars hard over.
    const load=clamp(lean*(1-.76*abs(shift))+shift,-1,1)*motion;
    const cheer=reduce?0:trick;
    const shock=motion*(.58*recoil+.72*landing+.29*roll);
    const breath=motion*(.008*sin(t*3.1+phase)+.006*drive*sin(t*14.3+phase));
    const crouch=.143*drive+.12*throttle+.16*shock+.051*abs(load)-.044*flight-.095*cheer+.095*fore*motion;
    // Load the footrests at speed. The seat stops down travel smoothly, so
    // severe hits compress the torso instead of sinking through the saddle.
    const travel=.017*drive+.075*flight-.062*shock+breath;
    // The inseam sits lower than the pelvic pivot. Keep a 30 mm offset at
    // rest and shift the load to the outer boot in a turn or hard landing.
    const brace=.015*(1-flight)*clamp(abs(load)+shock);
    const rise=.030+.32*(travel+sqrt(travel*travel+.0001))+brace;
    moveHips(.055*load,rise,-.035*drive-.032*flight-.044*fore*motion);
    pelvis.rotate(-.27*crouch,-.04*load,-.106*load);
    spine.rotate(-.78*crouch,-.08*load,-.19*load);
    chest.rotate(-crouch,-.118*load-.125*cheer,-.275*load+.08*cheer);
    neck.rotate(-.53*crouch,-.25*load,-.18*load);
    head.rotate(-.17*crouch+.035*motion*sin(3*t+phase),-.39*load+.22*(1-drive)*motion*sin(2*t+phase),-.125*load);
    const idle=(1-drive)*(1-abs(lean))*(1-abs(shift))*(1-flight)*(1-recoil)*(1-throttle);
    if(!reduce&&idle>.01){
      const time=(t+phase)%scan.duration;
      neck.bone.quaternion.slerp(q.fromArray(neckScan.evaluate(time)),idle*.84);
      head.bone.quaternion.slerp(q.fromArray(headScan.evaluate(time)),idle*.84);
    }
    // The wrists follow the bars on the input frame. Keep the rider's
    // mass on its existing damped motion so weight can settle behind them.
    steering.rotate(0,-.224*(helm?clamp(turn,-1,1):lean),0);
    curl(-.065*throttle);
    plume.visible=boost&&root.userData.lod!==2;
    if(plume.visible){
      plume.scale.z=.59+.53*throttle+(reduce?0:.105*sin(t*34));
      plume.rotation.z=reduce?0:t*4;
    }
    for(let i=0;i<2;i++){arms[i](load,crouch,i?cheer:0);legs[i](load,crouch);}
  }

  // Everything after release is sampled from the match clock. Scrubbing
  // a replay, a long frame or a pause cannot add angular momentum.
  const initial=pelvis.base.clone(),path={};
  const ramp=(t,a,b)=>smooth(clamp((t-a)/(b-a)));
  const pulse=(t,a,b,c)=>ramp(t,a,b)*(1-ramp(t,b,c));
  function fall(remaining,side=1,force=.7,height=0,waterOffset=0){
    if(!(remaining>0)){
      if(falling){falling=false;previous=-Infinity;animate(0);}
      return false;
    }
    if(!falling){
      falling=true;plume.visible=false;initial.copy(pelvis.bone.position);
      for(const j of joints)j.start.copy(j.bone.quaternion);
      for(const f of fingers)f.start.copy(f.tip.quaternion);
    }
    const t=clamp(OUT_TIME-remaining,0,1.87);
    fallPosition(t,side,force,height,path);
    const u=t/path.time,wet=t-path.time;
    const free=ramp(t,0,.18),jolt=pulse(t,0,.095,.34);
    const arc=ramp(u,.09,1.09),brace=pulse(u,.5,.96,1.37);
    const sink=ramp(wet,-.035,.18),rise=ramp(wet,.08,.56);
    const stroke=rise*sin(wet*8);
    const roll=side*(.83+.24*force)*arc;
    // The saddle accelerates the hips first. The spine winds up against
    // them, then the shoulders and visor turn into the impending impact.
    moveHips(path.x,path.y+waterOffset-pelvis.origin.y,path.z-pelvis.origin.z);
    // Retain the last seated pose at t=0, including its lean and crouch.
    offset.set(0,pelvis.origin.y-1.16,pelvis.origin.z-.37)
      .applyQuaternion(pelvis.invParent).add(initial).sub(pelvis.base);
    pelvis.bone.position.addScaledVector(offset,1-free);
    pelvis.swing(free,-.14*jolt-(.42+.2*force)*arc+.25*sink+.52*rise,
      side*(-.24*arc+.57*rise),-roll*(1-.83*rise)-.1*jolt*side);
    spine.swing(free,-.27*jolt+.21*pulse(u,.14,.56,.94)-.16*brace,
      side*(.21*jolt-.22*brace+.12*stroke),side*(.15*jolt-.19*brace+.16*rise));
    chest.swing(free,-.12*jolt+.12*arc-.18*brace,
      side*(-.23*jolt+.16*arc+.1*stroke),side*(-.15*jolt-.08*arc+.1*stroke));
    neck.swing(ramp(t,.025,.17),.20*jolt-.13*brace-.08*rise,
      side*(-.2*free+.16*sink),side*(.16*jolt+.13*arc-.21*rise));
    head.swing(ramp(t,.045,.22),.15*jolt-.15*brace-.18*rise+.06*stroke,
      side*(-.22*free-.09*sink+.12*stroke),side*(.12*free-.07*rise));
    steering.swing(ramp(t,.07,.37),0,side*.12*pulse(t,.05,.18,.37),0);
    for(const {sign:s,collar,arm,fore,hand,thigh,shin,foot} of limbs){
      // Leading arm reaches for the water. The other peels off the grip
      // later and sweeps back for balance. Draw both elbows in on entry.
      const lead=s===side,delay=lead?0:.052;
      const release=ramp(t,delay,.21+delay);
      const spread=pulse(u,delay,.53+delay,.98+delay);
      const paddle=rise*sin(wet*8+s*1.35);
      collar.swing(release,.09*jolt,-s*(.22*spread-.18*brace),s*(.24*spread-.12*brace));
      arm.swing(release,(lead?.74:-.65)*spread+.43*brace-.17*rise+.19*paddle,
        -s*(.27*spread+.15*brace),s*((lead?.53:.91)*spread+.11*brace+.52*rise+.23*paddle));
      fore.swing(ramp(t,delay+.025,.27+delay),.08*spread+.38*brace-.61*rise+.28*paddle,
        s*((lead?-.57:-.87)*spread+.39*brace-.34*rise),s*(.19*spread-.32*brace));
      hand.swing(ramp(t,delay+.05,.3+delay),-.42*spread+.31*brace-.18*paddle,
        s*(.11*spread-.27*brace),s*(.28*spread-.12*rise));
      // Pull the trailing boot up over the saddle before extending it.
      // The leading knee folds, then the two legs scissor as drag takes over.
      const tuck=lead?0:ramp(t,0,.17)*(1-ramp(height,.12,.87))*(1-ramp(abs(path.x),1.3,2.14));
      const fold=max(pulse(t,0,.18,.44),tuck);
      const kick=(1-tuck)*pulse(u,.3,lead?.79:.61,1.14);
      const tread=rise*sin(wet*9+s*1.4);
      thigh.swing(ramp(t,0,.13),.06*fold-(lead?.24:.93)*kick-.52*sink+.19*tread,
        s*(.15*fold+.21*arc),s*(.23*fold+.08*kick-.13*sink));
      shin.swing(ramp(t,.015,.15),-.64*fold+(lead?.28:1.04)*kick+.5*sink-.37*tread,
        -s*.12*kick,-s*(.12*fold+.1*kick));
      foot.swing(ramp(t,.025,.18),.63*fold-.56*kick-.28*sink-.21*tread,0,s*.16*kick);
    }
    // Uncurl from little finger to index instead of snapping both fists open.
    for(const {tip,index,sign,axis,rest,start} of fingers){
      const delay=(sign===side?0:.035)+.009*(3-index);
      const spread=pulse(u,.05,.44,.96);
      q.setFromAxisAngle(axis,.94+.47*spread-.27*sink+.1*stroke).multiply(rest);
      tip.quaternion.copy(start).slerp(q,ramp(t,delay,delay+.11));
    }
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
