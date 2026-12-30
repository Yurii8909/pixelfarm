// ===== Отрисовка мира: биомы, новый мост, глубина, техника, звери, животные =====

const EXP_B_SPRITE = {
  coop: 'coop', well: 'well', apiary: 'apiary', barn: 'barn', mill: 'mill', greenhouse: 'greenhouse', bakery: 'bakery',
  pond: 'pond', mine: 'mine', factory: 'factory', watchtower: 'watchtower', guardhouse: 'guardhouse',
  sawmill: 'sawmill', cannery: 'cannery', weaponsplant: 'weaponsplant'
};
const EXP_B_ANCHOR = {
  coop: [39, 70], well: [23, 36], apiary: [24, 38], barn: [48, 76], mill: [38, 82], greenhouse: [43, 70], bakery: [43, 72],
  pond: [42, 44], mine: [38, 66], factory: [49, 84], watchtower: [27, 94], guardhouse: [39, 70],
  sawmill: [47, 82], cannery: [49, 84], weaponsplant: [52, 86]
};
const EXP_B_SHADOW = {
  coop: [22, 8], barn: [30, 11], mill: [20, 9], greenhouse: [24, 9], bakery: [22, 9], factory: [30, 11],
  watchtower: [14, 6], guardhouse: [21, 8], pond: [0, 0], well: [0, 0], apiary: [0, 0], mine: [22, 8],
  sawmill: [24, 9], cannery: [26, 9], weaponsplant: [28, 10]
};
const EXP_WORKER_COLORS = {
  lumberjack: '#7a4c2b', farmer: '#6f9a3e', miner: '#5d626b', builder: '#c27a35', factory: '#7b8fa8'
};

function expDrawWorldWorker(wx, wy, body, hat, i) {
  const bob = Math.round(Math.sin(performance.now() * 0.004 + i * 1.7) * 0.7);
  ellPx(ctx, wx, wy + 1, 5, 2.2, 'rgba(20,30,15,0.3)');
  ctx.fillStyle = '#3a2c20'; ctx.fillRect(Math.round(wx) - 3, Math.round(wy) - 5 + bob, 2, 6); ctx.fillRect(Math.round(wx) + 1, Math.round(wy) - 5 + bob, 2, 6);
  ctx.fillStyle = body; ctx.fillRect(Math.round(wx) - 4, Math.round(wy) - 14 + bob, 8, 10);
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(Math.round(wx) - 4, Math.round(wy) - 14 + bob, 2, 8);
  ctx.fillStyle = '#e8b98a'; ctx.fillRect(Math.round(wx) - 3, Math.round(wy) - 20 + bob, 6, 6);
  ctx.fillStyle = hat; ctx.fillRect(Math.round(wx) - 4, Math.round(wy) - 22 + bob, 8, 3); ctx.fillRect(Math.round(wx) - 2, Math.round(wy) - 24 + bob, 4, 2);
  ctx.fillStyle = '#1f1a14'; ctx.fillRect(Math.round(wx) - 2, Math.round(wy) - 18 + bob, 1, 1); ctx.fillRect(Math.round(wx) + 1, Math.round(wy) - 18 + bob, 1, 1);
}
function expDrawSoldier(wx, wy, i, elite) {
  const bob = Math.round(Math.sin(performance.now() * 0.003 + i * 2.1) * 0.6);
  ellPx(ctx, wx, wy + 1, 5, 2.2, 'rgba(20,30,15,0.3)');
  ctx.fillStyle = '#2f3a2a'; ctx.fillRect(Math.round(wx) - 3, Math.round(wy) - 5 + bob, 2, 6); ctx.fillRect(Math.round(wx) + 1, Math.round(wy) - 5 + bob, 2, 6);
  ctx.fillStyle = elite ? '#7a3b2c' : '#3f6b4a'; ctx.fillRect(Math.round(wx) - 4, Math.round(wy) - 14 + bob, 8, 10);
  ctx.fillStyle = '#c9a25e'; ctx.fillRect(Math.round(wx) - 4, Math.round(wy) - 10 + bob, 8, 1);
  ctx.fillStyle = '#e8b98a'; ctx.fillRect(Math.round(wx) - 3, Math.round(wy) - 20 + bob, 6, 6);
  ctx.fillStyle = '#9aa2ae'; ctx.fillRect(Math.round(wx) - 4, Math.round(wy) - 23 + bob, 8, 4); ctx.fillStyle = '#d9dce2'; ctx.fillRect(Math.round(wx) - 1, Math.round(wy) - 25 + bob, 2, 3);
  // копьё
  ctx.fillStyle = '#7a4c2b'; ctx.fillRect(Math.round(wx) + 5, Math.round(wy) - 26 + bob, 1, 27);
  ctx.fillStyle = '#d9dce2'; ctx.fillRect(Math.round(wx) + 4, Math.round(wy) - 29 + bob, 3, 4);
}

