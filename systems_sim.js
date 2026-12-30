// ===== Системы: дикий лес, бой, транспорт, рабочие, животные, заводы, сон =====

// ======================= ДИКИЙ ЛЕС И ОХОТА =======================
function expWildById(id) { return state.wilds.find(w => w.id === id); }

function expPlaceWild(type, x, y) {
  const def = WILDS[type];
  const w = {
    id: state.nextWildId++, type, x, y, hp: def.hp, maxHp: def.hp,
    dir: Math.random() * Math.PI * 2, wanderT: rnd(1, 3), attackT: 0, chaseT: 0, moving: false, stay: false, target: false
  };
  state.wilds.push(w);
  return w;
}

function expFindWildSpawn(type) {
  const def = WILDS[type];
  let x0, x1, y0, y1;
  if (type === 'fox') { x0 = 6; x1 = 46; y0 = 8; y1 = 56; }
  else if (type === 'wolf') { x0 = 4; x1 = 44; y0 = 4; y1 = 48; }
  else if (type === 'bear') { x0 = 2; x1 = 34; y0 = 2; y1 = 26; }
  else if (type === 'goblin') { x0 = 2; x1 = 36; y0 = 2; y1 = 44; }
  else { x0 = 2; x1 = 28; y0 = 2; y1 = 24; }
  const rxLimit = y => riverX(y) - 4;
  for (let t = 0; t < 120; t++) {
    const x = ri(x0, x1), y = ri(y0, y1);
    if (x > rxLimit(y)) continue;
    if (x >= 15 && x <= 32 && y >= 15 && y <= 32) continue; // не спавним у самой усадьбы
    if (!expWalkable(x, y, 'wild')) continue;
    if (Math.hypot(x - 22, y - 23) < 9) continue;
    if (state.wilds.some(w => w.hp > 0 && Math.hypot(w.x - x, w.y - y) < 2.5)) continue;
    return { x, y };
  }
  return null;
}

function expSpawnWilds(initial) {
  // «Свежий» старт — только когда диких зверей ещё нет вообще (не при каждой загрузке сохранения)
  const fresh = !!initial && state.wilds.filter(w => w.hp > 0).length === 0;
  // Гарантированные ближние звери для знакомства с охотой (ставятся до добора до лимита)
  if (fresh) {
    const forced = [['fox', 13, 21], ['fox', 11, 27], ['wolf', 8, 15], ['goblin', 6, 38], ['orc', 10, 8], ['bear', 14, 6]];
    for (const [type, cx, cy] of forced) {
      let placed = false;
      for (let r = 0; r < 7 && !placed; r++) for (let dy = -r; dy <= r && !placed; dy++) for (let dx = -r; dx <= r && !placed; dx++) {
        const x = cx + dx, y = cy + dy;
        if (x < 1 || y < 1 || x >= MAP_SIZE || y >= MAP_SIZE) continue;
        if (x >= 15 && x <= 32 && y >= 15 && y <= 32) continue;
        if (!expWalkable(x, y, 'wild')) continue;
        if (state.wilds.some(w => w.hp > 0 && Math.hypot(w.x - x, w.y - y) < 1.5)) continue;
        expPlaceWild(type, x, y); placed = true;
      }
    }
  }
  const caps = {};
  for (const k in WILDS) caps[k] = WILDS[k].max + (fresh || initial ? 0 : Math.min(2, Math.floor(state.day / 12)));
  for (const k in WILDS) {
    let have = state.wilds.filter(w => w.hp > 0 && w.type === k).length;
    const want = caps[k];
    let tries = 0;
    while (have < want && tries++ < 40) {
      const p = expFindWildSpawn(k);
      if (!p) break;
      expPlaceWild(k, p.x, p.y); have++;
    }
  }
}

function expClickHunt(x, y) {
  let best = null, bd = 2.2;
  for (const w of state.wilds) {
    if (w.hp <= 0) continue;
    const d = Math.hypot(w.x - x, w.y - y);
    if (d < bd) { bd = d; best = w; }
  }
  if (!best) { toast('Рядом нет дичи. Ищи лис, волков, медведей и орков в диком лесу на западе и севере', 'warn'); return; }
  expFocusWild = best.id;
  expPathTimer = 0;
  toast('🏹 Цель: ' + WILDS[best.type].name + ' (' + Math.ceil(best.hp) + '❤). Оружие: ' + WEAPONS[state.weapon].name);
}

function expKillWild(w) {
  const def = WILDS[w.type];
  const drops = [];
  for (const g in def.drops) {
    const r = def.drops[g], q = ri(r[0], r[1]);
    if (q > 0) { addGood(g, q); drops.push(q + ' ' + GOODS[g].icon); }
  }
  let gold = ri(def.gold[0], def.gold[1]);
  if (gold > 0) { addGold(gold); drops.push('+' + gold + ' 🪙'); }
  if ((w.type === 'orc' || w.type === 'goblin') && Math.random() < (w.type === 'orc' ? 0.35 : 0.14)) {
    addGood('weapons', 1); drops.push('1 ⚔️');
  }
  state.stats.hunted++;
  gainXp(def.xp);
  const c = { x: (w.x - w.y) * 16, y: (w.x + w.y) * 8 };
  floatText(c.x, c.y - 26, '☠ ' + def.name + ': ' + drops.join(' ') + (drops.length ? '' : 'без добычи'), '#ffe27a');
  toast('🏹 Добыт ' + def.name + '! ' + (drops.length ? drops.join(', ') : ''), 'good');
  w.hp = 0;
  if (expFocusWild === w.id) expFocusWild = null;
}

function expMoveWild(w, dx, dy, dist, dt, speed) {
  if (dist < 1e-4) return;
  const nx = w.x + dx / dist * speed * dt, ny = w.y + dy / dist * speed * dt;
  const r = 0.3;
  if (!expCircleBlocked(nx, w.y, r, 'wild')) w.x = nx; else if (!expCircleBlocked(w.x, w.y + (dy > 0 ? r : -r) * 0.01, r, 'wild')) { /* прижался к стене */ }
  if (!expCircleBlocked(w.x, ny, r, 'wild')) w.y = ny;
  w.moving = true;
}

