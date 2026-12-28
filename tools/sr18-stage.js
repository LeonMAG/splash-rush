import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {createRider,prepare} from './sr18-runtime.js';
import {createRider as original} from '../src/riders.js';

const $=s=>document.querySelector(s);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const renderer=new T.WebGLRenderer({canvas:$('canvas'),antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));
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
  const slider=$('input'),play=$('#play'),clip=$('#clip');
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
    $('#skeleton').disabled=useOriginal;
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
  slider.oninput=()=>{playback(false);time=Number(slider.value);dirty=true;};
  play.onclick=()=>playback(!playing);
  select();playback(playing);
  function paint(now){
    const dt=last?clamp((now-last)/1000,0,.1):0;last=now;
    if(!playing&&!dirty&&!blending&&!needsDraw){
      requestAnimationFrame(paint);
      return;
    }
    if(playing)time=(time+dt)%12;
    const t=time,boost=t>=3.7&&t<5.55;
    const speed=smooth(t,.55,2.2)*(1-smooth(t,8,9.5));
    const turn=Math.sin((t-1.6)*2.1)*smooth(t,1.6,2.1)*(1-smooth(t,4.55,5.4));
    const air=Math.max(0,1-((t-6.02)/.64)**2);
    const impact=Math.max(0,1-Math.abs(t-6.68)*6,1-Math.abs(t-8.28)*5);
    const falling=!useOriginal&&t>=9.6&&t<11.75;
    const rise=air*.98;
    const label=falling?'Ejection':t<1.6?'Idle':t<3.7?'Carve':t<5.38?'Boost':t<6.65?'Jump':t<7.7?'Landing':t<8.7?'Impact':'Recover';
    if(clip.textContent!==label)clip.textContent=label;
    if(playing||dirty){
      const pose=rider.userData;
      if(!pose.fall?.(falling?11.75-t:0)&&!falling)pose.animate(t,speed,turn,boost,air,impact,0,dirty?-1:dt,false);
      rider.position.y=rise+.07*speed;
      rider.rotation.set(.065*speed+air*(6.02-t)*.75-impact*.11,.07*turn,-.27*turn,'YXZ');
      slider.value=t;$('output').value=t.toFixed(2)+' s';
      dirty=false;
    }
    softShadow.material.uniforms.strength.value=1-.63*air;
    const eject=falling?smooth(t,9.79,10.86)*(1-smooth(t,11.43,11.75)):0;
    delta.set(eject*1.12,rise*.89+eject*.15,eject*.35).sub(track);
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
