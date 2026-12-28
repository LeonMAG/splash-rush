import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {createRider,prepare} from './sr18-runtime.js';
import {createRider as original} from '../src/riders.js';
import {fallPosition,fallImpact} from '../src/ejection.js';

const $=s=>document.querySelector(s);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const renderer=new T.WebGLRenderer({canvas:$('canvas'),antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));
renderer.localClippingEnabled=true;
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.08;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.04,90);
const orbit=new OrbitControls(camera,renderer.domElement);
orbit.minDistance=.85;orbit.maxDistance=15;orbit.maxPolarAngle=Math.PI*.515;
orbit.enablePan=false;
let needsDraw=true;
orbit.addEventListener('change',()=>{needsDraw=true;});
function resize(){
  needsDraw=true;
  camera.aspect=innerWidth/innerHeight;
  camera.fov=Math.max(36,Math.min(105,Math.atan(.398/camera.aspect)*360/Math.PI));
  camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight,false);
}
resize();addEventListener('resize',resize);
const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment();
scene.environment=pmrem.fromScene(room,.05).texture;
room.dispose();pmrem.dispose();scene.environmentIntensity=.68;
scene.add(new T.HemisphereLight(0xe9f9ff,0x346084,1.25));
for(const [color,x,y,z,intensity] of [[0xffeed9,4,7,-4,2.4],[0x40bfff,-3,3,4,4],[0x92beff,-3,2,-3,1.35]]){
  const light=new T.DirectionalLight(color,intensity);
  light.position.set(x,y,z);scene.add(light);
}
// Radial deck markings taper into the background. The soft contact shadow
// contracts during the jump and stays on the deck while the hull pitches.
const deck=new T.Group();
deck.position.y=-.29;
scene.add(deck);
function flat(geo,mat,offset=0){
  const mesh=new T.Mesh(geo,mat);mesh.rotation.x=-Math.PI/2;
  mesh.position.y=offset;deck.add(mesh);return mesh;
}
for(const [r,w,opacity] of [[2.3,.01,.52],[2.65,.006,.35],[4.4,.007,.13],[6,.009,.08]]){
  flat(new T.RingGeometry(r,r+w,256),new T.MeshBasicMaterial({transparent:true,opacity,color:0x5ebcee,depthWrite:false}));
}
const ticks=[];
for(let i=0;i<144;i++){
  const a=i/144*Math.PI*2;
  for(const r of [2.4,i%12===0?2.61:2.46])ticks.push(Math.cos(a)*r,0,Math.sin(a)*r);
}
const tickGeometry=new T.BufferGeometry();
tickGeometry.setAttribute('position',new T.Float32BufferAttribute(ticks,3));
deck.add(new T.LineSegments(tickGeometry,new T.LineBasicMaterial({color:0x6da6cc,transparent:true,opacity:.65})));
const softShadow=flat(new T.PlaneGeometry(3,5.25),new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{strength:{value:1}},
  vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 v;uniform float strength;void main(){float a=1.-smoothstep(.06,1.,dot(v,v));gl_FragColor=vec4(.001,.009,.028,a*a*.94*strength);}'
}),.008);
// A small cutaway of the water surface appears at the landing site.
// All positions come from the scrub time, even when travelling backwards.
const spill=fallImpact(),path={};
const patch=flat(new T.PlaneGeometry(6.6,6.6),new T.ShaderMaterial({
  transparent:true,uniforms:{age:{value:0},fade:{value:1}},
  vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`
    varying vec2 p;
    uniform float age,fade;
    void main(){
      float r=length(p);
      float noise=.025*sin(p.y*18.-age*6.)+.023*sin(p.x*11.+p.y*4.+age*9.);
      float a=r+noise;
      float ring=max(0.,sin(23.*a-age*38.));
      float ripple=step(0.,age)*pow(ring,6.)*exp(-2.*abs(r-.4-age*2.));
      float foam=step(0.,age)*exp(-6.*abs(a-.35-age*2.7))*exp(-3.*abs(age));
      vec3 color=mix(vec3(.015,.092,.17),vec3(.06,.27,.39),.52+noise*5.);
      gl_FragColor=vec4(color+vec3(.58,.93,1.)*(ripple*.6+foam),
                        fade*(1.-smoothstep(1.7,3.2,a)));
    }`
}),.29);
patch.position.x=spill.x;patch.position.z=spill.z;
const spray=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
  new T.MeshBasicMaterial({color:0xb5f5ff}),120);
