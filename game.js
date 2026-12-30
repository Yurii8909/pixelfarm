// ===== Пиксельная Ферма: Долина Солнца — игровая логика =====
const SAVE_KEY = 'pixelfarm_v3';
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const mini = document.getElementById('minimap');
const mctx = mini.getContext('2d');
const $ = id => document.getElementById(id);

let W = 0, H = 0;
function resize() { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; }
window.addEventListener('resize', resize); resize();

const cam = { x: 0, y: 0, zoom: 2 };
let state = null;
let hover = { x: -1, y: -1 };
let mouse = { x: 0, y: 0, down: false, moved: false, sx: 0, sy: 0, cx: 0, cy: 0 };
let placing = null;
let modalName = null;
let particleTexts = [];
let dialogQueue = [], dialogOpen = false;
let lastTime = performance.now(), lastHud = 0, lastMini = 0, lastSave = 0;
let hintText = '';
let warnedLate = false;
const keys = {};

// ======================= УТИЛИТЫ =======================
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rnd(a, b + 1));
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function fmtTime(min) { const h = Math.floor(min / 60) % 24, m = Math.floor(min % 60); return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); }
function addGold(n) { state.gold += n; if (n > 0) state.stats.earned += n; }
function addGood(g, n) { if (n > 0) state.barn[g] = (state.barn[g] || 0) + n; }
function tileAt(x, y) { if (x < 0 || y < 0 || x >= MAP_SIZE || y >= MAP_SIZE) return null; return state.map[y * MAP_SIZE + x]; }
function parcelKey(x, y) { return Math.floor(x / PARCEL) + ',' + Math.floor(y / PARCEL); }
function owned(x, y) { return state.parcels.includes(parcelKey(x, y)); }
function parcelOwned(px, py) { return state.parcels.includes(px + ',' + py); }
function parcelCost() { return Math.round(180 * Math.pow(1.18, state.parcels.length - 4) / 10) * 10; }
function hasBuilding(t) { return state.buildings.some(b => b.t === t); }
function buildingCount(t) { return state.buildings.filter(b => b.t === t).length; }
function investedValue() { let v = state.bank; for (const k in state.stocks) v += state.stocks[k].sh * state.stocks[k].price; return Math.round(v); }
function xpNeed(lvl) { return 60 + (lvl - 1) * 50; }
function priceOf(g) {
  let p = GOODS[g].price;
  if (CROPS[g]) p *= (state.prices[g] || 1) * (1 + 0.1 * state.upgrades.trader);
  return Math.floor(p);
}
function actionCost(base) { return Math.max(1, base - (state.upgrades.tools - 1)); }
function defensePower() {
  if (!state) return 0;
  let d = (state.upgrades.guard || 0) * 12;
  for (const b of state.buildings) { if (b.t === 'watchtower') d += 15; else if (b.t === 'guardhouse') d += 30; }
  for (let i = 0; i < state.map.length; i++) { const o = state.map[i].o; if (o && o.k === 'fence' && o.p) d += 1; }
  return d;
}

// ======================= КАРТА =======================
const VOLCANO_X = 82, VOLCANO_Y = 70;
function riverX(y) { return 50 + Math.round(2.6 * Math.sin(y * 0.13 + 0.5) + 1.4 * Math.sin(y * 0.05)); }
const ORE_TABLES = {
  highland: [['coal', 0.5], ['iron', 0.3], ['copper', 0.2]],
  rock: [['coal', 0.28], ['iron', 0.25], ['copper', 0.2], ['graphite', 0.13], ['gold', 0.09], ['diamond', 0.05]],
  snow: [['coal', 0.14], ['iron', 0.22], ['copper', 0.13], ['graphite', 0.14], ['gold', 0.19], ['diamond', 0.18]]
};
function rollOreTable(biome, r) {
  const tbl = ORE_TABLES[biome]; let acc = 0;
  for (const [k, p] of tbl) { acc += p; if (r < acc) return k; }
  return tbl[tbl.length - 1][0];
}

function genMap() {
  const m = new Array(MAP_SIZE * MAP_SIZE);
  for (let y = 0; y < MAP_SIZE; y++) {
    const rx = riverX(y);
    for (let x = 0; x < MAP_SIZE; x++) {
      const d = Math.abs(x - rx), e = x - rx;
      let t;
      if (d <= 1) t = 'water';
      else if (d === 2) t = 'sand';
      else if (e < 12) t = 'grass';
      else if (e < 19) t = 'highland';
      else if (e < 31) t = 'rock';
      else t = 'snow';
      if (x === 9 && t !== 'water' && t !== 'sand') t = 'road';
      if (y === 30 && x >= rx - 3 && x <= rx + 3) t = 'bridge';
      m[y * MAP_SIZE + x] = { t, o: null, soil: 0, wet: false, cr: null, b: null, cool: 0 };
    }
  }
  // Гора вулкана
  for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
    const x = VOLCANO_X + dx, y = VOLCANO_Y + dy;
    if (x < 0 || y < 0 || x >= MAP_SIZE || y >= MAP_SIZE) continue;
    if (dx * dx + dy * dy <= 42) m[y * MAP_SIZE + x].t = 'rock';
  }
  // Дикая природа
  const startZone = (x, y) => x >= 16 && x <= 31 && y >= 16 && y <= 31;
  for (let y = 0; y < MAP_SIZE; y++) {
    for (let x = 0; x < MAP_SIZE; x++) {
      const tile = m[y * MAP_SIZE + x];
      if (tile.t === 'road' || tile.t === 'bridge' || tile.t === 'water' || tile.t === 'sand' || startZone(x, y)) continue;
      const h = hash2(x, y, 7), h2 = hash2(x, y, 13);
      if (tile.t === 'grass') {
        if (h < 0.08) tile.o = { k: hash2(x, y, 21) < 0.22 ? 'pine' : 'tree', v: Math.floor(h2 * 3) };
        else if (h < 0.1) tile.o = { k: 'bush', v: Math.floor(h2 * 2) };
        else if (h < 0.118) tile.o = { k: 'flowers' };
        else if (h < 0.128) tile.o = { k: 'rock', v: Math.floor(h2 * 2) };
      } else if (tile.t === 'highland') {
        if (h < 0.1) tile.o = { k: 'pine', v: Math.floor(h2 * 2) };
        else if (h < 0.14) tile.o = { k: 'rock', v: Math.floor(h2 * 2) };
        else if (h < 0.2) tile.o = { k: 'ore', v: rollOreTable('highland', h2) };
        else if (h < 0.22) tile.o = { k: 'bush', v: 0 };
      } else if (tile.t === 'rock') {
        if (h < 0.05) tile.o = { k: 'rock', v: Math.floor(h2 * 2) };
        else if (h < 0.24) tile.o = { k: 'ore', v: rollOreTable('rock', h2) };
      } else if (tile.t === 'snow') {
        if (h < 0.04) tile.o = { k: 'rock', v: Math.floor(h2 * 2) };
        else if (h < 0.2) tile.o = { k: 'ore', v: rollOreTable('snow', h2) };
      }
    }
  }
  const set = (x, y, o) => { m[y * MAP_SIZE + x].o = o; };
  // Вулкан: кратер и чистая площадка вокруг
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    if (dx * dx + dy * dy <= 6) set(VOLCANO_X + dx, VOLCANO_Y + dy, null);
  }
  set(VOLCANO_X, VOLCANO_Y, { k: 'volcano' });
  // Стартовая усадьба (дом, дерево, забор, синяя машина, клумбы)
  set(23, 22, { k: 'house' });
  set(26, 21, { k: 'tree', v: 0 });
  set(20, 26, { k: 'car' });
  for (const x of [22, 23, 24, 25]) set(x, 27, { k: 'fence' });
  set(27, 23, { k: 'flowers' }); set(21, 24, { k: 'flowers' }); set(25, 25, { k: 'flowers' });
  set(17, 17, { k: 'tree', v: 1 }); set(29, 19, { k: 'tree', v: 2 });
  set(30, 30, { k: 'pine', v: 0 }); set(17, 30, { k: 'rock', v: 0 }); set(29, 29, { k: 'rock', v: 1 });
  set(18, 18, { k: 'bush', v: 1 }); set(30, 18, { k: 'bush', v: 0 });
  return m;
}

function newState() {
  const s = {
    v: 3, gold: 250, wood: 24, stone: 8, energy: 100, maxEnergy: 100,
    day: 1, time: 360, weather: 'sunny', xp: 0, level: 1,
    seeds: { wheat: 6, carrot: 2 }, seed: 'wheat',
    barn: {}, prices: {}, hot: null,
    upgrades: { tools: 1, house: 1, trader: 0, watering: 0, harvester: 0, guard: 0, mining: 0, fishing: 0, chainsaw: 0, excavator: 0 },
    bank: 0,
    stocks: {
      milk: { sh: 0, price: STOCKS.milk.base },
      agro: { sh: 0, price: STOCKS.agro.base },
      export: { sh: 0, price: STOCKS.export.base }
    },
    buildings: [], parcels: ['2,2', '3,2', '2,3', '3,3'],
    stats: { planted: 0, harvested: 0, watered: 0, expanded: 0, built: 0, animals: 0, earned: 0, fished: 0, mined: 0, obsidian: 0, diamonds: 0, defended: 0, raids: 0 },
    quest: 0, map: genMap(),
    nextErupt: 5, lastRaidDay: -9, coopRaidUntil: 0,
    farmer: { x: 22, y: 23, tx: 22, ty: 23, moving: false, frame: 0 }
  };
  return s;
}

function rollMarket() {
  const ids = Object.keys(CROPS);
  for (const id of ids) state.prices[id] = +(0.8 + Math.random() * 0.6).toFixed(2);
  state.hot = pick(ids);
  state.prices[state.hot] = +(state.prices[state.hot] * 1.6).toFixed(2);
}

function saveGame() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { }
}
function loadGame() {
  let ok = false;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && s.v === 3 && Array.isArray(s.map) && s.map.length === MAP_SIZE * MAP_SIZE) {
        state = s;
        state.farmer.moving = false;
        ok = true;
      }
    }
  } catch (e) { ok = false; }
  if (!ok) { state = newState(); rollMarket(); }
  // защита от старых/битых полей
  if (!state.upgrades) state.upgrades = {};
  for (const k in UPGRADES) if (typeof state.upgrades[k] !== 'number') state.upgrades[k] = 0;
  if (!state.upgrades.tools) state.upgrades.tools = 1;
  if (!state.upgrades.house) state.upgrades.house = 1;
  if (!state.stats) state.stats = {};
  for (const k of ['planted', 'harvested', 'watered', 'expanded', 'built', 'animals', 'earned', 'fished', 'mined', 'obsidian', 'diamonds', 'defended', 'raids']) if (typeof state.stats[k] !== 'number') state.stats[k] = 0;
  if (typeof state.nextErupt !== 'number') state.nextErupt = state.day + 4;
  if (typeof state.coopRaidUntil !== 'number') state.coopRaidUntil = 0;
  if (typeof state.lastRaidDay !== 'number') state.lastRaidDay = -9;
  if (!state.seed) state.seed = 'wheat';
  if (!state.prices || !Object.keys(state.prices).length) rollMarket();
  return ok;
}

