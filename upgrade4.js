/* FOOTBALL MANAGER 2026/27 – UPDATE 4 (upgrade4.js) – opravená verzia
   - Tento súbor NAHRÁDZA upgrade3.js. V index.html nechaj len: upgrade.js, upgrade2.js, upgrade4.js
   - Únava XI, nesprávne pozície (podľa skutočnej formácie) a mentalita zápasu (Defenzívne / Vyvážené / Útočné + tlak v závere)
   - Limit 5 striedaní, najunavenejší hráč, žrde, zákroky GK, zranenia, nadstavený čas
   - Zameranie tréningu, najbližší 3 súperi, forma (W/D/L), ciele sezóny a ukladanie postupu do localStorage
*/
(function () {
  'use strict';

  const HALF_SEC = 60;
  const MAX_SUBS = 5;
  const STORAGE_PREFIX = 'fm26_u4_save_v2|';
  const FAT_PER_SEC = 0.18; // ~ +22 % únavy za celý zápas
  const DAY_CYCLE = ['Zápas', 'Tréning', 'Voľný deň', 'Tréning'];
  const DEFAULT_ROLES = ['GK', 'LB', 'CB', 'CB', 'RB', 'CDM', 'CM', 'CM', 'LW', 'ST', 'RW'];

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
  let seasonGoal = 'top_half'; // 'top_half' | 'europe' | 'title'
  let seasonNote = '';
  let seasonEndPending = false;
  let trainingFocus = 'balanced'; // 'attack' | 'defense' | 'fitness' | 'recovery' | 'balanced'
  let matchMentality = 'balanced'; // 'defensive' | 'balanced' | 'attacking'
  let autoPushLate = true;
  let subsUsed = 0;
  let lineupNote = '';
  let resetArmed = false;
  let teamBonus = {};
  let teamForm = {};
  let fatigueMap = {};
  let injuredMap = {}; // playerId -> zostávajúce kolá (vrátane aktuálneho)
  let assistsMap = {};
  let yellowMap = {};
  let redMap = {};
  let cleanSheetsMap = {};
  let localLineup = null;
  let fallbackRosters = {};
  let rosterCache = { time: 0, pool: null, len: -1, map: null };
  let clubLeagueCache = null;

  function blankMatch() {
    return {
      home: '', away: '', homeStr: 80, awayStr: 78, hg: 0, ag: 0,
      half: 1, sec: 0, min: 1, running: false, done: false, logged: false, bye: false,
      ht: false, extra: 0, addedTimeDone: false, events: []
    };
  }

  let m = blankMatch();

  function esc(v) {
    return String(v === undefined || v === null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function num(v) {
    return Number(v) || 0;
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

  // ---------- POZÍCIE ----------

  function normPos(pos) {
    const k = String(pos || '').trim().toUpperCase().replace(/[_-]+/g, ' ');
    const map = {
      'GOALKEEPER': 'GK', 'LCB': 'CB', 'RCB': 'CB', 'LWB': 'LB', 'RWB': 'RB',
      'CF': 'ST', 'FW': 'ST', 'STRIKER': 'ST'
    };
    return map[k] || k;
  }

  function posGroup(pos) {
    const u = normPos(pos);
    if (u === 'GK') return 'GK';
    if (['CB', 'LB', 'RB', 'SW', 'DF'].includes(u)) return 'DEF';
    if (['CDM', 'CM', 'CAM', 'LM', 'RM', 'MF'].includes(u)) return 'MID';
    if (['LW', 'RW', 'ST'].includes(u)) return 'FWD';
    return 'MID';
  }

  // Úlohy 11 miest podľa aktuálnej formácie (rovnako ako v upgrade.js)
  function getRoles() {
    try {
      const forms = (typeof FORMATIONS !== 'undefined' && FORMATIONS) || {};
      const f = (typeof state !== 'undefined' && state) ? state.formation : null;
      return (forms[f] || forms['4-3-3'] || DEFAULT_ROLES).slice(0, 11);
    } catch (e) {
      return DEFAULT_ROLES.slice();
    }
  }

  // Penalizácia hráča, ktorý hrá inú než svoju (alebo alternatívnu) pozíciu
  function fitPenalty(player, role) {
    if (!player) return 0;
    const target = normPos(role);
    const list = [player.pos].concat(String(player.alt || '').split(/[,;/|]+/)).map(normPos).filter(Boolean);
    if (list.includes(target)) return 0;
    const g1 = posGroup(player.pos);
    const g2 = posGroup(target);
    if (g1 === 'GK' || g2 === 'GK') return 28;
    if (g1 === g2) return 4;
    if ((g1 === 'DEF' && g2 === 'MID') || (g1 === 'MID' && g2 === 'DEF')) return 9;
    if ((g1 === 'MID' && g2 === 'FWD') || (g1 === 'FWD' && g2 === 'MID')) return 8;
    return 14;
  }

  function slotScore(player, role) {
    return num(player.ovr) - fitPenalty(player, role) - getFatigue(player.id) * 0.08;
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

  // ---------- ÚNAVA A ZRANENIA ----------

  function getFatigue(id) {
    if (fatigueMap[id] === undefined) fatigueMap[id] = 6;
    return fatigueMap[id];
  }

  function setFatigue(id, val) {
    fatigueMap[id] = Math.max(0, Math.min(100, Number(Number(val).toFixed(1))));
  }

  function isInjured(id) {
    return num(injuredMap[id]) > 0;
  }

  // ---------- ZOSTAVA ----------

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

  // 11 miest zostavy v poradí formácie (prázdne miesto = null)
  function getLineupSlots(club) {
    const ids = ensureLineupIds(club);
    const byId = new Map(getClubRoster(club).map(function (p) { return [String(p.id), p]; }));
    const out = [];
    for (let i = 0; i < 11; i++) {
      const id = ids[i];
      out.push(id === null || id === undefined ? null : (byId.get(String(id)) || null));
    }
    return out;
  }

  function topEleven(roster) {
    return roster.slice().sort(function (a, b) { return num(b.ovr) - num(a.ovr); }).slice(0, 11);
  }

  function getXI(club) {
    const roster = getClubRoster(club);
    if (club === getCurrentClub()) {
      const xi = getLineupSlots(club).filter(Boolean);
      if (xi.length) return xi;
    }
    return topEleven(roster);
  }

  function isPlayerStarter(player, myClub) {
    const ids = ensureLineupIds(myClub).filter(function (x) { return x !== null && x !== undefined; }).map(String);
    return ids.includes(String(player.id));
  }

  // Zranený alebo chýbajúci hráč v zostave sa nahradí najlepším zdravým z lavičky
  function fixLineup(myClub) {
    const changes = [];
    try {
      if (typeof state === 'undefined' || !state || state.club !== myClub || !Array.isArray(state.lineup)) return changes;
    } catch (e) { return changes; }
    const roles = getRoles();
    const roster = getClubRoster(myClub);
    const byId = new Map(roster.map(function (p) { return [String(p.id), p]; }));
    const used = new Set(state.lineup.filter(function (x) { return x !== null && x !== undefined; }).map(String));

    for (let i = 0; i < Math.min(11, state.lineup.length); i++) {
      const id = state.lineup[i];
      const cur = id === null || id === undefined ? null : byId.get(String(id));
      if (cur && !isInjured(cur.id)) continue;
      const role = roles[i] || 'CM';
      const cand = roster
        .filter(function (p) { return !used.has(String(p.id)) && !isInjured(p.id); })
        .sort(function (a, b) { return slotScore(b, role) - slotScore(a, role); })[0];
      if (!cand) continue;
      state.lineup[i] = cand.id;
      used.add(String(cand.id));
      changes.push({ outName: cur ? cur.name : 'voľné miesto', inName: cand.name });
    }
    return changes;
  }

  // ---------- SILA TÍMU ----------

  function getFatiguePenalty(clubName) {
    const xi = getXI(clubName);
    if (!xi.length) return 0;
    const avg = xi.reduce(function (s, p) { return s + getFatigue(p.id); }, 0) / xi.length;
    if (avg <= 45) return 0;
    return Number(Math.min(4.5, (avg - 45) * 0.12).toFixed(1));
  }

  function getPositionPenalty(clubName) {
    if (clubName !== getCurrentClub()) return 0;
    const slots = getLineupSlots(clubName);
    const roles = getRoles();
    let sum = 0;
    for (let i = 0; i < slots.length; i++) {
      sum += slots[i] ? fitPenalty(slots[i], roles[i] || 'CM') : 25;
    }
    return Number(Math.min(6, sum / 11).toFixed(1));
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
    const roster = getClubRoster(clubName).filter(function (p) { return num(p.ovr) > 0; });
    let base = estimateClubBaseStr(clubName, getCurrentLeague());
    if (roster.length >= 6) {
      // Vlastný klub: priemer skutočnej zostavy, ostatné kluby: najlepšia jedenástka
      let xi = getXI(clubName).filter(function (p) { return num(p.ovr) > 0; });
      if (xi.length < 6) xi = topEleven(roster);
      const avg = xi.reduce(function (s, p) { return s + num(p.ovr); }, 0) / xi.length;
      base = Number(((base * 0.45) + (avg * 0.55)).toFixed(1));
    }
    const bonus = Number(teamBonus[clubName] || 0);
    const fatPen = getFatiguePenalty(clubName);
    const posPen = getPositionPenalty(clubName);
    return Number(Math.max(58, Math.min(93, base + bonus - fatPen - posPen)).toFixed(1));
  }

  // ---------- LIGA, KLUBY, ROZPIS, FORMA ----------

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
      if (roundIdx > schedule.length) roundIdx = 0;
    }

    clubs.forEach(function (c) {
      if (teamBonus[c] === undefined) {
        teamBonus[c] = Number(((Math.random() - 0.5) * 1.4).toFixed(1));
      }
      if (!Array.isArray(teamForm[c])) {
        teamForm[c] = [];
      }
    });
  }

  function findRow(club) {
    return leagueStandings.find(function (r) { return r.club === club; });
  }

  function sortedTable() {
    return leagueStandings.slice().sort(function (a, b) {
      return (b.pts - a.pts) || ((b.gf - b.ga) - (a.gf - a.ga)) || (b.gf - a.gf);
    });
  }

  function pushForm(club, res) {
    if (!Array.isArray(teamForm[club])) teamForm[club] = [];
    teamForm[club].push(res);
    if (teamForm[club].length > 5) teamForm[club].shift();
  }

  function getUpcomingOpponents(limit) {
    const myClub = getCurrentClub();
    const out = [];
    for (let i = roundIdx; i < schedule.length && out.length < limit; i++) {
      const fx = (schedule[i] || []).find(function (f) { return f[0] === myClub || f[1] === myClub; });
      if (fx) {
        const isHome = fx[0] === myClub;
        out.push({
          round: i + 1,
          opp: isHome ? fx[1] : fx[0],
          venue: isHome ? 'D' : 'V'
        });
      }
    }
    return out;
  }

  function goalLabel(g) {
    return g === 'title' ? 'Titul (1. miesto)' : g === 'europe' ? 'Pohárové priečky (Top 4)' : 'Horná polovica tabuľky';
  }

  function evaluateSeasonGoal(sorted, myClub) {
    const pos = sorted.findIndex(function (r) { return r.club === myClub; }) + 1;
    const total = sorted.length || 1;
    let ok = false;
    if (seasonGoal === 'title') ok = pos === 1;
    else if (seasonGoal === 'europe') ok = pos > 0 && pos <= Math.min(4, total);
    else ok = pos > 0 && pos <= Math.ceil(total / 2);
    return { pos: pos, ok: ok };
  }

  function leaguePlayers() {
    const clubs = new Set(leagueStandings.map(function (r) { return r.club; }));
    return getPlayersPool().filter(function (p) { return p && clubs.has(p.club); });
  }

  // ---------- UKLADANIE DO LOCALSTORAGE ----------

  function saveKey(club) {
    return STORAGE_PREFIX + club;
  }

  function saveState() {
    if (!trackedClub || !hasState()) return;
    try {
      const stats = {};
      leaguePlayers().forEach(function (p) {
        const g = num(p.goals), a = num(p.assists), ap = num(p.appearances), ps = num(p.apps);
        if (g || a || ap || ps) stats[p.id] = [g, a, ap, ps];
      });
      const ovrs = {};
      getClubRoster(trackedClub).forEach(function (p) { ovrs[p.id] = p.ovr; });

      const payload = {
        ver: 2,
        club: trackedClub,
        dayNum: dayNum,
        roundIdx: roundIdx,
        seasonNo: seasonNo,
        seasonGoal: seasonGoal,
        seasonEndPending: seasonEndPending,
        seasonNote: seasonNote,
        trainingFocus: trainingFocus,
        matchMentality: matchMentality,
        autoPushLate: autoPushLate,
        standingsKey: standingsKey,
        leagueStandings: leagueStandings,
        schedule: schedule,
        lastResults: lastResults,
        lastRoundNo: lastRoundNo,
        teamBonus: teamBonus,
        teamForm: teamForm,
        fatigueMap: fatigueMap,
        injuredMap: injuredMap,
        assistsMap: assistsMap,
        yellowMap: yellowMap,
        redMap: redMap,
        cleanSheetsMap: cleanSheetsMap,
        match: m.logged ? { home: m.home, away: m.away, hg: m.hg, ag: m.ag, bye: !!m.bye } : null,
        stats: stats,
        ovrs: ovrs
      };
      localStorage.setItem(saveKey(trackedClub), JSON.stringify(payload));
    } catch (e) {}
  }

  // Vráti true, ak sa postup načítal. Volá sa len pri štarte kariéry, nikdy počas hry.
  function loadState(club) {
    try {
      const raw = localStorage.getItem(saveKey(club));
      if (!raw) return false;
      const d = JSON.parse(raw);
      if (!d || d.club !== club || !Array.isArray(d.leagueStandings) || !Array.isArray(d.schedule)) return false;

      dayNum = num(d.dayNum) || 1;
      roundIdx = num(d.roundIdx);
      seasonNo = num(d.seasonNo) || 1;
      seasonGoal = d.seasonGoal || 'top_half';
      seasonEndPending = !!d.seasonEndPending;
      seasonNote = d.seasonNote || '';
      trainingFocus = d.trainingFocus || 'balanced';
      matchMentality = d.matchMentality || 'balanced';
      autoPushLate = d.autoPushLate !== undefined ? !!d.autoPushLate : true;
      standingsKey = d.standingsKey || '';
      leagueStandings = d.leagueStandings;
      schedule = d.schedule;
      lastResults = Array.isArray(d.lastResults) ? d.lastResults : [];
      lastRoundNo = num(d.lastRoundNo);
      teamBonus = d.teamBonus || {};
      teamForm = d.teamForm || {};
      fatigueMap = d.fatigueMap || {};
      injuredMap = d.injuredMap || {};
      assistsMap = d.assistsMap || {};
      yellowMap = d.yellowMap || {};
      redMap = d.redMap || {};
      cleanSheetsMap = d.cleanSheetsMap || {};

      // štatistiky hráčov a rast OVR (databáza sa pri každom načítaní stránky vytvára odznova)
      const byId = new Map(getPlayersPool().map(function (p) { return [String(p.id), p]; }));
      Object.keys(d.stats || {}).forEach(function (id) {
        const p = byId.get(id);
        const s = d.stats[id];
        if (p && Array.isArray(s)) {
          p.goals = num(s[0]); p.assists = num(s[1]); p.appearances = num(s[2]); p.apps = num(s[3]);
        }
      });
      Object.keys(d.ovrs || {}).forEach(function (id) {
        const p = byId.get(id);
        if (p && Number(d.ovrs[id]) > 0) p.ovr = Number(d.ovrs[id]);
      });

      if (d.match && d.match.home !== undefined) {
        m = blankMatch();
        m.home = d.match.home;
        m.away = d.match.away;
        m.hg = num(d.match.hg);
        m.ag = num(d.match.ag);
        m.bye = !!d.match.bye;
        m.done = true;
        m.logged = true;
        m.half = 2;
        m.sec = HALF_SEC;
        m.min = 90;
        m.events = ['Zápas už bol odohraný: ' + m.home + ' ' + m.hg + ':' + m.ag + ' ' + m.away + '.'];
      }
      dayNote = 'Uložený postup načítaný (deň ' + dayNum + ', ' + roundIdx + '. kolo odohrané).';
      return true;
    } catch (e) {
      return false;
    }
  }

  // ---------- ZÁPASY ----------

  function stopTimer() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function minLabel() {
    const base = m.half === 1 ? 45 : 90;
    if (m.sec > HALF_SEC) return base + '+' + Math.max(1, Math.ceil((m.sec - HALF_SEC) * 0.75));
    return String(m.min);
  }

  function addEvent(txt) {
    m.events.unshift(minLabel() + '\' — ' + txt);
    if (m.events.length > 70) m.events.length = 70;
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
    subsUsed = 0;

    const changes = fixLineup(myClub);
    if (changes.length) {
      lineupNote = 'Zostava upravená: ' + changes.map(function (c) { return c.inName + ' za ' + c.outName; }).join(', ') + '.';
      refreshParentUi();
    }

    const fx = currentFixture();
    m = blankMatch();
    if (!fx) {
      m.home = myClub;
      m.homeStr = getClubStrength(myClub);
      m.awayStr = 0;
      m.bye = true;
      m.events = ['V tomto kole má tvoj tím voľno.'];
      return;
    }
    m.home = fx[0];
    m.away = fx[1];
    m.homeStr = getClubStrength(m.home);
    m.awayStr = getClubStrength(m.away);
    m.events = ['Zápas pripravený: ' + m.home + ' vs ' + m.away + ' (1. polčas 60s, 2. polčas 60s)'];
    if (lineupNote) m.events.unshift(lineupNote);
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
      if (aRow) { aRow.l += 1; }
      pushForm(home, 'W');
      pushForm(away, 'L');
      updateBonus(home, away);
    } else if (hg < ag) {
      if (aRow) { aRow.w += 1; aRow.pts += 3; }
      if (hRow) { hRow.l += 1; }
      pushForm(away, 'W');
      pushForm(home, 'L');
      updateBonus(away, home);
    } else {
      if (hRow) { hRow.d += 1; hRow.pts += 1; }
      if (aRow) { aRow.d += 1; aRow.pts += 1; }
      pushForm(home, 'D');
      pushForm(away, 'D');
    }
  }

  function poisson(lambda) {
    const L = Math.exp(-lambda);
    let k = 0;
    let p = 1;
    do { k++; p *= Math.random(); } while (p > L && k < 10);
    return k - 1;
  }

  function pickPlayerFromClub(clubName, attackerBias, excludeId) {
    const list = getXI(clubName).filter(function (p) { return String(p.id) !== String(excludeId); });
    if (!list.length) return null;
    const weights = list.map(function (p) {
      const pos = normPos(p.pos);
      if (!attackerBias) return pos === 'GK' ? 0.2 : 1;
      if (['ST', 'LW', 'RW'].includes(pos)) return 3;
      if (['CAM', 'LM', 'RM', 'CM'].includes(pos)) return 1.5;
      if (pos === 'GK') return 0;
      return 0.3;
    });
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
    if (scorer) scorer.goals = num(scorer.goals) + 1;
    if (assister) {
      assistsMap[assister.id] = (assistsMap[assister.id] || 0) + 1;
      assister.assists = num(assister.assists) + 1;
    }
    return { scorer: scorer, assister: assister };
  }

  function countAppearances(club) {
    getXI(club).forEach(function (p) {
      p.appearances = num(p.appearances) + 1;
      p.apps = num(p.apps) + 1;
    });
  }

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

  // Po každom odohranom kole sa zraneným skráti pauza
  function tickInjuries() {
    Object.keys(injuredMap).forEach(function (pid) {
      const left = num(injuredMap[pid]) - 1;
      if (left > 0) injuredMap[pid] = left;
      else delete injuredMap[pid];
    });
  }

  function topScorerText() {
    let best = null;
    leaguePlayers().forEach(function (p) {
      if (num(p.goals) > 0 && (!best || num(p.goals) > num(best.goals))) best = p;
    });
    return best ? best.name + ' (' + best.club + ', ' + num(best.goals) + ' gólov)' : 'nikto';
  }

  // Po poslednom kole sa len vyhodnotí – tabuľka ostáva vidieť až do ďalšieho dňa
  function prepareSeasonEnd() {
    const sorted = sortedTable();
    const champ = sorted[0] ? sorted[0].club : '';
    const myClub = getCurrentClub();
    const evalRes = evaluateSeasonGoal(sorted, myClub);
    const goalText = evalRes.ok
      ? 'Cieľ sezóny (' + goalLabel(seasonGoal) + ') splnený!'
      : 'Cieľ sezóny (' + goalLabel(seasonGoal) + ') nesplnený.';
    seasonNote = 'Sezóna ' + seasonNo + ' skončila. Víťaz ligy: ' + champ + '. Tvoj tím skončil na ' + evalRes.pos + '. mieste — ' + goalText +
      ' Najlepší strelec: ' + topScorerText() + '. Nová sezóna začne po kliknutí na „Ďalší deň".';
    seasonEndPending = true;
    dayNote = seasonNote;
  }

  function rolloverSeason() {
    leaguePlayers().forEach(function (p) {
      p.goals = 0; p.assists = 0; p.appearances = 0; p.apps = 0;
    });
    seasonNo += 1;
    roundIdx = 0;
    seasonNote = '';
    seasonEndPending = false;
    assistsMap = {};
    yellowMap = {};
    redMap = {};
    cleanSheetsMap = {};
    teamForm = {};
    Object.keys(teamBonus).forEach(function (c) { teamBonus[c] = Number((teamBonus[c] * 0.5).toFixed(1)); });
    leagueStandings = leagueStandings.map(function (r) { return newRow(r.club); });
    lastResults = [];
    lastRoundNo = 0;
    ensureStandings();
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
        p.appearances = num(p.appearances) + 1;
        p.apps = num(p.apps) + 1;
        if (normPos(p.pos) === 'GK' &&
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

    tickInjuries();
    lastResults = results;
    lastRoundNo = roundIdx + 1;
    roundIdx += 1;
    if (roundIdx >= schedule.length) prepareSeasonEnd();
    rosterCache.time = 0;
    saveState();
    refreshParentUi();
  }

  function effectiveMentality(myClub) {
    if (autoPushLate && m.min >= 70 && !m.bye) {
      const amHome = m.home === myClub;
      const losing = (amHome && m.hg < m.ag) || (!amHome && m.ag < m.hg);
      if (losing) return 'attacking';
    }
    return matchMentality;
  }

  function stepMatch(fast) {
    if (!m.running || m.done) return;
    m.sec += 1;

    const startMin = m.half === 1 ? 0 : 45;
    m.min = Math.min(m.half === 1 ? 45 : 90, Math.max(startMin + 1, startMin + Math.round(Math.min(m.sec, HALF_SEC) / HALF_SEC * 45)));

    const myClub = getCurrentClub();
    const activeMent = effectiveMentality(myClub);
    const fatMult = activeMent === 'attacking' ? 1.18 : activeMent === 'defensive' ? 0.88 : 1.0;

    getXI(myClub).forEach(function (p) {
      setFatigue(p.id, getFatigue(p.id) + FAT_PER_SEC * fatMult);
    });

    m.homeStr = getClubStrength(m.home);
    m.awayStr = getClubStrength(m.away);

    const shareShift = activeMent === 'attacking' ? 0.08 : activeMent === 'defensive' ? -0.07 : 0;
    const goalMult = activeMent === 'attacking' ? 1.2 : activeMent === 'defensive' ? 0.84 : 1.0;
    const diff = (m.homeStr + 1.0) - m.awayStr;
    const homeGoalShare = Math.max(
      0.15,
      Math.min(0.85, 0.5 + diff * 0.035 + (m.home === myClub ? shareShift : -shareShift))
    );

    // Nadstavený čas skutočne predĺži polčas
    if (!m.addedTimeDone && m.sec === HALF_SEC - 4) {
      m.addedTimeDone = true;
      const addMin = 1 + Math.floor(Math.random() * 4);
      m.extra = Math.round(addMin * 1.33);
      if (!fast) addEvent('Nadstavený čas: +' + addMin + ' min.');
    }

    const r = Math.random();
    let t = 0.023 * goalMult;

    if (r < t) {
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
    } else if (r < (t += 0.022)) {
      const club = Math.random() < homeGoalShare ? m.home : m.away;
      const pl = pickPlayerFromClub(club, true, null);
      addEvent('Šanca! ' + (pl ? pl.name : club) + ' pálil na bránu (' + club + ').');
    } else if (r < (t += 0.010)) {
      const club = Math.random() < homeGoalShare ? m.home : m.away;
      const pl = pickPlayerFromClub(club, true, null);
      addEvent('ŽRĎ! ' + (pl ? pl.name : club) + ' trafil konštrukciu brány (' + club + ').');
    } else if (r < (t += 0.014)) {
      const defClub = Math.random() < homeGoalShare ? m.away : m.home;
      const gk = getXI(defClub).find(function (p) { return normPos(p.pos) === 'GK'; }) || pickPlayerFromClub(defClub, false, null);
      addEvent('Zákrok brankára! ' + (gk ? gk.name : defClub) + ' vytiahol dobrý zákrok (' + defClub + ').');
    } else if (r < (t += 0.016)) {
      const club = Math.random() < homeGoalShare ? m.home : m.away;
      addEvent('Rohový kop pre ' + club + '.');
    } else if (r < (t += 0.014)) {
      const club = Math.random() < 0.5 ? m.home : m.away;
      const pl = pickPlayerFromClub(club, false, null);
      if (pl) yellowMap[pl.id] = (yellowMap[pl.id] || 0) + 1;
      addEvent('Žltá karta: ' + (pl ? pl.name : club) + ' (' + club + ').');
    } else if (r < (t += 0.009)) {
      const club = Math.random() < homeGoalShare ? m.home : m.away;
      addEvent('Priamy kop z dobrej pozície (' + club + ').');
    } else if (r < (t += 0.0009)) {
      const club = Math.random() < 0.5 ? m.home : m.away;
      const pl = pickPlayerFromClub(club, false, null);
      if (pl) redMap[pl.id] = (redMap[pl.id] || 0) + 1;
      addEvent('Červená karta: ' + (pl ? pl.name : club) + ' (' + club + ').');
    } else if (r < (t += 0.0008)) {
      const pl = pickPlayerFromClub(myClub, false, null);
      if (pl && !isInjured(pl.id)) {
        const games = 1 + Math.floor(Math.random() * 3);
        injuredMap[pl.id] = games + 1; // +1, lebo po tomto zápase sa pauza ešte raz skráti
        addEvent('Zranenie! ' + pl.name + ' (' + myClub + ') vynechá ' + games + ' ' + (games === 1 ? 'zápas' : 'zápasy') + '.');
        fixLineup(myClub).forEach(function (c) {
          addEvent('Náhrada za zraneného: ' + c.inName + ' za ' + c.outName + '.');
        });
        refreshParentUi();
      }
    }

    if (m.sec >= HALF_SEC + m.extra) {
      m.running = false;
      stopTimer();
      if (m.half === 1) {
        m.ht = true;
        if (!fast) addEvent('Koniec 1. polčasu (60s). Klikni na Štart 2. polčas.');
      } else {
        m.done = true;
        addEvent('Koniec zápasu: ' + m.home + ' ' + m.hg + ':' + m.ag + ' ' + m.away + '.');
        applyResultToTable();
      }
    }
  }

  function startSecondHalf() {
    m.half = 2;
    m.sec = 0;
    m.min = 46;
    m.ht = false;
    m.extra = 0;
    m.addedTimeDone = false;
  }

  function tickMatch() {
    stepMatch(false);
    drawBox();
  }

  function fastFinish() {
    stopTimer();
    let guard = 0;
    while (!m.done && guard++ < 400) {
      if (m.ht) startSecondHalf();
      m.running = true;
      stepMatch(true);
    }
    m.running = false;
  }

  // ---------- KLUB / KARIÉRA ----------

  function resetAll() {
    stopTimer();
    dayNum = 1;
    roundIdx = 0;
    seasonNo = 1;
    seasonNote = '';
    seasonEndPending = false;
    leagueStandings = [];
    standingsKey = '';
    schedule = [];
    lastResults = [];
    lastRoundNo = 0;
    teamBonus = {};
    teamForm = {};
    fatigueMap = {};
    injuredMap = {};
    assistsMap = {};
    yellowMap = {};
    redMap = {};
    cleanSheetsMap = {};
    localLineup = null;
    fallbackRosters = {};
    clubLeagueCache = null;
    rosterCache = { time: 0, pool: null, len: -1, map: null };
    lineupNote = '';
    resetArmed = false;
    subsUsed = 0;
    m = blankMatch();
  }

  // Prepojí upgrade s aktuálnou kariérou. Vráti true, ak hra už beží.
  function syncClub() {
    if (!hasState()) return false;
    const club = getCurrentClub();
    if (!club) return false;

    if (trackedClub !== club) {
      const first = !trackedClub;
      resetAll();
      trackedClub = club;
      ensureStandings();
      const loaded = loadState(club);
      if (!loaded) dayNote = first ? 'Kalendár pripravený.' : 'Nová kariéra za tím ' + club + ' (' + getCurrentLeague() + ').';
      ensureStandings();
      if (!m.home) setupNextMatch();
      return true;
    }

    ensureStandings();
    if (!m.home) setupNextMatch();
    return true;
  }

  // ---------- AKCIE Z TLAČIDIEL ----------

  window.u4ToggleOpen = function () {
    isOpen = !isOpen;
    drawBox(true);
  };

  window.u4GoScreen = function (name) {
    screen = name;
    drawBox(true);
  };

  window.u4SetMentality = function (mode) {
    if (!['defensive', 'balanced', 'attacking'].includes(mode)) return;
    matchMentality = mode;
    const lbl = mode === 'attacking' ? 'Útočná' : mode === 'defensive' ? 'Defenzívna' : 'Vyvážená';
    if (!m.done) addEvent('Mentalita zápasu: ' + lbl + '.');
    saveState();
    drawBox(true);
  };

  window.u4ToggleAutoPush = function () {
    autoPushLate = !autoPushLate;
    if (!m.done) addEvent('Tlak pri prehre od 70. min: ' + (autoPushLate ? 'ZAP' : 'VYP') + '.');
    saveState();
    drawBox(true);
  };

  window.u4SetTrainingFocus = function (focus) {
    if (!['attack', 'defense', 'fitness', 'recovery', 'balanced'].includes(focus)) return;
    trainingFocus = focus;
    saveState();
    drawBox(true);
  };

  window.u4SetSeasonGoal = function (goal) {
    if (!['top_half', 'europe', 'title'].includes(goal)) return;
    if (roundIdx > 0 && !seasonEndPending) {
      dayNote = 'Cieľ vedenia sa dá zmeniť len pred prvým kolom sezóny.';
      drawBox(true);
      return;
    }
    seasonGoal = goal;
    saveState();
    drawBox(true);
  };

  window.u4ResetProgress = function () {
    if (!trackedClub) return;
    if (!resetArmed) {
      resetArmed = true;
      dayNote = 'Naozaj začať sezónu od nuly? Klikni na tlačidlo ešte raz.';
      drawBox(true);
      return;
    }
    const club = trackedClub;
    leaguePlayers().forEach(function (p) {
      p.goals = 0; p.assists = 0; p.appearances = 0; p.apps = 0;
    });
    try { localStorage.removeItem(saveKey(club)); } catch (e) {}
    resetAll();
    trackedClub = club;
    ensureStandings();
    setupNextMatch();
    dayNote = 'Sezóna začala odznova.';
    saveState();
    refreshParentUi();
    drawBox(true);
  };

  window.u4NextDay = function () {
    if (!syncClub()) return;
    stopTimer();
    resetArmed = false;

    let simNote = '';
    if (seasonEndPending) {
      rolloverSeason();
      simNote = 'Začala sezóna ' + seasonNo + '. ';
    }

    if (getDayType(dayNum) === 'Zápas' && !m.logged) {
      if (m.bye) {
        applyResultToTable();
        simNote += 'Tvoj tím mal voľno, ostatné zápasy kola sa odohrali. ';
      } else {
        fastFinish();
        simNote += 'Zápas bol automaticky dosimulovaný: ' + m.home + ' ' + m.hg + ':' + m.ag + ' ' + m.away + '. ';
      }
    }

    dayNum += 1;
    const kind = getDayType(dayNum);
    const myClub = getCurrentClub();
    const roster = getClubRoster(myClub);

    if (kind === 'Voľný deň') {
      roster.forEach(function (p) { setFatigue(p.id, getFatigue(p.id) - 22); });
      dayNote = simNote + 'Deň ' + dayNum + ': Voľný deň — oddych (-22% únava).';
      screen = 'hub';
    } else if (kind === 'Tréning') {
      const fatDelta = trainingFocus === 'fitness' ? 2 : trainingFocus === 'recovery' ? -12 : trainingFocus === 'balanced' ? 5 : 6;
      let grownCount = 0;

      roster.forEach(function (p) {
        setFatigue(p.id, getFatigue(p.id) + fatDelta);
        const pot = num(p.potential);
        const ovr = num(p.ovr) || 75;
        const grp = posGroup(p.pos);
        const focusMatch = (trainingFocus === 'attack' && grp === 'FWD') || (trainingFocus === 'defense' && (grp === 'DEF' || grp === 'GK'));
        let mult = 1.0;
        if (focusMatch) mult = 1.8;
        else if (trainingFocus === 'attack' || trainingFocus === 'defense') mult = 0.85;
        else if (trainingFocus === 'fitness' || trainingFocus === 'recovery') mult = 0.7;
        const chance = (num(p.age) && num(p.age) <= 26 ? 0.03 : 0.01) * mult;
        if (pot > ovr && Math.random() < chance) {
          p.ovr = Math.min(99, ovr + 1);
          grownCount += 1;
        }
      });

      const fLabel = trainingFocus === 'attack' ? 'Útok'
        : trainingFocus === 'defense' ? 'Defenzíva'
        : trainingFocus === 'fitness' ? 'Kondícia'
        : trainingFocus === 'recovery' ? 'Regenerácia' : 'Vyvážený';
      dayNote = simNote + 'Deň ' + dayNum + ': Tréning (' + fLabel + ', únava ' + (fatDelta >= 0 ? '+' : '') + fatDelta + '%)' +
        (grownCount ? ' • Rast OVR u ' + grownCount + ' hráčov!' : '.');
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

    if (lineupNote) {
      dayNote += ' ' + lineupNote;
      lineupNote = '';
    }
    saveState();
    drawBox(true);
  };

  window.u4StartHalf = function (hNum) {
    if (m.done || m.bye || m.running) return;
    if (hNum === 2 && m.ht) {
      startSecondHalf();
      addEvent('Začal 2. polčas (60s).');
    } else if (hNum === 1 && m.sec === 0) {
      addEvent('Začal 1. polčas (60s).');
    } else {
      return;
    }
    m.running = true;
    stopTimer();
    timerId = setInterval(tickMatch, 1000);
    drawBox(true);
  };

  window.u4PauseToggle = function () {
    if (m.done || m.bye || m.ht || m.sec === 0) return;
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

  window.u4Sub = function (outId, inId) {
    const live = m.sec > 0 && !m.done && !m.bye; // striedanie sa počíta len počas zápasu
    if (live && subsUsed >= MAX_SUBS) {
      addEvent('Dosiahnutý limit ' + MAX_SUBS + ' striedaní na zápas.');
      drawBox(true);
      return;
    }
    const myClub = getCurrentClub();
    const roster = getClubRoster(myClub);
    const outP = roster.find(function (p) { return String(p.id) === String(outId); });
    const inP = roster.find(function (p) { return String(p.id) === String(inId); });
    if (!outP || !inP) return;
    if (isInjured(inP.id)) {
      addEvent(inP.name + ' je zranený a nemôže nastúpiť.');
      drawBox(true);
      return;
    }

    const ids = ensureLineupIds(myClub);
    const idx = ids.findIndex(function (x) { return String(x) === String(outP.id); });
    const already = ids.some(function (x) { return String(x) === String(inP.id); });
    if (idx !== -1 && !already) {
      ids[idx] = inP.id;
      if (live) {
        subsUsed += 1;
        addEvent('Striedanie (' + subsUsed + '/' + MAX_SUBS + '): ' + inP.name + ' za ' + outP.name + '.');
      } else {
        addEvent('Zmena zostavy: ' + inP.name + ' za ' + outP.name + '.');
      }
      refreshParentUi();
    }
    drawBox(true);
  };

  window.u4QuickSubTired = function () {
    const live = m.sec > 0 && !m.done && !m.bye;
    if (live && subsUsed >= MAX_SUBS) {
      addEvent('Dosiahnutý limit ' + MAX_SUBS + ' striedaní na zápas.');
      drawBox(true);
      return;
    }
    const myClub = getCurrentClub();
    const roster = getClubRoster(myClub);
    const slots = getLineupSlots(myClub);
    const roles = getRoles();

    let tiredIdx = -1;
    let tiredVal = -1;
    slots.forEach(function (p, i) {
      if (p && getFatigue(p.id) > tiredVal) { tiredVal = getFatigue(p.id); tiredIdx = i; }
    });
    if (tiredIdx < 0) return;

    const starters = new Set(slots.filter(Boolean).map(function (p) { return String(p.id); }));
    const role = roles[tiredIdx] || 'CM';
    const best = roster
      .filter(function (p) { return !starters.has(String(p.id)) && !isInjured(p.id); })
      .sort(function (a, b) { return slotScore(b, role) - slotScore(a, role); })[0];
    if (!best) return;
    window.u4Sub(slots[tiredIdx].id, best.id);
  };

  function getDayType(d) {
    return DAY_CYCLE[(d - 1) % DAY_CYCLE.length];
  }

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

  function renderHubView() {
    const myClub = getCurrentClub();
    const myLeague = getCurrentLeague();
    const upcoming = getUpcomingOpponents(3);
    const formArr = teamForm[myClub] || [];
    const formStr = formArr.length ? formArr.join(' ') : 'zatiaľ bez zápasov';
    const sorted = sortedTable();
    const myRow = findRow(myClub);
    const myPos = sorted.findIndex(function (r) { return r.club === myClub; }) + 1;
    const goalLocked = roundIdx > 0 && !seasonEndPending;
    const warn = typeof window.u3NextDay === 'function'
      ? '<div style="margin-bottom:6px;padding:6px;border:1px solid #d29922;color:#ffd166;font-size:12px;">POZOR: v index.html je stále načítaný upgrade3.js. Odstráň riadok &lt;script src="upgrade3.js"&gt;, inak sa dva upgrady bijú.</div>'
      : '';

    return (
      warn +
      '<div style="margin-bottom:6px;"><b>Klub:</b> ' + esc(myClub) + ' (' + esc(myLeague) + ') • <b>Sezóna ' + seasonNo + '</b>' +
        (myRow ? ' • ' + myPos + '. miesto, ' + myRow.pts + ' b.' : '') + '</div>' +
      '<div style="margin-bottom:6px;font-size:12px;">' +
        '<b>Cieľ vedenia:</b> ' +
        '<select onchange="u4SetSeasonGoal(this.value)"' + (goalLocked ? ' disabled' : '') + '>' +
          '<option value="top_half"' + (seasonGoal === 'top_half' ? ' selected' : '') + '>Horná polovica tabuľky</option>' +
          '<option value="europe"' + (seasonGoal === 'europe' ? ' selected' : '') + '>Pohárové priečky (Top 4)</option>' +
          '<option value="title"' + (seasonGoal === 'title' ? ' selected' : '') + '>Titul (1. miesto)</option>' +
        '</select>' + (goalLocked ? ' (zamknuté do konca sezóny)' : '') +
        '<br><b>Forma:</b> ' + esc(formStr) +
      '</div>' +
      '<div style="margin-bottom:6px;font-size:12px;">' +
        '<b>Zameranie tréningu:</b> ' +
        '<select onchange="u4SetTrainingFocus(this.value)">' +
          '<option value="balanced"' + (trainingFocus === 'balanced' ? ' selected' : '') + '>Vyvážený</option>' +
          '<option value="attack"' + (trainingFocus === 'attack' ? ' selected' : '') + '>Útok (rast útočníkov)</option>' +
          '<option value="defense"' + (trainingFocus === 'defense' ? ' selected' : '') + '>Defenzíva (rast obrancov a GK)</option>' +
          '<option value="fitness"' + (trainingFocus === 'fitness' ? ' selected' : '') + '>Kondícia (menšia únava)</option>' +
          '<option value="recovery"' + (trainingFocus === 'recovery' ? ' selected' : '') + '>Regenerácia (-12% únava)</option>' +
        '</select>' +
      '</div>' +
      '<div style="margin:6px 0;padding:6px;border:1px solid #444;font-size:12px;">' +
        '<b>Najbližšie zápasy:</b> ' +
        (upcoming.length
          ? upcoming.map(function (u) { return 'K' + u.round + ': ' + esc(u.opp) + ' (' + u.venue + ')'; }).join(' | ')
          : 'Koniec rozpisu sezóny.') +
      '</div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">' +
        '<button type="button" onclick="u4NextDay()">Ďalší deň →</button>' +
        '<button type="button" onclick="u4GoScreen(\'match\')">Zápas</button>' +
        '<button type="button" onclick="u4GoScreen(\'table\')">Tabuľka</button>' +
        '<button type="button" onclick="u4ResetProgress()">' + (resetArmed ? 'Potvrdiť: sezóna od nuly' : 'Sezóna od nuly') + '</button>' +
      '</div>' +
      resultsHtml()
    );
  }

  function renderMatchView() {
    const myClub = getCurrentClub();
    const roster = getClubRoster(myClub);
    const roles = getRoles();
    const slots = getLineupSlots(myClub);
    const starters = new Set(slots.filter(Boolean).map(function (p) { return String(p.id); }));
    const bench = roster
      .filter(function (p) { return !starters.has(String(p.id)); })
      .sort(function (a, b) { return num(b.ovr) - num(a.ovr); });

    let tiredIdx = -1;
    let tiredVal = -1;
    slots.forEach(function (p, i) {
      if (p && getFatigue(p.id) > tiredVal) { tiredVal = getFatigue(p.id); tiredIdx = i; }
    });
    const mostTired = tiredIdx >= 0 ? slots[tiredIdx] : null;

    if (m.bye) {
      return (
        '<div><b>Tím:</b> ' + esc(myClub) + ' (' + esc(getCurrentLeague()) + ')</div>' +
        '<div style="margin:8px 0;">V tomto kole má tvoj tím voľno.</div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
          '<button type="button" onclick="u4NextDay()">Ďalší deň →</button>' +
          '<button type="button" onclick="u4GoScreen(\'table\')">Ukázať tabuľku</button>' +
        '</div>'
      );
    }

    const limit = HALF_SEC + m.extra;
    const h1Btn = (m.half === 1 && m.sec === 0 && !m.done && !m.running)
      ? '<button type="button" onclick="u4StartHalf(1)">Štart 1. polčas (60s)</button>' : '';
    const h2Btn = (m.ht && !m.done)
      ? '<button type="button" onclick="u4StartHalf(2)">Štart 2. polčas (60s)</button>' : '';
    const pauseBtn = (!m.done && !m.ht && m.sec > 0)
      ? '<button type="button" onclick="u4PauseToggle()">' + (m.running ? 'Pauza' : 'Pokračovať') + '</button>' : '';

    const activeMent = effectiveMentality(myClub);
    const mentLbl = activeMent === 'attacking' ? 'Útočná' : activeMent === 'defensive' ? 'Defenzívna' : 'Vyvážená';
    const subsLeft = MAX_SUBS - subsUsed;
    const live = m.sec > 0 && !m.done;

    return (
      '<div><b>Tím:</b> ' + esc(myClub) + ' (' + esc(getCurrentLeague()) + ') • Kolo ' + (m.logged ? lastRoundNo : roundIdx + 1) + '/' + schedule.length + '</div>' +
      '<div><b>Zápas:</b> ' + esc(m.home) + ' (' + m.homeStr + ') <b>' + m.hg + ' : ' + m.ag + '</b> ' + esc(m.away) + ' (' + m.awayStr + ')</div>' +
      '<div>Polčas: ' + m.half + ' | Minúta: ' + esc(minLabel()) + '\' | Čas: ' + Math.min(limit, m.sec) + '/' + limit + 's • Striedania: ' + subsUsed + '/' + MAX_SUBS + '</div>' +
      '<div style="margin:6px 0;display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:12px;">' +
        '<b>Mentalita:</b>' +
        '<button type="button" onclick="u4SetMentality(\'defensive\')">' + (matchMentality === 'defensive' ? '[Defenzívne]' : 'Defenzívne') + '</button>' +
        '<button type="button" onclick="u4SetMentality(\'balanced\')">' + (matchMentality === 'balanced' ? '[Vyvážené]' : 'Vyvážené') + '</button>' +
        '<button type="button" onclick="u4SetMentality(\'attacking\')">' + (matchMentality === 'attacking' ? '[Útočné]' : 'Útočné') + '</button>' +
        '<button type="button" onclick="u4ToggleAutoPush()">Tlak 70\'+: ' + (autoPushLate ? 'ZAP' : 'VYP') + '</button>' +
        (activeMent !== matchMentality ? '<span style="color:#ffd166;">Teraz hráš: ' + mentLbl + '</span>' : '') +
      '</div>' +
      '<div style="margin:6px 0;display:flex;gap:6px;flex-wrap:wrap;">' +
        h1Btn + h2Btn + pauseBtn +
        '<button type="button" onclick="u4NextDay()">Ďalší deň →</button>' +
        '<button type="button" onclick="u4GoScreen(\'table\')">Ukázať tabuľku</button>' +
      '</div>' +
      (m.done ? resultsHtml() : '') +
      (mostTired && bench.length
        ? '<div style="margin:6px 0;font-size:12px;">' +
            '<b>Striedanie' + (live ? ' (zostáva ' + subsLeft + ')' : ' (pred zápasom bez limitu)') + ':</b> ' +
            '<select id="u4-out">' + slots.map(function (p, i) {
              if (!p) return '';
              return '<option value="' + esc(p.id) + '">' + esc(roles[i] || '') + ': ' + esc(p.name) + ' (' + esc(p.pos) + ', únava ' + Math.round(getFatigue(p.id)) + '%)</option>';
            }).join('') + '</select>' +
            ' → ' +
            '<select id="u4-in">' + bench.map(function (p) {
              const inj = isInjured(p.id);
              return '<option value="' + esc(p.id) + '"' + (inj ? ' disabled' : '') + '>' + esc(p.name) + ' (' + esc(p.pos) + ', OVR ' + esc(p.ovr) + ', únava ' + Math.round(getFatigue(p.id)) + '%' + (inj ? ', ZRANENÝ' : '') + ')</option>';
            }).join('') + '</select>' +
            ' <button type="button" onclick="u4Sub(document.getElementById(\'u4-out\').value, document.getElementById(\'u4-in\').value)">Vystriedať</button>' +
            ' <button type="button" onclick="u4QuickSubTired()">Vystriedaj najunavenejšieho (' + esc(mostTired.name) + ' ' + Math.round(getFatigue(mostTired.id)) + '%)</button>' +
          '</div>'
        : '') +
      '<div data-keep="xi" style="max-height:120px;overflow:auto;border:1px solid #444;padding:6px;margin:6px 0;font-size:12px;">' +
        '<b>Zostava na ihrisku (' + slots.filter(Boolean).length + '):</b><br>' +
        slots.map(function (p, i) {
          const role = roles[i] || 'CM';
          if (!p) return '<div>• ' + esc(role) + ': voľné miesto</div>';
          const pen = fitPenalty(p, role);
          const oop = pen > 0 ? ' [mimo post, -' + pen + ']' : '';
          const tiredTag = mostTired && String(mostTired.id) === String(p.id) ? ' [NAJUNAVENEJŠÍ]' : '';
          return '<div>• ' + esc(role) + ': ' + esc(p.name) + ' (' + esc(p.pos) + ', OVR ' + esc(p.ovr) + esc(oop) + ') — únava ' + Math.round(getFatigue(p.id)) + '%' + esc(tiredTag) + ' | góly: ' + num(p.goals) + '</div>';
        }).join('') +
      '</div>' +
      '<div data-keep="log" style="max-height:130px;overflow:auto;border:1px solid #444;padding:6px;margin:6px 0;font-size:12px;">' +
        '<b>Udalosti zápasu:</b><br>' + m.events.map(function (ev) { return '<div>' + esc(ev) + '</div>'; }).join('') +
      '</div>'
    );
  }

  function renderTableView() {
    const myClub = getCurrentClub();
    const sorted = sortedTable();
    const topScorers = leaguePlayers()
      .filter(function (p) { return num(p.goals) > 0; })
      .sort(function (a, b) { return num(b.goals) - num(a.goals); })
      .slice(0, 8);

    return (
      '<div><b>Tabuľka — ' + esc(getCurrentLeague()) + '</b> • Sezóna ' + seasonNo + ' • odohrané kolá: ' + Math.min(roundIdx, schedule.length) + '/' + schedule.length + '</div>' +
      '<table style="width:100%;border-collapse:collapse;margin:6px 0;font-size:12px;">' +
        '<tr><th>#</th><th>Tím</th><th>Sila</th><th>Z</th><th>V</th><th>R</th><th>P</th><th>Góly</th><th>Body</th></tr>' +
        sorted.map(function (r, i) {
          const mine = r.club === myClub;
          return '<tr' + (mine ? ' style="font-weight:bold;color:#7dffb5;"' : '') + '>' +
            '<td>' + (i + 1) + '</td>' +
            '<td>' + esc(r.club) + '</td>' +
            '<td>' + getClubStrength(r.club) + '</td>' +
            '<td>' + r.p + '</td>' +
            '<td>' + r.w + '</td>' +
            '<td>' + r.d + '</td>' +
            '<td>' + r.l + '</td>' +
            '<td>' + r.gf + ':' + r.ga + '</td>' +
            '<td><b>' + r.pts + '</b></td>' +
          '</tr>';
        }).join('') +
      '</table>' +
      resultsHtml() +
      (topScorers.length
        ? '<div style="margin:6px 0;font-size:12px;"><b>Najlepší strelci:</b> ' +
            topScorers.map(function (p) { return esc(p.name) + ' (' + esc(p.club) + ': ' + num(p.goals) + ')'; }).join(', ') +
          '</div>'
        : '') +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">' +
        '<button type="button" onclick="u4GoScreen(\'hub\')">Prehľad</button>' +
        '<button type="button" onclick="u4GoScreen(\'match\')">Zápas</button>' +
        '<button type="button" onclick="u4NextDay()">Ďalší deň →</button>' +
      '</div>'
    );
  }

  function ensureBox() {
    let box = document.getElementById('u4-box');
    if (box) return box;
    box = document.createElement('div');
    box.id = 'u4-box';
    box.style.cssText = 'display:none;position:fixed;right:14px;bottom:60px;width:460px;max-width:calc(100vw - 28px);max-height:76vh;overflow:auto;background:#161b22;color:#e6edf3;border:1px solid #30363d;border-radius:8px;padding:10px;z-index:9999;font-family:system-ui,sans-serif;font-size:13px;box-shadow:0 8px 24px rgba(0,0,0,0.45);';
    document.body.appendChild(box);
    return box;
  }

  function ensureIconBtn() {
    let btn = document.getElementById('u4-icon-btn');
    if (btn) return btn;
    btn = document.createElement('button');
    btn.id = 'u4-icon-btn';
    btn.type = 'button';
    btn.style.cssText = 'display:none;position:fixed;right:14px;bottom:14px;z-index:9999;padding:10px 14px;background:#1b6b43;color:#fff;border:2px solid #fff;border-radius:10px;font-weight:700;cursor:pointer;';
    btn.onclick = function () { window.u4ToggleOpen(); };
    document.body.appendChild(btn);
    return btn;
  }

  function drawBox(force) {
    if (!document.body) return;
    const ready = syncClub();
    const btn = ensureIconBtn();
    const box = ensureBox();

    btn.style.display = ready ? 'block' : 'none';
    if (ready) btn.textContent = '⚽ Zápasy & Kalendár • Deň ' + dayNum + ' (' + getDayType(dayNum) + ')';

    if (!ready || !isOpen) {
      box.style.display = 'none';
      return;
    }

    // Počas výberu v rozbaľovacom zozname okno neprekresľujeme
    const ae = document.activeElement;
    if (!force && ae && (ae.id === 'u4-out' || ae.id === 'u4-in')) return;

    // zapamätať si výber v zoznamoch a posuvníky, aby sa po prekreslení nevynulovali
    const snap = { box: box.scrollTop, out: null, inn: null, keep: {} };
    const oldOut = document.getElementById('u4-out');
    const oldIn = document.getElementById('u4-in');
    if (oldOut) snap.out = oldOut.value;
    if (oldIn) snap.inn = oldIn.value;
    box.querySelectorAll('[data-keep]').forEach(function (el) {
      snap.keep[el.getAttribute('data-keep')] = el.scrollTop;
    });

    box.style.display = 'block';

    const kind = getDayType(dayNum);
    const header =
      '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #30363d;padding-bottom:6px;margin-bottom:8px;gap:6px;flex-wrap:wrap;">' +
        '<div><b>FM 26/27 • Update 4</b> — Deň ' + dayNum + ' (' + esc(kind) + ')</div>' +
        '<div style="display:flex;gap:4px;">' +
          '<button type="button" onclick="u4GoScreen(\'hub\')">Prehľad</button>' +
          '<button type="button" onclick="u4GoScreen(\'match\')">Zápas</button>' +
          '<button type="button" onclick="u4GoScreen(\'table\')">Tabuľka</button>' +
          '<button type="button" onclick="u4ToggleOpen()">Skryť</button>' +
        '</div>' +
      '</div>';

    const body = screen === 'match' ? renderMatchView()
      : screen === 'table' ? renderTableView()
      : renderHubView();

    box.innerHTML =
      header +
      '<div style="margin-bottom:6px;padding:6px;background:#0d1117;border-radius:4px;font-size:12px;">' + esc(dayNote) + '</div>' +
      body;

    const newOut = document.getElementById('u4-out');
    const newIn = document.getElementById('u4-in');
    if (newOut && snap.out !== null) newOut.value = snap.out;
    if (newIn && snap.inn !== null) newIn.value = snap.inn;
    box.querySelectorAll('[data-keep]').forEach(function (el) {
      const k = el.getAttribute('data-keep');
      if (snap.keep[k] !== undefined) el.scrollTop = snap.keep[k];
    });
    box.scrollTop = snap.box;
  }

  function init() {
    drawBox();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Tlačidlo a okno sa zobrazia až po začatí kariéry; počas zápasu sa neprekresľuje navyše
  setInterval(function () {
    if (!m.running) drawBox();
  }, 1500);
})();
