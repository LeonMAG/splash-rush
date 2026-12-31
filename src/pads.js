import {controllerFamily,controllerLayout,controllerNames} from './controller-options.js';
import {t} from './i18n.js';
const balance=typeof __BALANCE__!=='undefined'&&__BALANCE__;
export const brakeLabel=balance?t("Brake","Freno","Frein","Freio","Bremse","Тормоз","刹车","ブレーキ","브레이크","فرامل"):'';
// The browser reports logical controls, not the USB or Bluetooth transport.
export const labels={
  left:t("Left", "Izquierda", "Gauche", "Esquerda", "Links", "Влево", "左", "左", "왼쪽", "يسار"),
  right:t("Right", "Derecha", "Droite", "Direita", "Rechts", "Вправо", "右", "右", "오른쪽", "يمين"),
  up:t("Up", "Arriba", "Haut", "Cima", "Oben", "Вверх", "上", "上", "위", "أعلى"),
  down:t("Down", "Abajo", "Bas", "Baixo", "Unten", "Вниз", "下", "下", "아래", "أسفل"),
  jump:t("Jump / confirm", "Salto / aceptar", "Saut / valider", "Pular / confirmar", "Sprung / OK", "Прыжок / ОК", "跳跃 / 确认", "ジャンプ / 決定", "점프 / 확인", "قفز / تأكيد"),
  boost:t("Boost", "Turbo", "Turbo", "Turbo", "Turbo", "Турбо", "加速", "ブースト", "부스트", "توربو"),
  item:t("Item", "Objeto", "Objet", "Item", "Item", "Предмет", "道具", "アイテム", "아이템", "أداة"),
  pause:t("Pause", "Pausa", "Pause", "Pausa", "Pause", "Пауза", "暂停", "一時停止", "일시 정지", "إيقاف مؤقت"),
  back:t("Back", "Volver", "Retour", "Voltar", "Zurück", "Назад", "返回", "戻る", "뒤로", "عودة"),
  camera:t("Camera", "Cámara", "Caméra", "Câmera", "Kamera", "Камера", "视角", "カメラ", "카메라", "كاميرا")};
if(balance){
  labels.throttle=t("Throttle","Acelerador","Accélérateur","Acelerador","Gas","Газ","油门","アクセル","가속","دواسة الوقود");
  labels.brake=brakeLabel;
  labels.leanLeft=t("Lean left", "Inclinar a la izquierda", "Pencher à gauche", "Inclinar à esquerda", "Nach links neigen", "Наклон влево", "向左倾斜", "左に傾く", "왼쪽으로 기울이기", "الميل لليسار");
  labels.leanRight=t("Lean right", "Inclinar a la derecha", "Pencher à droite", "Inclinar à direita", "Nach rechts neigen", "Наклон вправо", "向右倾斜", "右に傾く", "오른쪽으로 기울이기", "الميل لليمين");
  labels.leanForward=t("Lean forward","Inclinar hacia delante","Pencher en avant","Inclinar para a frente","Nach vorne neigen","Наклон вперёд","向前倾斜","前に傾く","앞으로 기울이기","الميل للأمام");
  labels.leanBack=t("Lean back","Inclinar hacia atrás","Pencher en arrière","Inclinar para trás","Nach hinten neigen","Наклон назад","向后倾斜","後ろに傾く","뒤로 기울이기","الميل للخلف");
}
export const defaultDriveLabels=balance?['throttle','brake','boost','jump','item']
  .map((key,i)=>['RT','LT','LB','A','X'][i]+' '+labels[key].split(' / ')[0]).join(' · '):'';
