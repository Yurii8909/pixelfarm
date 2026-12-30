// ===== Системы: состояние, карта 160×160, коллизии, путь, действия =====
// Этот файл переопределяет часть функций game.js, расширяя игру и сохраняя совместимость.

let expDrivingId = null;
let expPending = null;
let expPath = [];
let expPathI = 0;
let expFocusWild = null;
let expPathTimer = 0;
let expHurt = 0;
let expLastAttack = 0;
let expShotFx = [];
let expWildSpawnAt = 0;
let expStuck = 0;

// ---------- Вспомогательные проверки ----------
const EXP_LAND = { grass: 1, highland: 1, sand: 1, road: 1, asphalt: 1, bridge: 1, desert: 1, rock: 1, snow: 1 };
const EXP_DRIVE_LAND = { grass: 1, highland: 1, sand: 1, road: 1, asphalt: 1, bridge: 1, desert: 1 };
const EXP_SOLID_OBJ = { tree: 1, pine: 1, rock: 1, ore: 1, obsidian: 1, bush: 1, volcano: 1, house: 1, fence: 1, cactus: 1, palm: 1, car: 1 };
const EXP_MINE_OBJ = { rock: 1, ore: 1, obsidian: 1 };

function expWalkable(x, y, mode) {
  x = Math.floor(x); y = Math.floor(y);
  const t = tileAt(x, y);
  if (!t) return false;
  // Припаркованная техника — препятствие для пешеходов, животных и дичи
  if ((mode === 'farmer' || mode === 'wild' || mode === 'animal') && state && state.vehicles &&
      state.vehicles.some(v => Math.floor(v.x) === x && Math.floor(v.y) === y)) return false;
  if (mode === 'boat') return t.t === 'ocean';
  if (mode === 'wild' || mode === 'animal') {
    if (!EXP_LAND[t.t] || t.t === 'rock' || t.t === 'snow') return false;
    if (t.b) return false;
    if (t.o && EXP_SOLID_OBJ[t.o.k]) return false;
    return true;
  }
  if (typeof mode === 'string' && mode.indexOf('vehicle:') === 0) {
    const type = mode.slice(8);
    const can = type === 'excavator' ? Object.assign({}, EXP_DRIVE_LAND, { rock: 1, snow: 1 }) : EXP_DRIVE_LAND;
    if (!can[t.t]) return false;
    if (t.b) return false;
    if (t.o) {
      if (type === 'excavator' && EXP_MINE_OBJ[t.o.k]) return true;
      if (EXP_SOLID_OBJ[t.o.k]) return false;
      if (t.o.k === 'flowers' || t.o.k === 'bones') return true;
    }
    return true;
  }
  // пеший фермер
  if (!EXP_LAND[t.t]) return false;
  if (t.b) return false;
  if (t.o && EXP_SOLID_OBJ[t.o.k]) return false;
  return true;
}

function expCircleBlocked(x, y, r, mode, ignoreVehId) {
  // На мосту техника может слегка нависать краем над водой — иначе по узкому настилу не проехать
  const isVeh = typeof mode === 'string' && mode.indexOf('vehicle:') === 0;
  if (isVeh) {
    const c = tileAt(Math.floor(x), Math.floor(y));
    if (c && c.t === 'bridge') return !!(c.b || (c.o && EXP_SOLID_OBJ[c.o.k])) || expVehicleHit(x, y, r, ignoreVehId);
  }
  const off = [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r * 0.7, r * 0.7], [-r * 0.7, r * 0.7], [r * 0.7, -r * 0.7], [-r * 0.7, -r * 0.7]];
  for (const o of off) if (!expWalkable(x + o[0], y + o[1], mode)) return true;
  // Столкновение с другой техникой (кроме той, которой управляем)
  if (isVeh || mode === 'wild' || mode === 'animal') return expVehicleHit(x, y, r, ignoreVehId);
  return false;
}

function expVehicleHit(x, y, r, ignoreVehId) {
  if (!state || !state.vehicles) return false;
  const skip = ignoreVehId != null ? ignoreVehId : expDrivingId;
  for (const v of state.vehicles) {
    if (v.id === skip || v.type === 'boat') continue;
    if (Math.hypot(x - v.x, y - v.y) < r + 0.46) return true;
  }
  return false;
}

// ---------- Карта 160×160 с биомами ----------
function expRiverX(y) { return riverX(y); }

