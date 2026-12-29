import {t} from './i18n.js';
import {brakeLabel,defaultDriveLabels} from './pads.js';
import {attitude} from './balance.js';

export const brakeKeys='<span>'+brakeLabel+'</span><span><kbd>B</kbd></span><span><kbd>N</kbd></span>';
export const crestWin=t('Perfect crest!','¡Cresta perfecta!','Crête parfaite !','Crista perfeita!','Perfekter Absprung!','Точно на гребне!','完美踏浪！','波に乗った！','완벽한 파도 점프!','قفزة مثالية!');
export const crestKick=t('Landing boost!','¡Turbo al caer!','Turbo à la réception !','Turbo na queda!','Landeboost!','Турбо при посадке!','落水加速！','着水ブースト！','착수 터보!','تسارع الهبوط!');
export const padGuide=defaultDriveLabels+'<br>'+t(
  'Hold jump to go higher. Boost in the air to fly farther.',
  'Mantén pulsado el salto para ganar altura. Usa el turbo en el aire para llegar más lejos.',
  'Maintiens le saut pour monter plus haut. Utilise le turbo en vol pour aller plus loin.',
  'Segure o salto para pular mais alto. Use o turbo no ar para ir mais longe.',
  'Halte die Sprungtaste für höhere Sprünge. Turbo in der Luft verlängert den Sprung.',
  'Удерживай прыжок, чтобы прыгнуть выше. Турбо в воздухе удлиняет прыжок.',
  '长按跳跃键跳得更高，在空中开涡轮飞得更远。',
  'ジャンプ長押しで高く、空中ターボで遠くへ。',
  '점프를 길게 눌러 높이 뛰고 공중에서 터보로 더 멀리 날아가세요.',
  'اضغط مطولًا على زر القفز لقفزة أعلى واستخدم التوربو في الهواء لقطع مسافة أكبر.'
);
const timing=t(
  'Jump at the crest for a burst of speed when you land.',
  'Salta justo en la cresta para ganar un impulso al caer.',
  'Saute sur la crête pour accélérer à la réception.',
  'Pule na crista para ganhar impulso ao cair.',
  'Springe am Wellenkamm ab, um bei der Landung zu beschleunigen.',
  'Прыгни на гребне волны, чтобы ускориться при посадке.',
  '在浪尖起跳，落水时即可加速。','波の頂点でジャンプすると着水時に加速。','파도 꼭대기에서 점프하면 착수할 때 가속해요.','اقفز عند قمة الموجة لتحصل على دفعة سرعة عند الهبوط.'
);
const label=t('Balance','Equilibrio','Équilibre','Equilíbrio','Balance','Баланс','平衡','バランス','균형','التوازن');
export const warning=t('Wave! Lean into it','¡Ola! Inclínate hacia ella','Vague ! Penche-toi vers elle','Onda! Incline-se contra ela','Welle! Gegenlehnen','Волна! Наклонись навстречу','来浪了！迎浪侧倾','波に向かって体を傾けよう','파도 쪽으로 기울이세요','موجة! مِل نحوها');
const hint=t('Left stick to steer · Right stick to balance','Stick izquierdo para dirigir · Derecho para equilibrar','Dirige avec le stick gauche · Équilibre avec le droit','Esquerdo para dirigir · Direito para equilibrar','Links lenken · Rechts ausbalancieren','Левый стик — руль · Правый — баланс','左摇杆转向 · 右摇杆平衡','左スティックで操縦 · 右でバランス','왼쪽 스틱으로 조향 · 오른쪽으로 균형','اليسرى للتوجيه · اليمنى للتوازن');
const mobile=t('Slide to lean against the wave','Desliza para contrarrestar la ola','Glisse pour contrer la vague','Deslize para equilibrar','Wischen zum Ausgleichen','Сдвинь ползунок навстречу волне','滑动抵消浪的冲击','スライドで波に対抗','밀어서 균형 잡기','حرّك المؤشر لمقاومة الموج');
export function balanceHint(touch,local){
  return touch?mobile:hint+' · Z / X'+(local?' · J / K':'');
}
const carve=t('Carve','Trazada','Virage','Curva','Kurve','Вираж','压弯','旋回','선회','انعطاف');
const exposed=t('Exposed','En riesgo','Exposé','Em risco','Offen','Риск','易翻','不安定','불안정','خطر');
const recover=t('Lean','Inclínate','Penche','Incline','Lehnen','Наклон','倾斜','傾けて','기울이기','مِل');
const saved=t('Recovered!','¡Salvada!','Rétabli !','Salvou!','Abgefangen!','Спасено!','稳住了！','復帰！','회복 성공!','استعدت التوازن!');
const carving=t(
  'Lean into a fast turn to keep speed. Amber means a side hit or wave can tip you. Follow the arrow with the right stick to recover.',
  'Inclínate hacia dentro de la curva para conservar velocidad. En ámbar eres vulnerable a golpes y olas laterales. Mueve el stick derecho hacia la flecha para recuperarte.',
  'Penche-toi dans le virage pour garder ta vitesse. En orange, les chocs et vagues de côté peuvent te renverser. Suis la flèche avec le stick droit.',
  'Incline para dentro da curva para manter a velocidade. Em laranja, pancadas e ondas laterais podem virar o jet. Siga a seta com o analógico direito.',
  'Lehne dich in die Kurve, um das Tempo zu halten. Bei Orange können Seitenstöße und Wellen dich kippen. Bewege den rechten Stick in Pfeilrichtung.',
  'Наклоняйся внутрь поворота, чтобы не терять скорость. Оранжевый цвет предупреждает о риске боковых ударов и волн. Двигай правый стик по стрелке.',
  '向弯道内侧倾斜以保持速度。橙色表示侧面撞击和海浪可能让你翻船。按箭头方向推动右摇杆来恢复平衡。',
  'カーブの内側に傾くと速度を保てます。オレンジ色の時は横波や衝突で転覆しやすくなります。矢印の方向に右スティックを倒して立て直しましょう。',
  '커브 안쪽으로 기울여 속도를 유지하세요. 주황색일 때는 옆에서 오는 파도나 충돌에 취약합니다. 화살표 방향으로 오른쪽 스틱을 밀어 균형을 잡으세요.',
  'مِل نحو داخل المنعطف للحفاظ على سرعتك. يشير البرتقالي إلى خطر الصدمات والأمواج الجانبية. حرّك العصا اليمنى باتجاه السهم لاستعادة التوازن.'
);
const manual=t(
  'Keep the dot near the center. Landing on the rim can throw you off. Release the stick early to level out.',
  'Mantén el punto cerca del centro. Si aterrizas en el borde, puedes caer al agua. Suelta el stick con tiempo para nivelarte.',
  'Garde le point au centre. Atterrir sur le bord peut te faire tomber. Relâche le stick assez tôt pour te stabiliser.',
  'Mantenha o ponto no centro. Pousar na borda pode derrubar você. Solte o analógico com antecedência para se nivelar.',
  'Halte den Punkt mittig. Landest du am Rand, kannst du stürzen. Lass den Stick rechtzeitig los.',
  'Держи точку ближе к центру. При посадке на краю можно упасть. Заранее отпусти стик, чтобы выровняться.',
  '让圆点靠近中心。落水时若在边缘可能翻船，提前松开摇杆以恢复平衡。',
  '点を中央に保とう。端で着水すると転覆の危険。早めにスティックを離して水平に戻そう。',
  '점을 중앙에 두세요. 가장자리에서 착수하면 전복될 수 있어요. 미리 스틱을 놓아 수평을 맞추세요.',
  'أبق النقطة قرب الوسط. قد تسقط إذا هبطت عند الحافة. اترك العصا مبكرًا لاستعادة توازنك.'
);
export const balanceGuide='<p><strong>'+label+'</strong> · '+hint+'<br>'+carving+'<br>'+manual+' '+timing+'</p>';
export const leanKeys='<span>'+label+'</span><span><kbd>Z/X · T/G</kbd></span><span><kbd>J/K · U/H</kbd></span>';

