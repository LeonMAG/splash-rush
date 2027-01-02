import * as T from 'three';
import {impact,flip,change,exit,duration,goalSequence} from './goal-sequence.js';
import {draft,fallTime,plateWidth,plateHeight,thickness,corner} from './goal-basin.js';
import {createSurface} from './goal-surface.js';

const {PI,sin,cos,min,max,pow}=Math;
const unit=v=>max(0,min(1,v));
const ease=v=>{v=unit(v);return v*v*(3-2*v);};
const tau=2*PI;
const ink='#041333',ice='#a5fbff',acid='#edff17';
function ellipse(c,x,y,rx,ry,color,angle=0){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,angle,0,tau);c.fill();
}

function gradient(c,y,h,colors){
  const g=c.createLinearGradient(0,y,0,y+h);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
}

function paintFace(c,g,labels,reduced){
  const t=g.time;
  function box(x,y,w,h,r,color){
    c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  }
  function text(str,x,y,size,color,width,race=true){
    c.font=race?`italic 900 ${size}px Race,Archivo,sans-serif`:`900 ${size}px Archivo,sans-serif`;
    c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;
    c.fillText(str,x,y,width);
  }
  box(-347,-141,694,285,34,ink);
  box(-344,-144,688,285,32,gradient(c,-144,285,['#ffffff','#86f7ff','#238cbe','#a8f4ff']));
  box(-337,-136,674,270,27,ink);
  for(let i=0;i<2;i++){
    const x=i?160:-160,active=i===g.side;
    const colors=i?['#ff715c','#f82354','#a20846']:['#29baff','#1064f6','#092aaf'];
    box(x-145,-119,290,236,16,gradient(c,-119,236,colors));
    box(x-133,-110,266,3,1,'#ffffff75');
    const changed=t>=change,delta=t-change;
    const fold=active&&!reduced?ease((t-flip)/.20)-ease(delta/.22):0;
    const pop=active&&!reduced&&changed?.22*sin(14*delta)*Math.exp(-delta*4):0;
    c.save();c.translate(x,-16);c.scale(1+pop,1-fold+pop);
    const n=(changed?g.after:g.before)[i];
    text(n,0,8,186,'#00144988',236);
    text(n,0,0,186,active&&changed?acid:'white',236);
    c.restore();
    box(x-145,-23,290,4,0,'#000b3540');
    for(const edge of [-145,134]){
      box(x+edge,-34,11,26,3,ink);
      box(x+edge+2,-30,7,18,2,gradient(c,-30,18,[ice,'#147196','#043160']));
    }
    box(x-145,70,290,47,[0,0,16,16],'#010e3ba8');
    text(labels[i].toUpperCase(),x,94,26,'white',246,false);
    if(active&&changed){
      box(x-89,127,178,6,3,acid);
      if(!reduced&&delta<.44){
        c.save();c.globalAlpha=.6*(1-ease(delta/.44));
        box(x-145,-119,290,236,16,'#ffffffaa');c.restore();
      }
    }
  }
  for(const y of [-38,-4])ellipse(c,0,y,7,7,ice);
  if(t>=change){
    const f=reduced?1:1-pow(1-unit((t-change)/.22),3);
    c.save();c.translate(0,-195);c.scale(f,f);c.rotate(-.048);
    c.font='italic 900 91px Race,Archivo,sans-serif';
    const span=min(245,c.measureText(labels[2].toUpperCase()).width*.5);
    for(const side of [-1,1]){
      c.save();c.scale(side,1);c.translate(span,0);
      for(let j=-1;j<=1;j++){
        c.save();c.rotate(j*.27);
        box(18,-4,j?40:76,8,4,j?'white':acid);c.restore();
      }
      c.restore();
    }
    text(labels[2].toUpperCase(),0,7,91,ink,490);
    text(labels[2].toUpperCase(),0,0,91,acid,490);
    c.restore();
  }
}

