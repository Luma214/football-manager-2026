/* FOOTBALL MANAGER 2026/27
   Aktualizácia – jednotné kartičky, striedačka + rezervy + výmeny medzi nimi,
   modernejší dizajn celej hry a úvodné menu s tlačidlom "Hrať" a podpisom autora.
*/
(function () {
  'use strict';

  const SEASON_DATE = new Date(2026, 8, 12);

  function esc(v) {
    return String(v ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[c]));
  }

  function shortName(fullName) {
    const clean = String(fullName || '').trim();
    if (!clean) return 'Voľné';
    const parts = clean.split(/\s+/);
    const last = parts[parts.length - 1];
    if (last.length <= 11) return last;
    return clean.slice(0, 10) + '…';
  }

  function calcAge(birthdate) {
    if (!birthdate) return 0;
    const s = String(birthdate).trim();
    let d = null;

    if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
      const p = s.slice(0, 10).split('-').map(Number);
      d = new Date(p[0], p[1] - 1, p[2]);
    } else if (/^\d{1,2}[./-]\d{1,2}[./-]\d{4}$/.test(s)) {
      const p = s.split(/[./-]/).map(Number);
      d = new Date(p[2], p[1] - 1, p[0]);
    } else {
      const parsed = new Date(s);
      if (!Number.isNaN(parsed.getTime())) {
        d = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
      }
    }

    if (!d || Number.isNaN(d.getTime()) || d > SEASON_DATE) return 0;
    let age = SEASON_DATE.getFullYear() - d.getFullYear();
    if (
      SEASON_DATE.getMonth() < d.getMonth() ||
      (SEASON_DATE.getMonth() === d.getMonth() && SEASON_DATE.getDate() < d.getDate())
    ) {
      age--;
    }
    return Math.max(0, age);
  }

  window.ageFromDate = calcAge;

  window.estimateValue = function (p) {
    const ovr = Math.max(1, Math.min(99, Number(p && p.ovr) || 1));
    const age = Number(p && p.age) || 0;
    const pot = Number(p && p.potential) || 0;
    const base = Math.pow(Math.max(1, ovr - 45), 3) * 1200;

    let ageFactor = 1;
    if (age > 0 && age <= 20) ageFactor = 1.85;
    else if (age > 0 && age <= 23) ageFactor = 1.6;
    else if (age > 0 && age <= 26) ageFactor = 1.3;
    else if (age > 0 && age <= 29) ageFactor = 1;
    else if (age > 0 && age <= 32) ageFactor = 0.7;
    else if (age > 32) ageFactor = 0.45;

    const potBonus = pot > ovr ? Math.min(1.4, 1 + (pot - ovr) * 0.035) : 1;
    return Math.max(100000, Math.round((base * ageFactor * potBonus) / 100000) * 100000);
  };

  const prevConvert = window.convertPlayers;
  if (typeof prevConvert === 'function') {
    window.convertPlayers = function (rows) {
      const players = prevConvert(rows);
      const map = new Map((rows || []).map(r => [String(r.player_id || '').trim(), r]));
      players.forEach(p => {
        const row = map.get(String(p.id));
        if (row) {
          const age = calcAge(row.birthdate);
          if (age > 0) p.age = age;
          const pot = Number(row.potential_rating ?? row.potential ?? row.potential_overall);
          if (Number.isFinite(pot) && pot >= p.ovr && pot <= 99) {
            p.potential = pot;
          }
        }
        p.price = window.estimateValue(p);
      });
      return players;
    };
  }

  function normPos(pos) {
    const k = String(pos || '').trim().toUpperCase().replace(/[_-]+/g, ' ');
    const map = {
      'GOALKEEPER': 'GK', 'GK': 'GK',
      'CB': 'CB', 'LCB': 'CB', 'RCB': 'CB', 'CENTRE BACK': 'CB', 'CENTER BACK': 'CB',
      'LB': 'LB', 'RB': 'RB', 'LWB': 'LWB', 'RWB': 'RWB',
      'CDM': 'CDM', 'CM': 'CM', 'CAM': 'CAM', 'LM': 'LM', 'RM': 'RM',
      'LW': 'LW', 'RW': 'RW', 'ST': 'ST', 'CF': 'CF'
    };
    return map[k] || k;
  }

  function posGroup(pos) {
    if (pos === 'GK') return 'GK';
    if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(pos)) return 'DEF';
    if (['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(pos)) return 'MID';
    if (['LW', 'RW', 'ST', 'CF'].includes(pos)) return 'ATT';
    return 'OTHER';
  }

  function fitRating(player, role) {
    if (!player) return { val: '—', warn: false };
    const target = normPos(role);
    const list = [player.pos]
      .concat(String(player.alt || '').split(/[,;/|]+/))
      .map(normPos)
      .filter(Boolean);

    if (list.includes(target)) {
      return { val: player.ovr, warn: false };
    }

    const g1 = posGroup(normPos(player.pos));
    const g2 = posGroup(target);
    let pen = 14;
    if (g1 === g2 && g1 !== 'OTHER') pen = 4;
    else if ((g1 === 'DEF' && g2 === 'MID') || (g1 === 'MID' && g2 === 'DEF')) pen = 9;
    else if ((g1 === 'MID' && g2 === 'ATT') || (g1 === 'ATT' && g2 === 'MID')) pen = 8;
    if (g1 === 'GK' || g2 === 'GK') pen = 28;

    return { val: Math.max(1, (Number(player.ovr) || 50) - pen), warn: true };
  }

  function getClubSquad() {
    if (typeof state === 'undefined' || !state || !Array.isArray(state.players)) return [];
    return state.players.filter(p => p.club === state.club);
  }

  function getFormationRoles() {
    const forms = (typeof FORMATIONS !== 'undefined' && FORMATIONS) || {};
    const list = forms[state.formation] || forms['4-3-3'] || ['GK','LB','CB','CB','RB','CDM','CM','CM','LW','ST','RW'];
    return list.slice(0, 11);
  }

  function getLineRows(formation, roles) {
    const map = {
      '4-3-3': [1, 4, 3, 3],
      '4-2-3-1': [1, 4, 2, 3, 1],
      '4-4-2': [1, 4, 4, 2],
      '4-1-4-1': [1, 4, 1, 4, 1],
      '4-3-2-1': [1, 4, 3, 2, 1],
      '4-2-2-2': [1, 4, 2, 2, 2],
      '3-4-3': [1, 3, 4, 3],
      '3-5-2': [1, 3, 5, 2],
      '5-3-2': [1, 5, 3, 2],
      '5-2-3': [1, 5, 2, 3],
      '4-5-1': [1, 4, 5, 1],
      '4-1-2-1-2': [1, 4, 1, 2, 1, 2]
    };

    if (map[formation]) return map[formation];

    const rows = [];
    let current = [];
    let prevTier = -1;
    const tierOf = r => {
      const p = normPos(r);
      if (p === 'GK') return 0;
      if (['LB','CB','RB','LWB','RWB'].includes(p)) return 1;
      if (p === 'CDM') return 2;
      if (['CM','LM','RM'].includes(p)) return 3;
      if (p === 'CAM') return 4;
      return 5;
    };

    roles.forEach(r => {
      const t = tierOf(r);
      if (current.length && t !== prevTier && (current.length >= 3 || t > prevTier)) {
        rows.push(current.length);
        current = [r];
      } else {
        current.push(r);
      }
      prevTier = t;
    });
    if (current.length) rows.push(current.length);
    return rows.length ? rows : [1, 4, 3, 3];
  }

  // Udržiavame poradie hráčov mimo základnej zostavy pre striedačku a rezervný tím.
  function ensureSquadOrder() {
    if (typeof state === 'undefined' || !state) return;
    if (!Array.isArray(state.lineup)) state.lineup = [];
    const squad = getClubSquad();
    const lineupSet = new Set(state.lineup.map(x => String(x)));
    const benchPool = squad
      .filter(p => !lineupSet.has(String(p.id)))
      .sort((a, b) => (Number(b.ovr) || 0) - (Number(a.ovr) || 0))
      .map(p => p.id);

    if (!Array.isArray(state.squadOrder)) {
      state.squadOrder = benchPool;
    } else {
      const existing = state.squadOrder.filter(id => !lineupSet.has(String(id)) && squad.some(p => String(p.id) === String(id)));
      const missing = benchPool.filter(id => !existing.some(e => String(e) === String(id)));
      state.squadOrder = existing.concat(missing);
    }
    return state.squadOrder;
  }

  // Stav pre výber ľubovoľného hráča (z ihriska, striedačky alebo rezerv) na výmenu.
  let selectedTarget = null; // { zone: 'lineup'|'bench'|'reserves', index: number, id: string }

  window.resetLineup = function () {
    if (typeof state === 'undefined' || !state) return;
    const squad = getClubSquad().slice();
    const roles = getFormationRoles();
    const pool = squad.slice();
    const chosen = [];

    roles.forEach(role => {
      if (!pool.length) return;
      pool.sort((a, b) => {
        const ra = Number(fitRating(a, role).val) || 0;
        const rb = Number(fitRating(b, role).val) || 0;
        return rb - ra || (Number(b.ovr) || 0) - (Number(a.ovr) || 0);
      });
      chosen.push(pool.shift().id);
    });

    state.lineup = chosen;
    state.squadOrder = null;
    ensureSquadOrder();
    selectedTarget = null;
    if (typeof selectedSlot !== 'undefined') selectedSlot = null;
  };

  window.selectOrSwap = function (zone, index, id) {
    if (typeof state === 'undefined' || !state) return;
    if (!Array.isArray(state.lineup)) state.lineup = [];
    const order = ensureSquadOrder() || [];
    const msgEl = document.getElementById('swap-message');
    const idStr = String(id || '');

    const findPlayerName = pid => {
      const pl = state.players.find(x => String(x.id) === String(pid));
      return pl ? pl.name : 'Voľné miesto';
    };

    if (!selectedTarget) {
      if (!idStr && zone !== 'lineup') return;
      selectedTarget = { zone, index: Number(index), id: idStr };
      if (zone === 'lineup' && typeof selectedSlot !== 'undefined') {
        selectedSlot = Number(index);
      }
      if (msgEl) {
        msgEl.textContent = 'Vybraný: ' + findPlayerName(idStr) + ' — klikni na iného hráča na výmenu (alebo znova na rovnakého pre zrušenie).';
      }
      window.renderTeam();
      return;
    }

    // Opätovné kliknutie na toho istého hráča zruší výber
    if (selectedTarget.zone === zone && Number(selectedTarget.index) === Number(index)) {
      selectedTarget = null;
      if (typeof selectedSlot !== 'undefined') selectedSlot = null;
      if (msgEl) msgEl.textContent = 'Výber zrušený.';
      window.renderTeam();
      return;
    }

    const a = selectedTarget;
    const b = { zone, index: Number(index), id: idStr };

    const getIdAt = item => {
      if (item.zone === 'lineup') return state.lineup[item.index] ?? null;
      return order[item.index] ?? null;
    };

    const setIdAt = (item, val) => {
      if (item.zone === 'lineup') {
        state.lineup[item.index] = val;
      } else {
        order[item.index] = val;
      }
    };

    const valA = getIdAt(a);
    const valB = getIdAt(b);

    setIdAt(a, valB);
    setIdAt(b, valA);

    // Očistíme prípadné prázdne položky v zozname náhradníkov/rezerv
    state.squadOrder = order.filter(Boolean);

    selectedTarget = null;
    if (typeof selectedSlot !== 'undefined') selectedSlot = null;
    if (msgEl) {
      msgEl.textContent = 'Vymenené: ' + findPlayerName(valA) + ' ↔ ' + findPlayerName(valB) + '.';
    }
    window.renderTeam();
  };

  // Zachováme kompatibilitu pre prípadné staré volania swapPlayer(id)
  window.swapPlayer = function (id) {
    if (typeof state === 'undefined' || !state) return;
    const idStr = String(id || '');
    const lIdx = state.lineup ? state.lineup.findIndex(x => String(x) === idStr) : -1;
    if (lIdx >= 0) {
      window.selectOrSwap('lineup', lIdx, idStr);
      return;
    }
    const order = ensureSquadOrder() || [];
    const oIdx = order.findIndex(x => String(x) === idStr);
    if (oIdx >= 0) {
      const zone = oIdx < 7 ? 'bench' : 'reserves';
      window.selectOrSwap(zone, oIdx, idStr);
    }
  };

  // Vylepšenie úvodného menu: najprv tlačidlo "Hrať" a podpis autora "Tvorca hry: Michal Erdely"
  function enhanceStartMenu() {
    const startBtn =
      document.getElementById('start-btn') ||
      document.getElementById('btn-start') ||
      Array.from(document.querySelectorAll('button')).find(b =>
        /začať|nová kariéra|hrať/i.test((b.textContent || '').trim())
      );

    const nameInput =
      document.getElementById('manager-name') ||
      document.getElementById('player-name') ||
      document.querySelector('input[type="text"]');

    const menuContainer =
      (nameInput && (nameInput.closest('.card, .panel, .box, form, section, div') || nameInput.parentElement)) ||
      (startBtn && startBtn.parentElement);

    if (!menuContainer || menuContainer.dataset.fmMenuUpgraded === '1') return;
    menuContainer.dataset.fmMenuUpgraded = '1';

    // Ak je v menu pole na meno, skryjeme ho kým používateľ neklikne na "Hrať"
    const setupBlocks = [];
    if (nameInput) {
      const row = nameInput.closest('.row, .field, .form-group, label, p, div') || nameInput;
      if (row && row !== menuContainer && !setupBlocks.includes(row)) {
        setupBlocks.push(row);
      }
    }
    Array.from(menuContainer.querySelectorAll('select, input')).forEach(el => {
      const wrap = el.closest('.row, .field, .form-group, label, p, div') || el;
      if (wrap && wrap !== menuContainer && !setupBlocks.includes(wrap) && (!startBtn || !wrap.contains(startBtn))) {
        setupBlocks.push(wrap);
      }
    });

    if (setupBlocks.length > 0 && startBtn) {
      setupBlocks.forEach(blk => {
        blk.dataset.fmSetupHidden = '1';
        blk.style.display = 'none';
      });

      const playGateBtn = document.createElement('button');
      playGateBtn.type = 'button';
      playGateBtn.className = 'fm-play-gate-btn';
      playGateBtn.textContent = 'Hrať';

      startBtn.style.display = 'none';
      startBtn.parentNode.insertBefore(playGateBtn, startBtn);

      playGateBtn.addEventListener('click', function () {
        setupBlocks.forEach(blk => {
          blk.style.display = '';
        });
        playGateBtn.style.display = 'none';
        startBtn.style.display = '';
        if (nameInput) nameInput.focus();
      });
    }

    if (!menuContainer.querySelector('.fm-author-credit')) {
      const credit = document.createElement('div');
      credit.className = 'fm-author-credit';
      credit.textContent = 'Tvorca hry: Michal Erdely';
      menuContainer.appendChild(credit);
    }
  }

  const style = document.createElement('style');
  style.textContent = `
    :root {
      --fm-bg: #0c121b;
      --fm-surface: #141d2b;
      --fm-surface-2: #1b273a;
      --fm-border: #2a3a54;
      --fm-accent: #38d989;
      --fm-accent-soft: rgba(56, 217, 137, 0.14);
      --fm-warn: #ffc857;
      --fm-text: #f3f7fc;
      --fm-muted: #93a4bc;
    }

    body {
      background: radial-gradient(circle at top, #152236 0%, var(--fm-bg) 62%) !important;
      color: var(--fm-text) !important;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
    }

    .card, .panel, .box, .menu-box {
      background: rgba(20, 29, 43, 0.92) !important;
      border: 1px solid var(--fm-border) !important;
      border-radius: 14px !important;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28) !important;
    }

    button, .btn {
      border-radius: 10px !important;
      transition: transform 0.1s ease, filter 0.15s ease, background-color 0.15s ease !important;
    }
    button:active, .btn:active {
      transform: scale(0.98) !important;
    }

    .fm-play-gate-btn {
      width: 100%;
      padding: 13px 16px;
      margin: 10px 0 6px;
      border: none;
      border-radius: 12px !important;
      background: linear-gradient(135deg, #2ec47c 0%, #1b995d 100%) !important;
      color: #07160f !important;
      font-size: 16px !important;
      font-weight: 800 !important;
      letter-spacing: 0.4px;
      cursor: pointer;
      box-shadow: 0 6px 18px rgba(46, 196, 124, 0.3);
    }

    .fm-author-credit {
      margin-top: 14px;
      padding-top: 10px;
      border-top: 1px solid rgba(147, 164, 188, 0.18);
      text-align: center;
      font-size: 12px;
      color: var(--fm-muted);
      letter-spacing: 0.2px;
    }

    /* Zjednotené kartičky vo všetkých formáciách */
    #tab-team .pitch {
      position: relative;
      background:
        linear-gradient(180deg, rgba(16, 77, 49, 0.96) 0%, rgba(22, 102, 65, 0.96) 50%, rgba(16, 77, 49, 0.96) 100%) !important;
      border: 1.5px solid rgba(114, 214, 162, 0.45) !important;
      border-radius: 16px !important;
      padding: 10px 6px !important;
      box-shadow: inset 0 0 24px rgba(0, 0, 0, 0.32) !important;
    }

    #tab-team .pitch-row {
      display: flex !important;
      flex-direction: row !important;
      flex-wrap: nowrap !important;
      justify-content: center !important;
      align-items: center !important;
      gap: 5px !important;
      margin: 9px 0 !important;
    }

    #tab-team .slot,
    #tab-team .fm-uniform-card {
      flex: 0 0 64px !important;
      width: 64px !important;
      height: 68px !important;
      min-width: 64px !important;
      max-width: 64px !important;
      min-height: 68px !important;
      max-height: 68px !important;
      box-sizing: border-box !important;
      display: flex !important;
      flex-direction: column !important;
      justify-content: space-between !important;
      align-items: center !important;
      background: rgba(12, 22, 34, 0.94) !important;
      border: 1px solid rgba(133, 219, 174, 0.38) !important;
      border-radius: 10px !important;
      padding: 5px 4px !important;
      margin: 0 !important;
      cursor: pointer !important;
      user-select: none !important;
      overflow: hidden !important;
      box-shadow: 0 3px 8px rgba(0, 0, 0, 0.25);
    }

    #tab-team .fm-uniform-card.selected {
      border: 2px solid var(--fm-warn) !important;
      background: rgba(42, 39, 18, 0.96) !important;
    }

    #tab-team .fm-uniform-card.warn {
      border-color: rgba(255, 200, 87, 0.75) !important;
    }

    #tab-team .fm-u-top {
      width: 100%;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 8.5px;
      font-weight: 800;
      line-height: 1;
    }

    #tab-team .fm-u-pos {
      color: #9be7be;
      background: rgba(155, 231, 190, 0.14);
      padding: 1px 4px;
      border-radius: 4px;
    }

    #tab-team .fm-u-ovr {
      color: var(--fm-accent);
      font-size: 10.5px;
    }

    #tab-team .fm-u-ovr.warn-txt {
      color: var(--fm-warn);
    }

    #tab-team .fm-u-name {
      width: 100%;
      text-align: center;
      font-size: 9px;
      font-weight: 700;
      color: var(--fm-text);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      line-height: 1.15;
    }

    #tab-team .fm-u-sub {
      width: 100%;
      text-align: center;
      font-size: 8px;
      color: var(--fm-muted);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      line-height: 1;
    }

    #tab-team .fm-u-sub.warn-txt {
      color: var(--fm-warn);
      font-weight: 700;
    }

    /* Kompaktné riadky striedačky a rezervného tímu */
    #tab-team .fm-squad-section-title {
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 0.3px;
      color: #cfe0f5;
      margin: 12px 0 6px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    #tab-team .fm-squad-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      background: var(--fm-surface-2);
      border: 1px solid var(--fm-border);
      border-radius: 9px;
      padding: 5px 8px;
      margin: 4px 0;
    }

    #tab-team .fm-squad-row.selected {
      border: 1.5px solid var(--fm-warn);
      background: #2b2817;
    }

    #tab-team .fm-squad-info {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
      flex: 1;
    }

    #tab-team .fm-squad-ovr {
      font-size: 11px;
      font-weight: 800;
      color: var(--fm-accent);
      background: var(--fm-accent-soft);
      padding: 2px 5px;
      border-radius: 5px;
      min-width: 24px;
      text-align: center;
    }

    #tab-team .fm-squad-pos {
      font-size: 9px;
      font-weight: 700;
      color: #d7e3f4;
      background: #0e1622;
      padding: 2px 5px;
      border-radius: 5px;
    }

    #tab-team .fm-squad-name {
      font-size: 11.5px;
      font-weight: 700;
      color: var(--fm-text);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    #tab-team .fm-squad-age {
      font-size: 10px;
      color: var(--fm-muted);
      white-space: nowrap;
    }

    #tab-team .fm-squad-btn {
      width: auto !important;
      margin: 0 !important;
      padding: 4px 8px !important;
      font-size: 10.5px !important;
      font-weight: 700 !important;
      border-radius: 7px !important;
      background: #283852 !important;
      color: #eef4fc !important;
      border: 1px solid #41587d !important;
      white-space: nowrap;
      cursor: pointer;
    }

    @media (max-width: 380px) {
      #tab-team .pitch-row {
        gap: 3px !important;
      }
      #tab-team .slot,
      #tab-team .fm-uniform-card {
        flex: 0 0 56px !important;
        width: 56px !important;
        height: 64px !important;
        min-width: 56px !important;
        max-width: 56px !important;
        min-height: 64px !important;
        max-height: 64px !important;
      }
    }
  `;
  document.head.appendChild(style);

  function renderSquadListRow(p, zone, index) {
    const idStr = String(p.id).replace(/'/g, '&#39;');
    const ageStr = p.age ? esc(p.age) + ' r.' : '';
    const isSel =
      selectedTarget &&
      selectedTarget.zone === zone &&
      Number(selectedTarget.index) === Number(index);

    return (
      '<div class="fm-squad-row' + (isSel ? ' selected' : '') + '">' +
        '<div class="fm-squad-info">' +
          '<span class="fm-squad-ovr">' + esc(p.ovr) + '</span>' +
          '<span class="fm-squad-pos">' + esc(p.pos) + '</span>' +
          '<span class="fm-squad-name">' + esc(p.name) + '</span>' +
          (ageStr ? '<span class="fm-squad-age">' + ageStr + '</span>' : '') +
        '</div>' +
        '<button type="button" class="fm-squad-btn" onclick="selectOrSwap(\'' + zone + '\',' + index + ',\'' + idStr + '\')">' +
          (isSel ? 'Zrušiť' : 'Vymeniť') +
        '</button>' +
      '</div>'
    );
  }

  window.playerButton = function (p) {
    const order = ensureSquadOrder() || [];
    const idx = order.findIndex(id => String(id) === String(p.id));
    const zone = idx >= 0 && idx < 7 ? 'bench' : 'reserves';
    return renderSquadListRow(p, zone, Math.max(0, idx));
  };

  window.renderTeam = function () {
    enhanceStartMenu();
    if (typeof state === 'undefined' || !state || !Array.isArray(state.players)) return;
    const pitch = document.getElementById('pitch-players');
    const benchEl = document.getElementById('bench');
    const resEl = document.getElementById('reserves');
    if (!pitch || !benchEl || !resEl) return;

    const roles = getFormationRoles();
    const lineup = Array.isArray(state.lineup) ? state.lineup : [];
    const rows = getLineRows(state.formation, roles);
    const order = ensureSquadOrder() || [];

    let html = '';
    let idx = 0;

    rows.forEach(count => {
      html += '<div class="pitch-row">';
      for (let i = 0; i < count && idx < 11; i++) {
        const slot = idx++;
        const pid = lineup[slot];
        const p = state.players.find(x => String(x.id) === String(pid));
        const role = roles[slot] || 'CM';
        const fit = fitRating(p, role);
        const idStr = p ? String(p.id).replace(/'/g, '&#39;') : '';
        const isSel =
          selectedTarget &&
          selectedTarget.zone === 'lineup' &&
          Number(selectedTarget.index) === slot;

        const cls =
          'fm-uniform-card' +
          (isSel ? ' selected' : '') +
          (fit.warn ? ' warn' : '');

        const subText = isSel
          ? 'VYBRANÝ'
          : (fit.warn
              ? '! ' + esc(p.pos)
              : (p && p.age ? esc(p.age) + ' r.' : '—'));

        html +=
          '<div class="' + cls + '" onclick="selectOrSwap(\'lineup\',' + slot + ',\'' + idStr + '\')">' +
            '<div class="fm-u-top">' +
              '<span class="fm-u-pos">' + esc(role) + '</span>' +
              '<span class="fm-u-ovr' + (fit.warn ? ' warn-txt' : '') + '">' + (p ? esc(fit.val) : '-') + '</span>' +
            '</div>' +
            '<div class="fm-u-name">' + (p ? esc(shortName(p.name)) : 'Voľné') + '</div>' +
            '<div class="fm-u-sub' + (isSel || fit.warn ? ' warn-txt' : '') + '">' + subText + '</div>' +
          '</div>';
      }
      html += '</div>';
    });

    pitch.innerHTML = html;

    const benchPlayers = [];
    const reservePlayers = [];

    order.forEach((pid, orderIdx) => {
      const pl = state.players.find(x => String(x.id) === String(pid));
      if (!pl) return;
      if (orderIdx < 7) {
        benchPlayers.push({ player: pl, index: orderIdx });
      } else {
        reservePlayers.push({ player: pl, index: orderIdx });
      }
    });

    benchEl.innerHTML =
      benchPlayers.length
        ? benchPlayers.map(item => renderSquadListRow(item.player, 'bench', item.index)).join('')
        : "<p class='muted'>Striedačka je prázdna.</p>";

    resEl.innerHTML =
      reservePlayers.length
        ? reservePlayers.map(item => renderSquadListRow(item.player, 'reserves', item.index)).join('')
        : "<p class='muted'>Rezervný tím je prázdny.</p>";
  };

  const prevSquad = window.renderSquad;
  if (typeof prevSquad === 'function') {
    window.renderSquad = function () {
      enhanceStartMenu();
      getClubSquad().forEach(p => { p.price = window.estimateValue(p); });
      prevSquad();
    };
  }

  const prevMarket = window.renderMarket;
  if (typeof prevMarket === 'function') {
    window.renderMarket = function () {
      enhanceStartMenu();
      if (typeof state !== 'undefined' && state && Array.isArray(state.players)) {
        state.players.forEach(p => { p.price = window.estimateValue(p); });
      }
      prevMarket();
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', enhanceStartMenu);
  } else {
    enhanceStartMenu();
  }
})();