function genMap() {
  const m = new Array(MAP_SIZE * MAP_SIZE);
  const oceanLimit = y => 141 + Math.round(2.2 * Math.sin(y * 0.13) + 1.2 * Math.sin(y * 0.31));
  const oceanSouth = x => 147 + Math.round(2.0 * Math.sin(x * 0.11));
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
      // Пустыня на юге к западу от реки
      const desertEdge = 124 + Math.round(3 * Math.sin(x * 0.09) + 1.5 * Math.sin(x * 0.23));
      if (y >= desertEdge && x < 138 && e < 26) t = 'desert';
      // Океан на востоке и юго-востоке
      if (x >= oceanLimit(y) || (y >= oceanSouth(x) && x >= 92)) t = 'ocean';
      // Дорожка на запад от фермы
      if (x === 9 && t !== 'water' && t !== 'sand' && t !== 'ocean') t = 'road';
      m[y * MAP_SIZE + x] = { t, o: null, soil: 0, wet: false, cr: null, b: null, cool: 0 };
    }
  }
  // Мост через реку — единственная переправа (по нему ходят и ездят)
  for (let x = riverX(30) - 3; x <= riverX(30) + 3; x++) {
    if (x >= 0 && x < MAP_SIZE) m[30 * MAP_SIZE + x].t = 'bridge';
  }
  // Океанские острова
  const islands = [
    { x: 151, y: 38, r: 4 }, { x: 153, y: 82, r: 5 }, { x: 149, y: 118, r: 4 },
    { x: 124, y: 153, r: 4 }, { x: 102, y: 152, r: 3 }, { x: 136, y: 60, r: 2 }
  ];
  for (const isl of islands) {
    for (let dy = -isl.r; dy <= isl.r; dy++) for (let dx = -isl.r; dx <= isl.r; dx++) {
      const x = isl.x + dx, y = isl.y + dy;
      if (x < 0 || y < 0 || x >= MAP_SIZE || y >= MAP_SIZE) continue;
      const dist = Math.hypot(dx, dy);
      if (dist <= isl.r) m[y * MAP_SIZE + x].t = dist < isl.r - 1.4 ? 'grass' : 'sand';
    }
  }
  // Гора вулкана
  for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
    const x = VOLCANO_X + dx, y = VOLCANO_Y + dy;
    if (x < 0 || y < 0 || x >= MAP_SIZE || y >= MAP_SIZE) continue;
    if (dx * dx + dy * dy <= 42) m[y * MAP_SIZE + x].t = 'rock';
  }
  // Дикая природа и биомные объекты
  const startZone = (x, y) => x >= 16 && x <= 31 && y >= 16 && y <= 31;
  for (let y = 0; y < MAP_SIZE; y++) {
    for (let x = 0; x < MAP_SIZE; x++) {
      const tile = m[y * MAP_SIZE + x];
      if (tile.t === 'road' || tile.t === 'bridge' || tile.t === 'water' || tile.t === 'sand' || tile.t === 'ocean' || tile.t === 'lava' || startZone(x, y)) continue;
      const h = hash2(x, y, 7), h2 = hash2(x, y, 13);
      const inIsland = tile.t === 'grass' && x > 92 && y > 30 && (x > 135 || y > 140);
      if (tile.t === 'grass') {
        // Запад и север — дремучий дикий лес, у фермы — светлые рощи
        const wildForest = x < 46 || y < 15;
        const dens = inIsland ? 0.06 : wildForest ? 0.155 : 0.075;
        if (h < dens) tile.o = { k: hash2(x, y, 21) < (wildForest ? 0.42 : 0.22) ? 'pine' : 'tree', v: Math.floor(h2 * 3) };
        else if (h < dens + 0.028) tile.o = { k: 'bush', v: Math.floor(h2 * 2) };
        else if (h < dens + 0.045) tile.o = { k: 'flowers' };
        else if (h < dens + 0.055) tile.o = { k: 'rock', v: Math.floor(h2 * 2) };
        if (inIsland && h > 0.14 && h < 0.3) tile.o = { k: 'palm', v: Math.floor(h2 * 2) };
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
      } else if (tile.t === 'desert') {
        if (h < 0.055) tile.o = { k: 'cactus', v: Math.floor(h2 * 2) };
        else if (h < 0.07) tile.o = { k: 'bones' };
        else if (h < 0.095) tile.o = { k: 'rock', v: Math.floor(h2 * 2) };
        else if (h < 0.105) tile.o = { k: 'palm', v: Math.floor(h2 * 2) };
        else if (h < 0.115) tile.o = { k: 'ore', v: h2 < 0.5 ? 'gold' : 'copper' };
      }
    }
  }
  const set = (x, y, o) => { if (x > 0 && y > 0 && x < MAP_SIZE && y < MAP_SIZE) m[y * MAP_SIZE + x].o = o; };
  // Вулкан: кратер и чистая площадка вокруг
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    if (dx * dx + dy * dy <= 6) set(VOLCANO_X + dx, VOLCANO_Y + dy, null);
  }
  set(VOLCANO_X, VOLCANO_Y, { k: 'volcano' });
  // Стартовая усадьба
  set(23, 22, { k: 'house' });
  set(26, 21, { k: 'tree', v: 0 });
  for (const x of [22, 23, 24, 25]) set(x, 27, { k: 'fence' });
  set(27, 23, { k: 'flowers' }); set(21, 24, { k: 'flowers' }); set(25, 25, { k: 'flowers' });
  set(17, 17, { k: 'tree', v: 1 }); set(29, 19, { k: 'tree', v: 2 });
  set(30, 30, { k: 'pine', v: 0 }); set(17, 30, { k: 'rock', v: 0 }); set(29, 29, { k: 'rock', v: 1 });
  set(18, 18, { k: 'bush', v: 1 }); set(30, 18, { k: 'bush', v: 0 });
  // Чистим дорогу и мост от случайных объектов
  for (let i = 0; i < m.length; i++) {
    const t = m[i];
    if ((t.t === 'road' || t.t === 'bridge' || t.t === 'water' || t.t === 'sand' || t.t === 'ocean') && t.o) t.o = null;
  }
  return m;
}

