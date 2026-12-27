// Alternate rider factory for the standalone SR-17 trial. It is never bundled
// with the production game. Geometry is shared within each team.
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Color,AnimationMixer,LoopOnce} from 'three';
import model from '../qa/racer.glb';

let teams,showcase;
export async function prepare(){
  const {scene,animations}=await new GLTFLoader().parseAsync(model.buffer,'');
  showcase=animations.find(clip=>clip.name==='Showcase');
  const coral=scene.clone();
  const palette=[
    [0x1451ff,0xff293a],[0x112481,0xa51538],[0x00dffa,0xff923a],
    [0xe9ff1a,0xffce14],[0x04bfdc,0xff923a]
  ].map(pair=>pair.map(value=>new Color(value)));
  const c=new Color();
  coral.traverse(node=>{
    if(!node.isMesh)return;
    const geometry=node.geometry=node.geometry.clone();
    const colors=geometry.getAttribute('color');
    if(!colors)return;
    for(let i=0;i<colors.count;i++){
      c.fromBufferAttribute(colors,i);
      for(const [from,to] of palette){
        if(Math.max(Math.abs(c.r-from.r),Math.abs(c.g-from.g),Math.abs(c.b-from.b))<.005){
          colors.setXYZ(i,to.r,to.g,to.b);break;
        }
      }
    }
  });
  teams=[scene,coral];
}

export function createRider(team,wing){
  const root=teams[team].clone();
  root.name='SR-17 '+(team?'coral':'blue')+(wing?' wing':' lead');
  const near=root.getObjectByName('Near'),far=root.getObjectByName('Far');
  const helmets=['Helmet','FarHelmet'].map(name=>root.getObjectByName(name));
  if(wing){
    for(const helmet of helmets){
      const shell=helmet.children.find(c=>c.name.endsWith('Shell'));
      shell.material=shell.material.clone();
      shell.material.vertexColors=false;
      shell.material.color.set(team?0xffb345:0x42ffef);
    }
  }
  const mixer=new AnimationMixer(root);
  const fall=mixer.clipAction(showcase);
  fall.setLoop(LoopOnce,1);
  fall.clampWhenFinished=true;
  let active=false;
  root.userData.fall=remaining=>{
    if(!(remaining>0)){
      if(active){fall.stop();active=false;}
      return false;
    }
    // The knockout lasts 2.15 s. Use only the ejection segment of the clip.
    if(!active){fall.reset().play();active=true;}
    mixer.setTime(3.8+Math.max(0,2.15-remaining));
    return remaining>.28;
  };
  root.userData.detail=on=>{near.visible=on;far.visible=!on;};
  root.userData.animate=(time,speed,turn,boost,air,impact)=>{
    const helmet=helmets[near.visible?0:1];
    helmet.rotation.set(.03*Math.sin(time*3)-.12*impact-.06*boost,.23*turn,.06*turn);
  };
  return root;
}