spray.frustumCulled=false;
scene.add(spray);
const drop=new T.Object3D();
function splash(age,fade){
  patch.visible=fade>0;
  patch.material.uniforms.age.value=age;
  patch.material.uniforms.fade.value=fade;
  spray.visible=age>0&&age<.84;
  if(!spray.visible)return;
  let n=0;
  for(let i=0;i<120;i++){
    const a=2.4*i,t=age-.1*(i%9)/9,speed=2.8+3.1*Math.sin(i*2.1)**2;
    const h=t*(speed-t*8.2);
    if(t<0||h<0)continue;
    const d=.32+t*(1.9+.9*Math.cos(i*.97));
    drop.position.set(spill.x+Math.sin(a)*d+t,h,spill.z+Math.cos(a)*d-t*.4);
    drop.scale.setScalar((.024+.036*(i%11)/11)*(1-t));
    drop.scale.y*=1+Math.abs(speed-t*16)*.26;
    drop.rotation.z=-Math.sin(a)*.5;
    drop.updateMatrix();spray.setMatrixAt(n++,drop.matrix);
  }
  spray.count=n;spray.instanceMatrix.needsUpdate=true;
}
const views={Hero:[4,2.32,-5.58,1.02,0],Chase:[-3.04,2.62,6.53,.92,0],Profile:[6.5,1.49,.18,1.01,0],Cockpit:[2.45,2.16,-1.83,1.48,-.22]};
const aim=new T.Vector3(),eye=new T.Vector3(),track=new T.Vector3(),delta=new T.Vector3();
let blending=false;
function view(name,snap=false){
  const [x,y,z,ty,tz]=views[name];
  aim.set(0,ty,tz);eye.set(x,y,z);
  blending=!(snap||reduced);
  if(!blending){camera.position.copy(eye).add(track);orbit.target.copy(aim).add(track);orbit.update();}
}
orbit.addEventListener('start',()=>{blending=false;});
view('Hero',true);
const clamp=T.MathUtils.clamp;
const smooth=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
async function start(){
  await prepare();
  const craft=[createRider(0),createRider(1),original(0),original(1)];
  // The cutaway is smaller than the deck. Clip the swimmer at its surface
  // so the legs cannot stick out underneath when viewed from the side.
  const waterline=new T.Plane(new T.Vector3(0,1,0),0),skins=new Map();
  for(const c of craft.slice(0,2))c.traverse(node=>{
    if(!node.isSkinnedMesh)return;
    const source=node.material;
    if(!skins.has(source)){
      const mat=source.clone();
      mat.clippingPlanes=[waterline];
      skins.set(source,mat);
    }
    node.material=skins.get(source);
  });
  const helpers=craft.slice(0,2).map(c=>{
    const helper=new T.SkeletonHelper(c);
    helper.material.depthTest=false;helper.material.depthWrite=false;helper.renderOrder=12;
    const colors=helper.geometry.getAttribute('color');
    for(let i=0;i<colors.count;i++)colors.setXYZ(i,1,1,i%2);
    return helper;
  });
  scene.add(...craft,...helpers);
  let team=0,tier='Near',useOriginal=false,showRig=false;
  let time=0,last=0,playing=!reduced,rider,dirty=true;
  const slider=$('input'),play=$('#play'),clip=$('#clip'),loop=$('#spill');
  let slow=false;
  function setSlow(value){
    slow=value;
    loop.setAttribute('aria-pressed',String(slow));
    if(slow){
      time=reduced?10.02:9.16;
      dirty=true;
      playback(!reduced);
    }
  }
  loop.onclick=()=>setSlow(!slow);
  if(location.hash==='#fall')setSlow(true);
  function select(){
    rider=craft[team+(useOriginal?2:0)];
    for(const c of craft)c.visible=c===rider;
    helpers.forEach((s,i)=>s.visible=!useOriginal&&i===team&&showRig);
    rider.userData.detail(tier!=='Far',{Near:0,Mid:25,Far:60}[tier]);
    let triangles=0,bones=0;
    rider.traverseVisible(node=>{
      if(node.isBone)bones++;
      if(node.isMesh&&node.name!=='Pump jet')triangles+=(node.geometry.index??node.geometry.attributes.position).count/3;
    });
    $('#tris').textContent=triangles.toLocaleString('en');
    $('#bones').textContent=bones;
    $('#skeleton').disabled=loop.disabled=useOriginal;
    if(useOriginal)setSlow(false);
    $('[data-tier="Mid"]').disabled=useOriginal;
    $('#skeleton').setAttribute('aria-pressed',String(!useOriginal&&showRig));
    $('#original').setAttribute('aria-pressed',String(useOriginal));
    $('h1').textContent=useOriginal?'SR-07':'SR-18';
    dirty=true;
  }
  for(const key of ['tier','team','view']){
    const list=document.querySelectorAll('[data-'+key+']');
    for(const b of list)b.onclick=()=>{
      for(const other of list)other.setAttribute('aria-pressed',String(other===b));
      const value=b.dataset[key];
      if(key==='view'){view(value);return;}
      if(key==='team')team=Number(value);
      if(key==='tier')tier=value;
      select();
    };
  }
  $('#skeleton').onclick=()=>{showRig=!showRig;select();};
  $('#original').onclick=()=>{
    if(tier==='Mid')$('[data-tier="Near"]').click();
    useOriginal=!useOriginal;select();
  };
  function playback(value){playing=value;play.textContent=value?'Ⅱ':'▶';}
  slider.oninput=()=>{playback(false);time=Number(slider.value);if(slow&&time<9.16)setSlow(false);dirty=true;};
  play.onclick=()=>playback(!playing);
  select();playback(playing);
  function paint(now){
    const dt=last?clamp((now-last)/1000,0,.1):0;last=now;
    if(!playing&&!dirty&&!blending&&!needsDraw){
      requestAnimationFrame(paint);
      return;
    }
    if(playing){
      time+=slow?dt*.5:dt;
      if(time>=12)time=time-12+(slow?9.16:0);
    }
    const t=time,boost=t>=3.7&&t<5.55;
    const speed=smooth(t,.55,2.2)*(1-smooth(t,8,9.5));
    const turn=Math.sin((t-1.6)*2.1)*smooth(t,1.6,2.1)*(1-smooth(t,4.55,5.4));
    const air=Math.max(0,1-((t-6.02)/.64)**2);
    const impact=Math.max(0,1-Math.abs(t-6.68)*6,1-Math.abs(t-8.28)*5);
    const falling=!useOriginal&&t>=9.6&&t<11.75;
    const rise=air*.98;
    const elapsed=t-9.6,wet=elapsed-spill.time;
    const label=falling?(elapsed<.18?'Release':wet<0?'Ejection':wet<.35?'Splash':'Recovery'):t<1.6?'Idle':t<3.7?'Carve':t<5.38?'Boost':t<6.65?'Jump':t<7.7?'Landing':t<8.7?'Impact':'Recover';
    if(clip.textContent!==label)clip.textContent=label;
    if(playing||dirty){
      const pose=rider.userData;
      if(falling){
        // A manual seek starts from the same pose as uninterrupted play.
        if(dirty){pose.fall(0);pose.animate(9.6,0,0,false,0,0,0,-1);}
        pose.fall(11.75-t);
      }else{
        pose.fall?.(0);
        pose.animate(t,speed,turn,boost,air,impact,0,dirty?-1:dt,false);
      }
      rider.position.y=rise+.07*speed;
      rider.rotation.set(.065*speed+air*(6.02-t)*.75-impact*.11,.07*turn,-.27*turn,'YXZ');
      slider.value=t;$('output').value=t.toFixed(2)+' s';
      dirty=false;
    }
    softShadow.material.uniforms.strength.value=1-.63*air;
    const eject=falling?smooth(elapsed,0,.26)*(1-smooth(elapsed,1.65,2.15)):0;
    const reset=smooth(elapsed,1.79,2.14)*(1-smooth(elapsed,2.15,2.38));
    waterline.constant=.025-reset*2.35;
    splash(wet,eject*smooth(wet,-.26,-.04));
    fallPosition(Math.max(0,elapsed),1,.7,0,path);
    const follow=eject*(.87+.13*smooth(elapsed,.5,.88));
    const centre=path.y+.34-.18*smooth(elapsed,.38,.84)+.56*smooth(wet,.09,.43);
    delta.set(follow*path.x,rise*.89+eject*(centre-aim.y),follow*path.z).sub(track);
    // Widen close-ups in flight so the reaching hands and the waterline
    // stay visible even when the viewer chose the controls camera.
    const zoom=1/(1+eject*(aim.y>1.3?.57:.09));
    if(camera.zoom!==zoom){camera.zoom=zoom;camera.updateProjectionMatrix();}
    camera.position.add(delta);orbit.target.add(delta);track.add(delta);
    if(blending){
      const f=1-Math.exp(-dt*9);
      camera.position.lerp(delta.copy(eye).add(track),f);
      orbit.target.lerp(delta.copy(aim).add(track),f);
      if(orbit.target.distanceTo(delta)<.001&&camera.position.distanceTo(delta.copy(eye).add(track))<.001)blending=false;
    }
    orbit.update();renderer.render(scene,camera);needsDraw=false;
    requestAnimationFrame(paint);
  }
  requestAnimationFrame(paint);
}
start().catch(e=>{console.error(e);$('#clip').textContent='Unable to load model';});
