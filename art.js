// ===== Дополнительная пиксель-графика: биомы, мост, курятник, заводы, техника, звери =====
// Рисуем кодом в offscreen-канвасы, чтобы стиль совпадал с остальной игрой.

function buildExpansionArt() {
  buildExpansionTiles();
  buildExpansionNature();
  buildExpansionBuildings();
  buildExpansionVehicles();
  buildExpansionWilds();
}

// ---------- Земля новых биомов, асфальт, новый мост ----------
function buildExpansionTiles() {
  // Пустыня
  S.tiles.desert = [];
  for (let v = 0; v < 4; v++) S.tiles.desert.push(makeSprite(32, 16, c => {
    diamondPixels((x, y, k) => {
      const n = hash2(x, y, v + 211);
      let col = n < 0.28 ? '#e2b96a' : n < 0.58 ? '#e9c47a' : n < 0.84 ? '#d9ad5e' : '#cda155';
      if (k > 0.86) col = '#c4974e';
      c.fillStyle = col; c.fillRect(x, y, 1, 1);
    });
    // барханы
    if (v === 0 || v === 2) {
      const yy = v === 0 ? 7 : 9;
      linePx(c, 8, yy, 16, yy - 3, '#f0d38f', 1); linePx(c, 16, yy - 3, 25, yy + 1, '#f0d38f', 1);
      linePx(c, 9, yy + 1, 16, yy - 1, '#bd9048', 1);
    }
    if (v === 3) { c.fillStyle = '#c99e52'; c.fillRect(11, 9, 2, 1); c.fillRect(20, 6, 2, 1); }
  }));

  // Океан (3 кадра волн)
  S.tiles.ocean = [];
  for (let f = 0; f < 3; f++) S.tiles.ocean.push(makeSprite(32, 16, c => {
    diamondPixels((x, y, k) => {
      const n = hash2(x, y, 241);
      let col = n < 0.35 ? '#2b6f9f' : n < 0.7 ? '#286796' : '#317bad';
      if (k > 0.85) col = '#225a86';
      c.fillStyle = col; c.fillRect(x, y, 1, 1);
    });
    c.fillStyle = '#79bfe6';
    const wy = [4, 7, 10][f];
    c.fillRect(7 + f, wy, 6, 1); c.fillRect(19 - f, wy + 4, 4, 1); c.fillRect(12, wy + 7, 3, 1);
    c.fillStyle = '#b9e2f7'; c.fillRect(8 + f, wy, 2, 1); c.fillStyle = '#5ba7d4'; c.fillRect(21, wy + 2, 4, 1);
  }));

  // Асфальт (4 варианта, с разметкой вдоль оси X)
  S.tiles.asphalt = [];
  for (let v = 0; v < 4; v++) S.tiles.asphalt.push(makeSprite(32, 16, c => {
    diamondPixels((x, y, k) => {
      const n = hash2(x, y, v + 271);
      let col = n < 0.3 ? '#4a4e55' : n < 0.62 ? '#44484f' : n < 0.86 ? '#50555d' : '#3d4147';
      if (k > 0.86) col = '#35393f';
      c.fillStyle = col; c.fillRect(x, y, 1, 1);
    });
    // тёмные потёртости и камешки
    c.fillStyle = '#5e646d';
    for (let i = 0; i < 5; i++) { const x = 5 + Math.floor(hash2(i, v, 281) * 22), y = 4 + Math.floor(hash2(i, v, 283) * 8); if (Math.abs(x + 0.5 - 16) / 16.05 + Math.abs(y + 0.5 - 8) / 8.05 < 0.9) c.fillRect(x, y, 1, 1); }
    if (v === 1) linePx(c, 13, 5, 17, 7, '#34373c', 1);
    // жёлтая прерывистая разметка по центру (ось X)
    linePx(c, 10, 5, 14, 7, '#e8c44c', 2);
    linePx(c, 18, 8, 22, 10, '#e8c44c', 2);
    linePx(c, 11, 5, 13, 6, '#ffe27a', 1);
  }));

  // Новый добротный деревянный мост: доски, перила, опоры
  S.tiles.bridge = [makeSprite(32, 16, c => {
    diamondPixels((x, y) => {
      // локальные координаты сетки: u вдоль моста (ось X), v поперёк
      const u = ((x - 16) / 16 + y / 8) / 2 + 0.5;
      const v = (y / 8 - (x - 16) / 16) / 2 + 0.5;
      const seam = Math.abs((u * 8) - Math.round(u * 8)) < 0.09;
      const n = hash2(x, y, 91);
      let col = (Math.floor(u * 8) % 2) ? '#b9854d' : '#a97642';
      if (n < 0.18) col = '#9c6a39';
      if (seam) col = '#6e4824';
      c.fillStyle = col; c.fillRect(x, y, 1, 1);
      // светлые края досок
      if (Math.abs((u * 8) - Math.round(u * 8)) > 0.36 && n > 0.72) { c.fillStyle = '#cc9a60'; c.fillRect(x, y, 1, 1); }
    });
    // боковые балки-перила вдоль обеих длинных сторон
    linePx(c, 1, 8, 16, 16, '#5d3b1d', 3);
    linePx(c, 16, 0, 31, 8, '#5d3b1d', 3);
    linePx(c, 1, 7, 16, 15, '#d09a5a', 2);
    linePx(c, 16, -1, 31, 7, '#d09a5a', 2);
    linePx(c, 2, 7, 15, 14, '#edbd7d', 1);
    linePx(c, 17, 0, 30, 7, '#edbd7d', 1);
    // тень под настилом
    linePx(c, 2, 10, 16, 15, 'rgba(30,20,10,0.35)', 1);
    c.fillStyle = '#4e4a45'; c.fillRect(15, 5, 2, 4); c.fillRect(15, 12, 2, 3);
  })];

  // Верхние столбики перил (рисуются поверх настила)
  S.bridgePost = makeSprite(32, 24, c => {
    const posts = [[4, 18], [12, 22], [20, 10], [28, 14]];
    for (const [px, py] of posts) {
      c.fillStyle = '#4a2e18'; c.fillRect(px - 2, py - 8, 4, 8);
      c.fillStyle = '#b9854d'; c.fillRect(px - 2, py - 8, 2, 7);
      c.fillStyle = '#e3b373'; c.fillRect(px - 2, py - 9, 3, 2);
    }
    linePx(c, 2, 9, 10, 13, '#8a5c30', 1);
    linePx(c, 10, 13, 18, 1, '#8a5c30', 1);
    linePx(c, 18, 1, 26, 5, '#8a5c30', 1);
  });
}