// ======================= ДЕЙСТВИЯ =======================
function spendEnergy(cost) {
  if (state.energy < cost) { toast('Нет сил! Иди спать 🌙', 'warn'); return false; }
  state.energy -= cost; return true;
}
function gainXp(n) {
  state.xp += n;
  while (state.xp >= xpNeed(state.level)) {
    state.xp -= xpNeed(state.level);
    state.level++;
    state.maxEnergy += 10; state.energy = state.maxEnergy;
    toast('⭐ Новый уровень: ' + state.level + '! Энергия +10', 'good');
    const unlocked = [];
    for (const id in CROPS) if (CROPS[id].lvl === state.level) unlocked.push('семена: ' + CROPS[id].name);
    for (const id in BUILDINGS) if (BUILDINGS[id].lvl === state.level) unlocked.push('постройка: ' + BUILDINGS[id].name);
    for (const id in UPGRADES) if (UPGRADES[id].lvl === state.level) unlocked.push('техника: ' + UPGRADES[id].name);
    if (unlocked.length) toast('Открыто — ' + unlocked.join(', '));
  }
}
function floatText(wx, wy, text, color) { particleTexts.push({ wx, wy, text, color: color || '#fff3c8', t: 0 }); }
function toast(text, cls) {
  const el = document.createElement('div');
  el.className = 'toast' + (cls ? ' ' + cls : '');
  el.textContent = text;
  $('toasts').appendChild(el);
  setTimeout(() => { el.style.transition = 'opacity .4s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 420); }, 3600);
  const wrap = $('toasts'); while (wrap.children.length > 6) wrap.firstChild.remove();
}
function farmerGo(x, y) {
  const f = state.farmer;
  f.tx = x; f.ty = y; f.moving = true;
}
function tileCenter(x, y) { return { x: (x - y) * 16, y: (x + y) * 8 }; }

function clickTile(x, y) {
  if (x < 0 || y < 0 || x >= MAP_SIZE || y >= MAP_SIZE) return;
  if (placing) { tryPlace(x, y); return; }
  const tile = tileAt(x, y);
  const tool = state.tool || 'hand';
  farmerGo(x, y);
  if (tool === 'hand') actHand(x, y, tile);
  else if (tool === 'hoe') actHoe(x, y, tile);
  else if (tool === 'water') actWater(x, y, tile);
  else if (tool === 'seed') actSeed(x, y, tile);
  else if (tool === 'axe') actAxe(x, y, tile);
  else if (tool === 'fish') actFish(x, y, tile);
  else if (tool === 'fence') actFence(x, y, tile);
  else if (tool === 'land') actLand(x, y);
  checkQuests();
}

function actHand(x, y, tile) {
  if (tile.cr && tile.cr.stage === 3) {
    const id = tile.cr.id;
    if (!spendEnergy(actionCost(3))) return;
    const bonus = Math.random() < 0.18 ? 1 : 0;
    const qty = 1 + bonus;
    addGood(id, qty);
    gainXp(CROPS[id].xp);
    state.stats.harvested++;
    tile.cr = null;
    const c = tileCenter(x, y);
    floatText(c.x, c.y - 20, '+' + qty + ' ' + CROPS[id].icon, '#ffe27a');
  } else if (tile.cr) {
    const c = tileCenter(x, y);
    floatText(c.x, c.y - 18, 'Ещё не выросло', '#ffffff');
  } else if (tile.o && (tile.o.k === 'flowers' || tile.o.k === 'bush')) {
    if (!spendEnergy(actionCost(2))) return;
    tile.o = null; gainXp(2);
  }
}

function actHoe(x, y, tile) {
  if (!owned(x, y)) { toast('Это чужая земля. Купи участок (🗺)', 'warn'); return; }
  if (tile.t !== 'grass') { toast('Пахать можно только на траве у реки', 'warn'); return; }
  if (tile.o || tile.b) { toast('Сначала убери то, что мешает (⚒)', 'warn'); return; }
  if (tile.soil) return;
  const cost = actionCost(5);
  if (!spendEnergy(cost)) return;
  tile.soil = 1; tile.wet = false;
  gainXp(2);
  const c = tileCenter(x, y); floatText(c.x, c.y - 14, '−' + cost + '⚡', '#bfe8a8');
}

function actWater(x, y, tile) {
  if (!owned(x, y)) return;
  if (tile.soil !== 1 || !tile.cr) return;
  if (tile.wet) { toast('Уже полито 💧'); return; }
  const cost = actionCost(3);
  if (!spendEnergy(cost)) return;
  tile.wet = true; state.stats.watered++;
  const c = tileCenter(x, y); floatText(c.x, c.y - 14, '💧', '#9fd3ff');
}

function actSeed(x, y, tile) {
  if (!owned(x, y)) { toast('Это чужая земля', 'warn'); return; }
  if (!tile.soil) { toast('Сначала вспаши мотыгой ⛏', 'warn'); return; }
  if (tile.cr) return;
  const id = state.seed;
  if (state.level < CROPS[id].lvl) { toast('Культура откроется на ' + CROPS[id].lvl + ' уровне', 'warn'); return; }
  if (!(state.seeds[id] > 0)) { toast('Семена ' + CROPS[id].name + ' кончились. Купи на рынке 🛒', 'warn'); return; }
  const cost = actionCost(2);
  if (!spendEnergy(cost)) return;
  state.seeds[id]--;
  tile.cr = { id, g: 0, stage: 0 };
  state.stats.planted++;
  gainXp(1);
  const c = tileCenter(x, y); floatText(c.x, c.y - 14, '-1 ' + CROPS[id].icon, '#d8f0b8');
}

function actAxe(x, y, tile) {
  if (!owned(x, y)) { toast('Это чужая земля. Сначала купи участок 🗺', 'warn'); return; }
  if (tile.b) { toast('Постройки не сносятся'); return; }
  if (tile.t === 'lava') { toast('Лава! Не подходи 🔥', 'warn'); return; }
  if (tile.cr) {
    if (!spendEnergy(actionCost(2))) return;
    tile.cr = null; return;
  }
  if (!tile.o) return;
  const k = tile.o.k;
  const c = tileCenter(x, y);
  if (k === 'house' || k === 'car' || k === 'volcano') { toast('Это трогать нельзя 🙂'); return; }
  if (k === 'ore') {
    const info = ORES[tile.o.v];
    const cost = actionCost(info.energy);
    if (!spendEnergy(cost)) return;
    const qty = ri(info.min, info.max);
    addGood(info.good, qty);
    state.stats.mined++;
    if (info.good === 'diamond') state.stats.diamonds += qty;
    const st = ri(1, 2); state.stone += st;
    gainXp(info.xp);
    floatText(c.x, c.y - 22, '+' + qty + ' ' + GOODS[info.good].icon + ' +' + st + '⛰', info.good === 'diamond' ? '#aef4ff' : '#ffe27a');
    tile.o = null;
    return;
  }
  if (k === 'obsidian') {
    const cost = actionCost(8);
    if (!spendEnergy(cost)) return;
    const qty = ri(2, 3);
    addGood('obsidian', qty);
    state.stats.obsidian += qty;
    state.stats.mined++;
    gainXp(12);
    floatText(c.x, c.y - 20, '+' + qty + ' ' + GOODS.obsidian.icon + ' Обсидиан', '#d8c8ff');
    tile.o = null;
    return;
  }
  const cost = actionCost(k === 'rock' ? 7 : k === 'fence' ? 2 : 5);
  if (!spendEnergy(cost)) return;
  if (k === 'tree' || k === 'pine') {
    const w = ri(3, 5) + (state.upgrades.chainsaw > 0 ? 1 : 0); state.wood += w;
    floatText(c.x, c.y - 24, '+' + w + ' 🌳', '#f0c88a'); gainXp(3);
  } else if (k === 'rock') {
    const st = ri(2, 4); state.stone += st;
    floatText(c.x, c.y - 16, '+' + st + ' ⛰', '#d8dde6'); gainXp(3);
  } else if (k === 'bush') {
    const w = ri(0, 1); state.wood += w;
    if (w) floatText(c.x, c.y - 16, '+' + w + ' 🌳', '#f0c88a'); gainXp(1);
  } else if (k === 'fence') {
    if (tile.o.p) { state.wood += 1; floatText(c.x, c.y - 14, '+1 🌳', '#f0c88a'); }
  }
  tile.o = null;
}

function rollPondFish() {
  const r = Math.random();
  return r < 0.4 ? 'crucian' : r < 0.68 ? 'perch' : r < 0.86 ? 'pike' : r < 0.95 ? 'catfish' : 'trout';
}

function rollFish(x, y) {
  const night = darkness() > 0.2;
  const up = y < 34, down = y > 62;
  const bonus = state.upgrades.fishing || 0;
  const w = {};
  for (const id in FISH) {
    let v = FISH[id].weight;
    if (id === 'trout' || id === 'sturgeon') { if (up) v *= 2; if (night) v *= 1.5; }
    if (id === 'catfish' && (down || night)) v *= 2;
    if ((id === 'pike' || id === 'catfish' || id === 'sturgeon' || id === 'trout') && bonus) v *= 1 + bonus * 0.35;
    if (id === 'crucian' && bonus) v /= 1 + bonus * 0.3;
    w[id] = v;
  }
  let total = 0; for (const k in w) total += w[k];
  let r = Math.random() * total;
  for (const k in w) { r -= w[k]; if (r <= 0) return k; }
  return 'crucian';
}

function actFish(x, y, tile) {
  if (!tile || tile.t !== 'water') { toast('Рыбачить можно только в реке 💧', 'warn'); return; }
  const cost = Math.max(1, 4 - (state.upgrades.fishing || 0));
  if (!spendEnergy(cost)) return;
  const f = rollFish(x, y);
  addGood(f, 1);
  state.stats.fished++;
  gainXp(FISH[f].xp);
  const c = tileCenter(x, y);
  floatText(c.x, c.y - 18, '+1 ' + FISH[f].icon + ' ' + FISH[f].name, (f === 'sturgeon' || f === 'trout') ? '#ffe27a' : '#bfeaff');
}

function actFence(x, y, tile) {
  if (!owned(x, y)) { toast('Забор можно ставить только на своей земле', 'warn'); return; }
  if (tile.t === 'lava') { toast('Здесь лава!', 'warn'); return; }
  if (tile.b || tile.cr || tile.soil) { toast('Клетка занята', 'warn'); return; }
  if (tile.t !== 'grass' && tile.t !== 'highland') { toast('Забор ставится на траву или предгорье', 'warn'); return; }
  if (tile.o) {
    if (tile.o.k === 'fence' && tile.o.p) { toast('Здесь уже стоит твой забор'); return; }
    toast('Сначала убери то, что тут стоит (⚒)', 'warn'); return;
  }
  if (state.wood < 2) { toast('Нужно 2 🌳 (есть ' + state.wood + ')', 'warn'); return; }
  const cost = actionCost(2);
  if (!spendEnergy(cost)) return;
  state.wood -= 2;
  tile.o = { k: 'fence', p: true };
  gainXp(1);
  const c = tileCenter(x, y);
  floatText(c.x, c.y - 16, '🏰 Забор', '#ffe27a');
}

function actLand(x, y) {
  if (owned(x, y)) { toast('Этот участок уже твой'); return; }
  const px = Math.floor(x / PARCEL), py = Math.floor(y / PARCEL);
  let adj = false;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (parcelOwned(px + dx, py + dy)) adj = true;
  if (!adj) { toast('Можно купить только участок рядом с фермой', 'warn'); return; }
  const cost = parcelCost();
  if (state.gold < cost) { toast('Нужно ' + cost + ' 🪙 (есть ' + state.gold + ')', 'warn'); return; }
  state.gold -= cost;
  state.parcels.push(px + ',' + py);
  state.stats.expanded++;
  gainXp(20);
  const c = tileCenter(px * PARCEL + 3, py * PARCEL + 4);
  floatText(c.x, c.y, 'Новый участок! −' + cost + ' 🪙', '#ffe27a');
  toast('Участок куплен! Расчисти его топором ⚒', 'good');
  hintText = updateHint();
}

function canPlaceAt(tile, x, y, b) {
  if (!tile) return 'Нельзя строить здесь';
  if (!owned(x, y)) return 'Это чужая земля';
  if (tile.t === 'lava') return 'Здесь лава!';
  if (tile.o || tile.soil || tile.cr || tile.b) return 'Клетка занята';
  if (b === 'mine') return (tile.t === 'rock' || tile.t === 'snow') ? null : 'Шахту строят только в горах (серая или снежная земля)';
  if (tile.t !== 'grass' && tile.t !== 'highland') return 'Нужна трава или предгорье';
  return null;
}

function tryPlace(x, y) {
  const b = placing;
  const tile = tileAt(x, y);
  const def = BUILDINGS[b];
  const problem = canPlaceAt(tile, x, y, b);
  if (problem) { toast(problem, 'warn'); return; }
  state.gold -= def.cost; state.wood -= def.wood || 0; state.stone -= def.stone || 0;
  tile.o = null; tile.b = b;
  state.buildings.push({ t: b, x, y });
  state.stats.built++;
  if (def.out && b !== 'pond') state.stats.animals++;
  gainXp(15);
  toast(def.name + ' построен!', 'good');
  const c = tileCenter(x, y); floatText(c.x, c.y - 46, def.icon + ' ' + def.name, '#ffe27a');
  placing = null; hidePlaceBanner();
  checkQuests();
  if (modalName) renderModal();
}

// ======================= МАГАЗИН / ЭКОНОМИКА =======================
function buySeed(id) {
  const def = CROPS[id];
  if (state.level < def.lvl) { toast('Откроется на ' + def.lvl + ' уровне', 'warn'); return; }
  if (state.gold < def.seed) { toast('Не хватает золота', 'warn'); return; }
  state.gold -= def.seed;
  state.seeds[id] = (state.seeds[id] || 0) + 1;
  renderModal(); updateHUD();
}
function sellGood(g, all) {
  const have = state.barn[g] || 0;
  if (have <= 0) return;
  const n = all ? have : 1;
  const earn = n * priceOf(g);
  state.barn[g] -= n;
  addGold(earn);
  toast('Продано: ' + n + ' ' + GOODS[g].icon + ' ' + GOODS[g].name + ' → +' + earn + ' 🪙', 'good');
  if (modalName) renderModal();
  updateHUD();
}
function sellAll() {
  let total = 0;
  for (const g in state.barn) {
    const n = state.barn[g] || 0;
    if (n > 0) { total += n * priceOf(g); state.barn[g] = 0; }
  }
  if (total <= 0) { toast('Амбар пуст'); return; }
  addGold(total);
  toast('Всё продано → +' + total + ' 🪙', 'good');
  renderModal(); updateHUD();
}
function upgradeCost(k) {
  const u = UPGRADES[k];
  return Math.floor(u.cost * Math.pow(u.mult, state.upgrades[k] - 1));
}
function buyUpgrade(k) {
  const u = UPGRADES[k];
  const lvl = state.upgrades[k] || 0;
  if (lvl >= u.max) { toast('Максимальный уровень'); return; }
  if (state.level < u.lvl) { toast('Откроется на ' + u.lvl + ' уровне', 'warn'); return; }
  if (k === 'harvester' && state.upgrades.watering < 1) { toast('Сначала купи «Ночной полив»', 'warn'); return; }
  const cost = upgradeCost(k);
  if (state.gold < cost) { toast('Не хватает ' + (cost - state.gold) + ' 🪙', 'warn'); return; }
  state.gold -= cost;
  state.upgrades[k] = lvl + 1;
  if (k === 'house') { state.maxEnergy += 25; state.energy += 25; }
  toast(u.name + ' — уровень ' + state.upgrades[k] + '!', 'good');
  gainXp(10);
  if (modalName) renderModal();
  updateHUD(); checkQuests();
}
function startPlace(b) {
  const def = BUILDINGS[b];
  if (state.level < def.lvl) { toast('Откроется на ' + def.lvl + ' уровне', 'warn'); return; }
  if (state.gold < def.cost) { toast('Не хватает золота', 'warn'); return; }
  if ((def.wood || 0) > state.wood) { toast('Не хватает брёвен (нужно ' + def.wood + ')', 'warn'); return; }
  if ((def.stone || 0) > state.stone) { toast('Не хватает камня (нужно ' + def.stone + ')', 'warn'); return; }
  placing = b;
  closeModal();
  $('place-text').textContent = '🔨 Выбери клетку для: ' + def.icon + ' ' + def.name;
  $('place-banner').style.display = 'flex';
}
function hidePlaceBanner() { $('place-banner').style.display = 'none'; }

function bankOp(dir) {
  const inp = $('inv-bank');
  let n = Math.floor(Number(inp && inp.value) || 0);
  if (dir === 'in') {
    n = Math.min(n, state.gold);
    if (n <= 0) { toast('Введите сумму', 'warn'); return; }
    state.gold -= n; state.bank += n;
  } else {
    n = dir === 'outAll' ? state.bank : Math.min(n || state.bank, state.bank);
    if (n <= 0) { toast('Вклад пуст', 'warn'); return; }
    state.bank -= n; state.gold += n; toast('Снято ' + n + ' 🪙', 'good');
  }
  renderModal(); updateHUD(); checkQuests();
}
function buyStock(k, n) {
  const st = state.stocks[k];
  const cost = st.price * n;
  if (state.gold < cost) { toast('Не хватает ' + (cost - state.gold) + ' 🪙', 'warn'); return; }
  state.gold -= cost; st.sh += n;
  toast('Куплено акций ' + STOCKS[k].name + ': ' + n, 'good');
  renderModal(); updateHUD(); checkQuests();
}
function sellStock(k, n) {
  const st = state.stocks[k];
  n = Math.min(n, st.sh);
  if (n <= 0) { toast('Нет акций', 'warn'); return; }
  st.sh -= n; state.gold += st.price * n;
  toast('Продано акций: ' + n + ' → +' + st.price * n + ' 🪙', 'good');
  renderModal(); updateHUD();
}

// ======================= ВУЛКАН =======================
function removeBuilding(x, y) {
  const i = state.buildings.findIndex(b => b.x === x && b.y === y);
  if (i >= 0) state.buildings.splice(i, 1);
  const t = tileAt(x, y); if (t) t.b = null;
}
function eruptVolcano() {
  const R = 8;
  let destroyed = 0;
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const dist2 = dx * dx + dy * dy;
    if (dist2 > R * R) continue;
    const x = VOLCANO_X + dx, y = VOLCANO_Y + dy;
    if (x < 0 || y < 0 || x >= MAP_SIZE || y >= MAP_SIZE) continue;
    const t = state.map[y * MAP_SIZE + x];
    if (t.t === 'water' || t.t === 'bridge' || t.t === 'lava') continue;
    if (t.o && (t.o.k === 'volcano' || t.o.k === 'house' || t.o.k === 'car')) continue;
    if (Math.random() > 0.62 && dist2 > 9) continue;
    if (t.b) { destroyed++; removeBuilding(x, y); }
    t.o = null; t.cr = null; t.soil = 0; t.wet = false;
    t.t = 'lava';
    t.cool = state.day + 3;
  }
  return destroyed;
}

// ======================= СОН И НОВЫЙ ДЕНЬ =======================
function rollMineOre(depth) {
  const r = Math.random(), d = (depth || 0) * 0.03;
  if (r < 0.05 + d * 1.5) return 'diamond';
  if (r < 0.16 + d * 2) return 'goldOre';
  if (r < 0.3) return 'graphite';
  if (r < 0.48) return 'copperOre';
  if (r < 0.75) return 'ironOre';
  return 'coal';
}

function sleep() {
  if (dialogOpen) return;
  state.day++; state.time = 360; warnedLate = false;
  const r = Math.random();
  state.weather = r < 0.5 ? 'sunny' : r < 0.76 ? 'cloud' : 'rain';
  const rain = state.weather === 'rain';
  // Зоны полива от колодцев и теплиц
  const wetSet = new Set(), boostSet = new Set();
  for (const b of state.buildings) {
    if (b.t === 'well') { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) wetSet.add((b.x + dx) + ',' + (b.y + dy)); }
    if (b.t === 'greenhouse') { for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const k = (b.x + dx) + ',' + (b.y + dy); wetSet.add(k); boostSet.add(k); } }
  }
  const allWater = state.upgrades.watering > 0;
  let matured = 0;
  for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) {
    const t = state.map[y * MAP_SIZE + x];
    const key = x + ',' + y;
    const wet = allWater || rain || t.wet || wetSet.has(key);
    if (t.cr) {
      if (wet) {
        const boost = boostSet.has(key) ? 1 : 0;
        t.cr.g += 1 + boost;
        if (t.cr.g >= CROPS[t.cr.id].days) { if (t.cr.stage < 3) { t.cr.stage = 3; matured++; } }
        else { const ratio = t.cr.g / CROPS[t.cr.id].days; t.cr.stage = ratio >= 0.62 ? 2 : ratio >= 0.28 ? 1 : 0; }
      }
    }
    t.wet = t.cr ? wet : false;
  }
  // Работник-сборщик
  let autoHarv = 0;
  if (state.upgrades.harvester > 0) {
    for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) {
      const t = state.map[y * MAP_SIZE + x];
      if (t.cr && t.cr.stage === 3) {
        const id = t.cr.id;
        addGood(id, 1); t.cr = null; autoHarv++; state.stats.harvested++; gainXp(CROPS[id].xp);
      }
    }
  }
  // Машины: лесоповал и буровая
  let machineWood = 0;
  const cutLimit = [0, 6, 10, 14][state.upgrades.chainsaw || 0] || 0;
  if (cutLimit > 0) {
    let cut = 0;
    for (let y = 0; y < MAP_SIZE && cut < cutLimit; y++) for (let x = 0; x < MAP_SIZE && cut < cutLimit; x++) {
      if (!owned(x, y)) continue;
      const t = state.map[y * MAP_SIZE + x];
      if (t.o && (t.o.k === 'tree' || t.o.k === 'pine')) {
        const w = ri(3, 5); state.wood += w; machineWood += w; t.o = null; cut++;
      }
    }
  }
  const machineOre = {};
  const drillLimit = [0, 5, 8, 11][state.upgrades.excavator || 0] || 0;
  if (drillLimit > 0) {
    let cut = 0;
    for (let y = 0; y < MAP_SIZE && cut < drillLimit; y++) for (let x = 0; x < MAP_SIZE && cut < drillLimit; x++) {
      if (!owned(x, y)) continue;
      const t = state.map[y * MAP_SIZE + x];
      if (t.o && (t.o.k === 'rock' || t.o.k === 'ore' || t.o.k === 'obsidian')) {
        if (t.o.k === 'ore') {
          const info = ORES[t.o.v], q = ri(info.min, info.max);
          addGood(info.good, q); machineOre[info.good] = (machineOre[info.good] || 0) + q;
          if (info.good === 'diamond') state.stats.diamonds += q;
          state.stats.mined++;
        } else if (t.o.k === 'obsidian') {
          const q = ri(2, 3); addGood('obsidian', q); machineOre.obsidian = (machineOre.obsidian || 0) + q;
          state.stats.obsidian += q; state.stats.mined++;
        } else { state.stone += ri(2, 4); }
        t.o = null; cut++;
      }
    }
  }
  // Производство построек
  const prodSummary = {};
  const addProd = (g, q) => { if (q > 0) prodSummary[g] = (prodSummary[g] || 0) + q; };
  for (const b of state.buildings) {
    const def = BUILDINGS[b.t];
    if (b.t === 'coop') {
      const q = state.day <= state.coopRaidUntil ? 0 : def.qty;
      if (q) { addGood('egg', q); addProd('egg', q); }
    } else if (b.t === 'pond') {
      const n = 2 + (Math.random() < 0.4 ? 1 : 0);
      for (let i = 0; i < n; i++) { const f = rollPondFish(); addGood(f, 1); addProd(f, 1); }
    } else if (b.t === 'mine') {
      const depth = state.upgrades.mining || 0;
      const rolls = 2 + depth;
      for (let i = 0; i < rolls; i++) {
        const g = rollMineOre(depth);
        const q = g === 'diamond' ? 1 : ri(2, 3 + depth);
        addGood(g, q); addProd(g, q);
        if (g === 'diamond') state.stats.diamonds += q;
        state.stats.mined++;
      }
    } else if (b.t === 'factory') {
      for (let round = 0; round < 12; round++) {
        let did = false;
        for (const rec of RECIPES) {
          let ok = true;
          for (const k in rec.in) if ((state.barn[k] || 0) < rec.in[k]) ok = false;
          if (!ok) continue;
          for (const k in rec.in) state.barn[k] -= rec.in[k];
          for (const k in rec.out) { addGood(k, rec.out[k]); addProd(k, rec.out[k]); }
          did = true; break;
        }
        if (!did) break;
      }
    } else if (def.out) {
      addGood(def.out, def.qty); addProd(def.out, def.qty);
    }
    if (b.t === 'mill') {
      const n = Math.min(10, state.barn.wheat || 0);
      if (n > 0) { state.barn.wheat -= n; addGood('flour', n); addProd('flour', n); }
    }
    if (b.t === 'bakery') {
      const n = Math.min(4, state.barn.flour || 0);
      if (n > 0) { state.barn.flour -= n; addGood('bread', n * 2); addProd('bread', n * 2); }
    }
  }
  // Зарплата охране
  let salary = 0;
  if (state.upgrades.guard > 0) {
    salary = state.upgrades.guard * 40;
    const paid = Math.min(salary, Math.max(0, Math.floor(state.gold)));
    state.gold -= paid;
    if (paid < salary) toast('Сторожам не хватило зарплаты (' + salary + ' 🪙)!', 'warn');
  }
  // Ночной налёт лис и варваров
  let raidMsg = null;
  let raidGood = false;
  if (state.day >= 3 && Math.random() < 0.42) {
    state.stats.raids++;
    const strength = Math.round(10 + state.day * 0.55 + rnd(0, 8) + Math.min(20, state.stats.earned / 1500));
    const def = defensePower();
    if (def >= strength) {
      state.stats.defended++;
      gainXp(6);
      raidGood = true;
      raidMsg = '🏰 Ночью была попытка налёта (сила ' + strength + '). Твоя защита ' + def + ' отбила врагов!';
    } else {
      let lostGold = Math.floor(state.gold * 0.15);
      let lostGoods = 0;
      for (const k in state.barn) {
        const n = state.barn[k] || 0;
        if (n > 0) { const steal = Math.min(n, Math.max(1, Math.floor(n * 0.2))); state.barn[k] -= steal; lostGoods += steal; }
      }
      state.gold -= lostGold;
      let extra = '';
      if (hasBuilding('coop')) { state.coopRaidUntil = state.day + 1; extra = ' Лисы распугали кур — яйца будут только через день.'; }
      raidMsg = '🦊 Налёт! Сила врагов ' + strength + ', твоя защита ' + def + '. Украдено ' + lostGold + ' 🪙 и ' + lostGoods + ' продуктов.' + extra;
    }
  }
  // Вулкан
  let erupted = false;
  if (state.day >= state.nextErupt && Math.random() < 0.45) {
    erupted = true;
    state.nextErupt = state.day + ri(5, 10);
    const destroyed = eruptVolcano();
    toast('🌋 ВУЛКАН ПРОСНУЛСЯ! Лава стекает по склонам!' + (destroyed ? ' Уничтожено построек: ' + destroyed : ''), 'warn');
  }
  let cooled = 0;
  for (let i = 0; i < state.map.length; i++) {
    const t = state.map[i];
    if (t.t === 'lava' && state.day >= t.cool) {
      t.t = 'rock'; t.cool = 0;
      if (!t.o && !t.b && Math.random() < 0.85) { t.o = { k: 'obsidian' }; cooled++; }
    }
  }
  // Инвестиции
  let dividends = 0;
  for (const k in state.stocks) {
    const st = state.stocks[k], def = STOCKS[k];
    if (st.sh > 0) dividends += Math.floor(st.sh * st.price * def.div);
    const vol = k === 'export' ? 0.14 : k === 'agro' ? 0.1 : 0.06;
    st.price = Math.round(clamp(st.price * (1 + rnd(-vol, vol)), def.base * 0.5, def.base * 2.2));
  }
  if (dividends > 0) addGold(dividends);
  let interest = 0;
  if (state.bank > 0) { const nb = Math.floor(state.bank * 1.04); interest = nb - state.bank; state.bank = nb; }
  // Рынок
  rollMarket();
  state.energy = state.maxEnergy;
  if (state.farmer.moving) { state.farmer.x = state.farmer.tx; state.farmer.y = state.farmer.ty; state.farmer.moving = false; }

  let msg = '☀️ День ' + state.day + '. ' + WEATHER[state.weather].icon + ' ' + WEATHER[state.weather].name;
  if (matured) msg += '. Созрело растений: ' + matured;
  if (autoHarv) msg += '. Сборщик собрал: ' + autoHarv;
  toast(msg);
  const parts = [];
  if (dividends) parts.push('дивиденды +' + dividends + ' 🪙');
  if (interest) parts.push('процент по вкладу +' + interest + ' 🪙');
  if (salary) parts.push('зарплата охране −' + salary + ' 🪙');
  if (machineWood) parts.push('машина нарубила ' + machineWood + ' 🌳');
  if (parts.length) toast('Утро: ' + parts.join(', '), 'good');
  const pk = Object.keys(prodSummary);
  if (pk.length) toast('С утра на складе: ' + pk.slice(0, 8).map(k => '+' + prodSummary[k] + ' ' + GOODS[k].icon).join(' ') + (pk.length > 8 ? ' …' : ''), 'good');
  const mk = Object.keys(machineOre);
  if (mk.length) toast('Буровая машина добыла: ' + mk.map(k => '+' + machineOre[k] + ' ' + GOODS[k].icon).join(' '), 'good');
  if (cooled) toast('🌋 Лава остыла! Обсидиан: ' + cooled + ' жил. Добудь его киркой (⚒)', 'good');
  if (raidMsg) toast(raidMsg, raidGood ? 'good' : 'warn');
  if (state.hot) toast('🔥 Сегодня выгодно продавать: ' + CROPS[state.hot].icon + ' ' + CROPS[state.hot].name + ' (x' + state.prices[state.hot].toFixed(2) + ')');
  checkQuests();
  updateHUD(); saveGame();
}

