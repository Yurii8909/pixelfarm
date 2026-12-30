// ===== Пиксель-арт спрайты (рисуются один раз в offscreen-канвасы) =====
const S = { tiles: {}, soil: {}, crops: {}, trees: [], pines: [], rocks: [], bushes: [], houses: [], chickens: [], farmer: [] };

function makeSprite(w, h, draw) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  c.imageSmoothingEnabled = false;
  draw(c, w, h);
  return cv;
}

// Заливка полигона по пикселям (без сглаживания)
function poly(c, pts, color) {
  let minY = Infinity, maxY = -Infinity;
  for (const p of pts) { if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1]; }
  c.fillStyle = color;
  const y0 = Math.floor(minY), y1 = Math.ceil(maxY);
  for (let y = y0; y < y1; y++) {
    const yc = y + 0.5, xs = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
    }
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const xa = Math.round(xs[i]), xb = Math.round(xs[i + 1]);
      if (xb > xa) c.fillRect(xa, y, xb - xa, 1);
    }
  }
}

function ellPx(c, cx, cy, rx, ry, color) {
  c.fillStyle = color;
  const y0 = Math.floor(cy - ry), y1 = Math.ceil(cy + ry);
  for (let y = y0; y < y1; y++) {
    const dy = (y + 0.5 - cy) / ry;
    if (Math.abs(dy) >= 1) continue;
    const hw = rx * Math.sqrt(1 - dy * dy);
    const xa = Math.round(cx - hw), xb = Math.round(cx + hw);
    if (xb > xa) c.fillRect(xa, y, xb - xa, 1);
  }
}

function linePx(c, x0, y0, x1, y1, color, th) {
  th = th || 1;
  const dx = x1 - x0, dy = y1 - y0;
  const steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
  c.fillStyle = color;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    c.fillRect(Math.round(x0 + dx * t - (th - 1) / 2), Math.round(y0 + dy * t - (th - 1) / 2), th, th);
  }
}

// Автоконтур: прозрачные пиксели рядом с непрозрачными становятся тёмными
function addOutline(cv, color, threshold) {
  threshold = threshold || 30;
  const c = cv.getContext('2d');
  const w = cv.width, h = cv.height;
  const img = c.getImageData(0, 0, w, h);
  const d = img.data, out = new Uint8ClampedArray(d);
  const [cr, cg, cb] = [parseInt(color.slice(1, 3), 16), parseInt(color.slice(3, 5), 16), parseInt(color.slice(5, 7), 16)];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (d[i + 3] > threshold) continue;
    let near = false;
    if (x > 0 && d[i - 4 + 3] > threshold) near = true;
    else if (x < w - 1 && d[i + 4 + 3] > threshold) near = true;
    else if (y > 0 && d[i - w * 4 + 3] > threshold) near = true;
    else if (y < h - 1 && d[i + w * 4 + 3] > threshold) near = true;
    if (near) {
      // смешиваем с уже существующей полупрозрачностью (тень/стекло)
      const a = d[i + 3] / 255;
      out[i] = Math.round(cr * (1 - a) + d[i] * a);
      out[i + 1] = Math.round(cg * (1 - a) + d[i + 1] * a);
      out[i + 2] = Math.round(cb * (1 - a) + d[i + 2] * a);
      out[i + 3] = 255;
    }
  }
  img.data.set(out);
  c.putImageData(img, 0, 0);
  return cv;
}

function hash2(x, y, s) {
  let h = (x * 374761393 + y * 668265263 + (s || 0) * 362437) | 0;
  h = (h ^ (h >> 13)) * 1274126177 | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

// ======================= ЗЕМЛЯ =======================
function diamondPixels(fn) {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) {
    const v = Math.abs(x + 0.5 - 16) / 16.05 + Math.abs(y + 0.5 - 8) / 8.05;
    if (v <= 1.0) fn(x, y, v);
  }
}

function buildGround() {
  // Трава
  S.tiles.grass = [];
  for (let v = 0; v < 8; v++) {
    S.tiles.grass.push(makeSprite(32, 16, c => {
      diamondPixels((x, y, k) => {
        const n = hash2(x, y, v + 11);
        let col = n < 0.30 ? '#7ba454' : n < 0.62 ? '#84ad5c' : n < 0.86 ? '#7fa957' : '#8ab362';
        if (k > 0.82) col = n < 0.5 ? '#6f994b' : '#75a051'; // край чуть темнее
        c.fillStyle = col; c.fillRect(x, y, 1, 1);
      });
      const put = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
      if (v === 2 || v === 5) { // травка
        const bx = 8 + (v * 5) % 12, by = 6 + (v * 3) % 4;
        put(bx, by - 2, 1, 3, '#5d8a41'); put(bx + 2, by - 1, 1, 2, '#5d8a41'); put(bx - 2, by - 1, 1, 2, '#69984a');
      }
      if (v === 3) { put(10, 7, 1, 1, '#f4e06a'); put(11, 7, 1, 1, '#fff3a0'); put(19, 10, 1, 1, '#f4e06a'); put(21, 6, 1, 1, '#ffffff'); }
      if (v === 6) { put(14, 4, 1, 1, '#e8a0c0'); put(15, 5, 1, 1, '#f2b8d4'); put(8, 10, 1, 1, '#ffffff'); put(24, 8, 1, 1, '#f4e06a'); }
    }));
  }
  // Песок
  S.tiles.sand = [];
  for (let v = 0; v < 3; v++) S.tiles.sand.push(makeSprite(32, 16, c => {
    diamondPixels((x, y, k) => {
      const n = hash2(x, y, v + 31);
      let col = n < 0.33 ? '#dcc684' : n < 0.66 ? '#e4d08f' : n < 0.9 ? '#d5bf7c' : '#cbb472';
      if (k > 0.85) col = '#cbb472';
      c.fillStyle = col; c.fillRect(x, y, 1, 1);
    });
  }));
  // Дорога
  S.tiles.road = [];
  for (let v = 0; v < 3; v++) S.tiles.road.push(makeSprite(32, 16, c => {
    diamondPixels((x, y, k) => {
      const n = hash2(x, y, v + 51);
      let col = n < 0.3 ? '#b6976a' : n < 0.6 ? '#c0a175' : n < 0.88 ? '#ad8e62' : '#9c7e55';
      c.fillStyle = col; c.fillRect(x, y, 1, 1);
    });
  }));
  // Вода (3 кадра ряби)
  S.tiles.water = [];
  for (let f = 0; f < 3; f++) S.tiles.water.push(makeSprite(32, 16, c => {
    diamondPixels((x, y, k) => {
      const n = hash2(x, y, 71);
      let col = n < 0.4 ? '#3f86bd' : n < 0.8 ? '#3a7db3' : '#4791c9';
      if (k > 0.86) col = '#3573a6';
      c.fillStyle = col; c.fillRect(x, y, 1, 1);
    });
    c.fillStyle = '#8fc6e8';
    const wy = [5, 8, 11][f];
    c.fillRect(11 + f * 2, wy, 6, 1); c.fillRect(19 - f, wy + 3, 4, 1); c.fillRect(8, wy + 5, 3, 1);
    c.fillStyle = '#bfe3f5';
    c.fillRect(13 + f * 2, wy, 2, 1);
  }));
  // Мост
  S.tiles.bridge = [makeSprite(32, 16, c => {
    diamondPixels((x, y, k) => {
      const n = hash2(x, y, 91);
      c.fillStyle = n < 0.5 ? '#a97b46' : '#9a6e3c'; c.fillRect(x, y, 1, 1);
    });
    for (let y = 3; y < 15; y += 3) {
      for (let x = 0; x < 32; x++) {
        if (Math.abs(x + 0.5 - 16) / 16.05 + Math.abs(y + 0.5 - 8) / 8.05 <= 1.0) { c.fillStyle = '#6e4a24'; c.fillRect(x, y, 1, 1); }
      }
    }
    c.fillStyle = '#c29058'; for (let x = 4; x < 28; x += 7) { c.fillRect(x, 6, 1, 4); c.fillRect(x + 3, 8, 1, 4); }
  })];
  // Тень дикой земли (не куплено)
  S.tiles.wild = makeSprite(32, 16, c => {
    c.fillStyle = 'rgba(16,30,12,0.30)';
    diamondPixels((x, y) => c.fillRect(x, y, 1, 1));
  });
  // Подсветка клетки
  S.tiles.hover = makeSprite(32, 16, c => {
    const pts = [[16, 0.5], [31.5, 8], [16, 15.5], [0.5, 8]];
    for (let i = 0; i < 4; i++) {
      const a = pts[i], b = pts[(i + 1) % 4];
      linePx(c, a[0], a[1], b[0], b[1], '#fff6c8', 1);
    }
  });
  S.tiles.ghostOk = makeSprite(32, 16, c => { c.fillStyle = 'rgba(120,230,110,0.45)'; diamondPixels((x, y) => c.fillRect(x, y, 1, 1)); });
  S.tiles.ghostBad = makeSprite(32, 16, c => { c.fillStyle = 'rgba(240,80,70,0.45)'; diamondPixels((x, y) => c.fillRect(x, y, 1, 1)); });
}

