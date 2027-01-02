import {controllerTitle,controllerNames,readController,nextController} from './controller-options.js';
import {jumpName,jumpTitle,jumpHelp,readJump} from './jump-options.js';
import {setSeaSeed} from './cross-seas.js';
import {targetCue} from './heading.js';
import {rideName,rideTitle,rideHelp,rideHint,readRide,rideModes,ballView,chaseView,readBallCam} from './ride-options.js';
import {usesHelm} from './drive.js';
import {padGuide,brakeKeys,crestWin,crestKick,balanceGuide,balanceHint,leanKeys,balanceRules,warning,makeGauge} from './balance-ui.js';
import {lang,languages,t} from './i18n.js';
import {translateMenu,languageLabel,modes} from './menu-i18n.js';
import {copy} from './match-copy.js';
import {makeBroadcast,establishing,victoryLap} from './broadcast.js';
import {createGoalWave} from './goal-wave.js';
import {maps,rules,tips,fieldGuide,equipment,openRadar} from './voyage.js';
import {prepareBall} from './ball-physics.js';
import {warmBallWorld} from './open-ball.js';
import {ITEMS} from './items.js';
import {makeTelecast,mapTeams} from './premier-hud.js';
import {prepareDemolition,createDemolition} from './demolition.js';
import {prepareReef} from './navigation.js';
import {resortReady} from './optimizer.js';
import {sportArt} from './sports-art.js';
import {createView} from './view.js';
import {Match,DT,clamp} from './sim.js';
import {createSound} from './sound.js';
import {createInputs} from './input.js';