// ---------- Состояние и совместимость сохранений ----------
function expNewStocks() {
  return {
    milk: { sh: 0, price: STOCKS.milk.base },
    agro: { sh: 0, price: STOCKS.agro.base },
    export: { sh: 0, price: STOCKS.export.base },
    forest: { sh: 0, price: STOCKS.forest.base },
    arms: { sh: 0, price: STOCKS.arms.base }
  };
}

function newState() {
  const s = {
    v: 3, gold: 250, wood: 24, stone: 8, energy: 100, maxEnergy: 100,
    day: 1, time: 360, weather: 'sunny', xp: 0, level: 1,
    seeds: { wheat: 6, carrot: 2 }, seed: 'wheat',
    barn: {}, prices: {}, hot: null,
    upgrades: {
      tools: 1, house: 1, trader: 0, watering: 0, harvester: 0, guard: 0, mining: 0, fishing: 0, chainsaw: 0, excavator: 0,
      workTools: 0, engine: 0
    },
    bank: 0, stocks: expNewStocks(),
    buildings: [], parcels: ['2,2', '3,2', '2,3', '3,3'],
    stats: {
      planted: 0, harvested: 0, watered: 0, expanded: 0, built: 0, animals: 0, earned: 0, fished: 0, mined: 0,
      obsidian: 0, diamonds: 0, defended: 0, raids: 0, hunted: 0, workersHired: 0, recruited: 0, builtAll: 0, fed: 0, asphalt: 0
    },
    quest: 0, map: genMap(),
    nextErupt: 5, lastRaidDay: -9, coopRaidUntil: 0,
    farmer: { x: 22, y: 23, tx: 22, ty: 23, moving: false, frame: 0 },
    tool: 'hand'
  };
  return s;
}

function ensureExpansionState() {
  if (typeof state.maxHp !== 'number') state.maxHp = 100;
  if (typeof state.hp !== 'number') state.hp = state.maxHp;
  state.hp = clamp(state.hp, 1, state.maxHp);
  if (!state.weapon || !WEAPONS[state.weapon]) state.weapon = 'fists';
  state.weaponsOwned = Object.assign({ fists: true }, state.weaponsOwned || {}, { fists: true });
  if (!Array.isArray(state.workers)) state.workers = [];
  state.army = Object.assign({ militia: 0, soldier: 0, ranger: 0, guardian: 0 }, state.army || {});
  if (!Array.isArray(state.vehicles)) state.vehicles = [];
  state.attachments = Object.assign({ plow: false, seeder: false, trailer: false, active: 'none' }, state.attachments || {});
  if (!state.attachments.active) state.attachments.active = 'none';
  if (!Array.isArray(state.wilds)) state.wilds = [];
  state.stats = state.stats || {};
  for (const k of ['hunted', 'workersHired', 'recruited', 'builtAll', 'fed', 'asphalt']) if (typeof state.stats[k] !== 'number') state.stats[k] = 0;
  if (!state.nextVehicleId) state.nextVehicleId = 1;
  if (!state.nextWildId) state.nextWildId = 1;
  if (!state.nextWorkerId) state.nextWorkerId = 1;
  if (!state.nextAnimalId) state.nextAnimalId = 1;
  // Акции из расширения
  if (!state.stocks) state.stocks = {};
  for (const k in STOCKS) if (!state.stocks[k]) state.stocks[k] = { sh: 0, price: STOCKS[k].base };
  // Улучшения из расширения
  if (!state.upgrades) state.upgrades = {};
  for (const k in UPGRADES) if (typeof state.upgrades[k] !== 'number') state.upgrades[k] = 0;
  if (!state.upgrades.tools) state.upgrades.tools = 1;
  if (!state.upgrades.house) state.upgrades.house = 1;
  // Старый декоративный пикап с карты превращаем в настоящую машину игрока
  for (let i = 0; i < state.map.length; i++) {
    const o = state.map[i].o;
    if (o && o.k === 'car') state.map[i].o = null;
  }
  if (!state._pickupGiven && !state.vehicles.some(v => v.type === 'pickup')) {
    let p = null;
    for (let r = 0; r < 8 && !p; r++) for (let dy = -r; dy <= r && !p; dy++) for (let dx = -r; dx <= r && !p; dx++) {
      const x = 20 + dx, y = 28 + dy;
      if (expWalkable(x, y, 'vehicle:pickup')) p = { x, y };
    }
    if (!p) p = { x: 20, y: 27 };
    state.vehicles.unshift({ id: 'v' + (state.nextVehicleId++), type: 'pickup', x: p.x, y: p.y, cargo: {} });
    state._pickupGiven = true;
  }
  // Животные в уже построенных курятниках/коровниках
  for (const b of state.buildings || []) {
    if (b.t === 'coop' && !Array.isArray(b.animals)) {
      b.animals = []; const n = 4;
      for (let i = 0; i < n; i++) b.animals.push({ id: 'a' + (state.nextAnimalId++), age: 0, prod: 0 });
    }
    if (b.t === 'barn' && !Array.isArray(b.animals)) {
      b.animals = []; const n = 2;
      for (let i = 0; i < n; i++) b.animals.push({ id: 'a' + (state.nextAnimalId++), age: 0, prod: 0 });
    }
    if ((b.t === 'coop' || b.t === 'barn') && typeof b.fed !== 'boolean') b.fed = false;
  }
  if (!state._animalsChecked) state._animalsChecked = true;
  if (typeof state.tool !== 'string') state.tool = 'hand';
}