function expUpdateWilds(dt, now) {
  const f = state.farmer;
  const driving = !!expDrivingId;
  for (const w of state.wilds) {
    if (w.hp <= 0) continue;
    const def = WILDS[w.type];
    const dx = f.x - w.x, dy = f.y - w.y;
    const dist = Math.hypot(dx, dy);
    w.moving = false;
    if (dist > 30) continue;
    if (def.aggro > 0 && !driving && dist < def.aggro && w.type !== 'fox') {
      // погоня и атака
      w.chaseT += dt;
      if (dist > 0.92) {
        expMoveWild(w, dx, dy, dist, dt, def.speed);
        // обход препятствия: пробуем перпендикуляр
        if (!w.moving) {}
      }
      w.stay = false;
      w.attackT -= dt;
      if (dist < 1.05 && w.attackT <= 0) {
        w.attackT = w.type === 'bear' ? 1.6 : w.type === 'orc' ? 1.35 : 1.15;
        const dmg = Math.max(1, Math.round(def.dmg * rnd(0.8, 1.2)));
        state.hp = Math.max(0, state.hp - dmg);
        expHurt = 0.35;
        const c = { x: (f.x - f.y) * 16, y: (f.x + f.y) * 8 };
        floatText(c.x, c.y - 30, '−' + dmg + ' ❤', '#ff8a75');
        if (state.hp <= 0) expPlayerDown();
      }
      if (w.chaseT > 9 && dist > 6) w.chaseT = 0;
    } else if (w.type === 'fox' && dist < 3.2 && !driving) {
      // лиса убегает от фермера
      expMoveWild(w, -dx, -dy, dist, dt, def.speed * 1.25);
    } else {
      w.chaseT = 0;
      w.wanderT -= dt;
      if (w.wanderT <= 0) {
        w.wanderT = rnd(1.4, 4.5);
        w.stay = Math.random() >= 0.55;
        if (!w.stay) w.dir += rnd(-1.6, 1.6);
      }
      if (!w.stay) expMoveWild(w, Math.cos(w.dir), Math.sin(w.dir), 1, dt, def.speed * 0.32);
    }
  }
  // убираем мёртвых
  if (state.wilds.some(w => w.hp <= 0)) state.wilds = state.wilds.filter(w => w.hp > 0);

  // Автоатака фермера
  if (!driving) {
    const wp = WEAPONS[state.weapon];
    const tool = state.tool || 'hand';
    if (wp && (tool === 'hunt' || expFocusWild != null)) {
      let target = null, bd = wp.range;
      for (const w of state.wilds) {
        if (w.hp <= 0) continue;
        const d = Math.hypot(w.x - f.x, w.y - f.y);
        if (d <= bd) { bd = d; target = w; }
      }
      if (target && now - expLastAttack >= wp.cd * 1000) {
        expLastAttack = now;
        const dmg = Math.max(1, Math.round(wp.dmg * (1 + (state.level - 1) * 0.05) * rnd(0.85, 1.15)));
        target.hp -= dmg;
        target.chaseT = 0;
        const c1 = { x: (f.x - f.y) * 16, y: (f.x + f.y) * 8 - 16 };
        const c2 = { x: (target.x - target.y) * 16, y: (target.x + target.y) * 8 - 12 };
        if (wp.range > 1.9) expShotFx.push({ x1: c1.x, y1: c1.y, x2: c2.x, y2: c2.y, t: 0, color: state.weapon === 'musket' ? '#ffd27a' : '#f4f0dc' });
        floatText(c2.x, c2.y - 10, '−' + dmg, '#ffdd66');
        if (target.hp <= 0) expKillWild(target);
      }
    }
  }
}

function expPlayerDown() {
  const lost = Math.floor(state.gold * 0.08);
  state.gold = Math.max(0, state.gold - lost);
  state.hp = state.maxHp;
  expFocusWild = null; expPending = null; expPath = []; expPathI = 0;
  if (expDrivingId) { expDrivingId = null; }
  state.farmer.x = 22; state.farmer.y = 23; state.farmer.moving = false;
  toast('💀 Фермер без сознания! Очнулся дома. Потеряно ' + lost + ' 🪙. Купи оружие получше и зелья не помешают', 'warn');
}

// ======================= ТРАНСПОРТ =======================
const EXP_VEHICLE_LEVEL = { pickup: 1, tractor: 2, boat: 5, truck: 4, combine: 4, excavator: 6 };

function expVehicleById(id) { return state.vehicles.find(v => v.id === id); }
function expDrivenVehicle() { return expDrivingId ? expVehicleById(expDrivingId) : null; }

function expFindVehicleSpot(type, cx, cy) {
  if (type === 'boat') {
    // ищем океанскую клетку у берега, ближайшую к ферме (по прямой)
    let best = null, bd = 1e9;
    for (let y = 10; y < MAP_SIZE - 4; y++) for (let x = 140; x < MAP_SIZE - 1; x++) {
      const t = tileAt(x, y);
      if (!t || t.t !== 'ocean') continue;
      const shore = tileAt(x - 1, y);
      if (!shore || shore.t === 'ocean' || shore.t === 'water') continue;
      // соседняя суша должна быть проходима
      let land = null;
      for (const [dx, dy] of [[-1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1]]) {
        const lx = x + dx, ly = y + dy;
        if (expWalkable(lx, ly, 'farmer')) { land = { x: lx, y: ly }; break; }
      }
      if (!land) continue;
      const d = Math.abs(y - 34) + Math.abs(x - 145) * 1.5;
      if (d < bd) { bd = d; best = { x, y }; }
    }
    return best || { x: 145, y: 34 };
  }
  for (let r = 0; r < 14; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = cx + dx, y = cy + dy;
      if (!expWalkable(x, y, 'vehicle:' + type)) continue;
      if (state.vehicles.some(v => Math.hypot(v.x - x, v.y - y) < 1.2)) continue;
      return { x, y };
    }
  }
  return null;
}

function expBuyVehicle(type) {
  const def = VEHICLES[type];
  const needLvl = EXP_VEHICLE_LEVEL[type] || 1;
  if (state.level < needLvl) { toast(def.name + ' откроется на ' + needLvl + ' уровне', 'warn'); return; }
  if (type !== 'pickup' && state.vehicles.some(v => v.type === type)) { toast('Такая техника уже есть в гараже'); return; }
  if (state.gold < def.price) { toast('Не хватает ' + (def.price - state.gold) + ' 🪙', 'warn'); return; }
  const spot = expFindVehicleSpot(type, 25, 29);
  if (!spot) { toast('Нет свободного места для парковки', 'warn'); return; }
  state.gold -= def.price;
  const v = { id: 'v' + (state.nextVehicleId++), type, x: spot.x, y: spot.y, cargo: {}, dir: 0 };
  state.vehicles.push(v);
  gainXp(15);
  toast('🚗 Куплено: ' + def.icon + ' ' + def.name + (type === 'boat' ? ' (пришвартован у океанского берега)' : ' (стоит у фермы)'), 'good');
  if (modalName) renderModal();
  updateHUD(); checkQuests();
}

function expBuyAttachment(k) {
  const a = ATTACHMENTS[k];
  if (state.attachments[k]) { toast('Уже куплено'); return; }
  if (state.gold < a.price) { toast('Не хватает ' + (a.price - state.gold) + ' 🪙', 'warn'); return; }
  state.gold -= a.price; state.attachments[k] = true;
  if (state.attachments.active === 'none') state.attachments.active = k;
  toast(a.icon + ' ' + a.name + ' куплен! Надевается на трактор', 'good');
  if (modalName) renderModal(); updateHUD();
}

function expSetAttachment(k) {
  if (k !== 'none' && !state.attachments[k]) return;
  state.attachments.active = k;
  if (modalName) renderModal();
}

function expEnterVehicle(id) {
  const v = expVehicleById(id);
  if (!v) return;
  const f = state.farmer;
  if (Math.hypot(v.x - f.x, v.y - f.y) > 3.4) {
    toast('Машина далеко. Подойди ближе (или нажми «Прибыть к катеру» для катера)', 'warn'); return;
  }
  expDrivingId = id; f.moving = false; expPath = []; expPathI = 0; expPending = null; expFocusWild = null;
  closeModal();
  toast('🚗 Ты за рулём: ' + VEHICLES[v.type].name + '. WASD — движение, E — выйти' + (v.type === 'excavator' ? ', F — копать' : ''));
}

