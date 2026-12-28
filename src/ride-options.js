import {t} from './i18n.js';

export const rideModes=['manual','assist','map'];
export const rideTitle=t('Solo steering','Pilotaje en solitario','Pilotage solo','Pilotagem solo','Solo-Steuerung','Управление соло','单人操控','ソロ操作','싱글 조작','القيادة الفردية');
export const rideName={
  manual:t('Handlebars','Manillar','Guidon','Guidão','Lenker','Руль','车把','ハンドル','핸들','المقود'),
  assist:t('Auto lean','Inclinación auto.','Inclinaison auto','Inclinação auto','Auto-Neigung','Автонаклон','自动倾斜','自動リーン','자동 기울기','ميل تلقائي'),
  map:t('Map steering','Por mapa','Selon la carte','Pelo mapa','Kartenrichtung','По карте','地图方向','マップ基準','지도 기준','اتجاه الخريطة')
};
const helm=t(
  'Left and right turn the handlebars. Center to hold your heading.',
  'Izquierda y derecha giran el manillar. Suelta el stick para mantener el rumbo.',
  'Gauche et droite tournent le guidon. Relâche le stick pour garder le cap.',
  'Esquerda e direita viram o guidão. Solte o analógico para manter o rumo.',
  'Links und rechts drehen den Lenker. Loslassen hält den Kurs.',
  'Влево и вправо поворачивают руль. Отпусти стик, чтобы держать курс.',
  '左右转动车把，松开摇杆保持航向。','左右でハンドルを切り、離すと進行方向を保ちます。',
  '좌우로 핸들을 돌리고 놓으면 방향이 유지됩니다.','حرّك المقود يمينًا أو يسارًا وأفلته لتثبيت الاتجاه.'
);
const auto=t(
  'The rider leans and reacts to a wobble for you. Hard hits can still throw you.',
  'El piloto se inclina y corrige por ti. Un golpe fuerte aún puede tirarte.',
  'Le pilote se penche et corrige pour toi. Un choc violent peut encore te faire tomber.',
  'O piloto se inclina e corrige por você. Uma pancada forte ainda pode derrubar você.',
  'Der Fahrer balanciert selbst. Harte Treffer können dich trotzdem abwerfen.',
  'Гонщик сам держит равновесие. От сильного удара можно упасть.',
  '骑手自动倾斜并恢复平衡。猛烈撞击仍会导致落水。','自動で傾いてバランスを取ります。強い衝撃では転覆します。',
  '자동으로 기울여 균형을 잡아요. 강한 충돌에는 넘어질 수 있어요.','يتولى السائق الميل والتوازن. قد تسقط إذا تعرضت لصدمة قوية.'
);
const map=t('Point the stick where you want to go on the map.','Apunta el stick hacia donde quieras ir en el mapa.',
  'Oriente le stick dans la direction voulue sur la carte.','Aponte na direção desejada no mapa.',
  'Stick in die gewünschte Kartenrichtung bewegen.','Укажи стиком направление на карте.',
  '摇杆指向地图上的行驶方向。','マップ上で進みたい方向にスティックを倒します。','지도에서 가고 싶은 방향으로 스틱을 밀어요.','وجّه العصا في الاتجاه المطلوب على الخريطة.');
