/* FOOTBALL MANAGER 2026/27
   Aktualizácia 1 – zostavy, pozície, vek a trhové hodnoty
*/
(function () {
  'use strict';

  const SEASON_DATE = new Date(2026, 8, 12);

  function safeEscape(value) {
    if (typeof window.escapeHtml === 'function') {
      return window.escapeHtml(value);
    }
    return String(value ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[c]));
  }

  function parsedBirthDate(value) {
    if (!value) return null;
    const s = String(value).trim();
    let d = null;

    if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
      const parts = s.slice(0, 10).split('-').map(Number);
      d = new Date(parts[0], parts[1] - 1, parts[2]);
    } else if (/^\d{1,2}[./-]\d{1,2}[./-]\d{4}$/.test(s)) {
      const parts = s.split(/[./-]/).map(Number);
      d = new Date(parts[2], parts[1] - 1, parts[0]);
    } else {
      const parsed = new Date(s);
      if (!Number.isNaN(parsed.getTime())) {
        d = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
      }
    }

    if (!d || Number.isNaN(d.getTime()) || d > SEASON_DATE) return null;
    return d;
  }

  function calculateAge(birthdate) {
    const d = parsedBirthDate(birthdate);
    if (!d) return 0;

    let age = SEASON_DATE.getFullYear() - d.getFullYear();

    if (
      SEASON_DATE.getMonth() < d.getMonth() ||
      (SEASON_DATE.getMonth() === d.getMonth() &&
        SEASON_DATE.getDate() < d.getDate())
    ) {
      age--;
    }

    return Math.max(0, age);
  }

  window.ageFromDate = calculateAge;

  // Trhová hodnota: rating + vek + dostupný potenciál.
  window.estimateValue = function (p) {
    const ovr = Math.max(1, Math.min(99, Number(p.ovr) || 1));
    const age = Number(p.age) || 0;
    const potential = Number(p.potential) || 0;

    const base = Math.pow(Math.max(1, ovr - 45), 3) * 1200;

    let ageFactor = 1;
    if (age > 0 && age <= 20) ageFactor = 1.85;
    else if (age > 0 && age <= 23) ageFactor = 1.6;
    else if (age > 0 && age <= 26) ageFactor = 1.3;
    else if (age > 0 && age <= 29) ageFactor = 1;
    else if (age > 0 && age <= 32) ageFactor = 0.7;
    else if (age > 32) ageFactor = 0.45;

    const potentialBonus =
      potential > ovr
        ? Math.min(1.4, 1 + (potential - ovr) * 0.035)
        : 1;

    const raw = base * ageFactor * potentialBonus;

    return Math.max(100000, Math.round(raw / 100000) * 100000);
  };

  const originalConvertPlayers = window.convertPlayers;

  if (typeof originalConvertPlayers === 'function') {
    window.convertPlayers = function (rows) {
      const players = originalConvertPlayers(rows);

      const byId = new Map(
        (rows || []).map(row => [
          String(row.player_id || '').trim(),
          row
        ])
      );

      players.forEach(p => {
        const row = byId.get(String(p.id));

        if (row) {
          const age = calculateAge(row.birthdate);
          if (age > 0) p.age = age;

          const possible = Number(
            row.potential_rating ??
            row.potential ??
            row.potential_overall
          );

          if (
            Number.isFinite(possible) &&
            possible >= p.ovr &&
            possible <= 99
          ) {
            p.potential = possible;
          }
        }

        p.price = window.estimateValue(p);
      });

      return players;
    };
  }

  const formationRows = {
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

  const positionAliases = {
    'GOALKEEPER': 'GK',
    'GK': 'GK',
    'CB': 'CB',
    'LCB': 'CB',
    'RCB': 'CB',
    'CENTRE BACK': 'CB',
    'CENTER BACK': 'CB',
    'LB': 'LB',
    'RB': 'RB',
    'LWB': 'LWB',
    'RWB': 'RWB',
    'CDM': 'CDM',
    'CM': 'CM',
    'CAM': 'CAM',
    'LM': 'LM',
    'RM': 'RM',
    'LW': 'LW',
    'RW': 'RW',
    'ST': 'ST',
    'CF': 'CF'
  };

  function normalPosition(value) {
    const key = String(value || '')
      .trim()
      .toUpperCase()
      .replace(/[_-]+/g, ' ');

    return positionAliases[key] || key;
  }

  function allPositions(p) {
    const values = [p.pos].concat(String(p.alt || '').split(/[,;/|]+/));
    return [...new Set(values.map(normalPosition).filter(Boolean))];
  }

  function positionGroup(pos) {
    if (pos === 'GK') return 'GK';
    if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(pos)) return 'DEF';
    if (['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(pos)) return 'MID';
    if (['LW', 'RW', 'ST', 'CF'].includes(pos)) return 'ATT';
    return 'OTHER';
  }

  function roleRating(player, role) {
    if (!player) {
      return { rating: '—', warning: false };
    }

    const target = normalPosition(role);
    const positions = allPositions(player);

    if (positions.includes(target)) {
      return { rating: player.ovr, warning: false };
    }

    const mainGroup = positionGroup(normalPosition(player.pos));
    const targetGroup = positionGroup(target);

    let penalty = 14;
    if (mainGroup === targetGroup && mainGroup !== 'OTHER') {
      penalty = 4;
    } else if (
      (mainGroup === 'DEF' && targetGroup === 'MID') ||
      (mainGroup === 'MID' && targetGroup === 'DEF')
    ) {
      penalty = 9;
    } else if (
      (mainGroup === 'MID' && targetGroup === 'ATT') ||
      (mainGroup === 'ATT' && targetGroup === 'MID')
    ) {
      penalty = 8;
    }

    if (mainGroup === 'GK' || targetGroup === 'GK') {
      penalty = 28;
    }

    return {
      rating: Math.max(1, Number(player.ovr) - penalty),
      warning: true
    };
  }

  window.resetLineup = function () {
    if (!state || typeof window.myPlayers !== 'function') return;
    const available = window.myPlayers().slice();
    const roles = (window.FORMATIONS && window.FORMATIONS[state.formation]) ||
      (window.FORMATIONS && window.FORMATIONS['4-3-3']) || [];
    const chosen = [];

    roles.forEach(role => {
      if (!available.length) return;
      available.sort((a, b) => {
        const scoreA = roleRating(a, role).rating;
        const scoreB = roleRating(b, role).rating;
        return scoreB - scoreA || b.ovr - a.ovr;
      });
      chosen.push(available.shift().id);
    });

    state.lineup = chosen;
    window.selectedSlot = null;
  };

  const style = document.createElement('style');
  style.textContent = `
    .pitch-row {
      align-items: stretch;
      gap: 6px;
      margin: 9px 0;
    }
    .slot {
      min-height: 91px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      gap: 3px;
      padding: 7px 4px;
      font-size: 11px;
    }
    .slot .slot-role {
      font-size: 11px;
      font-weight: 800;
      color: #b9f4d0;
    }
    .slot .slot-name {
      font-size: 10px;
      line-height: 1.2;
      overflow-wrap: anywhere;
    }
    .slot .slot-age {
      font-size: 9px;
      color: #c5d4ca;
    }
    .slot .slot-rating {
      font-size: 15px;
      font-weight: 800;
      color: #b8ffd4;
    }
    .slot .slot-rating.out {
      color: #ffd27a;
    }
    .slot .position-warning {
      font-size: 10px;
      color: #ffd27a;
      font-weight: 700;
    }
    .slot button {
      margin: 2px 0 0;
      padding: 5px 2px;
    }
    .player .player-age {
      font-size: 11px;
      color: var(--muted);
      margin-left: 5px;
    }
    @media(max-width:520px) {
      .slot {
        min-height: 88px;
        padding: 5px 2px;
      }
      .slot .slot-name {
        font-size: 9px;
      }
      .slot button {
        font-size: 9px;
      }
    }
  `;
  document.head.appendChild(style);

  window.renderTeam = function () {
    if (!state || typeof window.$ !== 'function') return;

    const roles = (window.FORMATIONS && window.FORMATIONS[state.formation]) ||
      (window.FORMATIONS && window.FORMATIONS['4-3-3']) || [];

    const players = state.lineup.map(id =>
      state.players.find(p => p.id === id)
    );

    const sizes = formationRows[state.formation] || [1, 4, 3, 3];

    let html = '';
    let index = 0;

    sizes.forEach(count => {
      html += '<div class="pitch-row">';

      for (let n = 0; n < count && index < 11; n++) {
        const slot = index++;
        const p = players[slot];
        const role = roles[slot] || 'CM';
        const result = roleRating(p, role);

        const warning = result.warning
          ? '<div class="position-warning">⚠️ Nevhodná pozícia</div>'
          : '';

        const isSelected = window.selectedSlot === slot;

        html += `
          <div class="slot ${isSelected ? 'selected' : ''}">
            <div class="slot-role">${safeEscape(role)}</div>
            <div class="slot-name">
              ${p ? safeEscape(p.name) : 'Voľné miesto'}
            </div>
            ${p ? `
              <div class="slot-age">
                ${p.age ? p.age + ' rokov' : 'Vek neznámy'}
              </div>
            ` : ''}
            <div class="slot-rating ${result.warning ? 'out' : ''}">
              ${p ? result.rating : '—'}
            </div>
            ${warning}
            <button onclick="swapPlayer('${p ? String(p.id).replace(/'/g, '&#39;') : ''}')">
              Vybrať
            </button>
          </div>
        `;
      }

      html += '</div>';
    });

    window.$('pitch-players').innerHTML = html;

    const bench = window.myPlayers()
      .filter(p => !state.lineup.includes(p.id))
      .sort((a, b) => b.ovr - a.ovr);

    window.$('bench').innerHTML =
      bench.slice(0, 7).map(p => window.playerButton(p)).join('') ||
      "<p class='muted'>Lavička je prázdna.</p>";

    window.$('reserves').innerHTML =
      bench.slice(7).map(p => window.playerButton(p)).join('') ||
      "<p class='muted'>Žiadni ďalší hráči.</p>";
  };

  window.playerButton = function (p) {
    return `
      <div class="player">
        <b>${safeEscape(p.name)}</b>
        <span class="pill">${safeEscape(p.pos)}</span>
        <span class="rating">${p.ovr}</span>
        <span class="player-age">
          ${p.age ? p.age + ' rokov' : 'Vek neznámy'}
        </span>
        <button class="dark"
          onclick="swapPlayer('${String(p.id).replace(/'/g, '&#39;')}')">
          Vybrať / vymeniť
        </button>
      </div>
    `;
  };

  const originalRenderSquad = window.renderSquad;
  if (typeof originalRenderSquad === 'function') {
    window.renderSquad = function () {
      if (state && typeof window.myPlayers === 'function') {
        window.myPlayers().forEach(p => {
          p.price = window.estimateValue(p);
        });
      }
      originalRenderSquad();
    };
  }

  const originalRenderMarket = window.renderMarket;
  if (typeof originalRenderMarket === 'function') {
    window.renderMarket = function () {
      if (state) {
        state.players.forEach(p => {
          p.price = window.estimateValue(p);
        });
      }
      originalRenderMarket();
    };
  }

  console.info('Football Manager: aktualizácia zostáv a hráčov načítaná.');
})();
