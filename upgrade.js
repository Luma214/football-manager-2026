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

  // Zachováme pôvodnú databázu a upravíme údaje hráčov po jej načítaní.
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

  // Rozloženie hráčov podľa zvolenej formácie.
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

  // Bezpečné automatické vyberanie jedenástky podľa vhodnosti na pozície.
  window.resetLineup = function () {
    if (!state || !Array.isArray(state.players)) return;
    const squad = (typeof window.myPlayers === 'function'
      ? window.myPlayers()
      : state.players.filter(p => p.club === state.club)
    ).slice();

    const formMap = window.FORMATIONS || {};
    const roles = formMap[state.formation] || formMap['4-3-3'] || [];
    const chosen = [];

    if (roles.length) {
      const available = squad.slice();
      roles.forEach(role => {
        if (!available.length) return;
        available.sort((a, b) => {
          const scoreA = roleRating(a, role).rating;
          const scoreB = roleRating(b, role).rating;
          return (Number(scoreB) || 0) - (Number(scoreA) || 0) || (Number(b.ovr) || 0) - (Number(a.ovr) || 0);
        });
        chosen.push(available.shift().id);
      });
    } else {
      chosen.push(...squad.sort((a, b) => (Number(b.ovr) || 0) - (Number(a.ovr) || 0)).slice(0, 11).map(p => p.id));
    }

    state.lineup = chosen;
    window.selectedSlot = null;
  };
