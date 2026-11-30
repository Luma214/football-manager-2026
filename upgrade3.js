/* FOOTBALL MANAGER 2026/27 – UPDATE 3 (upgrade3.js)
   - Zmena pozície hráča v súpiske s prepočtom ratingu (bez výkričníka)
   - Kalendár ligy a pohára + simulácia po dňoch (Deň voľna / Tréning / Zápas)
   - Hrateľný zápas: 1. polčas (60s) a 2. polčas (60s), štart, pauza, striedania,
     únava hráčov, udalosti (gól, asistencia, žltá/červená karta, šanca, roh, priamy kop)
   - Sekcia Tabuľky: Liga, Strelci, Asistencie, Žlté karty, Červené karty, Čisté kontá
*/
(function () {
  'use strict';

  const ALL_POS = ['GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LM', 'RM', 'LW', 'RW', 'ST'];
  const HALF_SECONDS = 60;

  let u3View = null; // 'calendar' | 'tables' | 'match' | null
  let activeTableSub = 'league';
  let matchTimer = null;
  let matchState = null;

  function esc(v) {
    return String(v ?? '').replace(/[&<>"']/g, function (c) {
      return {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      }[c];
    });
  }

  function getGameState() {
    if (typeof window.state !== 'undefined' && window.state && typeof window.state === 'object') {
      return window.state;
    }
    if (!window.__fm26FallbackState) {
      window.__fm26FallbackState = {
        club: 'FC Barcelona',
        formation: '4-3-3',
        players: [],
        lineup: [],
        dayIndex: 1,
        calendar: [],
        leagueTable: []
      };
    }
    return window.__fm26FallbackState;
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
    if (p === 'CB' || p === 'LB' || p === 'RB') return 'DEF';
    if (p === 'CDM' || p === 'CM' || p === 'CAM' || p === 'LM' || p === 'RM') return 'MID';
    return 'ATT';
  }

  function calcPosPenalty(fromPos, toPos) {
    const a = normPos(fromPos);
    const b = normPos(toPos);
    if (a === b) return 0;
    if (a === 'GK' || b === 'GK') return 24;

    const z1 = posZone(a);
    const z2 = posZone(b);

    if (z1 === z2) {
      if ((a === 'LW' && b === 'ST') || (a === 'ST' && b === 'LW') ||
          (a === 'RW' && b === 'ST') || (a === 'ST' && b === 'RW') ||
          (a === 'LW' && b === 'RW') || (a === 'RW' && b === 'LW')) {
        return 3;
      }
      return 4;
    }
    if ((z1 === 'ATT' && z2 === 'MID') || (z1 === 'MID' && z2 === 'ATT')) return 6;
    if ((z1 === 'MID' && z2 === 'DEF') || (z1 === 'DEF' && z2 === 'MID')) return 8;
    return 12;
  }

  function ensurePlayerU3(p, idx) {
    if (!p || typeof p !== 'object') return p;
    if (!p.id) p.id = 'p_' + (idx || 0) + '_' + Math.random().toString(36).slice(2, 6);
    p.pos = normPos(p.pos || 'CM');
    if (!p.homePos) p.homePos = p.pos;
    const rawOvr = Math.max(45, Math.min(99, Number(p.ovr) || 68));
    if (!Number.isFinite(Number(p.baseOvr))) {
      p.baseOvr = rawOvr;
    }
    p.ovr = rawOvr;
    if (!Number.isFinite(Number(p.fatigue))) p.fatigue = 10;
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

  function ensureDefaultPlayersIfMissing(st) {
    if (!Array.isArray(st.players)) st.players = [];
    if (st.players.length > 0) {
      st.players.forEach(ensurePlayerU3);
      return;
    }
    const myClub = st.club || 'FC Barcelona';
    const baseSquad = [
      ['u3_1', 'Marc-André Ter Stegen', 'GK', 86],
      ['u3_2', 'Jules Koundé', 'CB', 84],
      ['u3_3', 'Pau Cubarsí', 'CB', 81],
      ['u3_4', 'Alejandro Balde', 'LB', 82],
      ['u3_5', 'Pedri', 'CM', 86],
      ['u3_6', 'Gavi', 'CM', 83],
      ['u3_7', 'Frenkie de Jong', 'CDM', 84],
      ['u3_8', 'Dani Olmo', 'CAM', 84],
      ['u3_9', 'Lamine Yamal', 'LW', 85],
      ['u3_10', 'Raphinha', 'RW', 84],
      ['u3_11', 'Robert Lewandowski', 'ST', 87],
      ['u3_12', 'Iñaki Peña', 'GK', 77],
      ['u3_13', 'Eric García', 'CB', 78],
      ['u3_14', 'Fermín López', 'CAM', 79],
      ['u3_15', 'Ferran Torres', 'LW', 79]
    ];
    st.players = baseSquad.map(function (item, i) {
      return ensurePlayerU3({
        id: item[0],
        name: item[1],
        pos: item[2],
        homePos: item[2],
        ovr: item[3],
        baseOvr: item[3],
        club: myClub
      }, i);
    });
    if (!Array.isArray(st.lineup) || st.lineup.length === 0) {
      st.lineup = st.players.slice(0, 11).map(function (p) { return p.id; });
    }
  }

  function getClubsList(st) {
    const set = new Set();
    if (st.club) set.add(st.club);
    if (Array.isArray(st.clubs)) {
      st.clubs.forEach(function (c) {
        if (typeof c === 'string' && c.trim()) set.add(c.trim());
        else if (c && c.name) set.add(String(c.name).trim());
      });
    }
    if (Array.isArray(st.players)) {
      st.players.forEach(function (p) {
        if (p && p.club) set.add(String(p.club).trim());
      });
    }
    const defaults = [
      'FC Barcelona', 'Real Madrid', 'Atlético Madrid', 'Deportivo Alavés',
      'Real Betis', 'Real Sociedad', 'Athletic Club', 'Villarreal',
      'Valencia', 'Sevilla', 'Girona', 'Celta Vigo'
    ];
    defaults.forEach(function (d) {
      if (set.size < 12) set.add(d);
    });
    return Array.from(set);
  }

  function ensureLeagueAndCalendar() {
    const st = getGameState();
    if (!st.club) st.club = 'FC Barcelona';
    ensureDefaultPlayersIfMissing(st);

    const clubs = getClubsList(st);
    if (!Array.isArray(st.leagueTable) || st.leagueTable.length === 0) {
      st.leagueTable = clubs.map(function (name) {
        return {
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
        };
      });
    }

    if (!Number.isFinite(Number(st.dayIndex)) || Number(st.dayIndex) < 1) {
      st.dayIndex = 1;
    }

    if (!Array.isArray(st.calendar) || st.calendar.length === 0) {
      const cal = [];
      let day = 1;
      const myClub = st.club;
      const opponents = clubs.filter(function (c) { return c !== myClub; });

      opponents.forEach(function (opp, idx) {
        day += 2;
        cal.push({
          id: 'cal_lg_' + (idx + 1),
          day: day,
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
            day: day,
            comp: 'Pohár',
            home: myClub,
            away: cupOpp,
            played: false,
            scoreHome: null,
            scoreAway: null
          });
        }
      });
      st.calendar = cal;
    }
    return st;
  }

  function getClubStrength(clubName, st) {
    const players = Array.isArray(st.players)
      ? st.players.filter(function (p) { return p.club === clubName; })
      : [];
    if (players.length >= 5) {
      const top = players
        .slice()
        .sort(function (a, b) { return (Number(b.ovr) || 70) - (Number(a.ovr) || 70); })
        .slice(0, 11);
      const sum = top.reduce(function (acc, p) { return acc + (Number(p.ovr) || 70); }, 0);
      return Number((sum / top.length).toFixed(1));
    }
    if (/barcelona|real madrid/i.test(clubName)) return 86.5;
    if (/atlético|atletico|athletic|real sociedad|villarreal/i.test(clubName)) return 80.5;
    if (/alavés|alaves|celta|valencia|girona/i.test(clubName)) return 73.5;
    return 77.0;
  }

  function pickPlayerForEvent(st, clubName, preferAttacker) {
    const pool = (st.players || []).filter(function (p) { return p.club === clubName; });
    if (!pool.length) return null;
    if (preferAttacker) {
      const att = pool.filter(function (p) {
        return ['ST', 'LW', 'RW', 'CAM', 'LM', 'RM', 'CM'].includes(normPos(p.pos));
      });
      if (att.length) return att[Math.floor(Math.random() * att.length)];
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function pushMatchEvent(text) {
    if (!matchState) return;
    matchState.events.unshift({
      min: matchState.minute,
      half: matchState.half,
      text: text
    });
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

    const st = ensureLeagueAndCalendar();
    const h = matchState.home;
    const a = matchState.away;
    const hg = matchState.homeGoals;
    const ag = matchState.awayGoals;

    if (matchState.comp === 'Liga') {
      const rowH = st.leagueTable.find(function (r) { return r.club === h; });
      const rowA = st.leagueTable.find(function (r) { return r.club === a; });

      if (rowH) {
        rowH.played += 1;
        rowH.gf += hg;
        rowH.ga += ag;
        rowH.gd = rowH.gf - rowH.ga;
        if (ag === 0) rowH.cs += 1;
        if (hg > ag) { rowH.won += 1; rowH.pts += 3; }
        else if (hg === ag) { rowH.drawn += 1; rowH.pts += 1; }
        else { rowH.lost += 1; }
      }

      if (rowA) {
        rowA.played += 1;
        rowA.gf += ag;
        rowA.ga += hg;
        rowA.gd = rowA.gf - rowA.ga;
        if (hg === 0) rowA.cs += 1;
        if (ag > hg) { rowA.won += 1; rowA.pts += 3; }
        else if (ag === hg) { rowA.drawn += 1; rowA.pts += 1; }
        else { rowA.lost += 1; }
      }
    }

    const lineupIds = new Set((st.lineup || []).map(String));
    (st.players || []).forEach(function (p) {
      if (p.club === st.club && lineupIds.has(String(p.id))) {
        p.apps = (Number(p.apps) || 0) + 1;
        if ((h === st.club && ag === 0) || (a === st.club && hg === 0)) {
          p.cleanSheets = (Number(p.cleanSheets) || 0) + 1;
        }
        const grade = 6.5 + Math.random() * 1.4;
        p.ratingSum = (Number(p.ratingSum) || 0) + grade;
        p.avgRating = Number((p.ratingSum / p.apps).toFixed(2));
      }
    });

    const calItem = st.calendar.find(function (c) { return c.id === matchState.calId; });
    if (calItem) {
      calItem.played = true;
      calItem.scoreHome = hg;
      calItem.scoreAway = ag;
    }

    pushMatchEvent('🏁 Koniec zápasu: ' + h + ' ' + hg + ':' + ag + ' ' + a + '. Pozri si únavu hráčov nižšie.');
  }

  function simulateMatchSecond() {
    if (!matchState || !matchState.running || matchState.finished) return;
    const st = ensureLeagueAndCalendar();

    matchState.elapsedSec += 1;
    const startMin = matchState.half === 1 ? 0 : 45;
    const maxMin = matchState.half === 1 ? 45 : 90;
    const ratio = Math.min(1, matchState.elapsedSec / HALF_SECONDS);
    matchState.minute = Math.min(maxMin, Math.max(1, Math.round(startMin + ratio * 45)));

    const activeIds = new Set((st.lineup || []).map(String));
    (st.players || []).forEach(function (p) {
      if (p.club === st.club && activeIds.has(String(p.id))) {
        p.fatigue = Math.min(100, Number((Number(p.fatigue || 0) + 0.35).toFixed(1)));
      }
    });

    const diff = matchState.homeStr - matchState.awayStr;
    const homeShare = Math.max(0.18, Math.min(0.82, 0.5 + diff * 0.025));

    const r = Math.random();
    if (r < 0.22) {
      const isHome = Math.random() < homeShare;
      const club = isHome ? matchState.home : matchState.away;
      const scorer = pickPlayerForEvent(st, club, true);
      const assisterPool = (st.players || []).filter(function (p) {
        return p.club === club && (!scorer || String(p.id) !== String(scorer.id));
      });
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
    } else if (r < 0.29) {
      const isHome = Math.random() < (1 - homeShare * 0.35);
      const club = isHome ? matchState.home : matchState.away;
      const pl = pickPlayerForEvent(st, club, false);
      if (pl) pl.yellowCards = (Number(pl.yellowCards) || 0) + 1;
      pushMatchEvent('🟨 Žltá karta: ' + (pl ? pl.name : club) + ' (' + club + ').');
    } else if (r < 0.305) {
      const isHome = Math.random() < (1 - homeShare * 0.35);
      const club = isHome ? matchState.home : matchState.away;
      const pl = pickPlayerForEvent(st, club, false);
      if (pl) pl.redCards = (Number(pl.redCards) || 0) + 1;
      pushMatchEvent('🟥 Červená karta! Vylúčený: ' + (pl ? pl.name : club) + ' (' + club + ').');
    } else if (r < 0.43) {
      const isHome = Math.random() < homeShare;
      const club = isHome ? matchState.home : matchState.away;
      const pl = pickPlayerForEvent(st, club, true);
      pushMatchEvent('🔥 Veľká šanca! ' + (pl ? pl.name : club) + ' mal tutovku (' + club + ').');
    } else if (r < 0.54) {
      const isHome = Math.random() < homeShare;
      const club = isHome ? matchState.home : matchState.away;
      pushMatchEvent('🚩 Rohový kop pre tím ' + club + '.');
    } else if (r < 0.63) {
      const isHome = Math.random() < homeShare;
      const club = isHome ? matchState.home : matchState.away;
      const pl = pickPlayerForEvent(st, club, true);
      pushMatchEvent('🎯 Priamy kop rozohráva ' + (pl ? pl.name : club) + ' (' + club + ').');
    }

    if (matchState.elapsedSec >= HALF_SECONDS) {
      matchState.running = false;
      stopMatchInterval();
      if (matchState.half === 1) {
        pushMatchEvent('⏸️ Koniec 1. polčasu (60s). Klikni na Štart 2. polčas (60s).');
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

  function setBaseHiddenForU3(hide) {
    const panel = document.getElementById('u3-panel');
    const bar = document.getElementById('u3-topbar');
    Array.from(document.body.children).forEach(function (el) {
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
        if (el.dataset.u3OrigDisp === undefined) {
          el.dataset.u3OrigDisp = el.style.display || '';
        }
        el.style.display = 'none';
      } else if (el.dataset.u3OrigDisp !== undefined) {
        el.style.display = el.dataset.u3OrigDisp;
        delete el.dataset.u3OrigDisp;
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
    document.querySelectorAll('.u3-top-btn').forEach(function (b) {
      b.classList.remove('active');
    });
  };

  window.u3OpenView = function (viewName) {
    const st = ensureLeagueAndCalendar();
    if (u3View === viewName) {
      window.u3ClosePanel();
      return;
    }
    u3View = viewName;
    if (viewName === 'match' && !matchState) {
      const nextMatch = st.calendar.find(function (c) { return !c.played; }) || st.calendar[0];
      if (nextMatch) {
        window.u3OpenMatch(nextMatch.id);
        return;
      }
    }
    document.querySelectorAll('.u3-top-btn').forEach(function (b) {
      b.classList.toggle('active', b.dataset.u3View === viewName);
    });
    setBaseHiddenForU3(true);
    const panel = document.getElementById('u3-panel');
    if (panel) panel.style.display = 'block';
    renderU3View();
  };

  window.u3OpenMatch = function (calId) {
    const st = ensureLeagueAndCalendar();
    const item = st.calendar.find(function (c) { return c.id === calId; }) ||
      st.calendar.find(function (c) { return !c.played; }) ||
      st.calendar[0];
    if (!item) return;

    stopMatchInterval();
    matchState = {
      calId: item.id,
      comp: item.comp,
      home: item.home,
      away: item.away,
      homeStr: getClubStrength(item.home, st),
      awayStr: getClubStrength(item.away, st),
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
          text: 'Pripravený zápas (' + item.comp + '): ' + item.home + ' vs ' + item.away + '. Odštartuj 1. polčas (60s).'
        }
      ]
    };

    u3View = 'match';
    document.querySelectorAll('.u3-top-btn').forEach(function (b) {
      b.classList.toggle('active', b.dataset.u3View === 'match');
    });
    setBaseHiddenForU3(true);
    const panel = document.getElementById('u3-panel');
    if (panel) panel.style.display = 'block';
    renderU3View();
  };

  window.u3StartHalf = function (halfNum) {
    if (!matchState || matchState.finished) return;
    if (halfNum === 2 && matchState.half === 1 && matchState.elapsedSec >= HALF_SECONDS) {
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
      pushMatchEvent('⏸️ Zápas pozastavený — môžeš spraviť striedanie.');
    }
    renderU3View();
  };

  window.u3SubInMatch = function (onPitchId, benchId) {
    const st = ensureLeagueAndCalendar();
    if (!matchState || !Array.isArray(st.lineup)) return;
    const idx = st.lineup.findIndex(function (x) { return String(x) === String(onPitchId); });
    if (idx === -1) return;
    const outP = st.players.find(function (p) { return String(p.id) === String(onPitchId); });
    const inP = st.players.find(function (p) { return String(p.id) === String(benchId); });
    st.lineup[idx] = benchId;
    pushMatchEvent('🔄 Striedanie: ' + (inP ? inP.name : benchId) + ' strieda ' + (outP ? outP.name : onPitchId) + '.');
    renderU3View();
  };

  window.u3SimulateDayStep = function (stepType) {
    const st = ensureLeagueAndCalendar();
    const nextMatch = st.calendar.find(function (c) { return !c.played; });
    if (!nextMatch) {
      renderU3View();
      return;
    }

    if (stepType === 'rest') {
      st.dayIndex = Number(st.dayIndex || 1) + 1;
      (st.players || []).forEach(function (p) {
        if (p.club === st.club) {
          p.fatigue = Math.max(0, Number((Number(p.fatigue || 0) - 25).toFixed(1)));
        }
      });
      if (st.dayIndex >= nextMatch.day) {
        window.u3OpenMatch(nextMatch.id);
        return;
      }
    } else if (stepType === 'train') {
      st.dayIndex = Number(st.dayIndex || 1) + 1;
      (st.players || []).forEach(function (p) {
        if (p.club === st.club) {
          p.fatigue = Math.min(100, Number((Number(p.fatigue || 0) + 12).toFixed(1)));
          if (Math.random() < 0.35) {
            p.baseOvr = Math.min(99, (Number(p.baseOvr) || 70) + 1);
            p.ovr = Math.min(99, (Number(p.ovr) || 70) + 1);
          }
        }
      });
      if (st.dayIndex >= nextMatch.day) {
        window.u3OpenMatch(nextMatch.id);
        return;
      }
    } else if (stepType === 'match') {
      st.dayIndex = nextMatch.day;
      window.u3OpenMatch(nextMatch.id);
      return;
    }

    renderU3View();
  };

  window.u3SetTableSub = function (subKey) {
    activeTableSub = subKey;
    renderU3View();
  };

  window.u3ChangeSquadPlayerPos = function (playerId, newPos) {
    const st = ensureLeagueAndCalendar();
    const p = (st.players || []).find(function (x) { return String(x.id) === String(playerId); });
    if (!p) return;
    ensurePlayerU3(p);

    const targetPos = normPos(newPos);
    const originPos = normPos(p.homePos || p.pos);
    const penalty = calcPosPenalty(originPos, targetPos);

    p.pos = targetPos;
    p.ovr = Math.max(45, Number(p.baseOvr || 68) - penalty);

    if (typeof window.renderSquad === 'function') {
      try { window.renderSquad(); } catch (e) {}
    }
    if (typeof window.renderTeam === 'function') {
      try { window.renderTeam(); } catch (e) {}
    }
    enhanceSquadWithPositionChanger();
  };

  function enhanceSquadWithPositionChanger() {
    const st = ensureLeagueAndCalendar();
    const squadRoot = document.getElementById('tab-squad') || document.getElementById('squad') || document.body;
    const myPlayers = (st.players || []).filter(function (p) { return p.club === st.club; });
    if (!myPlayers.length) return;

    const rows = squadRoot.querySelectorAll('table tr, .squad-row, .player-row, [class*="player"]');
    rows.forEach(function (tr) {
      if (tr.querySelector('th')) return;
      if (tr.closest('#u3-panel, #u2-panel, #u2-auth-overlay')) return;
      if (tr.querySelector('.u3-pos-picker')) return;

      const txt = tr.textContent || '';
      const matched = myPlayers.find(function (pl) {
        return pl.name && txt.indexOf(pl.name) !== -1;
      });
      if (!matched) return;
      ensurePlayerU3(matched);

      const sel = document.createElement('select');
      sel.className = 'u3-pos-picker';
      sel.setAttribute('aria-label', 'Zmeniť pozíciu hráča');

      ALL_POS.forEach(function (code) {
        const opt = document.createElement('option');
        opt.value = code;
        const pen = calcPosPenalty(matched.homePos || matched.pos, code);
        opt.textContent = code + (pen > 0 ? ' (-' + pen + ' OVR)' : ' (0)');
        if (normPos(matched.pos) === code) opt.selected = true;
        sel.appendChild(opt);
      });

      sel.addEventListener('change', function () {
        window.u3ChangeSquadPlayerPos(matched.id, sel.value);
      });

      const targetCell = tr.querySelector('td:last-child') || tr;
      targetCell.appendChild(sel);
    });
  }

  function renderTablesHtml(st) {
    const subTabs = [
      ['league', 'Liga'],
      ['goals', 'Strelci'],
      ['assists', 'Asistencie'],
      ['yellow', 'Žlté karty'],
      ['red', 'Červené karty'],
      ['cs', 'Čisté kontá']
    ];

    const nav =
      '<div class="u3-subtabs">' +
      subTabs.map(function (t) {
        return '<button type="button" class="u3-subbtn' + (activeTableSub === t[0] ? ' active' : '') + '" onclick="u3SetTableSub(\'' + t[0] + '\')">' + t[1] + '</button>';
      }).join('') +
      '</div>';

    if (activeTableSub === 'league') {
      const rows = (st.leagueTable || []).slice().sort(function (a, b) {
        return (b.pts - a.pts) || (b.gd - a.gd) || (b.gf - a.gf);
      });
      return (
        nav +
        '<table class="u3-tbl"><thead><tr><th>#</th><th>Klub</th><th>Z</th><th>V</th><th>R</th><th>P</th><th>Góly</th><th>ČK</th><th>Body</th></tr></thead><tbody>' +
        rows.map(function (r, idx) {
          return '<tr><td>' + (idx + 1) + '</td><td><b>' + esc(r.club) + '</b></td><td>' + r.played + '</td><td>' + r.won + '</td><td>' + r.drawn + '</td><td>' + r.lost + '</td><td>' + r.gf + ':' + r.ga + '</td><td>' + r.cs + '</td><td><b>' + r.pts + '</b></td></tr>';
        }).join('') +
        '</tbody></table>'
      );
    }

    let label = 'Góly';
    let getVal = function (p) { return Number(p.goals) || 0; };
    if (activeTableSub === 'assists') {
      label = 'Asistencie';
      getVal = function (p) { return Number(p.assists) || 0; };
    } else if (activeTableSub === 'yellow') {
      label = 'Žlté karty';
      getVal = function (p) { return Number(p.yellowCards) || 0; };
    } else if (activeTableSub === 'red') {
      label = 'Červené karty';
      getVal = function (p) { return Number(p.redCards) || 0; };
    } else if (activeTableSub === 'cs') {
      label = 'Čisté kontá';
      getVal = function (p) { return Number(p.cleanSheets) || 0; };
    }

    const sortedPlayers = (st.players || []).slice().sort(function (a, b) {
      return (getVal(b) - getVal(a)) || ((Number(b.ovr) || 0) - (Number(a.ovr) || 0));
    });

    return (
      nav +
      '<table class="u3-tbl"><thead><tr><th>#</th><th>Hráč</th><th>Klub</th><th>' + label + '</th></tr></thead><tbody>' +
      sortedPlayers.slice(0, 15).map(function (p, idx) {
        return '<tr><td>' + (idx + 1) + '</td><td><b>' + esc(p.name) + '</b></td><td>' + esc(p.club || st.club) + '</td><td><b>' + getVal(p) + '</b></td></tr>';
      }).join('') +
      '</tbody></table>'
    );
  }

  function renderCalendarHtml(st) {
    const nextMatch = (st.calendar || []).find(function (c) { return !c.played; });
    return (
      '<div class="u3-day-box">' +
        '<div><b>Aktuálny deň:</b> Deň ' + st.dayIndex + (nextMatch ? ' • Najbližší zápas: Deň ' + nextMatch.day + ' (' + esc(nextMatch.comp) + ')' : ' • Všetky zápasy odohrané') + '</div>' +
        '<div class="u3-day-btns">' +
          '<button type="button" class="u3-btn" onclick="u3SimulateDayStep(\'rest\')">Deň voľna (-únava)</button>' +
          '<button type="button" class="u3-btn" onclick="u3SimulateDayStep(\'train\')">Tréning (+rozvoj / +únava)</button>' +
          (nextMatch ? '<button type="button" class="u3-btn ok" onclick="u3SimulateDayStep(\'match\')">Prejsť na zápas</button>' : '') +
        '</div>' +
      '</div>' +
      '<div class="u3-cal-list">' +
      (st.calendar || []).map(function (m) {
        return (
          '<div class="u3-cal-item">' +
            '<div><b>Deň ' + m.day + ' • ' + esc(m.comp) + '</b>: ' + esc(m.home) + ' vs ' + esc(m.away) +
            (m.played ? ' <span class="u3-score">(' + m.scoreHome + ':' + m.scoreAway + ')</span>' : '') + '</div>' +
            '<div>' +
              (m.played
                ? '<span class="u3-done">Odohrané</span>'
                : '<button type="button" class="u3-btn ok" onclick="u3OpenMatch(\'' + esc(m.id) + '\')">Hrať zápas</button>') +
            '</div>' +
          '</div>'
        );
      }).join('') +
      '</div>'
    );
  }

  function renderMatchHtml(st) {
    if (!matchState) return '<p>Vyber zápas v kalendári.</p>';

    const canStartH1 = matchState.half === 1 && matchState.elapsedSec === 0 && !matchState.finished;
    const canStartH2 = matchState.half === 1 && matchState.elapsedSec >= HALF_SECONDS && !matchState.finished;
    const canPause = !matchState.finished && matchState.elapsedSec > 0 && !(matchState.half === 1 && matchState.elapsedSec >= HALF_SECONDS);

    const myPlayers = (st.players || []).filter(function (p) { return p.club === st.club; });
    const lineupSet = new Set((st.lineup || []).map(String));
    const onPitch = myPlayers.filter(function (p) { return lineupSet.has(String(p.id)); });
    const onBench = myPlayers.filter(function (p) { return !lineupSet.has(String(p.id)); });

    return (
      '<div class="u3-match-head">' +
        '<div class="u3-match-comp">' + esc(matchState.comp) + ' • Polčas ' + matchState.half + ' • ' + matchState.minute + '\' (' + Math.min(HALF_SECONDS, matchState.elapsedSec) + '/' + HALF_SECONDS + 's)</div>' +
        '<div class="u3-scoreboard">' +
          '<span><b>' + esc(matchState.home) + '</b> (' + matchState.homeStr + ')</span>' +
          '<span class="u3-big-score">' + matchState.homeGoals + ' : ' + matchState.awayGoals + '</span>' +
          '<span><b>' + esc(matchState.away) + '</b> (' + matchState.awayStr + ')</span>' +
        '</div>' +
        '<div class="u3-match-ctrls">' +
          (canStartH1 ? '<button type="button" class="u3-btn ok" onclick="u3StartHalf(1)">Štart 1. polčas (60s)</button>' : '') +
          (canStartH2 ? '<button type="button" class="u3-btn ok" onclick="u3StartHalf(2)">Štart 2. polčas (60s)</button>' : '') +
          (canPause ? '<button type="button" class="u3-btn" onclick="u3TogglePauseMatch()">' + (matchState.running ? 'Pauza' : 'Pokračovať') + '</button>' : '') +
          '<button type="button" class="u3-btn" onclick="u3OpenView(\'calendar\')">Kalendár / Ďalší deň</button>' +
        '</div>' +
      '</div>' +
      (onPitch.length && onBench.length
        ? '<div class="u3-sub-box"><b>Striedanie:</b> ' +
            '<select id="u3-sub-out">' +
            onPitch.map(function (p) {
              return '<option value="' + esc(p.id) + '">' + esc(p.name) + ' (Únava ' + Math.round(p.fatigue || 0) + '%)</option>';
            }).join('') +
            '</select> → ' +
            '<select id="u3-sub-in">' +
            onBench.map(function (p) {
              return '<option value="' + esc(p.id) + '">' + esc(p.name) + ' (OVR ' + p.ovr + ')</option>';
            }).join('') +
            '</select> ' +
            '<button type="button" class="u3-btn" onclick="u3SubInMatch(document.getElementById(\'u3-sub-out\').value, document.getElementById(\'u3-sub-in\').value)">Vystriedať</button>' +
          '</div>'
        : '') +
      '<div class="u3-events">' +
        '<b>Udalosti zo zápasu:</b>' +
        matchState.events.map(function (ev) {
          return '<div class="u3-ev">' + ev.min + '\' – ' + esc(ev.text) + '</div>';
        }).join('') +
      '</div>' +
      '<div class="u3-fatigue-box">' +
        '<b>Únava hráčov (' + esc(st.club) + '):</b>' +
        myPlayers.map(function (p) {
          return '<div class="u3-fat-row"><span>' + esc(p.name) + ' (' + esc(p.pos) + ')</span><span>Únava: <b>' + Math.round(p.fatigue || 0) + '%</b></span></div>';
        }).join('') +
      '</div>'
    );
  }

  function renderU3View() {
    const panel = document.getElementById('u3-panel');
    if (!panel || !u3View) return;
    const st = ensureLeagueAndCalendar();

    let title = '';
    let content = '';
    if (u3View === 'calendar') {
      title = '📅 Kalendár (Liga & Pohár)';
      content = renderCalendarHtml(st);
    } else if (u3View === 'tables') {
      title = '📊 Tabuľky a štatistiky';
      content = renderTablesHtml(st);
    } else if (u3View === 'match') {
      title = '⚽ Živý zápas';
      content = renderMatchHtml(st);
    }

    panel.innerHTML =
      '<div class="u3-card">' +
        '<div class="u3-top-row">' +
          '<button type="button" class="u3-back" onclick="u3ClosePanel()">← Späť do hry</button>' +
          '<b>' + title + '</b>' +
        '</div>' +
        content +
      '</div>';
  }

  function ensureU3Bar() {
    if (document.getElementById('u3-topbar')) return;

    const bar = document.createElement('div');
    bar.id = 'u3-topbar';
    bar.className = 'u3-topbar';
    bar.innerHTML =
      '<button type="button" class="u3-top-btn" data-u3-view="calendar" onclick="u3OpenView(\'calendar\')">📅 Kalendár</button>' +
      '<button type="button" class="u3-top-btn" data-u3-view="tables" onclick="u3OpenView(\'tables\')">📊 Tabuľky</button>' +
      '<button type="button" class="u3-top-btn" data-u3-view="match" onclick="u3OpenView(\'match\')">⚽ Zápas</button>';

    const u2Bar = document.getElementById('u2-topbar');
    if (u2Bar && u2Bar.parentNode) {
      u2Bar.parentNode.insertBefore(bar, u2Bar.nextSibling);
    } else {
      document.body.insertBefore(bar, document.body.firstChild);
    }

    const panel = document.createElement('div');
    panel.id = 'u3-panel';
    panel.style.display = 'none';
    bar.insertAdjacentElement('afterend', panel);
  }

  const styleEl = document.createElement('style');
  styleEl.textContent = [
    '.u3-topbar { display:flex; gap:6px; padding:6px 10px 8px; flex-wrap:wrap; background:rgba(11,17,27,0.92); border-bottom:1px solid #263752; }',
    '.u3-top-btn { flex:1 1 100px; padding:7px 9px; border-radius:8px; border:1px solid #3c547a; background:#1a273d; color:#f2f6fc; font-size:11.5px; font-weight:700; cursor:pointer; }',
    '.u3-top-btn.active { background:#227c51; border-color:#46d392; }',
    '#u3-panel { padding:10px; }',
    '.u3-card { background:#141e2e; border:1px solid #2b3d59; border-radius:12px; padding:12px; color:#f2f6fc; }',
    '.u3-top-row { display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px; padding-bottom:8px; border-bottom:1px solid rgba(255,255,255,0.1); }',
    '.u3-back { padding:6px 10px; border-radius:8px; border:1px solid #4d6b9c; background:#223452; color:#fff; font-size:12px; font-weight:700; cursor:pointer; }',
    '.u3-subtabs { display:flex; gap:5px; flex-wrap:wrap; margin-bottom:10px; }',
    '.u3-subbtn { padding:5px 8px; border-radius:7px; border:1px solid #394f73; background:#1a273b; color:#dce7f7; font-size:11px; font-weight:700; cursor:pointer; }',
    '.u3-subbtn.active { background:#237e53; border-color:#46d392; }',
    '.u3-tbl { width:100%; border-collapse:collapse; font-size:11.5px; }',
    '.u3-tbl th, .u3-tbl td { padding:6px 5px; border-bottom:1px solid rgba(255,255,255,0.08); text-align:left; }',
    '.u3-day-box { background:#1b283d; border:1px solid #2d4161; border-radius:9px; padding:8px; margin-bottom:10px; font-size:12px; }',
    '.u3-day-btns { display:flex; gap:6px; flex-wrap:wrap; margin-top:8px; }',
    '.u3-cal-item { display:flex; justify-content:space-between; align-items:center; gap:8px; padding:7px 8px; margin:5px 0; border-radius:8px; background:#192538; border:1px solid #293b57; font-size:11.5px; flex-wrap:wrap; }',
    '.u3-score { color:#5ce8a0; font-weight:700; }',
    '.u3-done { color:#9cb0c9; font-size:11px; }',
    '.u3-btn { padding:6px 9px; border-radius:7px; border:1px solid #48628c; background:#273854; color:#fff; font-size:11px; font-weight:700; cursor:pointer; }',
    '.u3-btn.ok { background:#1e784b; border-color:#3cd084; }',
    '.u3-match-head { background:#1b283d; border:1px solid #2d4161; border-radius:10px; padding:10px; margin-bottom:10px; }',
    '.u3-match-comp { font-size:11px; color:#9cb0c9; margin-bottom:6px; }',
    '.u3-scoreboard { display:flex; justify-content:space-between; align-items:center; gap:8px; font-size:13px; flex-wrap:wrap; }',
    '.u3-big-score { font-size:20px; font-weight:800; color:#5ce8a0; }',
    '.u3-match-ctrls { display:flex; gap:6px; flex-wrap:wrap; margin-top:8px; }',
    '.u3-sub-box { background:#192538; border:1px solid #2a3e5e; border-radius:9px; padding:8px; margin-bottom:10px; font-size:11.5px; }',
    '.u3-sub-box select { background:#0d1420; color:#fff; border:1px solid #3c5378; border-radius:6px; padding:4px; font-size:11px; max-width:100%; }',
    '.u3-events { background:#111927; border:1px solid #263752; border-radius:9px; padding:8px; margin-bottom:10px; max-height:190px; overflow-y:auto; font-size:11.5px; }',
    '.u3-ev { padding:4px 0; border-bottom:1px solid rgba(255,255,255,0.05); }',
    '.u3-fatigue-box { background:#192538; border:1px solid #2a3e5e; border-radius:9px; padding:8px; font-size:11.5px; }',
    '.u3-fat-row { display:flex; justify-content:space-between; padding:3px 0; border-bottom:1px solid rgba(255,255,255,0.04); }',
    '.u3-pos-picker { margin-left:6px; padding:3px 6px; border-radius:6px; border:1px solid #48628c; background:#121c2c; color:#9bf2c6; font-size:10.5px; font-weight:700; }'
  ].join('\n');
  document.head.appendChild(styleEl);

  function bootU3() {
    ensureU3Bar();
    ensureLeagueAndCalendar();
    enhanceSquadWithPositionChanger();

    const observer = new MutationObserver(function () {
      ensureU3Bar();
      enhanceSquadWithPositionChanger();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootU3);
  } else {
    bootU3();
  }
})();
