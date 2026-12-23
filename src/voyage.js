import {ITEMS,itemPool} from './items.js';
import {crestDistance} from './swell.js';
const $=id=>document.getElementById(id);
export const maps={
  coast:['Costa Coral','Oleaje medio','Salta sobre la cresta para recargar el turbo.'],
  lagoon:['Lago Esmeralda','Aguas tranquilas','Un lago de montaña para practicar tiros y trazadas.'],
  storm:['Cabo Tormenta','Mar bravo','Salta o corta la ola de frente con el turbo. Si te alcanza de lado, puedes volcar.'],
  classic:['Estadios clásicos','Reglas originales','Vuelve a las piscinas y al estadio de Bahía Neón.']
};
export const rules=[
  'Devuelve el balón en la pista corta y llega a cinco puntos. Apunta al recibir y salta para rematar. Las turbinas devuelven los tiros extremos. El círculo de recepción ya tiene en cuenta ese desvío.',
  'Marca tres goles en la portería rival. Las turbinas laterales curvan el balón hacia dentro. Choca de frente con el turbo a máxima velocidad para derribar al rival.',
  'Pasa por los aros en orden. Cada aro vale 100 puntos y el diamante central añade 50 antes del multiplicador. Encadena hasta ×5 y gana un segundo cada cinco aros.',
  'Rompe las fortalezas antes de que se agote el tiempo. Cada embestida con turbo consume una carga. En el aire quitas dos capas por el precio de una. Las baterías verdes recargan dos cargas. Un golpe vale 100 puntos, o 300 si derriba la fortaleza. Encadena ataques para multiplicar el premio.',
  'Marca tres goles usando los flotadores como bandas. Las turbinas devuelven el balón. Apunta y pulsa salto otra vez en el aire para cambiar de dirección.',
  'Dos contra dos durante dos minutos. Cada equipo lleva un compañero automático. En caso de empate, decide el siguiente gol. Las turbinas devuelven el balón. Embiste de frente a máxima velocidad con turbo para derribar al rival.'
];
export const tips=[
  'Busca la sombra. Salta al recibir y vuelve a saltar para rematar.',
  'Marca 3 goles. Usa el aire de las bandas para curvar tus tiros.',
  'Atraviesa el diamante central para sumar 50 puntos extra por aro.',
  'Embiste con turbo. Salta para romper dos capas y recoge baterías verdes.',
  'Usa los flotadores y las turbinas para marcar de rebote.',
  'Ataca la portería coral. Recoge una caja y guarda su objeto.'
];
const desc={turbo:'Turbo ilimitado',shield:'Protege de golpes y olas',titan:'Más tamaño y alcance',ram:'Derriba a menor velocidad',pulse:'Amplía el golpeo',magnet:'Atrapa el balón al tocarlo'};
const shape={
  turbo:'M15 2 4 14h7l-2 8 11-13h-7z',
  shield:'M12 2 3 6v5q1 7 9 11 8-4 9-11V6Z M8 11l3 3 5-6',
  titan:'M4 10V4h6M4 4l6 6m4 0 6-6m0 6V4h-6m0 10 6 6m0-6v6h-6m-4-6-6 6m0-6v6h6',
  ram:'M3 5l8 7-8 7M12 5l8 7-8 7',
  pulse:'M9 8q-5 4 0 8m6-8q5 4 0 8M6 4q-9 8 0 16M18 4q9 8 0 16M12 12h.2',
  magnet:'M3 4v9a9 9 0 0 0 18 0V4h-6v9a3 3 0 0 1-6 0V4ZM3 9h6m6 0h6'
};
const icon=k=>'<svg viewBox="0 0 24 24"><path d="'+shape[k]+'"/></svg>';
export function fieldGuide(mode,map,waves){
  if(mode===3)return '<p>La bonificación por salto es de 100 puntos. Conecta impactos en menos de 4,5 s para llegar a ×5. Cada carga que conserves al pasar de ronda suma otros 100 puntos.</p>';
  const list=itemPool(mode>3?1:mode,map,waves);
  return '<p>Las cajas flotantes guardan un objeto. Actívalo con <kbd>Q</kbd>, <kbd>.</kbd> para J2 o el botón de objeto del mando (<kbd>LB</kbd> por defecto).'+(list.includes('magnet')?' Con el imán, apunta y pulsa de nuevo para lanzar.':'')+'</p><div class="objectList">'+list.map(k=>'<div>'+icon(k)+'<span><b>'+ITEMS[k].name+'</b> · '+ITEMS[k].duration.toLocaleString('es')+' s<br>'+desc[k]+'</span></div>').join('')+'</div>';
}
export function equipment(m,touch,itemKey,second){
  const show=m.open&&m.mode!==3&&m.phase!=='point';
  for(let i=0;i<2;i++){
    const p=m.ps[i],node=$('item'+(i+1)),k=p.active||p.item,held=m.b.owner===p.id;
    const available=!!(show&&(i===0||m.local));
    node.hidden=!available||!k&&!p.out&&!p.tumble;
    if(!i&&touch){
      const b=$('itemTouch');b.hidden=!available;
      b.classList.toggle('ready',!!p.item||held);
      if(b.dataset.icon!==(k||'')){b.dataset.icon=k||'';b.innerHTML=k?icon(k):'Objeto';}
    }
    if(node.hidden)continue;
    const button=itemKey(second?1:i,second);
    const key=touch?'Toca':(i?'.':second?'Q o .':'Q')+(button?' / '+button:'');
    let html='';
    if(p.out>0||p.tumble>0)html='<b>'+(p.out>0?'Reapareces':'Vuelco')+' · '+(p.out||p.tumble).toFixed(1)+' s</b>';
    else{
      const title=held?'Lanzar':ITEMS[k].name;
      const sub=held?'Apunta · '+key:p.active?desc[k]:key+' · Usar';
      html=icon(k)+'<span><strong>'+title+'</strong><small>'+sub+'</small></span>';
    }
    if(node._html!==html){node._html=html;node.innerHTML=html;}
    node.style.setProperty('--time',String(held?Math.max(0,1-p.carry/2.4):p.active?p.itemTime/ITEMS[k].duration:1));
  }
  const d=m.demolition,slot=$('charge');
  slot.hidden=!(m.open&&m.mode===3);
  if(!slot.hidden){
    const text='Cargas '+d.charges+' / '+d.maxCharges;
    if(slot.textContent!==text)slot.textContent=text;
    slot.classList.toggle('dry',!d.charges);
  }
}
// Radar uses metres so every symbol lines up with its actual point of contact.
export function openRadar(c,m){
  c.save();
  const scale=110/m.halfZ,x=m.halfX*scale;
  c.beginPath();c.roundRect(-x,-110,2*x,220,16);c.fillStyle='#135299ad';c.fill();
  c.strokeStyle='#76faffbd';c.lineWidth=1.8;c.stroke();c.clip();
  const dot=(o,r,col)=>{
    c.beginPath();c.arc(o.x*scale,o.z*scale,r,0,Math.PI*2);c.fillStyle=col;c.fill();
  };
  if(m.mode<2){
    c.fillStyle='#a1faff96';c.fillRect(-x,-1,2*x,2);
    if(m.mode===1){
      c.fillStyle='#ff6761';c.fillRect(-19,-110,38,5);
      c.fillStyle='#36cfff';c.fillRect(-19,105,38,5);
      if(m.reef)for(const o of m.reefs)dot(o,5,'#ffa94e');
    }
  }
  if(m.wave&&m.map!=='lagoon'){
    const z=-crestDistance(0,0,m.time)*scale;
    c.fillStyle=m.map==='storm'?'#ffdab6bb':'#6dffff88';c.fillRect(-x,z-4,2*x,8);
  }
  for(const d of m.drops)if(!d.wait)dot(d,2.7,'#ffc1ff');
  if(m.mode===3){
    const d=m.demolition;
    for(const f of d.forts)if(f.hp>0)dot(f,5.6+f.hp,'#ff815e');
    for(const cell of d.cells)if(cell.wait<=0)dot(cell,5.5,'#64ff99');
    if(d.target){c.beginPath();c.arc(d.target.x*scale,d.target.z*scale,13,0,Math.PI*2);c.lineWidth=2;c.strokeStyle='#fffe47';c.stroke();}
  }else if(m.mode===2){
    const s=m.circuitState;if(s.next)dot(s.next,4,'#b1fdff');if(s.target)dot(s.target,8,'#fffd24');
  }
  for(const p of m.ps){
    if(p.out>0||m.mode>=2&&p.id)continue;
    c.save();c.translate(p.x*scale,p.z*scale);c.rotate(p.angle);
    c.beginPath();c.moveTo(0,-11);c.lineTo(7,8);c.lineTo(0,5);c.lineTo(-7,8);c.closePath();
    c.fillStyle=p.id%2?'#ff5667':'#29caff';c.strokeStyle=p.id?'#040a39':'white';c.lineWidth=3.5;c.stroke();c.fill();c.restore();
  }
  if(m.mode<2){dot(m.b,8,'#061242');dot(m.b,6,'#fff');}
  c.restore();
}