function expGoToBoat() {
  const boat = state.vehicles.find(v => v.type === 'boat');
  if (!boat) { toast('Сначала купи катер', 'warn'); return; }
  if (expDrivingId) return;
  let land = null;
  for (let r = 1; r <= 4 && !land; r++) for (let dy = -r; dy <= r && !land; dy++) for (let dx = -r; dx <= r && !land; dx++) {
    if (Math.abs(dx) + Math.abs(dy) !== r) continue;
    const x = Math.floor(boat.x) + dx, y = Math.floor(boat.y) + dy;
    if (expWalkable(x, y, 'farmer')) land = { x, y };
  }
  if (!land) { toast('Катер далеко от берега', 'warn'); return; }
  state.farmer.x = land.x; state.farmer.y = land.y; state.farmer.moving = false;
  expPath = []; expPathI = 0; expPending = null; expFocusWild = null;
  const c = tileCenter(land.x, land.y); cam.x = c.x; cam.y = c.y; clampCam();
  expDrivingId = boat.id;
  closeModal();
  toast('⛵ Ты за штурвалом катера! WASD — плыть, E — выйти у берега');
}

function expExitVehicle() {
  const v = expDrivenVehicle();
  if (!v) { expDrivingId = null; return false; }
  const mode = v.type === 'boat' ? 'farmer' : 'farmer';
  const spot = expNearestWalkableTile(Math.floor(v.x), Math.floor(v.y), mode);
  if (!spot || Math.hypot(spot.x - v.x, spot.y - v.y) > 3.2) {
    toast(v.type === 'boat' ? 'Причаль ближе к берегу, чтобы выйти' : 'Некуда выйти — вокруг препятствия', 'warn');
    return false;
  }
  state.farmer.x = spot.x; state.farmer.y = spot.y; state.farmer.moving = false;
  expDrivingId = null; expPath = []; expPathI = 0;
  toast('Вышел из транспорта');
  return true;
}

function expDrivingSpeed(v) {
  const def = VEHICLES[v.type];
  const t = tileAt(Math.floor(v.x), Math.floor(v.y));
  let k = 1;
  if (v.type !== 'boat' && t) {
    if (t.t === 'asphalt') k = 1.7; else if (t.t === 'road') k = 1.42; else if (t.t === 'sand' || t.t === 'desert') k = 0.82;
    else if (t.t === 'rock' || t.t === 'snow') k = 0.72; else if (t.t === 'bridge') k = 1.1;
  }
  if (v.type === 'tractor' && state.attachments.active === 'trailer' && state.attachments.trailer) k *= 0.9;
  return def.speed * k * (1 + 0.12 * (state.upgrades.engine || 0));
}

function expVehicleCargoCount(v) { let n = 0; for (const k in v.cargo) n += v.cargo[k] || 0; return n; }
function expVehicleCapacity(v) {
  let cap = VEHICLES[v.type].capacity;
  if (v.type === 'tractor' && state.attachments.trailer) cap += 80;
  return cap;
}
function expVehicleAddCargo(v, good, qty) {
  const room = expVehicleCapacity(v) - expVehicleCargoCount(v);
  const add = Math.min(room, qty);
  if (add > 0) v.cargo[good] = (v.cargo[good] || 0) + add;
  return add;
}
function expSellTruckCargo() {
  const truck = state.vehicles.find(v => v.type === 'truck');
  if (!truck) return;
  let total = 0, sold = 0;
  for (const g in truck.cargo) {
    const n = truck.cargo[g] || 0; if (n > 0) { total += n * priceOf(g); sold += n; truck.cargo[g] = 0; }
  }
  if (sold > 0) { addGold(total); toast('🚚 Продано из грузовика: ' + sold + ' мест → +' + total + ' 🪙', 'good'); if (modalName) renderModal(); updateHUD(); }
  else toast('Кузов грузовика пуст', 'warn');
}
function expSellAllVehicleCargo() {
  let total = 0, sold = 0;
  for (const v of state.vehicles) for (const g in v.cargo) {
    const n = v.cargo[g] || 0; if (n > 0) { total += n * priceOf(g); sold += n; v.cargo[g] = 0; }
  }
  if (sold > 0) { addGold(total); toast('Продано груза: ' + sold + ' → +' + total + ' 🪙', 'good'); if (modalName) renderModal(); updateHUD(); }
  else toast('Кузова пусты', 'warn');
}
function expUnloadTruckToBarn() {
  const truck = state.vehicles.find(v => v.type === 'truck');
  if (!truck) return;
  let n = 0;
  for (const g in truck.cargo) { if (truck.cargo[g] > 0) { addGood(g, truck.cargo[g]); n += truck.cargo[g]; truck.cargo[g] = 0; } }
  toast(n ? 'Груз пересыпан в амбар: ' + n + ' мест' : 'Кузов пуст', n ? 'good' : 'warn');
  if (modalName) renderModal();
}

function expTransferCombineToTruck(combine, truck) {
  for (const g in combine.cargo) {
    const n = combine.cargo[g] || 0; if (n <= 0) continue;
    const moved = expVehicleAddCargo(truck, g, n);
    combine.cargo[g] -= moved;
    if (moved > 0) {
      const c = { x: (truck.x - truck.y) * 16, y: (truck.x + truck.y) * 8 - 26 };
      floatText(c.x, c.y, '🚚 +' + moved + ' ' + GOODS[g].icon, '#ffe27a');
    }
  }
}

function expUpdateTruckFollow(dt, now) {
  const combine = state.vehicles.find(v => v.type === 'combine');
  const truck = state.vehicles.find(v => v.type === 'truck');
  if (!combine || !truck || expDrivingId === truck.id) return;
  // цель — позади комбайна (противоположно его движению) или рядом
  let tx = combine.x - 1.25, ty = combine.y - 0.15;
  if (combine.dir === 1) { tx = combine.x - 1.25; ty = combine.y; }
  else if (combine.dir === 2) { tx = combine.x + 1.25; ty = combine.y; }
  else if (combine.dir === 3) { tx = combine.x; ty = combine.y - 1.25; }
  else if (combine.dir === 4) { tx = combine.x; ty = combine.y + 1.25; }
  const dx = tx - truck.x, dy = ty - truck.y;
  const dist = Math.hypot(dx, dy);
  const transferDist = Math.hypot(combine.x - truck.x, combine.y - truck.y);
  if (transferDist < 2.3) expTransferCombineToTruck(combine, truck);
  if (dist < 0.12) { truck.moving = false; return; }
  const speed = VEHICLES.truck.speed * 1.05 * (1 + 0.12 * (state.upgrades.engine || 0));
  if (dist > 28) {
    const spot = expNearestWalkableTile(Math.floor(tx), Math.floor(ty), 'vehicle:truck');
    if (spot) { truck.x = spot.x; truck.y = spot.y; }
    return;
  }
  const step = Math.min(dist, speed * dt);
  const nx = truck.x + dx / dist * step, ny = truck.y + dy / dist * step;
  const mode = 'vehicle:truck';
  if (!expCircleBlocked(nx, truck.y, 0.4, mode, truck.id)) truck.x = nx;
  if (!expCircleBlocked(truck.x, ny, 0.4, mode, truck.id)) truck.y = ny;
  truck.moving = true; truck.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 2) : (dy > 0 ? 4 : 3);
  if (Math.hypot(combine.x - truck.x, combine.y - truck.y) < 2.3) expTransferCombineToTruck(combine, truck);
}

