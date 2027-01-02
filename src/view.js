import {fallTrack,OUT_TIME} from './ejection.js';
import {adaptiveResolution} from './adaptive-resolution.js';
import {preRace,featureCamera,featurePose} from './broadcast.js';
import {OPEN} from './pitch.js';
import {ballAltitude} from './swell.js';
import {createArchipelago,openWaterY} from './archipelago.js';
import {createDrops} from './drop-view.js';
import {createRig,createReplay} from './camera.js';
import {matchBall} from './matchball.js';
import {createBay} from './bay.js';
import {createFX} from './fx.js';
import {createSunset} from './sunset.js';
import {makeChallenges} from './challenges.js';
import * as T from 'three';
import {clamp,mix,R} from './sim.js';
import {createWater,waterY} from './water.js';
import {createRider} from './riders.js';
import {makePower,makeStreak} from './power.js';
import {createCircuit} from './circuit.js';
import {createResort} from './resort.js';
import {createCourt,makeBall,makeMarks,mesh} from './arena.js';

const {sin,cos,abs,hypot,PI}=Math;
const random=Math.random;
const sea=(m,x,z)=>m.open?openWaterY(x,z,m.time,m.wave,m.map):waterY(x,z,m.time,m.wave,m.premier);
const tmp=new T.Object3D(),color=new T.Color(),v=new T.Vector3();
// Match the simulation's rotation vector. A full diagonal turn has one
// slanted axis through the wet center of mass, independent of steering.
function tiltHull(jet,yaw,bank,pitch){
  jet.rotation.set(0,yaw,0,'YXZ');
  const angle=hypot(bank,pitch);
  if(angle>1e-8)jet.rotateOnAxis(v.set(pitch/angle,0,-bank/angle),angle);
}
const palette=[0xfffb38,0x06e8ff,0xff4175,0xffffff,0x2457ff];
function sprayFX(scene){
  const max=730, parts=new Array(max),mat=new T.MeshBasicMaterial({transparent:true,opacity:.91,depthWrite:false,side:T.DoubleSide});
  const inst=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),mat,max);
  // Select the colored instance shader at load instead of recompiling both
  // sides of the material when the first spray particles appear.
  inst.setColorAt(0,color);
  inst.instanceMatrix.setUsage(T.DynamicDrawUsage);inst.frustumCulled=false;inst.renderOrder=1;scene.add(inst);
  const up=new T.Vector3(0,1,0),normal=new T.Vector3(),aft=new T.Vector3(),rail=new T.Vector3();
  let head=0,reduced=false;
  function put(x,y,z,vx,vy,vz,size,col,life,kind){
    const p=parts[head]||(parts[head]={});Object.assign(p,{x,y,z,vx,vy,vz,size,col,life,kind,age:0});head=(head+1)%max;
    return p;
  }
  function hullThrust(m,p){
    if(reduced)return;
    // Use the physical deck normal at ignition. The stern stays tangent to
    // the deck even upside down, so the spray cone never loses a side axis.
    normal.set(p.airX,p.airLift,p.airZ);
    aft.set(0,0,1);
    const tilt=hypot(p.bank,p.pitch);
    if(tilt>1e-8)aft.applyAxisAngle(v.set(p.pitch/tilt,0,-p.bank/tilt),tilt);
    aft.applyAxisAngle(up,p.angle);
    rail.crossVectors(normal,aft);
    // Match the rider's rotation pivot and the keel below the waterline.
    const size=p.titan>0?1+.44*clamp(Math.min(6-p.titan,p.titan)*6,0,1):1;
    const pivot=clamp(p.y/1.7,0,1)*.82;
    const origin=pivot+.25*size,level=sea(m,p.x,p.z)+p.y+.012+pivot;
    const vy=p.beforeKickY;
    // Replace the usual dodge sparks in the same instance pool. A tight,
    // fast white core separates from the wider fringe of aerated water.
    for(let i=0;i<38;i++){
      const core=i%3===0,a=i*2.39996,r=cos(a),s=sin(a);
      const width=(core?.10:.27+random()*.12)*size;
      const speed=core?10+8*random():3+10*random();
      const spread=core?1.2*random():2.6+random()*3.2;
      const x=r*rail.x+s*aft.x,y=r*rail.y+s*aft.y,z=r*rail.z+s*aft.z;
      const dx=x*spread-normal.x*speed,dy=y*spread-normal.y*speed,dz=z*spread-normal.z*speed;
      const drop=put(p.x-origin*normal.x+width*x,level-origin*normal.y+width*y,p.z-origin*normal.z+width*z,
        p.beforeKickX+dx,vy+dy,p.beforeKickZ+dz,(core?.083:.034+random()*.038)*size,
        core?0xffffff:i%2?0x8cf6ff:0x39dfff,.14+random()*.105,3);
      // Stretch along the discharge relative to the moving hull.
      drop.dx=dx;drop.dy=dy;drop.dz=dz;
    }
  }
  function burst(name,team,p){
    if(!p)return;
    const goal=name==='point',spark=['knockout','block','launch','capsize','surf','perfect','landBoost','loot','use','fan','respawn','armor','reload'].includes(name)||name==='clash'||name==='bump'||name==='dodge'||name==='smash'||name==='hit'||name==='pickup',splash=name==='splash';
    if(!(goal||spark||splash||name==='jump'))return;
    const force=p.force??.65;
    const n=goal?185:splash?Math.round(23+force*55):spark?Math.round(22+25*force):54;
    for(let i=0;i<n;i++){
      const a=i*2.39,r=1+random()*(goal?12:spark?7.2:5),h=goal?6+random()*11:2+random()*5;
      if(splash&&p.landing>0){
        // Water is displaced sideways from both rails at contact.
        const side=(i%2?1:-1)*r*(.72+force),sn=sin(p.angle),cs=cos(p.angle);
        put(p.x+cs*side*.084,p.y+.09,p.z-sn*side*.084,cs*side+p.vx*.24,
          h*(.42+.86*force),-sn*side+p.vz*.24,.054+random()*.11,
          i%3?0xfaffff:0x84f9ff,.25+random()*.35,1);
        continue;
      }
      const col=goal?palette[i%5]:spark&&i%2?(team===1?0xff532e:0xf9ff23):0xf6ffff;
      put(p.x,p.y+(spark?.48:.12),p.z,sin(a)*r,h,cos(a)*r,.043+random()*(goal?.18:.10),col,goal?1.88:.26+random()*.33,goal?2:1);
    }
  }
  function draw(dt,m,reduce){
    reduced=reduce;
    for(const p of m.ps){
      if(p.id&&m.mode>=2||p.out>0||p.tumble>0)continue;
      const s=hypot(p.vx,p.vz),amt=clamp(s/13,0,1.35);
      if(amt<.06||p.y>.15||m.phase!=='live')continue;
      // Throw the plume to the outside of the loaded rail as the hull bites.
      const cut=m.balance?p.carve:0;
      const n=Math.floor(amt*dt*(228+cut*95)+random());
      for(let j=0;j<n;j++){
        const side=random()>.5+.34*cut*Math.sign(p.turnLoad||0)?1:-1,r=side*(.28+random()*.52),f=random()*1.7-.56,cs=cos(p.angle),sn=sin(p.angle);
        const x=p.x+sn*f+cs*r,z=p.z+cs*f-sn*r;
        put(x,sea(m,x,z)+.04,z,sn*4+cs*(5+4*cut)*r,amt*random()*(4.65+2*cut),cs*4-sn*(5+4*cut)*r,.05+random()*.115,random()<.2?0x91f6ff:0xffffff,.26+random()*.39,0);
      }
    }
    let count=0;
    for(const p of parts){
      if(!p||p.age>=p.life)continue;
      p.age+=dt;const k=1-p.age/p.life;if(k<=0)continue;
      p.vy-=dt*(p.kind===2?16:13);p.y+=p.vy*dt;p.x+=p.vx*dt;p.z+=p.vz*dt;
      const r=p.size*Math.sqrt(k);
      if(p.kind===3){
        if(reduce||p.y<sea(m,p.x,p.z)){p.age=p.life;continue;}
        tmp.quaternion.setFromUnitVectors(up,v.set(p.dx,p.dy-13*p.age,p.dz).normalize());
        tmp.scale.set(r,r*(1.3+3.4*k),r);
      }else{
        if(p.y<-.9)continue;
        tmp.rotation.set(p.age*8,p.age*4,p.age*11);
        tmp.scale.set(r,p.kind===2?r*1.72:r*1.37,p.kind===2?r*.13:r);
      }
      tmp.position.set(p.x,p.y,p.z);tmp.updateMatrix();
      inst.setMatrixAt(count,tmp.matrix);inst.setColorAt(count++,color.setHex(p.col));
    }
    inst.count=count;inst.instanceMatrix.needsUpdate=true;if(inst.instanceColor)inst.instanceColor.needsUpdate=true;
  }
  return {draw,burst,hullThrust,clear(){parts.fill(null);}};
}
// Surface-following wake strips. Their history stays in the pool as the craft turns.
function wake(scene,team){
  const N=46,M=9,geo=new T.BufferGeometry(),pts=new Float32Array(N*M*3),cols=new Float32Array(N*M*4),faces=[];
  for(let i=0;i<N-1;i++)for(let j=0;j<M-1;j++){
    const a=i*M+j;faces.push(a,a+1,a+M,a+M,a+1,a+M+1);
  }
  const pos=new T.BufferAttribute(pts,3),col=new T.BufferAttribute(cols,4);
  geo.setIndex(faces);geo.setAttribute('position',pos);geo.setAttribute('color',col);
  const model=mesh(scene,geo,new T.MeshBasicMaterial({transparent:true,vertexColors:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true}));model.frustumCulled=false;
  const history=[];let last=-1;
  return function draw(m,p,reset){
    if(!p){model.visible=false;history.length=0;last=-1;return;}
    if(reset||m.phase==='count'){history.length=0;last=-1;}
    const t=m.time,sp=hypot(p.vx,p.vz),sn=sin(p.angle),cs=cos(p.angle);
    const pt={x:p.x+sn*.96,z:p.z+cs*.96,dx:cs,dz:-sn,str:p.y>.18||m.phase!=='live'?0:Math.min(1,sp/8),b:p.boost,t};
    if(t-last>.021||last<0){history.unshift(pt);last=t;if(history.length>N-1)history.pop();}
    // On reset this strip has two coincident rows. Allow the renderer to
    // prepare it during the countdown, before movement starts.
    const h=[pt,...history];model.visible=reset||h.length>2;
    geo.setDrawRange(0,Math.max(0,(h.length-1)*(M-1)*6));
    for(let i=0;i<h.length;i++){
      const q=h[i],life=t-q.t,alpha=Math.max(0,1-life*1.27)*q.str;
      for(let j=0;j<M;j++){
        const idx=i*M+j,f=(j-4)*.25;
        const w=f*(.91+life*3.1+.13*sin(37*q.t+j));
        const x=q.x+q.dx*w,z=q.z+q.dz*w;
        pos.setXYZ(idx,x,sea(m,x,z)+.064,z);
        const a=[0,.88,.14,.42,.98,.42,.14,.88,0][j]*alpha*(.8+.2*sin(q.t*45+j*2));
        if(q.b&&Math.abs(f)<.26)col.setXYZW(idx,team?1:.7,team?.27:1,team?.39:.035,a);
        else col.setXYZW(idx,.73,.996,1,a);
      }
    }
    pos.needsUpdate=col.needsUpdate=true;
  };
}
function conform(mark,m){
  const pos=mark.geometry.attributes.position;
  mark.updateMatrix();
  const a=mark.matrix.elements;
  for(let i=0;i<pos.count;i++){
    const u=pos.getX(i),v=pos.getY(i),x=a[0]*u+a[4]*v+a[12],z=a[2]*u+a[6]*v+a[14];
    pos.setZ(i,(sea(m,x,z)+.038-a[13])/a[9]);
  }
  pos.needsUpdate=true;
}
export function shadowScale(y){
  return .14+1.02/(1+.53*Math.max(0,y-R));
}
export function createView(canvas){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.15,800);
  const court=createCourt(scene),water=createWater(scene),resort=createResort(scene);
  const actors=new T.Group(),rig=createRig(camera),film=createReplay();
  const sunset=createSunset(scene),fx=createFX(actors),challenges=makeChallenges(actors),circuit=createCircuit(actors);
  const waters=new Map(),drops=createDrops(actors);
  const spill={};
  const jets=Array.from({length:4},(_,i)=>createRider(i%2,i>1));
  const wakes=jets.map((_,i)=>wake(actors,i%2)),volley=makeBall(actors),football=matchBall(actors),{shade,target}=makeMarks(actors);
  const power=makePower(actors),streak=makeStreak(actors),particles=sprayFX(actors);actors.add(...jets);
  let bay=null,bayDraw=null,bayWater=null,shot=null,prevRound=-1;
  const halo=mesh(actors,new T.SphereGeometry(1.33,30,18),new T.MeshBasicMaterial({color:0xffff22,transparent:true,opacity:.8,side:T.BackSide,depthWrite:false}));
  const adapt=typeof __LAB__!=='undefined' && __LAB__ && new URLSearchParams(location.search).get('adaptive')==='1'
    ?adaptiveResolution():null;
  let lastHelm=false;
  let dpr=1,quality=1,prev=null,shake=0,pitch=.42,camType=-1,frameTime=0,frames=0;
  function resize(){
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
    dpr=Math.min(devicePixelRatio,1.72,Math.sqrt(2950000/(innerWidth*innerHeight)))*quality;
    renderer.setPixelRatio(dpr);renderer.setSize(innerWidth,innerHeight,false);
  }
  resize();addEventListener('resize',resize);
  function event(name,id,p,strength=1,force){
    if(prev&&name==='dodge'&&p?.dodgeStyle==='normal'){
      particles.hullThrust(prev,p);
    }else if(prev?.open&&p&&Number.isFinite(p.x+p.z)){
      const water=sea(prev,p.x,p.z);
      const y=p===prev.b&&prev.balance?ballAltitude(p.y,water):(p.y||0)+water;
      const pose={...p,y,force};
      particles.burst(name,id,pose);fx.event(name,id,pose);
    }else{particles.burst(name,id,p);fx.event(name,id,p);}
    challenges.event(name,p);
    if(force!==undefined)strength*=.42+1.06*force;
    if(['knockout','capsize','block','armor'].includes(name))shake=Math.max(shake,.19*strength);
    if(name==='break')shake=Math.max(shake,.08);if(name==='clear'||name==='bumper')shake=.16;
    if(name==='clash'||name==='smash'||name==='point')shake=Math.max(shake,.16*strength);
    else if(name==='bump'||name==='dodge')shake=Math.max(shake,.082*strength);
    else if(name==='splash'&&p.landing>0)shake=Math.max(shake,.118*strength);
    else if(name==='hit'||name==='splash')shake=Math.max(shake,.068*strength);
  }
  function project(x,y,z){
    v.set(x,y,z).project(camera);return {x:(.5+v.x*.5)*innerWidth,y:(.5-v.y*.5)*innerHeight,depth:v.z};
  }
  function riderScreen(id){
    const p=jets[id].position;
    return project(p.x,p.y,p.z);
  }
  function focusZ(m){return m.mode===2?(m.circuitState.target?.z??0):m.b.z;}
  function draw(m,dt,wide,reduce=false,displayScore=null,feature=null){
    const helm=m.inertia&&!m.local&&m.ride!=='map'&&!wide;
    const reset=m!==prev||camType!==wide||lastHelm!==helm;
    lastHelm=helm;
    if(reset){
      fx.reset();particles.clear();shake=0;camType=wide;
      camera.userData.touch=document.body.classList.contains('touch');
    }
    prev=m;
    const wasShot=!!shot;
    shot=film.sample(m,reduce,!!displayScore||!!feature);
    if(feature)m=featurePose(m,feature);
    const change=reset||wasShot!==!!shot||(m.phase==='count'&&prevRound!==m.round);
    if(change||m.phase!=='count')prevRound=m.phase==='count'?m.round:-1;
    if(shot&&!wasShot){fx.reset();particles.clear();}
    if(shot)m=Object.assign(Object.create(m),{ps:shot.ps,b:shot.b,time:shot.clock+shot.netTime});
    if(displayScore)m=Object.assign(Object.create(m),{score:displayScore,celebrating:true});
    if(shot?.netTime>0){
      // Let the net absorb the shot after the line has been crossed. This is
      // display-only, so a rebound can never award an extra point.
      const dtGoal=shot.netTime,b=m.b;
      const depth=Math.min(3.2,Math.abs(b.vz)*dtGoal)*Math.exp(-1.5*Math.max(0,dtGoal-.16));
      const carry=Math.min(.09,dtGoal);
      const pose={...b,x:clamp(b.x+b.vx*carry,m.open?R-OPEN.mouth:-6.32,m.open?OPEN.mouth-R:6.32),z:b.z+Math.sign(b.z)*depth,
        y:clamp(b.y+b.vy*carry-6*dtGoal*dtGoal,R,m.open?OPEN.bar-R:5.62)};
      m=Object.assign(Object.create(m),{b:pose});
    }
    const p=m.ps[0],b=m.b,t=m.time,w=m.wave,solo=m.mode>=2,fort=m.mode===3;
    const big=m.premier&&!m.open;
    if(m.open&&!waters.has(m.map)){
      const env=new T.Scene();
      waters.set(m.map,{env,draw:createArchipelago(env,m.map,m.mode)});
    }
    const island=m.open?waters.get(m.map):null;
    if(big&&!bay){bay=new T.Scene();bayDraw=createBay(bay);bayWater=createWater(bay,true);}
    const stage=island?island.env:big?bay:scene;
    if(actors.parent!==stage)stage.add(actors);
    shake*=Math.exp(-dt*9.9);
    if(helm||m.open||m.mode===1)rig(m,dt,wide||m.local,reduce,change,shake,shot);
    else{
      camera.userData.helm=false;camera.userData.ballCam=false;
      const f=reset?1:1-Math.exp(-dt*5.2);
      let cx,cy,cz,angle,fov;
      const narrow=clamp(1.35-camera.aspect,0,.92);
      if(wide||m.local){
        // Stable shared frame, both ends of the pool visible at all times.
        fov=53;angle=1.076;
        const dist=Math.max(48.5,40/camera.aspect);
        cx=0;cy=sin(angle)*dist;cz=cos(angle)*dist+4.3;
      }else{
        const focus=fort?(m.demolition.target||p):solo?(m.circuitState.target||{x:0,z:0}):b;
        const back=clamp(focus.z-p.z,0,32),spread=abs(focus.x-p.x);
        const add=clamp((spread-8)*.33,0,5)+narrow*9;
        cx=mix(p.x,focus.x,.29)*.94;
        cy=(solo?11.2:9.85)+back*.38+add;
        cz=p.z+(solo?12.5:12.7)+back*.85+add*.75;
        if(solo){cy+=Math.max(0,p.vz)*.12;cz+=Math.max(0,p.vz)*.22;}
        angle=solo?.587:.421;
        angle+=Math.min(.46,back*.024)+narrow*.12;
        fov=55+(p.boost&&!reduce?5:0)+narrow*16;
        if(fort){
          const ahead=clamp(-p.vz/21.8,-1,1),bias=clamp(focus.z-p.z,-7,7);
          cx=.76*p.x+.16*focus.x;
          cy=12.4+narrow*8+Math.max(0,bias)*.74;
          cz=p.z+13.3+Math.max(0,bias)*.82-ahead*.75+narrow*5;
          angle=.605+.026*bias+narrow*.08;
          if(reduce){cx=p.x*.77;cy=15+narrow*8;cz=p.z+15+narrow*5;angle=.74;}
          fov=56+(p.boost&&!reduce?5:0)+narrow*17;
        }
        if(!solo){
          const ahead=clamp(b.vy/17.6,0,.26);
          const ballAngle=Math.atan2(cy-b.y-1.5-b.vy*ahead+8.8*ahead*ahead,Math.max(.15,cz-b.z-b.vz*ahead));
          const bottom=Math.atan2(cy+.8,Math.max(1,cz-p.z-1));
          const limit=ballAngle+fov*PI/360-.10;
          angle=Math.max(bottom-fov*PI/360+.04,Math.min(angle,limit));
          fov=Math.max(fov,Math.min(81,(bottom-ballAngle+.19)*180/PI));
        }
      }
      camera.position.lerp(v.set(cx,cy,cz),f);
      if(!wide&&!m.local)camera.position.z=Math.max(camera.position.z,p.z+9.4,fort?-40:focusZ(m)+6.2);
      pitch=mix(pitch,angle,reset?1:1-Math.exp(-dt*8.6));
      camera.fov=mix(camera.fov,fov,reset?1:1-Math.exp(-dt*8.5));
      // Keep the entire ball and the stern in frame even on a rising serve.
      if(!wide&&!m.local&&!solo){
        const eye=camera.position;
        const upper=Math.atan2(eye.y-b.y-1.55,eye.z-b.z)-.079;
        const lower=Math.atan2(eye.y+.78,eye.z-Math.max(p.z+1.88,b.z+1.1))+.045;
        camera.fov=Math.max(camera.fov,(lower-upper)*180/PI);
        const half=camera.fov*PI/360;
        pitch=clamp(pitch,lower-half,upper+half);
      }
      camera.updateProjectionMatrix();
      camera.rotation.set(-pitch+(reduce?0:shake*.042*sin(t*93)),0,(reduce?0:shake*.047*cos(t*84)),'YXZ');
      camera.updateMatrixWorld();
    }
    if(feature)featureCamera(camera,m,feature);
    else preRace(camera,m,wide,reduce);
    if(island)island.draw(m,dt,camera,reduce);
    else if(big){
      bayDraw(m,dt,camera,reduce);bayWater(t,w,m);
    }else{
      court(m.mode,camera,m);resort(t);water(t,w,m);
      sunset(m.sunset,t);
    }
    const surface=(x,z)=>sea(m,x,z);
    circuit.group.visible=m.mode===2;if(m.mode===2)circuit.draw(t,m);
    challenges.draw(m,dt,reduce,reset);
    if(reset&&m.phase==='count'&&m.balance&&m.mode!==3)drops.warm(renderer,camera,stage);
    drops(m,surface,reduce);
    for(let i=0;i<jets.length;i++){
      const jet=jets[i],s=m.ps[i],sh=shade[i];jet.visible=sh.visible=!!s&&!(i&&solo)&&!(s.out>0);
      if(typeof __RIDER_TRIAL__!=='undefined' && __RIDER_TRIAL__ && s && !(i&&solo)){
        const active=m.balance&&s.out>0&&!reduce;
        let delta=0;
        if(active){
          fallTrack(s,spill);
          const fraction=clamp((OUT_TIME-s.out)/spill.time,0,1);
          delta=(surface(spill.x,spill.z)-surface(s.x,s.z))*fraction;
        }
        if(jet.userData.fall(reduce?0:s.out,s.fallSide,s.fallForce,s.fallHeight,delta)){
          jet.visible=true;
          jet.position.set(s.x,surface(s.x,s.z)+.012,s.z);
          const settle=active?clamp(1-(OUT_TIME-s.out)/.25,0,1)**2:0;
          tiltHull(jet,s.angle,(s.bank||0)*settle,(s.pitch||0)*settle);
          jet.scale.setScalar(Math.min(1,(s.out-.28)/.32));
          wakes[i](m,null,true);
          continue;
        }
      }
      if(!jet.visible){wakes[i](m,null,true);continue;}
      const y=surface(s.x,s.z),sp=hypot(s.vx,s.vz)/(m.open&&m.mode===1?34:21.8);
      const cs=cos(s.angle),sn=sin(s.angle),tilt=(surface(s.x-sn,s.z-cs)-surface(s.x+sn,s.z+cs))*.45;
      const air=clamp(s.y/1.7,0,1),recoil=reduce?0:s.impact;
      const u=1-s.flip/.46,bend=reduce?0:sin(u*PI),roll=reduce||s.dodgeStyle||!s.flip?0:2*PI*s.flipSide*u*u*(3-2*u);
      const tumble=s.tumble>0?sin(PI*s.tumble/1.12):0;
      const scale=s.titan>0?1+.44*clamp(Math.min(6-s.titan,s.titan)*6,0,1):1;
      if(typeof __SR18__!=='undefined' && __SR18__){
        // Use the current pose even on cuts. Old positions would briefly
        // select the wrong mesh after a teleport, replay or respawn.
        const metres=camera.position.distanceTo(v.set(s.x,y+s.y+.012,s.z))/scale;
        jet.userData.detail(metres<44,metres);
      }else jet.userData.detail(camera.position.distanceToSquared(jet.position)<1900||change);
      jet.scale.setScalar(scale);sh.scale.set(scale,scale,1);
      if(m.inertia){
        // Keep the same axis through touchdown. Blend in Classic's
        // waterline motion without changing how the physical tilt is read.
        tiltHull(jet,s.angle,s.bank,s.pitch);
        const wet=m.open?0:1-air;
        const rock=wet*(-.233*s.turn-.038*cos(t*3+i)+recoil*.16*sin(11*s.impact+i));
        const bob=wet*(.053*sp+tilt*.73-recoil*.05+.06*bend);
        jet.rotateZ(-.042*s.turn+roll+rock);
        if(recoil||bob)jet.rotateX(bob-recoil*.12);
      }else{
        const bank=-s.turn*.275-.038*cos(t*3+i)+recoil*.16*sin(11*s.impact+i);
        const angle=.053*sp+tilt*.73*(1-air)+clamp(s.vy*.035,-.33,.43)-recoil*.17+.06*bend;
        jet.rotation.set(angle-tumble*.19,s.angle,bank+roll+tumble*(reduce?.34:1.77),'YXZ');
      }
      if(!reduce&&!s.manualSpin&&s.flip>0&&s.dodgeStyle==='flip'&&(s.flipAhead||s.flipRight)){
        jet.rotateOnAxis(v.set(-s.flipAhead,0,-s.flipRight),2*PI*u*u*(3-2*u));
      }
      jet.position.set(s.x,y+s.y+.012+tumble*.37,s.z);
      // Keep the pivot through the entire turn, including the first jump.
      const pivot=m.inertia?.82*air:s.flip>0?.82:0;
      if(pivot&&!reduce){
        jet.position.y+=pivot;
        jet.position.add(v.set(0,-pivot,0).applyQuaternion(jet.quaternion));
      }
      const age=t-s.trickAt;
      const lift=age>0&&age<.76?Math.min(1,age/.21,(.76-age)/.33,air*2):0;
      const pump=lift*lift*(3-2*lift);
      jet.userData.animate(t,sp,s.turn,s.boost||s.kickTime>0,air,m.balance?Math.max(recoil,s.landing):recoil,bend,dt,reduce,s.lean,pump,!shot&&i===0&&m.inertia&&!m.local&&m.ride!=='map',s.trim);
      sh.position.set(s.x+.10,y+.083,s.z+.05);sh.rotation.set(-PI/2,s.angle,0,'YXZ');sh.material.opacity=Math.max(0,.85-.16*s.y);
      wakes[i](m,s,change);
    }
    volley.visible=m.mode===0;football.visible=m.mode===1&&(!feature||feature.opening);
    const ball=football.visible?football:volley;
    const shadow=shade[4];shadow.visible=!solo&&(!feature||feature.opening);
    const seaLevel=surface(b.x,b.z);
    ball.position.set(b.x,m.open?ballAltitude(b.y,seaLevel):b.y+clamp(1.95-b.y,0,1)*seaLevel,b.z);
    if(football.visible)football.userData.roll(b,shot||m.phase==='live'?dt:0,change);
    else ball.rotation.set(b.spin*.76,b.spin*.57,-.49+b.x*.25);
    halo.visible=!feature&&!solo&&b.hot>.12;halo.position.copy(ball.position);halo.material.opacity=Math.min(.91,b.hot*1.45);
    halo.material.color.setHex(b.last===1?0xff4034:b.last===0?0xfaff1f:0xffffff);
    shadow.position.set(b.x,seaLevel+.09,b.z);const size=shadowScale(m.open?ball.position.y-seaLevel:b.y);
    shadow.scale.set(size,size,1);
    shadow.material.opacity=.56+.34*size;
    target.visible=m.showLanding();
    if(target.visible){
      const l=m.landing();target.position.set(l.x,surface(l.x,l.z)+.1,l.z);
      target.rotation.z=t*.86;target.scale.setScalar(.85+clamp(l.t,0,1)*.19+.03*sin(t*14));
      target.material.opacity=l.z>0||m.local?.94:.49;
      conform(target,m);
    }
    for(const sh of shade)if(sh.visible)conform(sh,m);
    power(m);streak(m,camera,change,ball.position);particles.draw(dt,m,reduce);
    fx.update(m,dt,reduce,camera);
    if(adapt){
      const scale=adapt(dt);
      if(scale!==undefined){quality=scale;resize();}
    }else if(dt>.002&&dt<.16){frameTime+=dt;frames++;}
    if(frames>=60){
      if(frameTime/frames>.037&&quality>.71){quality*=.83;resize();}
      frameTime=frames=0;
    }
    renderer.render(stage,camera);

  }
  return {draw,event,project,riderScreen,get ballCam(){return camera.userData.ballCam;},get heading(){return camera.userData.helm?camera.userData.helmYaw:0;},circuit,resize,renderer,record:film.record,replayLength:film.length,get replay(){return shot;}};
}