const names={standard:t("Web standard", "Estándar web", "Standard web", "Padrão web", "Webstandard", "Веб-стандарт", "网页标准", "ウェブ標準", "웹 표준", "معيار الويب"),xbox:'Xbox / XInput',ps:'PlayStation',ns:'Switch',raw:t("Generic / DirectInput", "Genérico / DirectInput", "Générique / DirectInput", "Genérico / DirectInput", "Generisch / DirectInput", "Общий / DirectInput", "通用 / DirectInput", "汎用 / DirectInput", "일반 / DirectInput", "عام / DirectInput")};
const words={
  dpad: t("D-pad", "Cruceta", "Croix", "Direcional", "Steuerkreuz", "Крестовина", "方向键", "十字キー", "방향 패드", "أزرار الاتجاه"),
  axis: t("A", "E", "A", "E", "A", "О", "轴", "軸", "축", "م"),
  next: t("Next controller", "Otro mando", "Manette suivante", "Outro controle", "Nächstes Gamepad", "Другой геймпад", "下一个手柄", "次のコントローラー", "다음 컨트롤러", "يد التحكم التالية"),
  player: t("P", "J", "J", "J", "S", "И", "玩家", "P", "P", "لاعب "),
  disconnected: t("No controller detected", "Sin mando detectado", "Aucune manette détectée", "Nenhum controle detectado", "Kein Gamepad erkannt", "Геймпад не найден", "未检测到手柄", "未接続", "컨트롤러 없음", "لم يتم العثور على يد تحكم"),
  blocked: t(
    "This browser blocks controllers. Open the game directly in Chrome.",
    "Este navegador no permite leer mandos. Abre el juego directamente en Chrome.",
    "Ce navigateur bloque les manettes. Lance le jeu directement dans Chrome.",
    "Este navegador bloqueia controles. Abra o jogo diretamente no Chrome.",
    "Dieser Browser blockiert Gamepads. Öffne das Spiel direkt in Chrome.",
    "Браузер блокирует геймпады. Открой игру прямо в Chrome.",
    "此浏览器不支持手柄。请直接用 Chrome 打开游戏。",
    "このブラウザでは使えません。Chromeで直接開いてください。",
    "이 브라우저는 컨트롤러를 차단합니다. Chrome에서 직접 여세요.",
    "يحظر المتصفح يد التحكم. افتح اللعبة مباشرة في Chrome."
  ),
  connect: t(
    "Connect a controller, return to the game and press a button. If undetected, switch connection modes or open the link directly in Chrome.",
    "Conecta el mando, vuelve al juego y pulsa un botón. Si no aparece, prueba otro modo de conexión o abre el enlace directamente en Chrome.",
    "Connecte la manette, reviens au jeu et appuie sur un bouton. Si besoin, change de mode de connexion ou ouvre le lien dans Chrome.",
    "Conecte o controle, volte ao jogo e aperte um botão. Se necessário, mude o modo de conexão ou abra o link no Chrome.",
    "Verbinde dein Gamepad und drücke im Spiel eine Taste. Falls nötig, wechsle den Verbindungsmodus oder öffne den Link direkt in Chrome.",
    "Подключи геймпад и нажми кнопку в игре. Если не помогло, смени режим подключения или открой ссылку в Chrome.",
    "连接手柄并返回游戏按任意键。如未检测到，请切换连接模式或直接用 Chrome 打开链接。",
    "接続してゲームに戻り、ボタンを押します。認識しない場合は接続モードを変えるか、Chromeで直接開いてください。",
    "컨트롤러를 연결하고 게임에서 버튼을 누르세요. 인식되지 않으면 연결 방식을 바꾸거나 Chrome에서 직접 여세요.",
    "وصّل يد التحكم ثم ارجع إلى اللعبة واضغط زرًا. إن لم تظهر فجرّب طريقة اتصال أخرى أو افتح الرابط مباشرة في Chrome."
  ),
  bind: t(
    "Select an action, then move the stick or press a button to bind it.",
    "Pulsa una acción y mueve el stick o pulsa el botón que quieras asignar.",
    "Choisis une action, puis bouge le stick ou appuie sur le bouton à associer.",
    "Escolha uma ação e mova o analógico ou aperte um botão.",
    "Wähle eine Aktion und bewege den Stick oder drücke die gewünschte Taste.",
    "Выбери действие и наклони стик или нажми нужную кнопку.",
    "选择操作后移动摇杆或按下要绑定的按钮。",
    "操作を選び、スティックを動かすかボタンを押します。",
    "동작을 선택하고 스틱을 움직이거나 버튼을 누르세요.",
    "اختر إجراءً ثم حرّك العصا أو اضغط الزر المطلوب."
  ),
  assign: t("Bind", "Asignar", "Associer", "Atribuir", "Belegen", "Задать", "绑定", "割り当て", "지정", "تعيين"),
  listen: t(
    "Use a control or select the action again to cancel.",
    "Mueve un control o pulsa de nuevo la acción para cancelar.",
    "Utilise la manette ou reclique sur l’action pour annuler.",
    "Use o controle ou toque na ação de novo para cancelar.",
    "Betätige ein Bedienelement oder wähle die Aktion erneut zum Abbrechen.",
    "Используй геймпад или повтори выбор для отмены.",
    "操作手柄，或再次选择该操作以取消。",
    "入力してください。再選択でキャンセル。",
    "입력하거나 동작을 다시 선택해 취소하세요.",
    "استخدم يد التحكم أو اختر الإجراء مجددًا للإلغاء."
  ),
  assigned: t("Bound", "asignado", "Associé", "Atribuído", "Belegt", "Задано", "已绑定", "設定済み", "지정됨", "تم التعيين"),
  idle: t("Idle", "Sin pulsar", "Au repos", "Em repouso", "Inaktiv", "Нет ввода", "空闲", "入力なし", "대기", "بلا إدخال"),
  count: t("Connected controllers", "Mandos conectados", "Manettes connectées", "Controles conectados", "Verbundene Gamepads", "Подключено геймпадов", "已连接手柄", "接続中", "연결된 컨트롤러", "الأجهزة المتصلة"),
  configure: t("Configure controllers", "Configurar mandos", "Configurer les manettes", "Configurar controles", "Gamepads einrichten", "Настроить геймпады", "设置手柄", "コントローラー設定", "컨트롤러 설정", "إعداد يد التحكم")
};
const deviceKey=p=>JSON.stringify([p.id,p.mapping,p.axes.length,p.buttons.length]);
const key=(p,drive=balance)=>(drive?'splash.pad.2.':'splash.pad.1.')+deviceKey(p);
const button=(p,i)=>Number(!!p.buttons[i]?.pressed||p.buttons[i]?.value>.45);
const axis=(p,i)=>Number.isFinite(p.axes[i])?p.axes[i]:0;
// Either trigger can wake an interleaved raw pad. Keep the alternative
// RX/RY/LT/RT order when the last two axes both rest at -1.
function interleavedTriggers(p,type){
  const n=p.axes.length;
  if(type==='standard'||n<6)return false;
  const known=(n===6||n===8)&&(type==='xbox'||/gamesir|nova lite/i.test(p.id));
  if(axis(p,2)<-.9)return axis(p,5)<-.9||known;
  return known&&axis(p,5)<-.9&&axis(p,4)>-.9&&(type==='xbox'||axis(p,2)>.45);
}
// A six-axis raw Sony pad may connect with one trigger already held.
// Other devices with RX/RY followed by LT/RT can connect with R held up.
function sonyTriggers(p,type){
  if(type==='standard'||p.axes.length<6)return false;
  const left=axis(p,3)<-.9,right=axis(p,4)<-.9;
  if(type==='ps'&&left&&right)return true;
  return axis(p,5)>=-.9&&(type==='ps'?left||right:left&&right);
}
// Only the standard mapping promises a particular right stick. Some raw
// PC profiles interleave two signed triggers with the four stick axes.
// Leave ambiguous devices unbound so they can be learned in the panel.
function balanceAxes(p,type){
  const n=p.axes.length;
  if(n<4)return [];
  if(type==='standard')return [2,3];
  const trigger=i=>axis(p,i)<-.9;
  if(interleavedTriggers(p,type))return [3,4];
  // Raw Sony layouts put both signed triggers between the right stick axes.
  if(sonyTriggers(p,type))return [2,5];
  if(n>=6&&trigger(4)&&trigger(5))return [2,3];
  if(type==='xbox'&&(n===6||n===8))return [3,4];
  if(n===4||type==='ps'||type==='ns'||/gamesir|nova lite/i.test(p.id))return [2,3];
  return [];
}
// A raw Xbox layout often uses axes 2 and 5 for the triggers and puts
// Select/Start in buttons 6 and 7. Never send those buttons to the engine.
function driveBindings(p,type,map){
  const n=p.buttons.length,hasAxes=type!=='standard'&&p.axes.length>=6;
  map.item=n>2?[type==='ps'?'b0':'b2']:[];
  map.boost=n>4?['b4']:['b1'];
  if(n<=4)map.back=[];
  map.throttle=n>7?['b7']:[];
  map.brake=n>6?['b6']:n>5?['b5']:[];
  if(interleavedTriggers(p,type)){
    map.brake=['+2/-1'];map.throttle=['+5/-1'];
    if(n<=12)map.pause=['b7'];
  }else if(sonyTriggers(p,type)){
    map.brake=['+3/-1'];map.throttle=['+4/-1'];
  }else if(hasAxes&&axis(p,4)<-.9&&axis(p,5)<-.9){
    map.brake=['+4/-1'];map.throttle=['+5/-1'];
  }else if(hasAxes&&axis(p,5)<-.9&&(type==='xbox'||/gamesir|nova lite/i.test(p.id)||p.axes.length===8)){
    map.throttle=['+5/-1'];
  }
  if(n<=9&&map.throttle.includes('b7')){
    map.pause=n===9?['b8']:['b3'];
    if(n===8)map.camera=[];
  }
}
export function preset(p,drive=balance){
  const standard=p.mapping==='standard';
  const type=standard?'standard':controllerFamily(p);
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
  if(drive)driveBindings(p,type,map);
  if(balance){
    const [x,y]=balanceAxes(p,type);
    map.leanLeft=x===undefined?[]:['-'+x];
    map.leanRight=x===undefined?[]:['+'+x];
    // Browsers report stick up as negative. The simulation treats a
    // forward weight shift (bow down) as positive trim.
    map.leanForward=y===undefined?[]:['-'+y];
    map.leanBack=y===undefined?[]:['+'+y];
  }
  return {type,map};
}
// The steering stick and trigger layout are independent of face lettering.
// Reuse the detected raw axes, including signed Xbox triggers. Unidentified
// or incomplete devices keep their learned Classic controls.
export function controllerPreset(p,choice='auto'){
  const base=preset(p),{map,type}=base;
  const layout=balance?controllerLayout(p,choice):'classic';
  const [,y]=balanceAxes(p,type);
  if(layout==='classic'||y===undefined||p.buttons.length<8||
      !map.throttle?.length||!map.brake?.length)return {...base,layout:'classic'};
  const nintendo=layout==='switch';
  map.jump=['b5',nintendo?'b1':'b0'];
  map.back=[nintendo?'b0':'b1'];
  map.item=[nintendo?'b3':'b2'];
  map.camera=[nintendo?'b2':'b3'];
  if(p.buttons.length===8&&map.pause.includes('b3'))map.pause=[];
  const triggers=[map.brake[0],map.throttle[0]];
  map.leanLeft=map.brake;
  map.leanRight=map.throttle;
  map.throttle=['-'+y];map.brake=['+'+y];
  // In map steering the left stick points on the field. Reserve the
  // vertical D-pad for pitch there. Each direction remains rebindable.
  map.up=map.up.slice(1);map.down=map.down.slice(1);
  map.leanForward=['-1'];map.leanBack=['+1'];
  return {...base,layout,speedAxis:y,triggers};
}

