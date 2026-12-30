// ===== Интерфейс: HUD, модальные окна, управление, игровой цикл =====

function selectTool(t) {
  if (placing) { placing = null; hidePlaceBanner(); }
  state.tool = t;
  if (t !== 'hunt') expFocusWild = null;
  expPending = null;
  updateHUD();
}

function expBuyGood(g, n) {
  const def = GOODS[g];
  const price = def.buyPrice || Math.ceil(def.price * 1.3);
  const cost = price * n;
  if (state.gold < cost) { toast('Не хватает ' + (cost - state.gold) + ' 🪙', 'warn'); return; }
  state.gold -= cost; addGood(g, n);
  toast('Куплено: ' + n + ' ' + def.icon + ' ' + def.name + ' за ' + cost + ' 🪙', 'good');
  if (modalName) renderModal(); updateHUD();
}

// ======================= HUD =======================
function updateHUD() {
  if (!state) return;
  const set = (id, val) => { const el = $(id); if (el) el.textContent = val; };
  set('ui-gold', Math.floor(state.gold));
  set('ui-energy', Math.floor(state.energy));
  set('ui-emax', state.maxEnergy);
  set('ui-day', state.day);
  set('ui-time', fmtTime(state.time));
  const w = WEATHER[state.weather] || WEATHER.sunny;
  set('ui-weather', w.icon + ' ' + w.name);
  set('ui-wood', state.wood);
  set('ui-stone', state.stone);
  set('ui-def', defensePower());
  set('ui-level', state.level);
  const xp = $('ui-xp'); if (xp) xp.style.width = Math.min(100, state.xp / xpNeed(state.level) * 100) + '%';
  set('ui-hp', Math.ceil(state.hp));
  set('ui-hpmax', state.maxHp);
  const hpb = $('ui-hpbar');
  if (hpb) { hpb.style.width = Math.max(0, Math.min(100, state.hp / state.maxHp * 100)) + '%'; hpb.style.background = state.hp / state.maxHp > 0.5 ? 'linear-gradient(#9be07f,#4e9a4c)' : state.hp / state.maxHp > 0.25 ? 'linear-gradient(#ffe27a,#d99a24)' : 'linear-gradient(#ff8a75,#c0392b)'; }
  let barnCount = 0; for (const g in state.barn) barnCount += state.barn[g] || 0;
  set('ui-barn', barnCount);
  set('ui-workers', state.workers.length);
  set('ui-army', armyPower());
  // Квест
  if (state.quest < STORY.length) {
    const q = STORY[state.quest];
    set('ui-quest-title', '📖 ' + q.title);
    set('ui-quest-ch', q.ch);
    set('ui-quest-desc', q.desc);
    const pr = q.progress(state);
    set('ui-quest-prog', 'Прогресс: ' + pr[0] + ' / ' + pr[1]);
    set('ui-quest-reward', '🎁 Награда: ' + q.rewardText);
  } else {
    set('ui-quest-title', '🏆 Сюжет пройден');
    set('ui-quest-ch', 'Финал');
    set('ui-quest-desc', 'Ты — Легенда Долины Солнца! Продолжай развивать ферму: строй асфальт, исследуй пустыню и острова, собери армию и стань миллионером.');
    set('ui-quest-prog', 'Построек: ' + state.buildings.length + ' · Заработано: ' + Math.floor(state.stats.earned) + ' 🪙');
    set('ui-quest-reward', '');
  }
  // Панель инструментов
  document.querySelectorAll('.tool-btn').forEach(b => b.classList.toggle('active', b.dataset.tool === (state.tool || 'hand')));
  const sb = $('seed-bar');
  if (sb) {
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
  }
  // Панель вождения
  const dp = $('drive-panel');
  if (dp) {
    const v = expDrivenVehicle();
    if (v) {
      dp.style.display = 'flex';
      const def = VEHICLES[v.type];
      let info = def.icon + ' ' + def.name + ' · Груз: ' + expVehicleCargoCount(v) + '/' + expVehicleCapacity(v);
      if (v.type === 'tractor') info += ' · Навеска: ' + (state.attachments.active === 'none' ? 'нет' : ATTACHMENTS[state.attachments.active].icon + ' ' + ATTACHMENTS[state.attachments.active].name);
      if (v.type === 'combine') info += ' · ' + (state.vehicles.some(x => x.type === 'truck') ? 'грузовик едет следом 🚚' : 'без грузовика урожай идёт в амбар');
      if (v.type === 'excavator') info += ' · копает камни и руду под гусеницами';
      if (v.type === 'boat') info += ' · плыви к островам, E — выйти у берега';
      const dn = $('drive-name'); if (dn) dn.textContent = '🚗 За рулём: ' + info;
    } else dp.style.display = 'none';
  }
  const hintEl = $('hint');
  if (hintEl) { if (hintText) { hintEl.textContent = hintText; hintEl.style.display = 'block'; } else hintEl.style.display = 'none'; }
}