// ======================= СЮЖЕТ =======================
function applyReward(r) {
  if (r.gold) addGold(r.gold);
  if (r.wood) state.wood += r.wood;
  if (r.stone) state.stone += r.stone;
  if (r.seeds) for (const k in r.seeds) state.seeds[k] = (state.seeds[k] || 0) + r.seeds[k];
}
function checkQuests() {
  let guard = 0;
  while (state.quest < STORY.length && guard++ < 5) {
    const q = STORY[state.quest];
    if (!q.done(state)) break;
    applyReward(q.reward);
    queueDialog(q.speaker, '✅ Глава выполнена: «' + q.title + '»\nНаграда: ' + q.rewardText);
    state.quest++;
    if (state.quest < STORY.length) {
      const n = STORY[state.quest];
      queueDialog(n.speaker, n.intro);
      toast('📖 Новая глава: ' + n.title);
    } else {
      queueDialog('Дед Егор', '🏆 Ты — Легенда Долины Солнца! Ферма процветает, а история на этом не кончается: развивай хозяйство дальше, ставь рекорды и копи капитал.');
      toast('🏆 Сюжет пройден!', 'good');
    }
    updateHUD();
  }
}
function queueDialog(speaker, text) {
  dialogQueue.push({ speaker, text });
  if (!dialogOpen) nextDialog();
}
function nextDialog() {
  if (!dialogQueue.length) { dialogOpen = false; $('dialog-box').classList.remove('open'); return; }
  const d = dialogQueue.shift();
  $('dialog-speaker').textContent = d.speaker;
  $('dialog-text').textContent = d.text;
  dialogOpen = true;
  $('dialog-box').classList.add('open');
}