function render(now) {
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#4f7a42'; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(cam.zoom, cam.zoom); ctx.translate(-cam.x, -cam.y);
  const viewW = W / cam.zoom, viewH = H / cam.zoom;
  const minX = cam.x - viewW / 2 - 70, maxX = cam.x + viewW / 2 + 70, minY = cam.y - viewH / 2 - 130, maxY = cam.y + viewH / 2 + 70;
  const lights = [], lavaTiles = [];
  const tt = now * 0.001;
  const tsec = now / 1000;
  const driving = expDrivingId ? expVehicleById(expDrivingId) : null;

  // ---- Очередь отрисовки сущностей с сортировкой по глубине ----
  const draws = [];
  const addDraw = (depth, fn) => draws.push({ depth, fn });
  const inView = (wx, wy) => wx > minX - 60 && wx < maxX + 60 && wy > minY - 60 && wy < maxY + 90;

  // Животные у курятников и коровников (ходят только по свободным клеткам рядом, не сквозь стены и заборы)
  const coopSlots = [[-1, 0], [1, 0], [0, 1], [-0.8, 1], [0.8, 1], [1, 1], [-1, 1], [0.35, 1]];
  const barnSlots = [[1, 0], [-1, 0], [1, 1], [-1, 1]];
  for (const b of state.buildings) {
    if (b.t !== 'coop' && b.t !== 'barn') continue;
    const list = b.animals || [];
    const slots = b.t === 'coop' ? coopSlots : barnSlots;
    for (let i = 0; i < list.length && i < slots.length; i++) {
      const ox = slots[i][0], oy = slots[i][1];
      const tx = Math.floor(b.x + ox), ty = Math.floor(b.y + oy);
      if (!expWalkable(tx, ty, 'animal')) continue;
      const phase = i * 1.9 + b.x * 0.7;
      const fx = b.x + ox + Math.cos(tsec * 0.55 + phase) * 0.12;
      const fy = b.y + oy + Math.sin(tsec * 0.7 + phase * 1.3) * 0.08;
      const wx = (fx - fy) * 16, wy = (fx + fy) * 8;
      if (!inView(wx, wy)) continue;
      addDraw(fx + fy, () => {
        if (b.t === 'coop') {
          const peck = Math.sin(tsec * 3 + phase) > 0.75 ? 1 : 0;
          ellPx(ctx, wx, wy + 1, 5, 2, 'rgba(20,30,15,0.25)');
          ctx.drawImage(S.chickens[Math.floor(now / 260 + i) % S.chickens.length], Math.round(wx - 7), Math.round(wy - 11 + peck));
        } else {
          const bob = Math.round(Math.sin(tsec * 1.8 + phase) * 0.7);
          ellPx(ctx, wx, wy + 1, 10, 4, 'rgba(20,30,15,0.25)');
          ctx.drawImage(S.cow, Math.round(wx - 14), Math.round(wy - 19 + bob));
        }
      });
    }
    // рыбка в пруду / пчёлы пасеки
    if (b.t === 'pond') {
      const c = tileCenter(b.x, b.y);
      addDraw(b.x + b.y + 0.2, () => {
        const ph = (tt * 0.7 + b.x) % 4;
        if (ph < 1) {
          const jx = c.x - 8 + ph * 14, jy = c.y - 2 - Math.sin(ph * Math.PI) * 9;
          ctx.fillStyle = '#f08a3a'; ctx.fillRect(Math.round(jx), Math.round(jy), 4, 2);
          ctx.fillStyle = '#ffd0a0'; ctx.fillRect(Math.round(jx) + 3, Math.round(jy), 2, 1);
        }
      });
    } else if (b.t === 'apiary') {
      const c = tileCenter(b.x, b.y);
      addDraw(b.x + b.y + 0.3, () => {
        for (let k = 0; k < 3; k++) {
          const ang = tt * 1.4 + k * 2.2 + b.x;
          const px = c.x + Math.cos(ang) * 14, py = c.y - 14 + Math.sin(ang * 1.3) * 8;
          ctx.fillStyle = '#ffe27a'; ctx.fillRect(Math.round(px), Math.round(py), 1, 1);
          ctx.fillStyle = '#3a2617'; ctx.fillRect(Math.round(px) + 1, Math.round(py), 1, 1);
        }
      });
    }
  }

  // Декоративные рабочие и бойцы у усадьбы
  if (!expDrivingId) {
    const crewSlots = [[25, 26], [24, 28], [26, 25], [20, 24], [21, 21.5], [19, 25.5], [26, 28], [20, 28]];
    for (let i = 0; i < state.workers.length && i < crewSlots.length; i++) {
      const sx = crewSlots[i][0], sy = crewSlots[i][1];
      if (!expWalkable(Math.floor(sx), Math.floor(sy), 'farmer')) continue;
      const w = state.workers[i];
      const fx = sx + Math.cos(tsec * 0.35 + i * 1.9) * 0.18, fy = sy + Math.sin(tsec * 0.42 + i * 2.3) * 0.12;
      const wx = (fx - fy) * 16, wy = (fx + fy) * 8 + 2;
      if (!inView(wx, wy)) continue;
      addDraw(fx + fy, () => expDrawWorldWorker(wx, wy, EXP_WORKER_COLORS[w.role] || '#777', '#4a3520', i));
    }
    let ai = 0;
    const armySlots = [[21, 26.5], [27, 26], [27.5, 24], [18, 22], [22, 29], [28, 28], [24, 29.5], [19, 28.5], [26, 20.5], [20, 19.8]];
    for (const type in state.army) {
      const cnt = Math.min(state.army[type] || 0, 4);
      for (let k = 0; k < cnt && ai < armySlots.length; k++, ai++) {
        const sx = armySlots[ai][0], sy = armySlots[ai][1];
        if (!expWalkable(Math.floor(sx), Math.floor(sy), 'farmer')) continue;
        const fx = sx, fy = sy;
        const wx = (fx - fy) * 16, wy = (fx + fy) * 8 + 2;
        if (!inView(wx, wy)) continue;
        addDraw(fx + fy, () => expDrawSoldier(wx, wy, ai, type === 'guardian' || type === 'ranger'));
      }
    }
  }

  // Техника
  for (const v of state.vehicles) {
    const def = VEHICLES[v.type];
    const img = S.vehicles[v.type];
    if (!img) continue;
    const bob = v.moving ? Math.sin(now / 70 + v.x) * 0.8 : (v.type === 'boat' ? Math.sin(tsec * 1.6 + v.x) * 1.4 : 0);
    const wx = (v.x - v.y) * 16, wy = (v.x + v.y) * 8 + 2 + bob;
    if (!inView(wx, wy)) continue;
    const isDriven = expDrivingId === v.id;
    addDraw(v.x + v.y + 0.05, () => {
      if (v.type === 'boat') {
        ellPx(ctx, wx, wy + 4, 20, 7, 'rgba(190,230,250,0.35)');
        ellPx(ctx, wx, wy + 5, 13, 4, 'rgba(240,250,255,0.5)');
      } else {
        ellPx(ctx, wx, wy + 5, img.width * 0.34, img.height * 0.2, 'rgba(20,25,15,0.32)');
      }
      if (isDriven) {
        ctx.save(); ctx.globalAlpha = 0.5 + 0.25 * Math.sin(now / 180);
        ellPx(ctx, wx, wy + 3, img.width * 0.4, 5, 'rgba(255,225,120,0.35)');
        ctx.restore();
      }
      drawObjSprite(img, img.width / 2, img.height - 6, wx, wy);
    });
    // прицеп следует за трактором
    if (v.type === 'tractor' && state.attachments.trailer && state.attachments.active === 'trailer') {
      const d = v.dir || 1;
      const ox = d === 1 ? -1.15 : d === 2 ? 1.15 : 0;
      const oy = d === 3 ? 1.15 : d === 4 ? -1.15 : 0;
      const tx = v.x + ox, ty = v.y + oy;
      const twx = (tx - ty) * 16, twy = (tx + ty) * 8 + 2 + bob;
      const timg = S.vehicles.trailer;
      addDraw(tx + ty + 0.04, () => {
        ellPx(ctx, twx, twy + 5, 15, 5, 'rgba(20,25,15,0.28)');
        drawObjSprite(timg, timg.width / 2, timg.height - 5, twx, twy);
      });
    }
  }

  // Дикие звери и орки
  for (const w of state.wilds) {
    if (w.hp <= 0) continue;
    const def = WILDS[w.type];
    const arr = S.wilds[w.type];
    if (!arr) continue;
    const wx = (w.x - w.y) * 16, wy = (w.x + w.y) * 8 + 2;
    if (!inView(wx, wy)) continue;
    const frame = w.moving ? Math.floor(now / 170 + w.id * 3) % arr.length : 0;
    const img = arr[frame];
    const cw = img.width, ch = img.height;
    const angry = def.aggro > 0 && w.type !== 'fox' && !expDrivingId && Math.hypot(w.x - state.farmer.x, w.y - state.farmer.y) < def.aggro;
    addDraw(w.x + w.y + 0.03, () => {
      ellPx(ctx, wx, wy + 2, cw * 0.32, ch * 0.16, 'rgba(15,25,12,0.32)');
      drawObjSprite(img, cw / 2, ch - 3, wx, wy);
      if (w.hp < w.maxHp || expFocusWild === w.id) {
        const bw = 24, bx = Math.round(wx - bw / 2), by = Math.round(wy - ch - 2);
        ctx.fillStyle = 'rgba(20,14,8,0.85)'; ctx.fillRect(bx - 1, by - 1, bw + 2, 5);
        ctx.fillStyle = '#5a1e16'; ctx.fillRect(bx, by, bw, 3);
        ctx.fillStyle = w.hp / w.maxHp > 0.5 ? '#7ed957' : w.hp / w.maxHp > 0.25 ? '#ffcf4a' : '#ff5a4a';
        ctx.fillRect(bx, by, Math.max(1, Math.round(bw * clamp(w.hp / w.maxHp, 0, 1))), 3);
      }
      if (expFocusWild === w.id) {
        const py = Math.round(wy - ch - 12 + Math.sin(now / 160) * 2);
        ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.moveTo(wx - 5, py - 6); ctx.lineTo(wx + 5, py - 6); ctx.lineTo(wx, py + 2); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#4a2e10'; ctx.lineWidth = 1; ctx.stroke();
      }
      if (angry && Math.sin(now / 140) > 0) {
        ctx.font = 'bold 14px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = '#ff4a3a'; ctx.fillText('!', wx, Math.round(wy - ch - 8));
      }
    });
  }

  // Фермер
  if (!expDrivingId) {
    const f = state.farmer;
    const wx = (f.x - f.y) * 16, wy = (f.x + f.y) * 8 + 2;
    addDraw(f.x + f.y + 0.06, () => {
      ellPx(ctx, wx, wy + 1, 6, 3, 'rgba(20,42,18,0.28)');
      if (expHurt > 0) { ctx.save(); ctx.globalAlpha = 0.5; ellPx(ctx, wx, wy - 8, 10, 12, '#ff5a4a'); ctx.restore(); }
      drawObjSprite(S.farmer[f.moving ? [1, 2, 3, 2][f.frame % 4] : 0], 9, 24, wx, wy);
      if (state.weapon && state.weapon !== 'fists') {
        ctx.font = '12px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(WEAPONS[state.weapon].icon, Math.round(wx + 7), Math.round(wy - 16));
      } else if (state.tool === 'hunt') {
        ctx.font = '12px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('🏹', Math.round(wx + 7), Math.round(wy - 16));
      }
    });
  }
  draws.sort((a, b) => a.depth - b.depth);

  // ---- Тайлы и объекты ----
  let drawPtr = 0;
  const flushDraws = limit => { while (drawPtr < draws.length && draws[drawPtr].depth < limit) { draws[drawPtr].fn(); drawPtr++; } };

  for (let s = 0; s <= 2 * (MAP_SIZE - 1); s++) {
    const x0 = Math.max(0, s - (MAP_SIZE - 1)), x1 = Math.min(MAP_SIZE - 1, s);
    const wy = s * 8;
    if (wy >= minY && wy <= maxY) {
      for (let x = x0; x <= x1; x++) {
        const y = s - x;
        const wx = (x - y) * 16;
        if (wx < minX || wx > maxX) continue;
        const tile = state.map[y * MAP_SIZE + x];
        // земля
        let g;
        if (tile.t === 'water') g = S.tiles.water[Math.floor(now / 380 + (x + y)) % 3];
        else if (tile.t === 'ocean') g = S.tiles.ocean[Math.floor(now / 420 + (x * 2 + y)) % 3];
        else if (tile.t === 'sand') g = S.tiles.sand[Math.floor(hash2(x, y, 3) * 3) % 3];
        else if (tile.t === 'road') g = S.tiles.road[Math.floor(hash2(x, y, 3) * 3) % 3];
        else if (tile.t === 'bridge') g = S.tiles.bridge[0];
        else if (tile.t === 'highland') g = S.tiles.highland[Math.floor(hash2(x, y, 3) * 4) % 4];
        else if (tile.t === 'rock') g = S.tiles.rock[Math.floor(hash2(x, y, 3) * 4) % 4];
        else if (tile.t === 'snow') g = S.tiles.snow[Math.floor(hash2(x, y, 3) * 4) % 4];
        else if (tile.t === 'desert') g = S.tiles.desert[Math.floor(hash2(x, y, 3) * 4) % 4];
        else if (tile.t === 'asphalt') g = S.tiles.asphalt[Math.floor(hash2(x, y, 3) * 4) % 4];
        else if (tile.t === 'lava') { g = S.tiles.lava[Math.floor(now / 320 + (x + y)) % 3]; lavaTiles.push({ wx, wy }); }
        else g = S.tiles.grass[Math.floor(hash2(x, y, 3) * 8) % 8];
        ctx.drawImage(g, wx - 16, wy - 8);
        if (tile.t === 'bridge') {
          // столбики перил поверх настила
          drawObjSprite(S.bridgePost, 16, 22, wx, wy);
        }
        if (!owned(x, y) && tile.t !== 'water' && tile.t !== 'ocean' && tile.t !== 'bridge' && tile.t !== 'lava') ctx.drawImage(S.tiles.wild, wx - 16, wy - 8);
        if (tile.soil === 1) ctx.drawImage(tile.wet ? S.soil.watered : S.soil.tilled, wx - 16, wy - 8);

        // растения
        if (tile.cr) {
          ctx.drawImage(S.crops[tile.cr.id][tile.cr.stage], wx - 13, wy - 26);
          if (tile.cr.stage === 3) {
            const sp = Math.sin(now / 180 + x + y) > 0.6 ? 1 : 0;
            ctx.fillStyle = 'rgba(255,230,110,' + (0.55 + sp * 0.3) + ')';
            ctx.fillRect(wx - 1, wy - 31 - sp, 2, 2);
          }
        }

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
          else if (o.k === 'fence') drawObjSprite(S.fence, 17, 17, wx, wy);
          else if (o.k === 'cactus') { if (S.cacti) { ellPx(ctx, wx, wy + 2, 6, 2.4, 'rgba(60,40,15,0.22)'); drawObjSprite(S.cacti[o.v % S.cacti.length], 11, 29, wx, wy); } }
          else if (o.k === 'palm') { if (S.palms) { ellPx(ctx, wx, wy + 3, 12, 4, 'rgba(60,40,15,0.25)'); drawObjSprite(S.palms[o.v % S.palms.length], 20, 52, wx, wy); } }
          else if (o.k === 'bones') { if (S.bones) drawObjSprite(S.bones, 12, 12, wx, wy); }
        }
        if (tile.b) {
          const key = EXP_B_SPRITE[tile.b];
          const a = EXP_B_ANCHOR[tile.b];
          const sh = EXP_B_SHADOW[tile.b];
          if (sh && sh[0]) ellPx(ctx, wx, wy + 4, sh[0], sh[1], 'rgba(20,42,18,0.28)');
          if (key && S[key]) {
            // лёгкое покачивание при постройке
            drawObjSprite(S[key], a[0], a[1], wx, wy);
          }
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
        if (o && o.k === 'volcano') lights.push({ wx: c0.x, wy: c0.y - 50, r: 130, c: '255,110,40' });
        if (tile.b) {
          const noLight = tile.b === 'pond' || tile.b === 'well' || tile.b === 'apiary' || tile.b === 'sawmill' || tile.b === 'cannery' || tile.b === 'weaponsplant';
          if (tile.b === 'mine') lights.push({ wx: c0.x, wy: c0.y - 40, r: 80, c: '255,190,90' });
          else if (!noLight) lights.push({ wx: c0.x, wy: c0.y, r: tile.b === 'factory' ? 130 : 95, c: '255,200,90' });
          if (tile.b === 'factory' || tile.b === 'bakery' || tile.b === 'mill' || tile.b === 'guardhouse' || tile.b === 'cannery' || tile.b === 'weaponsplant') {
            const puffs = tile.b === 'weaponsplant' ? [{ x: -8, y: -80 }, { x: 10, y: -76 }] :
              tile.b === 'cannery' ? [{ x: 6, y: -72 }] :
                tile.b === 'factory' ? [{ x: 8, y: -74 }] : tile.b === 'bakery' ? [{ x: 6, y: -62 }] : tile.b === 'mill' ? [{ x: -2, y: -64 }] : [{ x: 4, y: -56 }];
            for (const pf of puffs) for (let k = 0; k < 3; k++) {
              const ph = (tt * 0.55 + k * 0.33) % 1;
              const px = wx + pf.x + Math.sin(tt * 1.3 + k * 2 + x) * 4 + ph * 6;
              const py = wy + pf.y - ph * 26;
              ctx.globalAlpha = (1 - ph) * 0.55;
              ellPx(ctx, Math.round(px), Math.round(py), 2 + ph * 4, 2 + ph * 3, '#e8e4dc');
              ctx.globalAlpha = 1;
            }
          }
        }
      }
    }
    flushDraws(s + 0.6);
  }
  flushDraws(Infinity);

  // Подсветка клетки и призрак постройки
  if (hover.x >= 0 && hover.x < MAP_SIZE && hover.y >= 0 && hover.y < MAP_SIZE) {
    const hw = (hover.x - hover.y) * 16, hy = (hover.x + hover.y) * 8;
    if (placing) {
      const tile = tileAt(hover.x, hover.y);
      const ok = !canPlaceAt(tile, hover.x, hover.y, placing);
      ctx.drawImage(ok ? S.tiles.ghostOk : S.tiles.ghostBad, hw - 16, hy - 8);
      ctx.globalAlpha = 0.65;
      const a = EXP_B_ANCHOR[placing];
      const spr = S[EXP_B_SPRITE[placing]];
      if (spr && a) ctx.drawImage(spr, Math.round(hw - a[0]), Math.round(hy - a[1]));
      ctx.globalAlpha = 1;
    } else {
      ctx.drawImage(S.tiles.hover, hw - 16, hy - 8);
      if ((state.tool || 'hand') === 'land' && !owned(hover.x, hover.y)) {
        const px = Math.floor(hover.x / PARCEL), py = Math.floor(hover.y / PARCEL);
        for (let yy = 0; yy < PARCEL; yy++) for (let xx = 0; xx < PARCEL; xx++) {
          ctx.drawImage(S.tiles.hover, (px * PARCEL + xx - (py * PARCEL + yy)) * 16 - 16, (px * PARCEL + xx + py * PARCEL + yy) * 8 - 8);
        }
      }
    }
  }
  ctx.restore();

  // Трассеры выстрелов
  for (const sh of expShotFx) {
    const a = isoToScreen(sh.x1, sh.y1), b = isoToScreen(sh.x2, sh.y2);
    const al = clamp(1 - sh.t / 220, 0, 1);
    ctx.save(); ctx.globalAlpha = al; ctx.strokeStyle = sh.color; ctx.lineWidth = Math.max(1.5, cam.zoom * 0.7);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.restore();
  }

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
      if (cnt++ > 80) break;
      const sp = isoToScreen(L.wx, L.wy);
      if (sp.x < -300 || sp.x > W + 300 || sp.y < -300 || sp.y > H + 300) continue;
      const rad = L.r * cam.zoom / 2;
      const g2 = ctx.createRadialGradient(sp.x, sp.y, 4, sp.x, sp.y, rad);
      g2.addColorStop(0, 'rgba(' + L.c + ',' + Math.min(0.42, dk * 0.8).toFixed(3) + ')');
      g2.addColorStop(1, 'rgba(' + L.c + ',0)');
      ctx.fillStyle = g2; ctx.fillRect(sp.x - rad, sp.y - rad, rad * 2, rad * 2);
    }
    ctx.restore();
    // светлячки (только в лесной зоне, не в пустыне/океане)
    for (let i = 0; i < 26; i++) {
      const fx = cam.x + Math.cos(i * 2.4) * (220 + (i % 4) * 30) + Math.cos(now * 0.0005 + i * 1.7) * 36;
      const fy = cam.y + Math.sin(i * 1.9) * (170 + (i % 3) * 30) + Math.sin(now * 0.0007 + i * 2.3) * 26;
      const sp = isoToScreen(fx, fy);
      if (sp.x < 0 || sp.x > W || sp.y < 0 || sp.y > H) continue;
      const a = 0.5 + 0.5 * Math.sin(now * 0.004 + i * 2);
      ctx.fillStyle = 'rgba(220,255,120,' + (dk * a * 1.4).toFixed(3) + ')';
      ctx.fillRect(sp.x, sp.y, 2, 2);
    }
  } else {
    const h = state.time / 60;
    let ta = 0, tc = '255,140,60';
    if (h >= 18 && h < 19.5) ta = (h - 18) / 1.5 * 0.16;
    else if (h >= 5 && h < 6.5) { ta = (6.5 - h) / 1.5 * 0.14; tc = '255,175,95'; }
    if (ta > 0.005) { ctx.fillStyle = 'rgba(' + tc + ',' + ta.toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
  }
  // Дождь
  if (state.weather === 'rain') {
    ctx.save();
    ctx.fillStyle = 'rgba(80,110,150,0.12)'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(190,220,245,0.55)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 150; i++) {
      const x = ((i * 197.3 + now * 0.02) % (W + 100)) - 50;
      const y = ((i * 131.7 + now * 0.75) % (H + 60)) - 30;
      ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 14);
    }
    ctx.stroke();
    ctx.restore();
  }
  // Красная вспышка урона
  if (expHurt > 0) {
    ctx.fillStyle = 'rgba(200,30,20,' + (expHurt * 0.5).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H);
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
    else if (t.t === 'ocean') col = '#2b6f9f';
    else if (t.t === 'sand') col = '#dcc684';
    else if (t.t === 'desert') col = '#e0bd72';
    else if (t.t === 'road') col = '#b99a6e';
    else if (t.t === 'asphalt') col = '#4a4e55';
    else if (t.t === 'bridge') col = '#d9a050';
    else if (t.t === 'highland') col = '#5d8a4e';
    else if (t.t === 'rock') col = '#8d8f93';
    else if (t.t === 'snow') col = '#e8eef2';
    else if (t.t === 'lava') col = '#ff6a2a';
    else if (t.soil) col = '#8d5f37';
    if (t.o && t.o.k === 'house') col = '#e0662a';
    if (t.o && t.o.k === 'volcano') col = '#ff3a1a';
    else if (t.b) col = '#ffd75e';
    else if (t.o && (t.o.k === 'tree' || t.o.k === 'pine' || t.o.k === 'palm')) col = '#3c7a37';
    else if (t.o && t.o.k === 'cactus') col = '#5a9448';
    if (!owned(x, y)) col = shade(col, 0.74);
    mctx.fillStyle = col;
    mctx.fillRect(Math.floor(x * cell), Math.floor(y * cell), Math.ceil(cell), Math.ceil(cell));
  }
  // Звери
  for (const w of state.wilds) {
    if (w.hp <= 0) continue;
    mctx.fillStyle = w.type === 'fox' ? '#ff9a3a' : (w.type === 'goblin' || w.type === 'orc') ? '#9be07f' : '#ffe27a';
    mctx.fillRect(Math.floor(w.x * cell), Math.floor(w.y * cell), 2, 2);
  }
  // Машины
  for (const v of state.vehicles) {
    mctx.fillStyle = expDrivingId === v.id ? '#7fe8ff' : '#4fc3f7';
    mctx.fillRect(Math.floor(v.x * cell) - 1, Math.floor(v.y * cell) - 1, 3, 3);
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