export function balanceRules(rules,maps){
  const ram=t('Boost squarely into a rival’s side to knock them off.',
    'Embiste de lleno el costado del rival con turbo para derribarlo.',
    'Percute le flanc adverse à angle droit avec le turbo.',
    'Use o turbo e bata de frente na lateral do rival para derrubá-lo.',
    'Ramme den Gegner mit Turbo im rechten Winkel von der Seite.',
    'Бей с турбо прямо в борт соперника, чтобы сбить его.',
    '加速垂直撞击对手侧面即可将其撞落。','ターボで相手の真横に突っ込むと転覆させられます。',
    '터보로 상대의 옆을 직각으로 들이받아 넘어뜨리세요.','اصطدم بجانب المنافس بزاوية قائمة مع التوربو لإسقاطه.');
  rules[1]=t('First to three goals.','Gana quien marque tres goles.','Premier à trois buts.','Marque três gols.','Drei Tore zum Sieg.','До трёх голов.','率先进三球获胜。','3点先取。','3골 선취.','أول من يسجل ثلاثة أهداف يفوز.')+' '+ram;
  rules[4]+=' '+ram;
  rules[5]=t('2v2 for two minutes. Ties go to golden goal.','2 contra 2 durante dos minutos. Gol de oro en caso de empate.','2 contre 2 en deux minutes. But en or si égalité.','2 contra 2 em dois minutos. Gol de ouro no empate.','2 gegen 2 für zwei Minuten. Bei Gleichstand zählt das nächste Tor.','2 на 2, две минуты. При ничьей игра до гола.','双人组队对战两分钟，平局时金球决胜。','2対2で2分間。同点なら次のゴールで決着。','2대2로 2분 경기. 동점이면 골든골.','اثنان ضد اثنين لدقيقتين وعند التعادل هدف ذهبي.')+' '+ram;
  maps.coast[2]=timing;
  maps.storm[2]=hint;
}

