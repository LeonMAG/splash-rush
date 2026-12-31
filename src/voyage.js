import {lang,t} from './i18n.js';
import {OPEN} from './pitch.js';
import {ITEMS,itemPool,ROLL_STOPS,ROLL_TIME,LAND_TIME} from './items.js';
import {crestDistance} from './swell.js';
import {mixedSeas,frontsAt} from './cross-seas.js';
const $=id=>document.getElementById(id);
export const maps={
  coast:[t("Coral Coast", "Costa Coral", "Côte de corail", "Costa Coral", "Korallenküste", "Коралловый берег", "珊瑚海岸", "サンゴ海岸", "산호 해안", "ساحل المرجان"),t("Moderate waves", "Oleaje medio", "Houle modérée", "Ondas médias", "Mittlere Wellen", "Средние волны", "中浪", "中程度の波", "보통 파도", "أمواج معتدلة"),t(
    "Jump over a crest to refill boost.",
    "Salta sobre la cresta para recargar el turbo.",
    "Saute au sommet d’une vague pour recharger le turbo.",
    "Salte na crista da onda para recarregar o turbo.",
    "Springe über den Wellenkamm, um Turbo zu tanken.",
    "Прыгай через гребень волны, чтобы пополнить турбо.",
    "跃过浪尖补充加速能量。",
    "波を飛び越えてブーストを回復。",
    "파도 위로 점프해 부스트를 충전하세요.",
    "اقفز فوق قمة الموجة لشحن التوربو."
  )],
  lagoon:[t("Emerald Lake", "Lago Esmeralda", "Lac Émeraude", "Lago Esmeralda", "Smaragdsee", "Изумрудное озеро", "翡翠湖", "エメラルド湖", "에메랄드 호수", "بحيرة الزمرد"),t("Calm water", "Aguas tranquilas", "Eau calme", "Águas calmas", "Ruhiges Wasser", "Штиль", "平静水面", "穏やかな水面", "잔잔한 물결", "مياه هادئة"),t(
    "Practice shots and racing lines on a mountain lake.",
    "Un lago de montaña para practicar tiros y trazadas.",
    "Entraîne-toi aux tirs et aux trajectoires sur un lac de montagne.",
    "Treine chutes e trajetórias num lago de montanha.",
    "Übe Schüsse und Ideallinien auf einem Bergsee.",
    "Тренируй удары и повороты на горном озере.",
    "在高山湖泊练习射门和过弯。",
    "山間の湖でシュートとコース取りを練習。",
    "산속 호수에서 슛과 주행 경로를 연습하세요.",
    "تدرّب على التسديد ومسارات السباق في بحيرة جبلية."
  )],
  storm:[t("Storm Cape", "Cabo Tormenta", "Cap Tempête", "Cabo Tempestade", "Sturmkap", "Мыс Бурь", "风暴角", "嵐の岬", "폭풍 곶", "رأس العاصفة"),t("Rough seas", "Mar bravo", "Mer agitée", "Mar agitado", "Raue See", "Шторм", "大浪", "荒波", "거친 파도", "بحر هائج"),t(
    "Jump or boost straight through waves. A side hit can capsize you.",
    "Salta o corta la ola de frente con el turbo. Si te alcanza de lado, puedes volcar.",
    "Saute ou traverse la vague de face au turbo. De côté, elle peut te renverser.",
    "Pule ou encare a onda de frente com turbo. De lado, você pode virar.",
    "Springe oder fahre mit Turbo frontal durch die Wellen. Seitlich kannst du kentern.",
    "Прыгай или тарань волны в лоб с турбо. Боковая волна может опрокинуть тебя.",
    "跳过海浪或加速正面冲浪。侧面受击可能翻船。",
    "ジャンプかブーストで正面突破。横波に転覆注意。",
    "점프하거나 부스트로 정면 돌파하세요. 옆으로 맞으면 뒤집힐 수 있어요.",
    "اقفز أو اخترق الموجة مباشرة بالتوربو. قد تقلبك الموجة من الجانب."
  )],
  classic:[t("Classic arenas", "Estadios clásicos", "Arènes classiques", "Arenas clássicas", "Klassische Arenen", "Классические арены", "经典场地", "クラシック会場", "클래식 경기장", "الساحات الكلاسيكية"),t("Original rules", "Reglas originales", "Règles d’origine", "Regras originais", "Originalregeln", "Исходные правила", "原版规则", "従来のルール", "기본 규칙", "القواعد الأصلية"),t(
    "Return to the pools and Neon Bay stadium.",
    "Vuelve a las piscinas y al estadio de Bahía Neón.",
    "Retrouve les piscines et le stade de la baie Néon.",
    "Volte às piscinas e ao estádio da Baía Neon.",
    "Zurück zu den Pools und ins Stadion der Neonbucht.",
    "Вернись в бассейны и на стадион Неоновой бухты.",
    "重返泳池和霓虹湾体育场。",
    "プールとネオン湾スタジアムに戻ります。",
    "수영장과 네온 만 경기장으로 돌아가세요.",
    "عُد إلى المسابح وملعب خليج النيون."
  )]
};
export const rules=[
  t(
    "Return the ball on the short court. First to five wins. Aim on reception and jump to spike. Turbines push wide shots back in. The landing circle accounts for this.",
    "Devuelve el balón en la pista corta y llega a cinco puntos. Apunta al recibir y salta para rematar. Las turbinas devuelven los tiros extremos. El círculo de recepción ya tiene en cuenta ese desvío.",
    "Renvoie la balle sur terrain court. Premier à 5. Vise à la réception et saute pour smasher. Le cercle tient compte des tirs déviés par les turbines.",
    "Devolva a bola na quadra curta. Faça 5 pontos. Mire ao receber e pule para cortar. O círculo prevê os desvios das turbinas nas laterais.",
    "Spiele auf dem kurzen Feld bis 5. Ziele bei der Annahme und springe zum Schmettern. Der Landekreis berücksichtigt die Ablenkung weiter Bälle durch Turbinen.",
    "На коротком поле играй до 5 очков. Целься при приёме и прыгай для удара. Круг приземления учитывает возврат мяча турбинами с краёв.",
    "短场先得5分获胜。接球时瞄准，跳起扣球。涡轮会将偏出的球吹回，落点圈已计入偏移。",
    "短いコートで5点先取。レシーブで狙い、ジャンプでスパイク。外れた球はタービンが押し戻し、落下地点の円にも反映されます。",
    "짧은 코트에서 먼저 5점을 내세요. 받을 때 조준하고 점프해 스파이크하세요. 착지 원에는 터빈이 공을 밀어내는 효과도 반영돼요.",
    "ردّ الكرة في الملعب القصير وكن أول من يحرز 5 نقاط. صوّب عند الاستقبال واقفز للسحق. تراعي دائرة الهبوط أثر التوربينات التي تعيد الكرات البعيدة."
  ),
  t(
    "Score three goals. Side turbines bend the ball inwards. Ram your rival head-on at full boost speed to knock them out.",
    "Marca tres goles en la portería rival. Las turbinas laterales curvan el balón hacia dentro. Choca de frente con el turbo a máxima velocidad para derribar al rival.",
    "Marque 3 buts. Les turbines latérales rabattent le ballon. Percute ton adversaire de face à pleine vitesse au turbo pour l’éliminer.",
    "Faça 3 gols. As turbinas laterais desviam a bola para dentro. Bata de frente com turbo na velocidade máxima para derrubar o rival.",
    "Erziele 3 Tore. Seitliche Turbinen lenken den Ball nach innen. Ramme Gegner frontal mit vollem Turbo, um sie auszuschalten.",
    "Забей 3 гола. Боковые турбины направляют мяч внутрь. Тарань соперника в лоб на полной скорости с турбо, чтобы выбить его.",
    "打进3球。两侧涡轮将球吹向场内。全速加速正面冲撞可击倒对手。",
    "3ゴール先取。両側のタービンがボールを内側へ曲げます。ブースト最高速で正面衝突すると相手を倒せます。",
    "3골을 넣으세요. 양옆 터빈이 공을 안쪽으로 굽힙니다. 부스트로 최고 속도에서 정면충돌해 상대를 쓰러뜨리세요.",
    "سجّل 3 أهداف. تحرّف التوربينات الجانبية الكرة للداخل. اصطدم بخصمك وجهًا لوجه بأقصى سرعة بالتوربو لإسقاطه."
  ),
  t(
    "Pass through rings in order. Each gives 100 points, plus 50 for the central diamond before the multiplier. Chain up to ×5 and earn a second every five rings.",
    "Pasa por los aros en orden. Cada aro vale 100 puntos y el diamante central añade 50 antes del multiplicador. Encadena hasta ×5 y gana un segundo cada cinco aros.",
    "Franchis les anneaux dans l’ordre. 100 points par anneau et 50 de plus pour le losange avant le multiplicateur. Enchaîne jusqu’à ×5 et gagne 1 s tous les 5 anneaux.",
    "Passe pelos aros em ordem. Cada aro vale 100 e o losango central dá mais 50 antes do multiplicador. Faça combos até ×5 e ganhe 1 s a cada 5 aros.",
    "Fahre der Reihe nach durch die Ringe. 100 Punkte je Ring, plus 50 für die Raute vor dem Multiplikator. Kombos bis ×5 und 1 s extra alle 5 Ringe.",
    "Проходи кольца по порядку. Кольцо даёт 100 очков, ромб в центре ещё 50 до умножения. Серия до ×5, за каждые 5 колец ещё 1 с.",
    "依次穿环，每环100分，穿过中心菱形在倍率计算前再加50分。连击最高×5，每5环加1秒。",
    "順番にリングを通過。1個100点、中央のひし形で倍率適用前に追加50点。最大×5、5個ごとに1秒追加。",
    "순서대로 고리를 통과하세요. 고리당 100점, 중앙 마름모는 배율 적용 전 50점 추가. 최대 ×5 콤보, 5개마다 1초 추가.",
    "اعبر الحلقات بالترتيب. لكل حلقة 100 نقطة وللمعيّن الأوسط 50 إضافية قبل المضاعفة. واصل حتى ×5 واكسب ثانية كل 5 حلقات."
  ),
  t(
    "Destroy forts before time runs out. Each boosted ram costs one charge. Air hits break two layers. Green batteries restore two charges. Hits score 100, or 300 for a takedown. Chain hits for a multiplier.",
    "Rompe las fortalezas antes de que se agote el tiempo. Cada embestida con turbo consume una carga. En el aire quitas dos capas por el precio de una. Las baterías verdes recargan dos cargas. Un golpe vale 100 puntos, o 300 si derriba la fortaleza. Encadena ataques para multiplicar el premio.",
    "Détruis les forts à temps. Chaque choc au turbo coûte 1 charge. En l’air, casse 2 couches. Les batteries vertes rendent 2 charges. Gagne 100 par choc ou 300 par destruction. Enchaîne pour multiplier.",
    "Destrua os fortes a tempo. Cada ataque com turbo gasta 1 carga. No ar, quebre 2 camadas. Baterias verdes repõem 2 cargas. Ganhe 100 por golpe ou 300 por destruição. Combine para multiplicar.",
    "Zerstöre die Festungen rechtzeitig. Jeder Turborammstoß kostet 1 Ladung. In der Luft brichst du 2 Schichten. Grüne Batterien geben 2 Ladungen. Treffer bringen 100, Zerstörung 300. Kombos multiplizieren die Punkte.",
    "Разрушь крепости вовремя. Удар с турбо тратит 1 заряд, в прыжке сносит 2 слоя. Зелёная батарея даёт 2 заряда. Удар даёт 100, снос 300. Серии умножают очки.",
    "限时摧毁堡垒。每次加速撞击消耗1格，空中撞击破坏2层。绿色电池恢复2格。击中得100分，摧毁得300分，连击可增加倍率。",
    "時間内に砦を壊そう。ブースト体当たりは1回1消費、空中なら2層破壊。緑の電池で2回復。命中100点、破壊300点。連続ヒットで倍率アップ。",
    "시간 내에 요새를 파괴하세요. 부스트 충돌은 1칸 소모하며 공중에서는 두 층을 파괴합니다. 녹색 배터리는 2칸 회복. 타격 100점, 파괴 300점, 연속 타격으로 배율 상승.",
    "اهدم الحصون قبل انتهاء الوقت. تستهلك كل صدمة توربو شحنة وتكسر طبقتين في الهواء. تعيد البطارية الخضراء شحنتين. للضربة 100 نقطة وللهدم 300. ضاعف النقاط بضربات متتالية."
  ),
  t(
    "Score three goals by banking shots off buoys. Turbines return the ball. Aim and jump again in midair to change direction.",
    "Marca tres goles usando los flotadores como bandas. Las turbinas devuelven el balón. Apunta y pulsa salto otra vez en el aire para cambiar de dirección.",
    "Marque 3 buts en jouant les rebonds sur les bouées. Les turbines renvoient le ballon. Vise et saute à nouveau en l’air pour tourner.",
    "Faça 3 gols rebatendo nas boias. As turbinas devolvem a bola. Mire e pule de novo no ar para mudar de direção.",
    "Erziele 3 Tore über die Bojen. Turbinen spielen den Ball zurück. Ziele und springe in der Luft erneut zum Richtungswechsel.",
    "Забей 3 гола рикошетами от буйков. Турбины возвращают мяч. Целься и прыгни ещё раз в воздухе для смены направления.",
    "利用浮标反弹打进3球。涡轮会将球吹回。在空中瞄准并再次跳跃来转向。",
    "ブイの反射を利用して3ゴール。タービンが球を戻します。空中でもう一度狙ってジャンプすると方向転換。",
    "부표에 튕겨 3골을 넣으세요. 터빈이 공을 돌려보냅니다. 공중에서 조준하고 다시 점프해 방향을 바꾸세요.",
    "سجّل 3 أهداف بالارتداد عن العوامات. تعيد التوربينات الكرة. صوّب واقفز ثانية في الهواء لتغيير الاتجاه."
  ),
  t(
    "Play 2v2 for two minutes with an AI teammate on each side. Next goal wins a tie. Turbines return the ball. Ram head-on at full boost speed to knock out opponents.",
    "Dos contra dos durante dos minutos. Cada equipo lleva un compañero automático. En caso de empate, decide el siguiente gol. Las turbinas devuelven el balón. Embiste de frente a máxima velocidad con turbo para derribar al rival.",
    "2 contre 2 en 2 minutes avec un coéquipier IA par camp. En cas d’égalité, le prochain but gagne. Les turbines renvoient le ballon. Percute de face à plein turbo pour éliminer.",
    "2 contra 2 por 2 minutos com um aliado automático por time. O próximo gol desempata. Turbinas devolvem a bola. Bata de frente com turbo à velocidade máxima para derrubar.",
    "2 gegen 2 für 2 Minuten mit je einem KI-Partner. Bei Gleichstand entscheidet das nächste Tor. Turbinen spielen den Ball zurück. Ramme frontal bei voller Turbogeschwindigkeit zum K. o.",
    "2 на 2, две минуты, по одному боту в команде. При ничьей решает следующий гол. Турбины возвращают мяч. Тарань в лоб на полном ходу с турбо, чтобы выбить соперника.",
    "2对2进行两分钟，每队有一名电脑队友。平局时下一球决胜。涡轮会将球吹回。全速加速正面冲撞可击倒对手。",
    "AIが各チームに1人入る2分間の2対2。同点なら次のゴールで決着。タービンが球を戻します。ブースト最高速で正面から相手を倒そう。",
    "팀마다 AI 동료와 함께 2분간 2대2로 겨루세요. 동점이면 다음 골로 승부가 납니다. 터빈이 공을 돌려보냅니다. 부스트 최고 속도로 정면충돌해 상대를 쓰러뜨리세요.",
    "اثنان ضد اثنين لدقيقتين مع زميل آلي في كل فريق. عند التعادل يحسم الهدف التالي المباراة. تعيد التوربينات الكرة. اصطدم وجهًا لوجه بأقصى سرعة بالتوربو لإسقاط المنافس."
  )
];
export const tips=[
  t(
    "Watch the shadow. Jump to receive and jump again to spike.",
    "Busca la sombra. Salta al recibir y vuelve a saltar para rematar.",
    "Suis l’ombre. Saute à la réception puis pour smasher.",
    "Siga a sombra. Pule para receber e de novo para cortar.",
    "Folge dem Schatten. Springe zur Annahme und erneut zum Schmettern.",
    "Следи за тенью. Прыгни для приёма и ещё раз для удара.",
    "观察影子。跳起接球，再跳一次扣球。",
    "影を見てジャンプでレシーブ、再ジャンプでスパイク。",
    "그림자를 보세요. 점프해 받고 다시 점프해 스파이크하세요.",
    "راقب الظل. اقفز للاستقبال ثم اقفز مجددًا للسحق."
  ),
  t(
    "Score 3 goals. Use sideline air jets to bend shots.",
    "Marca 3 goles. Usa el aire de las bandas para curvar tus tiros.",
    "Marque 3 buts. Courbe tes tirs avec les jets d’air latéraux.",
    "Faça 3 gols. Use os jatos laterais para curvar chutes.",
    "Erziele 3 Tore. Nutze Seitenwind für Effet.",
    "Забей 3 гола. Закручивай мяч боковыми струями воздуха.",
    "打进3球。利用侧风打出弧线球。",
    "3ゴール先取。横風でシュートを曲げよう。",
    "3골을 넣으세요. 옆바람으로 슛을 휘게 하세요.",
    "سجّل 3 أهداف. استخدم الهواء الجانبي لتقويس التسديدات."
  ),
  t(
    "Hit the central diamond for 50 extra points per ring.",
    "Atraviesa el diamante central para sumar 50 puntos extra por aro.",
    "Vise le losange central pour 50 points de plus par anneau.",
    "Acerte o losango central para ganhar mais 50 por aro.",
    "Durch die Raute in der Mitte gibt es 50 Extrapunkte pro Ring.",
    "Пройди через ромб в центре и получи ещё 50 за кольцо.",
    "穿过中心菱形，每环额外获得50分。",
    "中央のひし形を通ると各リングで50点追加。",
    "중앙 마름모를 통과하면 고리당 50점 추가.",
    "اعبر المعيّن الأوسط لتحصل على 50 نقطة إضافية لكل حلقة."
  ),
  t(
    "Ram with boost. Jump to break two layers. Collect green batteries.",
    "Embiste con turbo. Salta para romper dos capas y recoge baterías verdes.",
    "Percute au turbo. Saute pour casser 2 couches. Prends les batteries vertes.",
    "Ataque com turbo. Pule para quebrar 2 camadas. Pegue baterias verdes.",
    "Ramme mit Turbo. Springe für 2 Schichten. Sammle grüne Batterien.",
    "Тарань с турбо. Прыгай, чтобы снести 2 слоя. Собирай зелёные батареи.",
    "加速冲撞。跳起可破坏两层。收集绿色电池。",
    "ブーストで体当たり。ジャンプで2層破壊。緑の電池を集めよう。",
    "부스트로 충돌하고 점프로 두 층을 깨세요. 녹색 배터리를 모으세요.",
    "اصطدم بالتوربو واقفز لكسر طبقتين واجمع البطاريات الخضراء."
  ),
  t(
    "Use buoys and turbines to score on the rebound.",
    "Usa los flotadores y las turbinas para marcar de rebote.",
    "Marque sur rebond avec les bouées et les turbines.",
    "Faça gols de rebote com boias e turbinas.",
    "Nutze Bojen und Turbinen für Abpraller ins Tor.",
    "Забивай рикошетом от буйков и турбин.",
    "利用浮标和涡轮反弹得分。",
    "ブイとタービンの跳ね返りでゴール。",
    "부표와 터빈의 반동으로 골을 넣으세요.",
    "استغل العوامات والتوربينات للتسجيل بالارتداد."
  ),
  t(
    "Attack the coral goal. Pick up a crate and save the item.",
    "Ataca la portería coral. Recoge una caja y guarda su objeto.",
    "Vise le but corail. Prends une caisse et garde l’objet.",
    "Ataque o gol coral. Pegue uma caixa e guarde o item.",
    "Greif das korallfarbene Tor an. Hol eine Kiste und behalte das Item.",
    "Атакуй коралловые ворота. Подбери ящик и сохрани предмет.",
    "进攻珊瑚色球门。拾取箱子并保存道具。",
    "コーラルのゴールを攻めよう。箱を取りアイテムを温存。",
    "코랄색 골대를 공격하세요. 상자를 얻고 아이템을 보관하세요.",
    "هاجم المرمى المرجاني. التقط صندوقًا واحتفظ بالأداة."
  )
];
const desc={
  turbo:t("Unlimited boost", "Turbo ilimitado", "Turbo illimité", "Turbo infinito", "Unendlich Turbo", "Бесконечное турбо", "无限加速", "無限ブースト", "무한 부스트", "توربو بلا حدود"),
  shield:t("Blocks hits and waves", "Protege de golpes y olas", "Bloque coups et vagues", "Bloqueia golpes e ondas", "Schutz vor Treffern und Wellen", "Защита от ударов и волн", "抵挡撞击和海浪", "衝撃と波を防ぐ", "충격과 파도 방어", "يصد الضربات والأمواج"),
  titan:t("More size and reach", "Más tamaño y alcance", "Taille et portée accrues", "Mais tamanho e alcance", "Größer und weiter", "Больше размер и охват", "增大体型和范围", "サイズと範囲拡大", "크기와 범위 증가", "حجم ومدى أكبر"),
  spring:t("Boost your next jump within 8s","Potencia tu próximo salto en 8 s","Améliore le prochain saut sous 8 s","Potencializa o próximo salto em 8 s","Verstärkt den nächsten Sprung in 8 s","Усиливает следующий прыжок в течение 8 с","8秒内强化下一跳","8秒以内の次のジャンプを強化","8초 안에 다음 점프 강화","يعزز قفزتك التالية خلال ٨ ثوانٍ"),
  ram:t("Knock out at lower speeds", "Derriba a menor velocidad", "Élimine à basse vitesse", "Derruba em menor velocidade", "K. o. bei weniger Tempo", "Сбивай на малой скорости", "低速即可击倒", "低速で撃破", "저속에서도 제압", "إسقاط بسرعة أقل"),
  pulse:t("Wider hit radius", "Amplía el golpeo", "Zone de frappe élargie", "Maior área de impacto", "Größerer Trefferradius", "Шире зона удара", "扩大击球范围", "ヒット範囲拡大", "타격 범위 증가", "يزيد نطاق الضربة"),
  magnet:t("Catch the ball on contact", "Atrapa el balón al tocarlo", "Attrape au contact", "Segura a bola ao tocar", "Fängt bei Kontakt", "Лови мяч касанием", "接触时吸住球", "触れてボールを保持", "닿으면 공을 잡음", "يلتقط الكرة عند لمسها")};
