import {t} from './i18n.js';
import {brakeLabel,defaultDriveLabels} from './pads.js';
import {LIMIT} from './balance.js';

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
const manual=t(
  'Keep the marker near the center with the right stick. Lean against the roll before 62° or you fall and return in a back corner. The stabilizer prevents falls for 7 seconds.',
  'Centra el indicador con el stick derecho. Compensa la inclinación antes de los 62° o caerás y reaparecerás en una esquina de tu campo. El estabilizador evita caídas durante 7 segundos.',
  'Recentre le repère avec le stick droit avant 62°. Si tu chavires, tu reviens dans un coin de ton camp. Le stabilisateur te protège 7 secondes.',
  'Centralize o marcador com o analógico direito antes de atingir 62°. Se cair, você volta no canto do seu campo. O estabilizador protege por 7 segundos.',
  'Halte die Anzeige mit dem rechten Stick mittig. Ab 62° kenterst du und kehrst an einer eigenen Ecke zurück. Der Stabilisator schützt 7 Sekunden.',
  'Правым стиком держи отметку в центре. При 62° ты падаешь и возвращаешься в углу своего поля. Стабилизатор защищает 7 секунд.',
  '用右摇杆保持指针居中。倾角达到62°就会落水并在己方底角重生。稳定器可保护你7秒。',
  '右スティックで針を中央に。62°で転覆し、自陣の隅に戻ります。スタビライザーは7秒間転覆を防ぎます。',
  '오른쪽 스틱으로 표시를 중앙에 유지하세요. 62°가 되면 전복되어 자기 진영 모서리에서 부활합니다. 안정 장치는 7초간 보호합니다.',
  'وسّط المؤشر بالعصا اليمنى. عند ميل 62° تسقط وتعود في زاوية ملعبك. يمنع المثبّت السقوط لمدة 7 ثوانٍ.'
);
export const balanceGuide='<p><strong>'+label+'</strong> · '+hint+'<br>'+manual+' '+timing+'</p>';
export const leanKeys='<span>'+label+'</span><span><kbd>Z / X</kbd></span><span><kbd>J / K</kbd></span>';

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

// The rail reads left-to-right even in RTL locales. At a steep angle,
// the arrow points toward the corrective input, the diamond shows roll.
export function makeGauge(el){
  const bar=document.createElement('div');
  bar.className='balanceGauge';
  bar.setAttribute('role','meter');
  bar.setAttribute('aria-label',label);
  bar.setAttribute('aria-valuemin','-62');bar.setAttribute('aria-valuemax','62');
  bar.innerHTML='<span>'+label+'</span><div><em></em></div><output></output>';
  el.append(bar);
  const output=bar.lastChild;
  let previous;
  return p=>{
    const v=Math.max(-1,Math.min(1,p.bank/LIMIT)),degrees=Math.round(v*62);
    const safe=p.shield>0||p.safe>0;
    const danger=v+.17*p.bankRate/LIMIT;
    const cue=!safe&&!p.out&&Math.abs(danger)>.53?Math.sign(danger):0;
    const key=degrees+200*Number(safe)+400*Math.ceil(p.out||0)+2000*cue;
    if(key===previous)return;
    previous=key;
    bar.setAttribute('aria-valuenow',degrees);
    bar.style.setProperty('--pos',50+v*47+'%');
    const risk=!!cue;
    bar.classList.toggle('danger',risk&&!safe);
    bar.classList.toggle('safe',safe);
    output.textContent=p.out?Math.ceil(p.out)+'s':safe?'✓':(risk?(cue>0?'←':'→'):'')+Math.abs(degrees)+'°';
  };
}