// ======================= МОДАЛЬНЫЕ ОКНА =======================
function renderModal() {
  if (!modalName) return;
  const body = $('modal-body'), title = $('modal-title');
  if (!body) return;
  let html = '';
  const A = (s) => String(s);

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
    html += '</div><h3>Корм и материалы</h3><div class="grid">';
    html += '<div class="card"><div class="card-title"><span>🌾 Солома</span><span>' + (GOODS.straw.buyPrice || 12) + ' 🪙</span></div><div class="card-sub">Корм для кур и коров. Также появляется при сборе пшеницы. В амбаре: ' + (state.barn.straw || 0) + '</div><div class="card-row"><button class="btn buy mini" onclick="expBuyGood(\'straw\',1)">Купить 1</button><button class="btn buy mini" onclick="expBuyGood(\'straw\',10)">Купить 10</button></div></div>';
    html += '<div class="card"><div class="card-title"><span>⚔️ Оружие</span><span>' + (GOODS.weapons.buyPrice || 460) + ' 🪙</span></div><div class="card-sub">Нужно для найма солдат. Дешевле ковать на оружейном заводе. На складе: ' + (state.barn.weapons || 0) + '</div><div class="card-row"><button class="btn buy mini" onclick="expBuyGood(\'weapons\',1)">Купить 1</button></div></div>';
    html += '</div><h3>Продажа из амбара</h3><div class="grid">';
    let any = false;
    for (const g in state.barn) {
      const n = state.barn[g] || 0; if (n <= 0 || !GOODS[g]) continue; any = true;
      const p = priceOf(g), m = state.prices[g];
      html += '<div class="card"><div class="card-title"><span>' + GOODS[g].icon + ' ' + GOODS[g].name + '</span><span>' + p + ' 🪙</span></div>' +
        '<div class="card-sub">В амбаре: ' + n + (CROPS[g] ? ' · цена дня ×' + (m || 1).toFixed(2) : '') + '</div>' +
        '<div class="card-row"><button class="btn sell mini" onclick="sellGood(\'' + g + '\', false)">Продать 1</button><button class="btn sell mini" onclick="sellGood(\'' + g + '\', true)">Продать все (' + (n * p) + ' 🪙)</button></div></div>';
    }
    if (!any) html += '<div class="card-sub">Амбар пуст. Собери урожай, налови рыбы, добудь руду или заведи животных!</div>';
    html += '</div>';
    if (any) html += '<div class="card-row" style="margin-top:10px"><button class="btn buy" onclick="sellAll()">💰 Продать всё</button></div>';
  }
  else if (modalName === 'build') {
    title.textContent = '🔨 Постройки';
    const disc = Math.round(expBuildDiscount() * 100);
    html += '<div class="card-sub">Выбери постройку и поставь её на свободную клетку своей фермы (не вплотную к другим зданиям). Шахта — только в горах, пруд — на траве/предгорье. ' + (disc ? 'Бригада строителей даёт скидку <b>−' + disc + '%</b>.' : 'Строители из «Людей» снижают цену построек.') + '</div><div class="grid" style="margin-top:8px">';
    for (const id in BUILDINGS) {
      const b = BUILDINGS[id], cnt = buildingCount(id), locked = state.level < b.lvl;
      const cost = buildingCost(id);
      const can = !locked && state.gold >= cost && state.wood >= (b.wood || 0) && state.stone >= (b.stone || 0);
      html += '<div class="card' + (locked ? ' locked' : '') + '"><div class="card-title"><span>' + b.icon + ' ' + b.name + '</span><span>×' + cnt + '</span></div>' +
        '<div class="card-sub">' + b.desc + '</div>' +
        '<div class="card-sub">Цена: ' + buildingCostText(id) + (b.wood ? ' · ' + b.wood + ' 🌳' : '') + (b.stone ? ' · ' + b.stone + ' ⛰' : '') + '</div>' +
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
      const n = state.barn[g] || 0; if (n <= 0 || !GOODS[g]) continue; any = true;
      html += '<div class="card"><div class="card-title"><span>' + GOODS[g].icon + ' ' + GOODS[g].name + '</span><span>' + n + ' шт.</span></div>' +
        '<div class="card-sub">Цена сейчас: ' + priceOf(g) + ' 🪙 · всего на ' + (n * priceOf(g)) + ' 🪙</div>' +
        '<div class="card-row"><button class="btn sell mini" onclick="sellGood(\'' + g + '\', false)">Продать 1</button><button class="btn sell mini" onclick="sellGood(\'' + g + '\', true)">Продать все</button></div></div>';
    }
    if (!any) html += '<div class="card-sub">Амбар пуст. Вырасти урожай, налови рыбы, добудь руду или заведи животных.</div>';
    html += '</div>';
    html += '<h3>Ресурсы и защита</h3><div class="card-row"><span class="pill">🌳 Брёвна: ' + state.wood + '</span><span class="pill">⛰ Камень: ' + state.stone + '</span><span class="pill">🏰 Защита: ' + defensePower() + ' (армия ' + armyPower() + ')</span><span class="pill">🌱 Семена: ' + Object.keys(state.seeds).reduce((a, k) => a + (state.seeds[k] || 0), 0) + '</span><span class="pill">🪵 Доски: ' + (state.barn.planks || 0) + '</span></div>';
    html += '<h3>Что где добыть</h3><div class="card-sub">🎣 Рыба — в реке и океане удочкой или в рыбном пруду. ⛏ Руда, уголь, золото, алмазы — в горах на востоке (кирка, шахта, экскаватор). 🌋 Обсидиан — на остывшей лаве у вулкана. 🏭 Слитки, сталь, доски, тушёнка, сыр и оружие — на заводах. 🦊 Мясо, кожа, зелья — с диких зверей и орков (инструмент 🏹 Охота).</div>';
  }
  else if (modalName === 'upgrades' || modalName === 'tech') {
    const tech = modalName === 'tech';
    title.textContent = tech ? '🚜 Техника и машины' : '⬆ Улучшения';
    html += tech ? '<div class="card-sub">Машины работают сами каждую ночь на твоей земле: валят лес, добывают камни и руду. Покупной транспорт (трактор, комбайн, грузовик, экскаватор, катер) и навесное оборудование — в разделе «🚜 Гараж».</div>' : '<div class="card-sub">Часть улучшений работает сама: сторожа, ночной полив, сборщик, инструменты бригады. Машины — во вкладке «Техника».</div>';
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
    const bankRate = expBankRate(state.bank > 0 ? state.bank : 500);
    const daily = state.bank > 0 ? Math.floor(state.bank * bankRate) : 0;
    html += '<h3>🏦 Банк «Долина» — чем больше вклад, тем выше ставка</h3>' +
      '<div class="card-sub">Процент начисляется каждую ночь и прибавляется к вкладу (сложный процент). Снять вклад можно в любой момент.</div>' +
      '<div class="card-row" style="margin:6px 0">' + BANK_TIERS.map(t => '<span class="pill' + (bankRate === t.rate ? ' pill-hi' : '') + '">' + t.label + '</span>').join('') + '</div>' +
      '<div class="invest-row"><span class="pill">На вкладе: ' + Math.floor(state.bank) + ' 🪙</span><span class="pill">Ставка: ' + (bankRate * 100).toFixed(1).replace('.', ',') + '% в день</span><span class="pill">Доход сегодня: +' + daily + ' 🪙</span><input class="num" id="inv-bank" type="number" min="0" value="100">' +
      '<button class="btn buy mini" onclick="bankOp(\'in\')">Положить</button><button class="btn mini" onclick="bankOp(\'out\')">Снять сумму</button><button class="btn secondary mini" onclick="bankOp(\'outAll\')">Снять всё</button></div>';
    html += '<h3>📊 Акции — дивиденды каждый день</h3><div class="grid">';
    for (const k in STOCKS) {
      const def = STOCKS[k], st = state.stocks[k]; if (!st) continue;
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
  else if (modalName === 'garage') {
    title.textContent = '🚜 Гараж и техника';
    html += '<div class="card-sub">Покупай технику и навесное оборудование. Подойди к машине и нажми <b>F</b> (или кнопку «Сесть за руль»), чтобы управлять: <b>WASD</b> — движение, <b>E</b> — выйти. По асфальту и дороге техника едет значительно быстрее!</div>';
    if (expDrivingId) html += '<div class="card-row" style="margin:8px 0"><button class="btn secondary" onclick="expExitVehicle()">🚪 Выйти из транспорта (E)</button></div>';
    html += '<h3>Транспорт</h3><div class="grid">';
    for (const type in VEHICLES) {
      const def = VEHICLES[type], owned = state.vehicles.find(v => v.type === type), needLvl = EXP_VEHICLE_LEVEL[type] || 1;
      if (owned) {
        const cap = expVehicleCapacity(owned);
        const cargo = expVehicleCargoCount(owned);
        let cargoHtml = '';
        for (const g in owned.cargo) if ((owned.cargo[g] || 0) > 0) cargoHtml += '<span class="pill">' + owned.cargo[g] + ' ' + GOODS[g].icon + ' ' + GOODS[g].name + '</span>';
        const driven = expDrivingId === owned.id;
        html += '<div class="card owned"><div class="card-title"><span>' + def.icon + ' ' + def.name + '</span><span>' + (driven ? '🚗 за рулём' : 'в гараже') + '</span></div>' +
          '<div class="card-sub">' + def.desc + '</div>' +
          '<div class="card-sub">Кузов: ' + cargo + ' / ' + cap + ' мест ' + (cargoHtml ? '<br>' + cargoHtml : '') + '</div>';
        if (type === 'tractor') {
          const att = state.attachments.active;
          html += '<div class="card-sub">Навеска: ' + (att === 'none' ? 'не установлена' : ATTACHMENTS[att].icon + ' ' + ATTACHMENTS[att].name) + '</div>';
        }
        html += '<div class="card-row">';
        if (driven) html += '<button class="btn secondary mini" onclick="expExitVehicle()">Выйти (E)</button>';
        else if (type === 'boat') html += '<button class="btn buy mini" onclick="expGoToBoat()">⛵ Прибыть к катеру и сесть</button>';
        else html += '<button class="btn buy mini" onclick="expEnterVehicle(\'' + owned.id + '\')">Сесть за руль (F)</button>';
        if (type === 'truck') {
          let truckVal = 0; for (const g in owned.cargo) truckVal += (owned.cargo[g] || 0) * (GOODS[g] ? priceOf(g) : 0);
          html += '<button class="btn sell mini" onclick="expSellTruckCargo()">💰 Продать груз (' + truckVal + ' 🪙)</button><button class="btn secondary mini" onclick="expUnloadTruckToBarn()">📦 В амбар</button>';
        }
        if (type === 'combine' && state.vehicles.some(v => v.type === 'truck')) html += '<span class="pill">Грузовик сам едет за комбайном и принимает урожай</span>';
        html += '</div></div>';
      } else {
        const locked = state.level < needLvl;
        html += '<div class="card' + (locked ? ' locked' : '') + '"><div class="card-title"><span>' + def.icon + ' ' + def.name + '</span><span>' + def.price + ' 🪙</span></div>' +
          '<div class="card-sub">' + def.desc + '</div>' +
          '<div class="card-sub">Кузов: ' + def.capacity + ' мест · Скорость: ' + def.speed + '</div>' +
          (locked ? '<div class="card-sub">🔒 Нужен ' + needLvl + ' уровень</div>' :
            '<div class="card-row"><button class="btn buy mini" onclick="expBuyVehicle(\'' + type + '\')"' + (state.gold >= def.price ? '' : ' disabled') + '>Купить</button></div>') +
          '</div>';
      }
    }
    html += '</div><h3>Навесное оборудование для трактора</h3><div class="grid">';
    for (const k in ATTACHMENTS) {
      const a = ATTACHMENTS[k], owned = !!state.attachments[k], active = state.attachments.active === k;
      html += '<div class="card' + (owned ? ' owned' : '') + '"><div class="card-title"><span>' + a.icon + ' ' + a.name + '</span><span>' + (owned ? (active ? '✅ надето' : 'куплено') : a.price + ' 🪙') + '</span></div>' +
        '<div class="card-sub">' + a.desc + '</div><div class="card-row">';
      if (!owned) html += '<button class="btn buy mini" onclick="expBuyAttachment(\'' + k + '\')"' + (state.gold >= a.price ? '' : ' disabled') + '>Купить</button>';
      else if (active) html += '<button class="btn secondary mini" onclick="expSetAttachment(\'none\')">Снять</button>';
      else html += '<button class="btn mini" onclick="expSetAttachment(\'' + k + '\')">Надеть на трактор</button>';
      html += '</div></div>';
    }
    html += '</div>';
    html += '<div class="card-row" style="margin-top:10px"><button class="btn sell" onclick="expSellAllVehicleCargo()">💰 Продать весь груз из техники</button><span class="card-sub">Цены — как на рынке, без потерь. Груз сохраняется в кузовах.</span></div>';
  }
  else if (modalName === 'people') {
    title.textContent = '🧑‍🌾 Рабочие и бригада';
    let wages = 0; for (const w of state.workers) wages += WORKER_ROLES[w.role].wage + ((w.lvl || 1) - 1) * 10;
    html += '<div class="card-sub">Рабочие трудятся каждую ночь на твоей земле и получают зарплату. Обучай их (до 5 навыка) и выдавай инструменты — <b>стальной → золотой → алмазный</b> — они работают быстрее. Улучшение «Топовые инструменты бригады» ускоряет всех.</div>';
    html += '<div class="card-row" style="margin:6px 0"><span class="pill">Рабочих: ' + state.workers.length + '</span><span class="pill">Зарплата: ' + wages + ' 🪙/день</span><span class="pill">Скидка строителей: −' + Math.round(expBuildDiscount() * 100) + '%</span><span class="pill">Бонус заводов: +' + Math.round(expFactoryBoost() * 100) + '%</span><span class="pill">Инструменты бригады: ур. ' + (state.upgrades.workTools || 0) + '</span></div>';
    html += '<h3>Нанять рабочих</h3><div class="grid">';
    for (const role in WORKER_ROLES) {
      const def = WORKER_ROLES[role], cnt = state.workers.filter(w => w.role === role).length;
      html += '<div class="card"><div class="card-title"><span>' + def.icon + ' ' + def.name + '</span><span>×' + cnt + '</span></div>' +
        '<div class="card-sub">' + def.desc + '</div>' +
        '<div class="card-sub">Наём: ' + def.hire + ' 🪙 · Зарплата: ' + def.wage + ' 🪙/день</div>' +
        '<div class="card-row"><button class="btn buy mini" onclick="expHireWorker(\'' + role + '\')"' + (state.gold >= def.hire ? '' : ' disabled') + '>Нанять за ' + def.hire + ' 🪙</button></div></div>';
    }
    html += '</div><h3>Твоя бригада</h3>';
    if (!state.workers.length) html += '<div class="card-sub">Пока никто не работает. Найми лесоруба, фермера, шахтёра, строителя или мастера завода!</div>';
    html += '<div class="grid">';
    for (const w of state.workers) {
      const def = WORKER_ROLES[w.role], tier = WORKER_TOOLS[w.tools || 0];
      const trainCost = expTrainCost(w), toolCost = expToolWorkerCost(w);
      html += '<div class="card owned"><div class="card-title"><span>' + def.icon + ' ' + w.name + '</span><span>' + def.name + '</span></div>' +
        '<div class="card-sub">Навык: <b>' + (w.lvl || 1) + ' / 5</b> · Отработано дней: ' + (w.days || 0) + ' · Скорость: <b>×' + expWorkerMult(w).toFixed(2) + '</b></div>' +
        '<div class="card-sub">Инструмент: ' + tier.name + ' (×' + tier.mult.toFixed(2) + ') · Зарплата: ' + (def.wage + ((w.lvl || 1) - 1) * 10) + ' 🪙/день</div>' +
        '<div class="card-row">' +
        ((w.lvl || 1) < 5 ? '<button class="btn buy mini" onclick="expTrainWorker(\'' + w.id + '\')"' + (state.gold >= trainCost ? '' : ' disabled') + '>🎓 Обучить (' + trainCost + ' 🪙)</button>' : '<span class="pill">🏅 Мастер своего дела</span>') +
        (toolCost != null ? '<button class="btn buy mini" onclick="expUpgradeWorkerTools(\'' + w.id + '\')"' + (state.gold >= toolCost ? '' : ' disabled') + '>🧰 ' + WORKER_TOOLS[(w.tools || 0) + 1].name + ' инструмент (' + toolCost + ' 🪙)</button>' : '<span class="pill">💎 Алмазный инструмент</span>') +
        '<button class="btn secondary mini" onclick="expFireWorker(\'' + w.id + '\')">Уволить</button>' +
        '</div></div>';
    }
    html += '</div>';
  }
  else if (modalName === 'army') {
    title.textContent = '⚔️ Оружие и армия';
    html += '<div class="card-sub">Охотничье и боевое оружие защищает фермера в диком лесу. Выбери инструмент «🏹 Охота» и кликай по зверю или орку — фермер подойдёт и атакует. Армия вместе с башнями и заборами отражает ночные налёты.</div>';
    html += '<div class="card-row" style="margin:6px 0"><span class="pill">Сила армии: ' + armyPower() + '</span><span class="pill">Общая защита: ' + defensePower() + '</span><span class="pill">Оружие на складе: ' + (state.barn.weapons || 0) + ' ⚔️</span><span class="pill">Здоровье фермера: ' + Math.ceil(state.hp) + ' / ' + state.maxHp + '</span><span class="pill">Убито дичи: ' + (state.stats.hunted || 0) + '</span></div>';
    html += '<h3>Оружие фермера</h3><div class="grid">';
    for (const id in WEAPONS) {
      const def = WEAPONS[id], owned = !!state.weaponsOwned[id], active = state.weapon === id;
      html += '<div class="card' + (owned ? ' owned' : '') + '"><div class="card-title"><span>' + def.icon + ' ' + def.name + '</span><span>' + (owned ? (active ? '✅ в руках' : 'куплено') : def.price + ' 🪙') + '</span></div>' +
        '<div class="card-sub">' + def.desc + '</div>' +
        '<div class="card-sub">Урон: <b>' + def.dmg + '</b> · Дальность: ' + def.range + ' · Перезарядка: ' + def.cd + ' с' + (owned ? '' : ' · Нужен ' + def.lvl + ' ур.') + '</div><div class="card-row">';
      if (owned) { if (active) html += '<span class="pill">Выбрано</span>'; else html += '<button class="btn buy mini" onclick="expSelectWeapon(\'' + id + '\')">Взять в руки</button>'; }
      else html += '<button class="btn buy mini" onclick="expBuyWeapon(\'' + id + '\')"' + (state.level >= def.lvl && state.gold >= def.price ? '' : ' disabled') + '>Купить за ' + def.price + ' 🪙</button>';
      html += '</div></div>';
    }
    html += '</div><h3>Армия против орков</h3><div class="grid">';
    for (const type in ARMY_TYPES) {
      const def = ARMY_TYPES[type], cnt = state.army[type] || 0, needLvl = EXP_ARMY_LVL[type] || 1;
      const can = state.level >= needLvl && state.gold >= def.gold && (state.barn.weapons || 0) >= def.weapons;
      html += '<div class="card' + (state.level < needLvl ? ' locked' : '') + '"><div class="card-title"><span>' + def.icon + ' ' + def.name + '</span><span>×' + cnt + '</span></div>' +
        '<div class="card-sub">' + def.desc + '</div>' +
        '<div class="card-sub">Наём: ' + def.gold + ' 🪙' + (def.weapons ? ' + ' + def.weapons + ' ⚔️' : '') + ' · Сила: <b>+' + def.power + '</b>' + (state.level < needLvl ? ' · 🔒 нужен ' + needLvl + ' ур.' : '') + '</div>' +
        '<div class="card-row"><button class="btn buy mini" onclick="expRecruit(\'' + type + '\')"' + (can ? '' : ' disabled') + '>Нанять</button>' +
        (cnt > 0 ? '<button class="btn secondary mini" onclick="expDisband(\'' + type + '\')">Уволить</button>' : '') + '</div></div>';
    }
    html += '</div><div class="card-sub" style="margin-top:8px">⚔️ Оружие для солдат производит <b>Оружейный завод</b>: 1 сталь + 2 🌳 (или 2 железных слитка + 1 уголь) → 1 ⚔️ за ночь, плюс бонус мастеров завода. Сталь варит металлургический завод из железного слитка и угля.</div>';
  }
  else if (modalName === 'animals') {
    title.textContent = '🐔 Животные фермы';
    html += '<div class="card-sub">Корми животных каждый вечер (кнопка «Покормить»): сытые куры утром несут яйца, коровы дают молоко. Старых животных (возраст от 6–7 дней) можно пустить на мясо и кожу или продать. Лисы воруют кур при слабой защите — ставь заборы, башни и армию.</div>';
    const bl = state.buildings.filter(b => b.t === 'coop' || b.t === 'barn');
    if (!bl.length) html += '<div class="card" style="margin-top:8px"><div class="card-sub">Пока нет курятников и коровников. Построй их в разделе «🔨 Постройки»: курятник даёт 4 курицы, коровник — 2 коровы.</div></div>';
    for (const b of bl) {
      const def = EXP_ANIMAL_DEF[b.t], list = b.animals || [];
      const young = list.filter(a => a.age < def.oldAge).length, old = list.length - young;
      html += '<h3>' + def.icon + ' ' + def.title + ' (' + b.x + ', ' + b.y + ') — ' + list.length + ' / ' + EXP_ANIMAL_MAX[b.t] + ' жив.</h3>';
      html += '<div class="card-row" style="margin-bottom:6px"><span class="pill">' + (b.fed ? '🍽 Накормлены — утром будет продукция' : '⚠ Не накормлены') + '</span><span class="pill">Молодых: ' + young + '</span><span class="pill">Старых (на мясо): ' + old + '</span>' +
        '<span class="pill">Корм: ' + (state.barn.wheat || 0) + ' 🌾 · ' + (state.barn.corn || 0) + ' 🌽 · ' + (state.barn.straw || 0) + ' 🌾сол.</span></div>';
      html += '<div class="card-row" style="margin-bottom:8px">' +
        '<button class="btn buy mini" onclick="expFeedBuilding(' + b.x + ',' + b.y + ')">🍽 Покормить (' + list.length + ' ед. корма)</button>' +
        '<button class="btn buy mini" onclick="expBuyAnimal(' + b.x + ',' + b.y + ')"' + (list.length >= EXP_ANIMAL_MAX[b.t] || state.gold < def.buy ? ' disabled' : '') + '>➕ Купить ' + def.one + ' (' + def.buy + ' 🪙)</button></div>';
      if (!list.length) { html += '<div class="card-sub">В помещении пусто — купи животных.</div>'; continue; }
      html += '<div class="grid">';
      for (let i = 0; i < list.length; i++) {
        const a = list[i], isOld = a.age >= def.oldAge;
        const price = expAnimalSellPrice(b, a);
        html += '<div class="card"><div class="card-title"><span>' + def.icon + ' ' + (b.t === 'coop' ? 'Курица' : 'Корова') + ' №' + (i + 1) + '</span><span>' + (isOld ? '👴 старая' : 'молодая') + '</span></div>' +
          '<div class="card-sub">Возраст: ' + a.age + ' дн. · ' + (isOld ? 'даёт продукт через раз, можно на мясо' : 'несёт продукт каждый день до ' + def.oldAge + ' дн.') + '</div>' +
          '<div class="card-row"><button class="btn sell mini" onclick="expSellAnimal(' + b.x + ',' + b.y + ',' + i + ')">Продать (' + price + ' 🪙)</button>' +
          '<button class="btn mini" onclick="expSlaughterAnimal(' + b.x + ',' + b.y + ',' + i + ')"' + (isOld ? '' : ' disabled title="Ещё молодая"') + '>🔪 На мясо</button></div></div>';
      }
      html += '</div>';
    }
  }
  body.innerHTML = html;
}

// ======================= ДОПОЛНИТЕЛЬНЫЙ ВВОД =======================
function expBindExtraInput() {
  window.addEventListener('keydown', e => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const k = e.key.toLowerCase();
    if (k === 'e' || k === 'у') {
      if (expDrivingId) { expExitVehicle(); e.preventDefault(); }
      return;
    }
    if (k === 'f' || k === 'а') {
      if (expDrivingId) { expDriveAction(); e.preventDefault(); return; }
      let best = null, bd = 2.7;
      for (const v of state.vehicles) { const d = Math.hypot(v.x - state.farmer.x, v.y - state.farmer.y); if (d < bd) { bd = d; best = v; } }
      if (best) {
        if (best.type === 'boat' && bd > 3.2) expGoToBoat(); else expEnterVehicle(best.id);
      } else toast('Рядом нет техники. Подойди к машине или открой «🚜 Гараж»', 'warn');
      e.preventDefault();
      return;
    }
    if (k === 'escape' && expDrivingId && !modalName && !dialogOpen) { expExitVehicle(); return; }
    const tools = { '9': 'asphalt', '0': 'hunt' };
    if (tools[k] && !modalName && !dialogOpen) selectTool(tools[k]);
  });
}

