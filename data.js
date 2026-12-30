// ===== Данные игры =====
const MAP_SIZE = 160;
const PARCEL = 8;
const PARCELS = MAP_SIZE / PARCEL; // 12

const CROPS = {
  wheat:      { name: 'Пшеница',    icon: '🌾', seed: 8,   price: 22,  days: 2, xp: 4,  lvl: 1, color: '#e3b23c' },
  carrot:     { name: 'Морковь',    icon: '🥕', seed: 14,  price: 38,  days: 2, xp: 6,  lvl: 1, color: '#e87a24' },
  potato:     { name: 'Картофель',  icon: '🥔', seed: 20,  price: 55,  days: 3, xp: 9,  lvl: 2, color: '#c9a06a' },
  tomato:     { name: 'Томат',      icon: '🍅', seed: 30,  price: 85,  days: 3, xp: 12, lvl: 3, color: '#e0432f' },
  strawberry: { name: 'Клубника',   icon: '🍓', seed: 45,  price: 125, days: 3, xp: 16, lvl: 4, color: '#e63946' },
  corn:       { name: 'Кукуруза',   icon: '🌽', seed: 70,  price: 190, days: 4, xp: 22, lvl: 5, color: '#f2d13c' },
  pumpkin:    { name: 'Тыква',      icon: '🎃', seed: 110, price: 320, days: 4, xp: 32, lvl: 6, color: '#f08a24' },
  sunflower:  { name: 'Подсолнух',  icon: '🌻', seed: 160, price: 470, days: 5, xp: 45, lvl: 8, color: '#f5c518' }
};

const GOODS = {
  // Урожай
  wheat:      { name: 'Пшеница',    icon: '🌾', price: 22 },
  carrot:     { name: 'Морковь',    icon: '🥕', price: 38 },
  potato:     { name: 'Картофель',  icon: '🥔', price: 55 },
  tomato:     { name: 'Томат',      icon: '🍅', price: 85 },
  strawberry: { name: 'Клубника',   icon: '🍓', price: 125 },
  corn:       { name: 'Кукуруза',   icon: '🌽', price: 190 },
  pumpkin:    { name: 'Тыква',      icon: '🎃', price: 320 },
  sunflower:  { name: 'Подсолнух',  icon: '🌻', price: 470 },
  // Продукты хозяйства
  egg:        { name: 'Яйца',       icon: '🥚', price: 30 },
  milk:       { name: 'Молоко',     icon: '🥛', price: 75 },
  honey:      { name: 'Мёд',        icon: '🍯', price: 60 },
  flour:      { name: 'Мука',       icon: '🥣', price: 55 },
  bread:      { name: 'Хлеб',       icon: '🍞', price: 130 },
  // Рыба
  crucian:    { name: 'Карась',     icon: '🐟', price: 26 },
  perch:      { name: 'Окунь',      icon: '🐟', price: 52 },
  pike:       { name: 'Щука',       icon: '🐟', price: 98 },
  catfish:    { name: 'Сом',        icon: '🐟', price: 165 },
  trout:      { name: 'Форель',     icon: '🐟', price: 230 },
  sturgeon:   { name: 'Осётр',      icon: '🐟', price: 520 },
  // Руды и минералы
  coal:       { name: 'Уголь',      icon: '⚫', price: 18 },
  ironOre:    { name: 'Железная руда', icon: '⛰', price: 32 },
  copperOre:  { name: 'Медная руда',   icon: '🔶', price: 28 },
  graphite:   { name: 'Графит',     icon: '✏️', price: 42 },
  goldOre:    { name: 'Золотая руда', icon: '🪙', price: 95 },
  diamond:    { name: 'Алмаз',      icon: '💎', price: 520 },
  obsidian:   { name: 'Обсидиан',   icon: '⬛', price: 85 },
  // Продукты завода
  ironBar:    { name: 'Железный слиток', icon: '🔩', price: 85 },
  copperBar:  { name: 'Медный слиток',   icon: '🔶', price: 75 },
  goldBar:    { name: 'Золотой слиток',  icon: '🏅', price: 260 },
  steel:      { name: 'Сталь',      icon: '⚙️', price: 190 }
};

const FISH = {
  crucian:  { name: 'Карась', icon: '🐟', weight: 34, xp: 3 },
  perch:    { name: 'Окунь',  icon: '🐟', weight: 26, xp: 4 },
  pike:     { name: 'Щука',   icon: '🐟', weight: 16, xp: 6 },
  catfish:  { name: 'Сом',    icon: '🐟', weight: 8,  xp: 9 },
  trout:    { name: 'Форель', icon: '🐟', weight: 6,  xp: 12 },
  sturgeon: { name: 'Осётр',  icon: '🐟', weight: 2,  xp: 18 }
};

