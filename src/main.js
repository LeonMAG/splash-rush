import {makeTelecast,mapTeams} from './premier-hud.js';
import {prepareDemolition,createDemolition} from './demolition.js';
import {prepareReef} from './navigation.js';
import {resortReady} from './optimizer.js';
import {sportArt} from './sports-art.js';
import {createView} from './view.js';
import {Match,DT,clamp} from './sim.js';
import {createSound} from './sound.js';
import {createInputs} from './input.js';

const $=id=>document.getElementById(id);
const modes=[
  {name:'Vóley',icon:'volley',goal:'A 5',rule:'Sigue la sombra del balón. El círculo amarillo aparece al final del vuelo para ayudarte a recibir. La moto lo devuelve al tocarlo. Apunta con la dirección y salta para rematar. Combina salto y turbo para un superremate. Gana quien llegue a 5 puntos.',hint:'Sigue la sombra y salta cuando aparezca el círculo.'},
  {name:'Fútbol',icon:'goal',goal:'A 3',rule:'Choca con el balón para marcar en la portería rival. Usa el turbo para disparar con fuerza o salta para elevarlo. Las boyas con rayo recargan el turbo y lo potencian durante 2 segundos. Pulsa salto otra vez en el aire para hacer una voltereta hacia donde apuntes. Gana quien marque 3 goles.',hint:'Marca 3 goles en la portería roja. Usa el turbo para disparar.'},
  {name:'Circuito',icon:'clock',goal:'45 s',rule:'Atraviesa el aro activo antes de que se agote el tiempo. Tienes 45 segundos. Empiezas con 2 segundos entre aros para encadenar hasta ×5. Cada vuelta reduce el tamaño de los aros y el tiempo para encadenarlos. Cada quinto aro añade 1 segundo.',hint:'Cruza los aros y encadena aciertos para llegar a ×5.'},
  {name:'Demolición',icon:'bolt',goal:'Por oleadas',rule:'Supera la cuota de cada oleada antes de que termine su reloj. Empiezas con 18 segundos. Cada vez hay menos tiempo y menos recarga de turbo. Apunta a la base y entra con turbo para provocar derrumbes en cadena. Los bloques dorados dan puntos extra. Al alcanzar la cuota de derribos aparece otra formación.',hint:'Acelera con W y mantén Mayús para embestir la torre.'},
  {name:'Arrecife',icon:'goal',goal:'A 3',rule:'Marca 3 goles. Haz que el balón rebote en los flotadores o salta para pasarlo por encima. La moto también puede rebotar sobre ellos. Pulsa salto de nuevo en el aire para hacer una voltereta. Las boyas con rayo recargan el turbo.',hint:'Usa los flotadores para marcar de rebote en la portería roja.'},
  {name:'Premier',icon:'goal',goal:'2:00',rule:'Dos contra dos en Bahía Neón. Marca en la portería contraria. Cada equipo lleva un compañero automático. En el aire, apunta y vuelve a pulsar salto para hacer una voltereta y disparar. Si hay empate a los dos minutos, el siguiente gol decide.',hint:'Ataca la portería coral. Salta dos veces para rematar en el aire.'}
];
const lineup=[5,3,4,0,1,2],timed=()=>mode===2||mode===3;
const recordKey=()=>mode===3?'survivalBest':'lapBest';
const defaults={level:1,waves:true,music:true,mute:false,wide:false,reduce:matchMedia('(prefers-reduced-motion: reduce)').matches,best:0,crushBest:0,lapBest:0,survivalBest:0,light:0};
let prefs={...defaults};
try{const saved=JSON.parse(localStorage.getItem('splashrush.v1'));for(const k in defaults)if(typeof saved?.[k]===typeof defaults[k])prefs[k]=saved[k];}catch{}
prefs.level=clamp(prefs.level|0,0,2);prefs.lapBest=Math.max(0,prefs.lapBest|0);prefs.survivalBest=Math.max(0,prefs.survivalBest|0);prefs.light=clamp(prefs.light|0,0,2);
function save(){try{localStorage.setItem('splashrush.v1',JSON.stringify(prefs));}catch{}}
let lastLap=1,view=null,m=null,mode=5,local=false,state='home',modal='',returnTo='',last=0,acc=0,notice='',expiry=0,goUntil=0,booting=false;
const telecast=makeTelecast(),sound=createSound(),dialog=$('modal'),inputs=createInputs($,onKey,()=>sound.unlock());
const isTouch=matchMedia('(pointer:coarse)').matches;
const show=(id,on)=>$(id).hidden=!on;
const say=(id,txt)=>{if($(id).textContent!==String(txt))$(id).textContent=txt;};
const icon=(id,i)=>$(id).setAttribute('href','#i-'+i);
function bind(id,fn){$(id).onclick=e=>{e.currentTarget.blur();sound.unlock();sound.event('tap');fn();};}
function config(){
  sound.mute(prefs.mute);sound.music(prefs.music);
  icon('soundIcon',prefs.mute?'off':'sound');$('audio').setAttribute('aria-label',prefs.mute?'Activar sonido':'Silenciar');
  $('audio').setAttribute('aria-pressed',String(!prefs.mute));
  $('foam').hidden=prefs.reduce;save();
}
function sunset(){return mode!==5&&(prefs.light===2||(prefs.light===0&&(mode===4||mode===2)));}
function pick(step){homeMode(lineup[(lineup.indexOf(mode)+step+lineup.length)%lineup.length]);}
function homeMode(next=mode){
  mode=next;const def=modes[mode];
  for(const i of lineup){
    const e=$('sport-'+i);e.classList.toggle('active',i===mode);
    e.setAttribute('aria-pressed',String(i===mode));
  }
  document.body.classList.toggle('premier',mode===5);
  show('players',!timed());show('record',timed());say('best',prefs[recordKey()]+' pts');say('limit',def.goal);
  for(const [id,active] of [['cpu',!local],['local',local]]){$(id).classList.toggle('active',active);$(id).setAttribute('aria-pressed',String(active));}
  $('play').setAttribute('aria-label','Jugar a '+def.name);
  say('playName','Jugar');
}
function setFrame(inGame){
  document.body.classList.toggle('playing',inGame);
  show('home',!inGame);show('hud',inGame);show('world',inGame);
  show('pads',!inGame);show('prefs',!inGame);show('pause',inGame);show('cam',inGame&&!m?.local);
  show('screen',!!document.documentElement.requestFullscreen);
  if(!inGame)return;
  const touch=isTouch&&!m.local;
  document.body.classList.toggle('touch',touch);show('touch',touch);
  show('scoreboard',!timed());show('timing',timed());show('stage',mode===3);
  say('p1Name',m.premier?'Azul':m.local?'J1':'Tú');say('p2Name',m.premier?'Coral':m.local?'J2':'CPU');
  $('radar').setAttribute('aria-label',m.premier?'Posición del balón y los equipos':'Posición de la moto y bloques pendientes');
  say('goal',modes[mode].goal);icon('scoreIcon',modes[mode].icon);
  show('turbo2',m.local);say('tName',m.local?'J1':'Turbo');
}
function modalOpen(type,title,html,close=true){
  modal=type;say('heading',title);$('body').innerHTML=html;show('close',close);
  if(!dialog.open)dialog.showModal();
  const focus=$('body').querySelector('button');if(focus)focus.focus({preventScroll:true});
  dialog.scrollTop=0;
}
function dismiss(){modal='';if(dialog.open)dialog.close();document.activeElement?.blur();}
function back(){
  if(modal==='pause')resume();
  else if(modal==='end')toMenu();
  else if(returnTo==='pause'&&state==='paused')pauseMenu();
  else dismiss();
}
function toMenu(){
  dismiss();state='home';inputs.clear();sound.update(0,{playing:false});m?.demolition?.dispose();m=null;setFrame(false);homeMode();
}
function padPanel(){
  returnTo=state==='paused'?'pause':'home';
  modalOpen('pads','Mandos',`<div id="padName"></div><p id="padHint"></p><div id="padLive"></div>
  <div id="padFields"></div><div class="padActions"><button id="padNext" class="action">Otro mando</button>
  <button id="padReset" class="action">Restablecer</button></div><button id="padDone" class="primary">Listo</button>`);
  bind('padDone',back);inputs.openPads();$('padDone').focus();
}
function guide(){
  returnTo=state==='paused'?'pause':'home';
  modalOpen('help','Controles',`<p><strong>${modes[mode].name}</strong> · ${modes[mode].rule}</p>
  <div class="cells"><span></span><b>J1 · Azul</b><b>J2 · Coral</b>
  <span>Conducir</span><span><kbd>WASD</kbd></span><span><kbd>← ↑ ↓ →</kbd></span>
  <span>Turbo</span><span><kbd>Mayús izq.</kbd></span><span><kbd>Mayús der.</kbd></span>
  <span>Saltar</span><span><kbd>Espacio</kbd></span><span><kbd>Intro</kbd></span></div>
  <p>En solitario también puedes usar las flechas. Con mando, conduce con el stick izquierdo, salta con el botón inferior y usa el gatillo derecho para el turbo.</p>
  <p><kbd>Esc</kbd> Pausa &nbsp; <kbd>C</kbd> Cámara &nbsp; <kbd>F</kbd> Pantalla completa</p>
  <button class="action" id="configPad">Configurar mandos</button><button class="action" id="ok">Volver</button>`);bind('configPad',padPanel);bind('ok',back);
}
function settings(focus=0){
  returnTo=state==='paused'?'pause':'home';
  const options=[['level','Dificultad de la CPU',['Fácil','Normal','Difícil'][prefs.level]],['light','Luz del estadio',['Según el modo','Mediodía','Atardecer'][prefs.light]],['waves','Oleaje especial'],['music','Música'],['mute','Sonido',prefs.mute?'No':'Sí'],['wide','Cámara individual',prefs.wide?'Panorámica':'Seguimiento'],['reduce','Reducir movimiento']];
  if(mode===5)options.splice(1,1);
  modalOpen('settings','Ajustes',options.map(([id,label,val])=>`<button class="option" id="opt-${id}"><span>${label}</span><b>${val||(prefs[id]?'Sí':'No')} &nbsp;›</b></button>`).join('')+'<button class="action" id="ok">Listo</button>');
  options.forEach(([key],i)=>bind('opt-'+key,()=>{
    prefs[key]=(key==='level'||key==='light')?(prefs[key]+1)%3:!prefs[key];
    if(m){m.waves=prefs.waves;m.level=prefs.level;m.sunset=sunset();}
    config();settings(i);
  }));
  bind('ok',back);$('opt-'+options[focus][0]).focus({preventScroll:true});
}
function pauseMenu(){
  if(!m||m.phase==='over')return;
  state='paused';inputs.clear();sound.update(0,{playing:false});
  modalOpen('pause','Pausa',`<p><strong>${modes[mode].name}</strong> · ${modes[mode].rule}</p>
    <button id="resume" class="primary">Continuar</button>
    <button class="action" id="how">Controles</button>
    <button class="action" id="opts">Ajustes</button>
    <button class="action" id="again">Reiniciar partida</button>
    <button class="action" id="exit">Menú principal</button>`);
  bind('resume',resume);bind('again',start);bind('exit',toMenu);bind('opts',()=>settings());bind('how',guide);
}
function resume(){
  dismiss();inputs.clear();last=performance.now();acc=0;state='playing';sound.unlock();
}
function finish(){
  state='end';sound.update(0,{playing:false});inputs.clear();
  let title=m.local?'Gana J'+(m.winner+1):m.winner===0?'¡Victoria!':'Gana la CPU';
  let points=m.score.join(' – '),summary=modes[mode].name+' · '+(m.local?'J1 contra J2':'Tú contra la CPU');
  if(m.premier){
    title=m.winner?'¡Gana Coral!':'¡Gana Azul!';
    summary='Premier · Bahía Neón'+(m.overtime?' · Gol de oro':'');
  }
  if(timed()){
    const s=m.score[0],k=recordKey(),record=s>prefs[k];title=record?'¡Nuevo récord!':'Fin del tiempo';
    prefs[k]=Math.max(prefs[k],s);save();points=s+' pts';
    summary=(mode===3?'Oleada '+m.demolition.stage+' · '+m.demolition.cleared+'/'+m.demolition.goal+' bloques · ':'')+'Récord local · '+prefs[k]+' pts';
  }
  modalOpen('end',title,`<div class="result">${points}</div><p style="text-align:center">${summary}</p><button id="again" class="primary">Jugar otra vez</button><button class="action" id="exit">Menú principal</button>`,false);
  bind('again',start);bind('exit',toMenu);
}
function noticeFor(text,duration=1){notice=text;expiry=m.time+duration;}
function emit(name,id=0,pos){
  if(name==='smashHull'){sound.event('hit',0);view.event('smash',0,pos);return;}
  if(name==='point'&&m.premier)sound.event('goalCrowd');
  let field=null;
  if(m.premier&&pos&&name!=='point'){
    const dx=pos.x-m.ps[0].x,dz=pos.z-m.ps[0].z;
    const distance=Math.hypot(dx,dz);
    field={pan:clamp((m.local?pos.x:dx)/22,-.82,.82),volume:m.local?.85:.19+.81/(1+(distance/15)**2)};
  }
  sound.event(name,m.premier&&pos===m.ps[id]?id%2:id,field);
  view.event(name,id,pos,field?.volume??1);
  if(name==='clash')noticeFor('¡Choque simultáneo!',.75);
  if(name==='overtime')noticeFor('Gol de oro · El próximo decide',3.5);
  if(name==='go')goUntil=m.time+.48;
  if(name==='wave')noticeFor('¡Sube la marea!',1.25);
  if(name==='smash'&&(!m.premier||m.local||id===0))noticeFor(mode===0?(m.b.hot>1?'¡Superremate!':'¡Remate!'):'¡Disparo!',.65);
  if(name==='stage')noticeFor('Oleada '+id+' · '+pos.goal+' bloques en '+pos.limit.toLocaleString('es-ES')+' s',1.45);
  if(name==='pickup'&&mode===2){
    const c=m.circuitState;
    if(c.lap!==lastLap){lastLap=c.lap;noticeFor('Vuelta '+c.lap+' · Combo en '+c.window.toLocaleString('es-ES')+' s',1);}
    else noticeFor('+'+(100*(c.combo||1))+' pts',.46);
  }
  if(name==='break'&&pos.gold&&m.demolition.cleared<m.demolition.goal)noticeFor('¡Bloque de oro! +'+pos.points,.62);
  if(name==='clear')noticeFor('¡Oleada '+id+' superada! +'+pos.points,1.08);
  if(name==='pickup'&&m.mode===1&&(id===0||(id===1&&m.local)))noticeFor(m.local?'¡Superturbo J'+(id+1)+'!':'¡Superturbo!',1);
}
function start(){
  if(booting)return;
  booting=true;dismiss();inputs.clear();state='loading';show('loading',true);
  requestAnimationFrame(()=>requestAnimationFrame(async()=>{
    try{
      m?.demolition?.dispose();m=null;
      await Promise.all([resortReady,mode===3?prepareDemolition():mode===4?prepareReef():null]);
      view??=createView($('world'));
      m=new Match({mode:mode===4||mode===5?1:mode,premier:mode===5,reef:mode===4,demolition:mode===3?createDemolition(emit):null,local,level:prefs.level,waves:prefs.waves,emit,circuit:view.circuit,seed:(Math.random()*4294967296)>>>0});
      lastLap=1;m.sunset=sunset();notice='';goUntil=expiry=0;
      setFrame(true);view.resize();view.draw(m,0,prefs.wide,prefs.reduce);hud();
      last=performance.now();acc=0;state='playing';if(document.hidden)pauseMenu();
    }catch(error){
      console.error(error);toMenu();returnTo='home';
      modalOpen('error','Gráficos 3D','<p>No se pudo iniciar el estadio. Abre el archivo en Chrome o Edge con WebGL 2 y la aceleración gráfica activada.</p><button id="ok" class="action">Volver</button>');
      bind('ok',back);
    }finally{show('loading',false);booting=false;}
  }));
}
function turbo(el,p){
  el.classList.toggle('aerial',m.mode===1&&p.canFlip&&p.y>.035&&m.phase==='live');
  const n=Math.round(p.tank);el.querySelector('b').textContent=n;el.querySelector('i').style.transform='scaleX('+n/100+')';
  el.style.borderColor=p.boost?'#efff00':'';el.classList.toggle('charged',p.overdrive>0);
}
function radar(){
  const showMap=!prefs.wide&&(mode===3&&m.demolition.stage>1||m.premier&&!m.local&&!view.replay);
  show('radar',showMap);if(!showMap)return;
  const c=$('radar').getContext('2d'),d=m.demolition,p=m.ps[0];
  c.setTransform(1,0,0,1,80,120);c.clearRect(-80,-120,160,240);
  if(m.premier){mapTeams(c,m);return;}
  c.fillStyle='#1667ad83';c.fillRect(-70,-110,140,220);
  c.fillStyle='#a5eaff88';c.fillRect(-70,-1,140,2);
  for(const b of d.blocks){
    if(b.down)continue;
    c.fillStyle=b.kind===3?'#ffee36':'#ff7164';c.fillRect(b.x*5-3,b.z*5-3,6,6);
  }
  if(d.target){
    c.strokeStyle='#edff18';c.lineWidth=3;c.beginPath();c.arc(d.target.x*5,d.target.z*5,14,0,2*Math.PI);c.stroke();
  }
  c.translate(p.x*5,p.z*5);c.rotate(-p.angle);c.beginPath();c.moveTo(0,-12);c.lineTo(9,9);c.lineTo(0,6);c.lineTo(-9,9);c.closePath();
  c.strokeStyle='#042c60';c.lineWidth=6;c.stroke();c.fillStyle='#fff';c.fill();
}
function hud(){
  radar();telecast(m,view,prefs.wide);
  if(timed()){
    const c=mode===3?m.demolition:m.circuitState;
    if(mode===3){say('stageName','Oleada '+c.stage);say('progress',Math.min(c.goal,c.cleared)+' / '+c.goal);$('progressBar').style.transform='scaleX('+clamp(c.cleared/c.goal,0,1)+')';}
    const urgent=mode===3&&c.time<=4;
    say('timeNum',c.between?'✓':(urgent?(Math.ceil(10*c.time)/10).toFixed(1).replace('.',','):Math.ceil(c.time))+' s');say('combo','×'+(c.combo||1));say('ptsNum',c.score+' pts');
    $('timeNum').style.background=c.between?'#00865f':(mode===3?urgent:c.time<=8)?'#ef264c':'';
  }else{say('points1',m.score[0]);say('points2',m.score[1]);}
  turbo($('turbo1'),m.ps[0]);if(m.local)turbo($('turbo2'),m.ps[1]);
  let title='';
  if(m.phase==='count')title=String(Math.ceil(m.timer));
  else if(m.phase==='point'&&!view.replay)title=(mode===0?'Punto ':'¡Gol ')+(m.winner===0?'azul':'coral')+(m.mode===1?'!':'');
  else if(m.time<goUntil)title='¡Ya!';
  const pop=$('callout');
  show('callout',!!title);
  if(title!==pop.textContent){pop.textContent=title;pop.classList.remove('bump');void pop.offsetWidth;pop.classList.add('bump');}
  show('message',m.time<expiry&&!title&&m.phase==='live');say('message',notice);
  const tip=mode===3&&isTouch?'Embiste la base de las torres con el turbo.':m.local&&m.mode===1?'Azul ataca hacia el fondo. Coral ataca hacia la cámara.':modes[mode].hint;
  show('hint',m.round===0&&(m.phase==='count'||m.playTime<2.1)&&(mode!==3||!m.score[0]));say('hint',tip);
  const o=mode===3?m.demolition.target:mode===2?m.circuitState.target:mode===0&&m.showLanding()?m.landing():m.b;
  let arrow=false;
  if(o&&m.phase==='live'&&!m.local&&!prefs.wide){
    const s=view.project(o.x,m.mode===1?m.b.y:1,o.z),x=s.x/innerWidth,y=s.y/innerHeight;
    if(x<.03||x>.97||y<.025||y>.96||s.depth>1){
      arrow=true;const e=$('direction'),u=o.x-m.ps[0].x,v=o.z-m.ps[0].z;
      e.style.left=clamp(x*100,6,94)+'%';e.style.top=clamp(y*100,16,90)+'%';e.style.transform='translate(-50%,-50%) rotate('+Math.atan2(u,-v)+'rad)';
    }
  }
  show('direction',arrow);
}
function full(){
  try{const task=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();task?.catch(()=>{});}catch{}
}
function camera(){
  if(m?.local||!m)return;prefs.wide=!prefs.wide;save();noticeFor(prefs.wide?'Panorámica':'Seguimiento',.8);
}
function onKey(key,pad=false){
  if(booting)return;
  if(key==='KeyM'){prefs.mute=!prefs.mute;config();return;}
  if(key==='KeyF'){full();return;}
  if(modal){
    if(key==='Escape'||key==='KeyP'){back();return;}
    const buttons=Array.from($('body').querySelectorAll('button:not([hidden])'));
    if(key.startsWith('Arrow')){
      const step=['ArrowDown','ArrowRight'].includes(key)?1:-1;
      buttons[(buttons.indexOf(document.activeElement)+step+buttons.length)%buttons.length]?.focus();return;
    }
    if(['Enter','Space'].includes(key)){(dialog.contains(document.activeElement)?document.activeElement:buttons[0])?.click();}return;
  }
  if(state==='home'){
    if(key==='ArrowLeft'||key==='KeyA')pick(-1);
    if(key==='ArrowRight'||key==='KeyD')pick(1);
    if((key==='ArrowUp'||key==='ArrowDown'||key==='KeyW'||key==='KeyS')&&!timed()){local=!local;homeMode();}
    if(['Space','Enter','KeyP'].includes(key))start();
    return;
  }
  if(state==='playing'){
    if(key==='KeyP'||(!pad&&key==='Escape'))pauseMenu();
    if(key==='KeyC')camera();
    if(key==='KeyR')start();
  }
}
function frame(now){
  const dt=clamp((now-last)/1000,0,.115);last=now;
  inputs.poll();
  if(state==='playing'){
    acc+=dt;
    while(acc>=DT&&m.phase!=='over'){
      m.step(DT,inputs.read(0,m.local),m.local?inputs.read(1,true):undefined);
      if(m.premier)view.record(m);
      inputs.endStep();acc-=DT;
    }
    const p=m.ps[0];
    sound.update(dt,{playing:m.phase!=='over',speed:clamp(Math.hypot(p.vx,p.vz)/21.8,0,1),boost:p.boost&&m.phase==='live',air:Math.min(1,p.y*.52)});
    view.draw(m,dt,prefs.wide,prefs.reduce);hud();if(m.phase==='over')finish();
  }
  requestAnimationFrame(frame);
}
bind('pads',padPanel);bind('play',start);bind('guide',guide);bind('prefs',()=>settings());bind('close',back);
for(const i of lineup){
  const n=document.createElement('button');n.id='sport-'+i;n.className='sport-card';
  n.innerHTML=i===5?'<strong>Premier</strong><em>2 vs 2</em><span>Bahía Neón</span>':sportArt(i)+'<span>'+modes[i].name+'</span>';
  n.setAttribute('aria-label',modes[i].name);n.title=modes[i].rule;
  $('sports').appendChild(n);bind(n.id,()=>homeMode(i));
}
bind('cpu',()=>{local=false;homeMode();});bind('local',()=>{local=true;homeMode();});
bind('screen',full);bind('cam',camera);bind('pause',pauseMenu);bind('audio',()=>{prefs.mute=!prefs.mute;config();});
dialog.oncancel=e=>{e.preventDefault();back();};
dialog.onclick=e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)back();}};
function interrupt(){inputs.clear();if(state==='playing')pauseMenu();}
addEventListener('blur',interrupt);document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt();});
addEventListener('gamepaddisconnected',interrupt);
$('world').addEventListener('webglcontextlost',e=>{e.preventDefault();interrupt();});
$('world').addEventListener('webglcontextrestored',()=>{if(view&&m)view.draw(m,0,prefs.wide,prefs.reduce);});
addEventListener('resize',()=>{if(m&&state!=='playing'&&view)view.draw(m,0,prefs.wide,prefs.reduce);});
for(let i=0;i<27;i++){
  const n=document.createElement('i'),r=Math.random;
  n.style.cssText='left:'+(38+62*r())+'%;top:'+(52+48*r())+'%;--sz:'+(2+5*r())+'px;--vx:'+(r()-.53)*24+'vw;--vy:-'+(4+r()*17)+'vh;--duration:'+(1.6+r()*3)+'s;--start:-'+r()*5+'s';
  $('foam').appendChild(n);
}
homeMode();config();setFrame(false);requestAnimationFrame(frame);
if(__LAB__)window.lab={get match(){return m},get view(){return view},get state(){return state},step(seconds){
  for(let i=0;i<seconds/DT&&m.phase!=='over';i++){m.step(DT,inputs.read(0,m.local),m.local?inputs.read(1,true):undefined);if(m.premier)view.record(m);inputs.endStep();}
  view.draw(m,0,prefs.wide,prefs.reduce);hud();
}};
