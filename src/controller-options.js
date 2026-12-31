import {t} from './i18n.js';

export const controllerTitle=t('Controller','Mando','Manette','Controle','Controller','Геймпад','手柄','コントローラー','컨트롤러','يد التحكم');
export const controllerNames={
  auto:t('Auto','Automático','Auto','Automático','Automatisch','Авто','自动','自動','자동','تلقائي'),
  xbox:'Xbox',
  switch:'Switch Pro',
  classic:t('Classic','Clásico','Classique','Clássico','Klassisch','Классика','经典','クラシック','클래식','كلاسيكي')
};
export const controllerModes=Object.keys(controllerNames);
const storageKey='splashrush.controller';
export function readController(){
  try{
    const requested=new URLSearchParams(location.search).get('pad');
    if(controllerModes.includes(requested))return requested;
  }catch{}
  try{
    const saved=localStorage.getItem(storageKey);
    if(controllerModes.includes(saved))return saved;
  }catch{}
  return 'auto';
}
export function nextController(current){
  const next=controllerModes[(controllerModes.indexOf(current)+1)%controllerModes.length];
  try{localStorage.setItem(storageKey,next);}catch{}
  return next;
}

// Browser mapping describes the control indices. The device name can still
// identify Nintendo lettering on pads with the standard web mapping.
export function controllerFamily(p){
  const id=p.id||'';
  if(/switch|joy-con|057e/i.test(id))return 'ns';
  if(/xinput|xbox|045e/i.test(id))return 'xbox';
  if(/pro controller/i.test(id))return 'ns';
  if(/dualshock|dualsense|054c|playstation/i.test(id))return 'ps';
  if(/gamesir|nova lite/i.test(id))return 'raw';
  return /wireless controller/i.test(id)?'ps':'raw';
}
export function controllerLayout(p,choice){
  if(choice!=='auto')return choice;
  if(!p)return 'xbox';
  const family=controllerFamily(p);
  if(family==='ns')return 'switch';
  if(family==='ps')return 'classic';
  return p.mapping==='standard'||family==='xbox'||/gamesir|nova lite/i.test(p.id)?'xbox':'classic';
}