function expVehicleWork(v, tx, ty, now) {
  const t = tileAt(tx, ty);
  if (!t) return;
  const wx = (tx - ty) * 16, wy = (tx + ty) * 8;
  if (v.type === 'tractor') {
    const att = state.attachments.active;
    if (att === 'plow' && state.attachments.plow && owned(tx, ty)) {
      if ((t.t === 'grass' || t.t === 'highland' || t.t === 'desert') && !t.o && !t.b && !t.cr && !t.soil) {
        t.soil = 1; t.wet = false; gainXp(1);
        floatText(wx, wy - 14, '🪓 Вспахано', '#d8f0b8');
      }
    } else if (att === 'seeder' && state.attachments.seeder && owned(tx, ty)) {
      const id = state.seed;
      if (t.soil === 1 && !t.cr && !t.b && (state.seeds[id] || 0) > 0 && state.level >= CROPS[id].lvl) {
        state.seeds[id]--; t.cr = { id, g: 0, stage: 0 }; state.stats.planted++; gainXp(1);
        floatText(wx, wy - 14, '🌱 Посеяно: ' + CROPS[id].name, '#d8f0b8');
      }
    } else if (att === 'trailer' && state.attachments.trailer && owned(tx, ty)) {
      // Прицеп под погрузку: трактор с прицепом сам подбирает созревший урожай в кузов
      if (t.cr && t.cr.stage === 3) {
        if (expVehicleCargoCount(v) >= expVehicleCapacity(v)) {
          if (now - (v.fullMsgT || 0) > 4000) { v.fullMsgT = now; toast('🛒 Прицеп полон — продай груз из гаража или выгрузи в амбар', 'warn'); }
          return;
        }
        const id = t.cr.id; expVehicleAddCargo(v, id, 1);
        if (id === 'wheat' && Math.random() < 0.35) { const ex = expVehicleAddCargo(v, 'straw', 1); if (!ex) addGood('straw', 1); }
        t.cr = null; state.stats.harvested++; gainXp(CROPS[id].xp);
        floatText(wx, wy - 18, '🌾 +1 ' + CROPS[id].name + ' → прицеп', '#ffe27a');
      }
    }
  } else if (v.type === 'combine') {
    if (owned(tx, ty) && t.cr && t.cr.stage === 3) {
      const truck = state.vehicles.find(x => x.type === 'truck');
      if (truck) {
        if (expVehicleCargoCount(v) >= expVehicleCapacity(v)) { v.fullMsgT = (v.fullMsgT || 0); if (now - v.fullMsgT > 4000) { v.fullMsgT = now; toast('🌾 Бункер комбайна полон — грузовик должен подъехать и забрать зерно', 'warn'); } return; }
        const id = t.cr.id; expVehicleAddCargo(v, id, 1); t.cr = null; state.stats.harvested++; gainXp(CROPS[id].xp);
        floatText(wx, wy - 20, '🌾 +1 ' + CROPS[id].name + ' → бункер', '#ffe27a');
        const d = Math.hypot(truck.x - v.x, truck.y - v.y);
        if (d < 2.4) expTransferCombineToTruck(v, truck);
      } else {
        const id = t.cr.id; addGood(id, 1); t.cr = null; state.stats.harvested++;
        if (Math.random() < 0.2 && id === 'wheat') addGood('straw', 1);
        gainXp(CROPS[id].xp);
        floatText(wx, wy - 20, '🌾 +1 ' + CROPS[id].name, '#ffe27a');
      }
    }
  } else if (v.type === 'excavator') {
    if (owned(tx, ty) && t.o && EXP_MINE_OBJ[t.o.k]) {
      if (expVehicleCargoCount(v) >= expVehicleCapacity(v)) { if (now - (v.fullMsgT || 0) > 4000) { v.fullMsgT = now; toast('Ковш экскаватора полон — продай груз из гаража', 'warn'); } return; }
      const o = t.o;
      if (o.k === 'ore') {
        const info = ORES[o.v]; const q = ri(info.min, info.max); const added = expVehicleAddCargo(v, info.good, q);
        if (added < q) { /* остаток в амбар */ addGood(info.good, q - added); }
        state.stats.mined++; if (info.good === 'diamond') state.stats.diamonds += added;
        state.stone += ri(1, 2); gainXp(info.xp);
        floatText(wx, wy - 22, '⛏ +' + q + ' ' + GOODS[info.good].icon + ' → ковш', '#ffe27a');
      } else if (o.k === 'obsidian') {
        const q = ri(2, 3); const added = expVehicleAddCargo(v, 'obsidian', q); if (added < q) addGood('obsidian', q - added);
        state.stats.obsidian += q; state.stats.mined++; gainXp(12);
        floatText(wx, wy - 22, '⬛ +' + q + ' Обсидиан → ковш', '#d8c8ff');
      } else {
        const st = ri(2, 4); state.stone += st; gainXp(3);
        floatText(wx, wy - 18, '⛰ +' + st, '#d8dde6');
      }
      t.o = null;
    }
  }
}

function expUpdateDriving(dt, now) {
  if (!expDrivingId) return;
  const v = expVehicleById(expDrivingId);
  if (!v) { expDrivingId = null; return; }
  const mode = v.type === 'boat' ? 'boat' : 'vehicle:' + v.type;
  let dx = 0, dy = 0;
  if (keys['d'] || keys['arrowright'] || keys['в']) dx += 1;
  if (keys['a'] || keys['arrowleft'] || keys['ф']) dx -= 1;
  if (keys['s'] || keys['arrowdown'] || keys['ы']) dy += 1;
  if (keys['w'] || keys['arrowup'] || keys['ц']) dy -= 1;
  const len = Math.hypot(dx, dy);
  const speed = expDrivingSpeed(v);
  if (len > 0) {
    dx /= len; dy /= len;
    const step = speed * dt;
    const nx = v.x + dx * step, ny = v.y + dy * step;
    const r = v.type === 'boat' ? 0.3 : 0.4;
    let moved = false;
    if (!expCircleBlocked(nx, v.y, r, mode, v.id)) { v.x = nx; moved = true; }
    if (!expCircleBlocked(v.x, ny, r, mode, v.id)) { v.y = ny; moved = true; }
    v.moving = moved;
    v.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 2) : (dy > 0 ? 4 : 3);
    if (!moved) { expStuck += dt; if (expStuck > 1.2) { expStuck = 0; toast(v.type === 'boat' ? '⛵ Мелко или берег — плыви вдоль берега' : 'Дорога перекрыта: вода, забор, дерево или постройка. Объезжай!', 'warn'); } }
    else expStuck = 0;
  } else { v.moving = false; expStuck = 0; }
  state.farmer.x = v.x; state.farmer.y = v.y; state.farmer.moving = false;
  // Работа навесного оборудования на клетке под техникой
  expVehicleWork(v, Math.floor(v.x), Math.floor(v.y), now);
  // Камера следует за машиной
  const wx = (v.x - v.y) * 16, wy = (v.x + v.y) * 8;
  cam.x += (wx - cam.x) * Math.min(1, dt * 6.5);
  cam.y += (wy - cam.y) * Math.min(1, dt * 6.5);
  clampCam();
  // Грузовик сам едет за комбайном
  expUpdateTruckFollow(dt, now);
  if (v.type === 'tractor' && state.attachments.trailer && state.attachments.active === 'trailer') {
    // прицеп визуально следует за трактором (в рендере)
  }
}