function createStage(canvas,labels){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(18,1,.1,80);
  const sun=new T.DirectionalLight(0xfff3dd,2.1);
  sun.position.set(-.44,.58,.82);
  scene.add(sun,new T.HemisphereLight(0xe5ffff,0x3586ca,1.58));
  const board=new T.Group();
  scene.add(board);
  const x=plateWidth/2-.055,y=plateHeight/2-.055,r=corner-.055;
  const outline=new T.Shape();
  outline.moveTo(x-r,y);
  outline.lineTo(-x+r,y);outline.quadraticCurveTo(-x,y,-x,y-r);
  outline.lineTo(-x,-y+r);outline.quadraticCurveTo(-x,-y,-x+r,-y);
  outline.lineTo(x-r,-y);outline.quadraticCurveTo(x,-y,x,-y+r);
  outline.lineTo(x,y-r);outline.quadraticCurveTo(x,y,x-r,y);
  function casing(depth,z,color,bevel,scale=1){
    const geometry=new T.ExtrudeGeometry(outline,{depth:depth-2*bevel,bevelSize:bevel,bevelThickness:bevel,bevelSegments:4});
    geometry.center();
    const part=new T.Mesh(geometry,new T.MeshPhongMaterial({color,specular:0xcdffff,shininess:26}));
    part.position.z=z;part.scale.set(scale,scale,1);
    board.add(part);
  }
  casing(thickness,0,0x0a2445,.055);
  casing(.14,thickness/2-.078,0x77edff,.046,1.008);
  casing(.16,-thickness/2+.1,0x3889b5,.05,1.006);
  const vent=new T.BoxGeometry(.115,.48,.024);
  const metal=new T.MeshPhongMaterial({color:0x4b94bd,shininess:14});
  for(const side of [-1,1])for(let i=0;i<6;i++){
    const fin=new T.Mesh(vent,metal);
    fin.position.set(side*(1.94+i*.19),plateHeight/2,.01);
    fin.rotation.x=Math.PI/2;
    board.add(fin);
  }

  const panel=document.createElement('canvas');
  panel.width=1050;panel.height=750;
  const c=panel.getContext('2d'),texture=new T.CanvasTexture(panel);
  texture.colorSpace=T.SRGBColorSpace;
  texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;
  const face=new T.Mesh(new T.PlaneGeometry(7,5),new T.MeshBasicMaterial({map:texture,transparent:true}));
  face.position.set(0,1,thickness/2+.006);
  board.add(face);
  const still=new T.Color(0x063976);
  let surface,previous,ready=false;
  function prepare(reduced){
    if(ready)return;
    // Compilation alone defers the first texture uploads and driver work to the goal.
    draw({time:impact,before:[0,0],side:0},reduced);
    ready=true;
  }
  function reset(){
    previous=null;
    surface?.reset();
  }
  function draw(g,reduced){
    const scale=min(devicePixelRatio,1440/max(innerWidth,innerHeight));
    const w=Math.round(innerWidth*scale),h=Math.round(innerHeight*scale);
    if(canvas.width!==w||canvas.height!==h)renderer.setSize(w,h,false);
    const t=g.time,age=t-impact,fall=unit(1+age/fallTime);
    const viewport=max(7.5,9.85*h/w);
    camera.aspect=w/h;
    camera.position.z=viewport/(2*Math.tan(camera.fov*PI/360));
    if(!reduced&&age>=0&&age<.29)camera.position.z*=.91+.09*ease(age/.29);
    camera.updateProjectionMatrix();
    board.visible=fall>0;
    const bob=Math.exp(-max(0,age)*3.2);
    const depth=thickness/2-(reduced ? .24 : draft(max(age,-fallTime)));
    const lift=(viewport/2+2.55)*(1-ease(fall/.69))*(1-depth/camera.position.z);
    const tilt=1-ease((fall-.42)/.58);
    board.position.set(0,reduced?0:lift,depth);
    board.rotation.set(reduced?0:age<0 ? .93*tilt:.15*sin(age*12)*bob+.045*sin(age*3),
      reduced?0:age<0?-.51*tilt:.061*sin(age*10)*bob+.023*sin(age*4),reduced?0:-.106*tilt);
    scene.background=reduced?still:null;
    canvas.style.opacity=String((reduced?ease(t/.45):1)*(1-ease((t-exit)/(duration-exit))));
    if(surface)surface.visible=!reduced;
    if(!reduced){
      surface??=createSurface(scene);
      surface.draw(viewport*camera.aspect,viewport,t,age,board);
    }
    if(board.visible){
      const key=t<flip?'old':t>change+.9?'new':t;
      if(previous!==key){
        c.clearRect(0,0,panel.width,panel.height);
        c.save();c.scale(1.5,1.5);c.translate(350,350);
        paintFace(c,g,labels,reduced);
        c.restore();
        texture.needsUpdate=true;
        previous=key;
      }
    }
    renderer.render(scene,camera);
  }
  return {draw,reset,prepare};
}

export function createGoalWave(canvas,sound,labels){
  const seq=goalSequence();
  let stage;
  return {
    reset(){canvas.hidden=true;seq.reset();},
    prepare(reduced){
      stage??=createStage(canvas,labels);
      stage.prepare(reduced);
    },
    start(m){seq.start(m);stage?.reset();},
    get score(){return seq.score;},
    update(m,dt,reduce){
      const g=seq.tick(m,dt,sound);
      if(!g){
        if(!canvas.hidden)canvas.hidden=true;
        return null;
      }
      stage??=createStage(canvas,labels);
      if(canvas.hidden)canvas.hidden=false;
      stage.draw(g,reduce);
      return g;
    }
  };
}