function buildSoil() {
  const mk = (base, furrow, speck) => makeSprite(32, 16, c => {
    const pts = [[16, 1.5], [30, 8], [16, 14.5], [2, 8]];
    poly(c, pts, base);
    for (const t of [0.22, 0.5, 0.78]) {
      const ax = 3 + (16 - 3) * t, ay = 8 - (8 - 2) * t;
      const bx = 16 + (29 - 16) * t, by = 14 - (14 - 8) * t;
      linePx(c, ax, ay, bx, by, furrow, 1);
    }
    for (let i = 0; i < 8; i++) {
      const x = 5 + Math.floor(hash2(i, 3, 5) * 22), y = 5 + Math.floor(hash2(i, 7, 9) * 6);
      c.fillStyle = speck; c.fillRect(x, y, 1, 1);
    }
  });
  S.soil.tilled = mk('#8d5f37', '#6e4726', '#a37448');
  S.soil.watered = mk('#6a4527', '#513218', '#7e5a38');
}

// ======================= РАСТЕНИЯ И КАМНИ =======================
function buildNature() {
  const add = (cv, col) => addOutline(cv, col || '#243a1c');

  // Лиственное дерево (как на 2-м скрине)
  const treeCols = [
    ['#3d7a37', '#4f9442', '#69b552', '#86cc68', '#2f642e'],
    ['#3a7a40', '#4c944e', '#64b05a', '#80c86e', '#2c6034'],
    ['#4a7a30', '#5d9440', '#78b24f', '#95cc64', '#3a6426']
  ];
  for (let v = 0; v < 3; v++) {
    const [d, m, l, h, dd] = treeCols[v];
    S.trees.push(add(makeSprite(40, 54, c => {
      // ствол
      c.fillStyle = '#7a4c2b'; c.fillRect(17, 33, 6, 16);
      c.fillStyle = '#8f5d38'; c.fillRect(17, 33, 2, 16);
      c.fillStyle = '#5d381f'; c.fillRect(22, 33, 1, 16);
      c.fillStyle = '#8f5d38'; c.fillRect(15, 42, 3, 2); // ветка
      // крона
      ellPx(c, 20, 23, 16, 15, dd);
      ellPx(c, 19, 21, 15, 14, d);
      ellPx(c, 18, 20, 12, 11, m);
      ellPx(c, 15, 17, 9, 8, l);
      ellPx(c, 13, 14, 5, 4, h);
      ellPx(c, 9, 11, 3, 2, h);
      // листья-детали
      c.fillStyle = dd; c.fillRect(27, 27, 4, 4); c.fillRect(24, 31, 4, 2); c.fillRect(10, 28, 3, 3);
      c.fillStyle = d; c.fillRect(29, 22, 3, 3); c.fillRect(8, 25, 3, 3);
      c.fillStyle = h; c.fillRect(11, 10, 2, 2); c.fillRect(16, 12, 2, 2); c.fillRect(8, 16, 2, 1);
      c.fillStyle = m; c.fillRect(22, 14, 2, 1);
    }), '#1f3a1a'));
  }

  // Ёлка (ствол соединён с кроной)
  for (let v = 0; v < 2; v++) {
    S.pines.push(add(makeSprite(34, 56, c => {
      // ствол
      c.fillStyle = '#6e4426'; c.fillRect(14, 36, 5, 17);
      c.fillStyle = '#8a5a34'; c.fillRect(14, 36, 2, 17);
      c.fillStyle = '#4f3018'; c.fillRect(18, 36, 1, 17);
      const shade = v === 0 ? ['#2d6b3f', '#3a8149', '#4b9a58', '#62b26c'] : ['#2a6a48', '#377f55', '#489465', '#5cae78'];
      // ярусы: [верх, низ, полуширина]
      const tiers = [[24, 46, 14], [16, 38, 13], [8, 29, 11], [1, 19, 9]];
      for (let i = 0; i < tiers.length; i++) {
        const [ty, by, hw] = tiers[i];
        poly(c, [[17, ty], [17 + hw, by], [17 - hw, by]], shade[0]);
        poly(c, [[17, ty], [17 - hw * 0.55, by], [17 - hw, by]], shade[1]);
        poly(c, [[17, ty], [17 - hw * 0.3, by], [17 - hw * 0.6, by]], shade[2]);
        c.fillStyle = shade[3]; c.fillRect(14, ty + 2, 2, 4); c.fillRect(10, by - 4, 2, 2);
        c.fillStyle = shade[0]; c.fillRect(17 - hw, by, hw * 2, 1);
      }
    }), '#173322'));
  }

  // Куст
  for (let v = 0; v < 2; v++) {
    S.bushes.push(add(makeSprite(26, 22, c => {
      const [d, m, l, h] = v === 0 ? ['#3c7a38', '#4f9544', '#69b354', '#84c96a'] : ['#41743a', '#559247', '#6dae57', '#8ac66f'];
      ellPx(c, 13, 15, 10, 6, d);
      ellPx(c, 10, 12, 8, 6, m);
      ellPx(c, 16, 12, 6, 5, m);
      ellPx(c, 9, 10, 5, 4, l);
      ellPx(c, 11, 9, 2, 2, h);
      if (v === 1) { c.fillStyle = '#e0432f'; c.fillRect(8, 13, 2, 2); c.fillRect(16, 11, 2, 2); c.fillRect(13, 15, 2, 2); }
    }), '#22401e'));
  }

  // Камни
  for (let v = 0; v < 2; v++) {
    S.rocks.push(add(makeSprite(24, 20, c => {
      const sz = v === 0 ? 1 : 0.8;
      const pts = [[4, 16], [2, 11], [7, 5], [14, 4], [20, 8], [21, 16]];
      poly(c, pts, '#8d939e');
      poly(c, [[4, 16], [2, 11], [7, 5], [11, 5], [8, 16]], '#a9b0ba');
      poly(c, [[12, 5], [20, 8], [21, 16], [14, 16]], '#6c727e');
      poly(c, [[6, 8], [9, 6], [10, 8], [7, 10]], '#c3cad3');
      c.fillStyle = '#5a606c'; c.fillRect(13, 13, 4, 2); c.fillRect(5, 14, 2, 2);
      if (v === 1) { c.fillStyle = '#6c727e'; c.fillRect(18, 16, 3, 1); c.fillRect(2, 17, 3, 1); }
    }), '#3a3d45'));
  }

  // Цветы (декор)
  S.flowers = makeSprite(18, 14, c => {
    const cols = ['#f4e06a', '#ff8fa3', '#ffffff', '#c79bff'];
    for (let i = 0; i < 5; i++) {
      const x = 3 + Math.floor(hash2(i, 1, 77) * 12), y = 4 + Math.floor(hash2(i, 2, 77) * 7);
      c.fillStyle = '#4f8f3a'; c.fillRect(x, y + 1, 1, 2);
      c.fillStyle = cols[i % 4]; c.fillRect(x - 1, y, 3, 1); c.fillRect(x, y - 1, 1, 2);
    }
  });
}

// ======================= ПОСТРОЙКИ =======================
function isoPtFn(bx, by, um, vm, hw, hh) {
  const oy = by - (um + vm) * hh;
  return (u, v, z) => [bx + (u - v) * hw, oy + (u + v) * hh - (z || 0)];
}