function expDriveAction() {
  const v = expDrivenVehicle();
  if (!v) return;
  if (v.type === 'pickup' || v.type === 'truck') {
    const wx = (v.x - v.y) * 16, wy = (v.x + v.y) * 8 - 30;
    floatText(wx, wy, v.type === 'truck' ? '📢 Бип-бип! Груз: ' + expVehicleCargoCount(v) : '📢 Бип-бип!', '#fff3c8');
  } else if (v.type === 'combine') {
    const truck = state.vehicles.find(x => x.type === 'truck');
    if (truck) expTransferCombineToTruck(v, truck);
    const wx = (v.x - v.y) * 16, wy = (v.x + v.y) * 8 - 30;
    floatText(wx, wy, '🌾 В бункере: ' + expVehicleCargoCount(v), '#ffe27a');
  }
}

// ======================= РАБОЧИЕ =======================
function expWorkerMult(w) {
  return (1 + ((w.lvl || 1) - 1) * 0.12 + (w.days || 0) * 0.004) * WORKER_TOOLS[w.tools || 0].mult * (1 + 0.15 * (state.upgrades.workTools || 0));
}
function expHireWorker(role) {
  const def = WORKER_ROLES[role];
  if (state.gold < def.hire) { toast('Не хватает ' + (def.hire - state.gold) + ' 🪙 на наём', 'warn'); return; }
  state.gold -= def.hire;
  const used = new Set(state.workers.map(w => w.name));
  let name = pick(WORKER_NAMES.filter(n => !used.has(n)));
  if (!name) name = pick(WORKER_NAMES) + ' ' + (state.workers.length + 1);
  state.workers.push({ id: 'w' + (state.nextWorkerId++), role, name, lvl: 1, tools: 0, days: 0 });
  state.stats.workersHired = (state.stats.workersHired || 0) + 1;
  gainXp(6);
  toast('🧑‍🌾 Нанят рабочий: ' + def.icon + ' ' + name + ' (' + def.name + '). Зарплата ' + def.wage + ' 🪙/день', 'good');
  if (modalName) renderModal(); updateHUD(); checkQuests();
}
function expTrainCost(w) { return Math.round(160 * Math.pow(1.65, (w.lvl || 1) - 1) * (1 + WORKER_TOOLS[w.tools || 0].mult * 0.3)); }
function expTrainWorker(id) {
  const w = state.workers.find(x => x.id === id); if (!w) return;
  if ((w.lvl || 1) >= 5) { toast('Максимальный навык 5'); return; }
  const c = expTrainCost(w);
  if (state.gold < c) { toast('Не хватает ' + (c - state.gold) + ' 🪙 на обучение', 'warn'); return; }
  state.gold -= c; w.lvl = (w.lvl || 1) + 1;
  toast('🎓 ' + w.name + ': навык ' + w.lvl + ' (скорость работы выросла)', 'good');
  if (modalName) renderModal(); updateHUD();
}
function expToolWorkerCost(w) {
  const next = (w.tools || 0) + 1;
  return next >= WORKER_TOOLS.length ? null : WORKER_TOOLS[next].cost;
}
function expUpgradeWorkerTools(id) {
  const w = state.workers.find(x => x.id === id); if (!w) return;
  const c = expToolWorkerCost(w);
  if (c == null) { toast('У рабочего уже алмазный инструмент'); return; }
  if (state.gold < c) { toast('Не хватает ' + (c - state.gold) + ' 🪙 на инструмент', 'warn'); return; }
  state.gold -= c; w.tools = (w.tools || 0) + 1;
  const t = WORKER_TOOLS[w.tools];
  toast('🧰 ' + w.name + ' получил инструмент: ' + t.name + ' (×' + t.mult.toFixed(2) + ' к работе)', 'good');
  if (modalName) renderModal(); updateHUD();
}
function expFireWorker(id) {
  const i = state.workers.findIndex(x => x.id === id); if (i < 0) return;
  const w = state.workers.splice(i, 1)[0];
  toast(w.name + ' уволен');
  if (modalName) renderModal(); updateHUD();
}
function expFactoryBoost() {
  let b = 0;
  for (const w of state.workers) if (w.role === 'factory') b += 0.3 * expWorkerMult(w);
  return b;
}

// ======================= ЖИВОТНЫЕ =======================
function expAnimalBuilding(x, y) { return state.buildings.find(b => b.x === x && b.y === y && (b.t === 'coop' || b.t === 'barn')); }
const EXP_ANIMAL_MAX = { coop: 8, barn: 4 };
const EXP_ANIMAL_DEF = {
  coop: { title: 'Курятник', animal: 'Куры', one: 'курица', icon: '🐔', buy: 45, oldAge: 6, meat: [1, 2], leather: [0, 1], base: 28, young: 14 },
  barn: { title: 'Коровник', animal: 'Коровы', one: 'корова', icon: '🐄', buy: 180, oldAge: 7, meat: [4, 6], leather: [1, 2], base: 110, young: 55 }
};
function expFeedBuilding(x, y) {
  const b = expAnimalBuilding(x, y); if (!b) return;
  if (!b.animals || !b.animals.length) { toast('В ' + EXP_ANIMAL_DEF[b.t].title.toLowerCase() + 'е нет животных', 'warn'); return; }
  if (b.fed) { toast('Животные уже накормлены — продукты будут утром', 'good'); return; }
  const n = b.animals.length;
  // Выбираем корм: курам — пшеница/солома, коровам — кукуруза/пшеница/солома
  const order = b.t === 'coop' ? ['wheat', 'straw', 'corn'] : ['corn', 'wheat', 'straw'];
  const stock = order.map(g => ({ g, n: state.barn[g] || 0 }));
  let total = 0; for (const s of stock) total += s.n;
  if (total < n) {
    toast('Мало корма! Нужно ' + n + ' ед. (пшеница/кукуруза/солома). Купи в рынке или вырасти', 'warn'); return;
  }
  let need = n; const used = [];
  for (const s of stock) {
    if (need <= 0) break;
    const take = Math.min(need, s.n);
    if (take > 0) { state.barn[s.g] -= take; need -= take; used.push(take + ' ' + GOODS[s.g].icon); }
  }
  b.fed = true; state.stats.fed = (state.stats.fed || 0) + 1;
  toast('🍽 Накормлено: ' + EXP_ANIMAL_DEF[b.t].animal.toLowerCase() + ' (' + used.join(' + ') + '). Утром будет приплод продукции!', 'good');
  if (modalName) renderModal(); updateHUD();
}
function expBuyAnimal(x, y) {
  const b = expAnimalBuilding(x, y); if (!b) return;
  const def = EXP_ANIMAL_DEF[b.t];
  if (b.animals.length >= EXP_ANIMAL_MAX[b.t]) { toast('Помещение заполнено (макс. ' + EXP_ANIMAL_MAX[b.t] + ')'); return; }
  if (state.gold < def.buy) { toast('Не хватает ' + (def.buy - state.gold) + ' 🪙', 'warn'); return; }
  state.gold -= def.buy;
  b.animals.push({ id: 'a' + (state.nextAnimalId++), age: 0, prod: 0 });
  toast('Куплена ' + def.one + ' за ' + def.buy + ' 🪙', 'good');
  if (modalName) renderModal(); updateHUD();
}
function expAnimalSellPrice(b, a) {
  const def = EXP_ANIMAL_DEF[b.t];
  return def.base + (a.age < def.oldAge ? def.young : 0);
}
function expSellAnimal(x, y, idx) {
  const b = expAnimalBuilding(x, y); if (!b || !b.animals[idx]) return;
  const a = b.animals.splice(idx, 1)[0];
  const p = expAnimalSellPrice(b, a);
  addGold(p);
  toast('Продано: ' + EXP_ANIMAL_DEF[b.t].one + ' → +' + p + ' 🪙', 'good');
  if (modalName) renderModal(); updateHUD();
}
function expSlaughterAnimal(x, y, idx) {
  const b = expAnimalBuilding(x, y); if (!b || !b.animals[idx]) return;
  const def = EXP_ANIMAL_DEF[b.t];
  const a = b.animals[idx];
  if (a.age < def.oldAge) { toast('Животное ещё молодое (возраст ' + a.age + '/' + def.oldAge + ' дн.) — пускать на мясо рано', 'warn'); return; }
  b.animals.splice(idx, 1);
  const meat = ri(def.meat[0], def.meat[1]), leather = ri(def.leather[0], def.leather[1]);
  addGood('meat', meat); if (leather > 0) addGood('leather', leather);
  toast('🔪 ' + def.one + ' пущена на мясо: +' + meat + ' 🍖' + (leather ? ' +' + leather + ' 🟫' : ''), 'good');
  gainXp(5);
  if (modalName) renderModal(); updateHUD();
}

