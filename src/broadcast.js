import {Vector3,Quaternion} from 'three';
import {swellY} from './swell.js';

const clamp=x=>Math.max(0,Math.min(1,x));
const ease=t=>t*t*(3-2*t);
export const START_CUT=1.28;
export const CAMERA_READY=2.23;
export const opener=(m,reduce)=>(m.open||m.mode===1)&&!reduce&&m.phase==='count'&&m.round===0&&m.time<CAMERA_READY;
export const establishing=3.25,victoryLap=3.8;

// Display poses only. A skipped shot must not advance a storm, change the
// random stream or move the winner before the next match.
export function featurePose(m,scene){
  if(scene.opening)return Object.assign(Object.create(m),{time:scene.time-establishing});
  const t=scene.time,u=t/victoryLap,side=m.winner?1:-1;
  const ps=m.ps.slice(),angle=side*(.88-1.6*u);
  const x=side*5*(Math.cos(angle)-1),z=5*Math.sin(angle);
  ps[m.winner]={...ps[m.winner],x,z,y:0,angle:side<0?Math.PI+angle:-angle,
    vx:8*Math.sin(angle)/victoryLap,vz:-side*8*Math.cos(angle)/victoryLap,
    out:0,tumble:0,flip:0,bank:side*.16,pitch:.055,turn:side*.45,boost:false,impact:0};
  return Object.assign(Object.create(m),{ps,time:m.time+t});
}

export function featureCamera(camera,m,scene){
  const portrait=clamp(1.45-camera.aspect);
  if(scene.opening){
    const u=scene.time/establishing,a=-.52+.78*u;
    const distance=m.halfZ*(.84+.37*portrait-.29*u);
    camera.position.set(distance*Math.sin(a),m.halfZ*(.44-.23*u),distance*Math.cos(a));
    camera.lookAt(0,1.2,-m.halfZ*(.1+.4*u));
    camera.fov=52+9*portrait-5*u;
  }else{
    const hero=m.ps[m.winner],u=scene.time/victoryLap;
    const angle=(m.winner?Math.PI:0)+.78-1.56*u;
    const d=6.9+5.6*portrait+3.1*(1-u);
    const y=m.open?swellY(hero.x,hero.z,m.time,m.wave,m.map):0;
    camera.position.set(hero.x+Math.sin(angle)*d,y+2.35+2.3*(1-u),hero.z+Math.cos(angle)*d);
    camera.lookAt(hero.x,y+.7,hero.z);
    camera.fov=43+8*portrait;
  }
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
}
const target=new Vector3(),hero=new Vector3(),dest=new Vector3(),orientation=new Quaternion();
// This shot is purely presentational. The follow rig still runs underneath
// and is at its exact normal pose before the last countdown beep expires.
export function preRace(camera,m,wide,reduce){
  if(!opener(m,reduce))return;
  const p=m.ps[0],x=p.x,z=p.z,y=m.open?swellY(x,z,m.time,m.wave,m.map):0;
  const t=m.time,portrait=clamp((1.69-camera.aspect)*.84);
  if(t<START_CUT){
    const u=t/START_CUT,angle=-.81+.47*u;
    const distance=4.96+.58*u+4.25*portrait+Math.max(0,3.8/camera.aspect-8.3);
    const c=Math.cos(angle),s=Math.sin(angle);
    const shift=(.76-.38*u)*(1-portrait);
    camera.position.set(x+distance*c,y+1.00+u*.58+portrait*.36,z+distance*s);
    camera.fov=39.8+portrait*11-u*1.35;
    camera.lookAt(x-s*shift,y+1.06+u*.03-portrait*.09,z+c*shift);
    camera.rotateZ(-.037+u*.049);
  }else if(!wide&&!m.local){
    const u=ease(clamp((t-START_CUT)/(CAMERA_READY-START_CUT)));
    hero.set(x-1.83,y+2.83,z+6.04+portrait*3.1);
    target.set(x,y+1.14,z-1.36);
    orientation.copy(camera.quaternion);
    camera.position.lerp(hero,1-u);
    // Blend in camera space. Re-evaluating the target after interpolating
    // both endpoints would reframe the rider midway through the pull-back.
    dest.copy(camera.position);
    camera.position.copy(hero);camera.lookAt(target);
    camera.quaternion.slerp(orientation,u);
    camera.position.copy(dest);
    camera.fov=48+portrait*8+(camera.fov-48-portrait*8)*u;
  }
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
}

// A shared clock keeps the wipe, the shot boundary and the sound together
// even when frames are dropped or the match is paused during a cut.
export function makeBroadcast($,sound){
  const openerNode=$('opener'),wipe=$('wipe'),hud=$('hud');
  let lastMatch=null,lastCut='',flyover=false;
  return (m,reduce,name,place,weather,feature)=>{
    const start=opener(m,reduce),card=feature?.opening||start&&m.time<START_CUT+.02;
    if(m!==lastMatch){
      lastMatch=m;lastCut='';flyover=false;
      $('eventName').textContent=name;
      $('eventPlace').textContent=place;
      $('eventWeather').textContent=weather;
      if(start)sound.event('walkout');
    }
    if(feature?.opening)flyover=feature.time>establishing-.178;
    const arriving=flyover&&start&&m.time<.178;
    const cut=feature?.opening?feature.time-establishing:arriving?m.time:start?m.time-START_CUT:9;
    const kind=feature?.opening||arriving?'flyover':'grid';
    const active=Math.abs(cut)<.178;
    if(active&&kind!==lastCut){sound.event('wipe');lastCut=kind;}
    wipe.hidden=!active;
    if(active)wipe.style.transform='translate3d('+(cut/.178*111)+'%,0,0) skewX(-17deg)';
    openerNode.hidden=!card;
    hud.classList.toggle('onGrid',card);
    if(card){
      const f=1-ease(clamp((feature?.time??m.time)/.32));
      $('gridTitle').style.transform='translate3d('+(-f*13)+'%,0,0)';
      $('gridTitle').style.opacity=String(1-f*.78);
      $('gridBar').style.transform='scaleX('+clamp(feature?feature.time/establishing:m.time/START_CUT)+')';
    }
  };
}
