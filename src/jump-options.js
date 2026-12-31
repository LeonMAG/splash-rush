import {t} from './i18n.js';

export const jumpTitle=t('Double jump','Doble salto','Double saut','Salto duplo','Doppelsprung','Двойной прыжок','二段跳','二段ジャンプ','더블 점프','قفزة مزدوجة');
export const jumpName={
  flip:t('Directional flip','Pirueta dirigida','Flip dirigé','Giro direcionado','Richtungssalto','Направленное сальто','定向翻转','方向フリップ','방향 회전','شقلبة موجهة'),
  normal:t('Hull thrust','Impulso del casco','Poussée de coque','Impulso do casco','Rumpfschub','Толчок от корпуса','船体推力','艇底ブースト','선체 추진','دفع الهيكل')
};
const explain=t(
  'Jump again in the air. Lean to aim a flip or release the lean controls to rise. Hull thrust pushes perpendicular to the deck.',
  'Vuelve a saltar en el aire. Inclínate para apuntar la pirueta o suelta los controles de inclinación para subir. El impulso del casco es perpendicular a la base.',
  'Saute à nouveau en vol. Penche-toi pour orienter le flip ou relâche les commandes d’inclinaison pour monter. La poussée est perpendiculaire à la coque.',
  'Pule de novo no ar. Incline-se para mirar o giro ou solte os controles de inclinação para subir. O impulso é perpendicular ao casco.',
  'Springe in der Luft erneut. Bestimme mit der Neigung die Richtung des Saltos oder lass die Neigungssteuerung zum Aufsteigen los. Der Rumpfschub wirkt senkrecht zum Rumpf.',
  'Прыгни в воздухе ещё раз. Наклонись в сторону сальто или отпусти управление наклоном, чтобы подняться. Толчок идёт перпендикулярно днищу.',
  '空中再次跳跃。倾斜艇身瞄准翻转方向，松开倾斜控制则向上跳。船体推力垂直于船底。',
  '空中でもう一度ジャンプ。艇を傾けてフリップの方向を決め、傾きの操作をやめると上昇します。艇底ブーストは艇底に垂直に働きます。',
  '공중에서 다시 점프하세요. 기울여 회전 방향을 정하거나 기울이기 조작을 멈춰 상승하세요. 선체 추진은 바닥에 수직입니다.',
  'اقفز مجددًا في الهواء. مِل لتوجيه الشقلبة أو اترك أدوات الميل للصعود. يتعامد الدفع مع قاع المركبة.'
);
const spin=t(
  'In manual mode, lean before takeoff to aim. Keep leaning to spin, jump again to spin faster and release the lean controls to slow the turn.',
  'En manual, inclínate antes de saltar para apuntar. Mantén la inclinación para girar, salta otra vez para girar más rápido y suelta los controles de inclinación para frenar el giro.',
  'En manuel, penche-toi avant le saut pour viser. Garde l’inclinaison pour tourner, ressaute pour accélérer la rotation et relâche l’inclinaison pour ralentir.',
  'No modo manual, incline-se antes de saltar para mirar. Mantenha a inclinação para girar, salte de novo para girar mais rápido e solte os controles de inclinação para desacelerar o giro.',
  'Lehne dich im manuellen Modus vor dem Sprung in die Zielrichtung. Halte die Neigung zum Drehen, springe erneut für eine schnellere Drehung und lass die Neigungssteuerung zum Abbremsen los.',
  'В ручном режиме наклонись перед прыжком, чтобы задать направление. Удерживай наклон для вращения, прыгни снова для ускорения и отпусти управление наклоном, чтобы замедлить вращение.',
  '手动模式下，起跳前倾斜艇身瞄准。持续倾斜可旋转，再跳一次加快旋转，松开倾斜控制可减慢旋转。',
  '手動モードでは跳ぶ前に艇を傾けて狙います。傾け続けると回転し、再ジャンプで回転が速くなります。傾きの操作をやめると回転が遅くなります。',
  '수동 모드에서는 점프 전에 기울여 방향을 잡으세요. 계속 기울이면 회전하고 다시 점프하면 더 빨라져요. 기울이기 조작을 멈추면 회전이 느려져요.',
  'في الوضع اليدوي، مِل قبل القفز للتصويب. حافظ على الميل للدوران، واقفز ثانية لتسريعه واترك أدوات الميل لإبطائه.'
);
export const jumpHelp='<p><strong>'+jumpTitle+'</strong> · '+explain+' '+spin+'</p>';
export function readJump(){
  try{
    const mode=new URLSearchParams(location.search).get('jump')||localStorage.getItem('splashrush.jump');
    if(mode==='normal')return mode;
  }catch{}
  return 'flip';
}