function expMigrateOldMap(old) {
  const fresh = newState();
  const merged = Object.assign({}, fresh, old, { map: fresh.map });
  const N = 96;
  for (let y = 0; y < N && y < MAP_SIZE; y++) for (let x = 0; x < N && x < MAP_SIZE; x++) {
    const src = old.map[y * N + x], dst = fresh.map[y * MAP_SIZE + x];
    if (!src) continue;
    dst.t = src.t; dst.o = src.o || null; dst.soil = src.soil || 0; dst.wet = !!src.wet;
    dst.cr = src.cr || null; dst.b = src.b || null; dst.cool = src.cool || 0;
  }
  // Чистим старую дорогу/мост/воду от возможных построек-объектов
  for (let i = 0; i < fresh.map.length; i++) {
    const t = fresh.map[i];
    if ((t.t === 'water' || t.t === 'bridge' || t.t === 'ocean') && t.b) { t.b = null; }
  }
  merged.buildings = (old.buildings || []).filter(b => b && b.x < N && b.y < N);
  merged.parcels = old.parcels || fresh.parcels;
  merged.farmer = Object.assign({ x: 22, y: 23, tx: 22, ty: 23, moving: false, frame: 0 }, old.farmer || {});
  return merged;
}

function loadGame() {
  let ok = false;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && s.v === 3 && Array.isArray(s.map)) {
        if (s.map.length === MAP_SIZE * MAP_SIZE) { state = s; ok = true; }
        else if (s.map.length === 96 * 96) { state = expMigrateOldMap(s); ok = true; }
        if (ok) state.farmer.moving = false;
      }
    }
  } catch (e) { ok = false; }
  if (!ok) { state = newState(); rollMarket(); }
  state.farmer = Object.assign({ x: 22, y: 23, tx: 22, ty: 23, moving: false, frame: 0 }, state.farmer || {});
  if (typeof state.nextErupt !== 'number') state.nextErupt = state.day + 4;
  if (typeof state.coopRaidUntil !== 'number') state.coopRaidUntil = 0;
  if (typeof state.lastRaidDay !== 'number') state.lastRaidDay = -9;
  if (!state.seed) state.seed = 'wheat';
  if (!state.prices || !Object.keys(state.prices).length) rollMarket();
  ensureExpansionState();
  expDrivingId = null; expPending = null; expPath = []; expPathI = 0; expFocusWild = null;
  return ok;
}

// ---------- Армия, цены, стоимость построек ----------
function armyPower() {
  if (!state || !state.army) return 0;
  let p = 0;
  for (const k in ARMY_TYPES) p += (state.army[k] || 0) * ARMY_TYPES[k].power;
  return p;
}

function defensePower() {
  if (!state) return 0;
  let d = (state.upgrades.guard || 0) * 12;
  for (const b of state.buildings) { if (b.t === 'watchtower') d += 15; else if (b.t === 'guardhouse') d += 30; }
  for (let i = 0; i < state.map.length; i++) { const o = state.map[i].o; if (o && o.k === 'fence' && o.p) d += 1; }
  return d + armyPower();
}

function expBuildDiscount() {
  let d = 0;
  for (const w of state.workers) if (w.role === 'builder') {
    d += 0.055 * (w.skill || 0.12 + (w.lvl || 1) * 0.04) * WORKER_TOOLS[w.tools || 0].mult;
  }
  return Math.min(0.35, d);
}
function buildingCost(id) {
  const def = BUILDINGS[id];
  return Math.max(1, Math.round(def.cost * (1 - expBuildDiscount())));
}
function buildingCostText(id) {
  const full = BUILDINGS[id].cost, c = buildingCost(id);
  return c < full ? c + ' 🪙 (скидка бригады −' + (full - c) + ')' : c + ' 🪙';
}

// ---------- Постройка ----------
function canPlaceAt(tile, x, y, b) {
  if (!tile) return 'Нельзя строить здесь';
  if (!owned(x, y)) return 'Это чужая земля';
  if (tile.t === 'lava') return 'Здесь лава!';
  if (tile.t === 'water' || tile.t === 'ocean' || tile.t === 'bridge') return 'На воде и мосту строить нельзя';
  if (tile.o || tile.soil || tile.cr || tile.b) return 'Клетка занята (убери объекты или выбери свободную)';
  if (b === 'mine') return (tile.t === 'rock' || tile.t === 'snow') ? null : 'Шахту строят только в горах (серая или снежная земля)';
  if (b === 'pond') return (tile.t === 'grass' || tile.t === 'highland') ? null : 'Пруд строят на траве или предгорье';
  if (tile.t !== 'grass' && tile.t !== 'highland' && tile.t !== 'desert' && tile.t !== 'sand') return 'Нужна трава, предгорье или пустыня';
  // не ставим вплотную к другому зданию, чтобы не перекрывались спрайты
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nb = tileAt(x + dx, y + dy);
    if (nb && nb.b) return 'Слишком близко к другой постройке — оставь проход';
  }
  return null;
}

