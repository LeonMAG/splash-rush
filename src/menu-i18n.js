import {lang,t} from './i18n.js';

export const languageLabel=t('Language','Idioma','Langue','Idioma','Sprache','Язык','语言','言語','언어','اللغة');

export function translateMenu(){
  document.documentElement.lang=lang;
  document.title='Splash Rush 5 · '+t('High Tide','Marea alta','Marée haute','Maré alta','Flut','Прилив','涨潮','満潮','밀물','المد العالي');
  const label=(selector,value)=>document.querySelector(selector).setAttribute('aria-label',value);
  const text=(selector,value)=>document.querySelector(selector).textContent=value;
  const tool=(id,title,aria=title)=>{
    document.getElementById(id).title=title;
    label('#'+id,aria);
  };
  label('#world',t('3D water sports arena','Estadio acuático en 3D','Stade nautique en 3D','Arena aquática 3D','3D-Wassersportarena','Водная арена в 3D','3D 水上竞技场','3D水上アリーナ','3D 수상 경기장','ساحة رياضات مائية ثلاثية الأبعاد'));
  label('.menu',t('Match','Partida','Partie','Partida','Spiel','Матч','比赛','試合','경기','مباراة'));
  label('#sports',t('Choose a sport','Elige deporte','Choisir un sport','Escolher esporte','Sport wählen','Выберите спорт','选择运动','競技を選択','종목 선택','اختر الرياضة'));
  label('#location',t('Arena','Escenario','Arène','Arena','Arena','Арена','场地','会場','경기장','الساحة'));
  label('#mapPrev',t('Previous arena','Escenario anterior','Arène précédente','Arena anterior','Vorige Arena','Предыдущая арена','上一个场地','前の会場','이전 경기장','الساحة السابقة'));
  label('#mapNext',t('Next arena','Escenario siguiente','Arène suivante','Próxima arena','Nächste Arena','Следующая арена','下一个场地','次の会場','다음 경기장','الساحة التالية'));
  text('#oneLabel',t('1 player','1 jugador','1 joueur','1 jogador','1 Spieler','1 игрок','单人','1人','1인','لاعب واحد'));
  text('#twoLabel',t('2 players','2 jugadores','2 joueurs','2 jogadores','2 Spieler','2 игрока','双人','2人','2인','لاعبان'));
  text('#soloLabel',t('Solo','Individual','Solo','Solo','Solo','Один','单人','ひとり','혼자 하기','فردي'));
  text('#duelLabel',t('Take turns','Duelo por turnos','À tour de rôle','Por turnos','Abwechselnd','По очереди','轮流对战','交代プレイ','번갈아 하기','بالتناوب'));
  text('#bestLabel',t('Personal best','Récord local','Record local','Recorde local','Bestwert','Рекорд','本地纪录','自己ベスト','최고 기록','أفضل نتيجة'));
  text('#guideLabel',t('Controls','Controles','Commandes','Controles','Steuerung','Управление','操作说明','操作方法','조작법','التحكم'));
  text('#replayLabel',t('Replay','Repetición','Ralenti','Replay','Wiederholung','Повтор','回放','リプレイ','다시 보기','إعادة'));
  text('#turbo2 span',t('P2','J2','J2','J2','S2','И2','玩家2','P2','P2','لاعب 2'));
  label('#itemTouch',t('Use item','Usar objeto','Utiliser un objet','Usar item','Item einsetzen','Использовать предмет','使用道具','アイテムを使う','아이템 사용','استخدم الأداة'));
  label('#leap',t('Jump','Saltar','Sauter','Pular','Springen','Прыжок','跳跃','ジャンプ','점프','اقفز'));
  label('#boost',t('Boost','Turbo','Turbo','Turbo','Turbo','Ускорение','加速','ブースト','부스트','تسارع'));
  tool('pads',t('Controllers','Mandos','Manettes','Controles','Controller','Геймпады','手柄','コントローラー','컨트롤러','وحدات التحكم'),
    t('Configure controllers','Configurar mandos','Configurer les manettes','Configurar controles','Controller einrichten','Настроить геймпады','设置手柄','コントローラー設定','컨트롤러 설정','إعداد وحدات التحكم'));
  document.getElementById('audio').title=t('Sound','Sonido','Son','Som','Ton','Звук','声音','サウンド','소리','الصوت')+' (M)';
  tool('prefs',t('Settings','Ajustes','Réglages','Ajustes','Einstellungen','Настройки','设置','設定','설정','الإعدادات'));
  tool('cam',t('Camera','Cámara','Caméra','Câmera','Kamera','Камера','视角','カメラ','카메라','الكاميرا')+' (C)',
    t('Switch camera','Cambiar cámara','Changer de caméra','Trocar câmera','Kamera wechseln','Сменить камеру','切换视角','カメラ切替','카메라 전환','تغيير الكاميرا'));
  const fullscreen=t('Fullscreen','Pantalla completa','Plein écran','Tela cheia','Vollbild','Полный экран','全屏','全画面','전체 화면','ملء الشاشة');
  const pause=t('Pause','Pausa','Pause','Pausa','Pause','Пауза','暂停','一時停止','일시 정지','إيقاف مؤقت');
  tool('screen',fullscreen+' (F)',fullscreen);
  tool('pause',pause+' (Esc)',pause);
  label('#close',t('Close','Cerrar','Fermer','Fechar','Schließen','Закрыть','关闭','閉じる','닫기','إغلاق'));
  text('#loading small',t('Getting ready…','Preparando la salida…','Préparation du départ…','Preparando a largada…','Startvorbereitung…','Готовимся к старту…','正在准备…','スタート準備中…','출발 준비 중…','جارٍ الاستعداد…'));
}