// Дом/здание в изометрии
function isoHouse(o) {
  const W = o.W || 84, Hc = o.Hc || 88, bx = o.bx || Math.round(W / 2), by = o.by || 68;
  const um = o.um || 1.5, vm = o.vm || 1.5, hw = o.hw || 16, hh = o.hh || 8;
  const zH = o.wall || 22, zR = o.roofH || 16;
  const P = isoPtFn(bx, by, um, vm, hw, hh);
  const cv = makeSprite(W, Hc, c => {
    const Q = (a, b, cc, d, col) => poly(c, [a, b, cc, d], col);
    const wallA = o.wallA || '#d98a4e', wallB = o.wallB || '#b5542b';
    const wallAl = o.wallAl || '#b96a34', wallBl = o.wallBl || '#8f3f1e';
    const roof = o.roof || '#d06a2a', roofD = o.roofD || '#ad4f1f', roofL = o.roofL || '#e88a4a';
    const trim = o.trim || '#f2d3a0', wood = o.wood || '#8a5a34';

    // Левая стена (v = vm)
    Q(P(0, vm, zH), P(um, vm, zH), P(um, vm, 0), P(0, vm, 0), wallA);
    // Правая стена (u = um)
    Q(P(um, 0, zH), P(um, vm, zH), P(um, vm, 0), P(um, 0, 0), wallB);

    // Кирпичи/доски на левой стене
    for (let z = 4; z < zH; z += 4) Q(P(0, vm, z + 0.35), P(um, vm, z + 0.35), P(um, vm, z - 0.35), P(0, vm, z - 0.35), wallAl);
    for (let r = 0, z = 4; z < zH; z += 4, r++) {
      for (let u = (r % 2 ? 0.25 : 0.5); u < um; u += 0.5) {
        Q(P(u - 0.04, vm, z), P(u + 0.04, vm, z), P(u + 0.04, vm, z - 4), P(u - 0.04, vm, z - 4), wallAl);
      }
    }
    // Доски на правой стене
    for (let z = 4; z < zH; z += 4) Q(P(um, 0, z + 0.25), P(um, vm, z + 0.25), P(um, vm, z - 0.25), P(um, 0, z - 0.25), wallBl);

    // Фундамент
    Q(P(0, vm, 3.4), P(um, vm, 3.4), P(um, vm, 0), P(0, vm, 0), '#93725a');
    Q(P(um, 0, 3.4), P(um, vm, 3.4), P(um, vm, 0), P(um, 0, 0), '#775a46');
    for (let u = 0.25; u < um; u += 0.5) Q(P(u, vm, 3.4), P(u + 0.05, vm, 3.4), P(u + 0.05, vm, 0), P(u, vm, 0), '#7a5c46');

    // Фронтон
    poly(c, [P(um, 0, zH), P(um, vm, zH), P(um, vm / 2, zH + zR)], o.gable || roofD);
    for (let t = 0.25; t < 1; t += 0.25) {
      const zz = zH + zR * (1 - t);
      const vv = vm / 2 * t;
      Q(P(um, vv, zz + 0.3), P(um, vm - vv, zz + 0.3), P(um, vm - vv, zz - 0.3), P(um, vv, zz - 0.3), roof);
    }

    // Крыша (скат к зрителю)
    const eU = um + 0.18, eU0 = -0.18, eV = vm + 0.22, eZ = zH - 1;
    const rZ = zH + zR + 1, rV = vm / 2;
    Q(P(eU0, rV, rZ), P(eU, rV, rZ), P(eU, eV, eZ), P(eU0, eV, eZ), roof);
    // ряды черепицы
    for (let t = 0.18; t < 1; t += 0.2) {
      const v = rV + (eV - rV) * t, z = rZ + (eZ - rZ) * t;
      Q(P(eU0, v + 0.03, z + 0.4), P(eU, v + 0.03, z + 0.4), P(eU, v - 0.03, z - 0.4), P(eU0, v - 0.03, z - 0.4), roofD);
      for (let u = eU0 + (Math.round(t * 5) % 2 ? 0.18 : 0.34); u < eU; u += 0.36) {
        Q(P(u, v - 0.03, z - 0.4), P(u + 0.05, v - 0.03, z - 0.4), P(u + 0.05, v - 0.2, z - 2.0), P(u, v - 0.2, z - 2.0), roofD);
      }
    }
    // конёк и свес
    Q(P(eU0, rV - 0.08, rZ + 1.4), P(eU, rV - 0.08, rZ + 1.4), P(eU, rV + 0.14, rZ + 0.4), P(eU0, rV + 0.14, rZ + 0.4), roofL);
    Q(P(eU0, eV + 0.1, eZ + 0.2), P(eU, eV + 0.1, eZ + 0.2), P(eU, eV - 0.02, eZ - 1.2), P(eU0, eV - 0.02, eZ - 1.2), '#7a3818');
    // боковой торец крыши
    Q(P(eU + 0.02, rV, rZ + 0.6), P(eU + 0.02, eV + 0.1, eZ + 0.4), P(eU - 0.1, eV + 0.1, eZ - 0.4), P(eU - 0.1, rV, rZ - 0.2), '#8f3f1e');

    // Труба
    if (o.chimney) {
      const cu = um * 0.34, cvv = rV * 0.9, zb = zH + zR * 0.55, zt = rZ + 9;
      Q(P(cu, cvv, zt), P(cu + 0.34, cvv, zt), P(cu + 0.34, cvv, zb), P(cu, cvv, zb), '#8a5a44');
      Q(P(cu + 0.34, cvv, zt), P(cu + 0.34, cvv + 0.28, zt), P(cu + 0.34, cvv + 0.28, zb), P(cu + 0.34, cvv, zb), '#6e4433');
      poly(c, [P(cu, cvv, zt), P(cu + 0.34, cvv, zt), P(cu + 0.34, cvv + 0.28, zt), P(cu, cvv + 0.28, zt)], '#a87058');
    }

    // Окно на правой стене
    function windowR(v0, v1, z0, z1, flowers) {
      Q(P(um, v0 - 0.04, z1 + 1), P(um, v1 + 0.04, z1 + 1), P(um, v1 + 0.04, z0 - 0.5), P(um, v0 - 0.04, z0 - 0.5), trim);
      Q(P(um, v0, z1), P(um, v1, z1), P(um, v1, z0), P(um, v0, z0), '#9fd3e6');
      Q(P(um, (v0 + v1) / 2 - 0.03, z1), P(um, (v0 + v1) / 2 + 0.03, z1), P(um, (v0 + v1) / 2 + 0.03, z0), P(um, (v0 + v1) / 2 - 0.03, z0), trim);
      Q(P(um, v0, (z0 + z1) / 2 + 0.15), P(um, v1, (z0 + z1) / 2 + 0.15), P(um, v1, (z0 + z1) / 2 - 0.15), P(um, v0, (z0 + z1) / 2 - 0.15), trim);
      c.fillStyle = '#e6f7ff'; c.fillRect(Math.round(P(um, v0 + 0.06, z1 - 2)[0]), Math.round(P(um, v0 + 0.06, z1 - 2)[1]), 2, 3);
      if (flowers) {
        Q(P(um + 0.08, v0 - 0.06, z0 - 0.5), P(um + 0.08, v1 + 0.06, z0 - 0.5), P(um + 0.08, v1 + 0.06, z0 - 3), P(um + 0.08, v0 - 0.06, z0 - 3), wood);
        for (let i = 0; i < 5; i++) {
          const p = P(um + 0.1, v0 + (v1 - v0) * (i + 0.5) / 5, z0 - 3);
          c.fillStyle = i % 2 ? '#4f9544' : ['#e0432f', '#f4e06a', '#ff8fa3'][i % 3];
          c.fillRect(Math.round(p[0]), Math.round(p[1]) - 2, 2, 3);
        }
      }
    }
    function windowL(u0, u1, z0, z1) {
      Q(P(u0 - 0.04, vm, z1 + 1), P(u1 + 0.04, vm, z1 + 1), P(u1 + 0.04, vm, z0 - 0.5), P(u0 - 0.04, vm, z0 - 0.5), trim);
      Q(P(u0, vm, z1), P(u1, vm, z1), P(u1, vm, z0), P(u0, vm, z0), '#a9d9ea');
      Q(P((u0 + u1) / 2 - 0.03, vm, z1), P((u0 + u1) / 2 + 0.03, vm, z1), P((u0 + u1) / 2 + 0.03, vm, z0), P((u0 + u1) / 2 - 0.03, vm, z0), trim);
      Q(P(u0, vm, (z0 + z1) / 2 + 0.15), P(u1, vm, (z0 + z1) / 2 + 0.15), P(u1, vm, (z0 + z1) / 2 - 0.15), P(u0, vm, (z0 + z1) / 2 - 0.15), trim);
    }
    if (o.winL !== false) windowL(um * 0.28, um * 0.68, zH * 0.42, zH * 0.78);
    if (o.winR !== false) windowR(vm * 0.12, vm * 0.42, zH * 0.42, zH * 0.78, true);

    // Дверь
    if (o.door !== false) {
      const dv0 = vm * 0.58, dv1 = vm * 0.58 + 0.38, dz = o.doorH || 12;
      Q(P(um, dv0 - 0.05, dz + 1), P(um, dv1 + 0.05, dz + 1), P(um, dv1 + 0.05, 0), P(um, dv0 - 0.05, 0), wood);
      Q(P(um, dv0, dz), P(um, dv1, dz), P(um, dv1, 0), P(um, dv0, 0), o.doorCol || '#5a3620');
      Q(P(um, dv0 + 0.13, dz - 2), P(um, dv1 - 0.13, dz - 2), P(um, dv1 - 0.13, 2), P(um, dv0 + 0.13, 2), o.doorCol ? '#7c5637' : '#70452a');
      const kp = P(um, dv1 - 0.06, dz * 0.45);
      c.fillStyle = '#ffd75e'; c.fillRect(Math.round(kp[0]), Math.round(kp[1]), 1, 1);
      // ступенька
      poly(c, [P(um, dv0 - 0.08, 0), P(um + 0.3, dv0 - 0.08, 0), P(um + 0.3, dv1 + 0.08, 0), P(um, dv1 + 0.08, 0)], '#bcae98');
      // козырёк
      const az = dz + 3;
      poly(c, [P(um, dv0 - 0.1, az + 2), P(um + 0.34, dv0 - 0.1, az - 1), P(um + 0.34, dv1 + 0.1, az - 1), P(um, dv1 + 0.1, az + 2)], roofD);
      poly(c, [P(um + 0.34, dv0 - 0.1, az - 1), P(um + 0.34, dv1 + 0.1, az - 1), P(um + 0.34, dv1 + 0.1, az - 2), P(um + 0.34, dv0 - 0.1, az - 2)], '#7a3818');
    }

    // Доп. деталь (вывеска и т.п.)
    if (o.sign) {
      const sp = P(um, vm * 0.76, zH * 0.66);
      c.fillStyle = '#6e4426'; c.fillRect(Math.round(sp[0]) - 4, Math.round(sp[1]) - 6, 10, 8);
      c.fillStyle = '#f2deb0'; c.fillRect(Math.round(sp[0]) - 3, Math.round(sp[1]) - 5, 8, 6);
      c.fillStyle = '#c27a35'; c.fillRect(Math.round(sp[0]) - 1, Math.round(sp[1]) - 4, 4, 4);
    }
  });
  return cv;
}