function startPlace(b) {
  const def = BUILDINGS[b];
  if (state.level < def.lvl) { toast('Откроется на ' + def.lvl + ' уровне', 'warn'); return; }
  const cost = buildingCost(b);
  if (state.gold < cost) { toast('Не хватает золота (нужно ' + cost + ' 🪙)', 'warn'); return; }
  if ((def.wood || 0) > state.wood) { toast('Не хватает брёвен (нужно ' + def.wood + ')', 'warn'); return; }
  if ((def.stone || 0) > state.stone) { toast('Не хватает камня (нужно ' + def.stone + ')', 'warn'); return; }
  placing = b;
  closeModal();
  $('place-text').textContent = '🔨 Выбери клетку для: ' + def.icon + ' ' + def.name + ' (' + cost + ' 🪙)';
  $('place-banner').style.display = 'flex';
}

function tryPlace(x, y) {
  const b = placing;
  const tile = tileAt(x, y);
  const def = BUILDINGS[b];
  const problem = canPlaceAt(tile, x, y, b);
  if (problem) { toast(problem, 'warn'); return; }
  const cost = buildingCost(b);
  if (state.gold < cost) { toast('Не хватает золота', 'warn'); return; }
  state.gold -= cost; state.wood -= def.wood || 0; state.stone -= def.stone || 0;
  tile.o = null; tile.b = b;
  const bobj = { t: b, x, y };
  if (b === 'coop' || b === 'barn') {
    bobj.animals = []; bobj.fed = false;
    const n = b === 'coop' ? 4 : 2;
    for (let i = 0; i < n; i++) bobj.animals.push({ id: 'a' + (state.nextAnimalId++), age: 0, prod: 0 });
  }
  if (b === 'sawmill' || b === 'cannery' || b === 'weaponsplant' || b === 'factory') bobj.built = state.day;
  state.buildings.push(bobj);
  state.stats.built++;
  if (def.out && b !== 'pond') state.stats.animals++;
  gainXp(15);
  toast(def.name + ' построен!', 'good');
  const c = tileCenter(x, y); floatText(c.x, c.y - 46, def.icon + ' ' + def.name, '#ffe27a');
  placing = null; hidePlaceBanner();
  checkQuests();
  if (modalName) renderModal();
}

// ---------- Поиск пути (A*) ----------
function expFindPath(sx, sy, gx, gy, mode) {
  sx = Math.floor(sx); sy = Math.floor(sy); gx = Math.floor(gx); gy = Math.floor(gy);
  if (!expWalkable(gx, gy, mode)) {
    // ищем ближайшую проходимую клетку рядом с целью
    let best = null, bd = 1e9;
    for (let r = 1; r <= 5 && !best; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = gx + dx, y = gy + dy;
        if (!expWalkable(x, y, mode)) continue;
        const d = dx * dx + dy * dy + Math.hypot(x - sx, y - sy) * 0.01;
        if (d < bd) { bd = d; best = { x, y }; }
      }
    }
    if (!best) return null;
    gx = best.x; gy = best.y;
  }
  if (sx === gx && sy === gy) return [];
  // если стартовая клетка заблокирована (например, фермер оказался на краю) — ищем ближайший выход
  if (!expWalkable(sx, sy, mode)) {
    let best = null, bd = 1e9;
    for (let r = 1; r <= 4 && !best; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = sx + dx, y = sy + dy;
        if (!expWalkable(x, y, mode)) continue;
        const d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = { x, y }; }
      }
    }
    if (!best) return null;
    sx = best.x; sy = best.y;
  }
  const N = MAP_SIZE, total = N * N;
  const gScore = new Float32Array(total); gScore.fill(1e9);
  const came = new Int32Array(total); came.fill(-1);
  const closed = new Uint8Array(total);
  const start = sy * N + sx, goal = gy * N + gx;
  // бинарная куча
  const hF = [], hI = [];
  const push = (f, i) => {
    let k = hF.length; hF.push(f); hI.push(i);
    while (k > 0) { const p = (k - 1) >> 1; if (hF[p] <= hF[k]) break; [hF[p], hF[k]] = [hF[k], hF[p]]; [hI[p], hI[k]] = [hI[k], hI[p]]; k = p; }
  };
  const pop = () => {
    const i = hI[0], f = hF[0]; const lf = hF.pop(), li = hI.pop();
    if (hF.length) {
      hF[0] = lf; hI[0] = li; let k = 0;
      for (;;) {
        const l = k * 2 + 1, r = l + 1; let m = k;
        if (l < hF.length && hF[l] < hF[m]) m = l;
        if (r < hF.length && hF[r] < hF[m]) m = r;
        if (m === k) break;
        [hF[m], hF[k]] = [hF[k], hF[m]]; [hI[m], hI[k]] = [hI[k], hI[m]]; k = m;
      }
    }
    return [f, i];
  };
  const heur = (i) => { const x = i % N, y = (i / N) | 0; const dx = Math.abs(x - gx), dy = Math.abs(y - gy); return Math.max(dx, dy) + 0.4142 * Math.min(dx, dy); };
  gScore[start] = 0; push(heur(start), start);
  const dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
  let found = false, steps = 0;
  while (hF.length && steps++ < 60000) {
    const [, ci] = pop();
    if (closed[ci]) continue;
    closed[ci] = 1;
    if (ci === goal) { found = true; break; }
    const cx = ci % N, cy = (ci / N) | 0;
    for (const d of dirs) {
      const nx = cx + d[0], ny = cy + d[1];
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const ni = ny * N + nx;
      if (closed[ni]) continue;
      if (!expWalkable(nx, ny, mode)) continue;
      if (d[0] && d[1]) { // не срезаем углы
        if (!expWalkable(cx + d[0], cy, mode) || !expWalkable(cx, cy + d[1], mode)) continue;
      }
      const ng = gScore[ci] + d[2];
      if (ng < gScore[ni] - 1e-6) { gScore[ni] = ng; came[ni] = ci; push(ng + heur(ni), ni); }
    }
  }
  if (!found) return null;
  const path = [];
  let cur = goal, guard = 0;
  while (cur !== -1 && cur !== start && guard++ < 4000) { path.push({ x: cur % N, y: (cur / N) | 0 }); cur = came[cur]; }
  path.reverse();
  return path;
}

