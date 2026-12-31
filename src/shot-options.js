import {t} from './i18n.js';

// These comparisons last one visit. Switching the pitch rebuilds the goal
// posts and physics world, so field size can only change in the lobby.
export function readTrial(search){
  const q=new URLSearchParams(search),shot=q.get('shot');
  const practice=q.get('drill')==='shots';
  return {
    practice,
    active:practice||q.get('pitch')==='long'||Object.hasOwn(shotNames,shot),
    longPitch:q.get('pitch')==='long',
    shotStyle:Object.hasOwn(shotNames,shot)?shot:practice?'combo':'free'
  };
}

export const drillName=t('Practice','Práctica','Entraînement','Treino','Training','Тренировка','练习','練習','연습','تدريب');
export const drillHint=t('Full throttle, no boost. Lean and double jump on cue.','Gas a fondo sin turbo. Cuando veas el aviso, inclínate y salta dos veces.',
  'Accélère à fond sans turbo. Au signal, penche-toi et saute deux fois.','Acelere ao máximo sem turbo. Ao sinal, incline-se e salte duas vezes.',
  'Vollgas ohne Turbo. Beim Signal zur Seite lehnen und zweimal springen.','Полный газ без турбо. По сигналу наклонись и прыгни дважды.',
  '油门到底，不用加速。看到提示后倾斜并连跳两次。','ターボなしで全開。合図で傾けて二段ジャンプ。','터보 없이 전속력으로 달리세요. 신호에 맞춰 기울이고 두 번 점프하세요.','انطلق بأقصى سرعة دون توربو. عند الإشارة مِل واقفز مرتين.');
export const fieldLabel=t('Pitch size','Tamaño del campo','Taille du terrain','Tamanho do campo','Spielfeldgröße','Размер поля','球场大小','フィールドサイズ','경기장 크기','حجم الملعب');
export const aimLabel=t('Shot control','Dirección del tiro','Direction du tir','Direção do chute','Schusskontrolle','Направление удара','射门控制','シュート操作','슛 조작','توجيه التسديدة');
export const shotNames={
  free:t('Original','Original','Original','Original','Original','Исходный','原版','オリジナル','기존 방식','الأصلي'),
  rail:t('Banked pass','Pase de canto','Passe inclinée','Passe inclinado','Pass in Schräglage','Пас с наклоном','倾斜传球','傾斜パス','기울여 패스','تمريرة بالميل'),
  combo:t('Pass + air shot','Pase + remate','Passe + reprise','Passe + voleio','Pass + Volley','Пас + удар с лёта','传球＋凌空射门','パス＋ボレー','패스 + 발리슛','تمريرة وتسديدة هوائية')
};
export const airShot=t('Air shot','Remate aéreo','Reprise de volée','Voleio','Volley','Удар с лёта','凌空射门','ボレーシュート','발리슛','تسديدة هوائية');
export const railHint=t('Lean before contact to aim your pass.','Inclínate antes de tocar el balón para dirigir el pase.',
  'Penche-toi avant le contact pour orienter la passe.','Incline-se antes do contato para direcionar o passe.',
  'Lehne dich vor dem Kontakt in Passrichtung.','Перед касанием наклонись в сторону паса.',
  '触球前倾斜，控制传球方向。','ボールに触れる前にパスの方向に傾けよう。','공에 닿기 전에 패스할 방향으로 기울이세요.','مِل قبل لمس الكرة لتوجيه التمريرة.');
export const airHint=t('Lean and jump again just before contact to aim a shot.','Inclínate y salta otra vez justo antes de tocar el balón para dirigir el remate.',
  'Penche-toi et ressaute juste avant le contact pour viser.','Incline-se e salte de novo logo antes do contato para mirar.',
  'Lehne dich in Schussrichtung und springe kurz vor dem Kontakt erneut.','Наклонись в сторону удара и прыгни ещё раз перед касанием.',
  '向目标方向倾斜，在触球前再次跳跃。','狙う方向に傾けて、当たる直前にもう一度ジャンプ。','슛 방향으로 기울이고 공에 닿기 직전에 다시 점프하세요.','مِل في اتجاه التسديدة واقفز مرة أخرى قبل لمس الكرة مباشرة.');