// ---------- Кактусы, пальмы, кости ----------
function buildExpansionNature() {
  // Кактус
  S.cacti = [];
  for (let v = 0; v < 2; v++) S.cacti.push(addOutline(makeSprite(22, 30, c => {
    const g1 = '#4f8f46', g2 = '#69ab58', g3 = '#3c7438', sp = '#e8e2b0';
    c.fillStyle = g1; c.fillRect(8, 8, 6, 19);
    c.fillStyle = g2; c.fillRect(8, 8, 2, 19);
    c.fillStyle = g3; c.fillRect(12, 8, 2, 19);
    c.fillStyle = g1; c.fillRect(3, 15, 5, 3); c.fillRect(3, 10, 3, 7);
    c.fillStyle = g2; c.fillRect(3, 10, 1, 7);
    c.fillStyle = g1; c.fillRect(14, 13, 5, 3); c.fillRect(17, 7, 3, 9);
    c.fillStyle = g2; c.fillRect(14, 13, 4, 1);
    c.fillStyle = g1; c.fillRect(9, 5, 4, 4); c.fillStyle = g2; c.fillRect(9, 5, 2, 2);
    c.fillStyle = sp; c.fillRect(1, 15, 2, 1); c.fillRect(19, 13, 2, 1); c.fillRect(8, 12, 1, 1); c.fillRect(13, 20, 1, 1);
    if (v === 1) { c.fillStyle = '#f08aa8'; c.fillRect(10, 3, 2, 2); }
  }), '#263f22'));

  // Пальма
  S.palms = [];
  for (let v = 0; v < 2; v++) S.palms.push(addOutline(makeSprite(40, 54, c => {
    // ствол с изгибом
    for (let i = 0; i < 24; i++) {
      const x = 19 + Math.round(Math.sin(i * 0.11 + v * 0.5) * 3 + (23 - i) * 0.12);
      c.fillStyle = i % 4 === 0 ? '#7a5636' : '#9a7048'; c.fillRect(x, 26 + i, 4, 1);
      c.fillStyle = '#6e4a2c'; c.fillRect(x + 3, 26 + i, 1, 1);
    }
    // листья
    const cx = 24, cy = 23;
    const fr = [[-19, 4, -8, -8], [-15, 11, 0, -7], [-6, 17, 8, -1], [11, 15, 16, 4], [13, 5, 8, -8], [3, -3, -2, -10]];
    for (let k = 0; k < 6; k++) {
      const [dx, dy, mx2, my2] = fr[k];
      const col = k % 2 ? '#3f813f' : '#4f9a4c';
      const col2 = k % 2 ? '#5aaa58' : '#6cb964';
      let px = cx, py = cy;
      for (let s = 1; s <= 10; s++) {
        const t = s / 10;
        const nx = Math.round(cx + dx * t + mx2 * Math.sin(t * Math.PI) * 0.35 + (v ? (k % 2 ? 1 : -1) : 0));
        const ny = Math.round(cy + dy * t + my2 * Math.sin(t * Math.PI) * 0.6 - 5 * t);
        linePx(c, px, py, nx, ny, col, 2);
        if (s % 2 === 0) c.fillRect(nx, ny + 1, 1, 1);
        px = nx; py = ny;
      }
      c.fillStyle = col2; c.fillRect(cx + Math.round(dx * 0.45), cy + Math.round(dy * 0.45) - 3, 2, 1);
    }
    // кокосы
    c.fillStyle = '#6e4426'; c.fillRect(21, 23, 3, 3); c.fillRect(25, 22, 3, 3);
    c.fillStyle = '#936038'; c.fillRect(21, 23, 1, 2);
  }), '#203a1e'));

  // Кости в пустыне
  S.bones = addOutline(makeSprite(24, 14, c => {
    c.fillStyle = '#e8e0c8'; c.fillRect(6, 4, 8, 6); c.fillRect(7, 3, 6, 8);
    c.fillStyle = '#c9bfa2'; c.fillRect(9, 7, 2, 2); c.fillRect(12, 8, 1, 2);
    c.fillStyle = '#3a3026'; c.fillRect(8, 6, 2, 2); c.fillRect(11, 6, 2, 2);
    c.fillStyle = '#e8e0c8'; linePx(c, 14, 10, 22, 11, '#e8e0c8', 2); c.fillRect(21, 9, 2, 2); c.fillRect(21, 12, 2, 1);
    linePx(c, 2, 11, 7, 8, '#d8ceb2', 2);
  }), '#4a4032');
}