function expNearestWalkableTile(x, y, mode) {
  if (expWalkable(x, y, mode)) return { x, y };
  for (let r = 1; r <= 6; r++) {
    let best = null, bd = 1e9;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const tx = x + dx, ty = y + dy;
      if (!expWalkable(tx, ty, mode)) continue;
      const d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = { x: tx, y: ty }; }
    }
    if (best) return best;
  }
  return null;
}

// ---------- Движение фермера ----------
function farmerGo(x, y) {
  const f = state.farmer;
  f.x = Math.round(f.x); f.y = Math.round(f.y); // путь считаем от целой клетки, чтобы не застрять в объекте
  const start = expNearestWalkableTile(Math.floor(f.x), Math.floor(f.y), 'farmer');
  if (!start) { toast('Фермер застрял!', 'warn'); return false; }
  f.x = start.x; f.y = start.y;
  const path = expFindPath(start.x, start.y, x, y, 'farmer');
  if (!path) { toast('Туда не добраться: вода, горы, забор или постройки', 'warn'); return false; }
  expPath = path; expPathI = 0;
  if (!path.length) {
    f.tx = start.x; f.ty = start.y; f.moving = false;
    return true;
  }
  f.tx = path[path.length - 1].x; f.ty = path[path.length - 1].y; f.moving = true;
  return true;
}

function expRunPending() {
  const p = expPending; expPending = null;
  if (!p) return;
  const tile = tileAt(p.x, p.y);
  if (!tile) return;
  const tool = p.tool;
  if (tool === 'hand') actHand(p.x, p.y, tile);
  else if (tool === 'hoe') actHoe(p.x, p.y, tile);
  else if (tool === 'water') actWater(p.x, p.y, tile);
  else if (tool === 'seed') actSeed(p.x, p.y, tile);
  else if (tool === 'axe') actAxe(p.x, p.y, tile);
  else if (tool === 'fish') actFish(p.x, p.y, tile);
  else if (tool === 'fence') actFence(p.x, p.y, tile);
  else if (tool === 'land') actLand(p.x, p.y);
  else if (tool === 'asphalt') actAsphalt(p.x, p.y, tile);
  checkQuests();
}

function clickTile(x, y) {
  if (x < 0 || y < 0 || x >= MAP_SIZE || y >= MAP_SIZE) return;
  if (placing) { tryPlace(x, y); return; }
  if (expDrivingId) { toast('Сначала выйди из транспорта (E)', 'warn'); return; }
  const tool = state.tool || 'hand';
  if (tool === 'hunt') { expClickHunt(x, y); return; }
  expPending = { x, y, tool };
  expFocusWild = null;
  const ok = farmerGo(x, y);
  if (!ok) { expPending = null; return; }
  if (!state.farmer.moving) expRunPending();
}

// Асфальт: прокладываем дорогу по своей земле (в т.ч. через пустыню и предгорья)
function actAsphalt(x, y, tile) {
  if (!owned(x, y)) { toast('Асфальт кладут только на своей земле', 'warn'); return; }
  if (tile.t === 'asphalt') { toast('Здесь уже асфальт'); return; }
  if (tile.t === 'water' || tile.t === 'ocean' || tile.t === 'bridge' || tile.t === 'lava') { toast('Сюда асфальт не положить', 'warn'); return; }
  if (tile.o || tile.b || tile.cr || tile.soil) { toast('Клетка занята — убери препятствие', 'warn'); return; }
  const cost = 3;
  if (state.gold < cost) { toast('Нужно ' + cost + ' 🪙 на асфальт', 'warn'); return; }
  const e = actionCost(1);
  if (!spendEnergy(e)) return;
  state.gold -= cost;
  tile.t = 'asphalt'; tile.wet = false;
  state.stats.asphalt = (state.stats.asphalt || 0) + 1;
  gainXp(1);
  const c = tileCenter(x, y); floatText(c.x, c.y - 14, '🛣 Асфальт −' + cost + ' 🪙', '#dfe3e8');
}