// ======================= ОТРИСОВКА =======================
function isoToScreen(wx, wy) { return { x: (wx - cam.x) * cam.zoom + W / 2, y: (wy - cam.y) * cam.zoom + H / 2 }; }
function screenToWorld(sx, sy) { return { x: (sx - W / 2) / cam.zoom + cam.x, y: (sy - H / 2) / cam.zoom + cam.y }; }
function screenToTile(sx, sy) {
  const w = screenToWorld(sx, sy);
  const a = w.x / 16, b = w.y / 8;
  return { x: Math.floor((a + b) / 2), y: Math.floor((b - a) / 2) };
}

function darkness() {
  const h = state.time / 60;
  if (h >= 21 || h < 4.5) return 0.46;
  if (h >= 19) return (h - 19) / 2 * 0.46;
  if (h < 6.5) return (6.5 - h) / 2 * 0.46;
  return 0;
}

const bSprite = { coop: 'coop', well: 'well', apiary: 'apiary', barn: 'barn', mill: 'mill', greenhouse: 'greenhouse', bakery: 'bakery', pond: 'pond', mine: 'mine', factory: 'factory', watchtower: 'watchtower', guardhouse: 'guardhouse' };
const bAnchor = {
  coop: [32, 52], well: [23, 36], apiary: [24, 38], barn: [48, 76], mill: [38, 82], greenhouse: [43, 70], bakery: [43, 72],
  pond: [42, 44], mine: [38, 66], factory: [49, 84], watchtower: [27, 94], guardhouse: [39, 70]
};
const bShadow = {
  coop: [20, 8], barn: [30, 11], mill: [20, 9], greenhouse: [24, 9], bakery: [22, 9], factory: [30, 11],
  watchtower: [14, 6], guardhouse: [21, 8], pond: [0, 0], well: [0, 0], apiary: [0, 0], mine: [22, 8]
};