const shape={
  turbo:'M15 2 4 14h7l-2 8 11-13h-7z',
  shield:'M12 2 3 6v5q1 7 9 11 8-4 9-11V6Z M8 11l3 3 5-6',
  titan:'M4 10V4h6M4 4l6 6m4 0 6-6m0 6V4h-6m0 10 6 6m0-6v6h-6m-4-6-6 6m0-6v6h6',
  spring:'M4 20h16M4 15l8-6 8 6M4 9l8-6 8 6',
  ram:'M3 5l8 7-8 7M12 5l8 7-8 7',
  pulse:'M9 8q-5 4 0 8m6-8q5 4 0 8M6 4q-9 8 0 16M18 4q9 8 0 16M12 12h.2',
  mystery:'M6 8a6 6 0 1 1 9 5q-3 1-3 4m0 4h.1',
  magnet:'M3 4v9a9 9 0 0 0 18 0V4h-6v9a3 3 0 0 1-6 0V4ZM3 9h6m6 0h6'
};
const icon=k=>'<svg viewBox="0 0 24 24"><path d="'+shape[k]+'"/></svg>';
const words={
  demolition: t(
    "<p>Jump hits earn 100 extra points. Keep hits under 4.5 s apart to reach ×5. Each charge left at the end of a round is worth 100 more points.</p>",
    "<p>La bonificación por salto es de 100 puntos. Conecta impactos en menos de 4,5 s para llegar a ×5. Cada carga que conserves al pasar de ronda suma otros 100 puntos.</p>",
    "<p>Un saut rapporte 100 points bonus. Enchaîne à moins de 4,5 s pour atteindre ×5. Chaque charge restante en fin de manche vaut 100 points.</p>",
    "<p>Ganhe 100 extras por salto. Acerte golpes com menos de 4,5 s de intervalo para chegar a ×5. Cada carga restante ao fim da rodada vale 100.</p>",
    "<p>Sprungtreffer bringen 100 extra. Triff in Abständen unter 4,5 s für ×5. Jede übrige Ladung am Rundenende bringt 100 Punkte.</p>",
    "<p>За прыжок ещё 100 очков. Бей с интервалом менее 4,5 с для ×5. Каждый заряд в конце раунда даёт ещё 100 очков.</p>",
    "<p>跳跃撞击额外获得100分。连击间隔小于4.5秒可达×5。每轮结束时每格剩余能量再加100分。</p>",
    "<p>ジャンプ攻撃は100点追加。4.5秒未満の間隔で連続ヒットして最大×5。ラウンド終了時に残ったチャージ1つにつき100点。</p>",
    "<p>점프 공격은 100점 추가. 4.5초 미만 간격으로 공격해 최대 ×5까지 올리세요. 라운드 종료 시 남은 충전량당 100점 추가.</p>",
    "<p>تمنحك ضربة القفز 100 نقطة إضافية. اجعل الفاصل بين الضربات أقل من 4.5 ثانية لتصل إلى ×5. لكل شحنة متبقية في نهاية الجولة 100 نقطة.</p>"
  ),
  crates: t(
    "<p>A crate spins the reel for one second. Press during the spin for immediate use on reveal or save it for later. Use <kbd>Q</kbd>, <kbd>.</kbd> for P2 or the controller item button (default <kbd>LB</kbd>).",
    "<p>Al recoger una caja, la ruleta gira un segundo. Pulsa antes de que pare para usar el objeto en cuanto salga o guárdalo para más tarde. Usa <kbd>Q</kbd>, <kbd>.</kbd> para J2 o el botón de objeto del mando (<kbd>LB</kbd> por defecto).",
    "<p>La roue tourne une seconde. Appuie pendant le tirage pour utiliser l’objet dès sa sortie ou garde-le. Utilise <kbd>Q</kbd>, <kbd>.</kbd> pour J2 ou le bouton d’objet (<kbd>LB</kbd> par défaut).",
    "<p>A roleta gira por um segundo. Aperte antes de parar para usar o item na hora ou guarde-o. Use <kbd>Q</kbd>, <kbd>.</kbd> para J2 ou o botão de item (<kbd>LB</kbd> por padrão).",
    "<p>Die Walze dreht sich eine Sekunde. Drücke währenddessen für sofortigen Einsatz beim Stopp oder spare das Item auf. Nutze <kbd>Q</kbd>, <kbd>.</kbd> für S2 oder die Itemtaste (Standard <kbd>LB</kbd>).",
    "<p>Рулетка крутится секунду. Нажми до остановки, чтобы применить предмет сразу, или сохрани его. Используй <kbd>Q</kbd>, <kbd>.</kbd> для И2 или кнопку предмета (обычно <kbd>LB</kbd>).",
    "<p>拾取箱子后转盘旋转一秒。停下前按键可在揭晓时立刻使用，也可留待以后。按<kbd>Q</kbd>、玩家2按<kbd>.</kbd>或使用手柄道具键（默认<kbd>LB</kbd>）。",
    "<p>箱を取ると1秒間抽選。回転中に押すと決定時に即使用、押さずに温存も可能。<kbd>Q</kbd>、2Pは<kbd>.</kbd>、コントローラーではアイテムボタン（初期設定<kbd>LB</kbd>）。",
    "<p>상자를 얻으면 1초간 룰렛이 돌아갑니다. 멈추기 전에 누르면 결과가 나올 때 바로 사용하고, 아니면 보관합니다. <kbd>Q</kbd>, P2는 <kbd>.</kbd>, 또는 컨트롤러 아이템 버튼(기본 <kbd>LB</kbd>)을 누르세요.",
    "<p>تدور العجلة لثانية عند التقاط صندوق. اضغط قبل توقفها لاستخدام الأداة فور ظهورها أو احتفظ بها. استخدم <kbd>Q</kbd> أو <kbd>.</kbd> للاعب الثاني أو زر الأداة (افتراضيًا <kbd>LB</kbd>)."
  ),
  magnet: t(
    " With the magnet, aim and press again to throw.",
    " Con el imán, apunta y pulsa de nuevo para lanzar.",
    " Avec l’aimant, vise et rappuie pour lancer.",
    " Com o ímã, mire e aperte de novo para lançar.",
    " Mit Magnet zielen und erneut drücken zum Werfen.",
    " С магнитом прицелься и нажми снова для броска.",
    " 使用磁铁时瞄准并再次按键投球。",
    " マグネット使用時は狙ってもう一度押して投げます。",
    " 자석 사용 시 조준하고 다시 눌러 던지세요.",
    " مع المغناطيس صوّب واضغط مجددًا للرمي."
  ),
  surprise: t("Surprise", "Sorpresa", "Surprise", "Surpresa", "Überraschung", "Сюрприз", "惊喜", "サプライズ", "깜짝 선물", "مفاجأة"),
  auto: t("Auto-use", "Uso automático", "Usage auto", "Uso automático", "Auto-Einsatz", "Авто", "自动使用", "自動使用", "자동 사용", "استخدام آلي"),
  immediate: t("Use on reveal", "Usar al salir", "Utiliser au tirage", "Usar ao sair", "Sofort nutzen", "Применить сразу", "揭晓即用", "決定時に使う", "즉시 사용", "استخدم فورًا"),
  item: t("Item", "Objeto", "Objet", "Item", "Item", "Предмет", "道具", "アイテム", "아이템", "أداة"),
  throwBall: t("Throw ball", "Lanzar balón", "Lancer la balle", "Lançar a bola", "Ball werfen", "Бросить мяч", "投球", "ボールを投げる", "공 던지기", "ارم الكرة"),
  useItem: t("Use item", "Usar objeto", "Utiliser l’objet", "Usar item", "Item nutzen", "Применить предмет", "使用道具", "使う", "아이템 사용", "استخدم الأداة"),
  tap: t("Tap", "Toca", "Touche", "Toque", "Tippen", "Коснись", "轻触", "タップ", "탭", "المس"),
  either: t("Q or .", "Q o .", "Q ou .", "Q ou .", "Q oder .", "Q или .", "Q 或 .", "Q または .", "Q 또는 .", "Q أو ."),
  respawn: t("Respawn", "Reapareces", "Retour", "Retorno", "Neustart", "Возврат", "重生", "復帰", "부활", "عودة"),
  capsized: t("Capsized", "Vuelco", "Chavirage", "Virada", "Gekentert", "Переворот", "翻船", "転覆", "전복", "انقلاب"),
  throw: t("Throw", "Lanzar", "Lancer", "Lançar", "Werfen", "Бросок", "投掷", "投げる", "던지기", "ارم"),
  aim: t("Aim", "Apunta", "Vise", "Mire", "Zielen", "Целься", "瞄准", "狙う", "조준", "صوّب"),
  use: t("Use", "Usar", "Utiliser", "Usar", "Nutzen", "Применить", "使用", "使う", "사용", "استخدم"),
  charges: t("Charges", "Cargas", "Charges", "Cargas", "Ladungen", "Заряды", "能量", "チャージ", "충전", "شحنات")
};
export function fieldGuide(mode,map,waves,itemButton='RB'){
  if(mode===3)return words.demolition;
  const list=itemPool(mode>3?1:mode,map,waves,typeof __BALANCE__!=='undefined'&&__BALANCE__);
  const trial=typeof __BALANCE__!=='undefined'&&__BALANCE__;
  const cadence=trial?t(
    'After 20 seconds of live play a crate rises in each half. Break one to shorten the wait.',
    'A los 20 segundos de juego surge una caja en cada mitad. Rompe una para acortar la espera.',
    'Après 20 secondes de jeu, une caisse surgit de chaque côté. Brise-la pour réduire le délai.',
    'Após 20 segundos de jogo, surge uma caixa de cada lado. Quebre uma para reduzir a espera.',
    'Nach 20 Spielsekunden taucht pro Hälfte eine Kiste auf. Jede zerstörte Kiste verkürzt die Wartezeit.',
    'Через 20 секунд игры на каждой половине всплывёт ящик. Разбей ящик, чтобы сократить ожидание.',
    '开赛 20 秒后，两边各浮出一个箱子。撞碎箱子可缩短等待时间。','開始20秒後に両陣に箱が浮上。壊すと待ち時間が短縮。','경기 20초 후 양쪽에 상자가 하나씩 떠오릅니다. 부수면 대기 시간이 줄어요.','بعد 20 ثانية من اللعب يظهر صندوق في كل نصف. حطّم صندوقًا لتقصير الانتظار.'
  ):'';
  const controllerKey=String(itemButton||'—').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const crates=trial?'<p>'+cadence+'</p>'+words.crates.replace('<kbd>LB</kbd>','<kbd>'+controllerKey+'</kbd>'):words.crates;
  return crates+(list.includes('magnet')?words.magnet:'')+'</p><div class="objectList">'+list.map(k=>'<div>'+icon(k)+'<span><b>'+ITEMS[k].name+'</b> · '+ITEMS[k].duration.toLocaleString(lang)+' s<br>'+desc[k]+'</span></div>').join('')+'</div>';
}
// Two slots either side of the cursor keep the belt full at both ends.
// The belt follows the game clock, including pauses and dropped frames.
function reel(m,p,reduce){
  if(reduce)return '<div class="reel still">'+icon('mystery')+'</div>';
  const list=p.rollPool||itemPool(m.mode,m.map,m.waves,m.balance);
  const items=list.length===1?[...list,'mystery']:list;
  const winner=items.indexOf(p.item),n=ROLL_STOPS.length-1;
  let strip='';
  for(let i=-2;i<=n+2;i++){
    const k=items[((winner+i-n)%items.length+items.length)%items.length];
    strip+='<i class="token" data-kind="'+k+'">'+icon(k)+'</i>';
  }
  return '<div class="reel"><div class="belt">'+strip+'</div><i class="cursor"></i></div>';
}
const burst='<div class="confetti" aria-hidden="true">'+Array.from({length:10},(_,i)=>
  '<i style="--spin:'+i*36+'deg;--reach:'+(i%2?2.36:1.75)+'em"></i>').join('')+'</div>';