function buildBuildings() {
  // Дом (уровни: тот же домик, разные крыши/детали)
  const houseCfg = [
    { wallA: '#d98a4e', wallB: '#b5542b', roof: '#d06a2a', roofD: '#ad4f1f', roofL: '#e88a4a', gable: '#b8581f' },
    { wallA: '#e2a05e', wallB: '#bf6a3a', roof: '#c95f2a', roofD: '#a2481f', roofL: '#e8874a', gable: '#b04f20', chimney: true },
    { wallA: '#e8c08a', wallB: '#c98a55', roof: '#b94e2a', roofD: '#8f3a1c', roofL: '#dd7a45', gable: '#a3431f', chimney: true },
    { wallA: '#f0d2a0', wallB: '#c98a55', roof: '#8a5ab0', roofD: '#6a4190', roofL: '#a97ad0', gable: '#7448a0', chimney: true },
    { wallA: '#f2e2c0', wallB: '#d4a06a', roof: '#c9a02a', roofD: '#9a7718', roofL: '#ecc44a', gable: '#b08a20', chimney: true }
  ];
  S.houses = houseCfg.map(cfg => addOutline(isoHouse(Object.assign({ W: 86, Hc: 90, bx: 43, by: 70, um: 1.5, vm: 1.5, wall: 22, roofH: 16, hw: 16, hh: 8 }, cfg)), '#3a2617'));

  // Курятник
  S.coop = addOutline(isoHouse({ W: 64, Hc: 66, bx: 32, by: 52, um: 1.0, vm: 1.0, wall: 13, roofH: 10, wallA: '#d9b072', wallB: '#b98a4e', wallAl: '#b98f55', wallBl: '#8f6a3a', roof: '#b85a2c', roofD: '#93421f', roofL: '#d97542', trim: '#fff0d0', winL: false, winR: false, doorCol: '#4a2e18', doorH: 9 }), '#3a2617');
  // Амбар (коровник)
  S.barn = addOutline(isoHouse({ W: 96, Hc: 98, bx: 48, by: 76, um: 1.7, vm: 1.5, wall: 26, roofH: 17, wallA: '#cc5440', wallB: '#a83c2e', wallAl: '#a8402f', wallBl: '#8a2e22', roof: '#7a4a3a', roofD: '#5d3529', roofL: '#966050', trim: '#f4ead8', gable: '#b2432f', winL: true, winR: true, doorCol: '#f0e0c0', doorH: 16 }), '#3a2617');
  // Пекарня
  S.bakery = addOutline(isoHouse({ W: 86, Hc: 92, bx: 43, by: 72, um: 1.5, vm: 1.4, wall: 22, roofH: 15, wallA: '#efc47e', wallB: '#d09a52', wallAl: '#d0a35c', wallBl: '#ab7a3a', roof: '#b0462e', roofD: '#86301e', roofL: '#d4674a', trim: '#fff0d0', gable: '#a03a26', chimney: true, sign: true }), '#3a2617');
  // Теплица
  S.greenhouse = addOutline(isoHouse({ W: 86, Hc: 88, bx: 43, by: 70, um: 1.5, vm: 1.3, wall: 18, roofH: 12, wallA: '#bfe0e8', wallB: '#9cc6d4', wallAl: '#e8f6fa', wallBl: '#7da9ba', roof: '#d6eef4', roofD: '#a8cfdc', roofL: '#f2fbff', trim: '#f4f8f8', gable: '#bfe0e8', doorCol: '#7fb0bf', doorH: 11, winR: false, winL: false, chimney: false }), '#3a2617');
  // Внутренние грядки теплицы (зелень внутри стекла)
  (() => {
    const c = S.greenhouse.getContext('2d');
    c.fillStyle = '#5ea849';
    for (let i = 0; i < 14; i++) c.fillRect(24 + (i * 5) % 38, 50 + ((i * 3) % 7), 2, 3);
    c.fillStyle = '#e04a30'; c.fillRect(30, 52, 2, 2); c.fillRect(50, 55, 2, 2);
  })();

  // Колодец
  S.well = addOutline(makeSprite(46, 46, c => {
    ellPx(c, 23, 34, 14, 7, '#8a6a50');
    ellPx(c, 23, 32, 13, 6, '#9c958c');
    ellPx(c, 23, 31, 11, 5, '#b8b2a8');
    ellPx(c, 23, 31, 7, 3, '#2f4e63');
    ellPx(c, 22, 30, 5, 2, '#3f6e8c');
    c.fillStyle = '#8d867c'; c.fillRect(11, 31, 2, 2); c.fillRect(18, 35, 3, 2); c.fillRect(28, 34, 2, 2); c.fillRect(33, 30, 2, 2);
    // столбы и крыша
    c.fillStyle = '#7a4c2b'; c.fillRect(11, 12, 2, 22); c.fillRect(33, 12, 2, 22);
    poly(c, [[4, 15], [23, 3], [42, 15], [23, 10]], '#b85a2c');
    poly(c, [[4, 15], [23, 10], [42, 15], [42, 17], [23, 12], [4, 17]], '#8f3f1e');
    linePx(c, 4, 15, 23, 3, '#e0794a', 1); linePx(c, 23, 3, 42, 15, '#e0794a', 1);
    // ворот
    linePx(c, 12, 20, 34, 20, '#5d381f', 2);
    linePx(c, 23, 20, 23, 27, '#4a2e18', 1);
    c.fillStyle = '#a97b46'; c.fillRect(20, 27, 6, 5); c.fillStyle = '#6e4a24'; c.fillRect(20, 29, 6, 1);
  }), '#3a2617');

  // Пасека
  S.apiary = addOutline(makeSprite(52, 46, c => {
    const box = (x, y, w, h, col, stripe) => {
      c.fillStyle = col; c.fillRect(x, y, w, h);
      c.fillStyle = stripe; c.fillRect(x, y + Math.floor(h / 2), w, 2);
      c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(x + w - 2, y, 2, h);
      c.fillStyle = '#f2d9a8'; c.fillRect(x - 1, y - 2, w + 2, 2);
      c.fillStyle = '#3a2617'; c.fillRect(x + Math.floor(w / 2) - 1, y + h - 3, 3, 2);
    };
    box(8, 20, 13, 14, '#e8c25a', '#c9962e');
    box(24, 25, 12, 13, '#6aa6d9', '#3f7cb5');
    box(33, 16, 12, 13, '#b98ad9', '#8a5ab0');
    // цветы
    c.fillStyle = '#f4e06a'; c.fillRect(4, 35, 2, 2); c.fillRect(40, 38, 2, 2); c.fillRect(22, 39, 2, 2);
    c.fillStyle = '#5ea044'; c.fillRect(4, 37, 1, 3); c.fillRect(40, 40, 1, 3);
    c.fillStyle = '#f7d94e'; c.fillRect(16, 14, 2, 2); c.fillRect(19, 11, 2, 2); c.fillRect(30, 8, 2, 2);
    c.fillStyle = '#3a2617'; c.fillRect(16, 15, 1, 1); c.fillRect(19, 12, 1, 1);
  }), '#3a2617');

  // Мельница (корпус; крылья рисуются в игре и вращаются)
  S.mill = addOutline(makeSprite(76, 96, c => {
    // база-фундамент
    ellPx(c, 38, 82, 18, 8, '#8a6a50');
    ellPx(c, 38, 78, 16, 7, '#9a8f82');
    // корпус-трапеция
    poly(c, [[23, 80], [53, 80], [47, 34], [29, 34]], '#c99a5e');
    poly(c, [[38, 80], [53, 80], [47, 34], [38, 34]], '#ad7a44');
    // доски
    for (let y = 42; y < 80; y += 6) { poly(c, [[23 + (80 - y) * 0.1, y], [53 - (80 - y) * 0.1, y], [53 - (80 - y) * 0.1, y + 1], [23 + (80 - y) * 0.1, y + 1]], '#8f6a3a'); }
    // каменный низ
    poly(c, [[22, 80], [54, 80], [53, 66], [23, 66]], '#9c958c');
    poly(c, [[38, 80], [54, 80], [53, 66], [38, 66]], '#7e7870');
    c.fillStyle = '#6e6860'; c.fillRect(28, 70, 3, 2); c.fillRect(44, 73, 4, 2); c.fillRect(34, 76, 3, 2);
    // дверь
    c.fillStyle = '#6e4426'; c.fillRect(33, 56, 10, 14); c.fillStyle = '#4a2e18'; c.fillRect(34, 58, 8, 12);
    c.fillStyle = '#ffd75e'; c.fillRect(40, 64, 1, 2);
    // окошко
    c.fillStyle = '#f2d9a8'; c.fillRect(35, 42, 6, 7); c.fillStyle = '#9fd3e6'; c.fillRect(36, 43, 4, 5);
    // колпак
    poly(c, [[25, 34], [51, 34], [44, 22], [32, 22]], '#b0462e');
    poly(c, [[38, 34], [51, 34], [44, 22], [38, 22]], '#8f3624');
    poly(c, [[31, 22], [45, 22], [38, 10]], '#c9583a');
  }), '#3a2617');
  S.millHub = { x: 38, y: 28 };

  // Машина (синий пикап как на 2-м скрине)
  S.car = addOutline(makeSprite(40, 26, c => {
    c.fillStyle = '#33578f'; c.fillRect(4, 12, 30, 7);
    c.fillStyle = '#3f6bb0'; c.fillRect(4, 10, 28, 7);
    c.fillStyle = '#4f7fc9'; c.fillRect(9, 5, 14, 6);
    c.fillStyle = '#a8d4f0'; c.fillRect(10, 6, 5, 4); c.fillRect(17, 6, 5, 4);
    c.fillStyle = '#e6f7ff'; c.fillRect(11, 6, 2, 2); c.fillRect(18, 6, 2, 2);
    c.fillStyle = '#5d8fd6'; c.fillRect(9, 4, 14, 2);
    c.fillStyle = '#6c9ce0'; c.fillRect(24, 9, 9, 2);
    c.fillStyle = '#8fb6ea'; c.fillRect(25, 10, 7, 1);
    // кузов
    c.fillStyle = '#2b4a7c'; c.fillRect(28, 10, 7, 3);
    // фары и бампер
    c.fillStyle = '#ffe27a'; c.fillRect(35, 12, 2, 2); c.fillRect(4, 12, 2, 2);
    c.fillStyle = '#c9d2de'; c.fillRect(3, 16, 3, 2); c.fillRect(34, 16, 4, 2);
    // колёса
    for (const wx of [8, 26]) {
      c.fillStyle = '#1f2026'; c.fillRect(wx, 17, 7, 6);
      c.fillStyle = '#3a3c46'; c.fillRect(wx + 1, 18, 5, 4);
      c.fillStyle = '#9aa0aa'; c.fillRect(wx + 2, 19, 3, 2);
    }
  }), '#1c2536');
}

