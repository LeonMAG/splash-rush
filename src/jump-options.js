import {t} from './i18n.js';

export const jumpTitle=t('Double jump','Doble salto','Double saut','Salto duplo','Doppelsprung','Двойной прыжок','二段跳','二段ジャンプ','더블 점프','قفزة مزدوجة');
export const jumpName={
  flip:t('Directional flip','Pirueta dirigida','Flip dirigé','Giro direcionado','Richtungssalto','Направленное сальто','定向翻转','方向フリップ','방향 회전','شقلبة موجهة'),
  normal:t('Hull thrust','Impulso del casco','Poussée de coque','Impulso do casco','Rumpfschub','Толчок от корпуса','船体推力','艇底ブースト','선체 추진','دفع الهيكل')
};
const explain=t(
  'Jump again in the air. Aim a flip with the right stick or center it to rise. Hull thrust pushes perpendicular to the deck.',
  'Vuelve a saltar en el aire. Apunta la pirueta con el stick derecho o céntralo para subir. El impulso del casco es perpendicular a la base.',
  'Ressaute en vol. Oriente le flip au stick droit ou centre-le pour monter. La poussée est perpendiculaire à la coque.',
  'Pule de novo no ar. Mire com o analógico direito ou centralize para subir. O impulso é perpendicular ao casco.',
  'Springe in der Luft erneut. Richte den Salto mit dem rechten Stick aus oder lass ihn zum Aufsteigen los. Rumpfschub wirkt senkrecht zum Boden des Jetskis.',
  'Прыгни в воздухе ещё раз. Правый стик задаёт сальто, в центре — прыжок вверх. Толчок идёт перпендикулярно днищу.',
  '空中再次跳跃。用右摇杆控制翻转方向，回中则向上跳。船体推力垂直于船底。',
  '空中でもう一度ジャンプ。右スティックで回転方向を選び、中央で上昇。艇底ブーストは艇底に垂直に働きます。',
  '공중에서 다시 점프하세요. 오른쪽 스틱으로 회전 방향을 정하고 중앙에 두면 상승합니다. 선체 추진은 바닥에 수직입니다.',
  'اقفز مجددًا في الهواء. وجّه الشقلبة بالعصا اليمنى أو اتركها في المنتصف للصعود. يتعامد الدفع مع قاع المركبة.'
);
export const jumpHelp='<p><strong>'+jumpTitle+'</strong> · '+explain+'</p>';
export function readJump(){
  try{
    const mode=new URLSearchParams(location.search).get('jump')||localStorage.getItem('splashrush.jump');
    if(mode==='normal')return mode;
  }catch{}
  return 'flip';
}