const ORES = {
  coal:     { name: 'Угольная жила', good: 'coal',      min: 2, max: 4, energy: 6,  xp: 4 },
  iron:     { name: 'Железная руда', good: 'ironOre',   min: 2, max: 3, energy: 7,  xp: 5 },
  copper:   { name: 'Медная руда',   good: 'copperOre', min: 2, max: 4, energy: 6,  xp: 5 },
  gold:     { name: 'Золотая жила',  good: 'goldOre',   min: 1, max: 3, energy: 8,  xp: 9 },
  graphite: { name: 'Графит',        good: 'graphite',  min: 2, max: 3, energy: 6,  xp: 5 },
  diamond:  { name: 'Алмазная жила', good: 'diamond',   min: 1, max: 2, energy: 10, xp: 16 }
};

const RECIPES = [
  { in: { ironOre: 1, coal: 1 },    out: { ironBar: 1 } },
  { in: { copperOre: 1, coal: 1 },  out: { copperBar: 1 } },
  { in: { goldOre: 1, coal: 1 },    out: { goldBar: 1 } },
  { in: { ironBar: 1, coal: 1 },    out: { steel: 1 } }
];

const BUILDINGS = {
  coop:       { name: 'Курятник', icon: '🐔', cost: 150,  wood: 10, stone: 2,  lvl: 1, out: 'egg',   qty: 2, desc: 'Куры несут 2 яйца каждое утро. Строй забор и сторожей, чтобы лисы не растащили кур.' },
  well:       { name: 'Колодец',  icon: '💧', cost: 90,   wood: 4,  stone: 8,  lvl: 1, desc: 'Поливает грядки 5×5 вокруг себя каждую ночь.' },
  apiary:     { name: 'Пасека',   icon: '🐝', cost: 320,  wood: 12, stone: 4,  lvl: 2, out: 'honey', qty: 2, desc: 'Пчёлы приносят 2 мёда каждое утро.' },
  watchtower: { name: 'Сторожевая башня', icon: '🗼', cost: 600, wood: 20, stone: 10, lvl: 3, desc: '+15 к защите фермы от ночных налётов.' },
  barn:       { name: 'Коровник', icon: '🐄', cost: 500,  wood: 25, stone: 10, lvl: 3, out: 'milk',  qty: 2, desc: 'Коровы дают 2 молока каждое утро.' },
  pond:       { name: 'Рыбный пруд', icon: '🎣', cost: 900, wood: 15, stone: 10, lvl: 4, out: 'fish', qty: 0, desc: 'Разводят рыбу: каждое утро 2–3 рыбы плывут в амбар.' },
  mill:       { name: 'Мельница', icon: '⚙',  cost: 700,  wood: 30, stone: 20, lvl: 4, desc: 'Мелет до 10 пшеницы в муку за ночь. Мука стоит в 2,5 раза дороже.' },
  mine:       { name: 'Шахта',    icon: '⛏', cost: 1200, wood: 20, stone: 20, lvl: 5, desc: 'Строится только в горах (серая или снежная земля). Ночью добывает руду, уголь, золото и иногда алмазы.' },
  guardhouse: { name: 'Дом сторожа', icon: '💂', cost: 1200, wood: 20, stone: 15, lvl: 5, desc: '+30 к защите. Сторож охраняет кур и амбар по ночам.' },
  greenhouse: { name: 'Теплица',  icon: '🌿', cost: 1000, wood: 35, stone: 25, lvl: 5, desc: 'Поливает 7×7 вокруг и ускоряет рост на +1 за ночь.' },
  bakery:     { name: 'Пекарня',  icon: '🥖', cost: 1500, wood: 40, stone: 30, lvl: 6, desc: 'Печёт до 4 муки в 8 хлебов за ночь.' },
  factory:    { name: 'Завод',    icon: '🏭', cost: 2000, wood: 30, stone: 30, lvl: 7, desc: 'Переплавляет руду в слитки и сталь (нужен уголь). Слитки стоят в 2–3 раза дороже руды.' }
};