function drawObjSprite(img, ax, ay, wx, wy) {
  ctx.drawImage(img, Math.round(wx - ax), Math.round(wy - ay));
}

function render(now) {
  ctx.imageSmoothingEnabled = false;
  // фон за пределами карты
  ctx.fillStyle = '#4f7a42'; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(cam.zoom, cam.zoom); ctx.translate(-cam.x, -cam.y);
  const viewW = W / cam.zoom, viewH = H / cam.zoom;
  const minX = cam.x - viewW / 2 - 60, maxX = cam.x + viewW / 2 + 60, minY = cam.y - viewH / 2 - 120, maxY = cam.y + viewH / 2 + 60;
  const lights = [];
  const lavaTiles = [];
  const tt = now * 0.001;

  for (let s = 0; s <= 2 * (MAP_SIZE - 1); s++) {
    const x0 = Math.max(0, s - (MAP_SIZE - 1)), x1 = Math.min(MAP_SIZE - 1, s);
    const wy = s * 8;
    if (wy < minY || wy > maxY) continue;
    for (let x = x0; x <= x1; x++) {
      const y = s - x;
      const wx = (x - y) * 16;
      if (wx < minX || wx > maxX) continue;
      const tile = state.map[y * MAP_SIZE + x];
      // земля
      let g;
      if (tile.t === 'water') g = S.tiles.water[Math.floor(now / 380 + (x + y)) % 3];
      else if (tile.t === 'sand') g = S.tiles.sand[Math.floor(hash2(x, y, 3) * 3) % 3];
      else if (tile.t === 'road') g = S.tiles.road[Math.floor(hash2(x, y, 3) * 3) % 3];
      else if (tile.t === 'bridge') g = S.tiles.bridge[0];
      else if (tile.t === 'highland') g = S.tiles.highland[Math.floor(hash2(x, y, 3) * 4) % 4];
      else if (tile.t === 'rock') g = S.tiles.rock[Math.floor(hash2(x, y, 3) * 4) % 4];
      else if (tile.t === 'snow') g = S.tiles.snow[Math.floor(hash2(x, y, 3) * 4) % 4];
      else if (tile.t === 'lava') { g = S.tiles.lava[Math.floor(now / 320 + (x + y)) % 3]; lavaTiles.push({ wx, wy }); }
      else g = S.tiles.grass[Math.floor(hash2(x, y, 3) * 8) % 8];
      ctx.drawImage(g, wx - 16, wy - 8);
      if (!owned(x, y) && tile.t !== 'water' && tile.t !== 'bridge' && tile.t !== 'lava') ctx.drawImage(S.tiles.wild, wx - 16, wy - 8);
      if (tile.soil === 1) ctx.drawImage(tile.wet ? S.soil.watered : S.soil.tilled, wx - 16, wy - 8);

      // растения
      if (tile.cr) ctx.drawImage(S.crops[tile.cr.id][tile.cr.stage], wx - 13, wy - 26);

      // объекты
      const o = tile.o;
      if (o) {
        if (o.k === 'tree') { ellPx(ctx, wx, wy + 4, 11, 4, 'rgba(20,42,18,0.22)'); drawObjSprite(S.trees[o.v % S.trees.length], 20, 48, wx, wy); }
        else if (o.k === 'pine') { ellPx(ctx, wx, wy + 4, 8, 3, 'rgba(20,42,18,0.22)'); drawObjSprite(S.pines[o.v % S.pines.length], 17, 50, wx, wy); }
        else if (o.k === 'rock') { ellPx(ctx, wx, wy + 2, 8, 3, 'rgba(20,42,18,0.2)'); drawObjSprite(S.rocks[o.v % S.rocks.length], 12, 17, wx, wy); }
        else if (o.k === 'ore') { ellPx(ctx, wx, wy + 2, 9, 3, 'rgba(20,42,18,0.22)'); drawObjSprite(S.ores[o.v], 13, 20, wx, wy); }
        else if (o.k === 'obsidian') { ellPx(ctx, wx, wy + 2, 9, 3, 'rgba(20,42,18,0.25)'); drawObjSprite(S.obsidian, 13, 20, wx, wy); }
        else if (o.k === 'volcano') { drawObjSprite(S.volcano, 56, 88, wx, wy); }
        else if (o.k === 'bush') drawObjSprite(S.bushes[o.v % S.bushes.length], 13, 18, wx, wy);
        else if (o.k === 'flowers') drawObjSprite(S.flowers, 9, 11, wx, wy);
        else if (o.k === 'house') { ellPx(ctx, wx, wy + 6, 26, 11, 'rgba(20,42,18,0.30)'); drawObjSprite(S.houses[clamp(state.upgrades.house, 1, 5) - 1], 43, 72, wx, wy); }
        else if (o.k === 'car') { ellPx(ctx, wx, wy + 4, 16, 5, 'rgba(20,42,18,0.25)'); drawObjSprite(S.car, 20, 22, wx, wy); }
        else if (o.k === 'fence') drawObjSprite(S.fence, 17, 17, wx, wy);
      }
      if (tile.b) {
        const key = bSprite[tile.b];
        const a = bAnchor[tile.b];
        const sh = bShadow[tile.b];
        if (sh && sh[0]) ellPx(ctx, wx, wy + 4, sh[0], sh[1], 'rgba(20,42,18,0.28)');
        drawObjSprite(S[key], a[0], a[1], wx, wy);
        if (tile.b === 'mill') {
          const hx = wx, hy = wy - 54;
          ctx.save(); ctx.translate(hx, hy); ctx.rotate(now * 0.0009);
          for (let i = 0; i < 4; i++) {
            ctx.rotate(Math.PI / 2);
            ctx.fillStyle = '#7a4a2a'; ctx.fillRect(0, -1, 24, 2);
            ctx.fillStyle = '#f2e3c2'; ctx.fillRect(6, -9, 16, 8);
            ctx.fillStyle = '#d8c49a'; ctx.fillRect(6, -9, 16, 1); ctx.fillRect(6, -2, 16, 1); ctx.fillRect(6, -9, 1, 8); ctx.fillRect(21, -9, 1, 8); ctx.fillRect(13, -9, 1, 8);
          }
          ctx.fillStyle = '#4a2e18'; ctx.fillRect(-2, -2, 4, 4);
          ctx.restore();
        }
      }
      // источники света и дым
      const c0 = tileCenter(x, y);
      if (o && o.k === 'house') lights.push({ wx: c0.x, wy: c0.y, r: 170, c: '255,200,90' });
      if (o && o.k === 'volcano') { lights.push({ wx: c0.x, wy: c0.y - 50, r: 130, c: '255,110,40' }); }
      if (tile.b) {
        if (tile.b === 'pond' || tile.b === 'well' || tile.b === 'apiary' || tile.b === 'mine') { if (tile.b === 'mine') lights.push({ wx: c0.x, wy: c0.y - 40, r: 80, c: '255,190,90' }); }
        else lights.push({ wx: c0.x, wy: c0.y, r: tile.b === 'factory' ? 120 : 90, c: '255,200,90' });
        if (tile.b === 'factory' || tile.b === 'bakery' || tile.b === 'mill' || tile.b === 'guardhouse') {
          const off = tile.b === 'factory' ? { x: 8, y: -74 } : tile.b === 'bakery' ? { x: 6, y: -62 } : tile.b === 'mill' ? { x: -2, y: -64 } : { x: 4, y: -56 };
          for (let k = 0; k < 3; k++) {
            const ph = (tt * 0.55 + k * 0.33) % 1;
            const px = wx + off.x + Math.sin(tt * 1.3 + k * 2 + x) * 4 + ph * 6;
            const py = wy + off.y - ph * 26;
            ctx.globalAlpha = (1 - ph) * 0.55;
            ellPx(ctx, Math.round(px), Math.round(py), 2 + ph * 4, 2 + ph * 3, '#e8e4dc');
            ctx.globalAlpha = 1;
          }
        }
      }
    }
  }

  // Живность у построек
  let ci = 0;
  for (const b of state.buildings) {
    const c = tileCenter(b.x, b.y);
    if (b.t === 'coop') {
      for (let k = 0; k < 2; k++) {
        const ang = tt * 0.5 + ci * 2.1 + k * 3.1;
        const px = c.x + Math.cos(ang) * (16 + k * 5), py = c.y + 6 + Math.sin(ang) * (8 + k * 2);
        ctx.drawImage(S.chickens[Math.floor(now / 220 + ci) % 2], Math.round(px - 7), Math.round(py - 11));
      }
      ci++;
    } else if (b.t === 'barn') {
      const bob = Math.round(Math.sin(tt * 2 + ci) * 0.6);
      ctx.drawImage(S.cow, Math.round(c.x + 18 - 14), Math.round(c.y + 6 - 19 + bob));
    } else if (b.t === 'apiary') {
      for (let k = 0; k < 3; k++) {
        const ang = tt * 1.4 + k * 2.2 + ci;
        const px = c.x + Math.cos(ang) * 14, py = c.y - 14 + Math.sin(ang * 1.3) * 8;
        ctx.fillStyle = '#ffe27a'; ctx.fillRect(Math.round(px), Math.round(py), 1, 1);
        ctx.fillStyle = '#3a2617'; ctx.fillRect(Math.round(px) + 1, Math.round(py), 1, 1);
      }
      ci++;
    } else if (b.t === 'pond') {
      // рыбка прыгает
      const ph = (tt * 0.7 + b.x) % 4;
      if (ph < 1) {
        const jx = c.x - 8 + ph * 14, jy = c.y - 2 - Math.sin(ph * Math.PI) * 9;
        ctx.fillStyle = '#f08a3a'; ctx.fillRect(Math.round(jx), Math.round(jy), 4, 2);
        ctx.fillStyle = '#ffd0a0'; ctx.fillRect(Math.round(jx) + 3, Math.round(jy), 2, 1);
      }
    }
  }

  // Фермер
  {
    const f = state.farmer;
    const wx = (f.x - f.y) * 16, wy = (f.x + f.y) * 8 + 2;
    ellPx(ctx, wx, wy + 1, 6, 3, 'rgba(20,42,18,0.28)');
    drawObjSprite(S.farmer[f.moving ? [1, 2, 3, 2][f.frame % 4] : 0], 9, 24, wx, wy);
  }

  // Подсветка клетки и призрак постройки
  if (hover.x >= 0 && hover.x < MAP_SIZE && hover.y >= 0 && hover.y < MAP_SIZE) {
    const hw = (hover.x - hover.y) * 16, hy = (hover.x + hover.y) * 8;
    if (placing) {
      const tile = tileAt(hover.x, hover.y);
      const ok = !canPlaceAt(tile, hover.x, hover.y, placing);
      ctx.drawImage(ok ? S.tiles.ghostOk : S.tiles.ghostBad, hw - 16, hy - 8);
      ctx.globalAlpha = 0.65;
      const a = bAnchor[placing];
      ctx.drawImage(S[bSprite[placing]], Math.round(hw - a[0]), Math.round(hy - a[1]));
      ctx.globalAlpha = 1;
    } else {
      ctx.drawImage(S.tiles.hover, hw - 16, hy - 8);
      if ((state.tool || 'hand') === 'land' && !owned(hover.x, hover.y)) {
        const px = Math.floor(hover.x / PARCEL), py = Math.floor(hover.y / PARCEL);
        for (let yy = 0; yy < PARCEL; yy++) for (let xx = 0; xx < PARCEL; xx++) {
          const tx = px * PARCEL + xx, ty = py * PARCEL + yy;
          if (tx >= MAP_SIZE || ty >= MAP_SIZE) continue;
          ctx.drawImage(S.tiles.hover, (tx - ty) * 16 - 16, (tx + ty) * 8 - 8);
        }
      }
    }
  }
  ctx.restore();

  // Лава: свет и пузыри
  if (lavaTiles.length) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    let n = 0;
    for (const L of lavaTiles) {
      if (n++ > 70) break;
      const sp = isoToScreen(L.wx, L.wy);
      if (sp.x < -80 || sp.x > W + 80 || sp.y < -80 || sp.y > H + 80) continue;
      const rr = 46 * cam.zoom / 2;
      const gr = ctx.createRadialGradient(sp.x, sp.y, 2, sp.x, sp.y, rr);
      gr.addColorStop(0, 'rgba(255,110,40,0.35)'); gr.addColorStop(1, 'rgba(255,110,40,0)');
      ctx.fillStyle = gr; ctx.fillRect(sp.x - rr, sp.y - rr, rr * 2, rr * 2);
    }
    ctx.restore();
  }

  // Ночь и сумерки
  const dk = darkness();
  if (dk > 0.01) {
    ctx.fillStyle = 'rgba(14,20,58,' + dk.toFixed(3) + ')'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    let cnt = 0;
    for (const L of lights) {
      if (cnt++ > 70) break;
      const sp = isoToScreen(L.wx, L.wy);
      if (sp.x < -300 || sp.x > W + 300 || sp.y < -300 || sp.y > H + 300) continue;
      const rad = L.r * cam.zoom / 2;
      const g2 = ctx.createRadialGradient(sp.x, sp.y, 4, sp.x, sp.y, rad);
      g2.addColorStop(0, 'rgba(' + L.c + ',' + Math.min(0.42, dk * 0.8).toFixed(3) + ')');
      g2.addColorStop(1, 'rgba(' + L.c + ',0)');
      ctx.fillStyle = g2; ctx.fillRect(sp.x - rad, sp.y - rad, rad * 2, rad * 2);
    }
    ctx.restore();
    // светлячки
    for (let i = 0; i < 26; i++) {
      const fx = cam.x + Math.cos(i * 2.4) * 300 + Math.cos(now * 0.0005 + i * 1.7) * 36;
      const fy = cam.y + Math.sin(i * 1.9) * 240 + Math.sin(now * 0.0007 + i * 2.3) * 26;
      const sp = isoToScreen(fx, fy);
      if (sp.x < 0 || sp.x > W || sp.y < 0 || sp.y > H) continue;
      const a = 0.5 + 0.5 * Math.sin(now * 0.004 + i * 2);
      ctx.fillStyle = 'rgba(220,255,120,' + (dk * a * 1.4).toFixed(3) + ')';
      ctx.fillRect(sp.x, sp.y, 2, 2);
    }
  } else {
    // мягкий закатный/рассветный оттенок
    const h = state.time / 60;
    let ta = 0, tc = '255,140,60';
    if (h >= 18 && h < 19.5) ta = (h - 18) / 1.5 * 0.16;
    else if (h >= 5 && h < 6.5) { ta = (6.5 - h) / 1.5 * 0.14; tc = '255,175,95'; }
    if (ta > 0.005) { ctx.fillStyle = 'rgba(' + tc + ',' + ta.toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
  }
  // Дождь
  if (state.weather === 'rain') {
    ctx.strokeStyle = 'rgba(190,220,245,0.55)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const x = ((i * 197.3 + now * 0.02) % (W + 100)) - 50;
      const y = ((i * 131.7 + now * 0.75) % (H + 60)) - 30;
      ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 14);
    }
    ctx.stroke();
  }

  // Всплывающий текст
  for (const p of particleTexts) {
    const sp = isoToScreen(p.wx, p.wy);
    const a = clamp(1.2 - p.t / 1100, 0, 1);
    ctx.globalAlpha = a;
    ctx.font = 'bold 15px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(30,20,10,0.85)';
    ctx.strokeText(p.text, sp.x, sp.y - p.t * 0.03);
    ctx.fillStyle = p.color; ctx.fillText(p.text, sp.x, sp.y - p.t * 0.03);
    ctx.globalAlpha = 1;
  }
}