// ---------- Курятник, дома, новые заводы ----------
function buildExpansionBuildings() {
  // ===== Курятник в фермерском стиле =====
  const coop = isoHouse({
    W: 78, Hc: 88, bx: 39, by: 68, um: 1.3, vm: 1.15, wall: 17, roofH: 13, hw: 16, hh: 8,
    wallA: '#c9553f', wallB: '#a63b2e', wallAl: '#b44436', wallBl: '#8a2c22',
    roof: '#6e4531', roofD: '#4d2e20', roofL: '#946245', gable: '#b24334',
    trim: '#fff3dc', wood: '#f6e7c8', winL: true, winR: false, doorCol: '#5a3a22', doorH: 8
  });
  {
    const c = coop.getContext('2d');
    // насест-гнездо сбоку с яйцом
    c.fillStyle = '#6b4428'; c.fillRect(5, 55, 18, 3); c.fillRect(7, 58, 14, 9);
    c.fillStyle = '#9a6a3c'; c.fillRect(8, 59, 12, 7);
    c.fillStyle = '#3a2617'; c.fillRect(11, 60, 6, 5); c.fillStyle = '#c9a25e'; c.fillRect(12, 64, 5, 1);
    c.fillStyle = '#fff8e8'; c.fillRect(14, 61, 2, 2);
    c.fillStyle = '#d9a04a'; c.fillRect(4, 66, 4, 2); c.fillRect(18, 66, 4, 2);
    // трап-мостик от курятника
    poly(c, [[47, 52], [56, 55], [61, 65], [53, 66], [46, 58]], '#8a5a34');
    poly(c, [[49, 53], [55, 55], [59, 63], [54, 64], [48, 57]], '#b07a46');
    for (let i = 0; i < 4; i++) linePx(c, 50 + i * 2, 54 + i, 55 + i * 2, 62 + i, '#7a4c2b', 1);
    c.fillStyle = '#fff3dc'; c.fillRect(45, 51, 3, 2); c.fillRect(38, 56, 5, 2);
    // табличка с курицей
    c.fillStyle = '#f4e2ba'; c.fillRect(28, 52, 10, 8); c.fillStyle = '#c9553f'; c.fillRect(29, 53, 8, 6);
    c.fillStyle = '#fff3dc'; c.fillRect(31, 55, 3, 2); c.fillRect(34, 54, 1, 1); c.fillRect(30, 57, 1, 1);
    // флюгер-петушок на крыше
    c.fillStyle = '#4a2e18'; c.fillRect(45, 14, 1, 12); c.fillRect(42, 17, 7, 1);
    c.fillStyle = '#e8c25a'; c.fillRect(44, 11, 4, 3); c.fillRect(48, 10, 2, 2); c.fillStyle = '#c9553f'; c.fillRect(48, 8, 1, 2); c.fillRect(46, 13, 1, 2);
    c.fillRect(41, 13, 3, 1);
    // цветочный ящик у окна
    c.fillStyle = '#6b4428'; c.fillRect(19, 55, 13, 3);
    c.fillStyle = '#4f9544'; c.fillRect(20, 53, 11, 2); c.fillStyle = '#f4e06a'; c.fillRect(22, 52, 2, 2); c.fillStyle = '#ff8fa3'; c.fillRect(26, 52, 2, 2);
  }
  S.coop = addOutline(coop, '#3a2617');

  // ===== Дома: уютные фермерские цвета для всех уровней =====
  const houseCfg = [
    { wallA: '#efd9ab', wallB: '#cfa66d', wallAl: '#d8bd88', wallBl: '#b58c56', roof: '#c64b35', roofD: '#963424', roofL: '#e1705a', gable: '#b3432f', trim: '#fff6e6', wood: '#7a4c2b' },
    { wallA: '#f2d28f', wallB: '#d2a35b', wallAl: '#dcb672', wallBl: '#b58743', roof: '#b65a2c', roofD: '#8c401d', roofL: '#dc8248', gable: '#a44a24', trim: '#fff6e6', chimney: true, wood: '#7a4c2b' },
    { wallA: '#e8c58b', wallB: '#c59359', wallAl: '#d1aa6f', wallBl: '#a87a45', roof: '#4f7c4c', roofD: '#355b35', roofL: '#75a36e', gable: '#446e42', trim: '#fff6e6', chimney: true, wood: '#6e4426' },
    { wallA: '#f1dcc0', wallB: '#cba17a', wallAl: '#dcc0a0', wallBl: '#b08863', roof: '#4f6f9c', roofD: '#36527a', roofL: '#7d9cc4', gable: '#44618a', trim: '#fff6e6', chimney: true, wood: '#6e4426' },
    { wallA: '#f5ead0', wallB: '#d8b07c', wallAl: '#e5cda4', wallBl: '#bd9562', roof: '#c99a2a', roofD: '#9a7318', roofL: '#efc655', gable: '#b08620', trim: '#ffffff', chimney: true, wood: '#6e4426' }
  ];
  S.houses = houseCfg.map((cfg, i) => {
    const cv = isoHouse(Object.assign({ W: 86, Hc: 90, bx: 43, by: 70, um: 1.5, vm: 1.5, wall: 22, roofH: 16, hw: 16, hh: 8, winL: true, winR: true }, cfg));
    if (i === 4) {
      const c = cv.getContext('2d');
      c.fillStyle = '#4a2e18'; c.fillRect(46, 12, 1, 14); c.fillStyle = '#e0432f'; c.fillRect(47, 12, 6, 3);
      c.fillStyle = '#ffd75e'; c.fillRect(48, 13, 3, 1);
    }
    return addOutline(cv, '#3a2617');
  });

  // ===== Лесопилка =====
  const saw = isoHouse({
    W: 94, Hc: 100, bx: 47, by: 80, um: 1.6, vm: 1.4, wall: 21, roofH: 11, hw: 16, hh: 8,
    wallA: '#c9965a', wallB: '#a4743e', wallAl: '#b58248', wallBl: '#8c6032',
    roof: '#6e4a33', roofD: '#4f3221', roofL: '#946a4d', gable: '#8c6038',
    trim: '#f4e3c2', wood: '#f0d8ae', winL: true, winR: false, doorCol: '#5a3a22', doorH: 12
  });
  {
    const c = saw.getContext('2d');
    // пила на стене
    ellPx(c, 60, 56, 9, 9, '#4a4e55'); ellPx(c, 60, 56, 7, 7, '#c9d0d8');
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.fillStyle = '#eef2f5'; c.fillRect(Math.round(60 + Math.cos(a) * 8) - 1, Math.round(56 + Math.sin(a) * 8) - 1, 2, 2); }
    ellPx(c, 60, 56, 2, 2, '#6e757e');
    // штабель брёвен справа
    for (let i = 0; i < 3; i++) {
      const y = 76 + i * 4, x = 66 + (i % 2) * 4;
      c.fillStyle = '#e3bd7d'; c.fillRect(x, y, 16, 4); c.fillStyle = '#9a6a3a'; c.fillRect(x, y + 3, 16, 1);
      c.fillStyle = '#7a4c2b'; c.fillRect(x + 14, y, 3, 4); c.fillStyle = '#c9975a'; c.fillRect(x + 15, y + 1, 1, 2);
    }
    // опилки
    c.fillStyle = '#f0dca8'; c.fillRect(36, 80, 9, 2); c.fillRect(39, 78, 5, 2); c.fillRect(42, 76, 2, 2);
    c.fillStyle = '#5a3a22'; c.fillRect(41, 68, 2, 10); c.fillRect(48, 68, 2, 10); c.fillRect(40, 67, 11, 2);
    c.fillStyle = '#c9a25e'; c.fillRect(43, 69, 5, 8);
  }
  S.sawmill = addOutline(saw, '#3a2617');

  // ===== Консервный завод =====
  const can = isoHouse({
    W: 98, Hc: 104, bx: 49, by: 82, um: 1.65, vm: 1.45, wall: 23, roofH: 10, hw: 16, hh: 8,
    wallA: '#d9c9ad', wallB: '#b7a386', wallAl: '#c3b193', wallBl: '#9b886c',
    roof: '#4f6d8a', roofD: '#36506a', roofL: '#7b9cbd', gable: '#a8957a',
    trim: '#f6efe0', wood: '#8a5a34', winL: true, winR: true, doorCol: '#4f6d8a', doorH: 13
  });
  {
    const c = can.getContext('2d');
    // вывеска с банкой
    c.fillStyle = '#6e4426'; c.fillRect(25, 43, 16, 13); c.fillStyle = '#fff3dc'; c.fillRect(26, 44, 14, 11);
    c.fillStyle = '#c9553f'; c.fillRect(29, 46, 8, 7); c.fillStyle = '#e8c25a'; c.fillRect(29, 48, 8, 2); c.fillStyle = '#8f8f96'; c.fillRect(29, 45, 8, 1);
    // контейнеры у входа
    c.fillStyle = '#7a4c2b'; c.fillRect(6, 68, 16, 10); c.fillStyle = '#9a6a3e'; c.fillRect(7, 69, 14, 8);
    for (let i = 0; i < 3; i++) { c.fillStyle = '#c9553f'; c.fillRect(8 + i * 4, 66, 3, 4); c.fillStyle = '#e8c25a'; c.fillRect(8 + i * 4, 67, 3, 1); }
    c.fillStyle = '#f4e3c2'; c.fillRect(10, 71, 8, 4);
  }
  S.cannery = addOutline(can, '#3a2617');

  // ===== Оружейный завод =====
  const wpn = isoHouse({
    W: 104, Hc: 110, bx: 52, by: 84, um: 1.8, vm: 1.55, wall: 24, roofH: 11, hw: 16, hh: 8,
    wallA: '#8c9098', wallB: '#696e78', wallAl: '#777c85', wallBl: '#585d67',
    roof: '#4a4e58', roofD: '#33363e', roofL: '#6d727d', gable: '#636872',
    trim: '#d9dce2', wood: '#8a5a34', winL: false, winR: false, chimney: true, doorCol: '#3a3d45', doorH: 14
  });
  {
    const c = wpn.getContext('2d');
    // раскалённое окно кузницы
    c.fillStyle = '#2a2a30'; c.fillRect(18, 56, 14, 11); c.fillStyle = '#ff8a2a'; c.fillRect(20, 58, 10, 7); c.fillStyle = '#ffd75e'; c.fillRect(22, 60, 6, 4);
    c.fillStyle = '#4a4e58'; c.fillRect(24, 56, 2, 11); c.fillRect(18, 61, 14, 2);
    // эмблема: скрещённые мечи на воротах
    c.fillStyle = '#f4e3c2'; c.fillRect(49, 56, 3, 8); c.fillRect(44, 69, 13, 3);
    linePx(c, 45, 55, 54, 64, '#e8eef2', 2); linePx(c, 54, 55, 45, 64, '#e8eef2', 2);
    c.fillStyle = '#c99a2a'; c.fillRect(44, 65, 3, 2); c.fillRect(52, 65, 3, 2); c.fillRect(48, 64, 3, 4);
    // вторая труба и дым
    c.fillStyle = '#5d626b'; c.fillRect(66, 34, 6, 22); c.fillStyle = '#7b8088'; c.fillRect(66, 34, 2, 22); c.fillStyle = '#3d4149'; c.fillRect(65, 33, 8, 2);
    // ящики с оружием
    c.fillStyle = '#6e4a2c'; c.fillRect(8, 74, 15, 8); c.fillStyle = '#9a6a3e'; c.fillRect(9, 75, 13, 6); c.fillStyle = '#d9dce2'; c.fillRect(11, 76, 8, 2); c.fillStyle = '#7a4c2b'; c.fillRect(15, 76, 2, 4);
  }
  S.weaponsplant = addOutline(wpn, '#2a2c32');
}

