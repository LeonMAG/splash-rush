// The browser reports logical controls, not the USB or Bluetooth transport.
const labels={left:'Izquierda',right:'Derecha',up:'Arriba',down:'Abajo',jump:'Salto / aceptar',boost:'Turbo',item:'Objeto',pause:'Pausa',back:'Volver',camera:'Cámara'};
const names={standard:'Estándar web',xbox:'Xbox / XInput',ps:'PlayStation',ns:'Switch',raw:'Genérico / DirectInput'};
const key=p=>'splash.pad.1.'+JSON.stringify([p.id,p.mapping,p.axes.length,p.buttons.length]);
const button=(p,i)=>Number(!!p.buttons[i]?.pressed||p.buttons[i]?.value>.45);
const axis=(p,i)=>Number.isFinite(p.axes[i])?p.axes[i]:0;
export function preset(p){
  const standard=p.mapping==='standard',id=p.id||'';
  const type=standard?'standard':/dualshock|dualsense|wireless controller|054c|playstation/i.test(id)?'ps':
    /pro controller|switch|joy-con|057e/i.test(id)?'ns':/xinput|xbox|045e/i.test(id)?'xbox':'raw';
  const sony=type==='ps',ns=type==='ns';
  const map={left:['-0'],right:['+0'],up:['-1'],down:['+1'],
    jump:[sony?'b1':'b0'],back:[sony?'b2':'b1'],pause:[p.buttons.length>9?'b9':'b7'],
    boost:p.buttons.length>9?['b7','b5',sony?'b0':'b2']:['b5','b2'],item:['b4'],camera:['b3']};
  const hat=!standard&&p.axes.length>=10&&Math.abs(axis(p,9))>1;
  if(hat||(!standard&&p.axes.length>=10&&p.buttons.length<16)){
    for(const [i,k] of ['up','right','down','left'].entries())map[k].push('h9/'+i*2);
  }else if(p.buttons.length>=16){
    for(const [i,k] of ['up','down','left','right'].entries())map[k].push('b'+(12+i));
  }else if(!standard&&p.axes.length===8&&p.buttons.length<=12&&!ns){
    map.left.push('-6');map.right.push('+6');map.up.push('-7');map.down.push('+7');
  }
  if(!standard&&p.buttons.length<=2){map.boost=['b1'];map.back=[];}
  // Some raw drivers report RT as a signed axis, held at -1 when released.
  if(!standard&&axis(p,5)<-.9&&(type==='xbox'||sony||p.axes.length===8))map.boost.push('+5/-1');
  return {type,map};
}
function strength(p,s){
  if(typeof s!=='string')return 0;
  if(s[0]==='b')return button(p,+s.slice(1));
  if(s[0]==='h'){
    const [i,d]=s.slice(1).split('/').map(Number),v=axis(p,i);
    if(Math.abs(v)>1.01)return 0;
    const a=Math.round((v+1)*3.5);
    return Number([0,1,7].includes((a-d+8)%8));
  }
  const [i,zero=0]=s.slice(1).split('/').map(Number),v=(axis(p,i)-zero)*(s[0]==='-'?-1:1);
  return v>.19?Math.min(1,v):0;
}
export function decode(p,map){
  const value=k=>Math.max(0,...map[k].map(s=>strength(p,s)));
  const x=value('right')-value('left'),z=value('down')-value('up');
  return {x,z,jump:value('jump')>.45,boost:value('boost')>.32,item:value('item')>.4,pause:value('pause')>.5,back:value('back')>.5,camera:value('camera')>.5};
}
function profile(p){
  const base=preset(p);
  try{
    const saved=JSON.parse(localStorage.getItem(key(p)));
    for(const k of Object.keys(labels))if(Array.isArray(saved?.[k])&&saved[k].every(s=>typeof s==='string'))base.map[k]=saved[k];
    if(saved&&!saved.item&&Object.entries(saved).some(([k,v])=>k!=='item'&&v?.includes?.('b4')))base.map.item=[];
  }catch{}
  return {...base,id:key(p),index:p.index};
}
function describe(s){
  if(s[0]==='b')return 'B'+s.slice(1);
  if(s[0]==='h')return 'Cruceta';
  return 'E'+s.slice(1).split('/')[0]+s[0];
}
export function gamepads($,onKey,unlock){
  let slots=[],old={},reconnect=false,selected=0,learn=null,active=null,blocked=false;
  addEventListener('gamepaddisconnected',()=>{reconnect=true;});
  function save(slot){
    try{localStorage.setItem(slot.id,JSON.stringify(slot.map));}catch{}
    for(const other of slots)if(other.id===slot.id)other.map=slot.map;
  }
  function render(slot){
    active=slot;learn=null;
    const root=$('padFields');if(!root)return;
    root.replaceChildren();
    $('padNext').hidden=slots.length<2;
    $('padNext').textContent='Otro mando · '+(selected+1)+'/'+slots.length;
    $('padReset').hidden=!slot;
    $('padLive').textContent='';
    $('padName').textContent=slot?'J'+(selected+1)+' · '+slot.raw.id:'Sin mando detectado';
    $('padHint').textContent=!slot?(blocked?'Este navegador no permite leer mandos. Abre el juego directamente en Chrome.':'Conecta el mando, vuelve al juego y pulsa un botón. Si no aparece, prueba otro modo de conexión o abre el enlace directamente en Chrome.'):'Pulsa una acción y mueve el stick o pulsa el botón que quieras asignar.';
    if(!slot)return;
    for(const [k,name] of Object.entries(labels)){
      const b=document.createElement('button');b.className='padBind';b.id='bind-'+k;
      const title=document.createElement('span'),value=document.createElement('b');
      title.textContent=name;value.textContent=slot.map[k].filter(s=>s[0]!=='b'||+s.slice(1)<slot.raw.buttons.length).map(describe).join(' · ')||'Asignar';
      b.append(title,value);root.appendChild(b);
      b.onclick=()=>{
        if(learn?.k===k){render(slot);return;}
        render(slot);$('bind-'+k).classList.add('listen');
        learn={k,axes:Array.from(slot.raw.axes),held:slot.raw.buttons.map((_,i)=>button(slot.raw,i))};
        $('padHint').textContent=name+' · Mueve un control o pulsa de nuevo la acción para cancelar.';
      };
    }
    $('padReset').onclick=()=>{slot.map=preset(slot.raw).map;save(slot);render(slot);};
    $('padNext').onclick=()=>{selected=(selected+1)%slots.length;render(slots[selected]);};
  }
  function panel(slot){
    if(active!==slot||$('padNext').hidden!==(slots.length<2))render(slot);
    if(!slot)return;
    const p=slot.raw;
    if(learn){
      let input;
      for(let i=0;i<p.buttons.length;i++){
        if(!button(p,i))learn.held[i]=false;
        else if(!learn.held[i]){input='b'+i;break;}
      }
      for(let i=0;i<p.axes.length&&!input;i++){
        const zero=learn.axes[i],v=axis(p,i);
        if(Math.abs(v-zero)<.55)continue;
        if(Math.abs(zero)>1.01&&Math.abs(v)<=1)input='h'+i+'/'+Math.round((v+1)*3.5);
        else if(Math.abs(v)<=1)input=(v>zero?'+':'-')+i+'/'+zero;
      }
      if(input){
        const k=learn.k;
        // Move an existing button assignment rather than firing two actions.
        for(const a in slot.map)if(a!==k)slot.map[a]=slot.map[a].filter(s=>s.split('/')[0]!==input.split('/')[0]||input[0]==='h'&&s!==input);
        slot.map[k]=[input];save(slot);render(slot);
        $('padHint').textContent=labels[k]+' · '+describe(input)+' asignado';
      }
    }
    const raw=p.buttons.map((_,i)=>button(p,i)?'B'+i:'').filter(Boolean);
    const live=names[slot.type]+' · '+(raw.join(' ')||'Sin pulsar')+' · '+p.axes.map((n,i)=>'E'+i+' '+n.toFixed(2)).join('  ');
    if($('padLive').textContent!==live)$('padLive').textContent=live;
    for(const k in labels)$('bind-'+k).classList.toggle('lit',slot.map[k].some(s=>strength(p,s)>.32));
  }
  function poll(){
    let list=[];
    try{blocked=!navigator.getGamepads;list=Array.from(navigator.getGamepads?.()||[]).filter(p=>p&&p.connected!==false&&(p.buttons.length||p.axes.length));}catch{blocked=true;}
    const next=list.map(p=>{
      const slot=slots.find(s=>s.index===p.index&&s.id===key(p))||profile(p);
      slot.raw=p;slot.cmd=decode(p,slot.map);return slot;
    });
    slots=next;
    const badge=$('padCount'),n=slots.length;
    if(badge.textContent!==String(n)){badge.textContent=n;badge.hidden=!n;$('pads').setAttribute('aria-label',n?'Mandos conectados · '+n:'Configurar mandos');}
    const p=slots[0]?.cmd||{};
    const state={Enter:p.jump,Escape:p.back,KeyP:slots.some(s=>s.cmd.pause),KeyC:p.camera,KeyQ:p.item,KeyE:p.boost,ArrowLeft:p.x<-.62,ArrowRight:p.x>.62,ArrowUp:p.z<-.62,ArrowDown:p.z>.62};
    if($('modal').open&&$('padFields')){
      if(selected>=n)selected=0;
      const learning=!!learn;
      panel(slots[selected]);
      if(!learning&&!learn&&state.Escape&&!old.Escape&&active)onKey('Escape',true);
      old=state;return;
    }
    active=null;learn=null;
    if(reconnect){
      old=state;
      if(n&&!Object.values(state).some(Boolean)&&!slots.some(s=>s.cmd.jump||s.cmd.boost))reconnect=false;
      return;
    }
    for(const k in state)if(state[k]&&!old[k]){unlock();onKey(k,true);}
    old=state;
  }
  function itemKey(i,shared){
    const slot=slots[i]||(shared?slots[0]:null);
    if(!slot)return 'LB';
    const code=slot.map.item[0];
    if(!code||!/^(?:b|h|[+-])\d+(?:\/-?\d+)?$/.test(code))return '';
    return code==='b4'?'LB':describe(code);
  }
  return {poll,itemKey,read:i=>slots[i]?.cmd,open(){selected=0;render(slots[0]);}};
}