// ======================= МИНИКАРТА =======================
function drawMini() {
  const n = MAP_SIZE, cell = mini.width / n;
  mctx.imageSmoothingEnabled = false;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const t = state.map[y * n + x];
    let col = '#6f9a4e';
    if (t.t === 'water') col = '#3f86bd';
    else if (t.t === 'sand') col = '#dcc684';
    else if (t.t === 'road') col = '#b99a6e';
    else if (t.t === 'bridge') col = '#d9a050';
    else if (t.t === 'highland') col = '#5d8a4e';
    else if (t.t === 'rock') col = '#8d8f93';
    else if (t.t === 'snow') col = '#e8eef2';
    else if (t.t === 'lava') col = '#ff6a2a';
    else if (t.soil) col = '#8d5f37';
    if (t.o && t.o.k === 'house') col = '#e0662a';
    if (t.o && t.o.k === 'volcano') col = '#ff3a1a';
    else if (t.b) col = '#ffd75e';
    else if (t.o && (t.o.k === 'tree' || t.o.k === 'pine')) col = '#3c7a37';
    if (!owned(x, y)) col = shade(col, 0.72);
    mctx.fillStyle = col;
    mctx.fillRect(Math.floor(x * cell), Math.floor(y * cell), Math.ceil(cell), Math.ceil(cell));
  }
  const f = state.farmer;
  mctx.fillStyle = '#ffffff'; mctx.fillRect(Math.floor(f.x * cell), Math.floor(f.y * cell), Math.ceil(cell) + 1, Math.ceil(cell) + 1);
  const vw = W / cam.zoom, vh = H / cam.zoom;
  const corners = [[cam.x - vw / 2, cam.y - vh / 2], [cam.x + vw / 2, cam.y - vh / 2], [cam.x + vw / 2, cam.y + vh / 2], [cam.x - vw / 2, cam.y + vh / 2]].map(([wx, wy]) => {
    const a = wx / 16, b = wy / 8; return [(a + b) / 2, (b - a) / 2];
  });
  mctx.strokeStyle = '#fff6c8'; mctx.lineWidth = 1.5;
  mctx.beginPath();
  corners.forEach((c, i) => { const px = c[0] * cell, py = c[1] * cell; if (i === 0) mctx.moveTo(px, py); else mctx.lineTo(px, py); });
  mctx.closePath(); mctx.stroke();
}
function shade(hex, k) {
  if (hex[0] !== '#') return hex;
  const r = Math.round(parseInt(hex.slice(1, 3), 16) * k), g = Math.round(parseInt(hex.slice(3, 5), 16) * k), b = Math.round(parseInt(hex.slice(5, 7), 16) * k);
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}

// ======================= UI =======================
function updateHUD() {
  if (!state) return;
  $('ui-gold').textContent = Math.floor(state.gold);
  $('ui-energy').textContent = Math.floor(state.energy);
  $('ui-emax').textContent = state.maxEnergy;
  $('ui-day').textContent = state.day;
  $('ui-time').textContent = fmtTime(state.time);
  $('ui-weather').textContent = WEATHER[state.weather].icon + ' ' + WEATHER[state.weather].name;
  $('ui-wood').textContent = state.wood;
  $('ui-stone').textContent = state.stone;
  $('ui-def').textContent = defensePower();
  $('ui-level').textContent = state.level;
  $('ui-xp').style.width = Math.min(100, state.xp / xpNeed(state.level) * 100) + '%';
  let barnCount = 0; for (const g in state.barn) barnCount += state.barn[g];
  $('ui-barn').textContent = barnCount;
  // Квест
  if (state.quest < STORY.length) {
    const q = STORY[state.quest];
    $('ui-quest-title').textContent = '📖 ' + q.title;
    $('ui-quest-ch').textContent = q.ch;
    $('ui-quest-desc').textContent = q.desc;
    const pr = q.progress(state);
    $('ui-quest-prog').textContent = 'Прогресс: ' + pr[0] + ' / ' + pr[1];
    $('ui-quest-reward').textContent = '🎁 Награда: ' + q.rewardText;
  } else {
    $('ui-quest-title').textContent = '🏆 Сюжет пройден';
    $('ui-quest-ch').textContent = 'Финал';
    $('ui-quest-desc').textContent = 'Ты — Легенда Долины Солнца! Продолжай развивать ферму и ставь рекорды.';
    $('ui-quest-prog').textContent = 'Построек: ' + state.buildings.length + ' · Заработано: ' + Math.floor(state.stats.earned) + ' 🪙';
    $('ui-quest-reward').textContent = '';
  }
  // Панель инструментов
  document.querySelectorAll('.tool-btn').forEach(b => b.classList.toggle('active', b.dataset.tool === (state.tool || 'hand')));
  const sb = $('seed-bar');
  if ((state.tool || 'hand') === 'seed') {
    sb.style.display = 'flex';
    let html = '';
    for (const id in CROPS) {
      const c = CROPS[id], have = state.seeds[id] || 0;
      if (c.lvl > state.level) continue;
      html += '<button class="btn seed-btn' + (state.seed === id ? ' active' : '') + '" data-seed="' + id + '">' + c.icon + ' ' + c.name + ' <span class="cnt">' + have + '</span></button>';
    }
    if (sb.dataset.sig !== html) { sb.innerHTML = html; sb.dataset.sig = html; }
  } else sb.style.display = 'none';
  const hintEl = $('hint');
  if (hintText) { hintEl.textContent = hintText; hintEl.style.display = 'block'; } else hintEl.style.display = 'none';
}

