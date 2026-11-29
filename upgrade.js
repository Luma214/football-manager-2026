/* FOOTBALL MANAGER 2026/27
   Aktualizácia – rovnaké malé kocky, vrstvy formácie a rýchle striedanie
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

  function lastOrShortName(fullName) {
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

  // Rozdelenie 11 slotov do vizuálnych línií podľa formácie (aby CAM/ofenzíva boli vyššie než CDM/CM).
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

    // Ak príde vlastná formácia, rozdelíme ju prirodzene podľa pozícií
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
    if (typeof selectedSlot !== 'undefined') selectedSlot = null;
  };

  // Praktickejšie striedanie: kliknutie na slot v zostave vyberie/zruší slot, kliknutie na hráča z lavičky/rezervy vymení.
  window.swapPlayer = function (id) {
    if (typeof state === 'undefined' || !state) return;
    if (!Array.isArray(state.lineup)) state.lineup = [];

    const msgEl = document.getElementById('swap-message');
    const activeSlot = typeof selectedSlot !== 'undefined' ? selectedSlot : null;
    const idStr = String(id || '');

    // Ak klikol na slot v zostave
    const lineupIdx = idStr ? state.lineup.findIndex(x => String(x) === idStr) : -1;

    if (activeSlot === null) {
      if (lineupIdx >= 0) {
        if (typeof selectedSlot !== 'undefined') selectedSlot = lineupIdx;
        const p = state.players.find(x => String(x.id) === idStr);
        if (msgEl) {
          msgEl.textContent = 'Vybraný ' + (p ? p.name : 'hráč') + ' — teraz klikni na hráča z lavičky alebo rezervy (alebo znova sem pre zrušenie).';
        }
        window.renderTeam();
      } else if (msgEl) {
        msgEl.textContent = 'Najskôr klikni na hráča v zostave, ktorého chceš vymeniť.';
      }
      return;
    }

    // Druhé kliknutie na ten istý slot zruší výber
    if (lineupIdx === activeSlot) {
      if (typeof selectedSlot !== 'undefined') selectedSlot = null;
      if (msgEl) msgEl.textContent = 'Výber zrušený.';
      window.renderTeam();
      return;
    }

    if (!idStr) return;
    const targetPlayer = state.players.find(x => String(x.id) === idStr);
    if (!targetPlayer) return;

    const prevInSlot = state.lineup[activeSlot];
    if (lineupIdx >= 0) {
      state.lineup[activeSlot] = targetPlayer.id;
      state.lineup[lineupIdx] = prevInSlot;
    } else {
      state.lineup[activeSlot] = targetPlayer.id;
    }

    if (typeof selectedSlot !== 'undefined') selectedSlot = null;
    if (msgEl) {
      msgEl.textContent = 'Zaradený ' + targetPlayer.name + ' do zostavy.';
    }
    window.renderTeam();
  };

  const style = document.createElement('style');
  style.textContent = `
    #tab-team .pitch {
      background: linear-gradient(180deg, #124d32 0%, #17613f 55%, #124d32 100%) !important;
      border: 2px solid #59ad82 !important;
      border-radius: 14px !important;
      padding: 10px 6px !important;
    }
    #tab-team .pitch-row {
      display: flex !important;
      flex-direction: row !important;
      justify-content: center !important;
      align-items: center !important;
      gap: 6px !important;
      margin: 10px 0 !important;
    }
    #tab-team .slot,
    #tab-team .fm-tile {
      flex: 0 0 74px !important;
      width: 74px !important;
      height: 74px !important;
      min-width: 74px !important;
      max-width: 74px !important;
      min-height: 74px !important;
      max-height: 74px !important;
      box-sizing: border-box !important;
      display: flex !important;
      flex-direction: column !important;
      justify-content: space-between !important;
      align-items: center !important;
      background: #10261d !important;
      border: 1px solid #58a67e !important;
      border-radius: 9px !important;
      padding: 5px 4px !important;
      margin: 0 !important;
      font-size: 10px !important;
      text-align: center !important;
      cursor: pointer !important;
      overflow: hidden !important;
    }
    #tab-team .fm-tile.selected {
      border: 2px solid #ffd166 !important;
      background: #23331c !important;
    }
    #tab-team .fm-tile.warn {
      border-color: #f0ad4e !important;
    }
    #tab-team .fm-tile-top {
      width: 100%;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 9px;
      font-weight: 800;
      line-height: 1;
    }
    #tab-team .fm-tile-pos {
      color: #9be7be;
    }
    #tab-team .fm-tile-ovr {
      color: #40d98a;
      font-size: 11px;
    }
    #tab-team .fm-tile-ovr.warn-txt {
      color: #ffd166;
    }
    #tab-team .fm-tile-name {
      width: 100%;
      font-size: 9.5px;
      font-weight: 700;
      color: #f4f6fb;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      line-height: 1.15;
    }
    #tab-team .fm-tile-bot {
      width: 100%;
      font-size: 8.5px;
      color: #b7c9c0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      line-height: 1;
    }
    #tab-team .fm-tile-bot.warn-txt {
      color: #ffd166;
      font-weight: 700;
    }
    #tab-team .fm-bench-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      background: var(--panel2);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 6px 8px;
      margin: 5px 0;
    }
    #tab-team .fm-bench-main {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
      flex: 1;
    }
    #tab-team .fm-bench-ovr {
      font-size: 11px;
      font-weight: 800;
      color: var(--green);
      min-width: 22px;
    }
    #tab-team .fm-bench-pos {
      font-size: 9px;
      font-weight: 700;
      background: #111a29;
      padding: 2px 5px;
      border-radius: 5px;
      color: #d6e0f0;
    }
    #tab-team .fm-bench-name {
      font-size: 12px;
      font-weight: 700;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    #tab-team .fm-bench-age {
      font-size: 10px;
      color: var(--muted);
      white-space: nowrap;
    }
    #tab-team .fm-bench-btn {
      width: auto !important;
      margin: 0 !important;
      padding: 5px 9px !important;
      font-size: 11px !important;
      border-radius: 7px !important;
      background: #2b3c57 !important;
      color: #fff !important;
      border: 1px solid #455c82 !important;
      white-space: nowrap;
    }
    @media (max-width: 390px) {
      #tab-team .slot,
      #tab-team .fm-tile {
        flex: 0 0 66px !important;
        width: 66px !important;
        height: 68px !important;
        min-width: 66px !important;
        max-width: 66px !important;
        min-height: 68px !important;
        max-height: 68px !important;
      }
    }
  `;
  document.head.appendChild(style);

  window.playerButton = function (p) {
    const idStr = String(p.id).replace(/'/g, '&#39;');
    const ageStr = p.age ? esc(p.age) + ' r.' : '';
    return (
      '<div class="fm-bench-row">' +
        '<div class="fm-bench-main">' +
          '<span class="fm-bench-ovr">' + esc(p.ovr) + '</span>' +
          '<span class="fm-bench-pos">' + esc(p.pos) + '</span>' +
          '<span class="fm-bench-name">' + esc(p.name) + '</span>' +
          (ageStr ? '<span class="fm-bench-age">' + ageStr + '</span>' : '') +
        '</div>' +
        '<button type="button" class="fm-bench-btn" onclick="swapPlayer(\'' + idStr + '\')">Vymeniť</button>' +
      '</div>'
    );
  };

  window.renderTeam = function () {
    if (typeof state === 'undefined' || !state || !Array.isArray(state.players)) return;
    const pitch = document.getElementById('pitch-players');
    const benchEl = document.getElementById('bench');
    const resEl = document.getElementById('reserves');
    if (!pitch || !benchEl || !resEl) return;

    const roles = getFormationRoles();
    const lineup = Array.isArray(state.lineup) ? state.lineup : [];
    const rows = getLineRows(state.formation, roles);
    const activeSlot = typeof selectedSlot !== 'undefined' ? selectedSlot : null;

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
        const isSel = activeSlot === slot;

        const cls =
          'fm-tile' +
          (isSel ? ' selected' : '') +
          (fit.warn ? ' warn' : '');

        const botText = isSel
          ? 'VYBRANÝ'
          : (fit.warn
              ? '! ' + esc(p.pos)
              : (p && p.age ? esc(p.age) + ' r.' : '—'));

        html +=
          '<div class="' + cls + '" onclick="swapPlayer(\'' + idStr + '\')">' +
            '<div class="fm-tile-top">' +
              '<span class="fm-tile-pos">' + esc(role) + '</span>' +
              '<span class="fm-tile-ovr' + (fit.warn ? ' warn-txt' : '') + '">' + (p ? esc(fit.val) : '-') + '</span>' +
            '</div>' +
            '<div class="fm-tile-name">' + (p ? esc(lastOrShortName(p.name)) : 'Voľné') + '</div>' +
            '<div class="fm-tile-bot' + (isSel || fit.warn ? ' warn-txt' : '') + '">' + botText + '</div>' +
          '</div>';
      }
      html += '</div>';
    });

    pitch.innerHTML = html;

    const bench = getClubSquad()
      .filter(p => !lineup.some(id => String(id) === String(p.id)))
      .sort((a, b) => (Number(b.ovr) || 0) - (Number(a.ovr) || 0));

    benchEl.innerHTML =
      bench.slice(0, 7).map(p => window.playerButton(p)).join('') ||
      "<p class='muted'>Lavička je prázdna.</p>";

    resEl.innerHTML =
      bench.slice(7).map(p => window.playerButton(p)).join('') ||
      "<p class='muted'>Žiadni ďalší hráči.</p>";
  };

  const prevSquad = window.renderSquad;
  if (typeof prevSquad === 'function') {
    window.renderSquad = function () {
      getClubSquad().forEach(p => { p.price = window.estimateValue(p); });
      prevSquad();
    };
  }

  const prevMarket = window.renderMarket;
  if (typeof prevMarket === 'function') {
    window.renderMarket = function () {
      if (typeof state !== 'undefined' && state && Array.isArray(state.players)) {
        state.players.forEach(p => { p.price = window.estimateValue(p); });
      }
      prevMarket();
    };
  }
})();