// ======================= ОРУЖИЕ И АРМИЯ =======================
const EXP_ARMY_LVL = { militia: 1, soldier: 3, ranger: 5, guardian: 7 };
function expBuyWeapon(id) {
  const def = WEAPONS[id];
  if (state.weaponsOwned[id]) { state.weapon = id; toast('Выбрано оружие: ' + def.icon + ' ' + def.name); if (modalName) renderModal(); updateHUD(); return; }
  if (state.level < def.lvl) { toast('Оружие откроется на ' + def.lvl + ' уровне', 'warn'); return; }
  if (state.gold < def.price) { toast('Не хватает ' + (def.price - state.gold) + ' 🪙', 'warn'); return; }
  state.gold -= def.price; state.weaponsOwned[id] = true; state.weapon = id;
  toast('⚔️ Куплено оружие: ' + def.icon + ' ' + def.name + ' (' + def.dmg + ' урона, дальность ' + def.range + ')', 'good');
  if (modalName) renderModal(); updateHUD();
}
function expSelectWeapon(id) {
  if (!state.weaponsOwned[id]) return;
  state.weapon = id;
  toast('Оружие: ' + WEAPONS[id].icon + ' ' + WEAPONS[id].name);
  if (modalName) renderModal(); updateHUD();
}
function expRecruit(type) {
  const def = ARMY_TYPES[type];
  const needLvl = EXP_ARMY_LVL[type] || 1;
  if (state.level < needLvl) { toast(def.name + ' — нужен ' + needLvl + ' уровень', 'warn'); return; }
  if (state.gold < def.gold) { toast('Не хватает ' + (def.gold - state.gold) + ' 🪙', 'warn'); return; }
  if ((state.barn.weapons || 0) < def.weapons) { toast('Нужно оружие со склада: ' + def.weapons + ' ⚔️ (построй оружейный завод)', 'warn'); return; }
  state.gold -= def.gold;
  if (def.weapons > 0) state.barn.weapons = Math.max(0, (state.barn.weapons || 0) - def.weapons);
  state.army[type] = (state.army[type] || 0) + 1;
  state.stats.recruited = (state.stats.recruited || 0) + 1;
  gainXp(8);
  toast('🛡️ В армию принят: ' + def.icon + ' ' + def.name + ' (+' + def.power + ' к защите)', 'good');
  if (modalName) renderModal(); updateHUD(); checkQuests();
}
function expDisband(type) {
  if (!(state.army[type] > 0)) return;
  state.army[type]--;
  const refund = Math.floor(ARMY_TYPES[type].gold * 0.4);
  addGold(refund);
  toast(ARMY_TYPES[type].name + ' уволен, возвращено ' + refund + ' 🪙');
  if (modalName) renderModal(); updateHUD();
}

// ======================= БАНК: СТАВКА ОТ СУММЫ =======================
function expBankRate(amount) {
  for (const t of BANK_TIERS) if (amount <= t.upTo) return t.rate;
  return BANK_TIERS[BANK_TIERS.length - 1].rate;
}

// Вклад: кладём/снимаем только положительные суммы, 0 не должен опустошать вклад
function bankOp(dir) {
  const inp = $('inv-bank');
  const entered = Math.floor(Number(inp && inp.value) || 0);
  if (dir === 'in') {
    if (entered <= 0) { toast('Введите сумму больше нуля', 'warn'); return; }
    const n = Math.min(entered, Math.floor(state.gold));
    if (n <= 0) { toast('Нет свободного золота для вклада', 'warn'); return; }
    state.gold -= n; state.bank += n;
    toast('🏦 На вклад положено ' + n + ' 🪙. Ставка: ' + (expBankRate(state.bank) * 100).toFixed(1).replace('.', ',') + '% в день', 'good');
  } else {
    let n;
    if (dir === 'outAll') n = Math.floor(state.bank);
    else {
      if (entered <= 0) { toast('Введите сумму больше нуля', 'warn'); return; }
      n = Math.min(entered, Math.floor(state.bank));
    }
    if (n <= 0) { toast('Вклад пуст', 'warn'); return; }
    state.bank -= n; state.gold += n;
    toast('Снято со вклада: ' + n + ' 🪙', 'good');
  }
  if (modalName) renderModal();
  updateHUD(); checkQuests();
}