// ======================= ЖИВОТНЫЕ И ФЕРМЕР =======================
function buildActors() {
  // Курица (2 кадра)
  for (let f = 0; f < 2; f++) {
    S.chickens.push(addOutline(makeSprite(14, 14, c => {
      c.fillStyle = '#f4f1e4'; c.fillRect(3, 5, 8, 5);
      c.fillStyle = '#ffffff'; c.fillRect(4, 4, 6, 2);
      c.fillStyle = '#d9d4c2'; c.fillRect(3, 8, 7, 2);
      c.fillStyle = '#f4f1e4'; c.fillRect(9, 2, 3, 4);       // голова
      c.fillStyle = '#e0432f'; c.fillRect(9, 1, 3, 1); c.fillRect(12, 3, 1, 1); // гребень
      c.fillStyle = '#f2b23a'; c.fillRect(12, 4, 1, 1);      // клюв
      c.fillStyle = '#e0432f'; c.fillRect(11, 5, 1, 1);      // бородка
      c.fillStyle = '#1f2026'; c.fillRect(10, 3, 1, 1);      // глаз
      c.fillStyle = '#d9d4c2'; c.fillRect(1, 6, 2, 2);       // хвост
      c.fillStyle = '#f2b23a';
      if (f === 0) { c.fillRect(5, 10, 1, 2); c.fillRect(8, 10, 1, 2); }
      else { c.fillRect(4, 10, 1, 2); c.fillRect(9, 10, 1, 2); }
    }), '#3a2c1c'));
  }

  // Корова (статичная, смотрит вправо)
  S.cow = addOutline(makeSprite(28, 22, c => {
    c.fillStyle = '#f2efe6'; c.fillRect(3, 6, 19, 10);
    c.fillStyle = '#e2ddd0'; c.fillRect(3, 12, 19, 4);
    c.fillStyle = '#2f2a26'; c.fillRect(6, 7, 5, 4); c.fillRect(15, 10, 5, 5); c.fillRect(11, 6, 3, 3);
    c.fillStyle = '#f2efe6'; c.fillRect(20, 3, 7, 7);          // голова
    c.fillStyle = '#e2ddd0'; c.fillRect(25, 7, 3, 3);          // морда
    c.fillStyle = '#ffb3c1'; c.fillRect(26, 9, 2, 2);
    c.fillStyle = '#1f2026'; c.fillRect(22, 5, 1, 1);
    c.fillStyle = '#e8d9b0'; c.fillRect(20, 1, 2, 3); c.fillRect(25, 1, 2, 3); // рога
    c.fillStyle = '#e0432f'; c.fillRect(21, 11, 4, 2);          // вымя-шарф? нет — пятно
    c.fillStyle = '#e2ddd0'; c.fillRect(5, 16, 3, 4); c.fillRect(9, 16, 3, 4); c.fillRect(16, 16, 3, 4); c.fillRect(20, 16, 3, 4);
    c.fillStyle = '#4a3a2c'; c.fillRect(5, 19, 3, 1); c.fillRect(9, 19, 3, 1); c.fillRect(16, 19, 3, 1); c.fillRect(20, 19, 3, 1);
    c.fillStyle = '#f4f1e4'; c.fillRect(1, 7, 3, 2);
  }), '#3a2c1c');

  // Фермер (4 кадра: 0 стойка, 1 шаг левой, 2 стойка, 3 шаг правой)
  for (let f = 0; f < 4; f++) {
    S.farmer.push(addOutline(makeSprite(18, 26, c => {
      const step = f === 1 ? -1 : f === 3 ? 1 : 0;
      // шляпа
      c.fillStyle = '#b88a34'; c.fillRect(3, 3, 12, 2);
      c.fillStyle = '#e8c25a'; c.fillRect(4, 2, 10, 2);
      c.fillStyle = '#d4a94a'; c.fillRect(6, 0, 6, 3);
      c.fillStyle = '#c99433'; c.fillRect(6, 2, 6, 1);
      // лицо
      c.fillStyle = '#f2c79a'; c.fillRect(5, 5, 8, 5);
      c.fillStyle = '#e0b184'; c.fillRect(5, 8, 8, 2);
      c.fillStyle = '#2a1f16'; c.fillRect(6, 6, 1, 2); c.fillRect(11, 6, 1, 2);
      c.fillStyle = '#c98a6a'; c.fillRect(8, 8, 2, 1);
      // рубаха
      c.fillStyle = '#d0553f'; c.fillRect(4, 10, 10, 5);
      c.fillStyle = '#b84430'; c.fillRect(4, 13, 10, 2);
      // руки
      c.fillStyle = '#d0553f'; c.fillRect(2, 10, 2, 4); c.fillRect(14, 10, 2, 4);
      c.fillStyle = '#f2c79a'; c.fillRect(2, 14, 2, 2); c.fillRect(14, 14, 2, 2);
      // комбинезон
      c.fillStyle = '#3f6bb0'; c.fillRect(5, 11, 2, 3); c.fillRect(11, 11, 2, 3);
      c.fillStyle = '#3f6bb0'; c.fillRect(5, 15, 8, 6);
      c.fillStyle = '#345a95'; c.fillRect(5, 19, 8, 2);
      c.fillStyle = '#ffd75e'; c.fillRect(7, 16, 1, 1); c.fillRect(10, 16, 1, 1);
      // ноги
      c.fillStyle = '#3f6bb0'; c.fillRect(5, 21, 3, 2 + (step < 0 ? 0 : 1)); c.fillRect(10, 21, 3, 2 + (step > 0 ? 0 : 1));
      c.fillStyle = '#5a3620'; c.fillRect(5, 23 + (step < 0 ? 0 : 1), 3, 2); c.fillRect(10, 23 + (step > 0 ? 0 : 1), 3, 2);
    }), '#2a1c12'));
  }

  // Забор
  S.fence = addOutline(makeSprite(36, 24, c => {
    const posts = [[5, 15], [16, 10.5], [27, 6]];
    // перекладины
    for (const dy of [-3, -6]) {
      linePx(c, 6, 17 + dy, 17, 12 + dy, '#b07c44', 2);
      linePx(c, 17, 12 + dy, 28, 8 + dy, '#b07c44', 2);
      linePx(c, 6, 18 + dy, 17, 13 + dy, '#8a5c30', 1);
      linePx(c, 17, 13 + dy, 28, 9 + dy, '#8a5c30', 1);
    }
    for (const [px, py] of posts) {
      c.fillStyle = '#9a6a3a'; c.fillRect(Math.round(px) - 1, Math.round(py) - 3, 3, 10);
      c.fillStyle = '#c08a52'; c.fillRect(Math.round(px) - 1, Math.round(py) - 3, 1, 9);
      c.fillStyle = '#e0b070'; c.fillRect(Math.round(px) - 1, Math.round(py) - 4, 2, 1);
      c.fillStyle = '#6e4724'; c.fillRect(Math.round(px) + 1, Math.round(py) - 2, 1, 8);
    }
  }), '#3a2617');
}