// ---------- Техника ----------
function _wheel(c, x, y, r, hub) {
  ellPx(c, x, y, r, r, '#1d1f24');
  ellPx(c, x, y, r - 1.2, r - 1.2, '#343842');
  ellPx(c, x, y, r - 2.8, r - 2.8, hub || '#9aa2ae');
  ellPx(c, x, y, Math.max(1, r - 4.5), Math.max(1, r - 4.5), '#4a4e58');
}

function buildExpansionVehicles() {
  S.vehicles = {};
  // Пикап
  S.vehicles.pickup = addOutline(makeSprite(50, 34, c => {
    c.fillStyle = '#223a66'; c.fillRect(4, 21, 42, 5);
    c.fillStyle = '#3f6bb0'; c.fillRect(4, 17, 41, 6);
    c.fillStyle = '#4f7fc9'; c.fillRect(32, 14, 11, 5); c.fillRect(13, 7, 15, 10);
    c.fillStyle = '#5d8fd6'; c.fillRect(12, 6, 17, 2); c.fillRect(31, 13, 12, 2);
    c.fillStyle = '#a8d4f0'; c.fillRect(15, 9, 5, 5); c.fillRect(21, 9, 5, 5);
    c.fillStyle = '#e6f7ff'; c.fillRect(16, 9, 2, 2); c.fillRect(22, 9, 2, 2);
    c.fillStyle = '#2b4a7c'; c.fillRect(4, 11, 9, 7); c.fillStyle = '#3f6bb0'; c.fillRect(5, 12, 7, 2);
    // груз в кузове
    c.fillStyle = '#c99a5a'; c.fillRect(5, 8, 8, 5); c.fillStyle = '#e8c27a'; c.fillRect(6, 7, 6, 2); c.fillStyle = '#8a5a34'; c.fillRect(8, 9, 1, 4);
    c.fillStyle = '#ffe27a'; c.fillRect(41, 16, 3, 2); c.fillStyle = '#e0432f'; c.fillRect(3, 16, 2, 3);
    c.fillStyle = '#d4d9e0'; c.fillRect(3, 23, 4, 2); c.fillRect(43, 23, 5, 2);
    c.fillStyle = '#2a2c32'; c.fillRect(17, 20, 18, 2);
    _wheel(c, 12, 26, 6, '#aab2be'); _wheel(c, 37, 26, 6, '#aab2be');
  }), '#172134');

  // Трактор
  S.vehicles.tractor = addOutline(makeSprite(58, 42, c => {
    // рама и капот
    c.fillStyle = '#2f6b35'; c.fillRect(12, 21, 36, 6);
    c.fillStyle = '#3f8f45'; c.fillRect(29, 14, 24, 9); c.fillRect(13, 17, 11, 7);
    c.fillStyle = '#55a856'; c.fillRect(29, 14, 24, 2); c.fillRect(14, 17, 9, 2);
    c.fillStyle = '#2f6b35'; c.fillRect(30, 22, 23, 2);
    // решётка радиатора
    c.fillStyle = '#203d25'; c.fillRect(49, 17, 4, 6); c.fillStyle = '#7a8a80'; c.fillRect(50, 18, 2, 1); c.fillRect(50, 20, 2, 1);
    // выхлопная труба
    c.fillStyle = '#5d626b'; c.fillRect(35, 6, 2, 9); c.fillStyle = '#2a2c32'; c.fillRect(34, 5, 4, 2); c.fillRect(34, 7, 1, 1);
    // кабина
    c.fillStyle = '#f0c24a'; c.fillRect(11, 8, 17, 3); c.fillRect(12, 6, 15, 2);
    c.fillStyle = '#294a2e'; c.fillRect(13, 11, 2, 9); c.fillRect(25, 11, 2, 9);
    c.fillStyle = '#a8d4f0'; c.fillRect(15, 11, 10, 7); c.fillStyle = '#dff4ff'; c.fillRect(16, 11, 3, 4);
    c.fillStyle = '#203d25'; c.fillRect(12, 20, 16, 2);
    // крыло заднего колеса
    c.fillStyle = '#2f6b35'; c.fillRect(5, 20, 16, 4); c.fillStyle = '#55a856'; c.fillRect(6, 19, 13, 2);
    // фара
    c.fillStyle = '#ffe27a'; c.fillRect(52, 16, 2, 3); c.fillStyle = '#e8a82e'; c.fillRect(50, 23, 5, 2);
    _wheel(c, 16, 31, 9, '#c9d0d8'); _wheel(c, 44, 32, 6, '#c9d0d8');
  }), '#162d19');

  // Прицеп к трактору
  S.vehicles.trailer = addOutline(makeSprite(42, 28, c => {
    c.fillStyle = '#6e4a2c'; c.fillRect(4, 10, 33, 10);
    c.fillStyle = '#b07c46'; c.fillRect(5, 11, 31, 3); c.fillRect(5, 17, 31, 2);
    for (let x = 6; x < 36; x += 5) { c.fillStyle = '#8a5c30'; c.fillRect(x, 11, 1, 8); }
    c.fillStyle = '#e8c25a'; c.fillRect(8, 8, 24, 4); c.fillStyle = '#f4dc86'; c.fillRect(10, 7, 12, 2);
    c.fillStyle = '#5d3d22'; c.fillRect(36, 19, 5, 2); c.fillStyle = '#9aa2ae'; c.fillRect(39, 20, 2, 1);
    _wheel(c, 12, 22, 5, '#c9d0d8'); _wheel(c, 30, 22, 5, '#c9d0d8');
  }), '#2a1c12');

  // Комбайн
  S.vehicles.combine = addOutline(makeSprite(70, 46, c => {
    // корпус
    c.fillStyle = '#8f2f22'; c.fillRect(8, 20, 44, 10);
    c.fillStyle = '#d9a52e'; c.fillRect(9, 15, 43, 8); c.fillStyle = '#f0c24a'; c.fillRect(10, 15, 41, 2);
    c.fillStyle = '#b88620'; c.fillRect(9, 23, 43, 2);
    // бункер с зерном
    c.fillStyle = '#7a5a20'; c.fillRect(29, 10, 18, 6); c.fillStyle = '#e8c45a'; c.fillRect(30, 8, 16, 4);
    c.fillStyle = '#f6dc86'; c.fillRect(32, 7, 8, 2); c.fillStyle = '#c99a2a'; c.fillRect(38, 9, 2, 2); c.fillRect(44, 9, 1, 2);
    // выгрузной шнек
    c.fillStyle = '#d9a52e'; c.fillRect(32, 5, 26, 3); c.fillStyle = '#f0c24a'; c.fillRect(32, 5, 26, 1); c.fillStyle = '#8f2f22'; c.fillRect(56, 5, 3, 4);
    // кабина
    c.fillStyle = '#f0c24a'; c.fillRect(11, 6, 17, 3); c.fillStyle = '#a8d4f0'; c.fillRect(13, 9, 13, 8); c.fillStyle = '#dff4ff'; c.fillRect(14, 9, 4, 5);
    c.fillStyle = '#5a3a22'; c.fillRect(12, 17, 2, 2); c.fillRect(25, 17, 2, 2);
    // жатка справа
    c.fillStyle = '#8f2f22'; c.fillRect(44, 25, 25, 3); c.fillStyle = '#d9a52e'; c.fillRect(44, 23, 25, 2);
    c.fillStyle = '#e8eef2'; c.fillRect(46, 28, 2, 5); c.fillRect(52, 28, 2, 5); c.fillRect(58, 28, 2, 5); c.fillRect(64, 28, 2, 5);
    c.fillStyle = '#c9d0d8'; c.fillRect(46, 28, 20, 2); c.fillStyle = '#8a2f22'; c.fillRect(58, 21, 11, 2);
    for (let x = 47; x < 68; x += 4) { c.fillStyle = '#6e757e'; c.fillRect(x, 30, 1, 4); }
    c.fillStyle = '#ffe27a'; c.fillRect(10, 18, 2, 2);
    _wheel(c, 18, 36, 5, '#c9d0d8'); _wheel(c, 47, 34, 8, '#c9d0d8');
  }), '#2a1c12');

  // Грузовик-зерновоз
  S.vehicles.truck = addOutline(makeSprite(66, 40, c => {
    // рама
    c.fillStyle = '#26364e'; c.fillRect(4, 26, 58, 4);
    // кузов
    c.fillStyle = '#7a4c2b'; c.fillRect(4, 13, 41, 14);
    c.fillStyle = '#a97642'; c.fillRect(5, 14, 39, 4);
    for (let x = 7; x < 44; x += 6) { c.fillStyle = '#8a5c30'; c.fillRect(x, 14, 1, 12); }
    c.fillStyle = '#d9a83e'; c.fillRect(6, 25, 37, 2);
    // зерно в кузове
    c.fillStyle = '#e8c45a'; c.fillRect(8, 10, 34, 4); c.fillStyle = '#f6dc86'; c.fillRect(11, 8, 12, 2); c.fillRect(27, 9, 9, 1);
    // кабина
    c.fillStyle = '#3f6bb0'; c.fillRect(45, 11, 17, 15);
    c.fillStyle = '#5d8fd6'; c.fillRect(45, 10, 17, 3); c.fillRect(46, 17, 16, 2);
    c.fillStyle = '#a8d4f0'; c.fillRect(48, 13, 11, 5); c.fillStyle = '#e6f7ff'; c.fillRect(49, 13, 3, 3);
    c.fillStyle = '#223a66'; c.fillRect(57, 19, 4, 5); c.fillStyle = '#8f9aa8'; c.fillRect(57, 20, 3, 1); c.fillRect(57, 22, 3, 1);
    c.fillStyle = '#ffe27a'; c.fillRect(61, 22, 2, 3); c.fillStyle = '#d4d9e0'; c.fillRect(60, 26, 4, 3); c.fillRect(3, 26, 3, 3);
    _wheel(c, 15, 31, 6, '#c9d0d8'); _wheel(c, 51, 31, 6, '#c9d0d8');
  }), '#172134');

  // Экскаватор
  S.vehicles.excavator = addOutline(makeSprite(66, 46, c => {
    // гусеницы
    c.fillStyle = '#24262b'; c.fillRect(7, 34, 37, 8); c.fillStyle = '#3a3d44'; c.fillRect(9, 35, 33, 5);
    for (let x = 10; x < 41; x += 5) { ellPx(c, x + 2, 38, 2.2, 2.2, '#6e757e'); }
    c.fillStyle = '#8f98a4'; c.fillRect(8, 41, 36, 1);
    // поворотная платформа и корпус
    c.fillStyle = '#4a4e58'; c.fillRect(11, 31, 33, 4);
    c.fillStyle = '#d99a24'; c.fillRect(12, 19, 29, 12); c.fillStyle = '#f0b83a'; c.fillRect(13, 19, 27, 2);
    c.fillStyle = '#a87418'; c.fillRect(12, 28, 29, 3); c.fillStyle = '#5d626b'; c.fillRect(8, 22, 5, 8);
    // кабина
    c.fillStyle = '#d99a24'; c.fillRect(13, 8, 17, 13); c.fillStyle = '#f0b83a'; c.fillRect(12, 7, 19, 3);
    c.fillStyle = '#a8d4f0'; c.fillRect(15, 11, 12, 7); c.fillStyle = '#dff4ff'; c.fillRect(16, 11, 4, 4);
    c.fillStyle = '#5a3a22'; c.fillRect(16, 18, 2, 2); c.fillRect(25, 18, 2, 2);
    // стрела
    linePx(c, 33, 23, 48, 8, '#d99a24', 5); linePx(c, 33, 22, 48, 7, '#f0b83a', 2);
    linePx(c, 48, 8, 58, 27, '#c98a1e', 4); linePx(c, 47, 8, 57, 26, '#f0b83a', 1);
    ellPx(c, 48, 8, 3, 3, '#5d626b'); ellPx(c, 33, 23, 3, 3, '#5d626b');
    // ковш
    c.fillStyle = '#4a4e58'; c.fillRect(54, 27, 11, 9); c.fillStyle = '#6e757e'; c.fillRect(55, 28, 9, 3); c.fillStyle = '#2a2c32'; c.fillRect(64, 30, 2, 3); c.fillRect(61, 36, 2, 3); c.fillRect(56, 36, 2, 3);
    c.fillStyle = '#8a5a30'; c.fillRect(56, 18, 2, 10); c.fillStyle = '#ffe27a'; c.fillRect(10, 17, 2, 2);
  }), '#2a1c12');

  // Катер
  S.vehicles.boat = addOutline(makeSprite(58, 32, c => {
    // корпус
    poly(c, [[3, 15], [10, 24], [42, 24], [54, 14], [46, 11], [8, 11]], '#b23a2e');
    poly(c, [[5, 15], [12, 22], [40, 22], [50, 14], [45, 12], [8, 12]], '#f4efe2');
    poly(c, [[12, 20], [40, 20], [46, 15], [8, 15]], '#d94f3f');
    c.fillStyle = '#223a66'; c.fillRect(8, 13, 36, 2);
    // рубка
    c.fillStyle = '#f4efe2'; c.fillRect(19, 6, 19, 8); c.fillStyle = '#3f6bb0'; c.fillRect(20, 4, 17, 3);
    c.fillStyle = '#a8d4f0'; c.fillRect(22, 8, 5, 4); c.fillRect(29, 8, 6, 4); c.fillStyle = '#e6f7ff'; c.fillRect(23, 8, 2, 2);
    // мачта, спасательный круг, мотор
    c.fillStyle = '#4a2e18'; c.fillRect(38, 1, 2, 12); c.fillStyle = '#e0432f'; c.fillRect(40, 2, 4, 2);
    ellPx(c, 38, 17, 3.2, 3.2, '#f4efe2'); ellPx(c, 38, 17, 1.8, 1.8, '#3f86bd');
    c.fillStyle = '#2a2c32'; c.fillRect(2, 17, 5, 8); c.fillStyle = '#5d626b'; c.fillRect(3, 18, 3, 4);
    c.fillStyle = '#bfe3f5'; c.fillRect(6, 25, 8, 1); c.fillRect(36, 25, 9, 1);
  }), '#1c2536');
}

