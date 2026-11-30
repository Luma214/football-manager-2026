/* FOOTBALL MANAGER 2026/27 – UPDATE 3 (upgrade3.js)
   - Číta aktuálny klub a ligu (napr. Arsenal / Premier League) aj z HUD (#hud-club) a state
   - Zobrazuje zostavu (ihrisko + lavička), pauzu, striedania, únavu a udalosti
   - Polčasy 2 x 60 sekúnd, reálni súperi z danej ligy, dynamická sila tímov
   - Kalendár po dňoch (Zápas -> Tréning -> Voľný deň -> Tréning) + Tabuľka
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
  let trackedClub = '';
  let leagueStandings = [];
  let teamBonus = {};
  let fatigueMap = {};
  let assistsMap = {};
  let yellowMap = {};
  let redMap = {};
  let cleanSheetsMap = {};

  let m = {
    home: '',
    away: '',
    homeStr: 80,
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

  function getHudClubAndLeague() {
    const hud = document.getElementById('hud-club');
    if (hud && hud.textContent && hud.textContent.trim()) {
      const parts = hud.textContent.split('•').map(function (s) { return s.trim(); }).filter(Boolean);
      if (parts.length >= 2) {
        return { club: parts[0], league: parts[1] };
      }
      if (parts.length === 1) {
        return { club: parts[0], league: '' };
      }
    }
    return { club: '', league: '' };
  }

  function getPlayersPool() {
    try {
      if (typeof state !== 'undefined' && state && Array.isArray(state.players) && state.players.length) {
        return state.players;
      }
    } catch (e) {}
    try {
      if (typeof database !== 'undefined' && Array.isArray(database) && database.length) {
        return database;
      }
    } catch (e) {}
    return [];
  }

  function getCurrentClub() {
    const hudInfo = getHudClubAndLeague();
    if (hudInfo.club) return hudInfo.club;
    try {
      if (typeof state !== 'undefined' && state && state.club) return String(state.club);
    } catch (e) {}
    const pool = getPlayersPool();
    return pool.length ? pool[0].club : 'Arsenal';
  }

  function getCurrentLeague() {
    const hudInfo = getHudClubAndLeague();
    if (hudInfo.league) return hudInfo.league;
    try {
      if (typeof state !== 'undefined' && state && state.league) return String(state.league);
    } catch (e) {}
    const club = getCurrentClub();
    const found = getPlayersPool().find(function (p) { return p.club === club; });
    return found && found.league ? found.league : 'Premier League';
  }

  function getClubRoster(clubName) {
    const list = getPlayersPool().filter(function (p) { return p.club === clubName; });
    if (list.length) return list;
    return [
      { id: clubName + '_1', name: clubName + ' Brankár', pos: 'GK', ovr: 78, goals: 0, appearances: 0, club: clubName },
      { id: clubName + '_2', name: clubName + ' Obranca 1', pos: 'CB', ovr: 78, goals: 0, appearances: 0, club: clubName },
      { id: clubName + '_3', name: clubName + ' Obranca 2', pos: 'CB', ovr: 77, goals: 0, appearances: 0, club: clubName },
      { id: clubName + '_4', name: clubName + ' Záložník 1', pos: 'CM', ovr: 79, goals: 0, appearances: 0, club: clubName },
      { id: clubName + '_5', name: clubName + ' Krídlo 1', pos: 'LW', ovr: 80, goals: 0, appearances: 0, club: clubName },
      { id: clubName + '_6', name: clubName + ' Útočník 1', pos: 'ST', ovr: 81, goals: 0, appearances: 0, club: clubName }
    ];
  }

  function estimateClubBaseStr(clubName, leagueName) {
    const n = String(clubName || '').toLowerCase();
    if (/arsenal|manchester city|liverpool|real madrid|barcelona|bayern|psg|paris saint|inter/.test(n)) return 86.0;
    if (/chelsea|tottenham|aston villa|newcastle|atlético|atletico|dortmund|leverkusen|rb leipzig|napoli|milan|juventus|atalanta|monaco|marseille/.test(n)) return 81.5;
    if (/brighton|west ham|fulham|brentford|real sociedad|athletic|betis|villarreal|stuttgart|frankfurt|roma|lazio|fiorentina|bologna|nice|lille|lyon/.test(n)) return 78.0;
    if (/everton|bournemouth|wolves|crystal palace|ipswich|leicester|southampton|alavés|alaves|getafe|osasuna|celta|valencia|girona|augsburg|mainz|freiburg|werder|union|genoa|parma|como|verona|udinese|cagliari|empoli|monza|torino|lecce|reims|toulouse|nantes|strasbourg|montpellier|auxerre/.test(n)) return 74.0;
    return leagueName === 'Premier League' ? 77.5 : 75.5;
  }

  function getClubStrength(clubName) {
    const roster = getClubRoster(clubName).filter(function (p) { return Number(p.ovr) > 0; });
    let base = estimateClubBaseStr(clubName, getCurrentLeague());
    if (roster.length >= 6) {
      const top11 = roster.slice().sort(function (a, b) { return b.ovr - a.ovr; }).slice(0, 11);
      const avg = top11.reduce(function (s, p) { return s + Number(p.ovr || 75); }, 0) / top11.length;
      base = Number(((base * 0.45) + (avg * 0.55)).toFixed(1));
    }
    const bonus = Number(teamBonus[clubName] || 0);
    return Number(Math.max(63, Math.min(93, base + bonus)).toFixed(1));
  }

  function getLeagueClubsList(leagueName, myClub) {
    const pool = getPlayersPool();
    let list = Array.from(new Set(
      pool
        .filter(function (p) { return !leagueName || p.league === leagueName; })
        .map(function (p) { return p.club; })
        .filter(Boolean)
    ));

    if (myClub && !list.includes(myClub)) {
      list.unshift(myClub);
    }

    const fallbackByLeague = {
      'Premier League': ['Arsenal', 'Manchester City', 'Liverpool', 'Chelsea', 'Aston Villa', 'Tottenham Hotspur', 'Newcastle United', 'Brighton', 'West Ham United', 'Everton'],
      'La Liga': ['FC Barcelona', 'Real Madrid', 'Atlético Madrid', 'Real Sociedad', 'Athletic Club', 'Real Betis', 'Villarreal', 'Girona', 'Valencia', 'Deportivo Alavés'],
      'Serie A': ['Inter', 'AC Milan', 'Juventus', 'Napoli', 'Atalanta', 'AS Roma', 'Lazio', 'Fiorentina', 'Bologna', 'Torino'],
      'Bundesliga': ['FC Bayern München', 'Bayer 04 Leverkusen', 'Borussia Dortmund', 'RB Leipzig', 'VfB Stuttgart', 'Eintracht Frankfurt', 'SC Freiburg', 'TSG Hoffenheim', 'SV Werder Bremen', 'FC Augsburg'],
      'Ligue 1': ['Paris Saint-Germain', 'AS Monaco', 'Olympique de Marseille', 'LOSC Lille', 'Olympique Lyonnais', 'OGC Nice', 'RC Lens', 'Stade Rennais', 'RC Strasbourg', 'Toulouse FC']
    };

    if (list.length < 4) {
      const extra = fallbackByLeague[leagueName] || fallbackByLeague['Premier League'];
      extra.forEach(function (c) {
        if (!list.includes(c)) list.push(c);
      });
    }
    return list;
  }

  function rebuildStandingsForCurrentLeague() {
    const myClub = getCurrentClub();
    const myLeague = getCurrentLeague();
    const clubs = getLeagueClubsList(myLeague, myClub);
    leagueStandings = clubs.map(function (c) {
      if (teamBonus[c] === undefined) {
        teamBonus[c] = Number(((Math.random() - 0.5) * 1.4).toFixed(1));
      }
      return { club: c, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
    });
  }

  function ensureStandings() {
    const myClub = getCurrentClub();
    const myLeague = getCurrentLeague();
    if (!leagueStandings.length || !leagueStandings.some(function (r) { return r.club === myClub; })) {
      rebuildStandingsForCurrentLeague();
    } else if (myLeague) {
      const clubs = getLeagueClubsList(myLeague, myClub);
      const map = {};
      leagueStandings.forEach(function (r) { map[r.club] = r; });
      leagueStandings = clubs.map(function (c) {
        return map[c] || { club: c, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
      });
    }
  }

  function getFatigue(id) {
    if (fatigueMap[id] === undefined) fatigueMap[id] = 6;
    return fatigueMap[id];
  }

  function setFatigue(id, val) {
    fatigueMap[id] = Math.max(0, Math.min(100, Number(val.toFixed(1))));
  }

  function ensureLineupIds(myClub) {
    const roster = getClubRoster(myClub);
    try {
      if (typeof state !== 'undefined' && state && state.club === myClub) {
        if (!Array.isArray(state.lineup) || state.lineup.length === 0) {
          state.lineup = roster.slice().sort(function (a, b) { return b.ovr - a.ovr; }).slice(0, 11).map(function (p) { return p.id; });
        }
        return state.lineup;
      }
    } catch (e) {}
    if (!myClub._u3Lineup) {
      myClub._u3Lineup = roster.slice().sort(function (a, b) { return b.ovr - a.ovr; }).slice(0, 11).map(function (p) { return p.id; });
    }
    return myClub._u3Lineup;
  }

  function isPlayerStarter(player, myClub) {
    const ids = ensureLineupIds(myClub);
    return ids.includes(player.id);
  }

  function getDayType(d) {
    return DAY_CYCLE[(d - 1) % DAY_CYCLE.length];
  }

  function pickNextOpponent(idx) {
    ensureStandings();
    const myClub = getCurrentClub();
    const opps = leagueStandings.map(function (r) { return r.club; }).filter(function (c) { return c !== myClub; });
    if (!opps.length) return 'Chelsea';
    return opps[idx % opps.length];
  }

  function setupNextMatch() {
    stopTimer();
    const myClub = getCurrentClub();
    const opp = pickNextOpponent(matchIdx);
    const isHome = matchIdx % 2 === 0;
    const hClub = isHome ? myClub : opp;
    const aClub = isHome ? opp : myClub;
    ensureLineupIds(myClub);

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
      events: ['Zápas pripravený: ' + hClub + ' vs ' + aClub + ' (1. polčas 60s, 2. polčas 60s)']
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

  function pickPlayerFromClub(clubName, attackerBias, excludeId) {
    const list = getClubRoster(clubName).filter(function (p) { return p.id !== excludeId; });
    if (!list.length) return null;
    if (attackerBias) {
      const att = list.filter(function (p) {
        return ['ST', 'CF', 'LW', 'RW', 'CAM', 'LM', 'RM', 'CM'].includes(String(p.pos || '').toUpperCase());
      });
      if (att.length) return att[Math.floor(Math.random() * att.length)];
    }
    return list[Math.floor(Math.random() * list.length)];
  }

  function refreshParentUi() {
    try {
      if (typeof state !== 'undefined' && state && typeof renderAll === 'function') {
        renderAll();
      }
    } catch (e) {}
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
        teamBonus[m.home] = Number(Math.min(3.5, (teamBonus[m.home] || 0) + 0.4).toFixed(1));
        teamBonus[m.away] = Number(Math.max(-3.5, (teamBonus[m.away] || 0) - 0.3).toFixed(1));
      } else if (m.hg === m.ag) {
        hRow.d += 1; hRow.pts += 1;
      } else {
        hRow.l += 1;
        teamBonus[m.home] = Number(Math.max(-3.5, (teamBonus[m.home] || 0) - 0.3).toFixed(1));
        teamBonus[m.away] = Number(Math.min(3.5, (teamBonus[m.away] || 0) + 0.4).toFixed(1));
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

    const myClub = getCurrentClub();
    getClubRoster(myClub).forEach(function (p) {
      if (isPlayerStarter(p, myClub)) {
        p.appearances = (Number(p.appearances) || 0) + 1;
        if ((m.home === myClub && m.ag === 0) || (m.away === myClub && m.hg === 0)) {
          cleanSheetsMap[p.id] = (cleanSheetsMap[p.id] || 0) + 1;
        }
      }
    });

    refreshParentUi();
  }

  function tickMatch() {
    if (!m.running || m.done) return;
    m.sec += 1;

    const startMin = m.half === 1 ? 0 : 45;
    m.min = Math.min(m.half === 1 ? 45 : 90, Math.max(1, startMin + Math.round((m.sec / HALF_SEC) * 45)));

    const myClub = getCurrentClub();
    getClubRoster(myClub).forEach(function (p) {
      if (isPlayerStarter(p, myClub)) {
        setFatigue(p.id, getFatigue(p.id) + 0.35);
      }
    });

    const diff = (m.homeStr + 1.0) - m.awayStr;
    const homeGoalShare = Math.max(0.15, Math.min(0.85, 0.5 + diff * 0.035));
    const r = Math.random();

    if (r < 0.028) {
      const homeGoal = Math.random() < homeGoalShare;
      const club = homeGoal ? m.home : m.away;
      if (homeGoal) m.hg += 1;
      else m.ag += 1;

      const scorer = pickPlayerFromClub(club, true, null);
      const assister = Math.random() < 0.72 ? pickPlayerFromClub(club, true, scorer ? scorer.id : null) : null;

      if (scorer) scorer.goals = (Number(scorer.goals) || 0) + 1;
      if (assister) assistsMap[assister.id] = (assistsMap[assister.id] || 0) + 1;

      addEvent(
        'GÓL! ' + (scorer ? scorer.name : club) + ' (' + club + ')' +
        (assister ? ' • Asistencia: ' + assister.name : '') +
        ' [' + m.hg + ':' + m.ag + ']'
      );
    } else if (r < 0.052) {
      const club = Math.random() < homeGoalShare ? m.home : m.away;
      const pl = pickPlayerFromClub(club, true, null);
      addEvent('Šanca! ' + (pl ? pl.name : club) + ' pálil na bránu (' + club + ').');
    } else if (r < 0.070) {
      const club = Math.random() < homeGoalShare ? m.home : m.away;
      addEvent('Rohový kop pre ' + club + '.');
    } else if (r < 0.084) {
      const club = Math.random() < (1 - homeGoalShare * 0.3) ? m.home : m.away;
      const pl = pickPlayerFromClub(club, false, null);
      if (pl) yellowMap[pl.id] = (yellowMap[pl.id] || 0) + 1;
      addEvent('Žltá karta: ' + (pl ? pl.name : club) + ' (' + club + ').');
    } else if (r < 0.094) {
      const club = Math.random() < homeGoalShare ? m.home : m.away;
      const pl = pickPlayerFromClub(club, true, null);
      addEvent('Priamy kop z dobrej pozície (' + club + ').');
    } else if (r < 0.098) {
      const club = Math.random() < 0.5 ? m.home : m.away;
      const pl = pickPlayerFromClub(club, false, null);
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

  function syncClubContextIfChanged() {
    const currentClub = getCurrentClub();
    if (!currentClub) return;
    if (trackedClub && trackedClub !== currentClub) {
      stopTimer();
      dayNum = 1;
      matchIdx = 0;
      leagueStandings = [];
      teamBonus = {};
      dayNote = 'Nová kariéra za tím ' + currentClub + ' (' + getCurrentLeague() + ').';
      setupNextMatch();
    }
    trackedClub = currentClub;
    ensureStandings();
    if (!m.home || (!m.running && m.sec === 0 && !m.done && m.home !== currentClub && m.away !== currentClub)) {
      setupNextMatch();
    }
  }

  window.u3ToggleOpen = function () {
    isOpen = !isOpen;
    if (isOpen) syncClubContextIfChanged();
    drawBox();
  };

  window.u3GoScreen = function (name) {
    syncClubContextIfChanged();
    screen = name;
    drawBox();
  };

  window.u3NextDay = function () {
    syncClubContextIfChanged();
    if (screen === 'match' && !m.done && !m.logged) {
      applyResultToTable();
    }
    stopTimer();
    dayNum += 1;
    const kind = getDayType(dayNum);
    const myClub = getCurrentClub();
    const roster = getClubRoster(myClub);

    if (kind === 'Voľný deň') {
      roster.forEach(function (p) { setFatigue(p.id, getFatigue(p.id) - 25); });
      dayNote = 'Deň ' + dayNum + ': Voľný deň — oddych (-25% únava).';
      screen = 'hub';
    } else if (kind === 'Tréning') {
      roster.forEach(function (p) {
        setFatigue(p.id, getFatigue(p.id) + 12);
        if (Math.random() < 0.25) p.ovr = Math.min(99, (Number(p.ovr) || 75) + 1);
      });
      dayNote = 'Deň ' + dayNum + ': Tréning — príprava tímu (+12% únava).';
      screen = 'hub';
      refreshParentUi();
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
    const myClub = getCurrentClub();
    const roster = getClubRoster(myClub);
    const outP = roster.find(function (p) { return String(p.id) === String(outId); });
    const inP = roster.find(function (p) { return String(p.id) === String(inId); });
    if (!outP || !inP) return;

    const ids = ensureLineupIds(myClub);
    const idx = ids.indexOf(outP.id);
    if (idx !== -1 && !ids.includes(inP.id)) {
      ids[idx] = inP.id;
    }

    addEvent('Striedanie: ' + inP.name + ' za ' + outP.name + '.');
    refreshParentUi();
    drawBox();
  };

  function renderMatchView() {
    const myClub = getCurrentClub();
    const roster = getClubRoster(myClub);
    const onPitch = roster.filter(function (p) { return isPlayerStarter(p, myClub); });
    const bench = roster.filter(function (p) { return !isPlayerStarter(p, myClub); });

    const h1Btn = (m.half === 1 && m.sec === 0 && !m.done)
      ? '<button type="button" onclick="u3StartHalf(1)">Štart 1. polčas (60s)</button>' : '';
    const h2Btn = (m.half === 1 && m.sec >= HALF_SEC && !m.done)
      ? '<button type="button" onclick="u3StartHalf(2)">Štart 2. polčas (60s)</button>' : '';
    const pauseBtn = (!m.done && m.sec > 0 && !(m.half === 1 && m.sec >= HALF_SEC))
      ? '<button type="button" onclick="u3PauseToggle()">' + (m.running ? 'Pauza' : 'Pokračovať') + '</button>' : '';

    return (
      '<div><b>Tím:</b> ' + myClub + ' (' + getCurrentLeague() + ')</div>' +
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
            '<select id="u3-out">' + onPitch.map(function (p) { return '<option value="' + p.id + '">' + p.name + ' (' + p.pos + ', únava ' + Math.round(getFatigue(p.id)) + '%)</option>'; }).join('') + '</select>' +
            ' → ' +
            '<select id="u3-in">' + bench.map(function (p) { return '<option value="' + p.id + '">' + p.name + ' (' + p.pos + ', OVR ' + p.ovr + ')</option>'; }).join('') + '</select>' +
            ' <button type="button" onclick="u3Sub(document.getElementById(\'u3-out\').value, document.getElementById(\'u3-in\').value)">Vystriedať</button>' +
          '</div>'
        : '') +
      '<div style="max-height:95px;overflow:auto;border:1px solid #444;padding:6px;margin:6px 0;font-size:12px;">' +
        '<b>Zostava na ihrisku (' + onPitch.length + '):</b><br>' +
        onPitch.map(function (p) {
          return '<div>• ' + p.name + ' (' + p.pos + ', OVR ' + p.ovr + ') — únava ' + Math.round(getFatigue(p.id)) + '% | góly: ' + (Number(p.goals) || 0) + '</div>';
        }).join('') +
      '</div>' +
      '<div style="max-height:110px;overflow:auto;border:1px solid #444;padding:6px;margin:6px 0;">' +
        '<b>Udalosti zápasu:</b><br>' + m.events.map(function (ev) { return '<div>' + ev + '</div>'; }).join('') +
      '</div>'
    );
  }

  function renderTableView() {
    ensureStandings();
    const myClub = getCurrentClub();
    const sorted = leagueStandings.slice().sort(function (a, b) {
      return (b.pts - a.pts) || ((b.gf - b.ga) - (a.gf - a.ga)) || (b.gf - a.gf);
    });
    const topScorers = getPlayersPool()
      .filter(function (p) { return (Number(p.goals) || 0) > 0; })
      .sort(function (a, b) { return (Number(b.goals) || 0) - (Number(a.goals) || 0); })
      .slice(0, 8);

    return (
      '<div><b>Tabuľka — ' + getCurrentLeague() + '</b></div>' +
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
    const myClub = getCurrentClub();
    return (
      '<div><b>Vybraný tím:</b> ' + myClub + ' (' + getClubStrength(myClub) + ') • ' + getCurrentLeague() + '</div>' +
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

    syncClubContextIfChanged();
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