// ======================= КУЛЬТУРЫ =======================
function cropSprite(id, st) {
  const cv = makeSprite(26, 32, c => {
    const cx = 13, by = 27;
    const R = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(cx + x, by + y, w, h); };
    const G1 = '#3f7a2e', G2 = '#57a03f', G3 = '#74bc52', G4 = '#93d46a', DARK = '#2f5d26';
    const sprout = (n, hmax) => {
      for (let i = 0; i < n; i++) {
        const x = [-5, -2, 2, 5, 0][i % 5], hh2 = hmax - (i % 2);
        R(x, -hh2, 1, hh2, i % 2 ? G2 : G1);
        R(x - 1, -hh2, 1, 1, G3); R(x + 1, -hh2 + 1, 1, 1, G3);
      }
      R(-2, -1, 5, 1, DARK);
    };
    const leaf = (x, y, col) => { R(x, y, 2, 1, col); R(x + 1, y - 1, 2, 1, col); R(x - 1, y + 1, 1, 1, col); };

    if (st === 0) {
      R(-4, -2, 1, 2, G1); R(-3, -3, 1, 1, G3); R(0, -3, 1, 3, G2); R(1, -4, 1, 1, G3); R(3, -2, 1, 2, G1); R(4, -2, 1, 1, G3);
      return;
    }
    const C = CROPS[id].color;
    const cdark = { wheat: '#b58a24', carrot: '#b85410', potato: '#9a7442', tomato: '#a82a1c', strawberry: '#a82a30', corn: '#c9a41e', pumpkin: '#b85e12', sunflower: '#b8860e' }[id];

    if (id === 'wheat' || id === 'corn') {
      const H = id === 'wheat' ? [0, 7, 11, 16] : [0, 7, 12, 19];
      const n = st === 1 ? 3 : st === 2 ? 4 : 5;
      for (let i = 0; i < n; i++) {
        const x = -6 + i * 3 + (st === 3 ? (i % 2) : 0), hh2 = H[st] - (i % 2);
        R(x, -hh2, 1, hh2, i % 2 ? G1 : G2);
        R(x, -hh2 + 2, 1, 2, G3);
        leaf(x - 2, -Math.floor(hh2 * 0.45), G2); leaf(x + 2, -Math.floor(hh2 * 0.6), G3);
        if (st === 3) {
          if (id === 'wheat') { R(x - 1, -hh2 - 2, 3, 4, C); R(x, -hh2 - 3, 1, 1, '#f2d86a'); R(x - 1, -hh2, 1, 2, cdark); R(x + 1, -hh2, 1, 2, cdark); }
          else { R(x, -hh2 + 4, 2, 5, C); R(x, -hh2 + 4, 1, 5, '#ffe06a'); R(x - 1, -hh2 + 3, 1, 6, G2); R(x + 1, -hh2 + 8, 1, 2, cdark); }
        } else if (st === 2 && id === 'corn') { R(x, -hh2, 1, 3, G4); }
      }
      if (st === 3 && id === 'corn') { R(-1, -19, 1, 4, C); R(0, -18, 1, 3, '#ffe06a'); }
      R(-3, -1, 7, 1, DARK);
      return;
    }
    if (id === 'sunflower') {
      const H = [0, 8, 13, 21][st];
      if (st === 1) { R(0, -8, 1, 8, G2); leaf(-3, -5, G2); leaf(2, -6, G3); leaf(-2, -3, G1); R(-1, -1, 3, 1, DARK); return; }
      R(-1, -H, 2, H, G2); R(-1, -H, 1, H, G3);
      leaf(-5, -Math.floor(H * 0.5), G2); leaf(-6, -Math.floor(H * 0.5) - 1, G3);
      leaf(3, -Math.floor(H * 0.65), G2); leaf(4, -Math.floor(H * 0.65) - 1, G3);
      leaf(-4, -Math.floor(H * 0.28), G1); leaf(3, -Math.floor(H * 0.35), G2);
      if (st === 3) {
        R(-4, -H - 2, 9, 7, C); R(-3, -H - 3, 7, 1, C); R(-3, -H + 5, 7, 1, C); R(-5, -H, 1, 3, C); R(5, -H, 1, 3, C);
        R(-3, -H - 1, 7, 5, '#8a5a2c'); R(-2, -H, 5, 3, '#b07a3a'); R(-1, -H - 1, 3, 1, '#ffd75e');
      } else { R(-2, -H - 2, 5, 4, G4); R(-1, -H - 3, 3, 2, '#d4e87a'); }
      R(-2, -1, 5, 1, DARK);
      return;
    }
    if (id === 'pumpkin') {
      if (st === 1) { R(-4, -3, 2, 3, G2); R(2, -3, 2, 3, G1); R(-1, -5, 1, 5, G2); R(0, -6, 1, 1, G3); return; }
      if (st === 2) {
        R(-6, -4, 4, 4, G2); R(3, -4, 5, 4, G2); R(-1, -7, 1, 7, G2); R(0, -8, 2, 2, G3); R(-4, -6, 2, 2, G3); R(1, -5, 2, 2, G3);
        R(-2, -3, 3, 3, C); R(-1, -4, 2, 1, C);
        return;
      }
      R(-8, -5, 6, 5, G2); R(3, -5, 7, 5, G1); R(-3, -9, 1, 9, G2); R(4, -9, 1, 8, G2); R(6, -8, 2, 2, G3); R(-6, -7, 2, 2, G3);
      R(-6, -7, 13, 7, C); R(-7, -5, 1, 4, C); R(7, -5, 1, 4, C);
      R(-5, -8, 11, 2, '#f7a63a');
      R(-3, -6, 1, 6, cdark); R(0, -6, 1, 6, cdark); R(3, -6, 1, 6, cdark);
      R(-4, -7, 4, 1, '#ffc36a'); R(1, -7, 2, 1, '#ffc36a');
      R(-1, -11, 2, 4, G1); R(0, -12, 2, 2, G3);
      R(-6, -1, 13, 1, DARK);
      return;
    }
    if (id === 'carrot' || id === 'potato') {
      const H = id === 'carrot' ? [0, 5, 8, 10] : [0, 5, 8, 11];
      if (st === 1) { R(-3, -5, 1, 5, G1); R(-1, -6, 1, 6, G2); R(1, -5, 1, 5, G2); R(3, -4, 1, 4, G1); leaf(-1, -6, G3); return; }
      // ботва
      for (let i = 0; i < 6; i++) { const x = -5 + i * 2; R(x, -H[st] + (i % 2), 1, H[st] - (i % 2), i % 2 ? G2 : G1); R(x, -H[st] + (i % 2), 1, 2, i % 2 ? G4 : G3); }
      leaf(-4, -Math.floor(H[st] * 0.7), G3); leaf(3, -Math.floor(H[st] * 0.75), G3);
      if (id === 'carrot' && st === 3) { R(-3, -3, 6, 3, C); R(-2, -4, 4, 1, '#f79a3a'); R(-2, -1, 4, 1, cdark); R(-1, -3, 3, 1, cdark); R(-4, -2, 1, 1, C); }
      if (id === 'potato') {
        if (st === 3) { R(-5, -3, 3, 2, C); R(2, -2, 3, 2, C); R(-1, -4, 2, 2, '#f2d9a8'); R(4, -4, 2, 2, '#f2d9a8'); R(-3, -4, 1, 1, '#d4a94a'); }
        else R(-2, -2, 4, 2, '#4a3524');
      }
      R(-4, -1, 9, 1, DARK);
      return;
    }
    // tomato / strawberry — кустик с плодами
    if (st === 1) { R(-4, -4, 3, 4, G1); R(1, -5, 3, 5, G2); R(-1, -6, 2, 6, G2); R(0, -7, 2, 1, G3); return; }
    const Hh = st === 3 ? 11 : 8;
    ellPx(c, cx, by - 5, st === 3 ? 9 : 6, st === 3 ? 7 : 5, G1);
    ellPx(c, cx - 2, by - 6, st === 3 ? 7 : 5, st === 3 ? 6 : 4, G2);
    ellPx(c, cx - 4, by - 8, st === 3 ? 4 : 3, st === 3 ? 3 : 2, G3);
    R(-6, -2, 12, 2, G1);
    if (id === 'tomato') {
      if (st === 3) {
        for (const [dx, dy] of [[-5, -6], [1, -8], [4, -4], [-2, -3], [5, -9]]) { R(dx, dy, 3, 3, C); R(dx, dy, 1, 1, '#ff7a5c'); R(dx + 2, dy + 2, 1, 1, cdark); R(dx + 1, dy - 1, 1, 1, G3); }
      } else { R(-1, -10, 1, 4, G2); R(-4, -11, 2, 2, G3); R(2, -12, 2, 2, G3); }
    } else {
      if (st === 3) { for (const [dx, dy] of [[-6, -3], [-2, -5], [2, -3], [4, -6], [0, -1], [-8, -1]]) { R(dx, dy, 2, 2, C); R(dx, dy, 1, 1, '#ff8a7a'); } }
      else { R(-5, -6, 2, 2, '#ffffff'); R(1, -8, 2, 2, '#ffffff'); R(-1, -4, 2, 2, '#ffe0e6'); }
    }
    R(-5, -1, 11, 1, DARK);
  });
  return cv;
}