function updateFarmer(dt, now) {
  const f = state.farmer;
  // Если фермер управляет машиной — пешком он не ходит
  if (expDrivingId) { f.moving = false; return; }
  // Автопогоня за дичью
  if (expFocusWild != null) {
    const w = state.wilds.find(v => v.id === expFocusWild);
    if (!w || w.hp <= 0) { expFocusWild = null; }
    else {
      expPathTimer -= dt;
      if (expPathTimer <= 0) {
        expPathTimer = 0.35;
        const d = Math.hypot(w.x - f.x, w.y - f.y);
        if (d > 1.15) {
          const path = expFindPath(Math.floor(f.x), Math.floor(f.y), Math.floor(w.x), Math.floor(w.y), 'farmer');
          if (path && path.length) {
            // остановимся на клетке рядом с целью, если сама цель недоступна
            expPath = path; expPathI = 0;
            if (expPath.length > 2 && Math.hypot(expPath[expPath.length - 1].x - w.x, expPath[expPath.length - 1].y - w.y) > 1.8) expPath = expPath.slice(0, expPath.length - 1);
            f.tx = expPath.length ? expPath[expPath.length - 1].x : f.x;
            f.ty = expPath.length ? expPath[expPath.length - 1].y : f.y;
            f.moving = expPath.length > 0;
          }
        } else { f.moving = false; expPath = []; }
      }
    }
  }
  if (expPath && expPathI < expPath.length) {
    const speed = 6.2;
    let remain = speed * dt;
    let guard = 0;
    while (remain > 0 && expPathI < expPath.length && guard++ < 6) {
      const node = expPath[expPathI];
      const dx = node.x - f.x, dy = node.y - f.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= remain) {
        f.x = node.x; f.y = node.y; remain -= dist; expPathI++;
        if (dist > 0.001) f.frame = Math.floor(now / 120) % 4;
      } else {
        f.x += dx / dist * remain; f.y += dy / dist * remain;
        f.frame = Math.floor(now / 120) % 4;
        remain = 0;
      }
    }
    f.moving = expPathI < expPath.length;
    if (!f.moving) {
      expPath = []; expPathI = 0;
      if (expFocusWild == null && expPending) expRunPending();
    }
  } else f.moving = false;
}

// ---------- Подсказки ----------
function updateHint() {
  if (placing) return '';
  if (!state || hover.x < 0 || hover.x >= MAP_SIZE || hover.y < 0 || hover.y >= MAP_SIZE) return '';
  if (expDrivingId) {
    const v = state.vehicles.find(x => x.id === expDrivingId);
    return v ? '🚗 ' + VEHICLES[v.type].name + ': WASD — ехать, E — выйти, F — работать/сигнал' : '';
  }
  const tile = tileAt(hover.x, hover.y), tool = state.tool || 'hand';
  if (!tile) return '';
  const own = owned(hover.x, hover.y);
  const wild = state.wilds.find(w => w.hp > 0 && Math.abs(w.x - hover.x) < 0.75 && Math.abs(w.y - hover.y) < 0.75);
  if (wild) return WILDS[wild.type].icon + ' ' + WILDS[wild.type].name + ' (' + Math.ceil(wild.hp) + '❤) — оружие: ' + WEAPONS[state.weapon].icon + ' ' + WEAPONS[state.weapon].name + '. Выбери «Охота» 🏹 и кликни для атаки';
  if (tool === 'land') {
    if (own) return 'Твой участок';
    const px = Math.floor(hover.x / PARCEL), py = Math.floor(hover.y / PARCEL);
    let adj = false; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (parcelOwned(px + dx, py + dy)) adj = true;
    return adj ? 'Купить участок 8×8 за ' + parcelCost() + ' 🪙' : 'Участок не граничит с фермой';
  }
  if (tool === 'fish') {
    if (tile.t !== 'water' && tile.t !== 'ocean') return 'Рыбачить можно в реке или океане 🎣';
    return 'Рыбалка (' + Math.max(1, 4 - (state.upgrades.fishing || 0)) + '⚡). Ночью и на севере — лучше улов';
  }
  if (tool === 'asphalt') {
    if (!own) return 'Асфальт — только на своей земле (🗺)';
    return 'Проложить асфальт: 3 🪙 (' + actionCost(1) + '⚡) · техника едет по нему быстрее';
  }
  if (tool === 'hunt') {
    if (!wild) return '🏹 Охота: кликни по лисе, волку, медведю или орку. Оружие: ' + WEAPONS[state.weapon].icon + ' ' + WEAPONS[state.weapon].name;
    return 'Атаковать ' + WILDS[wild.type].name + ' (' + Math.ceil(wild.hp) + '❤)';
  }
  if (tool === 'fence') {
    if (!own) return 'Дикая земля — купи участок (🗺)';
    return 'Поставить забор: 2 🌳 (' + actionCost(2) + '⚡) · +1 к защите';
  }
  if (!own) return 'Дикая земля — купи участок (🗺) · здесь водятся ' + (tile.t === 'desert' ? 'кактусы и кости' : tile.t === 'ocean' ? 'рыба и острова' : 'звери');
  if (tile.t === 'ocean') return '🌊 Океан. Купи катер в Гараже и спусти его на воду у берега, чтобы доплыть до островов';
  if (tile.t === 'lava') return '🔥 Лава! Через несколько дней остынет в обсидиан';
  if (tile.b) {
    const def = BUILDINGS[tile.b];
    if (tile.b === 'coop' || tile.b === 'barn') {
      const b = state.buildings.find(b => b.x === hover.x && b.y === hover.y);
      return def.name + ': ' + (b && b.animals ? b.animals.length : 0) + ' жив. · ' + (b && b.fed ? 'покормлены ✅' : 'не покормлены') + ' · открой «Животные» 🐔';
    }
    return def.name + ' — ' + def.desc;
  }
  if (tile.cr) {
    const c = CROPS[tile.cr.id];
    if (tile.cr.stage === 3) return c.icon + ' ' + c.name + ' — СОЗРЕЛО! Собери инструментом ✋ (' + actionCost(3) + '⚡)';
    return c.icon + ' ' + c.name + ' — растёт (' + tile.cr.g + '/' + c.days + ')' + (state.weather === 'rain' ? ' · дождь польёт сам 🌧' : tile.wet ? ' 💧' : ' ⚠ нужен полив');
  }
  if (tool === 'hoe') {
    if (tile.t !== 'grass') return 'Пахать можно только на траве';
    if (tile.o) return 'Убери препятствие топором (⚒)';
    if (tile.soil) return 'Уже вспахано';
    return 'Вспахать грядку (' + actionCost(5) + '⚡)';
  }
  if (tool === 'water') {
    if (tile.soil !== 1) return '';
    if (!tile.cr) return 'Сначала посади семена';
    if (state.weather === 'rain') return 'Идёт дождь 🌧 — полив не нужен';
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
      if (k === 'cactus' || k === 'palm') return 'Срубить ' + (k === 'cactus' ? 'кактус' : 'пальму') + ' (' + actionCost(5) + '⚡)';
      if (k === 'bones') return 'Кости. Просто кликни ✋, чтобы убрать';
      return 'Это трогать нельзя';
    }
    if (tile.cr) return 'Убрать растение (' + actionCost(2) + '⚡)';
  }
  if (tile.soil) return 'Вспаханная грядка';
  return '';
}