const UPGRADES = {
  tools:     { name: 'Хороший инструмент', icon: '🔧', max: 4, cost: 260, mult: 2.3, lvl: 1, desc: 'Каждое действие тратит на 1 энергии меньше.' },
  house:     { name: 'Дом', icon: '🏡', max: 4, cost: 400, mult: 2.4, lvl: 1, desc: '+25 к запасу энергии за уровень.' },
  trader:    { name: 'Торговый патент', icon: '📜', max: 3, cost: 450, mult: 2.6, lvl: 2, desc: '+10% к цене продажи урожая за уровень.' },
  watering:  { name: 'Ночной полив', icon: '🚿', max: 1, cost: 700, mult: 1, lvl: 3, desc: 'Работник сам поливает все грядки каждую ночь.' },
  guard:     { name: 'Наёмный сторож', icon: '💂', max: 3, cost: 600, mult: 2.0, lvl: 2, desc: '+12 к защите за уровень. Зарплата 40 🪙 в день за уровень.' },
  fishing:   { name: 'Рыбацкие снасти', icon: '🎣', max: 3, cost: 380, mult: 2.1, lvl: 3, desc: 'Рыбалка тратит на 1 энергии меньше и чаще попадается дорогая рыба.' },
  harvester: { name: 'Сборщик', icon: '🧑‍🌾', max: 1, cost: 1400, mult: 1, lvl: 5, desc: 'Утром собирает созревший урожай в амбар. Нужен ночной полив.' },
  mining:    { name: 'Углубление шахты', icon: '⛏', max: 3, cost: 800, mult: 2.1, lvl: 6, desc: 'Шахта добывает больше руды (2/3/4/5 жил за ночь) и чаще находит золото и алмазы.' },
  chainsaw:  { name: 'Лесоповальная машина', icon: '🛠', max: 3, cost: 900, mult: 2.0, lvl: 4, machine: true, desc: 'Сама валит деревья на твоей земле каждую ночь: 6 / 10 / 14 деревьев.' },
  excavator: { name: 'Буровая машина', icon: '🚜', max: 3, cost: 1500, mult: 2.0, lvl: 6, machine: true, desc: 'Сама добывает камни и руду на твоей земле: 5 / 8 / 11 жил за ночь.' }
};

const STOCKS = {
  milk:   { name: 'Молочная долина', icon: '🥛', base: 100, div: 0.035, desc: 'Надёжные дивиденды 3,5% в день.' },
  agro:   { name: 'АгроТех',         icon: '🚜', base: 250, div: 0.055, desc: 'Дивиденды 5,5% в день. Цена качается сильнее.' },
  export: { name: 'Экспорт-Трейд',   icon: '🚢', base: 500, div: 0.08,  desc: 'Дивиденды 8% в день. Самый рискованный.' }
};

const WEATHER = {
  sunny: { name: 'Ясно',  icon: '☀️' },
  cloud: { name: 'Облачно', icon: '⛅' },
  rain:  { name: 'Дождь', icon: '🌧' }
};