function strength(p,s,analog=false){
  if(typeof s!=='string')return 0;
  if(s[0]==='b'){
    const i=+s.slice(1),value=p.buttons[i]?.value;
    return analog&&value>0?Math.min(1,value):button(p,i);
  }
  if(s[0]==='h'){
    const [i,d]=s.slice(1).split('/').map(Number),v=axis(p,i);
    if(Math.abs(v)>1.01)return 0;
    const a=Math.round((v+1)*3.5);
    return Number([0,1,7].includes((a-d+8)%8));
  }
  const [i,zero=0]=s.slice(1).split('/').map(Number),dir=s[0]==='-'?-1:1;
  if(!Number.isFinite(p.axes[i]))return 0;
  const v=(axis(p,i)-zero)*dir;
  // Normalize over the whole trigger travel, including signed [-1, 1]
  // axes. A centered signed trigger means half throttle.
  if(analog)return v>.025?Math.min(1,v/Math.max(.025,1-zero*dir)):0;
  return v>.19?Math.min(1,v):0;
}
// Relative steering needs tiny corrections from the first sampled frame.
// Leave drift at rest, ease out of the dead zone, and keep the upper half
// of stick travel 1:1. Apply per side so a resting stick cannot fight a D-pad.
function helmPressure(v){
  return v<=.1?0:v<.5?(v-.1)*1.25:v;
}
function balancePressure(v){
  return Math.abs(v)<=.19?0:Math.sign(v)*(Math.abs(v)-.19)/.81;
}
export function decode(p,map,layout='classic'){
  const split=layout!=='classic';
  function value(k,analog=false){
    let result=0;
    if(!map[k])return 0;
    for(const code of map[k])result=Math.max(result,strength(p,code,analog));
    return result;
  }
  const x=value('right')-value('left');
  const z=split?value('leanBack')-value('leanForward'):value('down')-value('up');
  // Remap the dead zone continuously so a small correction never starts
  // with a sudden 19% shove. Keep the existing steering curve intact.
  const roll=balance?value('leanRight',true)-value('leanLeft',true):0;
  const lean=split?Math.sign(roll)*helmPressure(Math.abs(roll)):balancePressure(roll);
  const cmd={x,z,lean,jump:value('jump')>.45,boost:value('boost')>.32,item:value('item')>.4,pause:value('pause')>.5,back:value('back')>.5,camera:value('camera')>.5};
  // Read calibrated travel before the legacy directional threshold. Keep
  // x/z unchanged for map steering and menu navigation.
  if(balance){
    cmd.helmX=helmPressure(value('right',true))-helmPressure(value('left',true));
    cmd.trim=balancePressure(value('leanForward',true)-value('leanBack',true));
  }
  if(balance&&map.throttle&&map.brake){
    if(map.throttle.length)cmd.throttle=value('throttle',true);
    cmd.brake=value('brake',true);
    if(split){
      // A centered stick can drift. Never engage reverse on a resting pad.
      // A deliberately unbound throttle must not fall back to bow pitch.
      cmd.throttle=helmPressure(cmd.throttle||0);
      cmd.brake=helmPressure(cmd.brake);
      cmd.stickBrake=cmd.brake>0;
      cmd.mapTrim=balancePressure(value('up',true)-value('down',true));
    }
  }
  return cmd;
}
function profile(p,choice){
  const base=controllerPreset(p,choice);
  const id=base.layout==='classic'?key(p):'splash.pad.3.'+base.layout+'.'+deviceKey(p);
  if(base.layout!=='classic'){
    try{
      const saved=JSON.parse(localStorage.getItem(id));
      for(const k of Object.keys(labels)){
        if(Array.isArray(saved?.[k])&&saved[k].every(s=>typeof s==='string'))base.map[k]=saved[k];
      }
    }catch{}
    return {...base,id,device:key(p),index:p.index};
  }
  try{
    // Keep trial mappings separate so playing a previous release never
    // overwrites a custom layout. Earlier saves included *all* defaults.
    const saved=JSON.parse(localStorage.getItem(key(p))??(balance?localStorage.getItem(key(p,false)):null));
    const valid=k=>Array.isArray(saved?.[k])&&saved[k].every(s=>typeof s==='string');
    if(balance&&saved&&!valid('throttle')&&!valid('brake')){
      const legacy=preset(p,false).map,custom=new Set();
      for(const k of Object.keys(labels)){
        if(!valid(k)||JSON.stringify(saved[k])===JSON.stringify(legacy[k]))continue;
        // The old default boost list included RT only when it was at rest
        // during detection. A different first sample is not a custom bind.
        if(k==='boost'&&interleavedTriggers(p,base.type)){
          const withoutRT=codes=>JSON.stringify(codes.filter(code=>code!=='+5/-1'));
          if(withoutRT(saved[k])===withoutRT(legacy[k]))continue;
        }
        custom.add(k);base.map[k]=saved[k];
      }
      // A custom binding takes priority over a newly introduced default,
      // including a right-stick direction with a learned neutral point.
      const taken=new Set([...custom].flatMap(k=>saved[k].map(code=>code.split('/')[0])));
      for(const k in base.map)if(!custom.has(k)){
        base.map[k]=base.map[k].filter(code=>!taken.has(code.split('/')[0]));
      }
    }else{
      for(const k of Object.keys(labels))if(valid(k))base.map[k]=saved[k];
      // Upgrade existing SR-18 profiles without stealing custom bindings.
      // A signed trigger owns its full axis, including its negative rest.
      if(balance&&saved){
        const taken=new Set();
        for(const [k,codes] of Object.entries(base.map)){
          if((k==='leanForward'||k==='leanBack')&&!valid(k))continue;
          for(const s of codes){
            const code=s.split('/')[0];
            taken.add(code);
            if((k==='throttle'||k==='brake')&&/^[+-]/.test(code)){
              taken.add((code[0]==='+'?'-':'+')+code.slice(1));
            }
          }
        }
        for(const k of ['leanForward','leanBack']){
          if(!valid(k))base.map[k]=base.map[k].filter(code=>!taken.has(code));
        }
      }
      if(!balance&&saved&&!saved.item&&Object.entries(saved).some(([k,v])=>k!=='item'&&v?.includes?.('b4')))base.map.item=[];
    }
  }catch{}
  return {...base,id,device:key(p),index:p.index};
}
const faceLabels=balance?{
  ps:['□','×','○','△','L1','R1','L2','R2'],
  psStandard:['×','○','□','△','L1','R1','L2','R2'],
  ns:['B','A','Y','X','L','R','ZL','ZR'],
  xbox:['A','B','X','Y','LB','RB','LT','RT']
}:null;
function describe(s,slot){
  if(slot.layout!=='classic'){
    const face=slot.layout==='switch'?faceLabels.ns:faceLabels.xbox;
    const trigger=slot.triggers.indexOf(s);
    if(trigger>=0)return face[6+trigger];
    if(s[0]==='b'&&+s.slice(1)<8)return face[+s.slice(1)];
    const code=s.split('/')[0],axis=+code.slice(1);
    if(/^[+-]/.test(code)){
      if(axis===slot.speedAxis)return code[0]==='-'?'RS ↑':'RS ↓';
      if(axis===1)return code[0]==='-'?'LS ↑':'LS ↓';
      if(axis===0)return code[0]==='-'?'LS ←':'LS →';
    }
    if(/^b1[2-5]$/.test(code))return words.dpad+' '+['↑','↓','←','→'][axis-12];
    if(code==='b9')return slot.layout==='switch'?'+':'☰';
  }
  if(s[0]==='b'){
    const i=+s.slice(1);
    if(balance&&i<8&&(slot.type==='standard'||i<6||slot.raw.buttons.length>9)){
      const ps=slot.type==='standard'&&controllerFamily(slot.raw)==='ps';
      return (ps?faceLabels.psStandard:faceLabels[slot.type]||faceLabels.xbox)[i];
    }
    return 'B'+s.slice(1);
  }
  if(s[0]==='h')return words.dpad;
  return words.axis+s.slice(1).split('/')[0]+s[0];
}
const mapLabel=t('Map','Mapa','Carte','Mapa','Karte','Карта','地图','マップ','맵','الخريطة');
const leanLabel=t('Lean','Inclinar','Incliner','Inclinar','Neigen','Наклон','倾斜','傾き','기울기','ميل');
const splitActions=['left','right','throttle','brake','leanLeft','leanRight','leanForward','leanBack',
  'jump','boost','item','camera','pause','back','up','down'];