function spinCard(node,m,p,key,reduce){
  if(node._rider!==p||node._rollItem!==p.item||node._reduced!==reduce){
    node._rider=p;node._rollItem=p.item;node._reduced=reduce;
    node.innerHTML=reel(m,p,reduce)+'<span><strong>'+words.surprise+'</strong><small></small></span>';
    node._caption=node.querySelector('small');node._html='';
  }
  const action=p.rollQueued?words.auto:key+' · '+words.immediate;
  if(node._caption.textContent!==action)node._caption.textContent=action;
  const step=p.rollIndex,elapsed=ROLL_TIME-p.rollTime;
  const phase=(elapsed-ROLL_STOPS[step])/(ROLL_STOPS[step+1]-ROLL_STOPS[step]);
  const slide=step+Math.max(0,Math.min(1,phase));
  node.style.setProperty('--shift',(-2.44*slide).toFixed(3)+'em');
  node.style.setProperty('--time',String(elapsed/ROLL_TIME));
}
export function equipment(m,touch,itemKey,second,reduce=false){
  const show=m.open&&m.mode!==3&&m.phase!=='point';
  for(let i=0;i<2;i++){
    const p=m.ps[i],node=$('item'+(i+1)),k=p.active||p.item,held=m.b.owner===p.id;
    const available=!!(show&&(i===0||m.local));
    const spinning=p.rollTime>0,blocked=p.out>0||p.tumble>0;
    node.hidden=!available||!k&&!blocked;
    if(!i&&touch){
      const b=$('itemTouch');b.hidden=!available;
      b.classList.toggle('ready',!!p.item||held);
      b.classList.toggle('pending',spinning&&p.rollQueued);
      const token=spinning?'mystery':k||'';
      if(b.dataset.icon!==token||b.dataset.held!==String(held)){
        b.dataset.icon=token;b.dataset.held=String(held);b.innerHTML=token?icon(token):words.item;
        b.setAttribute('aria-label',spinning?words.immediate:held?words.throwBall:words.useItem);
      }
    }
    const rolling=!!(available&&spinning&&!blocked);
    const landing=!!(available&&!blocked&&!spinning&&k&&p.rollFlash>0&&!reduce);
    node.classList.toggle('rolling',rolling);node.classList.toggle('landed',landing);
    if(!rolling){node._rider=null;node._rollItem='';node._caption=null;}
    if(node.hidden)continue;
    const button=itemKey(second?1:i,second);
    const key=touch?words.tap:(i?'.':second?words.either:'Q')+(button?' / '+button:'');
    if(rolling){spinCard(node,m,p,key,reduce);continue;}
    let html='';
    if(blocked)html='<b>'+(p.out>0?words.respawn:words.capsized)+' · '+(p.out||p.tumble).toFixed(1)+' s</b>';
    else{
      const title=held?words.throw:ITEMS[k].name;
      const sub=held?words.aim+' · '+key:p.active?desc[k]:key+' · '+words.use;
      html=(landing?burst:'')+'<i class="prize" data-kind="'+k+'">'+icon(k)+'</i><span><strong>'+title+'</strong><small>'+sub+'</small></span>';
    }
    if(landing){
      const progress=1-p.rollFlash/LAND_TIME;
      node.style.setProperty('--bloom',String((1-progress)**2));
      node.style.setProperty('--pop',String(Math.sin(Math.min(1,progress*2.35)*Math.PI)));
      node.style.setProperty('--scatter',String(1-(1-progress)**3));
    }
    if(node._html!==html){node._html=html;node.innerHTML=html;}
    node.style.setProperty('--time',String(held?Math.max(0,1-p.carry/2.4):p.active?p.itemTime/ITEMS[k].duration:1));
  }
  const d=m.demolition,slot=$('charge');
  slot.hidden=!(m.open&&m.mode===3);
  if(!slot.hidden){
    const text=words.charges+' '+d.charges+' / '+d.maxCharges;
    if(slot.textContent!==text)slot.textContent=text;
    slot.classList.toggle('dry',!d.charges);
  }
}
// Only the energetic part of a front can destabilise the hull. Draw that
// arc and a small arrow showing which way it is travelling.
function radarWaves(c,m,scale){
  c.save();
  c.strokeStyle=c.fillStyle;c.lineCap='round';
  const z=-crestDistance(0,0,m.time);
  c.lineWidth=5;
  for(const lane of [z-172,z,z+172]){
    if(Math.abs(lane)>m.halfZ+8)continue;
    c.beginPath();
    for(let i=0;i<=24;i++){
      const x=m.halfX*(i/12-1);
      c.lineTo(x*scale,(lane-crestDistance(x,z,m.time))*scale);
    }
    c.stroke();
  }
  c.lineWidth=3.5;
  for(const f of frontsAt(m.time)){
    if(f.amplitude<.3)continue;
    const span=f.width*Math.sqrt(Math.log(f.amplitude/.3));
    c.save();
    c.translate((f.nx*f.offset-f.nz*f.lateral)*scale,(f.nz*f.offset+f.nx*f.lateral)*scale);
    c.rotate(Math.atan2(f.nz,f.nx));
    c.beginPath();
    const bend=f.bend*span*span*scale;
    c.moveTo(-bend,-span*scale);
    c.quadraticCurveTo(bend,0,-bend,span*scale);
    c.stroke();
    c.beginPath();c.moveTo(8,0);c.lineTo(1,-4);c.lineTo(1,4);c.fill();
    c.restore();
  }
  c.restore();
}