// ======================= НОЧЬ =======================
function sleep() {
  if (dialogOpen) return;
  if (expDrivingId) expExitVehicle();
  state.day++; state.time = 360; warnedLate = false;
  const wasRain = state.weather === 'rain'; // дождь шёл весь прошедший день
  const r = Math.random();
  state.weather = r < 0.5 ? 'sunny' : r < 0.76 ? 'cloud' : 'rain';
  const rain = state.weather === 'rain' || wasRain; // дождливой считается ночь, если дождь шёл днём или льёт новым утром
  const facts = []; // сводка для утренних уведомлений

  // Зоны полива от колодцев и теплиц
  const wetSet = new Set(), boostSet = new Set();
  for (const b of state.buildings) {
    if (b.t === 'well') { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) wetSet.add((b.x + dx) + ',' + (b.y + dy)); }
    if (b.t === 'greenhouse') { for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const k = (b.x + dx) + ',' + (b.y + dy); wetSet.add(k); boostSet.add(k); } }
  }

  // --- Рабочие: ночные работы и зарплата ---
  const workerSummary = { wood: 0, harvest: 0, water: 0, stone: 0, ore: {}, wages: 0, quit: [] };
  let workerWatered = 0;
  const ownedTiles = [];
  for (const key of state.parcels) {
    const [px, py] = key.split(',').map(Number);
    for (let yy = 0; yy < PARCEL; yy++) for (let xx = 0; xx < PARCEL; xx++) {
      const x = px * PARCEL + xx, y = py * PARCEL + yy;
      if (x < MAP_SIZE && y < MAP_SIZE) ownedTiles.push([x, y]);
    }
  }
  for (const w of state.workers) {
    const mult = expWorkerMult(w);
    if (w.role === 'farmer') {
      // полив растущих грядок
      let waterLeft = Math.round(5 * mult);
      for (const [x, y] of ownedTiles) {
        if (waterLeft <= 0) break;
        const t = tileAt(x, y);
        if (t.cr && t.cr.stage < 3 && !t.wet) { t.wet = true; waterLeft--; workerWatered++; }
      }
    }
  }
  // (полив дождь/колодцы/теплицы/ночной полив учитываются ниже при росте)

  // --- Рост растений ---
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
  if (workerWatered) facts.push('рабочие полили ' + workerWatered + ' грядок');

  // --- Рабочие: остальные профессии ---
  for (const w of state.workers) {
    const mult = expWorkerMult(w);
    if (w.role === 'lumberjack') {
      let left = Math.round(2 * mult);
      for (const [x, y] of ownedTiles) {
        if (left <= 0) break;
        const t = tileAt(x, y);
        if (t.o && (t.o.k === 'tree' || t.o.k === 'pine')) { const q = ri(3, 5); state.wood += q; workerSummary.wood += q; t.o = null; left--; state.stats.woodcutter = (state.stats.woodcutter || 0) + 1; }
      }
    } else if (w.role === 'farmer') {
      let left = Math.round(3 * mult);
      for (const [x, y] of ownedTiles) {
        if (left <= 0) break;
        const t = tileAt(x, y);
        if (t.cr && t.cr.stage === 3) {
          const id = t.cr.id; addGood(id, 1); if (id === 'wheat') addGood('straw', 1);
          t.cr = null; left--; workerSummary.harvest++; state.stats.harvested++; gainXp(CROPS[id].xp);
        }
      }
    } else if (w.role === 'miner') {
      let left = Math.round(2 * mult);
      for (const [x, y] of ownedTiles) {
        if (left <= 0) break;
        const t = tileAt(x, y);
        if (!t.o) continue;
        if (t.o.k === 'ore') {
          const info = ORES[t.o.v], q = ri(info.min, info.max);
          addGood(info.good, q); workerSummary.ore[info.good] = (workerSummary.ore[info.good] || 0) + q;
          if (info.good === 'diamond') state.stats.diamonds += q;
          state.stats.mined++; t.o = null; left--;
        } else if (t.o.k === 'obsidian') {
          const q = ri(2, 3); addGood('obsidian', q); workerSummary.ore.obsidian = (workerSummary.ore.obsidian || 0) + q;
          state.stats.obsidian += q; state.stats.mined++; t.o = null; left--;
        } else if (t.o.k === 'rock') {
          const q = ri(2, 4); state.stone += q; workerSummary.stone += q; t.o = null; left--;
        }
      }
    }
    // зарплата и опыт
    w.days = (w.days || 0) + 1;
    if (w.days % 5 === 0 && (w.lvl || 1) < 5) { w.lvl = (w.lvl || 1) + 1; facts.push(w.name + ' повысил навык до ' + w.lvl); }
  }

  // --- Автосборщик (улучшение) ---
  let autoHarv = 0;
  if (state.upgrades.harvester > 0) {
    for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) {
      const t = state.map[y * MAP_SIZE + x];
      if (t.cr && t.cr.stage === 3) {
        const id = t.cr.id; addGood(id, 1); if (id === 'wheat') addGood('straw', 1);
        t.cr = null; autoHarv++; state.stats.harvested++; gainXp(CROPS[id].xp);
      }
    }
  }

  // --- Машины-улучшения: лесоповал и буровая ---
  let machineWood = 0;
  const cutLimit = [0, 6, 10, 14][state.upgrades.chainsaw || 0] || 0;
  if (cutLimit > 0) {
    let cut = 0;
    for (let y = 0; y < MAP_SIZE && cut < cutLimit; y++) for (let x = 0; x < MAP_SIZE && cut < cutLimit; x++) {
      if (!owned(x, y)) continue;
      const t = state.map[y * MAP_SIZE + x];
      if (t.o && (t.o.k === 'tree' || t.o.k === 'pine')) { const wq = ri(3, 5); state.wood += wq; machineWood += wq; t.o = null; cut++; }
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

  // --- Производство построек, животные, заводы ---
  const prodSummary = {};
  const addProd = (g, q) => { if (q > 0) prodSummary[g] = (prodSummary[g] || 0) + q; };
  const fBoost = expFactoryBoost();
  let animalProducts = 0;
  for (const b of state.buildings) {
    const def = BUILDINGS[b.t];
    if (b.t === 'coop' || b.t === 'barn') {
      const list = b.animals || [];
      const adef = EXP_ANIMAL_DEF[b.t];
      let produced = 0;
      for (const a of list) {
        const wasOld = a.age >= adef.oldAge;
        a.age = (a.age || 0) + 1;
        if (b.fed && (!wasOld || Math.random() < 0.5)) produced++;
      }
      if (b.fed && produced > 0) {
        const good = b.t === 'coop' ? 'egg' : 'milk';
        addGood(good, produced); addProd(good, produced); animalProducts += produced;
      }
      b.fed = false; // корм съеден; кормить заново
      continue;
    }
    if (b.t === 'pond' || b.t === 'mine' || b.t === 'apiary') {
      if (b.t === 'pond') {
        const n = 2 + (Math.random() < 0.4 ? 1 : 0);
        for (let i = 0; i < n; i++) { const f = rollPondFish(); addGood(f, 1); addProd(f, 1); }
      } else if (b.t === 'mine') {
        const depth = state.upgrades.mining || 0;
        const rolls = 2 + depth;
        for (let i = 0; i < rolls; i++) {
          const g = rollMineOre(depth), q = g === 'diamond' ? 1 : ri(2, 3 + depth);
          addGood(g, q); addProd(g, q);
          if (g === 'diamond') state.stats.diamonds += q;
          state.stats.mined++;
        }
      } else { addGood('honey', def.qty); addProd('honey', def.qty); }
    } else if (b.t === 'factory') {
      const rounds = 12 + Math.round(12 * fBoost);
      for (let round = 0; round < rounds; round++) {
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
    } else if (b.t === 'sawmill') {
      const batches = Math.min(3 + Math.floor(2 + 3 * fBoost), Math.floor(state.wood / 4));
      if (batches > 0) { state.wood -= batches * 4; addGood('planks', batches * 2); addProd('planks', batches * 2); }
    } else if (b.t === 'cannery') {
      const batches = 3 + Math.floor(3 * fBoost);
      let made = 0;
      for (let i = 0; i < batches * 2 && made < batches; i++) {
        if ((state.barn.meat || 0) >= 2) { state.barn.meat -= 2; addGood('stew', 1); addProd('stew', 1); made++; }
        else if ((state.barn.milk || 0) >= 2) { state.barn.milk -= 2; addGood('cheese', 1); addProd('cheese', 1); made++; }
        else break;
      }
    } else if (b.t === 'weaponsplant') {
      const batches = 1 + Math.floor(1 + 3 * fBoost);
      let made = 0;
      for (let i = 0; i < batches; i++) {
        if ((state.barn.steel || 0) >= 1 && state.wood >= 2) { state.barn.steel -= 1; state.wood -= 2; addGood('weapons', 1); addProd('weapons', 1); made++; }
        else if ((state.barn.ironBar || 0) >= 2 && (state.barn.coal || 0) >= 1) { state.barn.ironBar -= 2; state.barn.coal -= 1; addGood('weapons', 1); addProd('weapons', 1); made++; }
        else break;
      }
      if (made) facts.push('оружейный завод выковал ' + made + ' ⚔️');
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

  // --- Зарплаты: охрана и рабочие ---
  let salary = 0;
  if (state.upgrades.guard > 0) {
    salary = state.upgrades.guard * 40;
    const paid = Math.min(salary, Math.max(0, Math.floor(state.gold))); state.gold -= paid;
    if (paid < salary) toast('Сторожам не хватило зарплаты (' + salary + ' 🪙)!', 'warn');
  }
  let wages = 0, unpaid = 0;
  for (const w of state.workers) wages += WORKER_ROLES[w.role].wage + ((w.lvl || 1) - 1) * 10;
  if (wages > 0) {
    const paid = Math.min(wages, Math.max(0, Math.floor(state.gold)));
    state.gold -= paid; unpaid = wages - paid;
    if (unpaid > 0) {
      toast('Рабочим не хватило ' + unpaid + ' 🪙 зарплаты! Кто-то может уволиться', 'warn');
      const quitters = state.workers.filter(() => Math.random() < 0.35);
      for (const q of quitters) toast(q.name + ' уволился из-за невыплаты зарплаты', 'warn');
      state.workers = state.workers.filter(w => quitters.indexOf(w) < 0);
    }
  }
  workerSummary.wages = wages;

  // --- Ночной налёт ---
  let raidMsg = null, raidGood = false;
  if (state.day >= 3 && Math.random() < 0.42) {
    state.stats.raids++;
    const strength = Math.round(10 + state.day * 0.55 + rnd(0, 8) + Math.min(20, state.stats.earned / 1500));
    const def = defensePower();
    if (def >= strength) {
      state.stats.defended++; gainXp(6); raidGood = true;
      raidMsg = '🏰 Ночью была попытка налёта (сила ' + strength + '). Твоя защита ' + def + ' (включая армию ' + armyPower() + ') отбила врагов!';
    } else {
      let lostGold = Math.floor(state.gold * 0.15), lostGoods = 0;
      for (const k in state.barn) {
        const n = state.barn[k] || 0;
        if (n > 0) { const steal = Math.min(n, Math.max(1, Math.floor(n * 0.2))); state.barn[k] -= steal; lostGoods += steal; }
      }
      state.gold -= lostGold;
      let extra = '';
      const coops = state.buildings.filter(b => b.t === 'coop' && b.animals && b.animals.length);
      if (coops.length) {
        const stolen = ri(1, 2); let st = 0;
        for (const cb of coops) { while (st < stolen && cb.animals.length) { cb.animals.pop(); st++; } }
        if (st) extra = ' Лисы утащили кур: ' + st + ' 🐔';
      }
      raidMsg = '🦊 Налёт! Сила врагов ' + strength + ', твоя защита ' + def + '. Украдено ' + lostGold + ' 🪙 и ' + lostGoods + ' продуктов.' + extra;
    }
  }

  // --- Вулкан ---
  let erupted = false;
  if (state.day >= state.nextErupt && Math.random() < 0.45) {
    erupted = true; state.nextErupt = state.day + ri(5, 10);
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

  // --- Инвестиции: банк (ставка растёт с суммой) и акции ---
  let dividends = 0;
  for (const k in state.stocks) {
    const st = state.stocks[k], def = STOCKS[k]; if (!def) continue;
    if (st.sh > 0) dividends += Math.floor(st.sh * st.price * def.div);
    const vol = k === 'export' ? 0.14 : k === 'arms' ? 0.11 : k === 'agro' ? 0.1 : k === 'forest' ? 0.075 : 0.06;
    st.price = Math.round(clamp(st.price * (1 + rnd(-vol, vol)), def.base * 0.5, def.base * 2.2));
  }
  if (dividends > 0) addGold(dividends);
  let interest = 0, bankRate = 0;
  if (state.bank > 0) {
    bankRate = expBankRate(state.bank);
    interest = Math.floor(state.bank * bankRate);
    state.bank += interest;
  }

  // --- Рынок, энергия, позиция фермера ---
  rollMarket();
  state.energy = state.maxEnergy;
  if (state.farmer.moving) { state.farmer.x = state.farmer.tx; state.farmer.y = state.farmer.ty; state.farmer.moving = false; }
  // страховка: фермер не должен остаться в воде/стене после сна
  if (!expWalkable(Math.floor(state.farmer.x), Math.floor(state.farmer.y), 'farmer') && !expDrivingId) {
    const sp = expNearestWalkableTile(Math.floor(state.farmer.x), Math.floor(state.farmer.y), 'farmer');
    if (sp) { state.farmer.x = sp.x; state.farmer.y = sp.y; }
  }
  expPath = []; expPathI = 0; expPending = null; expFocusWild = null; expStuck = 0;
  state.hp = Math.min(state.maxHp, state.hp + 25); // утренний отдых восстанавливает здоровье

  // --- Дикие звери: пополнение популяции ---
  expSpawnWilds(false);

  // --- Уведомления ---
  let msg = '☀️ День ' + state.day + '. ' + WEATHER[state.weather].icon + ' ' + WEATHER[state.weather].name;
  if (state.weather === 'rain') msg += ' — дождь польёт все грядки, лейка не нужна!';
  else if (wasRain) msg += ' — ночью прошёл дождь, грядки политы.';
  if (matured) msg += ' Созрело растений: ' + matured;
  if (autoHarv) msg += ' Сборщик собрал: ' + autoHarv;
  toast(msg);
  const parts = [];
  if (dividends) parts.push('дивиденды +' + dividends + ' 🪙');
  if (interest) parts.push('вклад +' + interest + ' 🪙 (' + Math.round(bankRate * 1000) / 10 + '%)');
  if (salary) parts.push('охране −' + salary + ' 🪙');
  if (wages) parts.push('рабочим −' + wages + ' 🪙');
  if (machineWood) parts.push('машина нарубила ' + machineWood + ' 🌳');
  if (parts.length) toast('Утро: ' + parts.join(', '), 'good');
  const pk = Object.keys(prodSummary);
  if (pk.length) toast('С утра на складе: ' + pk.slice(0, 9).map(k => '+' + prodSummary[k] + ' ' + GOODS[k].icon).join(' ') + (pk.length > 9 ? ' …' : ''), 'good');
  if (workerSummary.wood || workerSummary.harvest || workerSummary.stone || Object.keys(workerSummary.ore).length) {
    const wp = [];
    if (workerSummary.wood) wp.push('+ ' + workerSummary.wood + ' 🌳');
    if (workerSummary.harvest) wp.push('собрано ' + workerSummary.harvest + ' урожая');
    if (workerSummary.stone) wp.push('+' + workerSummary.stone + ' ⛰');
    for (const g in workerSummary.ore) wp.push('+' + workerSummary.ore[g] + ' ' + GOODS[g].icon);
    toast('🧑‍🌾 Бригада за ночь: ' + wp.join(', '), 'good');
  }
  const mk = Object.keys(machineOre);
  if (mk.length) toast('Буровая машина добыла: ' + mk.map(k => '+' + machineOre[k] + ' ' + GOODS[k].icon).join(' '), 'good');
  if (animalProducts) toast('🐔 Животные дали продукции: ' + animalProducts + ' шт. (не забудь покормить снова)', 'good');
  if (facts.length) toast('📋 ' + facts.slice(0, 4).join('; '), 'good');
  if (cooled) toast('🌋 Лава остыла! Обсидиан: ' + cooled + ' жил. Добудь его киркой (⚒) или экскаватором', 'good');
  if (raidMsg) toast(raidMsg, raidGood ? 'good' : 'warn');
  if (state.hot) toast('🔥 Сегодня выгодно продавать: ' + CROPS[state.hot].icon + ' ' + CROPS[state.hot].name + ' (x' + state.prices[state.hot].toFixed(2) + ')');
  checkQuests();
  updateHUD(); saveGame();
}