function updateHint() {
  if (placing) return '';
  if (!state || hover.x < 0 || hover.x >= MAP_SIZE || hover.y < 0 || hover.y >= MAP_SIZE) return '';
  const tile = tileAt(hover.x, hover.y), tool = state.tool || 'hand';
  const own = owned(hover.x, hover.y);
  if (tool === 'land') {
    if (own) return 'Твой участок';
    const px = Math.floor(hover.x / PARCEL), py = Math.floor(hover.y / PARCEL);
    let adj = false; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (parcelOwned(px + dx, py + dy)) adj = true;
    return adj ? 'Купить участок 8×8 за ' + parcelCost() + ' 🪙' : 'Участок не граничит с фермой';
  }
  if (tool === 'fish') {
    if (tile.t !== 'water') return 'Рыбачить можно только в реке 💧';
    return 'Рыбалка (' + Math.max(1, 4 - (state.upgrades.fishing || 0)) + '⚡). Ночью и на севере — лучше улов';
  }
  if (tool === 'fence') {
    if (!own) return 'Дикая земля — купи участок (🗺)';
    return 'Поставить забор: 2 🌳 (' + actionCost(2) + '⚡) · +1 к защите';
  }
  if (!own) return 'Дикая земля — купи участок (🗺)';
  if (tile.t === 'lava') return '🔥 Лава! Через несколько дней остынет в обсидиан';
  if (tool === 'hand') {
    if (tile.cr && tile.cr.stage === 3) return 'Собрать: ' + CROPS[tile.cr.id].name + ' (' + actionCost(3) + '⚡)';
    if (tile.cr) return CROPS[tile.cr.id].name + ' — растёт (' + tile.cr.g + '/' + CROPS[tile.cr.id].days + ')' + (tile.wet ? ' 💧' : ' ⚠ нужен полив');
    if (tile.b) return BUILDINGS[tile.b].name + ' — ' + BUILDINGS[tile.b].desc;
  }
  if (tool === 'hoe') {
    if (tile.t !== 'grass') return 'Пахать можно только на траве';
    if (tile.o || tile.b) return 'Убери препятствие топором (⚒)';
    if (tile.soil) return 'Уже вспахано';
    return 'Вспахать грядку (' + actionCost(5) + '⚡)';
  }
  if (tool === 'water') {
    if (tile.soil !== 1) return '';
    if (!tile.cr) return 'Сначала посади семена';
    return tile.wet ? 'Полито 💧' : 'Полить (' + actionCost(3) + '⚡)';
  }
  if (tool === 'seed') {
    if (!tile.soil) return 'Сначала вспаши мотыгой (⛏)';
    if (tile.cr) return CROPS[tile.cr.id].name + ' уже растёт';
    const id = state.seed, c = CROPS[id];
    return 'Посадить: ' + c.icon + ' ' + c.name + ' (семян: ' + (state.seeds[id] || 0) + ', ' + actionCost(2) + '⚡)';
  }
  if (tool === 'axe') {
    if (tile.o) {
      const k = tile.o.k;
      if (k === 'tree' || k === 'pine') return 'Срубить дерево: +3–5 🌳 (' + actionCost(5) + '⚡)';
      if (k === 'rock') return 'Разбить камень: +2–4 ⛰ (' + actionCost(7) + '⚡)';
      if (k === 'ore') { const info = ORES[tile.o.v]; return info.name + ': +' + info.min + '–' + info.max + ' ' + GOODS[info.good].icon + ' ' + GOODS[info.good].name + ', +1–2 ⛰ (' + actionCost(info.energy) + '⚡)'; }
      if (k === 'obsidian') return 'Добыть обсидиан: +2–3 ⬛ (' + actionCost(8) + '⚡)';
      if (k === 'volcano') return '🌋 Вулкан. Иногда просыпается — берегись лавы!';
      if (k === 'bush') return 'Убрать куст (' + actionCost(5) + '⚡)';
      if (k === 'fence') return (tile.o.p ? 'Убрать свой забор (+1 🌳)' : 'Убрать забор') + ' (' + actionCost(2) + '⚡)';
      if (k === 'flowers') return 'Убрать цветы (✋)';
      return 'Это трогать нельзя';
    }
    if (tile.cr) return 'Убрать растение (' + actionCost(2) + '⚡)';
    if (tile.b) return BUILDINGS[tile.b].name + ' — ' + BUILDINGS[tile.b].desc;
  }
  return '';
}

// ======================= МОДАЛЬНЫЕ ОКНА =======================
function openModal(name) {
  if (dialogOpen) return;
  modalName = name;
  $('modal-backdrop').classList.add('open');
  renderModal();
}
function closeModal() { modalName = null; $('modal-backdrop').classList.remove('open'); $('modal-backdrop').style.display = ''; }

function renderModal() {
  if (!modalName) return;
  const body = $('modal-body'), title = $('modal-title');
  let html = '';
  if (modalName === 'market') {
    title.textContent = '🛒 Рынок и Семена';
    html += '<div class="hot">🔥 День ' + state.day + ': выгоднее всего продавать — ' + CROPS[state.hot].icon + ' ' + CROPS[state.hot].name + ' (цена ×' + state.prices[state.hot].toFixed(2) + '). Цены на урожай меняются каждый день.</div>';
    html += '<h3>Семена</h3><div class="grid">';
    for (const id in CROPS) {
      const c = CROPS[id];
      if (c.lvl > state.level) { html += '<div class="card locked"><div class="card-title"><span>' + c.icon + ' ' + c.name + '</span></div><div class="card-sub">Откроется на ' + c.lvl + ' уровне</div></div>'; continue; }
      const base = Math.floor(GOODS[id].price * (1 + 0.1 * state.upgrades.trader));
      const now = priceOf(id);
      html += '<div class="card"><div class="card-title"><span>' + c.icon + ' ' + c.name + '</span><span>🌱 ' + c.seed + ' 🪙</span></div>' +
        '<div class="card-sub">Растёт ' + c.days + ' дн. · Урожай: ' + now + ' 🪙 (база ' + base + ')</div>' +
        '<div class="card-row"><button class="btn buy mini" onclick="buySeed(\'' + id + '\')">Купить семя</button><span class="pill">в сумке: ' + (state.seeds[id] || 0) + '</span></div></div>';
    }
    html += '</div><h3>Продажа из амбара</h3><div class="grid">';
    let any = false;
    for (const g in state.barn) {
      const n = state.barn[g] || 0; if (n <= 0) continue; any = true;
      const p = priceOf(g), m = state.prices[g];
      html += '<div class="card"><div class="card-title"><span>' + GOODS[g].icon + ' ' + GOODS[g].name + '</span><span>' + p + ' 🪙</span></div>' +
        '<div class="card-sub">В амбаре: ' + n + (CROPS[g] ? ' · цена дня ×' + (m || 1).toFixed(2) : '') + '</div>' +
        '<div class="card-row"><button class="btn sell mini" onclick="sellGood(\'' + g + '\', false)">Продать 1</button><button class="btn sell mini" onclick="sellGood(\'' + g + '\', true)">Продать все (' + (n * p) + ' 🪙)</button></div></div>';
    }
    if (!any) html += '<div class="card-sub">Амбар пуст. Собери урожай, налови рыбы или добудь руду!</div>';
    html += '</div>';
    if (any) html += '<div class="card-row" style="margin-top:10px"><button class="btn buy" onclick="sellAll()">💰 Продать всё</button></div>';
  }
  else if (modalName === 'build') {
    title.textContent = '🔨 Постройки';
    html += '<div class="card-sub">Выбери постройку и поставь её на свободную клетку своей фермы. Шахта строится только в горах (серая или снежная земля).</div><div class="grid" style="margin-top:8px">';
    for (const id in BUILDINGS) {
      const b = BUILDINGS[id], cnt = buildingCount(id), locked = state.level < b.lvl;
      const can = !locked && state.gold >= b.cost && state.wood >= (b.wood || 0) && state.stone >= (b.stone || 0);
      html += '<div class="card' + (locked ? ' locked' : '') + '"><div class="card-title"><span>' + b.icon + ' ' + b.name + '</span><span>×' + cnt + '</span></div>' +
        '<div class="card-sub">' + b.desc + '</div>' +
        '<div class="card-sub">Цена: ' + b.cost + ' 🪙' + (b.wood ? ' · ' + b.wood + ' 🌳' : '') + (b.stone ? ' · ' + b.stone + ' ⛰' : '') + '</div>' +
        (locked ? '<div class="card-sub">🔒 Нужен ' + b.lvl + ' уровень</div>' :
          '<div class="card-row"><button class="btn mini ' + (can ? 'buy' : '') + '" onclick="startPlace(\'' + id + '\')"' + (can ? '' : ' disabled') + '>Построить</button></div>') +
        '</div>';
    }
    html += '</div>';
  }
  else if (modalName === 'barn') {
    title.textContent = '📦 Амбар';
    html += '<div class="grid">';
    let any = false;
    for (const g in state.barn) {
      const n = state.barn[g] || 0; if (n <= 0) continue; any = true;
      html += '<div class="card"><div class="card-title"><span>' + GOODS[g].icon + ' ' + GOODS[g].name + '</span><span>' + n + ' шт.</span></div>' +
        '<div class="card-sub">Цена сейчас: ' + priceOf(g) + ' 🪙 · всего на ' + (n * priceOf(g)) + ' 🪙</div>' +
        '<div class="card-row"><button class="btn sell mini" onclick="sellGood(\'' + g + '\', false)">Продать 1</button><button class="btn sell mini" onclick="sellGood(\'' + g + '\', true)">Продать все</button></div></div>';
    }
    if (!any) html += '<div class="card-sub">Амбар пуст. Вырасти урожай, налови рыбы, добудь руду или заведи животных.</div>';
    html += '</div>';
    html += '<h3>Ресурсы и защита</h3><div class="card-row"><span class="pill">🌳 Брёвна: ' + state.wood + '</span><span class="pill">⛰ Камень: ' + state.stone + '</span><span class="pill">🏰 Защита: ' + defensePower() + '</span><span class="pill">🌱 Семена: ' + Object.keys(state.seeds).reduce((a, k) => a + (state.seeds[k] || 0), 0) + '</span></div>';
    html += '<h3>Что где добыть</h3><div class="card-sub">🎣 Рыба — в реке удочкой или в рыбном пруду. ⛏ Руда, уголь, золото, алмазы — в горах на востоке (кирка или шахта). 🌋 Обсидиан — на остывшей лаве у вулкана. 🏭 Слитки и сталь — на заводе из руды и угля.</div>';
  }
  else if (modalName === 'upgrades' || modalName === 'tech') {
    const tech = modalName === 'tech';
    title.textContent = tech ? '🚜 Техника и машины' : '⬆ Улучшения';
    html += tech ? '<div class="card-sub">Машины работают сами каждую ночь на твоей земле: валят лес, добывают камни и руду.</div>' : '<div class="card-sub">Часть улучшений работает сама: сторожа, ночной полив, сборщик. Машины — во вкладке «Техника».</div>';
    html += '<div class="grid" style="margin-top:8px">';
    for (const k in UPGRADES) {
      const u = UPGRADES[k];
      if (!!u.machine !== tech) continue;
      const lvl = state.upgrades[k] || 0, locked = state.level < u.lvl;
      const max = lvl >= u.max, cost = upgradeCost(k);
      html += '<div class="card' + (locked ? ' locked' : '') + '"><div class="card-title"><span>' + u.icon + ' ' + u.name + '</span><span>' + lvl + ' / ' + u.max + '</span></div>' +
        '<div class="card-sub">' + u.desc + '</div>' +
        (locked ? '<div class="card-sub">🔒 Нужен ' + u.lvl + ' уровень</div>' :
          max ? '<div class="card-sub">✅ Максимум</div>' :
            '<div class="card-row"><button class="btn mini ' + (state.gold >= cost ? 'buy' : '') + '" onclick="buyUpgrade(\'' + k + '\')"' + (state.gold >= cost ? '' : ' disabled') + '>Купить за ' + cost + ' 🪙</button></div>') +
        '</div>';
    }
    html += '</div>';
  }
  else if (modalName === 'invest') {
    title.textContent = '📈 Инвестиции';
    html += '<h3>🏦 Банк «Долина» — вклад под 4% в день</h3>' +
      '<div class="card-sub">Процент начисляется каждую ночь и прибавляется к вкладу (сложный процент). Снять вклад можно в любой момент.</div>' +
      '<div class="invest-row"><span class="pill">На вкладе: ' + state.bank + ' 🪙</span><input class="num" id="inv-bank" type="number" min="0" value="100">' +
      '<button class="btn buy mini" onclick="bankOp(\'in\')">Положить</button><button class="btn mini" onclick="bankOp(\'out\')">Снять сумму</button><button class="btn secondary mini" onclick="bankOp(\'outAll\')">Снять всё</button></div>';
    html += '<h3>📊 Акции — дивиденды каждый день</h3><div class="grid">';
    for (const k in STOCKS) {
      const def = STOCKS[k], st = state.stocks[k];
      const div = Math.floor(st.sh * st.price * def.div);
      const up = st.price >= def.base;
      html += '<div class="card"><div class="card-title"><span>' + def.icon + ' ' + def.name + '</span><span class="' + (up ? 'price-up' : 'price-down') + '">' + st.price + ' 🪙</span></div>' +
        '<div class="card-sub">' + def.desc + '</div>' +
        '<div class="card-sub">У тебя акций: ' + st.sh + ' шт. · Дивиденды: <b>' + div + ' 🪙/день</b></div>' +
        '<div class="card-row"><button class="btn buy mini" onclick="buyStock(\'' + k + '\',1)">Купить 1</button><button class="btn buy mini" onclick="buyStock(\'' + k + '\',5)">Купить 5</button>' +
        '<button class="btn sell mini" onclick="sellStock(\'' + k + '\',1)">Продать 1</button><button class="btn sell mini" onclick="sellStock(\'' + k + '\',999999)">Продать все</button></div></div>';
    }
    html += '</div><div class="invest-row" style="margin-top:8px"><span class="pill">Всего вложено: ' + investedValue() + ' 🪙</span><span class="pill">Свободно: ' + Math.floor(state.gold) + ' 🪙</span></div>';
  }
  body.innerHTML = html;
}