// Radar uses metres so every symbol lines up with its actual point of contact.
export function openRadar(c,m){
  c.save();
  const scale=110/m.halfZ,x=m.halfX*scale;
  c.beginPath();c.roundRect(-x,-110,2*x,220,16);c.fillStyle='#135299ad';c.fill();
  c.strokeStyle='#76faffbd';c.lineWidth=1.8;c.stroke();c.clip();
  const dot=(o,r,col)=>{
    c.beginPath();c.arc(o.x*scale,o.z*scale,r,0,Math.PI*2);c.fillStyle=col;c.fill();
  };
  if(m.mode<2){
    c.fillStyle='#a1faff96';c.fillRect(-x,-1,2*x,2);
    if(m.mode===1){
      const post=scale*OPEN.mouth;
      c.fillStyle='#ff6761';c.fillRect(-post,-110,post*2,5);
      c.fillStyle='#36cfff';c.fillRect(-post,105,post*2,5);
      if(m.reef)for(const o of m.reefs)dot(o,5,'#ffa94e');
    }
  }
  if(m.wave&&m.map!=='lagoon'){
    c.fillStyle=m.map==='storm'?'#ffdab6bb':'#6dffff88';
    if(mixedSeas)radarWaves(c,m,scale);
    else{
      const z=-crestDistance(0,0,m.time);
      for(const lane of [z-172,z,z+172])if(Math.abs(lane)<=m.halfZ+4)c.fillRect(-x,lane*scale-3,2*x,6);
    }
  }
  for(const d of m.drops)if(!d.wait)dot(d,m.mode===1?2.08:2.7,'#ffc1ff');
  if(m.mode===3){
    const d=m.demolition;
    for(const f of d.forts)if(f.hp>0)dot(f,5.6+f.hp,'#ff815e');
    for(const cell of d.cells)if(cell.wait<=0)dot(cell,5.5,'#64ff99');
    if(d.target){c.beginPath();c.arc(d.target.x*scale,d.target.z*scale,13,0,Math.PI*2);c.lineWidth=2;c.strokeStyle='#fffe47';c.stroke();}
  }else if(m.mode===2){
    const s=m.circuitState;if(s.next)dot(s.next,4,'#b1fdff');if(s.target)dot(s.target,8,'#fffd24');
  }
  for(const p of m.ps){
    if(p.out>0||m.mode>=2&&p.id)continue;
    c.save();c.translate(p.x*scale,p.z*scale);c.rotate(-p.angle);
    if(!p.id&&m.inertia&&m.ride!=='map'&&!m.local){
      c.beginPath();c.moveTo(0,0);c.arc(0,0,45,-2.36,-.78);c.closePath();
      c.fillStyle='#87f6ff42';c.fill();
    }
    c.beginPath();c.moveTo(0,-11);c.lineTo(7,8);c.lineTo(0,5);c.lineTo(-7,8);c.closePath();
    c.fillStyle=p.id%2?'#ff5667':'#29caff';c.strokeStyle=p.id?'#040a39':'white';c.lineWidth=3.5;c.stroke();c.fill();c.restore();
  }
  if(m.mode<2){dot(m.b,8,'#061242');dot(m.b,6,'#fff');}
  c.restore();
}