// ---------- Дикие звери и орки (2 кадра) ----------
function buildExpansionWilds() {
  S.wilds = { fox: [], wolf: [], bear: [], goblin: [], orc: [] };

  // Лиса
  for (let f = 0; f < 2; f++) S.wilds.fox.push(addOutline(makeSprite(30, 22, c => {
    const st = f ? 1 : 0;
    ellPx(c, 9, 13, 6, 4, '#c95f24'); ellPx(c, 14, 11, 6, 5, '#e0762e');
    // хвост
    poly(c, [[3, 10], [8, 8], [8, 13], [4, 14]], '#d96a2a'); poly(c, [[2, 9], [5, 8], [4, 11]], '#f4efe2');
    // голова
    ellPx(c, 21, 9, 5, 4.5, '#e0762e'); poly(c, [[23, 8], [29, 10], [23, 12]], '#f4efe2'); c.fillStyle = '#1f1a14'; c.fillRect(28, 9, 2, 2);
    poly(c, [[17, 6], [19, 2], [21, 6]], '#d96a2a'); poly(c, [[21, 6], [23, 3], [24, 7]], '#c95f24');
    c.fillStyle = '#1f1a14'; c.fillRect(22, 8, 2, 1); c.fillStyle = '#f4efe2'; c.fillRect(16, 11, 5, 3);
    // лапы
    c.fillStyle = '#8a3e18'; c.fillRect(7, 15 + st, 2, 4); c.fillRect(12, 15 - st, 2, 4); c.fillRect(19, 14 + st, 2, 5); c.fillRect(22, 14 - st, 2, 5);
  }), '#3a2014'));

  // Волк
  for (let f = 0; f < 2; f++) S.wilds.wolf.push(addOutline(makeSprite(34, 24, c => {
    const st = f ? 1 : 0;
    // хвост
    poly(c, [[2, 9], [8, 8], [9, 13], [3, 13]], '#626c78');
    // тело
    ellPx(c, 12, 12, 7, 5, '#7d8894'); ellPx(c, 16, 11, 6, 5.5, '#8f9aa6'); ellPx(c, 13, 14, 6, 2.5, '#b2bcc6');
    c.fillStyle = '#5d6773'; c.fillRect(8, 8, 12, 2);
    // голова
    ellPx(c, 24, 10, 5, 4.5, '#8f9aa6'); poly(c, [[25, 9], [32, 11], [25, 13]], '#b2bcc6'); c.fillStyle = '#1a1a1e'; c.fillRect(31, 10, 2, 2);
    poly(c, [[20, 7], [21, 2], [24, 7]], '#7d8894'); poly(c, [[24, 7], [27, 3], [27, 8]], '#626c78');
    c.fillStyle = '#ffd75e'; c.fillRect(25, 8, 2, 1); c.fillStyle = '#1a1a1e'; c.fillRect(26, 8, 1, 1);
    c.fillStyle = '#3a3f48'; c.fillRect(23, 12, 4, 1);
    // лапы
    c.fillStyle = '#626c78'; c.fillRect(7, 16 + st, 2, 5); c.fillRect(12, 16 - st, 2, 5); c.fillRect(18, 16 + st, 2, 5); c.fillRect(23, 16 - st, 2, 5);
    c.fillStyle = '#3a3f48'; c.fillRect(7, 20 + st, 3, 1); c.fillRect(18, 20 + st, 3, 1);
  }), '#262b33'));

  // Медведь
  for (let f = 0; f < 2; f++) S.wilds.bear.push(addOutline(makeSprite(42, 30, c => {
    const st = f ? 1 : 0;
    // тело
    ellPx(c, 15, 15, 11, 8, '#7a4a28'); ellPx(c, 17, 13, 10, 7, '#8f5a33'); ellPx(c, 14, 10, 6, 3, '#a8754a');
    // голова
    ellPx(c, 29, 12, 8, 7, '#8f5a33'); ellPx(c, 33, 13, 4, 3.5, '#b98558'); ellPx(c, 35, 13, 2.5, 2.2, '#3a2618');
    ellPx(c, 24, 6, 2.5, 2.5, '#7a4a28'); ellPx(c, 30, 5, 2.5, 2.5, '#7a4a28');
    c.fillStyle = '#1a1410'; c.fillRect(29, 10, 2, 2); c.fillStyle = '#3a2618'; c.fillRect(31, 15, 4, 1);
    // лапы
    c.fillStyle = '#6b4024'; c.fillRect(6, 20 + st, 4, 7); c.fillRect(13, 20 - st, 4, 7); c.fillRect(22, 20 + st, 4, 7); c.fillRect(29, 19 - st, 3, 7);
    c.fillStyle = '#1a1410'; c.fillRect(6, 26 + st, 4, 1); c.fillRect(22, 26 + st, 4, 1);
    c.fillStyle = '#e8dcc0'; c.fillRect(32, 25 - st, 1, 2); c.fillRect(34, 25 - st, 1, 2);
  }), '#2a1a0e'));

  // Мини-орк (гоблин)
  for (let f = 0; f < 2; f++) S.wilds.goblin.push(addOutline(makeSprite(24, 26, c => {
    const st = f ? 1 : 0;
    // ноги
    c.fillStyle = '#3f6e34'; c.fillRect(7, 19 + st, 3, 5); c.fillRect(13, 19 - st, 3, 5);
    c.fillStyle = '#3a2618'; c.fillRect(6, 23 + st, 5, 2); c.fillRect(12, 23 - st, 5, 2);
    // тело и набедренник
    c.fillStyle = '#5f9b46'; c.fillRect(6, 11, 12, 9); c.fillStyle = '#71b055'; c.fillRect(7, 11, 4, 6);
    c.fillStyle = '#6e4a2c'; c.fillRect(7, 17, 10, 4); c.fillStyle = '#c9a25e'; c.fillRect(11, 18, 2, 2);
    // голова с ушами
    ellPx(c, 12, 8, 6, 5, '#6aa84e'); poly(c, [[7, 7], [1, 4], [6, 10]], '#5f9b46'); poly(c, [[17, 7], [23, 4], [18, 10]], '#5f9b46');
    c.fillStyle = '#ffd75e'; c.fillRect(9, 7, 2, 1); c.fillRect(14, 7, 2, 1); c.fillStyle = '#1a1410'; c.fillRect(9, 7, 1, 1); c.fillRect(14, 7, 1, 1);
    c.fillStyle = '#fff3dc'; c.fillRect(10, 10, 1, 2); c.fillRect(14, 10, 1, 2);
    // кинжал
    c.fillStyle = '#8a5a30'; c.fillRect(19, 14 + st, 2, 5); linePx(c, 20, 9 + st, 20, 14 + st, '#d9dce2', 2);
  }), '#1e2e18'));

  // Орк
  for (let f = 0; f < 2; f++) S.wilds.orc.push(addOutline(makeSprite(32, 36, c => {
    const st = f ? 1 : 0;
    // ноги
    c.fillStyle = '#3f6e34'; c.fillRect(8, 26 + st, 5, 7); c.fillRect(17, 26 - st, 5, 7);
    c.fillStyle = '#3a2618'; c.fillRect(7, 32 + st, 7, 3); c.fillRect(16, 32 - st, 7, 3);
    // тело
    c.fillStyle = '#5f9b46'; c.fillRect(6, 14, 19, 14); c.fillStyle = '#71b055'; c.fillRect(7, 14, 6, 9); c.fillStyle = '#4a7f3a'; c.fillRect(20, 15, 5, 12);
    // броня и ремни
    c.fillStyle = '#5a3a22'; c.fillRect(7, 22, 17, 5); c.fillStyle = '#8a5a34'; c.fillRect(9, 23, 4, 3); c.fillRect(17, 23, 4, 3);
    linePx(c, 8, 15, 21, 24, '#3a2618', 2); linePx(c, 21, 15, 8, 24, '#3a2618', 2);
    c.fillStyle = '#c9a25e'; c.fillRect(14, 19, 4, 4);
    // голова
    ellPx(c, 13, 9, 7, 6, '#6aa84e'); ellPx(c, 12, 7, 5, 3, '#7fbd61');
    poly(c, [[6, 8], [1, 5], [5, 11]], '#5f9b46'); poly(c, [[20, 8], [25, 5], [21, 11]], '#5f9b46');
    c.fillStyle = '#1a1410'; c.fillRect(9, 9, 3, 1); c.fillRect(15, 9, 3, 1); c.fillStyle = '#e0432f'; c.fillRect(10, 9, 1, 1); c.fillRect(16, 9, 1, 1);
    c.fillStyle = '#fff3dc'; c.fillRect(10, 12, 1, 3); c.fillRect(16, 12, 1, 3); c.fillStyle = '#2a1c12'; c.fillRect(11, 13, 5, 1);
    // руки и топор
    c.fillStyle = '#5f9b46'; c.fillRect(3, 16, 5, 8); c.fillStyle = '#6aa84e'; c.fillRect(23, 15, 5, 8);
    c.fillStyle = '#7a4c2b'; c.fillRect(26, 8 + st, 2, 18);
    poly(c, [[25, 8 + st], [32, 5 + st], [31, 13 + st], [25, 14 + st]], '#c9d0d8'); poly(c, [[27, 9 + st], [31, 7 + st], [30, 12 + st], [27, 13 + st]], '#eef2f5');
  }), '#1e2e18'));
}

buildExpansionArt();