// ---------- Рыбалка: разрешаем океан, но улов там дороже ----------
function actFish(x, y, tile) {
  if (!tile || (tile.t !== 'water' && tile.t !== 'ocean')) { toast('Рыбачить можно только в реке или океане 🎣', 'warn'); return; }
  const cost = Math.max(1, 4 - (state.upgrades.fishing || 0));
  if (!spendEnergy(cost)) return;
  const f = rollFish(x, y);
  addGood(f, 1);
  state.stats.fished++;
  gainXp(FISH[f].xp);
  const c = tileCenter(x, y);
  floatText(c.x, c.y - 18, '+1 ' + FISH[f].icon + ' ' + FISH[f].name, (f === 'sturgeon' || f === 'trout') ? '#ffe27a' : '#bfeaff');
}

// Полив: в дождь грядки поливаются сами, энергия и лейка не тратятся
function actWater(x, y, tile) {
  if (!owned(x, y)) return;
  if (!tile || tile.soil !== 1 || !tile.cr) return;
  if (state.weather === 'rain') {
    toast('🌧 Идёт дождь — поливать не нужно, грядки польются сами', 'good');
    return;
  }
  if (tile.wet) { toast('Уже полито 💧'); return; }
  const cost = actionCost(3);
  if (!spendEnergy(cost)) return;
  tile.wet = true; state.stats.watered++;
  const c = tileCenter(x, y); floatText(c.x, c.y - 14, '💧', '#9fd3ff');
}

// Клик по объектам-препятствиям (кости/цветы) — убираем рукой
function actHand(x, y, tile) {
  if (tile.cr && tile.cr.stage === 3) {
    const id = tile.cr.id;
    if (!spendEnergy(actionCost(3))) return;
    const bonus = Math.random() < 0.18 ? 1 : 0;
    const qty = 1 + bonus;
    addGood(id, qty);
    if (id === 'wheat') { addGood('straw', 1); floatText(tileCenter(x, y).x + 12, tileCenter(x, y).y - 30, '+1 🌾 Солома', '#f0d890'); }
    gainXp(CROPS[id].xp);
    state.stats.harvested++;
    tile.cr = null;
    const c = tileCenter(x, y);
    floatText(c.x, c.y - 20, '+' + qty + ' ' + CROPS[id].icon, '#ffe27a');
  } else if (tile.cr) {
    const c = tileCenter(x, y);
    floatText(c.x, c.y - 18, 'Ещё не выросло', '#ffffff');
  } else if (tile.o && (tile.o.k === 'flowers' || tile.o.k === 'bush' || tile.o.k === 'bones' || tile.o.k === 'cactus')) {
    if (!spendEnergy(actionCost(2))) return;
    if (tile.o.k === 'cactus') { state.wood += 1; floatText(tileCenter(x, y).x, tileCenter(x, y).y - 16, '+1 🌳', '#f0c88a'); }
    tile.o = null; gainXp(2);
  }
}