// ======================= ИГРОВОЙ ЦИКЛ =======================
function tick(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000); lastTime = now;
  if (!modalName && !expDrivingId) {
    const sp = 520 / cam.zoom * dt;
    if (keys['a'] || keys['arrowleft'] || keys['ф']) cam.x -= sp;
    if (keys['d'] || keys['arrowright'] || keys['в']) cam.x += sp;
    if (keys['w'] || keys['arrowup'] || keys['ц']) cam.y -= sp;
    if (keys['s'] || keys['arrowdown'] || keys['ы']) cam.y += sp;
    clampCam();
  }
  // время суток
  if (!dialogOpen) {
    state.time += dt * 8.3;
    if (state.time >= 22 * 60 && !warnedLate) { warnedLate = true; toast('🌙 Поздний вечер. Пора спать 🌙', 'warn'); }
    if (state.time >= 24 * 60) { state.time = 360; toast('Ты уснул на ходу...'); sleep(); }
  }
  if (expDrivingId) expUpdateDriving(dt, now); else { updateFarmer(dt, now); expUpdateTruckFollow(dt, now); }
  expUpdateWilds(dt, now);
  expHurt = Math.max(0, expHurt - dt);
  for (const s of expShotFx) s.t += dt * 1000;
  expShotFx = expShotFx.filter(s => s.t < 230);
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
  state.tool = 'hand';
  expSpawnWilds(true);
  const c = tileCenter(23, 24);
  cam.x = c.x; cam.y = c.y; cam.zoom = 1.8;
  clampCam();
  expBindExtraInput();
  const de = $('drive-exit'); if (de) de.onclick = () => expExitVehicle();
  updateHUD(); drawMini();
  if (!loaded) {
    queueDialog(STORY[0].speaker, STORY[0].intro);
    toast('Добро пожаловать на ферму! WASD — камера, колесо — зум, 1–0 — инструменты. Возле дома стоит синий пикап: подойди и нажми F, чтобы ехать');
  } else {
    toast('С возвращением! День ' + state.day + ', в кармане ' + Math.floor(state.gold) + ' 🪙');
  }
  requestAnimationFrame(tick);
}
init();