const balance=typeof __BALANCE__!=='undefined'&&__BALANCE__;
const $=id=>document.getElementById(id);
translateMenu();
if(balance)balanceRules(rules,maps);
const gauges=balance?[makeGauge($('turbo1')),makeGauge($('turbo2'))]:[];
let jumpStyle=balance?readJump():'flip';
let controller=balance?readController():'classic';
let ride=balance?readRide():'map',helmWide=false,ballCam=balance&&readBallCam();
const player=t('P','J','J','J','S','И','玩家','P','P','لاعب ');
const lineup=[5,3,4,0,1,2],timed=()=>mode===2||mode===3;
const openSea=()=>prefs.map!=='classic';
let turns=false,firstScore=null,duelSeed=0;
const duel=()=>timed()&&openSea()&&turns;
const second=()=>duel()&&firstScore!==null;
const recordKey=()=>openSea()?(mode===3?'fort':'track')+prefs.map:mode===3?'survivalBest':'lapBest';
const defaults={map:'coast',fortcoast:0,fortlagoon:0,fortstorm:0,trackcoast:0,tracklagoon:0,trackstorm:0,level:1,waves:true,music:true,mute:false,wide:false,reduce:matchMedia('(prefers-reduced-motion: reduce)').matches,best:0,crushBest:0,lapBest:0,survivalBest:0,light:0};
let prefs={...defaults};
try{const saved=JSON.parse(localStorage.getItem('splashrush.v1'));for(const k in defaults)if(typeof saved?.[k]===typeof defaults[k])prefs[k]=saved[k];}catch{}
if(!Object.hasOwn(maps,prefs.map))prefs.map='coast';
prefs.level=clamp(prefs.level|0,0,2);prefs.lapBest=Math.max(0,prefs.lapBest|0);prefs.survivalBest=Math.max(0,prefs.survivalBest|0);prefs.light=clamp(prefs.light|0,0,2);
function save(){try{localStorage.setItem('splashrush.v1',JSON.stringify(prefs));}catch{}}
let lastLap=1,view=null,m=null,mode=5,local=false,state='home',modal='',returnTo='',last=0,acc=0,notice='',expiry=0,goUntil=0,booting=false;
const telecast=makeTelecast(),sound=createSound(),dialog=$('modal'),inputs=createInputs($,onKey,()=>sound.unlock(),controller);
const broadcast=makeBroadcast($,sound);
let feature=null;
const celebration=createGoalWave($('goalWave'),sound,[copy.blue,copy.coral,copy.goal]);
const isTouch=matchMedia('(pointer:coarse)').matches;
const show=(id,on)=>$(id).hidden=!on;
const say=(id,txt)=>{if($(id).textContent!==String(txt))$(id).textContent=txt;};
const icon=(id,i)=>$(id).setAttribute('href','#i-'+i);
function bind(id,fn){$(id).onclick=e=>{e.currentTarget.blur();sound.unlock();sound.event('tap');fn();};}
function config(){
  sound.mute(prefs.mute);sound.music(prefs.music);
  icon('soundIcon',prefs.mute?'off':'sound');$('audio').setAttribute('aria-label',prefs.mute?copy.unmute:copy.mute);
  $('audio').setAttribute('aria-pressed',String(!prefs.mute));
  $('foam').hidden=prefs.reduce;save();
}
const canSelectRide=()=>balance&&(!local||timed());
const soloRide=()=>canSelectRide()?ride:'map';
const wide=()=>soloRide()==='map'?prefs.wide:helmWide;
const ballSport=()=>!timed()&&soloRide()!=='map';
const cameraName=()=>wide()?copy.wide:ballSport()?(ballCam?ballView:chaseView):copy.follow;
function syncCamera(){
  if(!m)return;
  m.ballCam=ballSport()&&ballCam&&!wide();
  const button=$('cam');
  button.querySelector('use').setAttribute('href',m.ballCam?'#i-'+(mode===0?'volley':'goal'):'#i-camera');
  if(ballSport()){
    button.setAttribute('aria-pressed',String(m.ballCam));
    button.setAttribute('aria-label',ballView);
  }else{
    button.removeAttribute('aria-pressed');
    button.setAttribute('aria-label',copy.camera);
  }
  button.title=copy.camera+' (C) · '+cameraName();
}
function changeCamera(settings=false){
  if(soloRide()==='map')prefs.wide=!prefs.wide;
  else if(!ballSport())helmWide=!helmWide;
  else if(settings&&!ballCam&&!helmWide)helmWide=true;
  else{
    ballCam=helmWide||!ballCam;
    helmWide=false;
    try{localStorage.setItem('splashrush.camera',ballCam?'ball':'chase');}catch{}
  }
  syncCamera();
}
function cycleRide(){
  if(!canSelectRide())return;
  ride=rideModes[(rideModes.indexOf(ride)+1)%rideModes.length];
  try{localStorage.setItem('splashrush.ride',ride);}catch{}
  helmWide=false;
  if(m){
    m.ride=ride;
    syncCamera();
    document.body.classList.toggle('autoLean',ride==='assist');
    noticeFor(rideName[ride],1);
  }
}
function sunset(){return !openSea()&&mode!==5&&(prefs.light===2||(prefs.light===0&&(mode===4||mode===2)));}
function chooseMap(map){
  prefs.map=map;save();homeMode();
}
function moveMap(delta){
  const list=Object.keys(maps);chooseMap(list[(list.indexOf(prefs.map)+delta+list.length)%list.length]);
}
function mapMenu(){
  returnTo='home';
  const cards=Object.entries(maps).map(([k,[name,state,detail]])=>
    '<button id="map-'+k+'" class="destination '+k+(prefs.map===k?' chosen':'')+'"><b>'+name+'</b><small>'+state+' · '+detail+'</small></button>').join('');
  modalOpen('maps',copy.venues,cards);
  for(const key of Object.keys(maps))bind('map-'+key,()=>{chooseMap(key);dismiss();});
  $('map-'+prefs.map).focus({preventScroll:true});
}
function detail(){return openSea()?rules[mode]:modes[mode].rule;}
function pick(step){homeMode(lineup[(lineup.indexOf(mode)+step+lineup.length)%lineup.length]);}
function homeMode(next=mode){
  mode=next;const def=modes[mode];
  const [name,condition]=maps[prefs.map];
  $('location').className=prefs.map;
  say('mapName',name);say('mood',(openSea()&&!prefs.waves?copy.calmWater:condition)+(openSea()?(mode===0?' · 32 × 48 m':timed()?' · 64 × 104 m':' · 128 × 208 m'):'')+(timed()&&openSea()?' · '+copy.best+' '+prefs[recordKey()]+' pts':''));
  $('mapChoice').setAttribute('aria-label',name+' · '+copy.chooseVenue);
  for(const i of lineup)$('sport-'+i).title=openSea()?rules[i]:modes[i].rule;
  document.body.classList.toggle('openSea',openSea());
  for(const i of lineup){
    const e=$('sport-'+i);e.classList.toggle('active',i===mode);
    e.setAttribute('aria-pressed',String(i===mode));
  }
  document.body.classList.toggle('premier',mode===5);
  show('players',!timed());show('record',timed());say('best',prefs[recordKey()]+' pts');say('limit',def.goal);
  for(const [id,active] of [['cpu',!local],['local',local],['solo',!turns],['duel',turns]]){$(id).classList.toggle('active',active);$(id).setAttribute('aria-pressed',String(active));}
  $('play').setAttribute('aria-label',copy.play+' · '+def.name);
  say('playName',copy.play);
}
function setFrame(inGame){
  document.body.classList.toggle('playing',inGame);
  show('home',!inGame);show('hud',inGame);show('world',inGame);
  show('pads',!inGame);show('prefs',!inGame);show('pause',inGame);show('cam',inGame&&!m?.local);
  if(inGame)syncCamera();
  show('screen',!!document.documentElement.requestFullscreen);
  show('skipScene',false);
  say('goalAnnouncement','');
  if(!inGame){document.body.classList.remove('replaying');return;}
  document.body.classList.toggle('autoLean',m.ride==='assist');
  const touch=isTouch&&!m.local;show('itemTouch',m.open&&mode!==3);
  document.body.classList.toggle('touch',touch);show('touch',touch);
  show('turnGoal',duel());
  if(duel())say('turnGoal',second()?player+'2 · '+copy.beat+' '+firstScore+' pts':player+'1 · '+copy.firstTurn);
  show('scoreboard',!timed());show('timing',timed());show('stage',mode===3);
  say('p1Name',m.premier?copy.blue:m.local?player+'1':copy.you);say('p2Name',m.premier?copy.coral:m.local?player+'2':'CPU');
  $('radar').setAttribute('aria-label',modes[mode].name+' · Radar');
  say('goal',modes[mode].goal);icon('scoreIcon',modes[mode].icon);
  show('turbo2',m.local);say('tName',m.local?player+'1':'Turbo');
}
function modalOpen(type,title,html,close=true){
  modal=type;say('heading',title);$('body').innerHTML=html;show('close',close);
  if(!dialog.open)dialog.showModal();
  const focus=$('body').querySelector('button');if(focus)focus.focus({preventScroll:true});
  dialog.scrollTop=0;
}
function dismiss(){modal='';if(dialog.open)dialog.close();document.activeElement?.blur();}
function back(){
  if(modal==='languages')settings();
  else if(modal==='pause')resume();
  else if(modal==='end')toMenu();
  else if(returnTo==='pause'&&state==='paused')pauseMenu();
  else dismiss();
}
function toMenu(){
  celebration.reset();
  firstScore=null;dismiss();state='home';inputs.clear();sound.update(0,{playing:false});m?.dispose();m=null;setFrame(false);homeMode();
}
function cycleController(){
  controller=nextController(controller);
  inputs.setController(controller);
}
function padPanel(){
  returnTo=state==='paused'?'pause':'home';
  const choice=balance?`<button id="padProfile" class="option"><span>${controllerTitle}</span><b>${controllerNames[controller]} ›</b></button>`:'';
  modalOpen('pads',copy.controllers,`${choice}<div id="padName"></div><p id="padHint"></p><div id="padLive"></div>
  <div id="padControls"><div id="padFields"></div><div class="padActions"><button id="padNext" class="action">${copy.nextController}</button>
  <button id="padReset" class="action">${copy.reset}</button></div></div><button id="padDone" class="primary">${copy.done}</button>`);
  if(balance)bind('padProfile',()=>{
    cycleController();
    $('padProfile').lastChild.textContent=controllerNames[controller]+' ›';
    $('padProfile').focus({preventScroll:true});
  });
  bind('padDone',back);inputs.openPads();$('padDone').focus({preventScroll:true});
}
function guide(){
  returnTo=state==='paused'?'pause':'home';
  modalOpen('help',copy.controls,`<p><strong>${modes[mode].name}</strong> · ${detail()}</p>
  <div class="cells"><span></span><b>${player}1 · ${copy.blue}</b><b>${player}2 · ${copy.coral}</b>
  <span>${copy.steer}</span><span><kbd>WASD</kbd></span><span><kbd>← ↑ ↓ →</kbd></span>
  ${balance?brakeKeys:''}
  ${balance?leanKeys:''}
  <span>Turbo</span><span><kbd>${copy.leftShift}</kbd></span><span><kbd>${copy.rightShift}</kbd></span>
  <span>${copy.jump}</span><span><kbd>${copy.space}</kbd></span><span><kbd>${copy.enter}</kbd></span></div>
  ${canSelectRide()?`<p><b>${rideName[ride]}</b> · <kbd>V</kbd> ${rideTitle}<br>${rideHelp(ride,openSea(),isTouch,inputs.driveHint())}</p>`:''}
  ${ballSport()?`<p><kbd>C</kbd> / <kbd>Y</kbd> · ${ballView} ↔ ${chaseView}</p>`:''}
  <p>${balance?padGuide(inputs.layout(),inputs.hasStickClick()):copy.soloGuide}</p>
  ${openSea()&&[1,4,5].includes(mode)?`<p><strong>${copy.shotHeight}</strong> · ${copy.angleGuide}</p>`:''}
  ${balance?(openSea()?balanceGuide:'')+jumpHelp:''}
  ${openSea()?fieldGuide(mode,prefs.map,prefs.waves,inputs.itemKey(second()?1:0,second())):''}
  ${timed()&&openSea()?`<p>${copy.duelGuide}</p>`:''}
  <p>${copy.mapGuide}</p>
  <p><kbd>Esc</kbd> ${copy.pause} &nbsp; <kbd>C</kbd> ${copy.camera} &nbsp; <kbd>F</kbd> ${copy.fullscreen}</p>
  <button class="action" id="configPad">${copy.setUpControllers}</button><button class="action" id="ok">${copy.back}</button>`);bind('configPad',padPanel);bind('ok',back);
}
function languageMenu(){
  const choices=Object.entries(languages).map(([code,label])=>
    `<button class="option" lang="${code}" dir="auto" id="lang-${code}" aria-pressed="${code===lang}">${label}<b>${code===lang?'✓':''}</b></button>`).join('');
  modalOpen('languages',languageLabel,`<div class="languages">${choices}</div><button id="ok" class="action">${copy.back}</button>`);
  for(const code of Object.keys(languages))bind('lang-'+code,()=>{
    if(code===lang){settings();return;}
    try { localStorage.setItem('splashrush.language',code); }
    catch {
      say('heading',t('Storage unavailable','Almacenamiento bloqueado','Stockage indisponible','Armazenamento indisponível','Speicher gesperrt','Хранилище недоступно','存储不可用','保存できません','저장할 수 없음','التخزين غير متاح'));
      return;
    }
    location.reload();
  });
  bind('ok',()=>settings());
  $('lang-'+lang).focus();
}
function settings(focus=0){
  returnTo=state==='paused'?'pause':'home';
  const options=[['level',copy.cpuDifficulty,[copy.easy,copy.normal,copy.hard][prefs.level]],['light',copy.arenaLighting,[copy.byMode,copy.noon,copy.sunset][prefs.light]],['waves',copy.specialWaves],['music',copy.music],['mute',copy.sound,prefs.mute?copy.off:copy.on],['wide',copy.soloCamera,cameraName()],['reduce',copy.reduceMotion]];
  if(mode===5||openSea())options.splice(1,1);
  if(balance)options.push(['jump',jumpTitle,jumpName[jumpStyle]]);
  if(balance)options.unshift(['controller',controllerTitle,controllerNames[controller]]);
  if(canSelectRide())options.unshift(['ride',rideTitle,rideName[ride]]);
  if(state==='paused'&&duel())options.splice(options.findIndex(o=>o[0]==='waves'),1);
  // The locale is initialized with the game modules. Never reload an active match.
  const language=state==='home'?`<button class="option" id="opt-lang"><span>◎ ${languageLabel}</span><b>${languages[lang]} ›</b></button>`:'';
  modalOpen('settings',copy.settings,language+options.map(([id,label,val])=>`<button class="option" id="opt-${id}"><span>${label}</span><b>${val||(prefs[id]?copy.on:copy.off)} &nbsp;›</b></button>`).join('')+`<button class="action" id="ok">${copy.done}</button>`);
  if(language)bind('opt-lang',languageMenu);
  options.forEach(([key],i)=>bind('opt-'+key,()=>{
    if(key==='ride')cycleRide();
    else if(key==='controller')cycleController();
    else if(key==='jump'){
      jumpStyle=jumpStyle==='flip'?'normal':'flip';
      try{localStorage.setItem('splashrush.jump',jumpStyle);}catch{}
      if(m)m.jumpStyle=jumpStyle;
    }
    else if(key==='wide')changeCamera(true);
    else prefs[key]=(key==='level'||key==='light')?(prefs[key]+1)%3:!prefs[key];
    if(m){m.waves=prefs.waves;m.level=prefs.level;m.sunset=sunset();}
    config();if(state==='home')homeMode();settings(i);
  }));
  bind('ok',back);$('opt-'+options[focus][0]).focus({preventScroll:true});
}
function pauseMenu(){
  if(!m||m.phase==='over'&&!feature)return;
  state='paused';inputs.clear();sound.update(0,{playing:false});
  modalOpen('pause',copy.pause,`<p><strong>${modes[mode].name}</strong> · ${detail()}</p>
    <button id="resume" class="primary">${copy.resume}</button>
    ${balance&&!m.local?`<button id="ride" class="option"><span>${rideTitle}</span><b>${rideName[ride]} ›</b></button>
    <p id="rideHelp">${rideHelp(ride,m.open,isTouch,inputs.driveHint())}</p>`:''}
    <button class="action" id="how">${copy.controls}</button>
    <button class="action" id="opts">${copy.settings}</button>
    <button class="action" id="again">${duel()?copy.restartDuel:copy.restartMatch}</button>
    <button class="action" id="exit">${copy.mainMenu}</button>`);
  if(balance&&!m.local)bind('ride',()=>{
    cycleRide();
    $('ride').lastChild.textContent=rideName[ride]+' ›';
    say('rideHelp',rideHelp(ride,m.open,isTouch,inputs.driveHint()));
    $('ride').focus({preventScroll:true});
  });
  bind('resume',resume);bind('again',start);bind('exit',toMenu);bind('opts',()=>settings());bind('how',guide);
}
function resume(){
  dismiss();inputs.clear();last=performance.now();acc=0;state='playing';sound.unlock();
}
function finish(){
  show('skipScene',false);
  state='end';sound.update(0,{playing:false});inputs.clear();
  let title=m.local?(m.winner?copy.p2Wins:copy.p1Wins):m.winner===0?copy.victory:copy.cpuWins;
  let points=m.score.join(' – '),summary=modes[mode].name+' · '+(m.local?player+'1 vs '+player+'2':copy.youVsCpu);
  if(m.premier){
    title=m.winner?copy.coralWins:copy.blueWins;
    summary='Premier · '+(openSea()?maps[prefs.map][0]:'Neon Bay')+(m.overtime?' · '+copy.goldenGoal:'');
  }
  if(timed()){
    const s=m.score[0],k=recordKey(),record=s>prefs[k];title=record?copy.newRecord:copy.timesUp;
    prefs[k]=Math.max(prefs[k],s);save();points=s+' pts';
    if(duel()&&!second()){
      modalOpen('end',copy.p2STurn,`<div class="result duelResult">${player}1 · ${points}</div><p style="text-align:center">${player}2 · ${copy.beat} <strong>${s} pts</strong></p><button class="primary" id="pass">${copy.startP2STurn}</button><button class="action" id="exit">${copy.mainMenu}</button>`,false);
      bind('pass',()=>{firstScore=s;start(true);});bind('exit',toMenu);return;
    }
    summary=(mode===3?copy.wave+' '+m.demolition.stage+' · '+m.demolition.cleared+'/'+m.demolition.goal+(m.open?' ' + copy.forts+' · ':' ' + copy.blocks+' · '):'')+copy.best+' · '+prefs[k]+' pts';
  }
  if(second()){
    const s=m.score[0];
    title=s===firstScore?copy.draw:s>firstScore?copy.p2Wins:copy.p1Wins;
    points=player+'1 · '+firstScore+' &nbsp; / &nbsp; '+player+'2 · '+s;
    summary=modes[mode].name+' · '+maps[prefs.map][0]+' · '+copy.best+' '+prefs[recordKey()]+' pts';
  }
  modalOpen('end',title,`<div class="result${duel()?' duelResult':''}">${points}</div><p style="text-align:center">${summary}</p><button id="again" class="primary">${copy.playAgain}</button><button class="action" id="exit">${copy.mainMenu}</button>`,false);
  bind('again',start);bind('exit',toMenu);
}
function noticeFor(text,duration=1){notice=text;expiry=m.time+duration;}
function emit(name,id=0,pos){
  const human=id===0||m?.local&&id===1;
  if(name==='spring'){
    if(human){noticeFor(ITEMS.spring.name,.74);sound.event('perfect',id);}
    return;
  }
  if(name==='unsteady'||name==='righted'){
    // A personal cue points to the required lean direction. In shared
    // play keep separate channels for P1 and P2, with the arrows on screen.
    if(human&&!(m.ride==='assist'&&name==='unsteady'))sound.event(name,id,{pan:m.local?(id?.68:-.68):name==='unsteady'?pos.correction*.88:0,
      volume:m.local?.76:1});
    return;
  }
  if(name==='rollTick'||name==='rollStart'){
    if(human)sound.event(name,id,{pan:m.local?(id?.42:-.42):0,volume:m.local?.78:1,step:pos.rollIndex});
    return;
  }
  if(name==='smashHull'){sound.event('hit',0);view.event('smash',0,pos);return;}
  const scored=name==='point'&&m.mode===1;
  if(scored){
    celebration.start(m);
    say('goalAnnouncement',copy.goal+' · '+(m.winner===0?copy.blue:copy.coral)+' · '+m.score.join(' – '));
  }
  if(name==='point'&&(scored||m.open))sound.event('goalCrowd');
  let field=null;
  if((m.premier||m.open)&&pos&&Number.isFinite(pos.x+pos.z)&&name!=='point'){
    const dx=pos.x-m.ps[0].x,dz=pos.z-m.ps[0].z;
    const distance=Math.hypot(dx,dz);
    const side=usesHelm(m,m.ps[0])&&!wide()?dx*Math.cos(view.heading)-dz*Math.sin(view.heading):dx;
    field={pan:clamp((m.local?pos.x:side)/22,-.82,.82),volume:m.local?.85:.19+.81/(1+(distance/15)**2)};
  }
  if(m.balance&&field){
    if(name==='splash'&&pos.landing>0)field.force=pos.landing;
    if((name==='smash'||name==='hit')&&pos===m.b){
      field.force=clamp(Math.hypot(pos.vx,pos.vy,pos.vz)/(m.mode===0?29:43),0,1);
    }
    if(field.force!==undefined)field.volume*=.47+.62*field.force;
  }
  const soundName=name==='dodge'&&pos?.dodgeStyle==='normal'?'hullThrust':name;
  if(!scored&&(name!=='loot'||human))sound.event(soundName,m.premier&&pos===m.ps[id]?id%2:id,field);
  view.event(name,id,pos,field?.volume??1,field?.force);
  if(m.open){
    const who=id===0||m.local&&id===1;
    if(name==='loot'&&who&&!m.local&&!pos.rollQueued&&pos.item)noticeFor(ITEMS[pos.item].name+' · ✓',.72);
    if(name==='catch'&&who)noticeFor(copy.aimAndUseAgain,1.38);
    if(name==='knockout'&&(pos.struckBy===0||m.local&&pos.struckBy===1))noticeFor(copy.knockout,.87);
    if(m.balance&&who&&(name==='capsize'||name==='knockout'))expiry=0;
    if(name==='block'&&who)noticeFor(m.balance?ITEMS.shield.name:copy.shield,.63);
    if(name==='perfect'&&who)noticeFor(crestWin,.74);
    if(name==='landBoost'&&who)noticeFor(crestKick,.56);
    if(name==='surf'&&who&&(!m.balance||pos.surf>=1))noticeFor(pos.surf<1?copy.waveCleared:copy.surf25Turbo,.74);
    if(name==='armor')noticeFor((id?copy.armor+' −'+pos.damage:copy.fortDown)+'  +'+pos.points,.87);
    if(name==='dry')noticeFor(copy.emptyFindABattery,1.3);
    if(name==='ramSlow')noticeFor(copy.ramWithTurbo,1);
    if(name==='reload')noticeFor(copy.battery+' +'+pos.count,.77);
  }
  if(name==='clash')noticeFor(copy.clash,.75);
  if(name==='overtime')noticeFor(copy.nextGoalWins,3.5);
  if(name==='go')goUntil=m.time+.48;
  if(name==='wave')noticeFor(m.balance?warning:m.open?(m.map==='storm'?copy.breakerJumpOrBoostThrough:copy.waveJumpToRecharge):copy.risingTide,1.35);
  if(name==='smash'&&(!m.premier||m.local||id===0))noticeFor(mode===0?(m.b.hot>1?copy.superSpike:copy.spike):copy.shot,.65);
  if(name==='stage')noticeFor(copy.wave+' '+id+' · '+pos.goal+(m.open?' ' + copy.forts+' · ':' ' + copy.blocks+' · ')+pos.limit.toLocaleString(lang)+' s',1.45);
  if(name==='pickup'&&mode===2){
    const c=m.circuitState;
    if(c.lap!==lastLap){lastLap=c.lap;noticeFor(copy.lap+' '+c.lap+' · Combo · '+c.window.toLocaleString(lang)+' s',1);}
    else noticeFor((c.perfect?copy.bullseye+' ':'')+'+'+(c.gain||100*(c.combo||1))+' pts',.56);
  }
  if(name==='break'&&!m.open&&pos.gold&&m.demolition.cleared<m.demolition.goal)noticeFor(copy.goldBlock+' +'+pos.points,.62);
  if(name==='clear')noticeFor(copy.wave+' '+id+' ✓ +'+pos.points,1.08);
  if(name==='pickup'&&m.mode===1&&(id===0||(id===1&&m.local)))noticeFor(m.local?copy.superBoost+' '+player+(id+1):copy.superBoost,1);
}
function start(pass=false){
  if(booting)return;
  celebration.reset();
  if(!pass){firstScore=null;duelSeed=(Math.random()*4294967296)>>>0;}
  booting=true;dismiss();inputs.clear();state='loading';
  $('loading').className=prefs.map;say('loadingSport',modes[mode].name);say('loadingMap',maps[prefs.map][0]);show('loading',true);
  requestAnimationFrame(()=>requestAnimationFrame(async()=>{
    try{
      m?.dispose();m=null;
      await Promise.all([resortReady,mode===3?prepareDemolition():mode===4?prepareReef(openSea()):null,openSea()&&[1,4,5].includes(mode)?prepareBall():null]);
      view??=createView($('world'));
      if(balance)setSeaSeed(duelSeed);
      m=new Match({balance,jumpStyle,ride:soloRide(),map:prefs.map,mode:mode===4||mode===5?1:mode,premier:mode===5,reef:mode===4,demolition:mode===3?createDemolition(emit,openSea()):null,local,level:prefs.level,waves:prefs.waves,emit,circuit:view.circuit,seed:duelSeed});
      warmBallWorld(m);
      lastLap=1;m.sunset=sunset();notice='';goUntil=expiry=0;
      feature=m.mode===1&&!prefs.reduce?{opening:true,time:0}:null;
      if(m.mode===1)celebration.prepare(prefs.reduce);
      setFrame(true);view.resize();view.draw(m,0,wide(),prefs.reduce,null,feature);hud();
      last=performance.now();acc=0;state='playing';if(document.hidden)pauseMenu();
    }catch(error){
      console.error(error);toMenu();returnTo='home';
      modalOpen('error',copy.graphics,`<p>${copy.webgl}</p><button id="ok" class="action">${copy.back}</button>`);
      bind('ok',back);
    }finally{show('loading',false);booting=false;}
  }));
}
function turbo(el,p){
  el.classList.toggle('aerial',(m.inertia||m.mode===1||m.open)&&p.canFlip&&p.y>.035&&m.phase==='live');
  if(m.inertia)gauges[p.id](p,m,view,p.correction?inputs.leanKey(p.id,p.correction,second()):'');
  const n=Math.round(p.tank);el.querySelector('b').textContent=n;el.querySelector('i').style.transform='scaleX('+n/100+')';
  el.style.borderColor=p.boost?'#efff00':'';el.classList.toggle('charged',p.overdrive>0||p.kickTime>0);
}
function radar(){
  const showMap=!wide()&&!m.local&&!view.replay&&(m.open&&(mode!==0||usesHelm(m,m.ps[0]))||mode===3&&m.demolition.stage>1||m.premier);
  show('radar',showMap);if(!showMap)return;
  const c=$('radar').getContext('2d'),d=m.demolition,p=m.ps[0];
  c.setTransform(1,0,0,1,80,120);c.clearRect(-80,-120,160,240);
  if(m.open){openRadar(c,m);return;}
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
  broadcast(m,prefs.reduce,modes[mode].name,maps[prefs.map][0],prefs.waves?maps[prefs.map][1]:copy.calmWater,feature);
  const closing=feature&&!feature.opening;
  show('skipScene',!!feature||!!celebration.score||!!view.replay);
  $('hud').classList.toggle('victoryLap',!!closing);
  if(closing){
    const title=m.winner?copy.coralWins:copy.blueWins;
    say('eventPlace',title);
    say('eventName',modes[mode].name);
    say('eventWeather',m.score.join('  –  '));
    show('opener',true);
    $('gridBar').style.transform='scaleX('+clamp(feature.time/victoryLap,0,1)+')';
    $('gridTitle').style.opacity='1';
    $('gridTitle').style.transform='none';
  }
  radar();telecast(m,view,wide());equipment(m,isTouch&&!m.local,inputs.itemKey,second(),prefs.reduce);
  if(timed()){
    const c=mode===3?m.demolition:m.circuitState;
    if(mode===3){say('stageName',copy.wave+' '+c.stage);say('progress',Math.min(c.goal,c.cleared)+' / '+c.goal);$('progressBar').style.transform='scaleX('+clamp(c.cleared/c.goal,0,1)+')';}
    const urgent=mode===3&&c.time<=4;
    say('timeNum',c.between?'✓':(urgent?(Math.ceil(10*c.time)/10).toLocaleString(lang,{minimumFractionDigits:1,maximumFractionDigits:1}):Math.ceil(c.time))+' s');say('combo','×'+(c.combo||1));say('ptsNum',c.score+' pts');
    $('timeNum').style.background=c.between?'#00865f':(mode===3?urgent:c.time<=8)?'#ef264c':'';
  }else{
    const score=celebration.score||m.score;
    say('points1',score[0]);say('points2',score[1]);
  }
  turbo($('turbo1'),m.ps[0]);if(m.local)turbo($('turbo2'),m.ps[1]);
  let title='';
  if(!feature&&m.phase==='count')title=String(Math.ceil(m.timer));
  else if(mode===0&&m.phase==='point')title=copy.point+' · '+(m.winner===0?copy.blue:copy.coral);
  else if(m.phase==='live'&&m.time<goUntil)title=copy.go;
  $('hud').classList.toggle('starting',m.phase==='count'&&m.round===0&&m.open&&!prefs.reduce);
  const pop=$('callout');
  pop.classList.toggle('ballStart',!!view.ballCam&&(m.phase==='count'||m.phase==='live'));
  show('callout',!!title);
  if(title!==pop.textContent){pop.textContent=title;pop.classList.remove('bump');void pop.offsetWidth;pop.classList.add('bump');}
  show('message',m.time<expiry&&!title&&m.phase==='live');say('message',notice);
  const tip=usesHelm(m,m.ps[0])?rideHint(m.ride,m.open,isTouch,inputs.driveHint()):balance&&m.phase==='count'&&inputs.driveHint()||(m.balance?balanceHint(isTouch&&!m.local,m.local,inputs.leanKey(0,0,second()),m.local&&inputs.leanKey(1,0)):m.open?(m.local&&m.mode===1?copy.attackDirections:tips[mode]):mode===3&&isTouch?copy.boostIntoTowerBases:m.local&&m.mode===1?copy.attackDirections:modes[mode].hint);
  show('hint',!(m.balance&&m.ps[0].out>0)&&m.round===0&&(m.phase==='count'||m.playTime<2.1)&&(mode!==3||!m.score[0]));say('hint',tip);
  if(view.ballCam){show('direction',false);return;}
  const o=mode===3?m.demolition.target:mode===2?m.circuitState.target:mode===0&&m.showLanding()?m.landing():m.b;
  let arrow=false;
  if(o&&m.phase==='live'&&!m.local&&!wide()&&!view.replay&&!m.ps[0].out){
    if(usesHelm(m,m.ps[0])){
      show('direction',targetCue($('direction'),m,view,o,isTouch));
      return;
    }
    const s=view.project(o.x,m.mode===1?m.b.y:1,o.z),x=s.x/innerWidth,y=s.y/innerHeight;
    if(x<.03||x>.97||y<.025||y>.96||s.depth>1){
      arrow=true;const e=$('direction'),u=o.x-m.ps[0].x,v=o.z-m.ps[0].z;
      if(e.classList.contains('bearing')){
        e.classList.remove('bearing');delete e.dataset.icon;
        e.innerHTML='<svg><use href="#i-jump"/></svg>';
      }
      e.style.left=clamp(x*100,6,94)+'%';e.style.top=clamp(y*100,16,90)+'%';e.style.transform='translate(-50%,-50%) rotate('+Math.atan2(u,-v)+'rad)';
    }
  }
  show('direction',arrow);
}
function full(){
  try{const task=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();task?.catch(()=>{});}catch{}
}
function camera(){
  if(m?.local||!m)return;
  changeCamera();save();noticeFor(cameraName(),.85);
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
    if(key==='KeyQ')moveMap(-1);
    if(key==='KeyE')moveMap(1);
    if(key==='ArrowLeft'||key==='KeyA')pick(-1);
    if(key==='ArrowRight'||key==='KeyD')pick(1);
    if(['ArrowUp','ArrowDown','KeyW','KeyS'].includes(key)){
      if(!timed())local=!local;
      else if(openSea())turns=!turns;
      homeMode();
    }
    if(['Space','Enter','KeyP'].includes(key))start();
    return;
  }
  if(state==='playing'){
    if(key==='Enter'&&!$('skipScene').hidden){skipScene();return;}
    if(key==='KeyP'||(!pad&&key==='Escape'))pauseMenu();
    if(key==='KeyC')camera();
    if(key==='KeyV')cycleRide();
    if(key==='KeyR')start();
  }
}
function skipScene(){
  if(state!=='playing'||$('skipScene').hidden)return;
  if(feature){
    if(!feature.opening)finish();
    feature=null;
  }else if(celebration.score){
    celebration.reset();
    startReplay();
  }else if(m.phase==='point'&&m.mode===1){
    // Simulate only the remainder of the dead ball, never a live step.
    m.step(m.timer);
  }
  show('skipScene',false);
  inputs.clear();
}
function startReplay(){
  m.timer=prefs.reduce?0:view.replayLength(m);
  if(m.timer>0)sound.event('wipe');
}
function present(dt){
  if(feature){
    feature.time+=dt;
    if(prefs.reduce||feature.time>=(feature.opening?establishing:victoryLap)){
      const closing=!feature.opening;
      feature=null;
      if(closing){finish();return true;}
    }else{
      view.draw(m,dt,wide(),false,null,feature);
      hud();
      return true;
    }
  }
  if(celebration.score){
    const goal=celebration.update(m,dt,prefs.reduce);
    if(goal){
      if(goal.reveal){view.draw(m,0,wide(),prefs.reduce,celebration.score);hud();}
      return true;
    }
    startReplay();
    if(m.timer>0){
      view.draw(m,0,wide(),prefs.reduce);
      hud();
      return true;
    }
  }
  return false;
}
function frame(now){
  const dt=clamp((now-last)/1000,0,.115);last=now;
  inputs.poll();
  if(state==='playing'){
    if(present(dt)){
      sound.update(dt,{playing:false});
      inputs.endStep();
      requestAnimationFrame(frame);
      return;
    }
    acc+=dt;
    while(acc+1e-9>=DT&&m.phase!=='over'){
      m.step(DT,inputs.read(0,m.local,second(),usesHelm(m,m.ps[0])),m.local?inputs.read(1,true):undefined);
      if(m.mode===1)view.record(m);
      inputs.endStep();acc=Math.max(0,acc-DT);
      if(celebration.score){acc=0;break;}
    }
    const p=m.ps[0];
    sound.update(dt,{playing:m.phase!=='over'&&!celebration.score,speed:clamp(Math.hypot(p.vx,p.vz)/(m.open&&m.mode===1?44:21.8),0,1),boost:(p.boost||p.kickTime>0)&&m.phase==='live',air:Math.min(1,p.y*.52),carve:p.carve*Math.sign(p.turnLoad)});
    if(celebration.score)celebration.update(m,0,prefs.reduce);
    if(m.phase==='over'&&m.mode===1&&!prefs.reduce)feature={opening:false,time:0};
    view.draw(m,dt,wide(),prefs.reduce,celebration.score,feature);
    hud();
    if(m.phase==='over'&&!feature)finish();
  }
  requestAnimationFrame(frame);
}
say('skipScene',t('Skip','Omitir','Passer','Pular','Überspringen','Пропустить','跳过','スキップ','건너뛰기','تخطّ'));
bind('skipScene',skipScene);
bind('mapPrev',()=>moveMap(-1));bind('mapNext',()=>moveMap(1));bind('mapChoice',mapMenu);
bind('pads',padPanel);bind('play',start);bind('guide',guide);bind('prefs',()=>settings());bind('close',back);
for(const i of lineup){
  const n=document.createElement('button');n.id='sport-'+i;n.className='sport-card';
  n.innerHTML=sportArt(i)+'<span>'+modes[i].name+'</span>';
  n.setAttribute('aria-label',modes[i].name);n.title=modes[i].rule;
  $('sports').appendChild(n);bind(n.id,()=>homeMode(i));
}
bind('solo',()=>{turns=false;homeMode();});bind('duel',()=>{turns=true;homeMode();});
bind('cpu',()=>{local=false;homeMode();});bind('local',()=>{local=true;homeMode();});
bind('screen',full);bind('cam',camera);bind('pause',pauseMenu);bind('audio',()=>{prefs.mute=!prefs.mute;config();});
dialog.oncancel=e=>{e.preventDefault();back();};
dialog.onclick=e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)back();}};
function interrupt(){inputs.clear();if(state==='playing')pauseMenu();}
addEventListener('blur',interrupt);document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt();});
addEventListener('gamepaddisconnected',interrupt);
$('world').addEventListener('webglcontextlost',e=>{e.preventDefault();interrupt();});
$('world').addEventListener('webglcontextrestored',()=>{if(view&&m)view.draw(m,0,wide(),prefs.reduce,celebration.score,feature);});
addEventListener('resize',()=>{if(m&&state!=='playing'&&view)view.draw(m,0,wide(),prefs.reduce,celebration.score,feature);});
for(let i=0;i<27;i++){
  const n=document.createElement('i'),r=Math.random;
  n.style.cssText='left:'+(38+62*r())+'%;top:'+(52+48*r())+'%;--sz:'+(2+5*r())+'px;--vx:'+(r()-.53)*24+'vw;--vy:-'+(4+r()*17)+'vh;--duration:'+(1.6+r()*3)+'s;--start:-'+r()*5+'s';
  $('foam').appendChild(n);
}
homeMode();config();setFrame(false);requestAnimationFrame(frame);
if(__LAB__)window.lab={get match(){return m},get view(){return view},get state(){return state},get feature(){return feature;},step(seconds){
  feature=null;
  for(let i=0;i<seconds/DT&&m.phase!=='over';i++){m.step(DT,inputs.read(0,m.local,second(),usesHelm(m,m.ps[0])),m.local?inputs.read(1,true):undefined);if(m.mode===1)view.record(m);inputs.endStep();}
  view.draw(m,0,wide(),prefs.reduce,celebration.score);hud();
}};
