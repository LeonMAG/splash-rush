import {t} from './i18n.js';
const balance=typeof __BALANCE__!=='undefined'&&__BALANCE__;
// The browser reports logical controls, not the USB or Bluetooth transport.
const labels={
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
  labels.leanLeft=t("Lean left", "Inclinar a la izquierda", "Pencher à gauche", "Inclinar à esquerda", "Nach links neigen", "Наклон влево", "向左倾斜", "左に傾く", "왼쪽으로 기울이기", "الميل لليسار");
  labels.leanRight=t("Lean right", "Inclinar a la derecha", "Pencher à droite", "Inclinar à direita", "Nach rechts neigen", "Наклон вправо", "向右倾斜", "右に傾く", "오른쪽으로 기울이기", "الميل لليمين");
}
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
const key=p=>'splash.pad.1.'+JSON.stringify([p.id,p.mapping,p.axes.length,p.buttons.length]);
const button=(p,i)=>Number(!!p.buttons[i]?.pressed||p.buttons[i]?.value>.45);
const axis=(p,i)=>Number.isFinite(p.axes[i])?p.axes[i]:0;
// Only the standard mapping promises a particular right stick. Some raw
// PC profiles interleave two signed triggers with the four stick axes.
// Leave ambiguous devices unbound so they can be learned in the panel.
function rollAxis(p,type){
  const n=p.axes.length;
  if(n<4)return null;
  if(type==='standard')return 2;
  const trigger=i=>axis(p,i)<-.9;
  if(n>=6&&trigger(2)&&trigger(5))return 3;
  if(n>=6&&trigger(3)&&trigger(4))return 2;
  if(type==='xbox'&&(n===6||n===8))return 3;
  if(n===4||type==='ps'||type==='ns'||/gamesir|nova lite/i.test(p.id))return 2;
  return null;
}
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
  if(balance){
    const i=rollAxis(p,type);
    map.leanLeft=i===null?[]:['-'+i];
    map.leanRight=i===null?[]:['+'+i];
  }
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
  // Remap the dead zone continuously so a small correction never starts
  // with a sudden 19% shove. Keep the existing steering curve intact.
  const lean=balance?(value('leanRight')-value('leanLeft')):0;
  return {x,z,lean:Math.sign(lean)*Math.max(0,(Math.abs(lean)-.19)/.81),jump:value('jump')>.45,boost:value('boost')>.32,item:value('item')>.4,pause:value('pause')>.5,back:value('back')>.5,camera:value('camera')>.5};
}
function profile(p){
  const base=preset(p);
  try{
    const saved=JSON.parse(localStorage.getItem(key(p)));
    for(const k of Object.keys(labels))if(Array.isArray(saved?.[k])&&saved[k].every(s=>typeof s==='string'))base.map[k]=saved[k];
    if(balance&&saved){
      // Earlier saved profiles may use the right stick for another action.
      // Do not silently add roll to a previously customized control.
      for(const k of ['leanLeft','leanRight'])if(!Array.isArray(saved[k])){
        base.map[k]=base.map[k].filter(code=>!Object.entries(base.map).some(([action,codes])=>
          action!==k&&codes.some(s=>s.split('/')[0]===code)));
      }
    }
    if(saved&&!saved.item&&Object.entries(saved).some(([k,v])=>k!=='item'&&v?.includes?.('b4')))base.map.item=[];
  }catch{}
  return {...base,id:key(p),index:p.index};
}
function describe(s){
  if(s[0]==='b')return 'B'+s.slice(1);
  if(s[0]==='h')return words.dpad;
  return words.axis+s.slice(1).split('/')[0]+s[0];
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
    $('padNext').textContent=words.next+' · '+(selected+1)+'/'+slots.length;
    $('padReset').hidden=!slot;
    $('padLive').textContent='';
    $('padName').textContent=slot?words.player+(selected+1)+' · '+slot.raw.id:words.disconnected;
    $('padHint').textContent=!slot?(blocked?words.blocked:words.connect):words.bind;
    if(!slot)return;
    for(const [k,name] of Object.entries(labels)){
      const b=document.createElement('button');b.className='padBind';b.id='bind-'+k;
      const title=document.createElement('span'),value=document.createElement('b');
      title.textContent=name;value.textContent=slot.map[k].filter(s=>s[0]!=='b'||+s.slice(1)<slot.raw.buttons.length).map(describe).join(' · ')||words.assign;
      b.append(title,value);root.appendChild(b);
      b.onclick=()=>{
        if(learn?.k===k){render(slot);return;}
        render(slot);$('bind-'+k).classList.add('listen');
        learn={k,axes:Array.from(slot.raw.axes),held:slot.raw.buttons.map((_,i)=>button(slot.raw,i))};
        $('padHint').textContent=name+' · '+words.listen;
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
        $('padHint').textContent=labels[k]+' · '+describe(input)+' · '+words.assigned;
      }
    }
    const raw=p.buttons.map((_,i)=>button(p,i)?'B'+i:'').filter(Boolean);
    const live=names[slot.type]+' · '+(raw.join(' ')||words.idle)+' · '+p.axes.map((n,i)=>words.axis+i+' '+n.toFixed(2)).join('  ');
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
    if(badge.textContent!==String(n)){badge.textContent=n;badge.hidden=!n;$('pads').setAttribute('aria-label',n?words.count+' · '+n:words.configure);}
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