function buildCrops() {
  for (const id of Object.keys(CROPS)) {
    S.crops[id] = [0, 1, 2, 3].map(st => {
      const cv = cropSprite(id, st);
      if (st === 3) addOutline(cv, '#2a3d1c', 200);
      return cv;
    });
  }
}

// ======================= НОВЫЕ ЗЕМЛИ, РУДЫ, ВУЛКАН, ПОСТРОЙКИ =======================
function buildNewGround() {
  const tileset = (key, cols, n, seed) => {
    S.tiles[key] = [];
    for (let v = 0; v < n; v++) S.tiles[key].push(makeSprite(32, 16, c => {
      diamondPixels((x, y, k) => {
        const h = hash2(x, y, v + seed);
        let col = cols[Math.floor(h * cols.length) % cols.length];
        if (k > 0.84) col = cols[cols.length - 1];
        c.fillStyle = col; c.fillRect(x, y, 1, 1);
      });
      const put = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
      if (key === 'highland' && v === 1) { put(9, 6, 1, 3, '#4a7a3e'); put(11, 5, 1, 2, '#4a7a3e'); put(20, 9, 1, 2, '#4a7a3e'); }
      if (key === 'rock' && v === 0) { put(8, 5, 3, 1, '#6e7076'); put(18, 9, 4, 1, '#6e7076'); put(13, 11, 2, 1, '#a4a6ac'); }
      if (key === 'rock' && v === 2) { put(20, 5, 2, 1, '#6e7076'); put(7, 10, 3, 1, '#6e7076'); }
      if (key === 'snow' && v === 1) { put(11, 6, 2, 1, '#ffffff'); put(19, 9, 2, 1, '#ffffff'); }
      if (key === 'snow' && v === 3) { put(14, 4, 1, 1, '#ffffff'); put(8, 10, 1, 1, '#ffffff'); put(22, 7, 1, 1, '#ffffff'); }
    }));
  };
  tileset('highland', ['#5f8a4e', '#678f52', '#5b8549', '#4f7842'], 4, 101);
  tileset('rock', ['#8f9196', '#9a9ca1', '#85878c', '#77797e'], 4, 111);
  tileset('snow', ['#e8eef2', '#f2f6f8', '#dfe7ec', '#cfd9e0'], 4, 121);

  // Лава (3 кадра)
  S.tiles.lava = [];
  for (let f = 0; f < 3; f++) S.tiles.lava.push(makeSprite(32, 16, c => {
    diamondPixels((x, y, k) => {
      const n = hash2(x + f * 0.37, y, 133 + f);
      let col = n < 0.32 ? '#e0421a' : n < 0.62 ? '#ff7a1e' : n < 0.85 ? '#ffb42e' : '#b82c10';
      if (k > 0.88) col = '#8f2410';
      c.fillStyle = col; c.fillRect(x, y, 1, 1);
    });
    c.fillStyle = '#ffe27a';
    for (let i = 0; i < 6; i++) { const x = 6 + ((i * 7 + f * 5) % 20), y = 4 + ((i * 3 + f * 2) % 8); c.fillRect(x, y, 2, 1); }
  }));

  // Мост с перилами и досками
  S.tiles.bridge = [makeSprite(32, 16, c => {
    diamondPixels((x, y, k) => {
      const n = hash2(x, y, 91);
      const plank = Math.floor((x * 0.6 + y * 1.2) / 3) % 2;
      c.fillStyle = n < 0.5 ? (plank ? '#b5854e' : '#a97b46') : (plank ? '#a97b46' : '#9a6e3c');
      c.fillRect(x, y, 1, 1);
    });
    // тёмные стыки досок
    for (let d = 2; d < 30; d += 4) {
      for (let y = 0; y < 16; y++) {
        const x = d - y * 0.5;
        if (x < 0 || x > 31) continue;
        if (Math.abs(x + 0.5 - 16) / 16.05 + Math.abs(y + 0.5 - 8) / 8.05 <= 1.0) { c.fillStyle = 'rgba(70,44,20,0.55)'; c.fillRect(Math.round(x), y, 1, 1); }
      }
    }
    // перила по дальним краям
    linePx(c, 1, 8, 16, 1, '#c29058', 2);
    linePx(c, 16, 1, 31, 8, '#c29058', 2);
    linePx(c, 1, 9, 16, 2, '#6e4a24', 1);
    linePx(c, 16, 2, 31, 9, '#6e4a24', 1);
    c.fillStyle = '#8a5c30'; c.fillRect(5, 2, 2, 6); c.fillRect(15, 0, 2, 5); c.fillRect(26, 3, 2, 6);
    c.fillStyle = '#e0b070'; c.fillRect(5, 2, 2, 1); c.fillRect(15, 0, 2, 1); c.fillRect(26, 3, 2, 1);
  })];
}