// The arrow always means the physical direction of the right stick. Anchor
// it below the craft so the player can still see the incoming ball.
export function makeGauge(el){
  const readout=document.createElement('span');
  readout.className='skiSpeed';
  readout.innerHTML='<span hidden>R</span><strong>0</strong><small>km/h</small>';
  const gear=readout.firstChild;
  gear.setAttribute('aria-label',t('Reverse','Marcha atrás','Marche arrière','Ré','Rückwärtsgang','Задний ход','倒车','後退','후진','الرجوع للخلف'));
  el.firstElementChild.insertBefore(readout,el.querySelector('b'));
  const number=gear.nextElementSibling;
  const bar=document.createElement('div');
  bar.className='balanceGauge';
  bar.setAttribute('role','meter');
  bar.setAttribute('aria-label',label);
  bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');
  bar.innerHTML='<span>'+label+'</span><div><em></em></div><output></output>';
  el.append(bar);
  const output=bar.lastChild;
  const badge=document.createElement('div');
  badge.className='leanBadge';badge.hidden=true;badge.dir='ltr';
  // Reuse the preloaded launch mark. Looking up an uncommon arrow in a
  // fallback system font stalled the first recovery by several frames.
  badge.innerHTML='<strong></strong><svg viewBox="0 0 36 24" aria-hidden="true"><use href="#i-run"/></svg>';
  el.after(badge);
  const dot=bar.querySelector('em');
  let lastLeft,lastTop,lastRisk,lastState,lastTime,lastAir,lastArrow,speed=-1,lastCue;
  let lastInverted=false,lastOpacity=1;
  return (p,m,view)=>{
    const kmh=Math.round(3.6*Math.hypot(p.vx,p.vz));
    const reverse=p.reversing&&m.ride!=='map'&&m.phase==='live'&&!view.replay&&!p.out;
    if(gear.hidden===!!reverse)gear.hidden=!reverse;
    if(kmh!==speed){
      speed=kmh;number.textContent=kmh;
      readout.classList.toggle('fast',kmh>m.driveStats.cruise*3.6);
    }
    const safe=p.shield>0||p.safe>0;
    const active=m.balance&&!p.out&&m.phase==='live'&&!view.replay&&!safe;
    const cue=active&&!p.y&&m.ride!=='assist'?p.correction:0;
    const save=active&&!cue&&p.saved>0;
    badge.hidden=!cue&&!save;
    if(!badge.hidden){
      const xy=view.riderScreen(p.id);
      badge.style.left=Math.max(16,Math.min(84,xy.x/innerWidth*100))+'%';
      badge.style.top=Math.max(16,Math.min(91,xy.y/innerHeight*100+(m.local?3:6)))+'%';
      if(lastCue!==cue){
        lastCue=cue;
        badge.classList.toggle('saved',!!save);
        badge.classList.toggle('left',cue<0);
        badge.firstChild.textContent=(m.local?'P'+(p.id+1)+' · ':'')+(save?saved:recover);
      }
    }
    const {x,y,risk}=attitude(p);
    // At 180° the shortest recovery direction changes sides. Fade the
    // dot at the rim while the warning edge and percentage stay visible.
    const tilt=risk>=1?Math.hypot(p.bank,p.pitch):0;
    const inverted=tilt>Math.PI/2&&!p.out;
    let opacity=1;
    if(tilt>Math.PI*8/9){
      const t=Math.max(0,(Math.PI-tilt)*9/Math.PI);
      opacity=Math.round(100*t*t*(3-2*t))/100;
    }
    if(lastOpacity!==opacity){dot.style.opacity=opacity;lastOpacity=opacity;}
    const scale=46/Math.max(1,risk);
    const left=50+Math.round(x*scale),top=50+Math.round(y*scale);
    const percent=Math.round(Math.min(1,risk)*100);
    const state=p.out?'out':safe?'safe':cue||percent>=84?'danger':save?'saved':
      p.carve>.36?'cut':p.exposure>.46||percent>=66?'open':'';
    const time=Math.ceil(p.out||0),air=!!p.y;
    if(lastLeft===left&&lastTop===top&&lastRisk===percent&&lastState===state&&
       lastTime===time&&lastAir===air&&lastArrow===cue&&lastInverted===inverted)return;
    lastInverted=inverted;
    lastLeft=left;lastTop=top;lastRisk=percent;lastState=state;
    lastTime=time;lastAir=air;lastArrow=cue;
    bar.setAttribute('aria-valuenow',percent);
    bar.style.setProperty('--pos',left+'%');
    bar.style.setProperty('--trim',top+'%');
    bar.className='balanceGauge '+state+(cue?' cue':'')+(air?' airborne':'')+(inverted?' inverted':'');
    bar.firstChild.textContent=state==='open'?exposed:state==='cut'?carve:cue?recover:label;
    output.classList.toggle('left',cue<0);
    output.textContent=p.out?time+'s':safe||state==='saved'?'':percent+'%';
  };
}
