/* FOOTBALL MANAGER 2026/27 – UPDATE 3 (upgrade3.js)
   - Zmena pozície hráča v súpiske s prepočtom ratingu (bez výkričníka)
   - Kalendár ligy a pohára + simulácia po dňoch (voľno / tréning / zápas)
   - Hrateľný zápas: 1. polčas (60s) a 2. polčas (60s), štart, pauza, striedania,
     únava hráčov, udalosti (gól, asistencia, žltá/červená karta, šanca, roh, priamy kop)
   - Sekcia Tabuľky: Liga, Strelci, Asistencie, Žlté karty, Červené karty, Čisté kontá
*/
(function () {
  'use strict';

  const ALL_POS = ['GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LM', 'RM', 'LW', 'RW', 'ST'];

  let u3View = null; // 'tables' | 'calendar' | 'match' | null
  let matchTimer = null;
  let matchState = null;

  function esc(v) {
    return String(v ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function normPos(pos) {
    const k = String(pos || '').trim().toUpperCase().replace(/[_-]+/g, ' ');
    const map = {
      'GOALKEEPER': 'GK', 'GK': 'GK',
      'CB': 'CB', 'LCB': 'CB', 'RCB': 'CB', 'CENTRE BACK': 'CB', 'CENTER BACK': 'CB',
      'LB': 'LB', 'LWB': 'LB',
      'RB': 'RB', 'RWB': 'RB',
      'CDM': 'CDM', 'DEFENSIVE MIDFIELDER': 'CDM',
      'CM': 'CM', 'CENTRAL MIDFIELDER': 'CM',
      'CAM': 'CAM', 'ATTACKING MIDFIELDER': 'CAM',
      'LM': 'LM', 'LEFT MIDFIELDER': 'LM',
      'RM': 'RM', 'RIGHT MIDFIELDER': 'RM',
      'LW': 'LW', 'LEFT WINGER': 'LW',
      'RW': 'RW', 'RIGHT WINGER': 'RW',
      'ST': 'ST', 'CF': 'ST', 'FW': 'ST', 'STRIKER': 'ST', 'FORWARD': 'ST'
    };
    return map[k] || 'CM';
  }

  function posZone(pos) {
    const p = normPos(pos);
    if (p === 'GK') return 'GK';
    if (['CB', 'LB', 'RB'].includes(p)) return 'DEF';
    if (['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(p)) return 'MID';
    return 'ATT';
  }

  function calcPosPenalty(fromPos, toPos) {
    const a = normPos(fromPos);
    const b = normPos(toPos);
    if (a === b) return 0;
    if (a === 'GK' || b === 'GK') return 22;

    const z1 = posZone(a);
    const z2 = posZone(b);
    if (z1 === z2) {
      if ((a === 'LW' && b === 'ST') || (a === 'ST' && b === 'LW') || (a === 'RW' && b === 'ST') || (a === 'ST' && b === 'RW')) {
        return 3;
      }
      if ((a === 'LW' && b === 'RW') || (a === 'RW' && b === 'LW')) return 3;
      return 4;
    }
    if ((z1 === 'ATT' && z2 === 'MID') || (z1 === 'MID' && z2 === 'ATT')) return 6;
    if ((z1 === 'MID' && z2 === 'DEF') || (z1 === 'DEF' && z2 === 'MID')) return 8;
    return 12;
  }

  function ensurePlayerU3(p) {
    if (!p || typeof p !== 'object') return p;
    p.pos = normPos(p.pos || 'CM');
    if (!Number.isFinite(Number(p.baseOvr))) {
      p.baseOvr = Math.max(45, Math.min(99, Number(p.ovr) || 68));
    }
    if (!Number.isFinite(Number(p.ovr))) {
      p.ovr = p.baseOvr;
    }
    if (!Number.isFinite(Number(p.fatigue))) p.fatigue = 10; // 0 = svieži, 100 = úplne unavený
    if (!Number.isFinite(Number(p.goals))) p.goals = 0;
    if (!Number.isFinite(Number(p.assists))) p.assists = 0;
    if (!Number.isFinite(Number(p.yellowCards))) p.yellowCards = 0;
    if (!Number.isFinite(Number(p.redCards))) p.redCards = 0;
    if (!Number.isFinite(Number(p.cleanSheets))) p.cleanSheets = 0;
    if (!Number.isFinite(Number(p.apps))) p.apps = 0;
    if (!Number.isFinite(Number(p.ratingSum))) p.ratingSum = 0;
    if (!Number.isFinite(Number(p.avgRating))) p.avgRating = 6.7;
    return p;
  }

  function getClubsList() {
    const set = new Set();
    if (typeof state !== 'undefined' && state) {
      if (state.club) set.add(state.club);
      if (Array.isArray(state.clubs)) {
        state.clubs.forEach(c => {
          if (typeof c === 'string') set.add(c);
          else if (c && c.name) set.add(c.name);
        });
      }
      if (Array.isArray(state.players)) {
        state.players.forEach(p => { if (p && p.club) set.add(p.club); });
      }
    }
    const defaults = [
      'FC Barcelona', 'Real Madrid', 'Atlético Madrid', 'Deportivo Alavés',
      'Real Betis', 'Real Sociedad', 'Athletic Club', 'Villarreal',
      'Valencia', 'Sevilla', 'Girona', 'Celta Vigo'
    ];
    defaults.forEach(d => {
      if (set.size < 12) set.add(d);
    });
    return Array.from(set);
  }

  function ensureLeagueAndCalendar() {
    if (typeof state === 'undefined' || !state) return;
    if (Array.isArray(state.players)) state.players.forEach(ensurePlayerU3);

    const clubs = getClubsList();
    if (!Array.isArray(state.leagueTable) || state.leagueTable.length === 0) {
      state.leagueTable = clubs.map(name => ({
        club: name,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        gf: 0,
        ga: 0,
        gd: 0,
        pts: 0,
        cs: 0
      }));
    }

    if (!Number.isFinite(Number(state.dayIndex))) state.dayIndex = 1;

    if (!Array.isArray(state.calendar) || state.calendar.length === 0) {
      const cal = [];
      let day = 1;
      const myClub = state.club || clubs[0];
      const opponents = clubs.filter(c => c !== myClub);

      // Ligové kolá + vložené pohárové zápasy
      opponents.forEach((opp, idx) => {
        day += 2;
        cal.push({
          id: 'cal_lg_' + (idx + 1),
          day,
          comp: 'Liga',
          home: idx % 2 === 0 ? myClub : opp,
          away: idx % 2 === 0 ? opp : myClub,
          played: false,
          scoreHome: null,
          scoreAway: null
        });

        if (idx === 2 || idx === 6) {
          day += 3;
          const cupOpp = opponents[(idx + 3) % opponents.length] || opp;
          cal.push({
            id: 'cal_cup_' + (idx + 1),
            day,
            comp: 'Pohár',
            home: myClub,
            away: cupOpp,
            played: false,
            scoreHome: null,
            scoreAway: null
          });
        }
      });
      state.calendar = cal;
    }
  }

  function getClubStrength(clubName) {
    if (typeof state === 'undefined' || !state || !Array.isArray(state.players)) {
      if (/barcelona/i.test(clubName)) return 86;
      if (/real madrid/i.test(clubName)) return 86;
      if (/alavés|alaves/i.test(clubName)) return 73;
      return 77;
    }
    const list = state.players.filter(p => p.club === clubName);
    if (!list.length) {
      if (/barcelona/i.test(clubName)) return 86;
      if (/real madrid/i.test(clubName)) return 86;
      if (/alavés|alaves/i.test(clubName)) return 73;
      return 77;
    }
    const top = list
      .slice()
      .sort((a, b) => (Number(b.ovr) || 70) - (Number(a.ovr) || 70))
      .slice(0, 11);
    const avg = top.reduce((s, p) => s + (Number(p.ovr) || 70), 0) / top.length;
    return Number(avg.toFixed(1));
  }

  function pickPlayerForEvent(clubName, preferAttacker) {
    if (typeof state === 'undefined' || !state || !Array.isArray(state.players)) return null;
    const pool = state.players.filter(p => p.club === clubName);
    if (!pool.length) return null;
    if (preferAttacker) {
      const att = pool.filter(p => ['ST', 'LW', 'RW', 'CAM', 'LM', 'RM', 'CM'].includes(normPos(p.pos)));
      if (att.length) return att[Math.floor(Math.random() * att.length)];
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function pushMatchEvent(text) {
    if (!matchState) return;
    matchState.events.unshift({
      min: matchState.minute,
      half: matchState.half,
      text
    });
  }

  function simulateMatchSecond() {
    if (!matchState || !matchState.running) return;

    matchState.elapsedSec += 1;
    const halfDuration = 60; // 60 sekúnd na polčas
    const maxMinInHalf = matchState.half === 1 ? 45 : 90;
    const startMinInHalf = matchState.half === 1 ? 0 : 45;

    const progress = Math.min(1, matchState.elapsedSec / halfDuration);
    matchState.minute = Math.min(
      maxMinInHalf,
      Math.max(1, Math.round(startMinInHalf + progress * 45))
    );

    // Postupná únava hráčov na ihrisku
    if (typeof state !== 'undefined' && state && Array.isArray(state.players)) {
      const activeIds = new Set((state.lineup || []).map(String));
      state.players.forEach(p => {
        if (p.club === state.club && activeIds.has(String(p.id))) {
          p.fatigue = Math.min(100, Number((Number(p.fatigue || 0) + 0.35).toFixed(1)));
        }
      });
    }

    // Pravdepodobnosť akcií podľa rozdielu sily tímov
    const diff = matchState.homeStr - matchState.awayStr;
    const homeBias = Math.max(0.22, Math.min(0.78, 0.5 + diff * 0.022));

    const roll = Math.random();
    if (roll < 0.24) {
      const isHome = Math.random() < homeBias;
      const club = isHome ? matchState.home : matchState.away;
      const scorer = pickPlayerForEvent(club, true);
      const assisterPool = (state.players || []).filter(p => p.club === club && (!scorer || p.id !== scorer.id));
      const assister = assisterPool.length && Math.random() < 0.72
        ? assisterPool[Math.floor(Math.random() * assisterPool.length)]
        : null;

      if (isHome) matchState.homeGoals += 1;
      else matchState.awayGoals += 1;

      if (scorer) {
        scorer.goals = (Number(scorer.goals) || 0) + 1;
        scorer.ratingSum = (Number(scorer.ratingSum) || 0) + 0.6;
      }
      if (assister) {
        assister.assists = (Number(assister.assists) || 0) + 1;
        assister.ratingSum = (Number(assister.ratingSum) || 0) + 0.4;
      }

      pushMatchEvent(
        '⚽ GÓL! ' + (scorer ? scorer.name : club) + ' (' + club + ')' +
        (assister ? ' • Asistencia: ' + assister.name : '') +
        ' [' + matchState.homeGoals + ':' + matchState.awayGoals + ']'
      );
    } else if (roll < 0.31) {
      const isHome = Math.random() < (1 - homeBias * 0.4);
      const club = isHome ? matchState.home : matchState.away;
      const pl = pickPlayerForEvent(club, false);
      if (pl) pl.yellowCards = (Number(pl.yellowCards) || 0) + 1;
      pushMatchEvent('🟨 Žltá karta pre hráča ' + (pl ? pl.name : 'neznámy') + ' (' + club + ').');
    } else if (roll < 0.325) {
      const isHome = Math.random() < (1 - homeBias * 0.4);
      const club = isHome ? matchState.home : matchState.away;
      const pl = pickPlayerForEvent(club, false);
      if (pl) pl.redCards = (Number(pl.redCards) || 0) + 1;
      pushMatchEvent('🟥 Červená karta! Vylúčený hráč ' + (pl ? pl.name : 'neznámy') + ' (' + club + ').');
    } else if (roll < 0.45) {
      const isHome = Math.random() < homeBias;
      const club = isHome ? matchState.home : matchState.away;
      const pl = pickPlayerForEvent(club, true);
      pushMatchEvent('🔥 Veľká šanca! ' + (pl ? pl.name : club) + ' pálil nebezpečne na bránu (' + club + ').');
    } else if (roll < 0.56) {
      const isHome = Math.random() < homeBias;
      const club = isHome ? matchState.home : matchState.away;
      pushMatchEvent('🚩 Rohový kop pre ' + club + '.');
    } else if (roll < 0.65) {
      const isHome = Math.random() < homeBias;
      const club = isHome ? matchState.home : matchState.away;
      const pl = pickPlayerForEvent(club, true);
      pushMatchEvent('🎯 Priamy kop rozohráva ' + (pl ? pl.name : club) + ' (' + club + ').');
    }

    if (matchState.elapsedSec >= halfDuration) {
      matchState.running = false;
      stopMatchInterval();
      if (matchState.half === 1) {
        pushMatchEvent('⏸️ Koniec 1. polčasu (60s). Odštartuj 2. polčas.');
      } else {
        finalizeMatchResult();
      }
    }

    renderU3View();
  }

  function startMatchInterval() {
    stopMatchInterval();
    matchTimer = setInterval(simulateMatchSecond, 1000);
  }

  function stopMatchInterval() {
    if (matchTimer) {
      clearInterval(matchTimer);
      matchTimer = null;
    }
  }

  function finalizeMatchResult() {
    if (!matchState || matchState.finished) return;
    matchState.finished = true;
    matchState.running = false;
    stopMatchInterval();

    ensureLeagueAndCalendar();
    const h = matchState.home;
    const a = matchState.away;
    const hg = matchState.homeGoals;
    const ag = matchState.awayGoals;

    const rowH = state.leagueTable.find(r => r.club === h);
    const rowA = state.leagueTable.find(r => r.club === a);

    if (rowH && matchState.comp === 'Liga') {
      rowH.played += 1;
      rowH.gf += hg;
      rowH.ga += ag;
      rowH.gd = rowH.gf - rowH.ga;
      if (ag === 0) rowH.cs += 1;
      if (hg > ag) { rowH.won += 1; rowH.pts += 3; }
      else if (hg === ag) { rowH.drawn += 1; rowH.pts += 1; }
      else { rowH.lost += 1; }
    }

    if (rowA && matchState.comp === 'Liga') {
      rowA.played += 1;
      rowA.gf += ag;
      rowA.ga += hg;
      rowA.gd = rowA.gf - rowA.ga;
      if (hg === 0) rowA.cs += 1;
      if (ag > hg) { rowA.won += 1; rowA.pts += 3; }
      else if (ag === hg) { rowA.drawn += 1; rowA.pts += 1; }
      else { rowA.lost += 1; }
    }

    // Čisté kontá a zápasy pre hráčov vlastného klubu
    if (Array.isArray(state.players)) {
      const lineupIds = new Set((state.lineup || []).map(String));
      state.players.forEach(p => {
        if (p.club === state.club && lineupIds.has(String(p.id))) {
          p.apps = (Number(p.apps) || 0) + 1;
          if ((h === state.club && ag === 0) || (a === state.club && hg === 0)) {
            p.cleanSheets = (Number(p.cleanSheets) || 0) + 1;
          }
          const baseGrade = 6.5 + Math.random() * 1.4;
          p.ratingSum = (Number(p.ratingSum) || 0) + baseGrade;
          p.avgRating = Number((p.ratingSum / p.apps).toFixed(2));
        }
      });
    }

    const calItem = state.calendar.find(c => c.id === matchState.calId);
    if (calItem) {
      calItem.played = true;
      calItem.scoreHome = hg;
      calItem.scoreAway = ag;
    }

    pushMatchEvent('🏁 Koniec zápasu: ' + h + ' ' + hg + ':' + ag + ' ' + a + '. Skontroluj únavu hráčov nižšie.');
  }

  window.u3OpenMatch = function (calId) {
    ensureLeagueAndCalendar();
    const item = state.calendar.find(c => c.id === calId) || state.calendar.find(c => !c.played);
    if (!item) return;

    stopMatchInterval();
    matchState = {
      calId: item.id,
      comp: item.comp,
      home: item.home,
      away: item.away,
      homeStr: getClubStrength(item.home),
      awayStr: getClubStrength(item.away),
      half: 1,
      elapsedSec: 0,
      minute: 1,
      homeGoals: 0,
      awayGoals: 0,
      running: false,
      finished: false,
      events: [
        {
          min: 0,
          half: 1,
          text: 'Zápas (' + item.comp + ') ' + item.home + ' vs ' + item.away + ' je pripravený. Odštartuj 1. polčas (60s).'
        }
      ]
    };

    u3View = 'match';
    setBaseHiddenForU3(true);
    renderU3View();
  };

  window.u3StartHalf = function (halfNum) {
    if (!matchState || matchState.finished) return;
    if (halfNum === 2 && matchState.half === 1 && matchState.elapsedSec >= 60) {
      matchState.half = 2;
      matchState.elapsedSec = 0;
      matchState.minute = 46;
      pushMatchEvent('▶️ Začal 2. polčas (60s).');
    } else if (halfNum === 1 && matchState.half === 1 && matchState.elapsedSec === 0) {
      pushMatchEvent('▶️ Začal 1. polčas (60s).');
    }
    matchState.running = true;
    startMatchInterval();
    renderU3View();
  };

  window.u3TogglePauseMatch = function () {
    if (!matchState || matchState.finished) return;
    matchState.running = !matchState.running;
    if (matchState.running) {
      startMatchInterval();
      pushMatchEvent('▶️ Zápas pokračuje.');
    } else {
      stopMatchInterval();
      pushMatchEvent('⏸️ Zápas pozastavený — môžeš vystriedať hráčov.');
    }
    renderU3View();
  };

  window.u3SubInMatch = function (onPitchId, benchId) {
    if (!matchState || !Array.isArray(state.lineup)) return;
    const idx = state.lineup.findIndex(x => String(x) === String(onPitchId));
    if (idx === -1) return;
    const outP = state.players.find(p => String(p.id) === String(onPitchId));
    const inP = state.players.find(p => String(p.id) === String(benchId));
    state.lineup[idx] = benchId;
    pushMatchEvent('🔄 Striedanie: ' + (inP ? inP.name : benchId) + ' strieda ' + (outP ? outP.name : onPitchId) + '.');
    renderU3View();
  };

  window.u3SimulateDayStep = function (actionType) {
    ensureLeagueAndCalendar();
    const nextMatch = state.calendar.find(c => !c.played);
    if (!nextMatch) return;

    if (actionType === 'rest') {
      state.dayIndex += 1;
      (state.players || []).forEach(p => {
        if (p.club === state.club) {
          p.fatigue = Math.max(0, Number((Number(p.fatigue || 0) - 22).toFixed(1)));
        }
      });
      if (state.dayIndex >= nextMatch.day) {
        window.u3OpenMatch(nextMatch.id);
        return;
      }
    } else if (actionType === 'train') {
      state.dayIndex += 1;
      (state.players || []).forEach(p => {
        if (p.club === state.club) {
          p.fatigue = Math.min(100, Number((Number(p.fatigue || 0) + 12).toFixed(1)));
          if (Math.random() < 0.35) {
            p.ovr = Math.min(99, (Number(p.ovr) || 70) + 1);
            p.baseOvr = Math.max(Number(p.baseOvr) || 70, p.ovr);
          }
        }
      });
      if (state.dayIndex >= nextMatch.day) {
        window.u3OpenMatch(nextMatch.id);
        return;
      }
    } else if (actionType === 'match') {
      state.dayIndex = nextMatch.day;
      window.u3OpenMatch(nextMatch.id);
      return;
    }

    renderU3View();
  };

  window.u3ChangeSquadPlayerPos = function (playerId, newPos) {
    ensureLeagueAndCalendar();
    const p = (state.players || []).find(x => String(x.id) === String(playerId));
    if (!p) return;
    ensurePlayerU3(p);
    const target = normPos(newPos);
    const pen = calcPosPenalty(p.baseOvr ? p.pos : target, target);
    p.pos = target;
    p.ovr = Math.max(45, Number(p.baseOvr || 68) - pen);

    if (typeof window.renderSquad === 'function') {
      try { window.renderSquad(); } catch (e) {}
    }
    if (typeof window.renderTeam === 'function') {
      try { window.renderTeam(); } catch (e) {}
    }
    enhanceSquadWithPositionChanger();
  };

  function enhanceSquadWithPositionChanger() {
    ensureLeagueAndCalendar();
    const squadRoot = document.getElementById('tab-squad') || document.getElementById('squad');
    if (!squadRoot || typeof state === 'undefined' || !state || !Array.isArray(state.players)) return;

    const myPlayers = state.players.filter(p => p.club === state.club);
    squadRoot.querySelectorAll('table tr, .squad-row, .player-row').forEach((tr, idx) => {
      if (tr.querySelector('th')) return;
      if (tr.querySelector('.u3-pos-picker')) return;

      const txt = tr.textContent || '';
      const p = myPlayers.find(pl => pl.name && txt.includes(pl.name)) || myPlayers[idx];
      if (!p) return;
      ensurePlayerU3(p);

      const sel = document.createElement('select');
      sel.className = 'u3-pos-picker';
      sel.setAttribute('aria-label', 'Zmeniť pozíciu hráča');
      ALL_POS.forEach(posCode => {
        const opt = document.createElement('option');
        opt.value = posCode;
        opt.textContent = 'Pozícia: ' + posCode;
        if (normPos(p.pos) === posCode) opt.selected = true;
        sel.appendChild(opt);
      });
      sel.addEventListener('change', () => {
        window.u3ChangeSquadPlayerPos(p.id, sel.value);
      });

      const cell = tr.querySelector('td:last-child') || tr;
      cell.appendChild(sel);
    });
  }

  let activeTableSub = 'league';
  window.u3SetTableSub = function (sub) {
    activeTableSub = sub;
    renderU3View();
  };

  function setBaseHiddenForU3(hide) {
    const panel = document.getElementById('u3-panel');
    const bar = document.getElementById('u3-topbar');
    document.body.querySelectorAll(':scope > *').forEach(el => {
      if (
        el === panel ||
        el === bar ||
        el.id === 'u2-topbar' ||
        el.id === 'u2-panel' ||
        el.id === 'u2-feedback-bar' ||
        el.id === 'u2-auth-overlay' ||
        el.tagName === 'SCRIPT' ||
        el.tagName === 'STYLE'
      ) {
        return;
      }
      if (hide) {
        if (el.dataset.u3Disp === undefined) el.dataset.u3Disp = el.style.display || '';
        el.style.display = 'none';
      } else if (el.dataset.u3Disp !== undefined) {
        el.style.display = el.dataset.u3Disp;
        delete el.dataset.u3Disp;
      }
    });
  }

  window.u3ClosePanel = function () {
    stopMatchInterval();
    u3View = null;
    const panel = document.getElementById('u3-panel');
    if (panel) {
      panel.style.display = 'none';
      panel.innerHTML = '';
    }
    setBaseHiddenForU3(false);
    document.querySelectorAll('.u3-top-btn').forEach(b => b.classList.remove('active'));
  };

  window.u3OpenView = function (viewName) {
    ensureLeagueAndCalendar();
    if (u3View === viewName) {
      window.u3ClosePanel();
      return;
    }
    u3View = viewName;
    if (viewName === 'match' && !matchState) {
      const nextM = state.calendar.find(c => !c.played);
      if (nextM) {
        window.u3OpenMatch(nextM.id);
        return;
      }
    }
    document.querySelectorAll('.u3-top-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.u3View === viewName);
    });
    setBaseHiddenForU3(true);
    const panel = document.getElementById('u3-panel');
    if (panel) panel.style.display = 'block';
    renderU3View();
  };

  function renderTablesHtml() {
    ensureLeagueAndCalendar();
    const tabs = [
      ['league', 'Liga'],
      ['goals', 'Strelci'],
      ['assists', 'Asistencie'],
      ['yellow', 'Žlté karty'],
      ['red', 'Červené karty'],
      ['cs', 'Čisté kontá']
    ];

    const navHtml =
      '<div class="u3-subtabs">' +
        tabs.map(([k, lbl]) =>
          '<button type="button" class="u3-subbtn' + (activeTableSub === k ? ' active' : '') + '" onclick="u3SetTableSub(\'' + k + '\')">' + lbl + '</button>'
        ).join('') +
      '</div>';

    if (activeTableSub === 'league') {
      const rows = (state.leagueTable || []).slice().sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf);
      return (
        navHtml +
        '<table class="u3-tbl"><thead><tr><th>#</th><th>Klub</th><th>Z</th><th>V</th><th>R</th><th>P</th><th>Góly</th><th>ČK</th><th>Body</th></tr></thead><tbody>' +
        rows.map((r, i) =>
          '<tr><td>' + (i + 1) + '</td><td><b>' + esc(r.club) + '</b></td><td>' + r.played + '</td><td>' + r.won + '</td><td>' + r.drawn + '</td><td>' + r.lost + '</td><td>' + r.gf + ':' + r.ga + '</td><td>' + r.cs + '</td><td><b>' + r.pts + '</b></td></tr>'
        ).join('') +
        '</tbody></table>'
      );
    }

    const players = (state.players || []).slice();
    let list = players;
    let metricLabel = 'Góly';
    let getter = p => Number(p.goals) || 0;

    if (activeTableSub === 'assists') {
      metricLabel = 'Asistencie';
      getter = p => Number(p.assists) || 0;
    } else if (activeTableSub === 'yellow') {
      metricLabel = 'Žlté karty';
      getter = p => Number(p.yellowCards) || 0;
    } else if (activeTableSub === 'red') {
      metricLabel = 'Červené karty';
      getter = p => Number(p.redCards) || 0;
    } else if (activeTableSub === 'cs') {
      metricLabel = 'Čisté kontá';
      getter = p => Number(p.cleanSheets) || 0;
    }

    list.sort((a, b) => getter(b) - getter(a) || (Number(b.ovr) || 0) - (Number(a.ovr) || 0));

    return (
      navHtml +
      '<table class="u3-tbl"><thead><tr><th>#</th><th>Hráč</th><th>Klub</th><th>' + metricLabel + '</th></tr></thead><tbody>' +
      list.slice(0, 15).map((p, i) =>
        '<tr><td>' + (i + 1) + '</td><td><b>' + esc(p.name) + '</b></td><td>' + esc(p.club) + '</td><td><b>' + getter(p) + '</b></td></tr>'
      ).join('') +
      '</tbody></table>'
    );
  }

  function renderCalendarHtml() {
    ensureLeagueAndCalendar();
    const nextMatch = state.calendar.find(c => !c.played);
    return (
      '<div class="u3-day-box">' +
        '<div><b>Aktuálny deň:</b> Deň ' + state.dayIndex + (nextMatch ? ' • Ďalší zápas: Deň ' + nextMatch.day + ' (' + esc(nextMatch.comp) + ')' : ' • Všetky zápasy odohrané') + '</div>' +
        '<div class="u3-day-btns">' +
          '<button type="button" class="u3-btn" onclick="u3SimulateDayStep(\'rest\')">Deň voľna (-únava)</button>' +
          '<button type="button" class="u3-btn" onclick="u3SimulateDayStep(\'train\')">Tréning (+rozvoj / +únava)</button>' +
          (nextMatch ? '<button type="button" class="u3-btn ok" onclick="u3SimulateDayStep(\'match\')">Prejsť na zápas</button>' : '') +
        '</div>' +
      '</div>' +
      '<div class="u3-cal-list">' +
      state.calendar.map(m =>
        '<div class="u3-cal-item">' +
          '<div><b>Deň ' + m.day + ' • ' + esc(m.comp) + '</b>: ' + esc(m.home) + ' vs ' + esc(m.away) +
          (m.played ? ' <span class="u3-score">(' + m.scoreHome + ':' + m.scoreAway + ')</span>' : '') + '</div>' +
          '<div>' +
            (m.played
              ? '<span class="u3-done">Odohrané</span>'
              : '<button type="button" class="u3-btn ok" onclick="u3OpenMatch(\'' + esc(m.id) + '\')">Hrať zápas</button>') +
          '</div>' +
        '</div>'
      ).join('') +
      '</div>'
    );
  }

  function renderMatchHtml() {
    if (!matchState) return '<p>Zápas nie je načítaný.</p>';

    const canStartH1 = matchState.half === 1 && matchState.elapsedSec === 0 && !matchState.finished;
    const canStartH2 = matchState.half === 1 && matchState.elapsedSec >= 60 && !matchState.finished;

    const myPlayers = (state.players || []).filter(p => p.club === state.club);
    const lineupIds = new Set((state.lineup || []).map(String));
    const onPitch = myPlayers.filter(p => lineupIds.has(String(p.id)));
    const onBench = myPlayers.filter(p => !lineupIds.has(String(p.id)));

    return (
      '<div class="u3-match-head">' +
        '<div class="u3-match-comp">' + esc(matchState.comp) + ' • Polčas ' + matchState.half + ' • ' + matchState.minute + '\' (' + Math.min(60, matchState.elapsedSec) + '/60s)</div>' +
        '<div class="u3-scoreboard">' +
          '<span><b>' + esc(matchState.home) + '</b> (' + matchState.homeStr + ')</span>' +
          '<span class="u3-big-score">' + matchState.homeGoals + ' : ' + matchState.awayGoals + '</span>' +
          '<span><b>' + esc(matchState.away) + '</b> (' + matchState.awayStr + ')</span>' +
        '</div>' +
        '<div class="u3-match-ctrls">' +
          (canStartH1 ? '<button type="button" class="u3-btn ok" onclick="u3StartHalf(1)">Štart 1. polčas (60s)</button>' : '') +
          (canStartH2 ? '<button type="button" class="u3-btn ok" onclick="u3StartHalf(2)">Štart 2. polčas (60s)</button>' : '') +
          (!matchState.finished && matchState.elapsedSec > 0 && !(matchState.half === 1 && matchState.elapsedSec >= 60)
            ? '<button type="button" class="u3-btn" onclick="u3TogglePauseMatch()">' + (matchState.running ? 'Pauza' : 'Pokračovať') + '</button>'
            : '') +
          '<button type="button" class="u3-btn" onclick="u3OpenView(\'calendar\')">Kalendár / Ďalší deň</button>' +
        '</div>' +
      '</div>' +
      (onPitch.length && onBench.length
        ? '<div class="u3-sub-box"><b>Rýchle striedanie:</b> ' +
            '<select id="u3-sub-out">' + onPitch.map(p => '<option value="' + esc(p.id) + '">' + esc(p.name) + ' (Únava ' + Math.round(p.fatigue || 0) + '%)</option>').join('') + '</select>' +
            ' → ' +
            '<select id="u3-sub-in">' + onBench.map(p => '<option value="' + esc(p.id) + '">' + esc(p.name) + ' (OVR ' + p.ovr + ')</option>').join('') + '</select>' +
            ' <button type="button" class="u3-btn" onclick="u3SubInMatch(document.getElementById(\'u3-sub-out\').value, document.getElementById(\'u3-sub-in\').value)">Vystriedať</button>' +
          '</div>'
        : '') +
      '<div class="u3-events">' +
        '<b>Priebeh zápasu:</b>' +
        matchState.events.map(ev => '<div class="u3-ev">' + ev.min + '\' – ' + esc(ev.text) + '</div>').join('') +
      '</div>' +
      '<div class="u3-fatigue-box">' +
        '<b>Únava hráčov (' + esc(state.club || 'Tím') + '):</b>' +
        myPlayers.slice(0, 14).map(p =>
          '<div class="u3-fat-row"><span>' + esc(p.name) + ' (' + esc(p.pos) + ')</span><span>Únava: <b>' + Math.round(p.fatigue || 0) + '%</b></span></div>'
        ).join('') +
      '</div>'
    );
  }

  function renderU3View() {
    const panel = document.getElementById('u3-panel');
    if (!panel || !u3View) return;

    let body = '';
    let title = '';
    if (u3View === 'tables') {
      title = '📊 Tabuľky a štatistiky';
      body = renderTablesHtml();
    } else if (u3View === 'calendar') {
      title = '📅 Kalendár (Liga & Pohár) a dni';
      body = renderCalendarHtml();
    } else if (u3View === 'match') {
      title = '⚽ Zápas naživo';
      body = renderMatchHtml();
    }

    panel.innerHTML =
      '<div class="u3-card">' +
        '<div class="u3-top-row">' +
          '<button type="button" class="u3-back" onclick="u3ClosePanel()">← Späť do hry</button>' +
          '<b>' + title + '</b>' +
        '</div>' +
        body +
      '</div>';
  }

  function ensureU3Bar() {
    if (document.getElementById('u3-topbar')) return;
    const anchor = document.getElementById('u2-topbar') || document.body.firstElementChild;
    const bar = document.createElement('div');
    bar.id = 'u3-topbar';
    bar.className = 'u3-topbar';
    bar.innerHTML =
      '<button type="button" class="u3-top-btn" data-u3-view="calendar" onclick="u3OpenView(\'calendar\')">📅 Kalendár</button>' +
      '<button type="button" class="u3-top-btn" data-u3-view="tables" onclick="u3OpenView(\'tables\')">📊 Tabuľky</button>' +
      '<button type="button" class="u3-top-btn" data-u3-view="match" onclick="u3OpenView(\'match\')">⚽ Zápas</button>';

    if (anchor && anchor.parentNode) {
      anchor.parentNode.insertBefore(bar, anchor.nextSibling);
    } else {
      document.body.insertBefore(bar, document.body.firstChild);
    }

    const panel = document.createElement('div');
    panel.id = 'u3-panel';
    panel.style.display = 'none';
    bar.insertAdjacentElement('afterend', panel);
  }

  const style = document.createElement('style');
  style.textContent = `
    .u3-topbar { display: flex; gap: 6px; padding: 6px 10px 8px; flex-wrap: wrap; background: rgba(11, 17, 27, 0.92); border-bottom: 1px solid #263752; }
    .u3-top-btn { flex: 1 1 100px; padding: 7px 9px; border-radius: 8px; border: 1px solid #3c547a; background: #1a273d; color: #f2f6fc; font-size: 11.5px; font-weight: 700; cursor: pointer; }
    .u3-top-btn.active { background: #227c51; border-color: #46d392; }
    #u3-panel { padding: 10px; }
    .u3-card { background: #141e2e; border: 1px solid #2b3d59; border-radius: 12px; padding: 12px; color: #f2f6fc; }
    .u3-top-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px; padding-bottom: 8px; border-bottom: 1px solid rgba(255,255,255,0.1); }
    .u3-back { padding: 6px 10px; border-radius: 8px; border: 1px solid #4d6b9c; background: #223452; color: #fff; font-size: 12px; font-weight: 700; cursor: pointer; }
    .u3-subtabs { display: flex; gap: 5px; flex-wrap: wrap; margin-bottom: 10px; }
    .u3-subbtn { padding: 5px 8px; border-radius: 7px; border: 1px solid #394f73; background: #1a273b; color: #dce7f7; font-size: 11px; font-weight: 700; cursor: pointer; }
    .u3-subbtn.active { background: #237e53; border-color: #46d392; }
    .u3-tbl { width: 100%; border-collapse: collapse; font-size: 11.5px; }
    .u3-tbl th, .u3-tbl td { padding: 6px 5px; border-bottom: 1px solid rgba(255,255,255,0.08); text-align: left; }
    .u3-day-box { background: #1b283d; border: 1px solid #2d4161; border-radius: 9px; padding: 8px; margin-bottom: 10px; font-size: 12px; }
    .u3-day-btns { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 8px; }
    .u3-cal-item { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 7px 8px; margin: 5px 0; border-radius: 8px; background: #192538; border: 1px solid #293b57; font-size: 11.5px; flex-wrap: wrap; }
    .u3-score { color: #5ce8a0; font-weight: 700; }
    .u3-done { color: #9cb0c9; font-size: 11px; }
    .u3-btn { padding: 6px 9px; border-radius: 7px; border: 1px solid #48628c; background: #273854; color: #fff; font-size: 11px; font-weight: 700; cursor: pointer; }
    .u3-btn.ok { background: #1e784b; border-color: #3cd084; }
    .u3-match-head { background: #1b283d; border: 1px solid #2d4161; border-radius: 10px; padding: 10px; margin-bottom: 10px; }
    .u3-match-comp { font-size: 11px; color: #9cb0c9; margin-bottom: 6px; }
    .u3-scoreboard { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 13px; flex-wrap: wrap; }
    .u3-big-score { font-size: 20px; font-weight: 800; color: #5ce8a0; }
    .u3-match-ctrls { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 8px; }
    .u3-sub-box { background: #192538; border: 1px solid #2a3e5e; border-radius: 9px; padding: 8px; margin-bottom: 10px; font-size: 11.5px; }
    .u3-sub-box select { background: #0d1420; color: #fff; border: 1px solid #3c5378; border-radius: 6px; padding: 4px; font-size: 11px; max-width: 100%; }
    .u3-events { background: #111927; border: 1px solid #263752; border-radius: 9px; padding: 8px; margin-bottom: 10px; max-height: 190px; overflow-y: auto; font-size: 11.5px; }
    .u3-ev { padding: 4px 0; border-bottom: 1px solid rgba(255,255,255,0.05); }
    .u3-fatigue-box { background: #192538; border: 1px solid #2a3e5e; border-radius: 9px; padding: 8px; font-size: 11.5px; }
    .u3-fat-row { display: flex; justify-content: space-between; padding: 3px 0; border-bottom: 1px solid rgba(255,255,255,0.04); }
    .u3-pos-picker { margin-left: 6px; padding: 3px 6px; border-radius: 6px; border: 1px solid #48628c; background: #121c2c; color: #9bf2c6; font-size: 10.5px; font-weight: 700; }
  `;
  document.head.appendChild(style);

  const prevRenderSquad = window.renderSquad;
  if (typeof prevRenderSquad === 'function') {
    window.renderSquad = function () {
      ensureLeagueAndCalendar();
      prevRenderSquad();
      enhanceSquadWithPositionChanger();
    };
  }

  function initU3() {
    ensureU3Bar();
    ensureLeagueAndCalendar();
    enhanceSquadWithPositionChanger();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initU3);
  } else {
    initU3();
  }
})();