function buildOresAndNewBuildings() {
  const add = (cv, col) => addOutline(cv, col || '#33363e');
  S.ores = {};
  const ORECOL = {
    coal: ['#2a2a2e', '#45454c', '#17171a'],
    iron: ['#d9a074', '#f0c09a', '#a8714a'],
    copper: ['#e07a3a', '#f5a05e', '#b0521e'],
    gold: ['#ffd75e', '#fff0a0', '#c99a20'],
    diamond: ['#8fe8f0', '#e6ffff', '#4fb6d0'],
    graphite: ['#4a4a55', '#6a6a78', '#2e2e36']
  };
  for (const kind in ORECOL) {
    const [c1, c2, c3] = ORECOL[kind];
    S.ores[kind] = add(makeSprite(26, 22, c => {
      poly(c, [[4, 19], [2, 13], [7, 7], [15, 5], [22, 10], [23, 19]], '#7c828d');
      poly(c, [[4, 19], [2, 13], [7, 7], [12, 7], [9, 19]], '#9aa1ac');
      poly(c, [[13, 7], [22, 10], [23, 19], [15, 19]], '#5e6470');
      // вкрапления руды
      const pts = kind === 'diamond' ? [[8, 9], [15, 8], [18, 13], [11, 14], [5, 15]] : kind === 'gold' ? [[7, 10], [14, 12], [18, 8], [10, 16], [5, 15], [16, 16]] : [[8, 8], [13, 11], [17, 9], [10, 14], [16, 15], [6, 13], [19, 12], [12, 17]];
      for (let i = 0; i < pts.length; i++) {
        const [px, py] = pts[i];
        c.fillStyle = i % 3 === 0 ? c2 : i % 3 === 1 ? c1 : c3;
        c.fillRect(px, py, 2, 2); c.fillRect(px + (i % 2 ? 2 : -1), py + 1, 1, 1);
      }
      if (kind === 'diamond') { c.fillStyle = '#ffffff'; c.fillRect(8, 9, 1, 1); c.fillRect(15, 8, 1, 1); c.fillRect(11, 14, 1, 1); }
      if (kind === 'gold') { c.fillStyle = '#ffffff'; c.fillRect(14, 12, 1, 1); c.fillRect(18, 8, 1, 1); }
    }), '#33363e');
  }

  // Обсидиан
  S.obsidian = add(makeSprite(26, 22, c => {
    poly(c, [[3, 19], [5, 9], [11, 4], [18, 6], [23, 13], [21, 19]], '#1c1526');
    poly(c, [[5, 9], [11, 4], [14, 8], [9, 13]], '#3a2b52');
    poly(c, [[14, 8], [18, 6], [22, 14], [15, 14]], '#2a1f3d');
    c.fillStyle = '#7a6ad0'; c.fillRect(9, 6, 2, 3); c.fillRect(16, 9, 1, 3); c.fillRect(7, 13, 2, 1); c.fillRect(18, 15, 2, 2);
    c.fillStyle = '#b0a4f0'; c.fillRect(10, 6, 1, 1); c.fillRect(16, 9, 1, 1);
  }), '#0d0a12');

  // Вулкан (большой)
  S.volcano = add(makeSprite(112, 100, c => {
    poly(c, [[2, 94], [36, 32], [45, 27], [67, 27], [76, 32], [110, 94]], '#6a5a58');
    poly(c, [[2, 94], [36, 32], [45, 27], [52, 42], [34, 94]], '#8a7870');
    poly(c, [[67, 27], [76, 32], [110, 94], [78, 94], [58, 42]], '#544844');
    // пепельная шапка
    poly(c, [[28, 46], [37, 30], [45, 27], [50, 36], [44, 46], [34, 50]], '#d8d2d0');
    // кратер
    ellPx(c, 56, 31, 17, 5, '#2a1c18');
    ellPx(c, 56, 32, 13, 3, '#ff6a1e');
    ellPx(c, 56, 32, 8, 2, '#ffc83a');
    // лавовые потоки
    linePx(c, 49, 35, 38, 64, '#ff6a1e', 3); linePx(c, 38, 64, 30, 86, '#e0421a', 2);
    linePx(c, 63, 35, 75, 60, '#ff7a1e', 2); linePx(c, 75, 60, 84, 82, '#c93010', 2);
    linePx(c, 49, 36, 38, 64, '#ffc83a', 1);
    // камни
    c.fillStyle = '#4a3e3c'; c.fillRect(22, 70, 6, 3); c.fillRect(86, 72, 5, 3); c.fillRect(70, 55, 4, 2);
  }), '#2a1c18');

  // Рыбный пруд
  S.pond = addOutline(makeSprite(84, 58, c => {
    ellPx(c, 42, 38, 39, 16, '#8a6a4a');
    ellPx(c, 42, 36, 36, 13, '#3f86bd');
    ellPx(c, 42, 35, 32, 10, '#4a97cf');
    ellPx(c, 38, 33, 21, 6, '#5aa7dc');
    ellPx(c, 35, 32, 10, 3, '#8fc6e8');
    c.fillStyle = '#bfe3f5'; c.fillRect(26, 38, 6, 1); c.fillRect(48, 40, 7, 1); c.fillRect(40, 42, 4, 1);
    // рыбки
    c.fillStyle = '#f08a3a'; c.fillRect(50, 34, 6, 2); c.fillRect(56, 33, 2, 2); c.fillRect(48, 33, 2, 3); c.fillStyle = '#2a2a2a'; c.fillRect(52, 34, 1, 1);
    c.fillStyle = '#f2d13c'; c.fillRect(26, 35, 5, 2); c.fillRect(31, 34, 2, 2); c.fillRect(24, 34, 2, 3); c.fillStyle = '#2a2a2a'; c.fillRect(28, 35, 1, 1);
    c.fillStyle = '#e8eef2'; c.fillRect(38, 39, 5, 2); c.fillRect(43, 38, 2, 2);
    // камыши
    c.fillStyle = '#4f8f3a'; c.fillRect(10, 24, 2, 12); c.fillRect(14, 20, 2, 16); c.fillRect(70, 26, 2, 10); c.fillRect(74, 24, 2, 12);
    c.fillStyle = '#8a5a2c'; c.fillRect(14, 18, 2, 4); c.fillRect(10, 22, 2, 3); c.fillRect(74, 22, 2, 3);
    // мостик
    c.fillStyle = '#a97b46'; c.fillRect(56, 44, 16, 3); c.fillStyle = '#6e4a24'; c.fillRect(56, 46, 16, 1);
    c.fillStyle = '#7a4c2b'; c.fillRect(58, 47, 2, 5); c.fillRect(68, 47, 2, 5);
  }), '#243a1c');

  // Шахта
  S.mine = addOutline(makeSprite(78, 74, c => {
    poly(c, [[2, 66], [9, 30], [25, 12], [50, 10], [67, 28], [74, 66]], '#6e6e78');
    poly(c, [[2, 66], [9, 30], [25, 12], [36, 20], [30, 66]], '#8e8e98');
    poly(c, [[50, 10], [67, 28], [74, 66], [55, 66], [44, 24]], '#55555f');
    poly(c, [[22, 66], [22, 40], [38, 29], [54, 40], [54, 66]], '#c9a06a');
    poly(c, [[27, 66], [27, 42], [38, 33], [49, 42], [49, 66]], '#231a14');
    c.fillStyle = '#3a2a1e'; c.fillRect(27, 42, 22, 2);
    c.fillStyle = '#8a5c30'; c.fillRect(24, 38, 4, 28); c.fillRect(48, 38, 4, 28); c.fillRect(22, 35, 32, 5);
    c.fillStyle = '#4a4a52'; c.fillRect(35, 66, 2, 6); c.fillRect(43, 66, 2, 6);
    c.fillStyle = '#6e6e78'; c.fillRect(37, 68, 8, 2); c.fillRect(36, 72, 10, 2);
    c.fillStyle = '#ffd75e'; c.fillRect(15, 34, 3, 3); c.fillRect(57, 30, 3, 3); c.fillRect(61, 48, 2, 2);
    c.fillStyle = '#8fe8f0'; c.fillRect(19, 20, 2, 2); c.fillRect(52, 18, 2, 2);
    c.fillStyle = '#ffd75e'; c.fillRect(36, 31, 4, 4); c.fillStyle = '#fff0a0'; c.fillRect(37, 32, 2, 2);
  }), '#26222a');

  // Сторожевая башня
  S.watchtower = addOutline(makeSprite(54, 100, c => {
    c.fillStyle = '#7a5a3a'; c.fillRect(8, 92, 38, 6);
    c.fillStyle = '#8a5c30'; c.fillRect(12, 52, 5, 42); c.fillRect(37, 52, 5, 42);
    c.fillStyle = '#6e4426'; c.fillRect(31, 52, 5, 40);
    for (let y = 60; y < 90; y += 12) { linePx(c, 14, y, 38, y + 10, '#a97b46', 2); linePx(c, 38, y, 14, y + 10, '#7a4c2b', 2); }
    c.fillStyle = '#b07c44'; c.fillRect(6, 46, 42, 7); c.fillStyle = '#7a4c2b'; c.fillRect(6, 51, 42, 3);
    for (let x = 8; x < 46; x += 8) { c.fillStyle = '#6e4426'; c.fillRect(x, 38, 3, 9); }
    c.fillStyle = '#8a5c30'; c.fillRect(6, 40, 42, 3);
    poly(c, [[2, 38], [27, 20], [52, 38]], '#b0462e');
    poly(c, [[27, 20], [52, 38], [42, 38], [27, 26]], '#8f3624');
    linePx(c, 2, 38, 27, 20, '#d4674a', 2); linePx(c, 27, 20, 52, 38, '#d4674a', 2);
    c.fillStyle = '#6e4426'; c.fillRect(26, 8, 2, 14);
    poly(c, [[28, 8], [42, 11], [28, 15]], '#ffd75e');
    c.fillStyle = '#ffd75e'; c.fillRect(24, 40, 5, 5); c.fillStyle = '#fff0a0'; c.fillRect(25, 41, 3, 2);
  }), '#2a1c12');

  // Дом сторожа
  S.guardhouse = addOutline(isoHouse({ W: 78, Hc: 88, bx: 39, by: 68, um: 1.35, vm: 1.3, wall: 18, roofH: 12, wallA: '#d8c8a0', wallB: '#b8a47a', wallAl: '#b8a67e', wallBl: '#94815a', roof: '#4f6a8a', roofD: '#3a506b', roofL: '#6f8bad', gable: '#44607e', trim: '#fff0d0', chimney: true, doorCol: '#3f5a7c', doorH: 11 }), '#3a2617');

  // Завод
  S.factory = addOutline(isoHouse({ W: 98, Hc: 104, bx: 49, by: 80, um: 1.85, vm: 1.5, wall: 24, roofH: 11, wallA: '#b5563e', wallB: '#8f3f2e', wallAl: '#93422e', wallBl: '#6e2c1e', roof: '#5c6672', roofD: '#434b55', roofL: '#7d8894', gable: '#9c4532', trim: '#e8dcc8', chimney: true, doorCol: '#4a4e55', doorH: 14, winL: false, winR: false }), '#3a2617');
  (() => {
    const c = S.factory.getContext('2d');
    // окна цеха
    c.fillStyle = '#e8dcc8'; c.fillRect(24, 60, 9, 8); c.fillRect(8, 66, 8, 7); c.fillRect(60, 68, 9, 8); c.fillRect(75, 74, 8, 7);
    c.fillStyle = '#ffe9a0'; c.fillRect(25, 61, 7, 6); c.fillRect(9, 67, 6, 5); c.fillRect(61, 69, 7, 6); c.fillRect(76, 75, 6, 5);
    c.fillStyle = '#b5563e'; c.fillRect(28, 61, 1, 6); c.fillRect(64, 69, 1,6);
  })();
  // перерисуем контур завода (после окон)
  addOutline(S.factory, '#3a2617');
}

function buildSprites() {
  buildGround();
  buildNewGround();
  buildSoil();
  buildNature();
  buildBuildings();
  buildOresAndNewBuildings();
  buildActors();
  buildCrops();
}
buildSprites();