const STORY = [
  {
    ch: 'Гл. 1', title: 'Дедушкино наследство', speaker: 'Дед Егор',
    intro: 'Здравствуй, внучек! Это наша старая ферма в Долине Солнца. Земля тут золотая, только трава заросла.\nВозьми мотыгу (⛏), вспаши 4 клетки и посади на них любые семена (🌱).',
    desc: 'Посадите 4 растения на вспаханные грядки.',
    progress: s => [Math.min(s.stats.planted, 4), 4],
    done: s => s.stats.planted >= 4,
    reward: { gold: 80, seeds: { wheat: 6 } },
    rewardText: '80 🪙 и 6 семян пшеницы'
  },
  {
    ch: 'Гл. 2', title: 'Первый урожай', speaker: 'Дед Егор',
    intro: 'Молодец! Теперь полей грядки лейкой (💧). Ночью земля должна быть влажной, иначе рост встанет.\nПотом нажми «Спать» — и утром смотри, что выросло.',
    desc: 'Соберите 4 созревших растения (инструмент ✋ или семена).',
    progress: s => [Math.min(s.stats.harvested, 4), 4],
    done: s => s.stats.harvested >= 4,
    reward: { gold: 120, seeds: { carrot: 6 } },
    rewardText: '120 🪙 и 6 семян моркови'
  },
  {
    ch: 'Гл. 3', title: 'Расширение фермы', speaker: 'Марта с рынка',
    intro: 'Привет! Я Марта с рынка. Твои овощи — чудо! Но участок маловат.\nВыбери инструмент «Земля» (🗺) и купи соседний участок. Деревья и камни убери топором (⚒).\nЧем дальше на восток за реку — тем выше горы: там руда, золото, алмазы и вулкан.',
    desc: 'Купите 1 новый участок земли (инструмент 🗺 Земля).',
    progress: s => [Math.min(s.stats.expanded, 1), 1],
    done: s => s.stats.expanded >= 1,
    reward: { gold: 220, wood: 12 },
    rewardText: '220 🪙 и 12 🌳'
  },
  {
    ch: 'Гл. 4', title: 'Уютное хозяйство', speaker: 'Плотник Борис',
    intro: 'Ферма растёт на глазах! Пора ставить первую постройку.\nОткрой «Постройки» и выбери, например, курятник или колодец. Потом кликни на свободную клетку своей фермы.',
    desc: 'Постройте 1 любую постройку.',
    progress: s => [Math.min(s.stats.built, 1), 1],
    done: s => s.stats.built >= 1,
    reward: { gold: 300, stone: 15 },
    rewardText: '300 🪙 и 15 ⛰'
  },
  {
    ch: 'Гл. 5', title: 'Живое хозяйство', speaker: 'Дед Егор',
    intro: 'Куры, пчёлы и коровы — вот где деньги! Построй ещё две хозяйственные постройки: курятник, пасеку или коровник.\nКаждое утро они приносят продукты в амбар.',
    desc: 'Постройте 2 хозяйственные постройки (курятник, пасека, коровник).',
    progress: s => [Math.min(s.stats.animals, 2), 2],
    done: s => s.stats.animals >= 2,
    reward: { gold: 450, seeds: { potato: 8 } },
    rewardText: '450 🪙 и 8 семян картофеля'
  },
  {
    ch: 'Гл. 6', title: 'Первый инвестор', speaker: 'Банкир Аркадий',
    intro: 'Деньги должны работать! Я банкир Аркадий.\nОткрой «Инвестиции»: положи деньги в банк под 4% в день или купи акции — они платят дивиденды. Вложи не меньше 300 монет.',
    desc: 'Вложите 300 монет: вклад в банке или акции.',
    progress: s => [Math.min(investedValue(), 300), 300],
    done: () => investedValue() >= 300,
    reward: { gold: 550 },
    rewardText: '550 🪙'
  },
  {
    ch: 'Гл. 7', title: 'Опытный фермер', speaker: 'Дед Егор',
    intro: 'Хозяйство растёт — расти должен и фермер. Получай опыт за каждый урожай и постройку.\nДостигни 4 уровня.',
    desc: 'Достигните 4 уровня фермера.',
    progress: s => [Math.min(s.level, 4), 4],
    done: s => s.level >= 4,
    reward: { gold: 700, seeds: { tomato: 6 } },
    rewardText: '700 🪙 и 6 семян томата'
  },
  {
    ch: 'Гл. 8', title: 'Настоящий рыбак', speaker: 'Рыбак Фома',
    intro: 'Река кормит не хуже поля! Возьми удочку (🎣 «Рыбалка») и кликни по воде.\nВ верховьях (север) и ночью чаще попадается форель, в низинах — сом. Осётр — редкий и очень дорогой.',
    desc: 'Поймайте 5 рыб удочкой.',
    progress: s => [Math.min(s.stats.fished, 5), 5],
    done: s => s.stats.fished >= 5,
    reward: { gold: 450 },
    rewardText: '450 🪙'
  },
  {
    ch: 'Гл. 9', title: 'Кладоискатель', speaker: 'Старый шахтёр Гриша',
    intro: 'Под горами на востоке — целая сокровищница: уголь, железо, медь, графит, золото и алмазы!\nКупи участок в горах, разбей жилу киркой (⚒) или построй шахту (⛏, строится только на серой или снежной земле).',
    desc: 'Добудьте 5 рудных жил (киркой или шахтой).',
    progress: s => [Math.min(s.stats.mined, 5), 5],
    done: s => s.stats.mined >= 5,
    reward: { gold: 700, stone: 20 },
    rewardText: '700 🪙 и 20 ⛰'
  },
  {
    ch: 'Гл. 10', title: 'Защитник фермы', speaker: 'Сторож Семён',
    intro: 'Слушай, фермер: как только хозяйство разбогатело, по ночам стали шастать лисы и варвары. Они тащат продукты, золото и курочек!\nСтавь заборы (🌳 «Забор»), сторожевую башню, дом сторожа или найми охрану. Защита должна быть не меньше 15.',
    desc: 'Поднимите защиту фермы до 15 (заборы, башня, сторож).',
    progress: s => [Math.min(defensePower(), 15), 15],
    done: () => defensePower() >= 15,
    reward: { gold: 900 },
    rewardText: '900 🪙'
  },
  {
    ch: 'Гл. 11', title: 'Мастер урожая', speaker: 'Марта с рынка',
    intro: 'Слух идёт, что ты лучший поставщик в долине! Докажи это: собери 60 урожаев.\nЗаодно построй мельницу — она превращает пшеницу в дорогую муку.',
    desc: 'Соберите 60 урожаев всего.',
    progress: s => [Math.min(s.stats.harvested, 60), 60],
    done: s => s.stats.harvested >= 60,
    reward: { gold: 1500, wood: 30 },
    rewardText: '1500 🪙 и 30 🌳'
  },
  {
    ch: 'Гл. 12', title: 'Золотое дно', speaker: 'Банкир Аркадий',
    intro: 'Ферма — это бизнес. Заработай 12 000 монет всего и вложи 2 000 в акции и вклады.\nДивиденды и сложный процент сделают своё дело.',
    desc: 'Заработайте 12 000 🪙 всего и держите 2 000 🪙 в инвестициях.',
    progress: s => [Math.min(Math.floor(Math.min(s.stats.earned, 12000) / 12000 * 50 + Math.min(investedValue(), 2000) / 2000 * 50), 100), 100],
    done: s => s.stats.earned >= 12000 && investedValue() >= 2000,
    reward: { gold: 3000, seeds: { sunflower: 8 } },
    rewardText: '3000 🪙 и 8 семян подсолнуха'
  },
  {
    ch: 'Гл. 13', title: 'Свой завод', speaker: 'Инженер Виктор',
    intro: 'Руду выгоднее перерабатывать! Построй «Завод» (🏭): он плавит железную, медную и золотую руду в слитки, а железо с углём — в сталь.\nЗаводу нужен уголь. Слитки и сталь продаются на рынке в разы дороже руды.',
    desc: 'Постройте завод (🏭).',
    progress: s => [hasBuilding('factory') ? 1 : 0, 1],
    done: () => hasBuilding('factory'),
    reward: { gold: 2500, stone: 25 },
    rewardText: '2500 🪙 и 25 ⛰'
  },
  {
    ch: 'Гл. 14', title: 'Дыхание вулкана', speaker: 'Старый шахтёр Гриша',
    intro: 'На юго-востоке, в горах, спит вулкан. Иногда он просыпается: лава стекает по склонам и сжигает всё на пути.\nЧерез 3 дня лава остывает и превращается в обсидиан — крепкое чёрное стекло, как в Minecraft. Добудь 3 обсидиана киркой (⚒) на остывших склонах.',
    desc: 'Добудьте 3 обсидиана на остывшей лаве.',
    progress: s => [Math.min(s.stats.obsidian, 3), 3],
    done: s => s.stats.obsidian >= 3,
    reward: { gold: 2500 },
    rewardText: '2500 🪙'
  },
  {
    ch: 'Гл. 15', title: 'Алмазный король', speaker: 'Старый шахтёр Гриша',
    intro: 'Алмазы — на вершинах, в снежных горах на самом востоке, и в глубокой шахте. Они стоят бешеных денег.\nДобудь 5 алмазов.',
    desc: 'Добудьте 5 алмазов (кирка или шахта).',
    progress: s => [Math.min(s.stats.diamonds, 5), 5],
    done: s => s.stats.diamonds >= 5,
    reward: { gold: 5000 },
    rewardText: '5000 🪙'
  },
  {
    ch: 'Финал', title: 'Легенда Долины Солнца', speaker: 'Дед Егор',
    intro: 'Я горжусь тобой, внучек! Осталось последнее: стань легендой.\nДостигни 10 уровня и построй мельницу, теплицу, пекарню, шахту, рыбный пруд и завод. Удачи!',
    desc: '10 уровень, мельница + теплица + пекарня + шахта + пруд + завод.',
    progress: s => {
      const parts = [s.level >= 10 ? 1 : 0, hasBuilding('mill') ? 1 : 0, hasBuilding('greenhouse') ? 1 : 0, hasBuilding('bakery') ? 1 : 0, hasBuilding('mine') ? 1 : 0, hasBuilding('pond') ? 1 : 0, hasBuilding('factory') ? 1 : 0];
      return [Math.round(parts.reduce((a, b) => a + b, 0) / parts.length * 100), 100];
    },
    done: s => s.level >= 10 && hasBuilding('mill') && hasBuilding('greenhouse') && hasBuilding('bakery') && hasBuilding('mine') && hasBuilding('pond') && hasBuilding('factory'),
    reward: { gold: 15000 },
    rewardText: '15 000 🪙 и титул Легенды Долины!'
  }
];
