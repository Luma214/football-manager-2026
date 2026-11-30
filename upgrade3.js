/* FOOTBALL MANAGER 2026/27 – UPDATE 3 (upgrade3.js)
   - Číta aktuálny klub a ligu (napr. Arsenal / Premier League) aj z HUD (#hud-club) a state
   - Zobrazuje zostavu (ihrisko + lavička), pauzu, striedania, únavu a udalosti
   - Polčasy 2 x 60 sekúnd, reálni súperi z danej ligy, dynamická sila tímov
   - Kalendár po dňoch (Zápas -> Tréning -> Voľný deň -> Tréning) + Tabuľka
   - Rozpis sezóny: každý s každým doma aj vonku, v každom kole sa hrajú všetky zápasy ligy
*/
(function () {
  'use strict';

  const HALF_SEC = 60;
  const DAY_CYCLE = ['Zápas', 'Tréning', 'Voľný deň', 'Tréning'];

  let isOpen = false;
  let screen = 'hub'; // 'hub' | 'match' | 'table'
  let dayNum = 1;
  let roundIdx = 0;
  let dayNote = 'Pripravený kalendár.';
  let timerId = null;
  let trackedClub = '';
  let leagueStandings = [];
  let standingsKey = '';
  let schedule = [];
  let lastResults = [];
  let lastRoundNo = 0;
  let seasonNo = 1;
  let seasonNote = '';
  let teamBonus = {};
  let fatigueMap = {};
  let assistsMap = {};
  let yellowMap = {};
  let redMap = {};
  let cleanSheetsMap = {};
  let localLineup = null;
  let fallbackRosters = {};
  let rosterCache = { time: 0, pool: null, len: -1, map: null };
  let clubLeagueCache = null;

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
    bye: false,
    events: []
  };

  function esc(v) {
    return String(v === undefined || v === null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function hasState() {
    try {
      return typeof state !== 'undefined' && !!state && Array.isArray(state.players) && state.players.length > 0;
    } catch (e) {
      return false;
    }
  }

  function getHudClubAndLeague() {
    const hud = document.getElementById('hud-club');
    if (hud && hud.textContent && hud.textContent.trim()) {
      const parts = hud.textContent.split('•').map(function (s) { return s.trim(); }).filter(Boolean);
      if (parts.length >= 2) return { club: parts[0], league: parts[1] };
      if (parts.length === 1) return { club: parts[0], league: '' };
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

  // ---------- KÁDRE KLUBOV ----------

  function rosterMap() {
    const now = Date.now();
    const pool = getPlayersPool();
    if (rosterCache.map && rosterCache.pool === pool && rosterCache.len === pool.length && now - rosterCache.time < 400) {
      return rosterCache.map;
    }
    const map = new Map();
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      if (!p || !p.club) continue;
      let arr = map.get(p.club);
      if (!arr) { arr = []; map.set(p.club, arr); }
      arr.push(p);
    }
    rosterCache = { time: now, pool: pool, len: pool.length, map: map };
    return map;
  }

  function getClubRoster(clubName) {
    const list = rosterMap().get(clubName);
    if (list && list.length) return list;
    if (!fallbackRosters[clubName]) {
      fallbackRosters[clubName] = [
        { id: clubName + '_1', name: clubName + ' Brankár', pos: 'GK', ovr: 78, goals: 0, appearances: 0, club: clubName },
        { id: clubName + '_2', name: clubName + ' Obranca 1', pos: 'CB', ovr: 78, goals: 0, appearances: 0, club: clubName },
        { id: clubName + '_3', name: clubName + ' Obranca 2', pos: 'CB', ovr: 77, goals: 0, appearances: 0, club: clubName },
        { id: clubName + '_4', name: clubName + ' Záložník 1', pos: 'CM', ovr: 79, goals: 0, appearances: 0, club: clubName },
        { id: clubName + '_5', name: clubName + ' Krídlo 1', pos: 'LW', ovr: 80, goals: 0, appearances: 0, club: clubName },
        { id: clubName + '_6', name: clubName + ' Útočník 1', pos: 'ST', ovr: 81, goals: 0, appearances: 0, club: clubName }
      ];
    }
    return fallbackRosters[clubName];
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

  // ---------- LIGA, KLUBY, ROZPIS ----------

  // Liga klubu = liga, v ktorej má klub najviac hráčov (prestupy z inej ligy ju nemenia)
  function clubLeagueMap() {
    const pool = getPlayersPool();
    if (clubLeagueCache && clubLeagueCache.n === pool.length) return clubLeagueCache.map;
    const counts = new Map();
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      if (!p || !p.club || !p.league) continue;
      let byLeague = counts.get(p.club);
      if (!byLeague) { byLeague = {}; counts.set(p.club, byLeague); }
      byLeague[p.league] = (byLeague[p.league] || 0) + 1;
    }
    const map = new Map();
    counts.forEach(function (byLeague, club) {
      let best = '';
      let bestN = -1;
      Object.keys(byLeague).forEach(function (lg) {
        if (byLeague[lg] > bestN) { bestN = byLeague[lg]; best = lg; }
      });
      map.set(club, best);
    });
    if (pool.length) clubLeagueCache = { n: pool.length, map: map };
    return map;
  }

  function getLeagueClubsList(leagueName, myClub) {
    const map = clubLeagueMap();
    const list = [];
    map.forEach(function (lg, club) {
      if (!leagueName || lg === leagueName) list.push(club);
    });
    list.sort(function (a, b) { return a.localeCompare(b); });

    if (myClub && !list.includes(myClub)) list.unshift(myClub);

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

  function newRow(c) {
    return { club: c, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
  }

  // Rozpis metódou kruhu: každý s každým doma aj vonku
  function buildSchedule(clubs) {
    const teams = clubs.slice();
    if (teams.length % 2) teams.push(null);
    const n = teams.length;
    const rounds = [];
    for (let r = 0; r < n - 1; r++) {
      const round = [];
      for (let i = 0; i < n / 2; i++) {
        const a = teams[i];
        const b = teams[n - 1 - i];
        if (a && b) {
          if ((r + i) % 2 === 0) round.push([a, b]);
          else round.push([b, a]);
        }
      }
      rounds.push(round);
      teams.splice(1, 0, teams.pop());
    }
    const second = rounds.map(function (rd) {
      return rd.map(function (f) { return [f[1], f[0]]; });
    });
    return rounds.concat(second);
  }

  function ensureStandings() {
    const myClub = getCurrentClub();
    const myLeague = getCurrentLeague();
    const clubs = getLeagueClubsList(myLeague, myClub);
    const key = myLeague + '|' + clubs.slice().sort().join('|');

    if (key !== standingsKey || !leagueStandings.length) {
      const old = {};
      leagueStandings.forEach(function (r) { old[r.club] = r; });
      leagueStandings = clubs.map(function (c) { return old[c] || newRow(c); });
      standingsKey = key;
      schedule = buildSchedule(clubs);
      if (roundIdx >= schedule.length) roundIdx = 0;
    }

    clubs.forEach(function (c) {
      if (teamBonus[c] === undefined) {
        teamBonus[c] = Number(((Math.random() - 0.5) * 1.4).toFixed(1));
      }
    });
  }

  function findRow(club) {
    return leagueStandings.find(function (r) { return r.club === club; });
  }

  // ---------- ÚNAVA, ZOSTAVA ----------

  function getFatigue(id) {
    if (fatigueMap[id] === undefined) fatigueMap[id] = 6;
    return fatigueMap[id];
  }

  function setFatigue(id, val) {
    fatigueMap[id] = Math.max(0, Math.min(100, Number(Number(val).toFixed(1))));
  }

  function ensureLineupIds(myClub) {
    const roster = getClubRoster(myClub);
    try {
      if (typeof state !== 'undefined' && state && state.club === myClub) {
        if (!Array.isArray(state.lineup) || state.lineup.filter(function (x) { return x !== null && x !== undefined; }).length === 0) {
          state.lineup = roster.slice().sort(function (a, b) { return b.ovr - a.ovr; }).slice(0, 11).map(function (p) { return p.id; });
        }
        return state.lineup;
      }
    } catch (e) {}
    if (!localLineup || localLineup.club !== myClub) {
      localLineup = {
        club: myClub,
        ids: roster.slice().sort(function (a, b) { return b.ovr - a.ovr; }).slice(0, 11).map(function (p) { return p.id; })
      };
    }
    return localLineup.ids;
  }

  function isPlayerStarter(player, myClub) {
    const ids = ensureLineupIds(myClub).filter(function (x) { return x !== null && x !== undefined; }).map(String);
    return ids.includes(String(player.id));
  }

  // Základná jedenástka: u môjho klubu podľa zostavy, u ostatných najlepších 11
  function getXI(club) {
    const roster = getClubRoster(club);
    if (club === getCurrentClub()) {
      const ids = new Set(ensureLineupIds(club).filter(function (x) { return x !== null && x !== undefined; }).map(String));
      const xi = roster.filter(function (p) { return ids.has(String(p.id)); });
      if (xi.length) return xi;
    }
    return roster.slice().sort(function (a, b) { return (Number(b.ovr) || 0) - (Number(a.ovr) || 0); }).slice(0, 11);
  }

  function getDayType(d) {
    return DAY_CYCLE[(d - 1) % DAY_CYCLE.length];
  }

  // ---------- VÝBER HRÁČOV V ZÁPASE ----------

  function posWeight(p, attackerBias) {
    const pos = String(p.pos || '').toUpperCase();
    if (!attackerBias) return pos === 'GK' ? 0.2 : 1;
    if (['ST', 'CF', 'LW', 'RW'].includes(pos)) return 3;
    if (['CAM', 'LM', 'RM', 'CM'].includes(pos)) return 1.5;
    if (pos === 'GK') return 0;
    return 0.3;
  }

  function pickPlayerFromClub(clubName, attackerBias, excludeId) {
    const list = getXI(clubName).filter(function (p) { return String(p.id) !== String(excludeId); });
    if (!list.length) return null;
    const weights = list.map(function (p) { return posWeight(p, attackerBias); });
    const total = weights.reduce(function (s, w) { return s + w; }, 0);
    if (total <= 0) return list[Math.floor(Math.random() * list.length)];
    let r = Math.random() * total;
    for (let i = 0; i < list.length; i++) {
      r -= weights[i];
      if (r <= 0) return list[i];
    }
    return list[list.length - 1];
  }

  function countGoal(club) {
    const scorer = pickPlayerFromClub(club, true, null);
    const assister = Math.random() < 0.72 ? pickPlayerFromClub(club, true, scorer ? scorer.id : null) : null;
    if (scorer) scorer.goals = (Number(scorer.goals) || 0) + 1;
    if (assister) {
      assistsMap[assister.id] = (assistsMap[assister.id] || 0) + 1;
      assister.assists = (Number(assister.assists) || 0) + 1;
    }
    return { scorer: scorer, assister: assister };
  }

  function countAppearances(club) {
    getXI(club).forEach(function (p) {
      p.appearances = (Number(p.appearances) || 0) + 1;
      p.apps = (Number(p.apps) || 0) + 1;
    });
  }

  // ---------- ZÁPASY ----------

  function stopTimer() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function addEvent(txt) {
    m.events.unshift(m.min + '\' — ' + txt);
    if (m.events.length > 60) m.events.length = 60;
  }

  function currentFixture() {
    const myClub = getCurrentClub();
    const round = schedule[roundIdx] || [];
    return round.find(function (f) { return f[0] === myClub || f[1] === myClub; }) || null;
  }

  function setupNextMatch() {
    stopTimer();
    ensureStandings();
    const myClub = getCurrentClub();
    ensureLineupIds(myClub);
    const fx = currentFixture();

    if (!fx) {
      m = {
        home: myClub, away: '', homeStr: getClubStrength(myClub), awayStr: 0,
        hg: 0, ag: 0, half: 1, sec: 0, min: 1,
        running: false, done: false, logged: false, bye: true,
        events: ['V tomto kole má tvoj tím voľno.']
      };
      return;
    }

    const hClub = fx[0];
    const aClub = fx[1];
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
      bye: false,
      events: ['Zápas pripravený: ' + hClub + ' vs ' + aClub + ' (1. polčas 60s, 2. polčas 60s)']
    };
  }

  function refreshParentUi() {
    try {
      if (typeof state !== 'undefined' && state && typeof renderAll === 'function') {
        renderAll();
      }
    } catch (e) {}
  }

  function updateBonus(winner, loser) {
    teamBonus[winner] = Number(Math.min(3.5, (teamBonus[winner] || 0) + 0.4).toFixed(1));
    teamBonus[loser] = Number(Math.max(-3.5, (teamBonus[loser] || 0) - 0.3).toFixed(1));
  }

  function recordResult(home, away, hg, ag) {
    const hRow = findRow(home);
    const aRow = findRow(away);
    if (hRow) { hRow.p += 1; hRow.gf += hg; hRow.ga += ag; }
    if (aRow) { aRow.p += 1; aRow.gf += ag; aRow.ga += hg; }
    if (hg > ag) {
      if (hRow) { hRow.w += 1; hRow.pts += 3; }
      if (aRow) aRow.l += 1;
      updateBonus(home, away);
    } else if (hg < ag) {
      if (aRow) { aRow.w += 1; aRow.pts += 3; }
      if (hRow) hRow.l += 1;
      updateBonus(away, home);
    } else {
      if (hRow) { hRow.d += 1; hRow.pts += 1; }
      if (aRow) { aRow.d += 1; aRow.pts += 1; }
    }
  }

  function poisson(lambda) {
    const L = Math.exp(-lambda);
    let k = 0;
    let p = 1;
    do { k++; p *= Math.random(); } while (p > L && k < 10);
    return k - 1;
  }

  // Rýchla simulácia zápasu medzi ostatnými tímami ligy
  function simulateOther(home, away) {
    const diff = getClubStrength(home) - getClubStrength(away) + 1.0;
    const lh = Math.max(0.2, Math.min(3.5, 1.4 * Math.exp(0.05 * diff)));
    const la = Math.max(0.2, Math.min(3.5, 1.1 * Math.exp(-0.05 * diff)));
    const hg = poisson(lh);
    const ag = poisson(la);
    for (let i = 0; i < hg; i++) countGoal(home);
    for (let i = 0; i < ag; i++) countGoal(away);
    countAppearances(home);
    countAppearances(away);
    recordResult(home, away, hg, ag);
    return { home: home, away: away, hg: hg, ag: ag, mine: false };
  }

  function endSeasonIfNeeded() {
    if (roundIdx < schedule.length) return;
    const sorted = leagueStandings.slice().sort(function (a, b) {
      return (b.pts - a.pts) || ((b.gf - b.ga) - (a.gf - a.ga)) || (b.gf - a.gf);
    });
    const champ = sorted[0] ? sorted[0].club : '';
    const myClub = getCurrentClub();
    const myPos = sorted.findIndex(function (r) { return r.club === myClub; }) + 1;
    seasonNote = 'Sezóna ' + seasonNo + ' skončila. Víťaz ligy: ' + champ + '. Tvoj tím skončil na ' + myPos + '. mieste. Začína nová sezóna.';
    seasonNo += 1;
    roundIdx = 0;
    leagueStandings = leagueStandings.map(function (r) { return newRow(r.club); });
  }

  // Zapíše tvoj zápas a odohrá všetky ostatné zápasy tohto kola
  function applyResultToTable() {
    if (m.logged) return;
    m.logged = true;
    ensureStandings();

    const myClub = getCurrentClub();
    const results = [];

    if (!m.bye) {
      recordResult(m.home, m.away, m.hg, m.ag);
      results.push({ home: m.home, away: m.away, hg: m.hg, ag: m.ag, mine: true });

      countAppearances(m.home === myClub ? m.away : m.home);
      getXI(myClub).forEach(function (p) {
        p.appearances = (Number(p.appearances) || 0) + 1;
        p.apps = (Number(p.apps) || 0) + 1;
        if (String(p.pos || '').toUpperCase() === 'GK' &&
            ((m.home === myClub && m.ag === 0) || (m.away === myClub && m.hg === 0))) {
          cleanSheetsMap[p.id] = (cleanSheetsMap[p.id] || 0) + 1;
        }
      });
    }

    const fixtures = schedule[roundIdx] || [];
    fixtures.forEach(function (f) {
      if (!m.bye && f[0] === m.home && f[1] === m.away) return;
      results.push(simulateOther(f[0], f[1]));
    });

    lastResults = results;
    lastRoundNo = roundIdx + 1;
    roundIdx += 1;
    endSeasonIfNeeded();
    rosterCache.time = 0;
    refreshParentUi();
  }

  function stepMatch(fast) {
    if (!m.running || m.done) return;
    m.sec += 1;

    const startMin = m.half === 1 ? 0 : 45;
    m.min = Math.min(m.half === 1 ? 45 : 90, Math.max(1, startMin + Math.round((m.sec / HALF_SEC) * 45)));

    const myClub = getCurrentClub();
    getXI(myClub).forEach(function (p) {
      setFatigue(p.id, getFatigue(p.id) + 0.12);
    });

    const diff = (m.homeStr + 1.0) - m.awayStr;
    const homeGoalShare = Math.max(0.15, Math.min(0.85, 0.5 + diff * 0.035));
    const r = Math.random();

    if (r < 0.023) {
      const homeGoal = Math.random() < homeGoalShare;
      const club = homeGoal ? m.home : m.away;
      if (homeGoal) m.hg += 1;
      else m.ag += 1;

      const g = countGoal(club);
      addEvent(
        'GÓL! ' + (g.scorer ? g.scorer.name : club) + ' (' + club + ')' +
        (g.assister ? ' • Asistencia: ' + g.assister.name : '') +
        ' [' + m.hg + ':' + m.ag + ']'
      );
    } else if (r < 0.047) {
      const club = Math.random() < homeGoalShare ? m.home : m.away;
      const pl = pickPlayerFromClub(club, true, null);
      addEvent('Šanca! ' + (pl ? pl.name : club) + ' pálil na bránu (' + club + ').');
    } else if (r < 0.065) {
      const club = Math.random() < homeGoalShare ? m.home : m.away;
      addEvent('Rohový kop pre ' + club + '.');
    } else if (r < 0.079) {
      const club = Math.random() < 0.5 ? m.home : m.away;
      const pl = pickPlayerFromClub(club, false, null);
      if (pl) yellowMap[pl.id] = (yellowMap[pl.id] || 0) + 1;
      addEvent('Žltá karta: ' + (pl ? pl.name : club) + ' (' + club + ').');
    } else if (r < 0.089) {
      const club = Math.random() < homeGoalShare ? m.home : m.away;
      addEvent('Priamy kop z dobrej pozície (' + club + ').');
    } else if (r < 0.093) {
      const club = Math.random() < 0.5 ? m.home : m.away;
      const pl = pickPlayerFromClub(club, false, null);
      if (pl) redMap[pl.id] = (redMap[pl.id] || 0) + 1;
      addEvent('Červená karta: ' + (pl ? pl.name : club) + ' (' + club + ').');
    }

    if (m.sec >= HALF_SEC) {
      m.running = false;
      stopTimer();
      if (m.half === 1) {
        if (!fast) addEvent('Koniec 1. polčasu (60s). Klikni na Štart 2. polčas.');
      } else {
        m.done = true;
        addEvent('Koniec zápasu: ' + m.home + ' ' + m.hg + ':' + m.ag + ' ' + m.away + '.');
        applyResultToTable();
      }
    }
  }

  function tickMatch() {
    stepMatch(false);
    drawBox();
  }

  // Dosimuluje zápas bez čakania
  function fastFinish() {
    stopTimer();
    let guard = 0;
    while (!m.done && guard++ < 400) {
      if (m.half === 1 && m.sec >= HALF_SEC) {
        m.half = 2;
        m.sec = 0;
        m.min = 46;
      }
      m.running = true;
      stepMatch(true);
    }
    m.running = false;
  }

  function syncClubContextIfChanged() {
    const currentClub = getCurrentClub();
    if (!currentClub) return;
    if (trackedClub && trackedClub !== currentClub) {
      stopTimer();
      dayNum = 1;
      roundIdx = 0;
      seasonNo = 1;
      seasonNote = '';
      leagueStandings = [];
      standingsKey = '';
      schedule = [];
      lastResults = [];
      lastRoundNo = 0;
      teamBonus = {};
      fatigueMap = {};
      assistsMap = {};
      yellowMap = {};
      redMap = {};
      cleanSheetsMap = {};
      localLineup = null;
      fallbackRosters = {};
      clubLeagueCache = null;
      rosterCache = { time: 0, pool: null, len: -1, map: null };
      trackedClub = currentClub;
      dayNote = 'Nová kariéra za tím ' + currentClub + ' (' + getCurrentLeague() + ').';
      setupNextMatch();
      return;
    }
    trackedClub = currentClub;
    ensureStandings();
    if (!m.home || (!m.running && m.sec === 0 && !m.done && !m.logged && m.home !== currentClub && m.away !== currentClub)) {
      setupNextMatch();
    }
  }

  // ---------- AKCIE Z TLAČIDIEL ----------

  window.u3ToggleOpen = function () {
    isOpen = !isOpen;
    if (isOpen) syncClubContextIfChanged();
    drawBox(true);
  };

  window.u3GoScreen = function (name) {
    syncClubContextIfChanged();
    screen = name;
    drawBox(true);
  };

  window.u3NextDay = function () {
    syncClubContextIfChanged();
    stopTimer();

    let simNote = '';
    if (getDayType(dayNum) === 'Zápas' && !m.logged) {
      if (m.bye) {
        applyResultToTable();
        simNote = 'Tvoj tím mal voľno, ostatné zápasy kola sa odohrali. ';
      } else {
        fastFinish();
        simNote = 'Zápas bol automaticky dosimulovaný: ' + m.home + ' ' + m.hg + ':' + m.ag + ' ' + m.away + '. ';
      }
    }

    dayNum += 1;
    const kind = getDayType(dayNum);
    const myClub = getCurrentClub();
    const roster = getClubRoster(myClub);

    if (kind === 'Voľný deň') {
      roster.forEach(function (p) { setFatigue(p.id, getFatigue(p.id) - 25); });
      dayNote = simNote + 'Deň ' + dayNum + ': Voľný deň — oddych (-25% únava).';
      screen = 'hub';
    } else if (kind === 'Tréning') {
      roster.forEach(function (p) {
        setFatigue(p.id, getFatigue(p.id) + 6);
        const pot = Number(p.potential) || 0;
        const ovr = Number(p.ovr) || 75;
        const chance = (Number(p.age) || 25) <= 26 ? 0.03 : 0.01;
        if (pot > ovr && Math.random() < chance) p.ovr = Math.min(99, ovr + 1);
      });
      dayNote = simNote + 'Deň ' + dayNum + ': Tréning — príprava tímu (+6% únava).';
      screen = 'hub';
      refreshParentUi();
    } else {
      setupNextMatch();
      if (m.bye) {
        dayNote = simNote + 'Deň ' + dayNum + ': Zápasový deň — tvoj tím má voľno.';
      } else {
        dayNote = simNote + 'Deň ' + dayNum + ': Zápas — ' + m.home + ' vs ' + m.away + '.';
      }
      screen = m.bye ? 'hub' : 'match';
    }

    if (seasonNote) {
      dayNote = seasonNote + ' ' + dayNote;
      seasonNote = '';
    }
    drawBox(true);
  };

  window.u3StartHalf = function (hNum) {
    if (m.done || m.bye) return;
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
    drawBox(true);
  };

  window.u3PauseToggle = function () {
    if (m.done || m.bye) return;
    m.running = !m.running;
    if (m.running) {
      stopTimer();
      timerId = setInterval(tickMatch, 1000);
      addEvent('Pokračujeme.');
    } else {
      stopTimer();
      addEvent('Pauza.');
    }
    drawBox(true);
  };

  window.u3Sub = function (outId, inId) {
    const myClub = getCurrentClub();
    const roster = getClubRoster(myClub);
    const outP = roster.find(function (p) { return String(p.id) === String(outId); });
    const inP = roster.find(function (p) { return String(p.id) === String(inId); });
    if (!outP || !inP) return;

    const ids = ensureLineupIds(myClub);
    const idx = ids.findIndex(function (x) { return String(x) === String(outP.id); });
    const already = ids.some(function (x) { return String(x) === String(inP.id); });
    if (idx !== -1 && !already) {
      ids[idx] = inP.id;
    }

    addEvent('Striedanie: ' + inP.name + ' za ' + outP.name + '.');
    refreshParentUi();
    drawBox(true);
  };

  // ---------- VYKRESĽOVANIE ----------

  function resultsHtml() {
    if (!lastResults.length) return '';
    const myClub = getCurrentClub();
    return (
      '<div style="margin:8px 0;font-size:12px;"><b>Výsledky ' + lastRoundNo + '. kola:</b>' +
        lastResults.map(function (r) {
          const mine = r.home === myClub || r.away === myClub;
          return '<div' + (mine ? ' style="font-weight:bold;color:#7dffb5;"' : '') + '>' +
            esc(r.home) + ' <b>' + r.hg + ':' + r.ag + '</b> ' + esc(r.away) + '</div>';
        }).join('') +
      '</div>'
    );
  }

  function renderMatchView() {
    const myClub = getCurrentClub();
    const roster = getClubRoster(myClub);
    const onPitch = roster.filter(function (p) { return isPlayerStarter(p, myClub); });
    const bench = roster.filter(function (p) { return !isPlayerStarter(p, myClub); }).sort(function (a, b) { return (Number(b.ovr) || 0) - (Number(a.ovr) || 0); });

    if (m.bye) {
      return (
        '<div><b>Tím:</b> ' + esc(myClub) + ' (' + esc(getCurrentLeague()) + ')</div>' +
        '<div style="margin:8px 0;">V tomto kole má tvoj tím voľno.</div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
          '<button type="button" onclick="u3NextDay()">Ďalší deň →</button>' +
          '<button type="button" onclick="u3GoScreen(\'table\')">Ukázať tabuľku</button>' +
        '</div>'
      );
    }

    const h1Btn = (m.half === 1 && m.sec === 0 && !m.done)
      ? '<button type="button" onclick="u3StartHalf(1)">Štart 1. polčas (60s)</button>' : '';
    const h2Btn = (m.half === 1 && m.sec >= HALF_SEC && !m.done)
      ? '<button type="button" onclick="u3StartHalf(2)">Štart 2. polčas (60s)</button>' : '';
    const pauseBtn = (!m.done && m.sec > 0 && !(m.half === 1 && m.sec >= HALF_SEC))
      ? '<button type="button" onclick="u3PauseToggle()">' + (m.running ? 'Pauza' : 'Pokračovať') + '</button>' : '';

    return (
      '<div><b>Tím:</b> ' + esc(myClub) + ' (' + esc(getCurrentLeague()) + ') • Kolo ' + (m.logged ? lastRoundNo : roundIdx + 1) + '/' + schedule.length + '</div>' +
      '<div><b>Zápas:</b> ' + esc(m.home) + ' (' + m.homeStr + ') <b>' + m.hg + ' : ' + m.ag + '</b> ' + esc(m.away) + ' (' + m.awayStr + ')</div>' +
      '<div>Polčas: ' + m.half + ' | Minúta: ' + m.min + '\' | Čas: ' + Math.min(HALF_SEC, m.sec) + '/' + HALF_SEC + 's</div>' +
      '<div style="margin:6px 0;display:flex;gap:6px;flex-wrap:wrap;">' +
        h1Btn + h2Btn + pauseBtn +
        '<button type="button" onclick="u3NextDay()">Ďalší deň →</button>' +
        '<button type="button" onclick="u3GoScreen(\'table\')">Ukázať tabuľku</button>' +
      '</div>' +
      (m.done ? resultsHtml() : '') +
      (onPitch.length && bench.length
        ? '<div style="margin:6px 0;">' +
            '<b>Striedanie:</b> ' +
            '<select id="u3-out">' + onPitch.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.name) + ' (' + esc(p.pos) + ', únava ' + Math.round(getFatigue(p.id)) + '%)</option>'; }).join('') + '</select>' +
            ' → ' +
            '<select id="u3-in">' + bench.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.name) + ' (' + esc(p.pos) + ', OVR ' + esc(p.ovr) + ')</option>'; }).join('') + '</select>' +
            ' <button type="button" onclick="u3Sub(document.getElementById(\'u3-out\').value, document.getElementById(\'u3-in\').value)">Vystriedať</button>' +
          '</div>'
        : '') +
      '<div data-keep="xi" style="max-height:95px;overflow:auto;border:1px solid #444;padding:6px;margin:6px 0;font-size:12px;">' +
        '<b>Zostava na ihrisku (' + onPitch.length + '):</b><br>' +
        onPitch.map(function (p) {
          return '<div>• ' + esc(p.name) + ' (' + esc(p.pos) + ', OVR ' + esc(p.ovr) + ') — únava ' + Math.round(getFatigue(p.id)) + '% | góly: ' + (Number(p.goals) || 0) + '</div>';
        }).join('') +
      '</div>' +
      '<div data-keep="log" style="max-height:110px;overflow:auto;border:1px solid #444;padding:6px;margin:6px 0;">' +
        '<b>Udalosti zápasu:</b><br>' + m.events.map(function (ev) { return '<div>' + esc(ev) + '</div>'; }).join('') +
      '</div>'
    );
  }

  function renderTableView() {
    ensureStandings();
    const myClub = getCurrentClub();
    const sorted = leagueStandings.slice().sort(function (a, b) {
      return (b.pts - a.pts) || ((b.gf - b.ga) - (a.gf - a.ga)) || (b.gf - a.gf);
    });
    const leagueClubs = new Set(leagueStandings.map(function (r) { return r.club; }));
    const topScorers = getPlayersPool()
      .filter(function (p) { return (Number(p.goals) || 0) > 0 && leagueClubs.has(p.club); })
      .sort(function (a, b) { return (Number(b.goals) || 0) - (Number(a.goals) || 0); })
      .slice(0, 8);

    return (
      '<div><b>Tabuľka — ' + esc(getCurrentLeague()) + '</b> • Sezóna ' + seasonNo + ' • odohrané kolá: ' + Math.min(roundIdx, schedule.length) + '/' + schedule.length + '</div>' +
      '<table style="width:100%;border-collapse:collapse;margin:6px 0;font-size:12px;">' +
        '<tr><th>#</th><th>Tím</th><th>Sila</th><th>Z</th><th>V</th><th>R</th><th>P</th><th>Góly</th><th>Body</th></tr>' +
        sorted.map(function (t, i) {
          const mark = t.club === myClub ? ' style="background:#1c3a2d;font-weight:bold;"' : '';
          return '<tr' + mark + '><td>' + (i + 1) + '.</td><td>' + esc(t.club) + '</td><td>' + getClubStrength(t.club) + '</td><td>' + t.p + '</td><td>' + t.w + '</td><td>' + t.d + '</td><td>' + t.l + '</td><td>' + t.gf + ':' + t.ga + '</td><td><b>' + t.pts + '</b></td></tr>';
        }).join('') +
      '</table>' +
      resultsHtml() +
      (topScorers.length
        ? '<div style="margin:6px 0;font-size:12px;"><b>Najlepší strelci:</b> ' +
            topScorers.map(function (p) { return esc(p.name) + ' (' + esc(p.club) + ': ' + p.goals + ')'; }).join(', ') +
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
    let matchLine = '';
    if (kind === 'Zápas') {
      if (m.bye) matchLine = '<div style="margin:4px 0;">V tomto kole má tvoj tím voľno.</div>';
      else if (m.logged) matchLine = '<div style="margin:4px 0;">Zápas odohraný: ' + esc(m.home) + ' ' + m.hg + ':' + m.ag + ' ' + esc(m.away) + '</div>';
      else matchLine = '<div style="margin:4px 0;">Ďalší zápas (' + (roundIdx + 1) + '. kolo): ' + esc(m.home) + ' vs ' + esc(m.away) + '</div>';
    }
    return (
      '<div><b>Vybraný tím:</b> ' + esc(myClub) + ' (' + getClubStrength(myClub) + ') • ' + esc(getCurrentLeague()) + '</div>' +
      '<div><b>Kalendár — Deň ' + dayNum + ' (' + kind + ')</b></div>' +
      '<div style="margin:4px 0;">' + esc(dayNote) + '</div>' +
      matchLine +
      '<div style="margin:6px 0;font-size:12px;">Poradie dní: Zápas → Tréning → Voľný deň → Tréning → Zápas</div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">' +
        (kind === 'Zápas' && !m.bye ? '<button type="button" onclick="u3GoScreen(\'match\')">Otvoriť zápas</button>' : '') +
        '<button type="button" onclick="u3NextDay()">Ďalší deň →</button>' +
        '<button type="button" onclick="u3GoScreen(\'table\')">Ukázať tabuľku</button>' +
      '</div>' +
      resultsHtml()
    );
  }

  function drawBox(force) {
    if (!document.body) return;

    let iconBtn = document.getElementById('u3-icon-btn');
    if (!iconBtn) {
      iconBtn = document.createElement('button');
      iconBtn.id = 'u3-icon-btn';
      iconBtn.type = 'button';
      iconBtn.textContent = '⚽ Zápasy & Kalendár';
      iconBtn.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:999999;padding:10px 14px;background:#1b6b43;color:#fff;border:2px solid #fff;border-radius:10px;font-weight:700;cursor:pointer;';
      iconBtn.onclick = function () { window.u3ToggleOpen(); };
      document.body.appendChild(iconBtn);
    }

    let box = document.getElementById('u3-box');
    if (!box) {
      box = document.createElement('div');
      box.id = 'u3-box';
      box.style.cssText = 'display:none;position:fixed;left:10px;right:10px;bottom:60px;max-height:72vh;overflow:auto;z-index:999999;background:#141b24;color:#fff;border:2px solid #48b87d;border-radius:10px;padding:12px;font-family:sans-serif;font-size:13px;';
      document.body.appendChild(box);
    }

    const ready = hasState();
    iconBtn.style.display = ready ? 'block' : 'none';

    if (!isOpen || !ready) {
      box.style.display = 'none';
      return;
    }

    // Počas výberu v rozbaľovacom zozname okno neprekresľujeme
    const ae = document.activeElement;
    if (!force && ae && (ae.id === 'u3-out' || ae.id === 'u3-in')) return;

    syncClubContextIfChanged();

    const snap = { box: box.scrollTop, out: null, inn: null, keep: {} };
    const oldOut = document.getElementById('u3-out');
    const oldIn = document.getElementById('u3-in');
    if (oldOut) snap.out = oldOut.value;
    if (oldIn) snap.inn = oldIn.value;
    box.querySelectorAll('[data-keep]').forEach(function (el) {
      snap.keep[el.getAttribute('data-keep')] = el.scrollTop;
    });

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

    const newOut = document.getElementById('u3-out');
    const newIn = document.getElementById('u3-in');
    if (newOut && snap.out !== null) newOut.value = snap.out;
    if (newIn && snap.inn !== null) newIn.value = snap.inn;
    box.querySelectorAll('[data-keep]').forEach(function (el) {
      const k = el.getAttribute('data-keep');
      if (snap.keep[k] !== undefined) el.scrollTop = snap.keep[k];
    });
    box.scrollTop = snap.box;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { drawBox(); });
  } else {
    drawBox();
  }

  // Len zobrazí/skryje tlačidlo a okno po začatí kariéry, počas zápasu sa nepreťažuje
  setInterval(function () {
    if (!m.running) drawBox();
  }, 1500);
})();
