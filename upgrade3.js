/* FOOTBALL MANAGER 2026/27 – UPDATE 3 (upgrade3.js)
   - Reálne kluby zo zvolenej ligy (žiadne Opponent FC)
   - Dynamická sila tímov podľa kádra + forma zo sezóny
   - Realistickejšie tempo gólov a udalostí počas 2x60s polčasov
*/
(function () {
  'use strict';

  const HALF_SEC = 60;
  const DAY_CYCLE = ['Zápas', 'Tréning', 'Voľný deň', 'Tréning'];

  let isOpen = false;
  let screen = 'hub'; // 'hub' | 'match' | 'table'
  let dayNum = 1;
  let matchIdx = 0;
  let dayNote = 'Pripravený kalendár.';
  let timerId = null;
  let leagueStandings = [];
  let teamDynamicBonus = {};
  let fatigueMap = {};
  let assistsMap = {};
  let yellowMap = {};
  let redMap = {};
  let cleanSheetsMap = {};

  let m = {
    home: '',
    away: '',
    homeStr: 78,
    awayStr: 78,
    hg: 0,
    ag: 0,
    half: 1,
    sec: 0,
    min: 1,
    running: false,
    done: false,
    logged: false,
    events: []
  };

  function hasGameState() {
    return typeof window.state !== 'undefined' && window.state && window.state.club && Array.isArray(window.state.players);
  }

  function getPlayersPool() {
    if (hasGameState()) return window.state.players;
    if (typeof window.database !== 'undefined' && Array.isArray(window.database)) return window.database;
    return [];
  }

  function getSelectedClub() {
    if (hasGameState()) return window.state.club;
    const pool = getPlayersPool();
    return pool.length ? pool[0].club : 'FC Barcelona';
  }

  function getSelectedLeague() {
    if (hasGameState() && window.state.league) return window.state.league;
    const club = getSelectedClub();
    const p = getPlayersPool().find(function (x) { return x.club === club; });
    return p ? p.league : 'La Liga';
  }

  function getClubPlayers(clubName) {
    return getPlayersPool().filter(function (p) { return p.club === clubName; });
  }

  function estimateFallbackClubStrength(clubName, leagueName) {
    const n = String(clubName || '').toLowerCase();
    if (/barcelona|real madrid|manchester city|liverpool|arsenal|bayern|psg|paris saint|inter/.test(n)) return 86.5;
    if (/atlético|atletico|chelsea|tottenham|newcastle|aston villa|dortmund|leverkusen|rb leipzig|napoli|milan|juventus|atalanta|monaco|marseille/.test(n)) return 82.0;
    if (/real sociedad|athletic|betis|villarreal|brighton|west ham|brentford|fulham|stuttgart|frankfurt|hoffenheim|roma|lazio|fiorentina|bologna|nice|lille|lyon/.test(n)) return 78.5;
    if (/alavés|alaves|getafe|osasuna|celta|valencia|girona|las palmas|mallorca|rayo|everton|bournemouth|wolves|crystal palace|ipswich|leicester|augsburg|mainz|freiburg|werder|union|bochum|genoa|parma|como|verona|udinese|cagliari|empoli|venezia|monza|torino|lecce|reims|toulouse|nantes|strasbourg|montpellier|auxerre|angers|havre/.test(n)) return 74.5;
    return leagueName === 'Premier League' ? 77.5 : 75.5;
  }

  function getClubStrength(clubName) {
    const list = getClubPlayers(clubName);
    let base = 76.0;
    if (list.length >= 6) {
      const top = list
        .slice()
        .sort(function (a, b) { return (Number(b.ovr) || 70) - (Number(a.ovr) || 70); })
        .slice(0, 11);
      const avg = top.reduce(function (sum, p) { return sum + (Number(p.ovr) || 70); }, 0) / top.length;
      base = avg;
    } else {
      base = estimateFallbackClubStrength(clubName, getSelectedLeague());
    }
    const dyn = Number(teamDynamicBonus[clubName] || 0);
    return Number(Math.max(62, Math.min(94, base + dyn)).toFixed(1));
  }

  function ensureStandings() {
    const pool = getPlayersPool();
    const myLeague = getSelectedLeague();
    let clubs = Array.from(new Set(
      pool
        .filter(function (p) { return !myLeague || p.league === myLeague; })
        .map(function (p) { return p.club; })
        .filter(Boolean)
    ));

    const myClub = getSelectedClub();
    if (myClub && !clubs.includes(myClub)) clubs.unshift(myClub);

    if (clubs.length < 4) {
      const defaultsByLeague = {
        'La Liga': ['FC Barcelona', 'Real Madrid', 'Atlético Madrid', 'Real Sociedad', 'Athletic Club', 'Real Betis', 'Villarreal', 'Girona', 'Valencia', 'Deportivo Alavés'],
        'Premier League': ['Manchester City', 'Arsenal', 'Liverpool', 'Chelsea', 'Aston Villa', 'Tottenham Hotspur', 'Newcastle United', 'Brighton', 'West Ham United', 'Everton'],
        'Serie A': ['Inter', 'AC Milan', 'Juventus', 'Napoli', 'Atalanta', 'AS Roma', 'Lazio', 'Fiorentina', 'Bologna', 'Torino'],
        'Bundesliga': ['FC Bayern München', 'Bayer 04 Leverkusen', 'Borussia Dortmund', 'RB Leipzig', 'VfB Stuttgart', 'Eintracht Frankfurt', 'SC Freiburg', 'TSG Hoffenheim', 'SV Werder Bremen', 'FC Augsburg'],
        'Ligue 1': ['Paris Saint-Germain', 'AS Monaco', 'Olympique de Marseille', 'LOSC Lille', 'Olympique Lyonnais', 'OGC Nice', 'RC Lens', 'Stade Rennais', 'RC Strasbourg', 'Toulouse FC']
      };
      const extra = defaultsByLeague[myLeague] || defaultsByLeague['La Liga'];
      extra.forEach(function (c) {
        if (!clubs.includes(c)) clubs.push(c);
      });
    }

    const existingByName = {};
    leagueStandings.forEach(function (r) { existingByName[r.club] = r; });

    leagueStandings = clubs.map(function (c) {
      if (teamDynamicBonus[c] === undefined) {
        teamDynamicBonus[c] = Number(((Math.random() - 0.5) * 1.6).toFixed(1));
      }
      return existingByName[c] || {
        club: c,
        p: 0,
        w: 0,
        d: 0,
        l: 0,
        gf: 0,
        ga: 0,
        pts: 0
      };
    });
  }

  function getFatigue(playerId) {
    if (fatigueMap[playerId] === undefined) fatigueMap[playerId] = 8;
    return fatigueMap[playerId];
  }

  function setFatigue(playerId, val) {
    fatigueMap[playerId] = Math.max(0, Math.min(100, Number(val.toFixed(1))));
  }

  function isOnPitch(player) {
    if (hasGameState() && Array.isArray(window.state.lineup) && player.club === getSelectedClub()) {
      return window.state.lineup.includes(player.id);
    }
    return Boolean(player._u3OnPitch);
  }

  function setOnPitch(player, flag) {
    player._u3OnPitch = flag;
    if (hasGameState() && Array.isArray(window.state.lineup) && player.club === getSelectedClub()) {
      const idx = window.state.lineup.indexOf(player.id);
      if (flag && idx === -1 && window.state.lineup.length < 11) {
        window.state.lineup.push(player.id);
      } else if (!flag && idx !== -1) {
        window.state.lineup.splice(idx, 1);
      }
    }
  }

  function getDayType(d) {
    return DAY_CYCLE[(d - 1) % DAY_CYCLE.length];
  }

  function pickOpponent(idx) {
    ensureStandings();
    const myClub = getSelectedClub();
    const opponents = leagueStandings.map(function (r) { return r.club; }).filter(function (c) { return c !== myClub; });
    if (!opponents.length) return 'Real Madrid';
    return opponents[idx % opponents.length];
  }

  function setupNextMatch() {
    stopTimer();
    const myClub = getSelectedClub();
    const opp = pickOpponent(matchIdx);
    const homeFirst = matchIdx % 2 === 0;
    const hClub = homeFirst ? myClub : opp;
    const aClub = homeFirst ? opp : myClub;

    if (hasGameState() && Array.isArray(window.state.lineup)) {
      const mySquad = getClubPlayers(myClub).slice().sort(function (a, b) { return b.ovr - a.ovr; });
      if (window.state.lineup.length === 0 && mySquad.length) {
        window.state.lineup = mySquad.slice(0, 11).map(function (p) { return p.id; });
      }
    }

    m = {
      home: hClub,
      away: aClub,
      homeStr: getClubStrength(hClub),
      awayStr: getClubStrength(aClub),
      hg: 0,
      ag: 0,
      half: 1,
      sec: 0,
      min: 1,
      running: false,
      done: false,
      logged: false,
      events: ['Zápas pripravený: ' + hClub + ' vs ' + aClub]
    };
  }

  function stopTimer() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function addEvent(txt) {
    m.events.unshift(m.min + '\' — ' + txt);
  }

  function pickClubPlayer(clubName, preferAttacker, excludeId) {
    const list = getClubPlayers(clubName).filter(function (p) { return p.id !== excludeId; });
    if (!list.length) return null;
    if (preferAttacker) {
      const att = list.filter(function (p) {
        return ['ST', 'CF', 'LW', 'RW', 'CAM', 'LM', 'RM', 'CM'].includes(String(p.pos || '').toUpperCase());
      });
      if (att.length) return att[Math.floor(Math.random() * att.length)];
    }
    return list[Math.floor(Math.random() * list.length)];
  }

  function syncGameUi() {
    if (hasGameState() && typeof window.renderAll === 'function') {
      try { window.renderAll(); } catch (e) {}
    }
  }

  function applyResultToTable() {
    if (m.logged) return;
    m.logged = true;
    matchIdx += 1;
    ensureStandings();

    const hRow = leagueStandings.find(function (r) { return r.club === m.home; });
    const aRow = leagueStandings.find(function (r) { return r.club === m.away; });

    if (hRow) {
      hRow.p += 1;
      hRow.gf += m.hg;
      hRow.ga += m.ag;
      if (m.hg > m.ag) {
        hRow.w += 1; hRow.pts += 3;
        teamDynamicBonus[m.home] = Number(Math.min(3.5, (teamDynamicBonus[m.home] || 0) + 0.4).toFixed(1));
        teamDynamicBonus[m.away] = Number(Math.max(-3.5, (teamDynamicBonus[m.away] || 0) - 0.3).toFixed(1));
      } else if (m.hg === m.ag) {
        hRow.d += 1; hRow.pts += 1;
      } else {
        hRow.l += 1;
        teamDynamicBonus[m.home] = Number(Math.max(-3.5, (teamDynamicBonus[m.home] || 0) - 0.3).toFixed(1));
        teamDynamicBonus[m.away] = Number(Math.min(3.5, (teamDynamicBonus[m.away] || 0) + 0.4).toFixed(1));
      }
    }

    if (aRow) {
      aRow.p += 1;
      aRow.gf += m.ag;
      aRow.ga += m.hg;
      if (m.ag > m.hg) { aRow.w += 1; aRow.pts += 3; }
      else if (m.ag === m.hg) { aRow.d += 1; aRow.pts += 1; }
      else { aRow.l += 1; }
    }

    const myClub = getSelectedClub();
    getClubPlayers(myClub).forEach(function (p) {
      if (isOnPitch(p)) {
        p.appearances = (Number(p.appearances) || 0) + 1;
        if ((m.home === myClub && m.ag === 0) || (m.away === myClub && m.hg === 0)) {
          cleanSheetsMap[p.id] = (cleanSheetsMap[p.id] || 0) + 1;
        }
      }
    });

    syncGameUi();
  }

  function tickMatch() {
    if (!m.running || m.done) return;
    m.sec += 1;

    const baseMin = m.half === 1 ? 0 : 45;
    m.min = Math.min(m.half === 1 ? 45 : 90, Math.max(1, baseMin + Math.round((m.sec / HALF_SEC) * 45)));

    const myClub = getSelectedClub();
    getClubPlayers(myClub).forEach(function (p) {
      if (isOnPitch(p)) {
        setFatigue(p.id, getFatigue(p.id) + 0.35);
      }
    });

    const diff = (m.homeStr + 1.2) - m.awayStr;
    const homeGoalShare = Math.max(0.16, Math.min(0.84, 0.5 + diff * 0.035));
    const r = Math.random();

    if (r < 0.032) {
      const homeGoal = Math.random() < homeGoalShare;
      const club = homeGoal ? m.home : m.away;
      if (homeGoal) m.hg += 1;
      else m.ag += 1;

      const scorer = pickClubPlayer(club, true, null);
      const assister = Math.random() < 0.7 ? pickClubPlayer(club, true, scorer ? scorer.id : null) : null;

      if (scorer) scorer.goals = (Number(scorer.goals) || 0) + 1;
      if (assister) assistsMap[assister.id] = (assistsMap[assister.id] || 0) + 1;

      addEvent(
        'GÓL! ' + (scorer ? scorer.name : club) + ' (' + club + ')' +
        (assister ? ' • Asistencia: ' + assister.name : '') +
        ' [' + m.hg + ':' + m.ag + ']'
      );
    } else if (r < 0.055) {
      const club = Math.random() < homeGoalShare ? m.home : m.away;
      const pl = pickClubPlayer(club, true, null);
      addEvent('Šanca! ' + (pl ? pl.name : club) + ' zakončil strelou (' + club + ').');
    } else if (r < 0.072) {
      const club = Math.random() < homeGoalShare ? m.home : m.away;
      addEvent('Rohový kop pre ' + club + '.');
    } else if (r < 0.086) {
      const club = Math.random() < (1 - homeGoalShare * 0.3) ? m.home : m.away;
      const pl = pickClubPlayer(club, false, null);
      if (pl) yellowMap[pl.id] = (yellowMap[pl.id] || 0) + 1;
      addEvent('Žltá karta: ' + (pl ? pl.name : club) + ' (' + club + ').');
    } else if (r < 0.096) {
      const club = Math.random() < homeGoalShare ? m.home : m.away;
      const pl = pickClubPlayer(club, true, null);
      addEvent('Priamy kop z nebezpečnej vzdialenosti (' + club + ').');
    } else if (r < 0.099) {
      const club = Math.random() < 0.5 ? m.home : m.away;
      const pl = pickClubPlayer(club, false, null);
      if (pl) redMap[pl.id] = (redMap[pl.id] || 0) + 1;
      addEvent('Červená karta: ' + (pl ? pl.name : club) + ' (' + club + ').');
    }

    if (m.sec >= HALF_SEC) {
      m.running = false;
      stopTimer();
      if (m.half === 1) {
        addEvent('Koniec 1. polčasu (60s). Klikni na Štart 2. polčas.');
      } else {
        m.done = true;
        addEvent('Koniec zápasu: ' + m.home + ' ' + m.hg + ':' + m.ag + ' ' + m.away + '.');
        applyResultToTable();
      }
    }

    drawBox();
  }

  window.u3ToggleOpen = function () {
    isOpen = !isOpen;
    if (isOpen) {
      ensureStandings();
      const myClub = getSelectedClub();
      if (!m.home || (!m.running && m.sec === 0 && !m.done && m.home !== myClub && m.away !== myClub)) {
        setupNextMatch();
      }
    }
    drawBox();
  };

  window.u3GoScreen = function (name) {
    screen = name;
    drawBox();
  };

  window.u3NextDay = function () {
    if (screen === 'match' && !m.done && !m.logged) {
      applyResultToTable();
    }
    stopTimer();
    dayNum += 1;
    const kind = getDayType(dayNum);
    const mySquad = getClubPlayers(getSelectedClub());

    if (kind === 'Voľný deň') {
      mySquad.forEach(function (p) {
        setFatigue(p.id, getFatigue(p.id) - 25);
      });
      dayNote = 'Deň ' + dayNum + ': Voľný deň — regenerácia (-25% únava).';
      screen = 'hub';
    } else if (kind === 'Tréning') {
      mySquad.forEach(function (p) {
        setFatigue(p.id, getFatigue(p.id) + 12);
        if (Math.random() < 0.25) {
          p.ovr = Math.min(99, (Number(p.ovr) || 70) + 1);
        }
      });
      dayNote = 'Deň ' + dayNum + ': Tréning — príprava tímu (+12% únava).';
      screen = 'hub';
      syncGameUi();
    } else {
      setupNextMatch();
      dayNote = 'Deň ' + dayNum + ': Zápas — ' + m.home + ' vs ' + m.away + '.';
      screen = 'match';
    }
    drawBox();
  };

  window.u3StartHalf = function (hNum) {
    if (m.done) return;
    if (hNum === 2 && m.half === 1 && m.sec >= HALF_SEC) {
      m.half = 2;
      m.sec = 0;
      m.min = 46;
      addEvent('Začal 2. polčas (60s).');
    } else if (hNum === 1 && m.sec === 0) {
      addEvent('Začal 1. polčas (60s).');
    }
    m.running = true;
    stopTimer();
    timerId = setInterval(tickMatch, 1000);
    drawBox();
  };

  window.u3PauseToggle = function () {
    if (m.done) return;
    m.running = !m.running;
    if (m.running) {
      stopTimer();
      timerId = setInterval(tickMatch, 1000);
      addEvent('Pokračujeme.');
    } else {
      stopTimer();
      addEvent('Pauza.');
    }
    drawBox();
  };

  window.u3Sub = function (outId, inId) {
    const list = getClubPlayers(getSelectedClub());
    const outP = list.find(function (p) { return String(p.id) === String(outId); });
    const inP = list.find(function (p) { return String(p.id) === String(inId); });
    if (!outP || !inP) return;

    if (hasGameState() && Array.isArray(window.state.lineup)) {
      const idx = window.state.lineup.indexOf(outP.id);
      if (idx !== -1) window.state.lineup[idx] = inP.id;
    } else {
      setOnPitch(outP, false);
      setOnPitch(inP, true);
    }

    addEvent('Striedanie: ' + inP.name + ' za ' + outP.name + '.');
    syncGameUi();
    drawBox();
  };

  function renderMatchView() {
    const myClub = getSelectedClub();
    const mySquad = getClubPlayers(myClub);
    const onPitch = mySquad.filter(function (p) { return isOnPitch(p); });
    const bench = mySquad.filter(function (p) { return !isOnPitch(p); });

    const h1Btn = (m.half === 1 && m.sec === 0 && !m.done)
      ? '<button type="button" onclick="u3StartHalf(1)">Štart 1. polčas (60s)</button>' : '';
    const h2Btn = (m.half === 1 && m.sec >= HALF_SEC && !m.done)
      ? '<button type="button" onclick="u3StartHalf(2)">Štart 2. polčas (60s)</button>' : '';
    const pauseBtn = (!m.done && m.sec > 0 && !(m.half === 1 && m.sec >= HALF_SEC))
      ? '<button type="button" onclick="u3PauseToggle()">' + (m.running ? 'Pauza' : 'Pokračovať') + '</button>' : '';

    return (
      '<div><b>Klub:</b> ' + myClub + ' (' + getSelectedLeague() + ')</div>' +
      '<div><b>Zápas:</b> ' + m.home + ' (' + m.homeStr + ') <b>' + m.hg + ' : ' + m.ag + '</b> ' + m.away + ' (' + m.awayStr + ')</div>' +
      '<div>Polčas: ' + m.half + ' | Minúta: ' + m.min + '\' | Čas: ' + Math.min(HALF_SEC, m.sec) + '/' + HALF_SEC + 's</div>' +
      '<div style="margin:6px 0;display:flex;gap:6px;flex-wrap:wrap;">' +
        h1Btn + h2Btn + pauseBtn +
        '<button type="button" onclick="u3NextDay()">Ďalší deň →</button>' +
        '<button type="button" onclick="u3GoScreen(\'table\')">Ukázať tabuľku</button>' +
      '</div>' +
      (onPitch.length && bench.length
        ? '<div style="margin:6px 0;">' +
            '<b>Striedanie:</b> ' +
            '<select id="u3-out">' + onPitch.map(function (p) { return '<option value="' + p.id + '">' + p.name + ' (Únava ' + Math.round(getFatigue(p.id)) + '%)</option>'; }).join('') + '</select>' +
            ' → ' +
            '<select id="u3-in">' + bench.map(function (p) { return '<option value="' + p.id + '">' + p.name + ' (OVR ' + p.ovr + ')</option>'; }).join('') + '</select>' +
            ' <button type="button" onclick="u3Sub(document.getElementById(\'u3-out\').value, document.getElementById(\'u3-in\').value)">Vystriedať</button>' +
          '</div>'
        : '') +
      '<div style="max-height:110px;overflow:auto;border:1px solid #444;padding:6px;margin:6px 0;">' +
        '<b>Udalosti:</b><br>' + m.events.map(function (ev) { return '<div>' + ev + '</div>'; }).join('') +
      '</div>' +
      '<div style="max-height:105px;overflow:auto;border:1px solid #444;padding:6px;">' +
        '<b>Hráči (' + myClub + ') — Únava / Góly:</b><br>' +
        mySquad.slice(0, 16).map(function (p) {
          return '<div>' + p.name + ' (' + p.pos + ', OVR ' + p.ovr + '): únava ' + Math.round(getFatigue(p.id)) + '% | góly: ' + (Number(p.goals) || 0) + '</div>';
        }).join('') +
      '</div>'
    );
  }

  function renderTableView() {
    ensureStandings();
    const myClub = getSelectedClub();
    const sorted = leagueStandings.slice().sort(function (a, b) {
      return (b.pts - a.pts) || ((b.gf - b.ga) - (a.gf - a.ga)) || (b.gf - a.gf);
    });
    const topScorers = getPlayersPool()
      .filter(function (p) { return (Number(p.goals) || 0) > 0; })
      .sort(function (a, b) { return (Number(b.goals) || 0) - (Number(a.goals) || 0); })
      .slice(0, 8);

    return (
      '<div><b>Tabuľka — ' + getSelectedLeague() + '</b></div>' +
      '<table style="width:100%;border-collapse:collapse;margin:6px 0;font-size:12px;">' +
        '<tr><th>#</th><th>Tím</th><th>Sila</th><th>Z</th><th>V</th><th>R</th><th>P</th><th>Góly</th><th>Body</th></tr>' +
        sorted.map(function (t, i) {
          const mark = t.club === myClub ? ' style="background:#1c3a2d;font-weight:bold;"' : '';
          return '<tr' + mark + '><td>' + (i + 1) + '.</td><td>' + t.club + '</td><td>' + getClubStrength(t.club) + '</td><td>' + t.p + '</td><td>' + t.w + '</td><td>' + t.d + '</td><td>' + t.l + '</td><td>' + t.gf + ':' + t.ga + '</td><td><b>' + t.pts + '</b></td></tr>';
        }).join('') +
      '</table>' +
      (topScorers.length
        ? '<div style="margin:6px 0;font-size:12px;"><b>Najlepší strelci:</b> ' +
            topScorers.map(function (p) { return p.name + ' (' + p.club + ': ' + p.goals + ')'; }).join(', ') +
          '</div>'
        : '') +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">' +
        '<button type="button" onclick="u3GoScreen(\'hub\')">Kalendár</button>' +
        '<button type="button" onclick="u3NextDay()">Ďalší deň →</button>' +
      '</div>'
    );
  }

  function renderHubView() {
    const kind = getDayType(dayNum);
    const myClub = getSelectedClub();
    return (
      '<div><b>Vybraný klub:</b> ' + myClub + ' (' + getClubStrength(myClub) + ') • ' + getSelectedLeague() + '</div>' +
      '<div><b>Kalendár — Deň ' + dayNum + ' (' + kind + ')</b></div>' +
      '<div style="margin:4px 0;">' + dayNote + '</div>' +
      '<div style="margin:6px 0;font-size:12px;">Poradie dní: Zápas → Tréning → Voľný deň → Tréning → Zápas</div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">' +
        (kind === 'Zápas' ? '<button type="button" onclick="u3GoScreen(\'match\')">Otvoriť zápas</button>' : '') +
        '<button type="button" onclick="u3NextDay()">Ďalší deň →</button>' +
        '<button type="button" onclick="u3GoScreen(\'table\')">Ukázať tabuľku</button>' +
      '</div>'
    );
  }

  function drawBox() {
    if (!document.body) return;
    let iconBtn = document.getElementById('u3-icon-btn');
    if (!iconBtn) {
      iconBtn = document.createElement('button');
      iconBtn.id = 'u3-icon-btn';
      iconBtn.type = 'button';
      iconBtn.textContent = '⚽ Zápasy & Kalendár';
      iconBtn.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:999999;padding:10px 14px;background:#1b6b43;color:#fff;border:2px solid #fff;border-radius:10px;font-weight:700;cursor:pointer;';
      iconBtn.onclick = window.u3ToggleOpen;
      document.body.appendChild(iconBtn);
    }

    let box = document.getElementById('u3-box');
    if (!box) {
      box = document.createElement('div');
      box.id = 'u3-box';
      box.style.cssText = 'display:none;position:fixed;left:10px;right:10px;bottom:60px;max-height:72vh;overflow:auto;z-index:999999;background:#141b24;color:#fff;border:2px solid #48b87d;border-radius:10px;padding:12px;font-family:sans-serif;font-size:13px;';
      document.body.appendChild(box);
    }

    if (!isOpen) {
      box.style.display = 'none';
      return;
    }

    box.style.display = 'block';
    let bodyHtml = '';
    if (screen === 'match') bodyHtml = renderMatchView();
    else if (screen === 'table') bodyHtml = renderTableView();
    else bodyHtml = renderHubView();

    box.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;border-bottom:1px solid #333;padding-bottom:6px;">' +
        '<b>UPDATE 3 — Kalendár, Zápasy & Tabuľka</b>' +
        '<button type="button" onclick="u3ToggleOpen()">Zavrieť</button>' +
      '</div>' +
      bodyHtml;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', drawBox);
  } else {
    drawBox();
  }
  setInterval(drawBox, 1500);
})();
