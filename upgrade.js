/* FOOTBALL MANAGER 2026/27
   Aktualizácia – prehľadné zobrazenie zostavy, lavičky a rezerv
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

  function getRoles() {
    const forms = (typeof FORMATIONS !== 'undefined' && FORMATIONS) || {};
    const list = forms[state.formation] || forms['4-3-3'] || ['GK','LB','CB','CB','RB','CDM','CM','CM','LW','ST','RW'];
    return list.slice(0, 11);
  }

  window.resetLineup = function () {
    if (typeof state === 'undefined' || !state) return;
    const squad = getClubSquad().slice();
    const roles = getRoles();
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

    while (chosen.length < Math.min(11, squad.length)) {
      const next = squad.find(p => !chosen.includes(p.id));
      if (!next) break;
      chosen.push(next.id);
    }

    state.lineup = chosen;
    if (typeof selectedSlot !== 'undefined') selectedSlot = null;
  };

  const style = document.createElement('style');
  style.textContent = `
    .lineup-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 8px;
      margin: 10px 0;
    }
    .lineup-card {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      background: #102d22;
      border: 1px solid #65b88b;
      border-radius: 10px;
      padding: 10px 12px;
    }
    .lineup-card.selected {
      outline: 3px solid #ffe27a;
      background: #163d2e;
    }
    .lineup-meta {
      min-width: 0;
      flex: 1;
    }
    .lineup-top {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .lineup-role {
      background: #1c7549;
      color: #e9fff2;
      font-weight: 800;
      font-size: 12px;
      padding: 3px 8px;
      border-radius: 6px;
    }
    .lineup-name {
      font-weight: 700;
      font-size: 14px;
      color: #ffffff;
    }
    .lineup-sub {
      font-size: 12px;
      color: #c5e6d4;
      margin-top: 3px;
    }
    .lineup-warn {
      color: #ffd27a;
      font-weight: 700;
    }
    .lineup-action {
      width: auto;
      min-width: 96px;
      margin: 0;
      padding: 8px 10px;
      font-size: 12px;
      background: #d8f6e5;
      color: #103b26;
    }
    .bench-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      background: var(--panel2);
      border: 1px solid var(--border);
      border-radius: 9px;
      padding: 9px 11px;
      margin: 6px 0;
    }
    .bench-info {
      min-width: 0;
      flex: 1;
    }
    .bench-btn {
      width: auto;
      min-width: 112px;
      margin: 0;
      padding: 8px 10px;
      font-size: 12px;
    }
  `;
  document.head.appendChild(style);

  window.playerButton = function (p) {
    const idStr = String(p.id).replace(/'/g, '&#39;');
    const ageText = p.age ? ' • ' + esc(p.age) + ' r.' : '';
    return (
      '<div class="bench-row">' +
      '<div class="bench-info">' +
      '<b>' + esc(p.name) + '</b> ' +
      '<span class="pill">' + esc(p.pos) + '</span> ' +
      '<span class="rating">OVR ' + esc(p.ovr) + '</span>' +
      '<small>' + ageText + '</small>' +
      '</div>' +
      '<button class="dark bench-btn" onclick="swapPlayer(\'' + idStr + '\')">Vymeniť</button>' +
      '</div>'
    );
  };

  window.renderTeam = function () {
    if (typeof state === 'undefined' || !state || !Array.isArray(state.players)) return;
    const pitch = document.getElementById('pitch-players');
    const benchEl = document.getElementById('bench');
    const resEl = document.getElementById('reserves');
    if (!pitch || !benchEl || !resEl) return;

    const roles = getRoles();
    const lineup = Array.isArray(state.lineup) ? state.lineup : [];
    const activeSlot = typeof selectedSlot !== 'undefined' ? selectedSlot : null;

    let html = '<div class="lineup-grid">';
    for (let slot = 0; slot < 11; slot++) {
      const pid = lineup[slot];
      const p = state.players.find(x => String(x.id) === String(pid));
      const role = roles[slot] || 'CM';
      const fit = fitRating(p, role);
      const idStr = p ? String(p.id).replace(/'/g, '&#39;') : '';
      const selectedClass = activeSlot === slot ? ' selected' : '';
      const agePart = p && p.age ? ' • ' + esc(p.age) + ' r.' : '';
      const origPart = p ? ' • pôv. OVR ' + esc(p.ovr) : '';
      const warnPart = fit.warn ? ' • <span class="lineup-warn">⚠️ Iná pozícia</span>' : '';

      html +=
        '<div class="lineup-card' + selectedClass + '">' +
        '<div class="lineup-meta">' +
        '<div class="lineup-top">' +
        '<span class="lineup-role">' + esc(role) + '</span>' +
        '<span class="lineup-name">' + (p ? esc(p.name) : 'Voľné miesto') + '</span>' +
        '<span class="rating">' + (p ? 'Poz. ' + esc(fit.val) : '-') + '</span>' +
        '</div>' +
        '<div class="lineup-sub">' +
        (p ? (esc(p.pos) + agePart + origPart + warnPart) : 'Priraď hráča z lavičky') +
        '</div>' +
        '</div>' +
        '<button class="lineup-action" onclick="swapPlayer(\'' + idStr + '\')">' +
        (activeSlot === slot ? 'Zrušiť' : 'Vybrať') +
        '</button>' +
        '</div>';
    }
    html += '</div>';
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