// Keep the numeric order in sync with Match. Open-water variants supply their own tips.
const firstTo=n=>t('To '+n,'A '+n,'À '+n,'Até '+n,'Bis '+n,'До '+n,n+' 分',n+'点',n+'점','حتى '+n);
export const modes=[
  {
    name:t('Volley','Vóley','Volley','Vôlei','Volley','Волейбол','排球','バレー','배구','الطائرة'),
    icon:'volley',goal:firstTo(5),
    rule:t(
      'Follow the shadow. The yellow circle appears just before landing. Steer into the ball to return it. Jump to spike or add boost for a super spike. First to 5 wins.',
      'Sigue la sombra. El círculo amarillo aparece al final del vuelo. Dirige la moto hacia el balón para devolverlo. Salta para rematar o añade turbo para un superremate. Gana quien llegue a 5 puntos.',
      'Suis l’ombre. Le cercle jaune apparaît juste avant la chute. Oriente ton jet et touche le ballon pour le renvoyer. Saute pour smasher et ajoute le turbo pour un super smash. Il faut 5 points pour gagner.',
      'Siga a sombra. O círculo amarelo aparece pouco antes da queda. Direcione a moto e toque na bola para devolver. Pule para cortar e use o turbo para uma supercortada. Quem fizer 5 pontos vence.',
      'Folge dem Schatten. Kurz vor der Landung erscheint ein gelber Kreis. Lenke gegen den Ball, um ihn zurückzuspielen. Spring zum Schmettern und nutze Turbo für mehr Kraft. Wer zuerst 5 Punkte hat, gewinnt.',
      'Следи за тенью. Перед падением появляется жёлтый круг. Направь гидроцикл на мяч, чтобы отбить его. Бей в прыжке и включай ускорение для мощного удара. Игра до 5 очков.',
      '跟随球影，球快落下时会出现黄圈。调整方向，碰球即可回击。跳跃扣球，配合加速可打出超级扣球。先得5分者获胜。',
      '影を追おう。落下直前に黄色い円が出る。進行方向を決めてボールに触れると返球できる。ジャンプでスパイク、ブーストも使うと強烈な一撃。5点先取で勝利。',
      '그림자를 따라가세요. 공이 떨어지기 직전에 노란 원이 나타납니다. 방향을 잡고 공에 닿으면 받아칩니다. 점프하면 스파이크, 부스트를 더하면 강력한 스파이크가 됩니다. 먼저 5점을 따면 승리합니다.',
      'تتبّع ظل الكرة. تظهر دائرة صفراء قبل سقوطها. وجّه دراجتك والمس الكرة لردّها. اقفز للسحق وأضف التسارع لضربة أقوى. يفوز من يحرز 5 نقاط أولًا.'),
    hint:t('Follow the shadow and jump when the circle appears.','Sigue la sombra y salta cuando aparezca el círculo.','Suis l’ombre et saute dès que le cercle apparaît.','Siga a sombra e pule quando o círculo aparecer.','Folge dem Schatten und spring, wenn der Kreis erscheint.','Следи за тенью и прыгай, когда появится круг.','跟随球影，看到圆圈就跳。','影を追い、円が出たらジャンプ。','그림자를 따라가다 원이 보이면 점프하세요.','تتبّع الظل واقفز عند ظهور الدائرة.')
  },
  {
    name:t('Football','Fútbol','Foot','Futebol','Fußball','Футбол','足球','サッカー','축구','القدم'),
    icon:'goal',goal:firstTo(3),
    rule:t(
      'Hit the ball into the opposing goal. Boost for power or jump for height. Lightning buoys refill and amplify boost for 2 seconds. Press jump again in midair to flip in the direction you aim. First to 3 goals wins.',
      'Marca en la portería rival. Usa el turbo para disparar con fuerza o salta para elevar el balón. Las boyas con rayo recargan el turbo y lo potencian durante 2 segundos. Pulsa salto otra vez en el aire para hacer una voltereta hacia donde apuntes. Gana quien marque 3 goles.',
      'Marque dans le but adverse. Utilise le turbo pour tirer fort ou saute pour lever le ballon. Les bouées éclair rechargent et renforcent le turbo pendant 2 secondes. Saute à nouveau en l’air pour faire un salto dans la direction visée. Il faut 3 buts pour gagner.',
      'Marque no gol adversário. Use o turbo para chutar forte ou pule para levantar a bola. As boias com raio recarregam e reforçam o turbo por 2 segundos. Pule de novo no ar para girar na direção escolhida. Quem marcar 3 gols vence.',
      'Triff das gegnerische Tor. Mit Turbo schießt du stärker, mit einem Sprung höher. Blitzbojen laden den Turbo auf und verstärken ihn für 2 Sekunden. Spring in der Luft erneut für einen Salto in Zielrichtung. Wer zuerst 3 Tore schießt, gewinnt.',
      'Забей мяч в чужие ворота. Ускоряйся для сильного удара или прыгай для навеса. Буи с молнией восполняют ускорение и усиливают его на 2 секунды. Повторный прыжок в воздухе делает сальто в выбранном направлении. Игра до 3 голов.',
      '把球撞进对方球门。加速可大力射门，跳跃可挑高球。闪电浮标会补满加速能量并强化2秒。在空中再次跳跃可向瞄准方向翻转。先进3球者获胜。',
      '相手ゴールにボールを押し込もう。ブーストで強く、ジャンプで高く打てる。稲妻のブイでブーストが回復し、2秒間強化される。空中でもう一度ジャンプすると狙った方向に回転。3点先取で勝利。',
      '상대 골대에 공을 넣으세요. 부스트로 강하게, 점프로 높게 찰 수 있습니다. 번개 부표는 부스트를 충전하고 2초간 강화합니다. 공중에서 다시 점프하면 조준한 방향으로 회전합니다. 먼저 3골을 넣으면 승리합니다.',
      'ادفع الكرة إلى مرمى الخصم. استخدم التسارع لتسديدة قوية أو اقفز لرفع الكرة. تعيد عوامات البرق شحن التسارع وتقوّيه لثانيتين. اقفز مجددًا في الهواء لتنقلب في اتجاه التصويب. يفوز من يسجّل 3 أهداف أولًا.'),
    hint:t('Score 3 in the red goal. Boost for a power shot.','Marca 3 goles en la portería roja. Usa el turbo para disparar.','Marque 3 buts côté rouge. Tire avec le turbo.','Faça 3 gols no gol vermelho. Use o turbo para chutar.','Triff 3-mal das rote Tor. Nutze Turbo zum Schießen.','Забей 3 мяча в красные ворота. Бей с ускорением.','攻入红色球门3次。加速可大力射门。','赤いゴールに3点。ブーストで強力なシュート。','빨간 골대에 3골을 넣으세요. 부스트로 강하게 슛하세요.','سجّل 3 أهداف في المرمى الأحمر. استخدم التسارع للتسديد.')
  },
  {
    name:t('Circuit','Circuito','Circuit','Circuito','Parcours','Трасса','赛道','コース','코스','الحلبة'),
    icon:'clock',goal:t('45 s','45 s','45 s','45 s','45 s','45 с','45 秒','45秒','45초','45 ث'),
    rule:t(
      'Go through the active ring. You have 45 seconds. Chain rings within 2 seconds for up to ×5. Each lap shrinks the rings and shortens the combo window. Every fifth ring adds 1 second.',
      'Atraviesa el aro activo. Tienes 45 segundos. Empiezas con 2 segundos entre aros para encadenar hasta ×5. Cada vuelta reduce el tamaño de los aros y el tiempo para encadenarlos. Cada quinto aro añade 1 segundo.',
      'Traverse l’anneau actif. Tu as 45 secondes. Enchaîne les anneaux en moins de 2 secondes pour atteindre ×5. À chaque tour, les anneaux et le délai diminuent. Tous les 5 anneaux, tu gagnes 1 seconde.',
      'Passe pelo aro ativo. Você tem 45 segundos. Passe de um aro a outro em até 2 segundos para chegar a ×5. A cada volta, os aros e o intervalo diminuem. A cada 5 aros, ganhe 1 segundo.',
      'Fahre durch den aktiven Ring. Du hast 45 Sekunden. Bleib unter 2 Sekunden zwischen den Ringen für bis zu ×5. Mit jeder Runde werden die Ringe kleiner und die Zeit fürs Verketten kürzer. Jeder fünfte Ring bringt 1 Sekunde.',
      'Проходи через активное кольцо. У тебя 45 секунд. Не делай пауз дольше 2 секунд, чтобы набрать до ×5. На каждом круге кольца и время на серию уменьшаются. Каждое пятое кольцо даёт 1 секунду.',
      '在45秒内穿过亮起的圆环。起初每隔2秒内穿过下一个环即可连击，最高×5。每圈圆环变小，连击时间缩短。每穿过5个环加1秒。',
      '制限時間は45秒。光るリングを2秒以内につなげて最大×5。周回ごとにリングが小さくなり、コンボの猶予も短くなる。5個通るごとに1秒追加。',
      '45초 동안 활성화된 링을 통과하세요. 2초 안에 다음 링을 지나면 최대 ×5까지 이어집니다. 한 바퀴마다 링과 연속 통과 시간이 줄어듭니다. 링 5개마다 1초가 추가됩니다.',
      'اعبر الحلقة النشطة خلال سباق مدته 45 ثانية. اعبر كل حلقة خلال ثانيتين من السابقة لتصل إلى ×5. تصغر الحلقات وتقصر المهلة مع كل لفة. كل خمس حلقات تضيف ثانية.'),
    hint:t('Chain rings for a ×5 multiplier.','Encadena aros para llegar a ×5.','Enchaîne les anneaux pour atteindre ×5.','Passe pelos aros em sequência para chegar a ×5.','Verkette Ringe für ×5.','Проходи кольца подряд для ×5.','连续穿环，冲击×5。','リングを連続で通って×5を狙おう。','링을 연속으로 통과해 ×5를 달성하세요.','اعبر الحلقات تباعًا لتصل إلى ×5.')
  },
  {
    name:t('Demolition','Demolición','Démolition','Demolição','Abriss','Снос','拆除','解体','철거','الهدم'),
    icon:'bolt',goal:t('Waves','Por oleadas','Vagues','Ondas','Wellen','Волны','波次','ウェーブ','웨이브','موجات'),
    rule:t(
      'Meet each wave’s target before time runs out. You start with 18 seconds. Time and boost recharge decrease each wave. Boost into the base for a chain collapse. Gold blocks are worth extra points. Hit the target to unlock the next formation.',
      'Cumple la cuota de cada oleada antes de que termine el tiempo. Empiezas con 18 segundos. Cada vez hay menos tiempo y menos recarga de turbo. Apunta a la base y entra con turbo para provocar derrumbes en cadena. Los bloques dorados dan puntos extra. Al alcanzar la cuota aparece otra formación.',
      'Atteins l’objectif de chaque vague avant la fin du temps. Tu démarres avec 18 secondes. Le temps et la recharge du turbo diminuent à chaque vague. Percute la base au turbo pour tout faire tomber. Les blocs dorés valent plus. Atteins l’objectif pour passer à la structure suivante.',
      'Atinja a meta de cada onda a tempo. Você começa com 18 segundos. O tempo e a recarga de turbo diminuem a cada onda. Bata na base com turbo para derrubar tudo em cadeia. Blocos dourados dão pontos extras. Cumpra a meta para liberar a próxima estrutura.',
      'Erreiche jedes Wellenziel rechtzeitig. Du startest mit 18 Sekunden. Zeit und Turboladung nehmen pro Welle ab. Ramme die Basis mit Turbo für eine Kettenreaktion. Goldblöcke geben Extrapunkte. Beim Erreichen des Ziels erscheint der nächste Aufbau.',
      'Выполни цель каждой волны вовремя. На старте даётся 18 секунд. С каждой волной времени меньше, а ускорение заряжается медленнее. Бей в основание с разгоном для цепного обвала. Золотые блоки дают бонус. Выполни цель для перехода к следующей постройке.',
      '在限时内完成每波目标。初始有18秒，之后时间和加速恢复量逐波减少。加速撞击底部，引发连锁倒塌。金色方块有额外分数。达标后出现下一组建筑。',
      '時間内に各ウェーブの目標を達成しよう。最初は18秒。次第に時間とブースト回復量が減る。ブーストで土台を崩して連鎖を狙おう。金色のブロックはボーナス。目標達成で次の建物が出現。',
      '시간 안에 각 웨이브의 목표를 달성하세요. 처음에는 18초이며 시간과 부스트 충전량이 점점 줄어듭니다. 부스트로 아래를 들이받아 연쇄 붕괴를 노리세요. 황금 블록은 추가 점수를 줍니다. 목표를 달성하면 다음 구조물이 나타납니다.',
      'حقّق هدف كل موجة قبل نفاد الوقت. تبدأ بـ18 ثانية. يقل الوقت وشحن التسارع تدريجيًا. اندفع نحو القاعدة بالتسارع لإحداث انهيار متسلسل. تمنح الكتل الذهبية نقاطًا إضافية. عند بلوغ الهدف يظهر البناء التالي.'),
    hint:t('Hold W and Shift to ram the tower.','Acelera con W y mantén Mayús para embestir la torre.','Maintiens W et Maj pour percuter la tour.','Segure W e Shift para atingir a torre.','Halte W und Umschalt, um den Turm zu rammen.','Зажми W и Shift для тарана башни.','按住 W 和 Shift 撞塔。','WとShiftを押して塔に突撃。','W와 Shift를 눌러 탑에 돌진하세요.','اضغط باستمرار على W وShift لصدم البرج.')
  },
  {
    name:t('Reef','Arrecife','Récif','Recife','Riff','Риф','礁石','リーフ','암초','الشعاب'),
    icon:'goal',goal:firstTo(3),
    rule:t(
      'Score 3 goals. Bank the ball off floats or jump to send it over them. Your jet ski can bounce on them too. Jump again in midair to flip. Lightning buoys refill boost.',
      'Marca 3 goles. Haz que el balón rebote en los flotadores o salta para pasarlo por encima. La moto también puede rebotar sobre ellos. Pulsa salto de nuevo en el aire para hacer una voltereta. Las boyas con rayo recargan el turbo.',
      'Marque 3 buts. Fais rebondir le ballon sur les flotteurs ou saute pour le faire passer par-dessus. Ton jet peut aussi rebondir dessus. Saute à nouveau en l’air pour faire un salto. Les bouées éclair rechargent le turbo.',
      'Marque 3 gols. Faça a bola quicar nas boias ou pule para mandar por cima. A moto também pode quicar nelas. Pule de novo no ar para girar. Boias com raio recarregam o turbo.',
      'Schieße 3 Tore. Lass den Ball an den Schwimmern abprallen oder spring, um ihn darüberzuheben. Auch dein Jetski kann abprallen. Spring in der Luft erneut für einen Salto. Blitzbojen laden den Turbo auf.',
      'Забей 3 гола. Используй отскоки от поплавков или перебрось мяч в прыжке. Гидроцикл тоже может отскакивать. Прыгни ещё раз в воздухе для сальто. Буи с молнией восполняют ускорение.',
      '攻入3球。利用浮筒反弹或跳起来把球打过去。摩托艇也能借浮筒弹起。在空中再次跳跃可翻转。闪电浮标可补充加速能量。',
      '3点取ろう。浮きにボールを当てて反射させるか、ジャンプで上を通そう。水上バイクも跳ねる。空中でもう一度ジャンプすると回転。稲妻のブイでブースト回復。',
      '3골을 넣으세요. 공을 부표에 튕기거나 점프해 넘기세요. 수상 오토바이도 튕길 수 있습니다. 공중에서 다시 점프하면 회전합니다. 번개 부표로 부스트를 충전하세요.',
      'سجّل 3 أهداف. ارتدّ بالكرة عن العوامات أو اقفز لتمريرها فوقها. يمكن لدراجتك الارتداد أيضًا. اقفز مجددًا في الهواء لتنقلب. تعيد عوامات البرق شحن التسارع.'),
    hint:t('Bank the ball off a float into the red goal.','Usa los flotadores para marcar de rebote en la portería roja.','Marque côté rouge en visant les flotteurs.','Use as boias para marcar por tabela no gol vermelho.','Spiel über die Schwimmer ins rote Tor.','Забей в красные ворота от поплавка.','借浮筒反弹攻入红色球门。','浮きに当てて赤いゴールを狙おう。','부표에 튕겨 빨간 골대에 넣으세요.','سدّد في المرمى الأحمر بالارتداد عن العوامات.')
  },
  {
    name:'Premier',icon:'goal',goal:'2:00',
    rule:t(
      'Play 2v2 in Neon Bay. Score in the opposing goal. Each side has an AI teammate. Aim in midair and jump again to flip and shoot. If tied after two minutes, the next goal wins.',
      'Dos contra dos en Bahía Neón. Marca en la portería contraria. Cada equipo lleva un compañero automático. En el aire, apunta y vuelve a pulsar salto para hacer una voltereta y disparar. Si hay empate a los dos minutos, el siguiente gol decide.',
      'Joue à deux contre deux dans la baie Néon. Marque dans le but adverse. Chaque équipe a un coéquipier contrôlé par l’IA. En l’air, vise et saute à nouveau pour tirer en salto. En cas d’égalité après deux minutes, le prochain but décide.',
      'Dois contra dois na Baía Neon. Marque no gol adversário. Cada equipe tem um parceiro controlado pela IA. No ar, mire e pule de novo para girar e chutar. Em caso de empate após dois minutos, o próximo gol decide.',
      'Zwei gegen zwei in der Neonbucht. Triff das gegnerische Tor. In jedem Team spielt eine KI mit. Ziele in der Luft und spring erneut für einen Saltoschuss. Bei Gleichstand nach zwei Minuten entscheidet das nächste Tor.',
      'Два на два в Неоновой бухте. Забей в чужие ворота. В каждой команде есть напарник под управлением ИИ. В воздухе прицелься и прыгни ещё раз для удара с сальто. При ничьей через две минуты решает следующий гол.',
      '在霓虹湾进行双人对抗，把球打进对方球门。每队都有一名电脑队友。在空中瞄准后再次跳跃即可翻转射门。两分钟后如平局，下一球定胜负。',
      'ネオン湾で2対2。AIの仲間と相手ゴールを狙おう。空中で狙いを定めてもう一度ジャンプすると回転シュート。2分後に同点なら次の1点で決着。',
      '네온 만에서 2대2로 상대 골대에 득점하세요. 각 팀에는 AI 동료가 있습니다. 공중에서 조준하고 다시 점프하면 회전 슛을 합니다. 2분 후 동점이면 다음 골이 승부를 가릅니다.',
      'العب اثنين ضد اثنين في خليج النيون وسجّل في مرمى الخصم. يرافقك زميل يتحكم فيه الحاسوب. صوّب في الهواء واقفز مجددًا لتنقلب وتسدّد. عند التعادل بعد دقيقتين يحسم الهدف التالي المباراة.'),
    hint:t('Attack the coral goal. Double jump for an aerial shot.','Ataca la portería coral. Salta dos veces para rematar en el aire.','Vise le but corail. Double saut pour tirer en l’air.','Ataque o gol coral. Pule duas vezes para chutar no ar.','Ziele aufs korallrote Tor. Doppelsprung für einen Luftschuss.','Атакуй коралловые ворота. Двойной прыжок для удара в воздухе.','进攻珊瑚色球门。二段跳可空中射门。','コーラル側に攻めよう。二段ジャンプで空中シュート。','산호색 골대로 공격하세요. 두 번 점프해 공중 슛을 날리세요.','هاجم المرمى المرجاني. اقفز مرتين للتسديد في الهواء.')
  }
];
