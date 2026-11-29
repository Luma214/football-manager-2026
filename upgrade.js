/* FOOTBALL MANAGER 2026/27
   Aktualizácia – moderný kompaktný dizajn zostavy, lavičky a rezerv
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
    if (clean.length <= 13) return clean;
    const parts = clean.split(/\s+/);
    if (parts.length >= 2) {
      const last = parts[parts.length - 1];
      if (last.length <= 13) return last;
      return parts[0][0] + '. ' + last;
    }
    return clean;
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

  const rowMap = {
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

  window.resetLineup = function () {
    if (typeof state === 'undefined' || !state) return;
    const squad = getClubSquad().slice();
    const forms = (typeof FORMATIONS !== 'undefined' && FORMATIONS) || {};
    const roles = (forms[state.formation] || forms['4-3-3'] || ['GK','LB','CB','CB','RB','CDM','CM','CM','LW','ST','RW']).slice(0, 11);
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

  const style = document.createElement('style');
  style.textContent = `
    .pitch {
      position: relative;
      background:
        radial-gradient(circle at 50% 50%, rgba(255,255,255,0.08) 0, rgba(255,255,255,0.08) 42px, transparent 43px),
        linear-gradient(180deg, #135436 0%, #196b45 50%, #135436 100%) !important;
      border: 2px solid rgba(167, 243, 208, 0.45) !important;
      border-radius: 16px !important;
      padding: 12px 6px !important;
      box-shadow: inset 0 0 28px rgba(0, 0, 0, 0.35);
      overflow: hidden;
    }
    .pitch::before {
      content: "";
      position: absolute;
      left: 10px;
      right: 10px;
      top: 50%;
      height: 1px;
      background: rgba(255, 255, 255, 0.16);
      pointer-events: none;
    }
    .pitch-row {
      position: relative;
      z-index: 1;
      display: flex;
      justify-content: center;
      align-items: stretch;
      gap: 6px;
      margin: 7px 0 !important;
    }
    .fm-card {
      flex: 0 1 23%;
      max-width: 96px;
      min-width: 68px;
      background: linear-gradient(160deg, rgba(16, 26, 38, 0.94), rgba(11, 19, 29, 0.96));
      border: 1px solid rgba(124, 217, 170, 0.42);
      border-radius: 11px;
      padding: 6px 5px;
      text-align: center;
      cursor: pointer;
      user-select: none;
      transition: transform 0.12s ease, border-color 0.12s ease, box-shadow 0.12s ease;
      box-shadow: 0 4px 10px rgba(0, 0, 0, 0.28);
    }
    .fm-card:active {
      transform: scale(0.96);
    }
    .fm-card.selected {
      border-color: #ffd166;
      box-shadow: 0 0 0 2px rgba(255, 209, 102, 0.75), 0 6px 14px rgba(0, 0, 0, 0.4);
      background: linear-gradient(160deg, #273422, #172219);
    }
    .fm-card.warn {
      border-color: rgba(255, 190, 92, 0.65);
    }
    .fm-card-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 3px;
      margin-bottom: 3px;
    }
    .fm-role {
      font-size: 9px;
      font-weight: 800;
      letter-spacing: 0.3px;
      padding: 1px 5px;
      border-radius: 5px;
      background: rgba(64, 217, 138, 0.18);
      color: #8ef2be;
    }
    .fm-ovr {
      font-size: 12px;
      font-weight: 800;
      color: #40d98a;
    }
    .fm-ovr.out {
      color: #ffbe5c;
    }
    .fm-name {
      font-size: 10.5px;
      font-weight: 700;
      color: #f4f7fb;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      line-height: 1.25;
    }
    .fm-meta {
      font-size: 9px;
      color: #9fb0c7;
      margin-top: 2px;
      line-height: 1.1;
    }
    .fm-meta .warn-tag {
      color: #ffbe5c;
      font-weight: 700;
    }
    .fm-bench-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      background: rgba(27, 36, 53, 0.92);
      border: 1px solid rgba(53, 67, 90, 0.95);
      border-radius: 10px;
      padding: 7px 10px;
      margin: 5px 0;
    }
    .fm-bench-left {
      display: flex;
      align-items: center;
      gap: 7px;
      min-width: 0;
      flex: 1;
    }
    .fm-bench-ovr {
      min-width: 28px;
      text-align: center;
      font-size: 12px;
      font-weight: 800;
      padding: 3px 5px;
      border-radius: 6px;
      background: rgba(64, 217, 138, 0.15);
      color: #40d98a;
    }
    .fm-bench-pos {
      font-size: 10px;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: 6px;
      background: #111a29;
      color: #c7d4e6;
    }
    .fm-bench-name {
      font-size: 13px;
      font-weight: 700;
      color: #f4f6fb;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .fm-bench-age {
      font-size: 11px;
      color: #8fa0b8;
      white-space: nowrap;
    }
    .fm-swap-btn {
      width: auto !important;
      margin: 0 !important;
      padding: 6px 10px !important;
      font-size: 11px !important;
      border-radius: 8px !important;
      background: #23334c !important;
      color: #e6eefb !important;
      border: 1px solid #3c5173 !important;
      white-space: nowrap;
    }
    @media (max-width: 400px) {
      .fm-card {
        min-width: 62px;
        padding: 5px 4px;
      }
      .fm-name {
        font-size: 9.5px;
      }
    }
  `;
  document.head.appendChild(style);

  window.playerButton = function (p) {
    const idStr = String(p.id).replace(/'/g, '&#39;');
    const ageStr = p.age ? esc(p.age) + ' r.' : '';
    return (
      '<div class="fm-bench-item">' +
        '<div class="fm-bench-left">' +
          '<span class="fm-bench-ovr">' + esc(p.ovr) + '</span>' +
          '<span class="fm-bench-pos">' + esc(p.pos) + '</span>' +
          '<span class="fm-bench-name">' + esc(p.name) + '</span>' +
          (ageStr ? '<span class="fm-bench-age">' + ageStr + '</span>' : '') +
        '</div>' +
        '<button class="fm-swap-btn" onclick="swapPlayer(\'' + idStr + '\')">Vymeniť</button>' +
      '</div>'
    );
  };

  window.renderTeam = function () {
    if (typeof state === 'undefined' || !state || !Array.isArray(state.players)) return;
    const pitch = document.getElementById('pitch-players');
    const benchEl = document.getElementById('bench');
    const resEl = document.getElementById('reserves');
    if (!pitch || !benchEl || !resEl) return;

    const forms = (typeof FORMATIONS !== 'undefined' && FORMATIONS) || {};
    const roles = (forms[state.formation] || forms['4-3-3'] || ['GK','LB','CB','CB','RB','CDM','CM','CM','LW','ST','RW']).slice(0, 11);
    const lineup = Array.isArray(state.lineup) ? state.lineup : [];
    const sizes = rowMap[state.formation] || [1, 4, 3, 3];
    const activeSlot = typeof selectedSlot !== 'undefined' ? selectedSlot : null;

    let html = '';
    let idx = 0;

    sizes.forEach(count => {
      html += '<div class="pitch-row">';
      for (let i = 0; i < count && idx < 11; i++) {
        const slot = idx++;
        const pid = lineup[slot];
        const p = state.players.find(x => String(x.id) === String(pid));
        const role = roles[slot] || 'CM';
        const fit = fitRating(p, role);
        const idStr = p ? String(p.id).replace(/'/g, '&#39;') : '';
        const isSel = activeSlot === slot;
        const classes = 'fm-card' + (isSel ? ' selected' : '') + (fit.warn ? ' warn' : '');

        const subLine = isSel
          ? '<span class="warn-tag">Vybraný</span>'
          : (fit.warn
              ? '<span class="warn-tag">⚠️ ' + esc(p.pos) + '</span>'
              : (p && p.age ? esc(p.age) + ' r.' : '—'));

        html +=
          '<div class="' + classes + '" onclick="swapPlayer(\'' + idStr + '\')">' +
            '<div class="fm-card-top">' +
              '<span class="fm-role">' + esc(role) + '</span>' +
              '<span class="fm-ovr' + (fit.warn ? ' out' : '') + '">' + (p ? esc(fit.val) : '-') + '</span>' +
            '</div>' +
            '<div class="fm-name">' + (p ? esc(shortName(p.name)) : 'Voľné') + '</div>' +
            '<div class="fm-meta">' + subLine + '</div>' +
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
