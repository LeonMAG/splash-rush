import {gamepads,brakeLabel} from './pads.js';
import {clamp} from './sim.js';
import {t} from './i18n.js';
const balance=typeof __BALANCE__!=='undefined'&&__BALANCE__;

// Keep the right thumb independent of steering, boost and jump. Normalize
// against each radius of the oval before limiting travel to the unit disc.
function balanceStick(container,touch){
  const el=document.createElement('div');
  el.id='leanTouch';el.dir='ltr';el.setAttribute('role','group');
  el.setAttribute('aria-label',t('Lean in any direction','Inclinar en cualquier dirección',
    'Pencher dans toutes les directions','Inclinar em qualquer direção','In jede Richtung neigen',
    'Наклон в любую сторону','向任意方向倾斜','好きな方向に傾く','모든 방향으로 기울이기','الميل في أي اتجاه'));
  el.innerHTML='<i aria-hidden="true"></i>';
  const knob=el.firstElementChild;
  container.append(el);
  let pointer=null;
  function move(e){
    if(pointer!==e.pointerId)return;
    const r=el.getBoundingClientRect();
    const rx=Math.max(1,r.width*.34),ry=Math.max(1,r.height*.3);
    const x=(e.clientX-r.left-r.width/2)/rx,y=(e.clientY-r.top-r.height/2)/ry;
    const scale=Math.max(1,Math.hypot(x,y));
    touch.lean=x/scale;touch.trim=-y/scale;
    knob.style.transform='translate('+touch.lean*rx+'px,'+(-touch.trim*ry)+'px)';
  }
  function reset(){
    pointer=null;touch.lean=touch.trim=0;knob.style.transform='none';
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
  return reset;
}

export function createInputs($,onKey,unlock,controller='auto'){
  const down=new Set(),pressed=new Set();
  const touch={x:0,z:0,lean:0,trim:0,brake:false,jump:false,boost:false,item:false};
  const resetTilt=balance?balanceStick($('touch'),touch):null;
  const stick=$('stick'),knob=stick.firstElementChild;
  const keys=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','Space','Enter','NumpadEnter','KeyE','KeyQ','Period','Slash','KeyP','KeyC','KeyR','KeyM','KeyF','Escape'];
  const buttons=[['leap','jump'],['boost','boost'],['itemTouch','item']];
  if(balance){
    keys.push('KeyV','KeyZ','KeyX','KeyT','KeyG','KeyI','KeyJ','KeyK','KeyL','KeyU','KeyH','KeyB','KeyN');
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
  const pads=gamepads($,onKey,unlock,controller);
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
    const cmd={lean:0,item:!!item||!!p?.item,x:clamp(x,-1,1),z:clamp(z,-1,1),jump:!!jump||!!p?.jump,boost:!!boost||!!p?.boost};
    if(balance){
      let lean=p?.lean||0,trim=p?.trim??0;
      if(!id){
        lean+=flag('KeyX')-flag('KeyZ')+touch.lean;
        trim+=flag('KeyT')-flag('KeyG')+touch.trim;
      }
      // J/K belong to player two in shared play. A solo rider can use
      // IJKL as a single right-hand cross while steering with WASD.
      if(id||shared){
        lean+=flag('KeyK')-flag('KeyJ');
        trim+=flag('KeyU')-flag('KeyH');
      }else if(!local){
        lean+=flag('KeyL')-flag('KeyJ');
        trim+=flag('KeyI')-flag('KeyK');
      }
      const scale=Math.max(1,Math.hypot(lean,trim));
      cmd.lean=lean/scale;cmd.trim=trim/scale;
      if(!manualDrive||p?.throttle)cmd.throttle=p?.throttle;
      const brake=id?a.has('KeyN'):a.has('KeyB')||touch.brake||(shared&&a.has('KeyN'));
      cmd.brake=brake?1:p?.brake||0;
      // Map steering shares directions with the keyboard. Only an explicit
      // reverse-capable controller brake should back up a shared-screen rider.
      if(!helm&&p?.controllerBrake&&!brake)cmd.controllerBrake=true;
      if(helm){
        // A rider can steer, lean and throttle on the same step.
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
  return {clear,read,layout:pads.layout,hasStickClick:pads.hasStickClick,setController:pads.setController,driveHint:pads.driveHint,itemKey:pads.itemKey,leanKey:pads.leanKey,poll:pads.poll,openPads:pads.open,endStep};
}
