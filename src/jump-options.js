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
const spin=t(
  'In manual mode, lean before takeoff to aim. Hold the right stick to spin, jump again to spin faster and center it to brake.',
  'En manual, inclínate antes de saltar para apuntar. Mantén el stick derecho para girar, salta otra vez para girar más rápido y céntralo para frenar.',
  'En manuel, penche-toi avant le saut pour viser. Maintiens le stick droit pour tourner, ressaute pour accélérer la rotation et recentre-le pour freiner.',
  'No modo manual, incline-se antes de saltar para mirar. Segure o analógico direito para girar, salte de novo para girar mais rápido e centralize para frear.',
  'Lehne dich im manuellen Modus vor dem Sprung in die Zielrichtung. Halte den rechten Stick zum Drehen, springe erneut für mehr Drehung und lass den Stick zum Bremsen los.',
  'В ручном режиме наклонись перед прыжком, чтобы задать направление. Удерживай правый стик для вращения, прыгни снова для ускорения и отпусти стик для торможения.',
  '手动模式下，起跳前倾斜艇身瞄准。推住右摇杆旋转，再跳一次加快旋转，松开摇杆减速。',
  '手動モードでは跳ぶ前に艇を傾けて狙います。右スティックを倒し続けて回転、再ジャンプで回転を加速し、中央に戻すと減速します。',
  '수동 모드에서는 점프 전에 기울여 방향을 잡으세요. 오른쪽 스틱을 기울인 채로 회전하고 다시 점프해 회전 속도를 높이세요. 중앙으로 놓으면 감속합니다.',
  'في الوضع اليدوي، مِل قبل القفز للتصويب. أبقِ العصا اليمنى مائلة للدوران، واقفز ثانية لتسريعه وأعد العصا إلى الوسط لإبطائه.'
);
export const jumpHelp='<p><strong>'+jumpTitle+'</strong> · '+explain+' '+spin+'</p>';
export function readJump(){
  try{
    const mode=new URLSearchParams(location.search).get('jump')||localStorage.getItem('splashrush.jump');
    if(mode==='normal')return mode;
  }catch{}
  return 'flip';
}