export function gamepads($,onKey,unlock,choice='auto'){
  let slots=[],old={},reconnect=false,selected=0,learn=null,active=null,blocked=false;
  addEventListener('gamepaddisconnected',()=>{reconnect=true;});
  function save(slot){
    try{localStorage.setItem(slot.id,JSON.stringify(slot.map));}catch{}
    for(const other of slots)if(other.id===slot.id){
      other.map=slot.map;other.tip=other.leanHint='';
    }
  }
  function render(slot){
    active=slot;learn=null;
    const root=$('padFields');if(!root)return;
    root.replaceChildren();
    $('padNext').hidden=slots.length<2;
    $('padNext').textContent=words.next+' · '+(selected+1)+'/'+slots.length;
    $('padReset').hidden=!slot;
    $('padLive').textContent='';
    $('padName').textContent=slot?words.player+(selected+1)+' · '+(balance?controllerNames[slot.layout]+' · ':'')+slot.raw.id:words.disconnected;
    $('padHint').textContent=!slot?(blocked?words.blocked:words.connect):words.bind;
    if(!slot)return;
    for(const k of slot.layout==='classic'?Object.keys(labels):splitActions){
      const name=slot.layout!=='classic'&&(k==='up'||k==='down')?
        mapLabel+' · '+labels[k==='up'?'leanForward':'leanBack']:labels[k];
      const b=document.createElement('button');b.className='padBind';b.id='bind-'+k;
      const title=document.createElement('span'),value=document.createElement('b');
      title.textContent=name;value.textContent=slot.map[k].filter(s=>s[0]!=='b'||+s.slice(1)<slot.raw.buttons.length).map(s=>describe(s,slot)).join(' · ')||words.assign;
      b.append(title,value);root.appendChild(b);
      b.onclick=()=>{
        if(learn?.k===k){render(slot);return;}
        render(slot);$('bind-'+k).classList.add('listen');
        learn={k,axes:Array.from(slot.raw.axes),held:slot.raw.buttons.map((_,i)=>button(slot.raw,i))};
        $('padHint').textContent=name+' · '+words.listen;
      };
    }
    $('padReset').onclick=()=>{slot.map=controllerPreset(slot.raw,choice).map;save(slot);render(slot);};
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
        $('padHint').textContent=labels[k]+' · '+describe(input,slot)+' · '+words.assigned;
      }
    }
    const raw=p.buttons.map((_,i)=>button(p,i)?describe('b'+i,slot):'').filter(Boolean);
    const pedals=balance?' · '+[labels.throttle+' '+Math.round((slot.cmd.throttle||0)*100)+'%',labels.brake+' '+Math.round(slot.cmd.brake*100)+'%'].join(' · '):'';
    const live=names[slot.type]+pedals+' · '+(raw.join(' ')||words.idle)+' · '+p.axes.map((n,i)=>words.axis+i+' '+n.toFixed(2)).join('  ');
    if($('padLive').textContent!==live)$('padLive').textContent=live;
    for(const k in labels)$('bind-'+k).classList.toggle('lit',slot.map[k].some(s=>strength(p,s,k==='throttle'||k==='brake')>.32));
  }
  function poll(){
    let list=[];
    try{blocked=!navigator.getGamepads;list=Array.from(navigator.getGamepads?.()||[]).filter(p=>p&&p.connected!==false&&(p.buttons.length||p.axes.length));}catch{blocked=true;}
    const next=list.map(p=>{
      const device=key(p);
      const slot=slots.find(s=>s.index===p.index&&s.device===device)||profile(p,choice);
      const cmd=decode(p,slot.map,slot.layout);
      if(balance){
        // High-refresh displays can observe a complete tap before the next
        // fixed step. Hold its edge for exactly one step, just like Space.
        if(cmd.jump&&!slot.cmd?.jump)slot.jump=true;
        if(cmd.item&&!slot.cmd?.item)slot.item=true;
      }
      slot.raw=p;slot.cmd=cmd;return slot;
    });
    slots=next;
    const badge=$('padCount'),n=slots.length;
    if(badge.textContent!==String(n)){badge.textContent=n;badge.hidden=!n;$('pads').setAttribute('aria-label',n?words.count+' · '+n:words.configure);}
    const p=slots[0]?.cmd||{};
    const state={Enter:p.jump,Escape:p.back,KeyP:slots.some(s=>s.cmd.pause),KeyC:p.camera,KeyQ:p.item,KeyE:p.boost,ArrowLeft:p.x<-.62,ArrowRight:p.x>.62,ArrowUp:p.z<-.62||p.mapTrim>.62,ArrowDown:p.z>.62||p.mapTrim<-.62};
    // A reconnected pad can return to neutral while the binding panel
    // is open. Do not lose the player's first press when leaving it.
    if(reconnect&&n&&!Object.values(state).some(Boolean)&&!slots.some(s=>s.cmd.jump||s.cmd.boost))reconnect=false;
    if($('modal').open&&$('padFields')){
      if(selected>=n)selected=0;
      const learning=!!learn;
      panel(slots[selected]);
      if(!reconnect&&!learning&&!learn&&state.Escape&&!old.Escape&&active)onKey('Escape',true);
      old=state;return;
    }
    active=null;learn=null;
    if(reconnect){old=state;return;}
    for(const k in state)if(state[k]&&!old[k]){unlock();onKey(k,true);}
    old=state;
  }
  function driveHint(){
    const slot=slots[0];
    if(!balance||!slot||!slot.map.throttle.length)return '';
    if(slot.tip)return slot.tip;
    const first=k=>slot.map[k].length?describe(slot.map[k][0],slot):'';
    const split=slot.layout!=='classic';
    const speed=split&&first('throttle')==='RS ↑'&&first('brake')==='RS ↓'?'RS ↕':
      ['throttle','brake'].filter(first).map(k=>first(k)+' '+labels[k]).join(' · ');
    const tilt=split?[first('leanLeft'),first('leanRight')].filter(Boolean).join('/'):'RS';
    slot.tip=[speed,tilt&&tilt+' '+leanLabel,first('jump')&&first('jump')+' '+labels.jump.split(' / ')[0],
      first('boost')&&first('boost')+' '+labels.boost].filter(Boolean).join(' · ');
    return slot.tip;
  }
  function leanKey(i,side,shared){
    const slot=slots[shared&&slots[1]?1:i];
    if(!slot)return '';
    if(slot.layout==='classic')return side?'':'RS ↔';
    if(!side)return slot.leanHint||=[leanKey(i,-1,shared),leanKey(i,1,shared)].filter(Boolean).join(' / ');
    const code=slot.map[side<0?'leanLeft':'leanRight'][0];
    return code?describe(code,slot):'';
  }
  function itemKey(i,shared){
    const slot=slots[i]||(shared?slots[0]:null);
    if(!slot)return balance?'X':'LB';
    const code=slot.map.item[0];
    if(!code||!/^(?:b|h|[+-])\d+(?:\/-?\d+)?$/.test(code))return '';
    return !balance&&code==='b4'?'LB':describe(code,slot);
  }
  function read(i){
    const slot=slots[i],cmd=slot?.cmd;
    if(!balance||!slot||!slot.jump&&!slot.item)return cmd;
    return {...cmd,jump:cmd.jump||!!slot.jump,item:cmd.item||!!slot.item};
  }
  function endStep(){for(const slot of slots)slot.jump=slot.item=false;}
  function setController(next){
    choice=next;
    slots=[];active=null;learn=null;
    // A held confirm can become Back when switching face labels.
    // Wait for release before interpreting any more menu commands.
    reconnect=true;
  }
  const layout=()=>slots[0]?.layout||controllerLayout(null,choice);
  return {poll,itemKey,leanKey,driveHint,read,endStep,layout,setController,open(){selected=0;render(slots[0]);}};
}
