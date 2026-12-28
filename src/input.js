import {gamepads,brakeLabel} from './pads.js';
import {clamp} from './sim.js';
import {t} from './i18n.js';
const balance=typeof __BALANCE__!=='undefined'&&__BALANCE__;

// A separate horizontal control keeps steering, tilt and boost independent.
// Only the finger that began the gesture can move or release the slider.
function tiltSlider(container,touch){
  const el=document.createElement('input');
  el.type='range';el.id='leanTouch';el.dir='ltr';el.min=-100;el.max=100;el.value=0;
  el.setAttribute('aria-label',t("Lean left or right","Inclinar a izquierda o derecha","Pencher à gauche ou à droite","Inclinar para a esquerda ou direita","Nach links oder rechts neigen","Наклон влево или вправо","向左或向右倾斜","左右に傾く","좌우로 기울이기","الميل يسارًا أو يمينًا"));
  container.append(el);
  let pointer=null;
  function set(value){
    el.value=Math.round(100*clamp(value,-1,1));
    touch.lean=Number(el.value)/100;
  }
  function move(e){
    if(pointer!==e.pointerId)return;
    const r=el.getBoundingClientRect();
    set((e.clientX-r.left-r.width/2)/Math.max(1,r.width*.34));
  }
  function reset(){
    pointer=null;set(0);
  }
  el.onpointerdown=e=>{
    e.preventDefault();
    if(pointer!==null)return;
    pointer=e.pointerId;el.setPointerCapture(pointer);move(e);
  };
  el.onpointermove=move;
  el.onpointerup=el.onlostpointercapture=el.onpointercancel=e=>{
    if(pointer===e.pointerId)reset();
  };
  el.oninput=()=>{touch.lean=Number(el.value)/100;};
  return reset;
}

export function createInputs($,onKey,unlock){
  const down=new Set(),pressed=new Set();
  const touch={x:0,z:0,lean:0,brake:false,jump:false,boost:false,item:false};
  const resetTilt=balance?tiltSlider($('touch'),touch):null;
  const stick=$('stick'),knob=stick.firstElementChild;
  const keys=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','Space','Enter','NumpadEnter','KeyE','KeyQ','Period','Slash','KeyP','KeyC','KeyR','KeyM','KeyF','Escape'];
  const buttons=[['leap','jump'],['boost','boost'],['itemTouch','item']];
  if(balance){
    keys.push('KeyV','KeyZ','KeyX','KeyJ','KeyK','KeyB','KeyN');
    const brake=document.createElement('button');
    brake.id='brakeTouch';brake.type='button';brake.textContent=brakeLabel;
    $('touch').append(brake);buttons.push([brake.id,'brake']);
  }
  addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||!keys.includes(e.code))return;
    if((e.code==='Enter'||e.code==='Space')&&e.target.matches('button:focus-visible')&&!$('home').hidden)return;
    if(e.code==='Escape'&&document.fullscreenElement&&!$('modal').open)return;
    e.preventDefault();if(e.repeat)return;
    unlock();down.add(e.code);pressed.add(e.code);onKey(e.code);
  });
  addEventListener('keyup',e=>down.delete(e.code));
  function clear(){resetTilt?.();down.clear();endStep();touch.x=touch.z=0;touch.jump=touch.boost=touch.item=touch.brake=false;knob.style.transform='none';}
  function joystick(e){
    const r=stick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,z=e.clientY-r.top-r.height/2;
    const rad=r.width*.34,d=Math.max(rad,Math.hypot(x,z));touch.x=x/d;touch.z=z/d;
    knob.style.transform='translate('+touch.x*rad+'px,'+touch.z*rad+'px)';
  }
  stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);joystick(e);};
  stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))joystick(e);};
  stick.onlostpointercapture=()=>{touch.x=touch.z=0;knob.style.transform='none';};
  for(const [id,key] of buttons){
    const el=$(id);el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);touch[key]=true;if(key==='jump')pressed.add('Space');if(key==='item')pressed.add('KeyQ');};
    el.onpointercancel=el.onlostpointercapture=()=>{touch[key]=false;};
  }
  const pads=gamepads($,onKey,unlock);
  function read(id,local,shared=false,helm=false){
    const a=down,p=pads.read(shared&&pads.read(1)?1:id),arrows=id||!local;
    const flag=(k)=>a.has(k)?1:0;
    let x=arrows?flag('ArrowRight')-flag('ArrowLeft'):0,z=arrows?flag('ArrowDown')-flag('ArrowUp'):0;
    if(!id){x+=flag('KeyD')-flag('KeyA')+touch.x;z+=flag('KeyS')-flag('KeyW')+touch.z;}
    const boost=id?a.has('ShiftRight')||a.has('Slash'):a.has('ShiftLeft')||a.has('KeyE')||(!local&&a.has('ShiftRight'))||touch.boost;
    const hit=k=>a.has(k)||pressed.has(k);
    const jump=id?hit('Enter')||hit('NumpadEnter'):hit('Space')||touch.jump||(!local&&hit('Enter'));
    // A connected but idle pad must not take throttle away from WASD,
    // the arrow keys or touch. Sticks alone only change the heading.
    const manualDrive=x!==0||z!==0;
    const bars=x,forward=-z;
    if(p){x+=p.x;z+=p.z;}
    const item=id?hit('Period'):hit('KeyQ')||touch.item||(shared&&hit('Period'));
    let lean=p?.lean||0;
    if(balance){
      if(!id)lean+=flag('KeyX')-flag('KeyZ')+touch.lean;
      if(id||shared)lean+=flag('KeyK')-flag('KeyJ');
    }
    const cmd={lean:clamp(lean,-1,1),item:!!item||!!p?.item,x:clamp(x,-1,1),z:clamp(z,-1,1),jump:!!jump||!!p?.jump,boost:!!boost||!!p?.boost};
    if(balance){
      if(!manualDrive||p?.throttle)cmd.throttle=p?.throttle;
      const brake=id?a.has('KeyN'):a.has('KeyB')||touch.brake||(shared&&a.has('KeyN'));
      cmd.brake=brake?1:p?.brake||0;
      if(helm){
        // Keep the original stick vector for a directional aerial dodge.
        // On keyboards and touch, up is the throttle and down brakes.
        const fallback=p&&p.throttle===undefined?-p.z:0;
        cmd.helmX=clamp(bars+(p?.helmX??p?.x??0),-1,1);
        cmd.throttle=clamp(Math.max(forward,p?.throttle||0,fallback),0,1);
        cmd.brake=clamp(Math.max(cmd.brake,-forward,-fallback),0,1);
      }
    }
    return cmd;
  }
  function endStep(){pressed.clear();if(balance)pads.endStep();}
  return {clear,read,driveHint:pads.driveHint,itemKey:pads.itemKey,poll:pads.poll,openPads:pads.open,endStep};
}
