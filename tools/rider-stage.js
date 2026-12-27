import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createRider} from '../src/riders.js';

const $=s=>document.querySelector(s);
const renderer=new T.WebGLRenderer({canvas:$('canvas'),antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.toneMapping=T.ACESFilmicToneMapping;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.05,110);
const controls=new OrbitControls(camera,renderer.domElement);
controls.minDistance=1;controls.maxDistance=15;controls.maxPolarAngle=Math.PI*.505;
const tracking=new T.Vector3();
function reset(){
  tracking.set(0,0,0);
  camera.position.set(5.1,2.85,-6.5);
  controls.target.set(0,1.05,0);
  controls.update();
}
function resize(){
  camera.aspect=innerWidth/innerHeight;
  camera.fov=Math.max(36,Math.min(96,2*Math.atan(.31/camera.aspect)*180/Math.PI));
  camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight,false);
}
reset();resize();addEventListener('resize',resize);$('#reset').onclick=reset;
scene.background=new T.Color(0x09234c);
scene.fog=new T.FogExp2(0x09234c,.064);
const pmrem=new T.PMREMGenerator(renderer);
scene.environment=pmrem.fromScene(new RoomEnvironment(),.04).texture;
scene.environmentIntensity=.65;
scene.add(new T.HemisphereLight(0xddfaff,0x356aa3,1.35));
for(const [color,x,y,z,intensity] of [[0xffeed9,4,7,-4,2.6],[0x65ddff,-3,3,4,3.8]]){
  const light=new T.DirectionalLight(color,intensity);
  light.position.set(x,y,z);scene.add(light);
}
const grid=new T.GridHelper(80,160,0x309ec2,0x135882);
grid.position.y=-.34;scene.add(grid);
const ring=new T.Mesh(new T.RingGeometry(2.42,2.44,128),new T.MeshBasicMaterial({color:0x50f7ed}));
ring.rotation.x=-Math.PI/2;ring.position.y=-.33;scene.add(ring);
const bytes=Uint8Array.from(atob($('#model').textContent),c=>c.charCodeAt(0));
new GLTFLoader().parse(bytes.buffer,'',({scene:model,animations})=>{
  const original=createRider(0),mixer=new T.AnimationMixer(model);
  const clip=animations.find(c=>c.name==='Showcase')||animations[0];
  const action=mixer.clipAction(clip);
  action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play();
  scene.add(original,model);
  const modes={Current:original,Near:model.getObjectByName('Near'),Far:model.getObjectByName('Far')};
  const slider=$('input'),run=$('#run'),buttons=document.querySelectorAll('[data-mode]');
  slider.max=clip.duration;
  let mode='Near',playing=false,time=0,last=0;
  function select(key){
    mode=key;
    for(const [name,node] of Object.entries(modes))node.visible=name===key;
    for(const b of buttons)b.setAttribute('aria-pressed',String(key===b.dataset.mode));
  }
  for(const b of buttons)b.onclick=()=>select(b.dataset.mode);
  select(mode);
  function play(value){playing=value;run.textContent=value?'Pause':'Play';}
  run.onclick=()=>play(!playing);
  slider.oninput=()=>{play(false);time=Number(slider.value);};
  const next=new T.Vector3(),offset=new T.Vector3();
  function render(now){
    if(playing)time=(time+Math.min(.1,(now-last)/1000))%clip.duration;
    last=now;slider.value=time;$('output').value=time.toFixed(2)+' s';
    action.paused=false;mixer.setTime(time);
    if(original.visible)original.userData.animate(time,.45,Math.sin(time*2)*.4);
    // Offset the orbit pivot by the motion so the helmet stays in shot.
    // Preserve the reviewer's chosen orbit, zoom and pan when scrubbing.
    if(original.visible)next.set(0,0,0);
    else {
      const prefix=mode==='Far'?'Far':'';
      const lift=model.getObjectByName(prefix+'Craft').position.y;
      const fall=T.MathUtils.smoothstep(time,3.8,5.25);
      next.set(1.05*fall,lift*.88-.33*fall,.35*fall);
    }
    offset.subVectors(next,tracking);
    camera.position.add(offset);controls.target.add(offset);tracking.copy(next);
    renderer.render(scene,camera);
    const {triangles,calls}=renderer.info.render;
    $('#stats').textContent=(triangles-ring.geometry.index.count/3).toLocaleString('en')+' triangles · '+(calls-2)+' draws';
    requestAnimationFrame(render);
  }
  render(0);
},error=>{$('#stats').textContent=error.message;});
