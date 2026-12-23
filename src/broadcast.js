import {Vector3,Quaternion} from 'three';
import {swellY} from './swell.js';

const clamp=x=>Math.max(0,Math.min(1,x));
const ease=t=>t*t*(3-2*t);
export const START_CUT=1.28;
export const CAMERA_READY=2.23;
export const opener=(m,reduce)=>m.open&&!reduce&&m.phase==='count'&&m.round===0&&m.time<CAMERA_READY;
const target=new Vector3(),hero=new Vector3(),dest=new Vector3(),orientation=new Quaternion();
// This shot is purely presentational. The follow rig still runs underneath
// and is at its exact normal pose before the last countdown beep expires.
export function preRace(camera,m,wide,reduce){
  if(!opener(m,reduce))return;
  const p=m.ps[0],x=p.x,z=p.z,y=swellY(x,z,m.time,m.wave,m.map);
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
  let lastMatch=null,lastCut='';
  return (m,reduce,name,place,weather)=>{
    const start=opener(m,reduce),card=start&&m.time<START_CUT+.02;
    if(m!==lastMatch){
      lastMatch=m;lastCut='';
      $('eventName').textContent=name;
      $('eventPlace').textContent=place;
      $('eventWeather').textContent=weather;
      if(start)sound.event('walkout');
    }
    const cut=start?m.time-START_CUT:m.open&&m.mode===1&&!reduce&&m.phase==='point'?2-m.timer:9;
    const kind=(start?'grid':'goal')+m.round;
    const active=Math.abs(cut)<.178;
    if(active&&kind!==lastCut){sound.event('wipe');lastCut=kind;}
    wipe.hidden=!active;
    if(active)wipe.style.transform='translate3d('+(cut/.178*111)+'%,0,0) skewX(-17deg)';
    openerNode.hidden=!card;
    hud.classList.toggle('onGrid',card);
    if(card){
      const f=1-ease(clamp(m.time/.32));
      $('gridTitle').style.transform='translate3d('+(-f*13)+'%,0,0)';
      $('gridTitle').style.opacity=String(1-f*.78);
      $('gridBar').style.transform='scaleX('+clamp(m.time/START_CUT)+')';
    }
  };
}
