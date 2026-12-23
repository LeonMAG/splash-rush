import {gamepads} from './pads.js';
import {clamp} from './sim.js';
export function createInputs($,onKey,unlock){
  const down=new Set(),pressed=new Set();
  const touch={x:0,z:0,jump:false,boost:false,item:false};
  const stick=$('stick'),knob=stick.firstElementChild;
  const keys=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','Space','Enter','NumpadEnter','KeyE','KeyQ','Period','Slash','KeyP','KeyC','KeyR','KeyM','KeyF','Escape'];
  addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||!keys.includes(e.code))return;
    if((e.code==='Enter'||e.code==='Space')&&e.target.matches('button:focus-visible')&&!$('home').hidden)return;
    if(e.code==='Escape'&&document.fullscreenElement&&!$('modal').open)return;
    e.preventDefault();if(e.repeat)return;
    unlock();down.add(e.code);pressed.add(e.code);onKey(e.code);
  });
  addEventListener('keyup',e=>down.delete(e.code));
  function clear(){down.clear();pressed.clear();touch.x=touch.z=0;touch.jump=touch.boost=touch.item=false;knob.style.transform='none';}
  function joystick(e){
    const r=stick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,z=e.clientY-r.top-r.height/2;
    const rad=r.width*.34,d=Math.max(rad,Math.hypot(x,z));touch.x=x/d;touch.z=z/d;
    knob.style.transform='translate('+touch.x*rad+'px,'+touch.z*rad+'px)';
  }
  stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);joystick(e);};
  stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))joystick(e);};
  stick.onlostpointercapture=()=>{touch.x=touch.z=0;knob.style.transform='none';};
  for(const [id,key] of [['leap','jump'],['boost','boost'],['itemTouch','item']]){
    const el=$(id);el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);touch[key]=true;if(key==='jump')pressed.add('Space');if(key==='item')pressed.add('KeyQ');};
    el.onlostpointercapture=()=>{touch[key]=false;};
  }
  const pads=gamepads($,onKey,unlock);
  function read(id,local,shared=false){
    const a=down,p=pads.read(shared&&pads.read(1)?1:id),arrows=id||!local;
    const flag=(k)=>a.has(k)?1:0;
    let x=arrows?flag('ArrowRight')-flag('ArrowLeft'):0,z=arrows?flag('ArrowDown')-flag('ArrowUp'):0;
    if(!id){x+=flag('KeyD')-flag('KeyA')+touch.x;z+=flag('KeyS')-flag('KeyW')+touch.z;}
    const boost=id?a.has('ShiftRight')||a.has('Slash'):a.has('ShiftLeft')||a.has('KeyE')||(!local&&a.has('ShiftRight'))||touch.boost;
    const hit=k=>a.has(k)||pressed.has(k);
    const jump=id?hit('Enter')||hit('NumpadEnter'):hit('Space')||touch.jump||(!local&&hit('Enter'));
    if(p){x+=p.x;z+=p.z;}
    const item=id?hit('Period'):hit('KeyQ')||touch.item||(shared&&hit('Period'));
    return {item:!!item||!!p?.item,x:clamp(x,-1,1),z:clamp(z,-1,1),jump:!!jump||!!p?.jump,boost:!!boost||!!p?.boost};
  }
  return {clear,read,itemKey:pads.itemKey,poll:pads.poll,openPads:pads.open,endStep:()=>pressed.clear()};
}