// ======================= ВВОД =======================
function selectTool(t) {
  if (placing) { placing = null; hidePlaceBanner(); }
  state.tool = t;
  updateHUD();
}
function selectSeed(id) { state.seed = id; state.tool = 'seed'; updateHUD(); }

document.addEventListener('click', e => {
  const tb = e.target.closest('.tool-btn');
  if (tb) { selectTool(tb.dataset.tool); return; }
  const sb = e.target.closest('.seed-btn');
  if (sb) { selectSeed(sb.dataset.seed); return; }
  const mb = e.target.closest('[data-modal]');
  if (mb) { openModal(mb.dataset.modal); return; }
});
$('btn-sleep').onclick = () => sleep();
$('modal-close').onclick = closeModal;
$('modal-backdrop').addEventListener('pointerdown', e => { if (e.target === $('modal-backdrop')) closeModal(); });
$('dialog-ok').onclick = nextDialog;
$('place-cancel').onclick = () => { placing = null; hidePlaceBanner(); };

canvas.addEventListener('pointerdown', e => {
  if (e.button === 2 || e.button === 1) return;
  mouse.down = true; mouse.moved = false; mouse.sx = e.clientX; mouse.sy = e.clientY; mouse.cx = cam.x; mouse.cy = cam.y;
});
canvas.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('pointermove', e => {
  mouse.x = e.clientX; mouse.y = e.clientY;
  if (mouse.down) {
    const dx = e.clientX - mouse.sx, dy = e.clientY - mouse.sy;
    if (Math.abs(dx) + Math.abs(dy) > 7) mouse.moved = true;
    if (mouse.moved) { cam.x = mouse.cx - dx / cam.zoom; cam.y = mouse.cy - dy / cam.zoom; clampCam(); }
  }
  const t = screenToTile(e.clientX, e.clientY);
  hover.x = t.x; hover.y = t.y;
});
window.addEventListener('pointerup', e => {
  if (mouse.down && !mouse.moved && e.target === canvas) {
    const t = screenToTile(e.clientX, e.clientY);
    clickTile(t.x, t.y);
  }
  mouse.down = false;
});
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  const dir = e.deltaY > 0 ? -1 : 1;
  const steps = [0.85, 1.1, 1.4, 1.8, 2.2, 2.6, 3];
  let i = steps.findIndex(z => z >= cam.zoom - 0.01); if (i < 0) i = 3;
  i = clamp(i + dir, 0, steps.length - 1);
  const before = screenToWorld(e.clientX, e.clientY);
  cam.zoom = steps[i];
  const after = screenToWorld(e.clientX, e.clientY);
  cam.x += before.x - after.x; cam.y += before.y - after.y;
  clampCam();
}, { passive: false });

window.addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'INPUT') return;
  keys[e.key.toLowerCase()] = true;
  if (e.key === 'Escape') {
    if (modalName) closeModal();
    else if (placing) { placing = null; hidePlaceBanner(); }
    else if (dialogOpen) nextDialog();
  }
  const tools = { '1': 'hand', '2': 'hoe', '3': 'water', '4': 'seed', '5': 'axe', '6': 'fish', '7': 'fence', '8': 'land' };
  if (tools[e.key]) selectTool(tools[e.key]);
});
window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

mini.addEventListener('click', e => {
  const r = mini.getBoundingClientRect();
  const px = (e.clientX - r.left) / r.width * MAP_SIZE, py = (e.clientY - r.top) / r.height * MAP_SIZE;
  const c = tileCenter(Math.floor(px), Math.floor(py));
  cam.x = c.x; cam.y = c.y; clampCam();
});

function clampCam() {
  const lim = MAP_SIZE * 16;
  cam.y = clamp(cam.y, -250, lim + 120);
  cam.x = clamp(cam.x, -lim, lim);
}

// ======================= ИГРОВОЙ ЦИКЛ =======================
function updateFarmer(dt, now) {
  const f = state.farmer;
  if (f.moving) {
    const dx = f.tx - f.x, dy = f.ty - f.y;
    const dist = Math.hypot(dx, dy);
    const speed = 6.5;
    if (dist < speed * dt) { f.x = f.tx; f.y = f.ty; f.moving = false; }
    else { f.x += dx / dist * speed * dt; f.y += dy / dist * speed * dt; f.frame = Math.floor(now / 120) % 4; }
  }
}

function tick(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000); lastTime = now;
  if (!modalName) {
    const sp = 520 / cam.zoom * dt;
    if (keys['a'] || keys['arrowleft'] || keys['ф']) cam.x -= sp;
    if (keys['d'] || keys['arrowright'] || keys['в']) cam.x += sp;
    if (keys['w'] || keys['arrowup'] || keys['ц']) cam.y -= sp;
    if (keys['s'] || keys['arrowdown'] || keys['ы']) cam.y += sp;
    clampCam();
  }
  // время суток
  if (!dialogOpen) {
    state.time += dt * 8.3; // ~130 сек на сутки
    if (state.time >= 22 * 60 && !warnedLate) { warnedLate = true; toast('🌙 Поздний вечер. Пора спать 🌙', 'warn'); }
    if (state.time >= 24 * 60) { state.time = 360; toast('Ты уснул на ходу...'); sleep(); }
  }
  updateFarmer(dt, now);
  for (const p of particleTexts) p.t += dt * 1000;
  particleTexts = particleTexts.filter(p => p.t < 1300);

  const h = updateHint();
  if (h !== hintText) { hintText = h; }

  render(now);
  if (now - lastHud > 120) { lastHud = now; updateHUD(); }
  if (now - lastMini > 400) { lastMini = now; drawMini(); }
  if (now - lastSave > 15000) { lastSave = now; saveGame(); }
  requestAnimationFrame(tick);
}

// ======================= СТАРТ =======================
function init() {
  const loaded = loadGame();
  if (loaded) state.tool = 'hand';
  const c = tileCenter(23, 23);
  cam.x = c.x; cam.y = c.y; cam.zoom = 1.8;
  clampCam();
  updateHUD(); drawMini();
  if (!loaded) {
    queueDialog(STORY[0].speaker, STORY[0].intro);
    toast('Добро пожаловать на ферму! WASD — камера, колесо — зум, 1–8 — инструменты');
  } else {
    toast('С возвращением! День ' + state.day + ', в кармане ' + Math.floor(state.gold) + ' 🪙');
  }
  requestAnimationFrame(tick);
}
// init() вызывается в systems_ui.js после загрузки всех расширений