const turn=t('Turn','Girar','Tourner','Virar','Lenken','Поворот','转向','旋回','회전','توجيه');
const gas=t('Throttle','Acelerar','Accélérer','Acelerar','Gas','Газ','加速','加速','가속','تسارع');
const stop=t('Brake','Frenar','Freiner','Frear','Bremsen','Тормоз','制动','ブレーキ','제동','فرامل');
const reverseHelp=t(
  'Keep braking after stopping to reverse.',
  'Mantén el freno al parar para dar marcha atrás.',
  'Garde le frein enfoncé à l’arrêt pour reculer.',
  'Mantenha o freio pressionado ao parar para dar ré.',
  'Halte nach dem Anhalten die Bremse zum Rückwärtsfahren.',
  'После остановки удерживай тормоз для заднего хода.',
  '停车后继续按住刹车即可倒车。','停止後もブレーキを押し続けると後退します。',
  '멈춘 뒤에도 브레이크를 누르고 있으면 후진합니다.','استمر في الضغط على الفرامل بعد التوقف للرجوع إلى الخلف.'
);
const lean=t('Balance','Equilibrio','Équilibre','Equilíbrio','Balance','Баланс','平衡','バランス','균형','التوازن');
const aim=t('Aim jump','Dirigir salto','Orienter le saut','Direcionar salto','Sprungrichtung','Направление прыжка','跳跃方向','ジャンプ方向','점프 방향','توجيه القفزة');
const stick=t('Right stick','Stick derecho','Stick droit','Analógico direito','Rechter Stick','Правый стик','右摇杆','右スティック','오른쪽 스틱','العصا اليمنى');
const oval=t('Right oval','Óvalo derecho','Ovale droit','Oval direito','Rechtes Oval','Овал справа','右侧椭圆','右の楕円','오른쪽 타원','البيضاوي الأيمن');
const pitch=t(
  'Lean into turns. Push forward to lower the bow or pull back to raise it.',
  'Inclínate hacia el interior de la curva. Hacia delante bajas la proa y hacia atrás la levantas.',
  'Penche-toi vers l’intérieur du virage. Pousse en avant pour baisser la proue et tire vers toi pour la relever.',
  'Incline-se para dentro da curva. Empurre para a frente para baixar a proa ou puxe para trás para levantá-la.',
  'Lehne dich in die Kurve. Drücke nach vorn, um den Bug zu senken, oder ziehe zurück, um ihn anzuheben.',
  'Наклоняйся внутрь поворота. Наклон вперёд опускает нос, а назад поднимает.',
  '过弯时向内侧倾斜。前推压低艇首，后拉抬高艇首。','カーブの内側に傾けよう。前に倒すと船首が下がり、後ろに倒すと上がります。',
  '커브 안쪽으로 기울이세요. 앞으로 밀면 뱃머리가 내려가고 뒤로 당기면 올라가요.',
  'مِل إلى داخل المنعطف. ادفع للأمام لخفض مقدمة الدراجة أو اسحب للخلف لرفعها.'
);
const airAim=t(
  'In the air, lean in any direction and tap jump again to launch that way.',
  'En el aire, inclínate en cualquier dirección y vuelve a pulsar salto para impulsarte hacia allí.',
  'En vol, penche-toi dans la direction voulue et saute à nouveau pour t’y propulser.',
  'No ar, incline-se em qualquer direção e aperte o salto de novo para se lançar nessa direção.',
  'Neige dich in der Luft in die gewünschte Richtung und drücke erneut die Sprungtaste.',
  'В воздухе наклонись в нужную сторону и снова нажми прыжок для рывка в этом направлении.',
  '在空中向任意方向倾斜，再按一次跳跃键即可向该方向冲刺。','空中で好きな方向に傾けてもう一度ジャンプすると、その方向に飛び出します。',
  '공중에서 원하는 방향으로 기울이고 다시 점프하면 그쪽으로 튀어나가요.',
  'في الهواء، مِل في أي اتجاه واضغط زر القفز مرة أخرى لتنطلق في ذلك الاتجاه.'
);
const touchDrive=t('Drag up to accelerate, down to brake.','Desliza arriba para acelerar y abajo para frenar.',
  'Glisse en haut pour accélérer et en bas pour freiner.','Para cima acelera, para baixo freia.',
  'Nach oben beschleunigen, nach unten bremsen.','Вверх — газ, вниз — тормоз.',
  '上滑加速，下滑刹车。','上で加速、下でブレーキ。','위로 가속하고 아래로 제동해요.','اسحب لأعلى للتسارع ولأسفل للفرملة.');
export function rideHelp(mode,open,touch,pad=''){
  const device=pad||(touch?touchDrive:gas+' W · '+stop+' S · '+turn+' A/D');
  const control=pad?stick:touch?oval:'IJKL (J/L ↔ · I/K ↕)';
  const driving=mode==='map'?map:helm+' '+reverseHelp+' '+device;
  const water=open?' '+(mode==='assist'?auto:pitch):'';
  return driving+water+' · '+control+' · '+airAim;
}
export function rideHint(mode,open,touch,pad){
  const cue=open&&mode!=='assist'?lean:aim;
  if(touch&&!pad)return touchDrive+' · '+oval+' · '+cue;
  return rideName[mode]+' · '+turn+' '+(pad?'L':'A/D')+' · '+(pad||gas+' W · '+stop+' S')+
    ' · '+cue+' '+(pad?'R':'IJKL');
}

// A link starts a one-off comparison. Only an explicit change updates
// the preferred control scheme. Older builds use their own camera setting.
export function readRide(){
  const requested=new URLSearchParams(location.search).get('ride');
  if(rideModes.includes(requested))return requested;
  try{
    const saved=localStorage.getItem('splashrush.ride');
    if(rideModes.includes(saved))return saved;
  }catch{}
  return 'manual';
}

export const ballView=t('Ball cam','Cámara de balón','Caméra ballon','Câmera da bola','Ballkamera','Камера мяча','球视角','ボールカメラ','공 카메라','كاميرا الكرة');
export const chaseView=t('Chase cam','Cámara de moto','Caméra de poursuite','Câmera de perseguição','Verfolgerkamera','Камера пилота','追尾视角','追従カメラ','추적 카메라','كاميرا المطاردة');

export function readBallCam(){
  const requested=new URLSearchParams(location.search).get('camera');
  if(requested==='ball'||requested==='chase')return requested==='ball';
  try{return localStorage.getItem('splashrush.camera')!=='chase';}catch{return true;}
}
