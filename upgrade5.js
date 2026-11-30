/* FOOTBALL MANAGER 2026/27 – UPDATE 5 (upgrade5.js) + háčiky pre UPDATE 6 (upgrade6.js)
   Tento súbor NAHRÁDZA upgrade4.js (a tým aj upgrade3.js). V index.html nechaj len:
     upgrade.js, upgrade2.js, upgrade5.js   (v tomto poradí)

   NOVÉ:  disciplína (žlté/červené karty, tresty), zmluvy a platy, prestupové okno, pravidelné ponuky podľa kola,
          odmeny a tresty za cieľ sezóny + dôvera vedenia, pohár, reálny kalendár s dátumami, správy a história,
          jeden spoločný save (liga + zmluvy + pohár + história sú aj v savoch z upgrade2.js).
   UPDATE 6: tento súbor obsahuje len malé „háčiky“ (registerExt, FM5.core) pre upgrade6.js, všetko ostatné je pôvodné.
   OPRAVY: okno sa neskrýva pri paneli Správy/Savy, tréning z karty Tréning sa prepája s hrou, hodnotenia hráčov (AVG),
          autosave je podľa účtu aj klubu, správne počítanie klubov ligy, zranenia aj tresty platia pre všetky kluby.
*/
(function () {
  'use strict';

  const VERSION = 5; // formát savu ostáva 5 (Update 6 dopĺňa dáta v poli ext)
  const HALF_SEC = 60;
  const MAX_SUBS = 5;
  const SAVE_PREFIX = 'fm26_u5_save_v1|';
  const LEGACY_PREFIX = 'fm26_u4_save_v2|';
  const FAT_PER_SEC = 0.18;
  const DAY_CYCLE = ['Zápas', 'Tréning', 'Voľný deň', 'Tréning'];
  const DAY_OFFSET = [0, 2, 4, 5]; // dni od zápasu v týždni
  const DEFAULT_ROLES = ['GK', 'LB', 'CB', 'CB', 'RB', 'CDM', 'CM', 'CM', 'LW', 'ST', 'RW'];
  const FREE_CLUB = 'Voľní hráči';
  const MAX_SQUAD = 32;
  const MIN_SQUAD = 18;
  const CARD_BAN_YELLOWS = 5;
  const NEWS_LIMIT = 160;
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'máj', 'jún', 'júl', 'aug', 'sep', 'okt', 'nov', 'dec'];

  // ---------- STAV UPGRADU ----------
  let isOpen = false;
  let screen = 'hub'; // hub | match | table | cup | calendar | contracts | news | history
  let newsFilter = 'all';
  let dayNum = 1;           // deň v rámci sezóny
  let seasonNo = 1;
  let roundIdx = 0;         // odohrané kolá ligy
  let cupIdx = 0;           // odohrané kolá pohára
  let cup = null;           // { size, rounds:[{ties,byes}], after:[...], out:false, winner:'', prizeNote:'' }
  let dayNote = 'Pripravený kalendár.';
  let timerId = null;
  let trackedClub = '';
  let trackedUser = '';
  let leagueStandings = [];
  let standingsKey = '';
  let schedule = [];
  let lastResults = [];
  let lastRoundNo = 0;
  let lastCupResults = [];
  let seasonGoal = 'top_half';
  let seasonNote = '';
  let seasonEndPending = false;
  let trainingFocus = 'balanced';
  let matchMentality = 'balanced';
  let autoPushLate = true;
  let subsUsed = 0;
  let lineupNote = '';
  let resetArmed = false;
  let teamBonus = {};
  let teamForm = {};
  let fatigueMap = {};
  let injuredMap = {};      // id -> zostávajúce kolá (+1 počas zápasu, kde vzniklo)
  let banMap = {};          // id -> zostávajúce zápasy trestu
  let assistsMap = {};
  let yellowMap = {};
  let redMap = {};
  let cleanSheetsMap = {};
  let contractMap = {};     // id -> { end: číslo sezóny, wage: ročný plat }
  let news = [];
  let history = [];
  let fin = { wages: 0, income: 0, prizes: 0, bonuses: 0, signings: 0 };
  let boardTrust = 60;
  let trainedDay = -1;      // v ktorý deň sezóny prebehol tréning z karty Tréning
  let localLineup = null;
  let fallbackRosters = {};
  let rosterCache = { time: 0, pool: null, len: -1, map: null };
  let clubLeagueCache = null;
  let loadedKey = '';

  // ---------- ROZŠÍRENIA (upgrade6.js) ----------
  const exts = [];
  let fitHook = null;
  let trainingHandler = null;

  function runExt(name) {
    const args = Array.prototype.slice.call(arguments, 1);
    const out = [];
    exts.forEach(function (e) {
      if (e && typeof e[name] === 'function') {
        try {
          const r = e[name].apply(e, args);
          if (r !== undefined && r !== null && r !== '' && r !== false) out.push(r);
        } catch (err) {
          try { console.error('FM5 ext ' + e.name + '.' + name, err); } catch (x) {}
        }
      }
    });
    return out;
  }

  function fireRound(kind, results, extra) {
    try { runExt('onRound', Object.assign({ kind: kind, season: seasonNo, roundIdx: roundIdx, dayNum: dayNum, results: results || [] }, extra || {})); } catch (e) {}
  }

  function extProduct(name) {
    let k = 1;
    runExt(name).forEach(function (v) { const x = Number(v); if (Number.isFinite(x) && x > 0) k *= x; });
    return k;
  }

  function extSum(name) {
    const out = runExt.apply(null, arguments);
    let t = 0;
    out.forEach(function (v) { if (Number.isFinite(Number(v))) t += Number(v); });
    return t;
  }

  function extMods(myClub, oppClub, myStr, oppStr) {
    const base = { fat: 1, shift: 0, goal: 1 };
    runExt('matchMods', myClub, oppClub, myStr, oppStr).forEach(function (r) {
      if (r && typeof r === 'object') {
        if (Number.isFinite(r.fat)) base.fat *= r.fat;
        if (Number.isFinite(r.shift)) base.shift += r.shift;
        if (Number.isFinite(r.goal)) base.goal *= r.goal;
      }
    });
    return base;
  }

  function blankMatch() {
    return {
      home: '', away: '', homeStr: 80, awayStr: 78, hg: 0, ag: 0,
      half: 1, sec: 0, min: 1, running: false, done: false, logged: false, bye: false,
      ht: false, extra: 0, addedTimeDone: false, events: [],
      kind: 'league', cupRound: -1, pen: null,
      yel: {}, sentOff: {}, reds: { home: 0, away: 0 }, pg: {}, pa: {}, played: {}, newBans: {}
    };
  }

  let m = blankMatch();

  // ---------- POMOCNÉ FUNKCIE ----------

  function esc(v) {
    return String(v === undefined || v === null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function num(v) {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function hashId(id) {
    const s = String(id);
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h;
  }

  function money(v) {
    const n = Math.round(num(v));
    const sign = n < 0 ? '-' : '';
    const a = Math.abs(n);
    if (a >= 1000000) return sign + (a / 1000000).toFixed(a >= 10000000 ? 1 : 2).replace('.', ',') + ' M€';
    if (a >= 1000) return sign + Math.round(a / 1000) + ' tis. €';
    return sign + a + ' €';
  }

  function hasState() {
    try {
      return typeof state !== 'undefined' && !!state && Array.isArray(state.players) && state.players.length > 0;
    } catch (e) {
      return false;
    }
  }

  function getPlayersPool() {
    try {
      if (typeof state !== 'undefined' && state && Array.isArray(state.players) && state.players.length) return state.players;
    } catch (e) {}
    try {
      if (typeof database !== 'undefined' && Array.isArray(database) && database.length) return database;
    } catch (e) {}
    return [];
  }

  function getCurrentClub() {
    try {
      if (typeof state !== 'undefined' && state && state.club) return String(state.club);
    } catch (e) {}
    const hud = document.getElementById('hud-club');
    if (hud && hud.textContent && hud.textContent.trim()) {
      return hud.textContent.split('•')[0].trim();
    }
    const pool = getPlayersPool();
    return pool.length ? pool[0].club : 'Arsenal';
  }

  function getCurrentLeague() {
    try {
      if (typeof state !== 'undefined' && state && state.league) return String(state.league);
    } catch (e) {}
    const hud = document.getElementById('hud-club');
    if (hud && hud.textContent && hud.textContent.indexOf('•') >= 0) {
      return hud.textContent.split('•')[1].trim();
    }
    const club = getCurrentClub();
    const found = getPlayersPool().find(function (p) { return p.club === club; });
    return found && found.league ? found.league : 'Premier League';
  }

  function getUserKey() {
    try {
      if (typeof window.u2CurrentUser === 'function') {
        const u = window.u2CurrentUser();
        if (u) return String(u).trim().toLowerCase();
      }
    } catch (e) {}
    return 'hosť';
  }

  function seasonLabel(n) {
    const y = 2025 + n;
    return y + '/' + String(y + 1).slice(2);
  }

  function addNews(type, text) {
    news.unshift({ s: seasonNo, d: dayNum, t: type, x: String(text) });
    if (news.length > NEWS_LIMIT) news.length = NEWS_LIMIT;
  }

  function getBudgetVal() {
    try { return num(state.budget); } catch (e) { return 0; }
  }

  function setBudgetVal(v) {
    try { state.budget = Math.max(0, Math.round(num(v))); } catch (e) {}
  }

  // Zmení rozpočet; vráti skutočne zaplatenú / prijatú sumu (rozpočet nikdy nejde pod 0)
  function changeBudget(delta) {
    const before = getBudgetVal();
    setBudgetVal(before + delta);
    return getBudgetVal() - before;
  }

  // ---------- KALENDÁR (dátumy) ----------

  function seasonStartDate(sNo) {
    return new Date(2025 + sNo, 7, 8); // 8. augusta
  }

  function dayDate(d, sNo) {
    const idx = Math.max(0, d - 1);
    const week = Math.floor(idx / DAY_CYCLE.length);
    const off = DAY_OFFSET[idx % DAY_CYCLE.length];
    const dt = seasonStartDate(sNo || seasonNo);
    dt.setDate(dt.getDate() + week * 7 + off);
    return dt;
  }

  function weekDate(week, sNo) {
    const dt = seasonStartDate(sNo || seasonNo);
    dt.setDate(dt.getDate() + week * 7);
    return dt;
  }

  function fmtDate(dt) {
    return dt.getDate() + '. ' + MONTHS[dt.getMonth()] + ' ' + dt.getFullYear();
  }

  function getDayType(d) {
    return DAY_CYCLE[(d - 1) % DAY_CYCLE.length];
  }

  // Prestupové okno: leto (od konca sezóny do 2. septembra) a január
  function isWindowOpen() {
    if (seasonEndPending) return true;
    const dt = dayDate(dayNum, seasonNo);
    const mo = dt.getMonth();
    if (mo === 7) return true;
    if (mo === 8 && dt.getDate() <= 2) return true;
    if (mo === 0) return true;
    return false;
  }

  function windowHint() {
    const dt = dayDate(dayNum, seasonNo);
    const mo = dt.getMonth();
    return mo >= 8 && mo <= 11 ? 'otvorí sa v januári' : 'otvorí sa po skončení sezóny';
  }

  function windowText() {
    return isWindowOpen() ? 'OTVORENÉ' : 'ZATVORENÉ (' + windowHint() + ')';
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

  function getRoles() {
    try {
      const forms = (typeof FORMATIONS !== 'undefined' && FORMATIONS) || {};
      const f = (typeof state !== 'undefined' && state) ? state.formation : null;
      return (forms[f] || forms['4-3-3'] || DEFAULT_ROLES).slice(0, 11);
    } catch (e) {
      return DEFAULT_ROLES.slice();
    }
  }

  function fitPenalty(player, role) {
    if (!player) return 0;
    if (fitHook) {
      try {
        const hv = fitHook(player, role);
        if (Number.isFinite(hv)) return hv;
      } catch (e) {}
    }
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

  function invalidateCaches() {
    rosterCache = { time: 0, pool: null, len: -1, map: null };
  }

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

  function findPlayer(id) {
    const sid = String(id);
    const pool = getPlayersPool();
    for (let i = 0; i < pool.length; i++) if (String(pool[i].id) === sid) return pool[i];
    return null;
  }

  // ---------- ÚNAVA, ZRANENIA, TRESTY ----------

  function getFatigue(id) {
    if (fatigueMap[id] === undefined) fatigueMap[id] = 6;
    return fatigueMap[id];
  }

  function setFatigue(id, val) {
    fatigueMap[id] = clamp(Number(Number(val).toFixed(1)), 0, 100);
  }

  function isInjured(id) { return num(injuredMap[id]) > 0; }
  function isBanned(id) { return num(banMap[id]) > 0; }
  function isUnavailable(id) { return isInjured(id) || isBanned(id); }

  function unavailableReason(id) {
    if (isInjured(id)) return 'ZRANENÝ';
    if (isBanned(id)) return 'TREST';
    return '';
  }

  // Zostávajúce zápasy bez „+1“, ktoré sa používa počas zápasu
  function leftInjured(id) { return Math.max(0, num(injuredMap[id])); }
  function leftBan(id) { return Math.max(0, num(banMap[id])); }

  function bestEffOvr(p, isMine) {
    const base = num(p.ovr);
    if (!isMine) return base;
    const form = clamp(num(p.form) || 75, 40, 99);
    return base + clamp(form - 75, -20, 20) * 0.04;
  }

  // ---------- ZMLUVY A PLATY ----------

  function wageFor(p) {
    const o = Math.max(45, num(p.ovr));
    const w = 600 * (o - 45) * (o - 45);
    return Math.max(60000, Math.round(w / 5000) * 5000);
  }

  function ensureContract(p) {
    if (!p) return null;
    let c = contractMap[p.id];
    if (!c || !Number.isFinite(c.end) || !Number.isFinite(c.wage)) {
      const extra = [0, 1, 1, 2, 2, 3][hashId(p.id) % 6];
      c = { end: seasonNo + extra, wage: wageFor(p) };
      contractMap[p.id] = c;
    }
    return c;
  }

  function myRoster() {
    return getClubRoster(getCurrentClub()).filter(function (p) { return p && p.club === getCurrentClub(); });
  }

  function ensureAllContracts() {
    myRoster().forEach(ensureContract);
  }

  function wageBill() {
    return myRoster().reduce(function (s, p) { return s + ensureContract(p).wage; }, 0);
  }

  function renewCost(p, years) {
    const w = wageFor(p);
    return Math.round((w * 0.35 * years) / 5000) * 5000;
  }

  function renewWage(p) {
    const age = num(p.age);
    const bump = age && age <= 24 ? 1.15 : 1.05; // mladí žiadajú viac
    return Math.round((wageFor(p) * bump) / 5000) * 5000;
  }

  function contractLabel(c) {
    return c ? 'do ' + seasonLabel(c.end) : '—';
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
    const avail = roster.filter(function (p) { return !isUnavailable(p.id); });
    const src = avail.length >= 11 ? avail : roster;
    return src.slice().sort(function (a, b) { return num(b.ovr) - num(a.ovr); }).slice(0, 11);
  }

  function getXI(club) {
    const roster = getClubRoster(club);
    if (club === getCurrentClub()) {
      let xi = getLineupSlots(club).filter(Boolean);
      if (m && !m.logged && !m.bye && (m.home === club || m.away === club) && m.sec > 0) {
        xi = xi.filter(function (p) { return !m.sentOff[p.id]; });
      }
      if (xi.length) return xi;
    }
    return topEleven(roster);
  }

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
      if (cur && !isUnavailable(cur.id)) continue;
      if (cur) used.delete(String(cur.id));
      const role = roles[i] || 'CM';
      const cand = roster
        .filter(function (p) { return !used.has(String(p.id)) && !isUnavailable(p.id); })
        .sort(function (a, b) { return slotScore(b, role) - slotScore(a, role); })[0];
      if (!cand) { if (cur) used.add(String(cur.id)); continue; }
      state.lineup[i] = cand.id;
      used.add(String(cand.id));
      changes.push({ outName: cur ? cur.name : 'voľné miesto', inName: cand.name, reason: cur ? unavailableReason(cur.id) : '' });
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
    const mine = clubName === getCurrentClub();
    let base = estimateClubBaseStr(clubName, getCurrentLeague());
    if (roster.length >= 6) {
      let xi = getXI(clubName).filter(function (p) { return num(p.ovr) > 0; });
      if (xi.length < 6) xi = topEleven(roster);
      const avg = xi.reduce(function (s, p) { return s + bestEffOvr(p, mine); }, 0) / xi.length;
      base = Number(((base * 0.45) + (avg * 0.55)).toFixed(1));
    }
    const bonus = Number(teamBonus[clubName] || 0);
    const fatPen = getFatiguePenalty(clubName);
    const posPen = getPositionPenalty(clubName);
    let redPen = 0;
    if (m && !m.logged && !m.bye && m.sec > 0) {
      if (clubName === m.home) redPen = 3.5 * m.reds.home;
      else if (clubName === m.away) redPen = 3.5 * m.reds.away;
    }
    const extMod = mine ? extSum('strengthMod', clubName) : 0;
    return Number(clamp(base + bonus + extMod - fatPen - posPen - redPen, 52, 93).toFixed(1));
  }

  // ---------- LIGA, KLUBY, ROZPIS ----------

  function clubLeagueMap() {
    const pool = getPlayersPool();
    if (clubLeagueCache && clubLeagueCache.pool === pool) return clubLeagueCache.map;
    const counts = new Map();
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      if (!p || !p.league) continue;
      const club = p.origClub || p.club;
      if (!club || club === FREE_CLUB) continue;
      let byLeague = counts.get(club);
      if (!byLeague) { byLeague = {}; counts.set(club, byLeague); }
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
    if (pool.length) clubLeagueCache = { pool: pool, map: map };
    return map;
  }

  function getLeagueClubsList(leagueName, myClub) {
    const map = clubLeagueMap();
    const list = [];
    map.forEach(function (lg, club) {
      if (club !== FREE_CLUB && (!leagueName || lg === leagueName)) list.push(club);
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
      extra.forEach(function (c) { if (!list.includes(c)) list.push(c); });
    }
    return list;
  }

  function newRow(c) {
    return { club: c, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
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
      schedule = buildSchedule(shuffle(clubs));
      if (roundIdx > schedule.length) roundIdx = 0;
    }

    clubs.forEach(function (c) {
      if (teamBonus[c] === undefined) teamBonus[c] = Number(((Math.random() - 0.5) * 1.4).toFixed(1));
      if (!Array.isArray(teamForm[c])) teamForm[c] = [];
    });
  }

  function findRow(club) {
    return leagueStandings.find(function (r) { return r.club === club; });
  }

  function sortedTable() {
    return leagueStandings.slice().sort(function (a, b) {
      return (b.pts - a.pts) || ((b.gf - b.ga) - (a.gf - a.ga)) || (b.gf - a.gf) || a.club.localeCompare(b.club);
    });
  }

  function pushForm(club, res) {
    if (!Array.isArray(teamForm[club])) teamForm[club] = [];
    teamForm[club].push(res);
    if (teamForm[club].length > 5) teamForm[club].shift();
  }

  function leaguePlayers() {
    const clubs = new Set(leagueStandings.map(function (r) { return r.club; }));
    return getPlayersPool().filter(function (p) { return p && clubs.has(p.club); });
  }

  function goalLabel(g) {
    return g === 'title' ? 'Titul (1. miesto)' : g === 'europe' ? 'Pohárové priečky (Top 4)' : 'Horná polovica tabuľky';
  }

  function goalOk(goal, pos, total) {
    if (goal === 'title') return pos === 1;
    if (goal === 'europe') return pos > 0 && pos <= Math.min(4, total);
    return pos > 0 && pos <= Math.ceil(total / 2);
  }

  function goalReward(goal) {
    return goal === 'title' ? 12000000 : goal === 'europe' ? 6000000 : 3000000;
  }

  // ---------- POHÁR ----------

  function cupRoundName(k) {
    if (!cup) return '';
    const slots = cup.size / Math.pow(2, k);
    if (slots === 2) return 'Finále';
    if (slots === 4) return 'Semifinále';
    if (slots === 8) return 'Štvrťfinále';
    if (slots === 16) return 'Osemfinále';
    return (k + 1) + '. kolo';
  }

  function makeRound(playing, byes) {
    const ties = [];
    for (let i = 0; i + 1 < playing.length; i += 2) {
      ties.push({ a: playing[i], b: playing[i + 1], hg: null, ag: null, pen: null, w: '' });
    }
    return { ties: ties, byes: byes || [] };
  }

  function buildCup() {
    let clubs = leagueStandings.map(function (r) { return r.club; });
    try { const extC = runExt('cupClubs')[0]; if (Array.isArray(extC) && extC.length >= 8) { clubs = extC.slice(); if (clubs.indexOf(getCurrentClub()) < 0) clubs.push(getCurrentClub()); } } catch (e) {}
    const n = clubs.length;
    const L = schedule.length;
    const from = roundIdx;
    const span = L - from;
    if (n < 4 || span < 2) { cup = null; return; }
    let size = 4;
    while (size < n) size *= 2;
    const total = Math.round(Math.log(size) / Math.LN2);
    const after = [];
    for (let k = 0; k < total; k++) {
      after.push(clamp(from + Math.floor(span * (k + 1) / (total + 1)), from, L - 1));
    }
    cup = { size: size, total: total, after: after, rounds: [], out: false, exitRound: -1, winner: '', prizeTotal: 0 };
    const seeded = clubs.slice().sort(function (a, b) { return getClubStrength(b) - getClubStrength(a); });
    const byesN = size - n;
    cup.rounds.push(makeRound(shuffle(seeded.slice(byesN)), seeded.slice(0, byesN)));
    cupIdx = 0;
  }

  function cupDone() {
    return !cup || cupIdx >= cup.total;
  }

  function myCupTie(k) {
    if (!cup || !cup.rounds[k]) return null;
    const me = getCurrentClub();
    return cup.rounds[k].ties.find(function (t) { return t.a === me || t.b === me; }) || null;
  }

  function shootout(a, b) {
    const pa = clamp(0.5 + (getClubStrength(a) - getClubStrength(b)) * 0.008, 0.35, 0.65);
    const aWins = Math.random() < pa;
    const ws = 3 + Math.floor(Math.random() * 3);
    const ls = Math.max(0, ws - 1 - Math.floor(Math.random() * 2));
    return aWins ? { a: ws, b: ls, w: a } : { a: ls, b: ws, w: b };
  }

  function decideTie(tie, hg, ag) {
    tie.hg = hg;
    tie.ag = ag;
    tie.pen = null;
    if (hg > ag) tie.w = tie.a;
    else if (ag > hg) tie.w = tie.b;
    else {
      const s = shootout(tie.a, tie.b);
      tie.pen = s;
      tie.w = s.w;
    }
  }

  function cupPrize(k) {
    return 400000 * (k + 1);
  }

  // Dokončí kolo pohára: víťazi postupujú, žrebuje sa ďalšie kolo
  function completeCupRound(k) {
    const round = cup.rounds[k];
    const me = getCurrentClub();
    const winners = round.ties.map(function (t) { return t.w; }).concat(round.byes);
    const tie = round.ties.find(function (t) { return t.a === me || t.b === me; });
    if (tie && !cup.out) {
      if (tie.w === me) {
        const prize = cupPrize(k);
        const paid = changeBudget(prize);
        fin.prizes += paid;
        cup.prizeTotal += paid;
        addNews('cup', 'Pohár – ' + cupRoundName(k) + ': postupuješ ďalej! Prémia ' + money(prize) + '.');
      } else {
        cup.out = true;
        cup.exitRound = k;
        addNews('cup', 'Pohár – ' + cupRoundName(k) + ': vypadol si (' + tie.a + ' ' + tie.hg + ':' + tie.ag + ' ' + tie.b +
          (tie.pen ? ', na pen. ' + tie.pen.a + ':' + tie.pen.b : '') + ').');
      }
    }
    if (k === cup.total - 1) {
      cup.winner = winners[0] || '';
      if (cup.winner === me) {
        const bonus = 3000000;
        const paid = changeBudget(bonus);
        fin.prizes += paid;
        cup.prizeTotal += paid;
        addNews('cup', 'VÍŤAZ POHÁRA! ' + me + ' získal trofej. Bonus ' + money(bonus) + '.');
      } else if (cup.winner) {
        addNews('cup', 'Pohár vyhral ' + cup.winner + '.');
      }
    } else {
      cup.rounds.push(makeRound(shuffle(winners), []));
    }
    cupIdx = k + 1;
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

  function nextEvent() {
    if (cup && cupIdx < cup.total && roundIdx >= cup.after[cupIdx]) return { t: 'cup', k: cupIdx };
    if (roundIdx < schedule.length) return { t: 'league', k: roundIdx };
    if (cup && cupIdx < cup.total) return { t: 'cup', k: cupIdx };
    return null;
  }

  function currentLeagueFixture() {
    const myClub = getCurrentClub();
    const round = schedule[roundIdx] || [];
    return round.find(function (f) { return f[0] === myClub || f[1] === myClub; }) || null;
  }

  function refreshParentUi() {
    try {
      if (typeof state !== 'undefined' && state && typeof renderAll === 'function') renderAll();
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
      pushForm(home, 'W'); pushForm(away, 'L'); updateBonus(home, away);
    } else if (hg < ag) {
      if (aRow) { aRow.w += 1; aRow.pts += 3; }
      if (hRow) { hRow.l += 1; }
      pushForm(away, 'W'); pushForm(home, 'L'); updateBonus(away, home);
    } else {
      if (hRow) { hRow.d += 1; hRow.pts += 1; }
      if (aRow) { aRow.d += 1; aRow.pts += 1; }
      pushForm(home, 'D'); pushForm(away, 'D');
    }
  }

  function poisson(lambda) {
    const L = Math.exp(-lambda);
    let k = 0;
    let p = 1;
    do { k++; p *= Math.random(); } while (p > L && k < 10);
    return k - 1;
  }

  // Výber hráča z jedenástky klubu (nevylúčeného v aktuálnom zápase)
  function pickFromXI(clubName, mode, excludeId) {
    const list = getXI(clubName).filter(function (p) {
      return String(p.id) !== String(excludeId) && !(m && m.sentOff && m.sentOff[p.id]);
    });
    if (!list.length) return null;
    const weights = list.map(function (p) {
      const pos = normPos(p.pos);
      if (mode === 'attack') {
        if (['ST', 'LW', 'RW'].includes(pos)) return 3;
        if (['CAM', 'LM', 'RM', 'CM'].includes(pos)) return 1.5;
        if (pos === 'GK') return 0;
        return 0.3;
      }
      if (mode === 'foul') {
        const g = posGroup(pos);
        return g === 'GK' ? 0.2 : g === 'DEF' ? 1.4 : g === 'MID' ? 1.2 : 0.7;
      }
      return pos === 'GK' ? 0.2 : 1;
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
    let scorer = pickFromXI(club, 'attack', null);
    let assister = Math.random() < 0.72 ? pickFromXI(club, 'attack', scorer ? scorer.id : null) : null;
    let kind = '';
    const mine = club === getCurrentClub() && m && !m.logged && !m.bye && m.sec > 0;
    if (mine && exts.length) {
      const sp = runExt('setPiece', club)[0];
      if (sp && sp.scorer && !(m.sentOff && m.sentOff[sp.scorer.id])) {
        scorer = sp.scorer;
        assister = sp.assister && !(m.sentOff && m.sentOff[sp.assister.id]) ? sp.assister : null;
        kind = sp.kind || '';
      }
    }
    if (scorer) {
      scorer.goals = num(scorer.goals) + 1;
      if (mine) m.pg[scorer.id] = (m.pg[scorer.id] || 0) + 1;
    }
    if (assister) {
      assistsMap[assister.id] = (assistsMap[assister.id] || 0) + 1;
      assister.assists = num(assister.assists) + 1;
      if (mine) m.pa[assister.id] = (m.pa[assister.id] || 0) + 1;
    }
    return { scorer: scorer, assister: assister, kind: kind };
  }

  function countAppearances(club) {
    getXI(club).forEach(function (p) {
      p.appearances = num(p.appearances) + 1;
      p.apps = num(p.apps) + 1;
    });
  }

  function giveBan(id, games, bucket) {
    if (bucket) {
      bucket[id] = Math.max(num(bucket[id]), games);
    } else {
      banMap[id] = Math.max(num(banMap[id]), games + 1);
    }
  }

  function injuryGames() {
    let g = Math.random() < 0.2 ? 4 + Math.floor(Math.random() * 5) : 1 + Math.floor(Math.random() * 3);
    if (Math.random() < 0.07) g = 10 + Math.floor(Math.random() * 16);
    return Math.max(1, Math.round(g * extProduct('injuryScale')));
  }

  // Karty a zranenia v zápasoch, ktoré hráč nevidí (ostatné kluby)
  function aiMatchExtras(club) {
    const xi = topEleven(getClubRoster(club));
    if (!xi.length) return;
    const yel = poisson(1.5);
    for (let i = 0; i < yel; i++) {
      const p = xi[Math.floor(Math.random() * xi.length)];
      if (!p || normPos(p.pos) === 'GK') continue;
      yellowMap[p.id] = num(yellowMap[p.id]) + 1;
      if (yellowMap[p.id] % CARD_BAN_YELLOWS === 0) giveBan(p.id, 1);
    }
    if (Math.random() < 0.05) {
      const p = xi[Math.floor(Math.random() * xi.length)];
      if (p) {
        redMap[p.id] = num(redMap[p.id]) + 1;
        giveBan(p.id, Math.random() < 0.7 ? 1 : 2);
      }
    }
    if (Math.random() < 0.12) {
      const p = xi[Math.floor(Math.random() * xi.length)];
      if (p && !isInjured(p.id)) injuredMap[p.id] = injuryGames() + 1;
    }
  }

  // Odohrá zápas medzi dvoma cudzími klubmi (bez zápisu do tabuľky)
  function playOther(home, away) {
    const diff = getClubStrength(home) - getClubStrength(away) + 1.0;
    const lh = clamp(1.4 * Math.exp(0.05 * diff), 0.2, 3.5);
    const la = clamp(1.1 * Math.exp(-0.05 * diff), 0.2, 3.5);
    const hg = poisson(lh);
    const ag = poisson(la);
    for (let i = 0; i < hg; i++) countGoal(home);
    for (let i = 0; i < ag; i++) countGoal(away);
    countAppearances(home);
    countAppearances(away);
    aiMatchExtras(home);
    aiMatchExtras(away);
    return { hg: hg, ag: ag };
  }

  function simulateOther(home, away) {
    const r = playOther(home, away);
    recordResult(home, away, r.hg, r.ag);
    return { home: home, away: away, hg: r.hg, ag: r.ag, mine: false };
  }

  function tickInjuries() {
    Object.keys(injuredMap).forEach(function (pid) {
      const left = num(injuredMap[pid]) - 1;
      if (left > 0) injuredMap[pid] = left;
      else delete injuredMap[pid];
    });
    Object.keys(banMap).forEach(function (pid) {
      const left = num(banMap[pid]) - 1;
      if (left > 0) banMap[pid] = left;
      else delete banMap[pid];
    });
  }

  function topScorerText() {
    let best = null;
    leaguePlayers().forEach(function (p) {
      if (num(p.goals) > 0 && (!best || num(p.goals) > num(best.goals))) best = p;
    });
    return best ? best.name + ' (' + best.club + ', ' + num(best.goals) + ' gólov)' : 'nikto';
  }

  // ---------- DOKONČENIE UDALOSTI (kolo ligy / pohára) ----------

  function weeksInSeason() {
    return Math.max(1, schedule.length + (cup ? cup.total : 0));
  }

  function finishEvent(kind, gateIncome) {
    tickInjuries();

    // platy za tento týždeň
    const weekly = Math.round(wageBill() / weeksInSeason());
    const paid = -changeBudget(-weekly);
    fin.wages += paid;
    if (paid < weekly) addNews('finance', 'Nemáš dosť peňazí na platy! Doplatok ' + money(weekly - paid) + ' nebol uhradený.');

    let gate = gateIncome;
    if (gate > 0) gate = Math.max(0, gate + extSum('gateAdj', kind, gate));
    runExt('weekly', { kind: kind, gate: gate, home: gateIncome > 0 });
    if (gate > 0) {
      const got = changeBudget(gate);
      fin.income += got;
    }

    state.round = (seasonNo - 1) * 100 + roundIdx + cupIdx;
    if (roundIdx >= schedule.length && cupDone() && !seasonEndPending) prepareSeasonEnd();
    invalidateCaches();
    try { if (typeof window.u2GenerateOffers === 'function') window.u2GenerateOffers(); } catch (e) {}
    scheduleAutoSave();
    refreshParentUi();
  }

  // Cudzie kolo pohára, v ktorom tvoj klub nehrá (vypadol si alebo mal voľný žreb)
  function simulateCupRoundSilently(k) {
    const round = cup.rounds[k];
    round.ties.forEach(function (t) {
      if (t.w) return;
      const r = playOther(t.a, t.b);
      decideTie(t, r.hg, r.ag);
    });
    lastCupResults = round.ties.map(function (t) { return { tie: t, round: k }; });
    completeCupRound(k);
    fireRound('cup', [], { cupRound: k, name: cupRoundName(k), ties: round.ties.map(function (t) { return { a: t.a, b: t.b, hg: t.hg, ag: t.ag, w: t.w, pen: t.pen || null }; }) });
    finishEvent('cup', 0);
  }

  let inSetup = false;

  function setupNextMatch() {
    if (inSetup) return;
    inSetup = true;
    try {
      setupNextMatchInner();
    } finally {
      inSetup = false;
    }
  }

  function setupNextMatchInner() {
    stopTimer();
    ensureStandings();
    if (!cup && roundIdx < schedule.length && cupIdx === 0 && !cupBuiltThisSeason) {
      buildCup();
      cupBuiltThisSeason = true;
    }
    const myClub = getCurrentClub();
    ensureLineupIds(myClub);
    ensureAllContracts();
    subsUsed = 0;

    // kolá pohára, v ktorých tvoj klub nehrá, sa odohrajú „na pozadí"
    let guard = 0;
    let ev = nextEvent();
    while (ev && ev.t === 'cup' && !myCupTie(ev.k) && guard++ < 12) {
      simulateCupRoundSilently(ev.k);
      ev = nextEvent();
    }

    const changes = fixLineup(myClub);
    if (changes.length) {
      lineupNote = 'Zostava upravená: ' + changes.map(function (c) {
        return c.inName + ' za ' + c.outName + (c.reason ? ' (' + c.reason.toLowerCase() + ')' : '');
      }).join(', ') + '.';
      refreshParentUi();
    }

    m = blankMatch();
    if (!ev) {
      if (!seasonEndPending) prepareSeasonEnd();
      m.home = myClub;
      m.bye = true;
      m.logged = true;
      m.events = ['Sezóna sa skončila.'];
      return;
    }

    if (ev.t === 'cup') {
      const tie = myCupTie(ev.k);
      m.kind = 'cup';
      m.cupRound = ev.k;
      m.home = tie.a;
      m.away = tie.b;
      m.homeStr = getClubStrength(m.home);
      m.awayStr = getClubStrength(m.away);
      m.events = ['Pohár – ' + cupRoundName(ev.k) + ': ' + m.home + ' vs ' + m.away + ' (pri remíze rozhodnú penalty).'];
    } else {
      const fx = currentLeagueFixture();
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
    }
    if (lineupNote) m.events.unshift(lineupNote);
  }

  let cupBuiltThisSeason = false;

  // Po zápase: tresty, štatistiky, hodnotenia, príjem zo vstupeniek
  function finalizeMyMatch() {
    const myClub = getCurrentClub();
    const amHome = m.home === myClub;
    const myGoals = amHome ? m.hg : m.ag;
    const oppGoals = amHome ? m.ag : m.hg;
    const opp = amHome ? m.away : m.home;
    const res = myGoals > oppGoals ? 'W' : myGoals < oppGoals ? 'L' : 'D';

    Object.keys(m.newBans || {}).forEach(function (id) {
      giveBan(id, m.newBans[id]);
      const bp = findPlayer(id);
      if (bp && bp.club === myClub) {
        addNews('discipline', bp.name + ' dostal trest: vynechá ' + m.newBans[id] + ' ' + (m.newBans[id] === 1 ? 'zápas' : 'zápasy') + '.');
      }
    });

    markPlayed();
    const played = Object.keys(m.played || {});
    let best = null;
    played.forEach(function (id) {
      const p = findPlayer(id);
      if (!p) return;
      p.appearances = num(p.appearances) + 1;
      p.apps = num(p.apps) + 1;
      const isGk = normPos(p.pos) === 'GK';
      const g = posGroup(p.pos);
      const cs = oppGoals === 0 && (g === 'GK' || g === 'DEF');
      if (isGk && oppGoals === 0) cleanSheetsMap[p.id] = (cleanSheetsMap[p.id] || 0) + 1;
      let r = 6.5 + (res === 'W' ? 0.5 : res === 'D' ? 0.1 : -0.4) +
        (m.pg[p.id] || 0) * 0.9 + (m.pa[p.id] || 0) * 0.5 + (cs ? 0.5 : 0) -
        (m.sentOff[p.id] ? 1.2 : 0) + (Math.random() - 0.5) * 0.8;
      r = clamp(Number(r.toFixed(1)), 4, 10);
      p.ratingSum = num(p.ratingSum) + r;
      p.avgRating = Number((p.ratingSum / Math.max(1, num(p.apps))).toFixed(2));
      p.form = clamp(Math.round((num(p.form) || 75) + (r - 6.7) * 2.5), 40, 99);
      if (!best || r > best.r) best = { p: p, r: r };
      runExt('onPlayerMatch', p, r, { res: res, sentOff: !!m.sentOff[p.id], goals: m.pg[p.id] || 0, assists: m.pa[p.id] || 0, kind: m.kind });
    });
    countAppearances(opp);
    aiMatchExtras(opp);
    if (best) addNews('match', 'Hráč zápasu: ' + best.p.name + ' (' + best.r.toFixed(1) + ').');
    runExt('onMatchEnd', { res: res, myGoals: myGoals, oppGoals: oppGoals, opp: opp, played: Object.assign({}, m.played || {}), best: best ? { id: best.p.id, r: best.r } : null, kind: m.kind, home: amHome, formation: (typeof state !== 'undefined' && state) ? state.formation : '' });

    return { res: res, gate: amHome ? 450000 + Math.round(getClubStrength(myClub) * 8000) : 0, myGoals: myGoals, oppGoals: oppGoals, opp: opp };
  }

  // Zapíše tvoj zápas a odohrá všetky ostatné zápasy tohto kola
  function applyMatchResult() {
    if (m.logged) return;
    m.logged = true;
    ensureStandings();
    const myClub = getCurrentClub();

    if (m.bye) {
      const fixtures = schedule[roundIdx] || [];
      const results = fixtures.map(function (f) { return simulateOther(f[0], f[1]); });
      lastResults = results;
      lastRoundNo = roundIdx + 1;
      roundIdx += 1;
      addNews('match', 'Kolo ' + lastRoundNo + ': tvoj tím mal voľno.');
      fireRound('league', results, { bye: true });
      finishEvent('league', 0);
      return;
    }

    const info = finalizeMyMatch();
    const label = m.home + ' ' + m.hg + ':' + m.ag + ' ' + m.away;

    if (m.kind === 'cup') {
      const k = m.cupRound;
      const round = cup.rounds[k];
      const tie = round.ties.find(function (t) { return t.a === m.home && t.b === m.away; });
      if (tie) decideTie(tie, m.hg, m.ag);
      if (tie && tie.pen) {
        m.pen = tie.pen;
        addEvent('Penalty: ' + tie.a + ' ' + tie.pen.a + ':' + tie.pen.b + ' ' + tie.b + ' – postupuje ' + tie.w + '.');
      }
      round.ties.forEach(function (t) {
        if (t.w) return;
        const r = playOther(t.a, t.b);
        decideTie(t, r.hg, r.ag);
      });
      lastCupResults = round.ties.map(function (t) { return { tie: t, round: k }; });
      addNews('cup', 'Pohár – ' + cupRoundName(k) + ': ' + label + (tie && tie.pen ? ' (pen. ' + tie.pen.a + ':' + tie.pen.b + ')' : '') + '.');
      completeCupRound(k);
      fireRound('cup', [], { cupRound: k, name: cupRoundName(k), ties: round.ties.map(function (t) { return { a: t.a, b: t.b, hg: t.hg, ag: t.ag, w: t.w, pen: t.pen || null }; }) });
      finishEvent('cup', info.gate);
      return;
    }

    recordResult(m.home, m.away, m.hg, m.ag);
    const results = [{ home: m.home, away: m.away, hg: m.hg, ag: m.ag, mine: true }];
    const fixtures = schedule[roundIdx] || [];
    fixtures.forEach(function (f) {
      if (f[0] === m.home && f[1] === m.away) return;
      results.push(simulateOther(f[0], f[1]));
    });
    lastResults = results;
    lastRoundNo = roundIdx + 1;
    roundIdx += 1;
    addNews('match', 'Liga, ' + lastRoundNo + '. kolo: ' + label + ' (' + (info.res === 'W' ? 'výhra' : info.res === 'D' ? 'remíza' : 'prehra') + ').');
    fireRound('league', results, { mineRes: info.res });
    finishEvent('league', info.gate);
  }

  function effectiveMentality(myClub) {
    if (autoPushLate && m.min >= 70 && !m.bye) {
      const amHome = m.home === myClub;
      const losing = (amHome && m.hg < m.ag) || (!amHome && m.ag < m.hg);
      if (losing) return 'attacking';
    }
    return matchMentality;
  }

  // Zaznamená, kto v zápase nastúpil (základná jedenástka + striedajúci)
  function markPlayed() {
    if (!m.played) m.played = {};
    getLineupSlots(getCurrentClub()).forEach(function (p) {
      if (p) m.played[p.id] = 1;
    });
  }

  function sendOff(club, pl, why) {
    m.sentOff[pl.id] = 1;
    if (club === m.home) m.reds.home += 1; else m.reds.away += 1;
    redMap[pl.id] = (redMap[pl.id] || 0) + 1;
    addEvent(why + ' ' + pl.name + ' (' + club + ') – hrá sa v oslabení.');
  }

  function stepMatch(fast) {
    if (!m.running || m.done) return;
    if (m.sec === 0) markPlayed();
    m.sec += 1;

    const startMin = m.half === 1 ? 0 : 45;
    m.min = Math.min(m.half === 1 ? 45 : 90, Math.max(startMin + 1, startMin + Math.round(Math.min(m.sec, HALF_SEC) / HALF_SEC * 45)));

    const myClub = getCurrentClub();
    const activeMent = effectiveMentality(myClub);
    const oppClubName = m.home === myClub ? m.away : m.home;
    const em = extMods(myClub, oppClubName, m.home === myClub ? m.homeStr : m.awayStr, m.home === myClub ? m.awayStr : m.homeStr);
    const fatMult = (activeMent === 'attacking' ? 1.18 : activeMent === 'defensive' ? 0.88 : 1.0) * em.fat;

    getXI(myClub).forEach(function (p) {
      setFatigue(p.id, getFatigue(p.id) + FAT_PER_SEC * fatMult);
    });

    m.homeStr = getClubStrength(m.home);
    m.awayStr = getClubStrength(m.away);

    const shareShift = (activeMent === 'attacking' ? 0.08 : activeMent === 'defensive' ? -0.07 : 0) + em.shift;
    const goalMult = (activeMent === 'attacking' ? 1.2 : activeMent === 'defensive' ? 0.84 : 1.0) * em.goal;
    const diff = (m.homeStr + 1.0) - m.awayStr;
    const homeGoalShare = clamp(0.5 + diff * 0.035 + (m.home === myClub ? shareShift : -shareShift), 0.15, 0.85);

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
      if (homeGoal) m.hg += 1; else m.ag += 1;
      const g = countGoal(club);
      addEvent(
        'GÓL! ' + (g.scorer ? g.scorer.name : club) + ' (' + club + ')' + (g.kind ? ' [' + g.kind + ']' : '') +
        (g.assister ? ' • Asistencia: ' + g.assister.name : '') +
        ' [' + m.hg + ':' + m.ag + ']'
      );
    } else if (r < (t += 0.022)) {
      const club = Math.random() < homeGoalShare ? m.home : m.away;
      const pl = pickFromXI(club, 'attack', null);
      addEvent('Šanca! ' + (pl ? pl.name : club) + ' pálil na bránu (' + club + ').');
    } else if (r < (t += 0.010)) {
      const club = Math.random() < homeGoalShare ? m.home : m.away;
      const pl = pickFromXI(club, 'attack', null);
      addEvent('ŽRĎ! ' + (pl ? pl.name : club) + ' trafil konštrukciu brány (' + club + ').');
    } else if (r < (t += 0.014)) {
      const defClub = Math.random() < homeGoalShare ? m.away : m.home;
      const gk = getXI(defClub).find(function (p) { return normPos(p.pos) === 'GK' && !m.sentOff[p.id]; }) || pickFromXI(defClub, 'any', null);
      addEvent('Zákrok brankára! ' + (gk ? gk.name : defClub) + ' vytiahol dobrý zákrok (' + defClub + ').');
    } else if (r < (t += 0.016)) {
      const club = Math.random() < homeGoalShare ? m.home : m.away;
      addEvent('Rohový kop pre ' + club + '.');
    } else if (r < (t += 0.014)) {
      const club = Math.random() < 0.5 ? m.home : m.away;
      const pl = pickFromXI(club, 'foul', null);
      if (pl) {
        yellowMap[pl.id] = (yellowMap[pl.id] || 0) + 1;
        m.yel[pl.id] = (m.yel[pl.id] || 0) + 1;
        if (m.yel[pl.id] >= 2) {
          sendOff(club, pl, 'Druhá žltá karta → ČERVENÁ:');
          giveBan(pl.id, 1, m.newBans);
        } else {
          addEvent('Žltá karta: ' + pl.name + ' (' + club + ').' + (yellowMap[pl.id] % CARD_BAN_YELLOWS === 4 ? ' Ďalšia žltá znamená trest!' : ''));
          if (yellowMap[pl.id] % CARD_BAN_YELLOWS === 0) {
            giveBan(pl.id, 1, m.newBans);
            addEvent(pl.name + ' dostal ' + CARD_BAN_YELLOWS + '. žltú v sezóne – vynechá ďalší zápas.');
          }
        }
      } else {
        addEvent('Žltá karta pre ' + club + '.');
      }
    } else if (r < (t += 0.009)) {
      const club = Math.random() < homeGoalShare ? m.home : m.away;
      addEvent('Priamy kop z dobrej pozície (' + club + ').');
    } else if (r < (t += 0.0009)) {
      const club = Math.random() < 0.5 ? m.home : m.away;
      const pl = pickFromXI(club, 'foul', null);
      if (pl) {
        sendOff(club, pl, 'ČERVENÁ KARTA:');
        const roll = Math.random();
        giveBan(pl.id, roll < 0.6 ? 1 : roll < 0.9 ? 2 : 3, m.newBans);
      }
    } else if (r < (t += 0.0008)) {
      const pl = pickFromXI(myClub, 'any', null);
      if (pl && !isInjured(pl.id)) {
        const games = injuryGames();
        injuredMap[pl.id] = games + 1;
        addEvent('Zranenie! ' + pl.name + ' (' + myClub + ') vynechá ' + games + ' ' + (games === 1 ? 'zápas' : games < 5 ? 'zápasy' : 'zápasov') + '.');
        addNews('injury', pl.name + ' sa zranil, vynechá ' + games + ' ' + (games === 1 ? 'zápas' : games < 5 ? 'zápasy' : 'zápasov') + '.');
        fixLineup(myClub).forEach(function (c) {
          addEvent('Náhrada za zraneného: ' + c.inName + ' za ' + c.outName + '.');
        });
        markPlayed();
        refreshParentUi();
      }
    } else if (r < (t += 0.0012)) {
      awardPenalty(homeGoalShare);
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
        applyMatchResult();
      }
    }
  }

  // Pokutový kop počas zápasu (exekútora určuje upgrade6.js, inak najlepší strelec z jedenástky)
  function awardPenalty(homeGoalShare) {
    const club = Math.random() < homeGoalShare ? m.home : m.away;
    let taker = null;
    if (club === getCurrentClub()) {
      const t = runExt('penaltyTaker', club)[0];
      if (t && !(m.sentOff && m.sentOff[t.id])) taker = t;
    }
    if (!taker) taker = pickFromXI(club, 'attack', null);
    if (!taker) return;
    const chance = clamp(0.74 + (num(taker.ovr) - 72) * 0.004, 0.55, 0.9);
    addEvent('PENALTA pre ' + club + '! K lopte ide ' + taker.name + '.');
    if (Math.random() < chance) {
      if (club === m.home) m.hg += 1; else m.ag += 1;
      taker.goals = num(taker.goals) + 1;
      if (club === getCurrentClub() && m.pg) m.pg[taker.id] = (m.pg[taker.id] || 0) + 1;
      addEvent('GÓL z pokutového kopu! ' + taker.name + ' (' + club + ') [' + m.hg + ':' + m.ag + ']');
    } else {
      addEvent('Penalta nepremenená! ' + taker.name + ' zlyhal (' + club + ').');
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

  // ---------- KONIEC SEZÓNY, NOVÁ SEZÓNA ----------

  function cupResultText() {
    if (!cup) return '—';
    const me = getCurrentClub();
    if (cup.winner === me) return 'Víťaz pohára';
    if (cup.out) return cup.exitRound === cup.total - 1 ? 'Finalista' : 'Vypadol: ' + cupRoundName(cup.exitRound);
    return '—';
  }

  function prepareSeasonEnd() {
    if (seasonEndPending) return;
    const sorted = sortedTable();
    const myClub = getCurrentClub();
    const total = sorted.length || 1;
    const pos = sorted.findIndex(function (r) { return r.club === myClub; }) + 1;
    const champ = sorted[0] ? sorted[0].club : '';
    const ok = goalOk(seasonGoal, pos, total);
    const row = findRow(myClub) || newRow(myClub);

    const prize = 6000000 + Math.max(0, total - pos) * 400000;
    fin.prizes += changeBudget(prize);

    let rewardTxt;
    if (ok) {
      const bonus = goalReward(seasonGoal);
      fin.bonuses += changeBudget(bonus);
      boardTrust = clamp(boardTrust + 15, 0, 100);
      rewardTxt = 'Vedenie ti vyplatilo bonus ' + money(bonus) + ' a dôvera vedenia stúpla.';
    } else {
      const fine = Math.max(1000000, Math.round(getBudgetVal() * 0.08));
      const paid = -changeBudget(-fine);
      fin.bonuses -= paid;
      boardTrust = clamp(boardTrust - 15, 0, 100);
      rewardTxt = 'Vedenie ti strhlo pokutu ' + money(paid) + ' a dôvera vedenia klesla.';
    }

    const goalText = ok
      ? 'Cieľ sezóny (' + goalLabel(seasonGoal) + ') splnený! '
      : 'Cieľ sezóny (' + goalLabel(seasonGoal) + ') nesplnený. ';
    seasonNote = 'Sezóna ' + seasonLabel(seasonNo) + ' skončila. Víťaz ligy: ' + champ + '. Tvoj tím skončil na ' + pos + '. mieste. ' +
      goalText + rewardTxt + ' Pohár: ' + cupResultText() + '. Najlepší strelec: ' + topScorerText() +
      '. Teraz je letné prestupové okno – vybavíš zmluvy a prestupy. Nová sezóna začne po kliknutí na „Ďalší deň".';
    seasonEndPending = true;
    const extSeason = runExt('onSeasonEnd', { pos: pos, total: total, ok: ok, champ: champ, row: row });
    if (extSeason.length) seasonNote += ' ' + extSeason.join(' ');
    dayNote = seasonNote;

    history.unshift({
      season: seasonNo, label: seasonLabel(seasonNo), pos: pos, total: total, pts: row.pts,
      w: row.w, d: row.d, l: row.l, gf: row.gf, ga: row.ga,
      champion: champ, goal: seasonGoal, ok: ok, cup: cupResultText(),
      topScorer: topScorerText(), wages: fin.wages, income: fin.income, prizes: fin.prizes, bonuses: fin.bonuses,
      budget: getBudgetVal()
    });
    addNews('board', 'Sezóna ' + seasonLabel(seasonNo) + ' skončila: ' + pos + '. miesto, ' + row.pts + ' b. ' + rewardTxt);
    if (boardTrust < 25) addNews('board', 'POZOR: dôvera vedenia je nízka (' + boardTrust + '%). Ďalší nesplnený cieľ môže stáť peniaze.');
    scheduleAutoSave();
  }

  function processExpiringContracts() {
    const roster = myRoster();
    roster.forEach(ensureContract);
    const expiring = roster.filter(function (p) { return contractMap[p.id].end <= seasonNo; })
      .sort(function (a, b) { return num(a.ovr) - num(b.ovr); });
    let count = roster.length;
    let gks = roster.filter(function (p) { return normPos(p.pos) === 'GK'; }).length;
    const released = [];
    const forced = [];
    expiring.forEach(function (p) {
      const isGk = normPos(p.pos) === 'GK';
      if (count - 1 < MIN_SQUAD || (isGk && gks - 1 < 2)) {
        forced.push(p);
        contractMap[p.id] = { end: seasonNo + 1, wage: contractMap[p.id].wage };
        return;
      }
      count -= 1;
      if (isGk) gks -= 1;
      released.push(p);
    });
    released.forEach(function (p) {
      p.club = FREE_CLUB;
      p.transferStatus = 'none';
      delete contractMap[p.id];
      if (typeof state !== 'undefined' && state) {
        if (Array.isArray(state.lineup)) {
          const i = state.lineup.findIndex(function (id) { return String(id) === String(p.id); });
          if (i >= 0) state.lineup[i] = null;
        }
        if (Array.isArray(state.squadOrder)) {
          state.squadOrder = state.squadOrder.filter(function (id) { return String(id) !== String(p.id); });
        }
      }
    });
    if (released.length) {
      addNews('contract', 'Zmluva vypršala a hráči odišli: ' + released.slice(0, 8).map(function (p) { return p.name + ' (' + p.ovr + ')'; }).join(', ') +
        (released.length > 8 ? ' a ďalší (' + (released.length - 8) + ')' : '') + '. Sú medzi voľnými hráčmi.');
    }
    if (forced.length) {
      addNews('contract', 'Káder bol príliš malý, preto sa 1-ročne automaticky predĺžili zmluvy: ' + forced.map(function (p) { return p.name; }).join(', ') + '.');
    }
    return { released: released.length, forced: forced.length };
  }

  function returnLoans() {
    const me = getCurrentClub();
    const back = [];
    getPlayersPool().forEach(function (p) {
      if (p && p.loanedFrom === me && p.loanedTo && p.club !== me) {
        p.club = me;
        delete p.loanedTo;
        delete p.loanedFrom;
        p.transferStatus = 'none';
        ensureContract(p);
        back.push(p);
      }
    });
    if (back.length) addNews('transfer', 'Z hosťovania sa vrátili: ' + back.map(function (p) { return p.name; }).join(', ') + '.');
    return back.length;
  }

  // Kluby s príliš malým kádrom si doplnia hráčov z voľných hráčov
  function refillAiClubs() {
    const me = getCurrentClub();
    const free = getPlayersPool().filter(function (p) { return p && p.club === FREE_CLUB; })
      .sort(function (a, b) { return num(b.ovr) - num(a.ovr); });
    let i = 0;
    leagueStandings.forEach(function (r) {
      if (r.club === me) return;
      let n = getClubRoster(r.club).filter(function (p) { return p.club === r.club; }).length;
      while (n < MIN_SQUAD && i < free.length) {
        free[i].club = r.club;
        i += 1;
        n += 1;
      }
    });
    invalidateCaches();
  }

  function rolloverSeason() {
    const me = getCurrentClub();
    runExt('beforeRollover');
    processExpiringContracts();
    returnLoans();
    refillAiClubs();

    getPlayersPool().forEach(function (p) {
      if (!p) return;
      if (p.club === me || leagueStandings.some(function (r) { return r.club === p.club; })) {
        p.goals = 0; p.assists = 0; p.appearances = 0; p.apps = 0;
        p.ratingSum = 0; p.avgRating = 6.7;
      }
    });

    seasonNo += 1;
    dayNum = 0; // nextDay ho hneď zvýši na 1
    roundIdx = 0;
    cupIdx = 0;
    cup = null;
    cupBuiltThisSeason = false;
    seasonNote = '';
    seasonEndPending = false;
    assistsMap = {};
    yellowMap = {};
    redMap = {};
    cleanSheetsMap = {};
    injuredMap = {};
    fatigueMap = {};
    teamForm = {};
    trainedDay = -1;
    lastResults = [];
    lastCupResults = [];
    lastRoundNo = 0;
    fin = { wages: 0, income: 0, prizes: 0, bonuses: 0, signings: 0 };
    Object.keys(teamBonus).forEach(function (c) { teamBonus[c] = Number((teamBonus[c] * 0.5).toFixed(1)); });

    leagueStandings = [];
    standingsKey = '';
    schedule = [];
    ensureStandings();

    const grant = Math.round((boardTrust - 50) * 60000);
    if (grant !== 0) {
      const got = changeBudget(grant);
      addNews('board', 'Vedenie upravilo rozpočet podľa dôvery (' + boardTrust + '%): ' + (got >= 0 ? '+' : '') + money(got) + '.');
    }
    addNews('info', 'Začala sezóna ' + seasonLabel(seasonNo) + '.');
    invalidateCaches();
    ensureAllContracts();
    runExt('onRollover');
  }

  // ---------- AUTOSAVE (cez upgrade2.js) ----------

  let autoSaveTimer = null;

  function scheduleAutoSave() {
    if (autoSaveTimer) return;
    autoSaveTimer = setTimeout(function () {
      autoSaveTimer = null;
      try {
        if (hasState() && typeof window.u2AutoSave === 'function') window.u2AutoSave();
      } catch (e) {}
    }, 400);
  }

  // ---------- KLUB / KARIÉRA / SNAPSHOT ----------

  let trackedState = null;

  function resetAll() {
    stopTimer();
    dayNum = 1;
    seasonNo = 1;
    roundIdx = 0;
    cupIdx = 0;
    cup = null;
    cupBuiltThisSeason = false;
    seasonNote = '';
    seasonEndPending = false;
    leagueStandings = [];
    standingsKey = '';
    schedule = [];
    lastResults = [];
    lastCupResults = [];
    lastRoundNo = 0;
    teamBonus = {};
    teamForm = {};
    fatigueMap = {};
    injuredMap = {};
    banMap = {};
    assistsMap = {};
    yellowMap = {};
    redMap = {};
    cleanSheetsMap = {};
    contractMap = {};
    news = [];
    history = [];
    fin = { wages: 0, income: 0, prizes: 0, bonuses: 0, signings: 0 };
    boardTrust = 60;
    trainedDay = -1;
    seasonGoal = 'top_half';
    trainingFocus = 'balanced';
    matchMentality = 'balanced';
    autoPushLate = true;
    localLineup = null;
    fallbackRosters = {};
    clubLeagueCache = null;
    rosterCache = { time: 0, pool: null, len: -1, map: null };
    lineupNote = '';
    resetArmed = false;
    subsUsed = 0;
    m = blankMatch();
    runExt('reset');
  }

  function getSnapshot() {
    if (!hasState()) return null;
    if (!syncClub()) return null;
    const stats = {};
    leaguePlayers().forEach(function (p) {
      const g = num(p.goals), a = num(p.assists), ap = num(p.appearances), ps = num(p.apps), rs = num(p.ratingSum);
      if (g || a || ap || ps || rs) stats[p.id] = [g, a, ap, ps, Number(rs.toFixed(1))];
    });
    const ovrs = {};
    myRoster().forEach(function (p) { ovrs[p.id] = p.ovr; });
    return {
      ver: VERSION,
      club: trackedClub,
      dayNum: dayNum,
      seasonNo: seasonNo,
      roundIdx: roundIdx,
      cupIdx: cupIdx,
      cup: cup,
      cupBuilt: cupBuiltThisSeason,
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
      lastCupResults: lastCupResults,
      lastRoundNo: lastRoundNo,
      teamBonus: teamBonus,
      teamForm: teamForm,
      fatigueMap: fatigueMap,
      injuredMap: injuredMap,
      banMap: banMap,
      assistsMap: assistsMap,
      yellowMap: yellowMap,
      redMap: redMap,
      cleanSheetsMap: cleanSheetsMap,
      contractMap: contractMap,
      news: news,
      history: history,
      fin: fin,
      boardTrust: boardTrust,
      trainedDay: trainedDay,
      match: m.logged ? { kind: m.kind, home: m.home, away: m.away, hg: m.hg, ag: m.ag, bye: !!m.bye, pen: m.pen } : null,
      stats: stats,
      ovrs: ovrs,
      ext: collectExt()
    };
  }

  function collectExt() {
    const out = {};
    exts.forEach(function (e) {
      if (e && e.name && typeof e.get === 'function') {
        try { out[e.name] = e.get(); } catch (err) {}
      }
    });
    return out;
  }

  function objOr(v) { return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }
  function arrOr(v) { return Array.isArray(v) ? v : []; }

  // Načíta snapshot (alebo, keď je null, začne ligu odznova). Volá ho upgrade2.js pri načítaní slotu.
  function applySnapshot(d) {
    if (!hasState()) return false;
    resetAll();
    trackedState = state;
    trackedClub = getCurrentClub();

    const valid = d && typeof d === 'object' && d.ver === VERSION && d.club === trackedClub &&
      Array.isArray(d.leagueStandings) && Array.isArray(d.schedule) && d.schedule.length;
    if (!valid) {
      ensureStandings();
      dayNote = d ? 'Save je z inej verzie – liga začína odznova.' : 'Tento save nemá uložený postup ligy – liga začína odznova.';
      setupNextMatch();
      drawBox(true);
      return false;
    }

    dayNum = Math.max(1, num(d.dayNum));
    seasonNo = Math.max(1, num(d.seasonNo));
    roundIdx = Math.max(0, num(d.roundIdx));
    cupIdx = Math.max(0, num(d.cupIdx));
    cup = d.cup && Array.isArray(d.cup.rounds) ? d.cup : null;
    cupBuiltThisSeason = !!d.cupBuilt;
    seasonGoal = ['top_half', 'europe', 'title'].includes(d.seasonGoal) ? d.seasonGoal : 'top_half';
    seasonEndPending = !!d.seasonEndPending;
    seasonNote = d.seasonNote || '';
    trainingFocus = ['attack', 'defense', 'fitness', 'recovery', 'balanced', 'tactics'].includes(d.trainingFocus) ? d.trainingFocus : 'balanced';
    matchMentality = ['defensive', 'balanced', 'attacking'].includes(d.matchMentality) ? d.matchMentality : 'balanced';
    autoPushLate = d.autoPushLate !== undefined ? !!d.autoPushLate : true;
    standingsKey = d.standingsKey || '';
    leagueStandings = d.leagueStandings;
    schedule = d.schedule;
    lastResults = arrOr(d.lastResults);
    lastCupResults = arrOr(d.lastCupResults);
    lastRoundNo = num(d.lastRoundNo);
    teamBonus = objOr(d.teamBonus);
    teamForm = objOr(d.teamForm);
    fatigueMap = objOr(d.fatigueMap);
    injuredMap = objOr(d.injuredMap);
    banMap = objOr(d.banMap);
    assistsMap = objOr(d.assistsMap);
    yellowMap = objOr(d.yellowMap);
    redMap = objOr(d.redMap);
    cleanSheetsMap = objOr(d.cleanSheetsMap);
    contractMap = objOr(d.contractMap);
    news = arrOr(d.news);
    history = arrOr(d.history);
    fin = Object.assign({ wages: 0, income: 0, prizes: 0, bonuses: 0, signings: 0 }, objOr(d.fin));
    boardTrust = clamp(num(d.boardTrust) || 60, 0, 100);
    trainedDay = d.trainedDay !== undefined ? num(d.trainedDay) : -1;

    const byId = new Map(getPlayersPool().map(function (p) { return [String(p.id), p]; }));
    getPlayersPool().forEach(function (p) {
      p.goals = 0; p.assists = 0; p.appearances = 0; p.apps = 0; p.ratingSum = 0;
    });
    Object.keys(d.stats || {}).forEach(function (id) {
      const p = byId.get(id);
      const s = d.stats[id];
      if (p && Array.isArray(s)) {
        p.goals = num(s[0]); p.assists = num(s[1]); p.appearances = num(s[2]); p.apps = num(s[3]);
        p.ratingSum = num(s[4]);
        p.avgRating = p.apps > 0 && p.ratingSum > 0 ? Number((p.ratingSum / p.apps).toFixed(2)) : (p.avgRating || 6.7);
      }
    });
    Object.keys(d.ovrs || {}).forEach(function (id) {
      const p = byId.get(id);
      if (p && Number(d.ovrs[id]) > 0) p.ovr = Number(d.ovrs[id]);
    });

    const extData = objOr(d.ext);
    exts.forEach(function (e) {
      if (e && e.name && typeof e.set === 'function') {
        try { e.set(extData[e.name] === undefined ? null : extData[e.name]); } catch (err) { try { console.error(err); } catch (x) {} }
      }
    });

    if (d.match && d.match.home !== undefined) {
      m = blankMatch();
      m.kind = d.match.kind || 'league';
      m.home = d.match.home;
      m.away = d.match.away;
      m.hg = num(d.match.hg);
      m.ag = num(d.match.ag);
      m.bye = !!d.match.bye;
      m.pen = d.match.pen || null;
      m.done = true;
      m.logged = true;
      m.half = 2;
      m.sec = HALF_SEC;
      m.min = 90;
      m.events = ['Zápas už bol odohraný: ' + m.home + ' ' + m.hg + ':' + m.ag + ' ' + m.away + '.'];
    }
    ensureStandings();
    invalidateCaches();
    if (!m.home) setupNextMatch();
    state.round = (seasonNo - 1) * 100 + roundIdx + cupIdx;
    dayNote = 'Postup načítaný (sezóna ' + seasonLabel(seasonNo) + ', deň ' + dayNum + ').';
    drawBox(true);
    return true;
  }

  function syncClub() {
    if (!hasState()) return false;
    const club = getCurrentClub();
    if (!club) return false;

    if (state !== trackedState || trackedClub !== club) {
      resetAll();
      trackedState = state;
      trackedClub = club;
      ensureStandings();
      dayNote = 'Nová kariéra za tím ' + club + ' (' + getCurrentLeague() + ').';
      setupNextMatch();
      return true;
    }
    ensureStandings();
    if (!m.home && !inSetup) setupNextMatch();
    return true;
  }

  // ---------- TRÉNING ----------

  function trainingDay() {
    if (trainingHandler) {
      try {
        const hn = trainingHandler({ focus: trainingFocus, day: dayNum, season: seasonNo });
        if (typeof hn === 'string') return hn;
      } catch (err) { try { console.error('FM5 trainingHandler', err); } catch (x) {} }
    }
    const myClub = getCurrentClub();
    const roster = getClubRoster(myClub);
    const fatDelta = trainingFocus === 'fitness' ? 2 : trainingFocus === 'recovery' ? -12 : trainingFocus === 'balanced' ? 5 : 6;
    let grown = 0;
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
        p.price = typeof window.estimateValue === 'function' ? (window.estimateValue(p) || p.price) : p.price;
        const c = contractMap[p.id];
        if (c) c.wage = Math.max(c.wage, wageFor(p));
        grown += 1;
      }
    });
    const fLabel = trainingFocus === 'attack' ? 'Útok' : trainingFocus === 'defense' ? 'Defenzíva'
      : trainingFocus === 'fitness' ? 'Kondícia' : trainingFocus === 'recovery' ? 'Regenerácia' : 'Vyvážený';
    if (grown) addNews('info', 'Tréning: rast OVR u ' + grown + ' hráčov.');
    return 'Tréning (' + fLabel + ', únava ' + (fatDelta >= 0 ? '+' : '') + fatDelta + '%)' + (grown ? ' • Rast OVR u ' + grown + ' hráčov!' : '.');
  }

  // ---------- AKCIE Z TLAČIDIEL ----------

  function toast(msg) {
    let el = document.getElementById('u5-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'u5-toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.className = 'u5-toast show';
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.className = 'u5-toast'; }, 4200);
  }

  window.u5ToggleOpen = function () {
    isOpen = !isOpen;
    drawBox(true);
  };

  window.u5GoScreen = function (name) {
    screen = name;
    isOpen = true;
    drawBox(true);
  };

  window.u5SetNewsFilter = function (f) {
    newsFilter = f;
    drawBox(true);
  };

  window.u5SetMentality = function (mode) {
    if (!['defensive', 'balanced', 'attacking'].includes(mode)) return;
    matchMentality = mode;
    const lbl = mode === 'attacking' ? 'Útočná' : mode === 'defensive' ? 'Defenzívna' : 'Vyvážená';
    if (!m.done && !m.bye) addEvent('Mentalita zápasu: ' + lbl + '.');
    scheduleAutoSave();
    drawBox(true);
  };

  window.u5ToggleAutoPush = function () {
    autoPushLate = !autoPushLate;
    if (!m.done && !m.bye) addEvent('Tlak pri prehre od 70. min: ' + (autoPushLate ? 'ZAP' : 'VYP') + '.');
    scheduleAutoSave();
    drawBox(true);
  };

  window.u5SetTrainingFocus = function (focus) {
    if (!['attack', 'defense', 'fitness', 'recovery', 'balanced', 'tactics'].includes(focus)) return;
    trainingFocus = focus;
    scheduleAutoSave();
    drawBox(true);
  };

  window.u5SetSeasonGoal = function (goal) {
    if (!['top_half', 'europe', 'title'].includes(goal)) return;
    if (roundIdx > 0 && !seasonEndPending) {
      dayNote = 'Cieľ vedenia sa dá zmeniť len pred prvým kolom sezóny.';
      drawBox(true);
      return;
    }
    seasonGoal = goal;
    scheduleAutoSave();
    drawBox(true);
  };

  window.u5ResetProgress = function () {
    if (!trackedClub) return;
    if (!resetArmed) {
      resetArmed = true;
      dayNote = 'Naozaj začať ligu odznova (tabuľka, pohár, zmluvy, história)? Klikni na tlačidlo ešte raz.';
      drawBox(true);
      return;
    }
    leaguePlayers().forEach(function (p) {
      p.goals = 0; p.assists = 0; p.appearances = 0; p.apps = 0; p.ratingSum = 0; p.avgRating = 6.7;
    });
    const club = trackedClub;
    resetAll();
    trackedState = state;
    trackedClub = club;
    ensureStandings();
    setupNextMatch();
    dayNote = 'Liga začala odznova.';
    scheduleAutoSave();
    refreshParentUi();
    drawBox(true);
  };

  window.u5NextDay = function () {
    if (!syncClub()) return;
    stopTimer();
    resetArmed = false;

    let simNote = '';
    let rolled = false;
    if (seasonEndPending) {
      rolloverSeason();
      rolled = true;
      simNote = 'Začala sezóna ' + seasonLabel(seasonNo) + '. ';
    }

    if (!rolled && getDayType(dayNum) === 'Zápas' && !m.logged) {
      if (m.bye) {
        applyMatchResult();
        simNote += 'Tvoj tím mal voľno, ostatné zápasy kola sa odohrali. ';
      } else {
        fastFinish();
        simNote += 'Zápas bol automaticky dosimulovaný: ' + m.home + ' ' + m.hg + ':' + m.ag + ' ' + m.away +
          (m.pen ? ' (pen. ' + m.pen.a + ':' + m.pen.b + ')' : '') + '. ';
      }
    }

    dayNum += 1;
    const kind = getDayType(dayNum);
    const myClub = getCurrentClub();
    const dateTxt = fmtDate(dayDate(dayNum, seasonNo));

    if (kind === 'Voľný deň') {
      getClubRoster(myClub).forEach(function (p) { setFatigue(p.id, getFatigue(p.id) - 22); });
      dayNote = simNote + dateTxt + ' • Deň ' + dayNum + ': Voľný deň — oddych (-22% únava).';
      screen = 'hub';
    } else if (kind === 'Tréning') {
      dayNote = simNote + dateTxt + ' • Deň ' + dayNum + ': ' + trainingDay();
      screen = 'hub';
      refreshParentUi();
    } else {
      setupNextMatch();
      if (m.bye) {
        dayNote = simNote + dateTxt + ' • Deň ' + dayNum + ': Zápasový deň — tvoj tím nehrá.';
      } else {
        dayNote = simNote + dateTxt + ' • Deň ' + dayNum + ': ' + (m.kind === 'cup' ? 'Pohár (' + cupRoundName(m.cupRound) + ')' : 'Liga') +
          ' — ' + m.home + ' vs ' + m.away + '.';
      }
      screen = m.bye ? 'hub' : 'match';
    }

    const extDay = runExt('onDay', { kind: kind, dayNum: dayNum, seasonNo: seasonNo, roundIdx: roundIdx });
    if (extDay.length) dayNote += ' ' + extDay.join(' ');
    if (lineupNote) {
      dayNote += ' ' + lineupNote;
      lineupNote = '';
    }
    ensureAllContracts();
    scheduleAutoSave();
    drawBox(true);
  };

  window.u5StartHalf = function (hNum) {
    if (m.done || m.bye || m.running) return;
    if (getDayType(dayNum) !== 'Zápas') {
      dayNote = 'Dnes nie je zápasový deň. Klikni na „Ďalší deň".';
      drawBox(true);
      return;
    }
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

  window.u5QuickSim = function () {
    if (m.done || m.bye || m.running || m.sec > 0) return;
    if (getDayType(dayNum) !== 'Zápas') {
      dayNote = 'Dnes nie je zápasový deň. Klikni na „Ďalší deň".';
      drawBox(true);
      return;
    }
    addEvent('Rýchla simulácia celého zápasu.');
    fastFinish();
    drawBox(true);
  };

  let matchPanelTab = 'events';
  window.u5MatchTab = function (t) { matchPanelTab = t; drawBox(true); };

  window.u5PauseToggle = function () {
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

  window.u5Sub = function (outId, inId) {
    const live = m.sec > 0 && !m.done && !m.bye;
    if (m.done) {
      dayNote = 'Zápas už skončil – striedať sa nedá.';
      drawBox(true);
      return;
    }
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
    if (live && m.sentOff[outP.id]) {
      addEvent(outP.name + ' je vylúčený – nahradiť sa nedá, tím hrá v oslabení.');
      drawBox(true);
      return;
    }
    if (isUnavailable(inP.id)) {
      const msg = inP.name + (isInjured(inP.id) ? ' je zranený' : ' má trest') + ' a nemôže nastúpiť.';
      if (live) addEvent(msg); else dayNote = msg;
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
        markPlayed();
        addEvent('Striedanie (' + subsUsed + '/' + MAX_SUBS + '): ' + inP.name + ' za ' + outP.name + '.');
      } else {
        addEvent('Zmena zostavy: ' + inP.name + ' za ' + outP.name + '.');
      }
      refreshParentUi();
    }
    drawBox(true);
  };

  window.u5QuickSubTired = function () {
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
      if (p && !(m.sentOff && m.sentOff[p.id]) && getFatigue(p.id) > tiredVal) { tiredVal = getFatigue(p.id); tiredIdx = i; }
    });
    if (tiredIdx < 0) return;

    const starters = new Set(slots.filter(Boolean).map(function (p) { return String(p.id); }));
    const role = roles[tiredIdx] || 'CM';
    const best = roster
      .filter(function (p) { return !starters.has(String(p.id)) && !isUnavailable(p.id); })
      .sort(function (a, b) { return slotScore(b, role) - slotScore(a, role); })[0];
    if (!best) return;
    window.u5Sub(slots[tiredIdx].id, best.id);
  };

  // Predĺženie zmluvy
  window.u5Renew = function (playerId, years) {
    const p = findPlayer(playerId);
    if (!p || p.club !== getCurrentClub()) return;
    years = clamp(Math.round(num(years)) || 1, 1, 4);
    const c = ensureContract(p);
    const newEnd = seasonNo + years;
    if (c.end >= newEnd) {
      toast(p.name + ' už má zmluvu ' + contractLabel(c) + '.');
      drawBox(true);
      return;
    }
    const cost = renewCost(p, years);
    if (getBudgetVal() < cost) {
      toast('Na podpisový bonus ' + money(cost) + ' nemáš dosť peňazí.');
      drawBox(true);
      return;
    }
    fin.signings += -changeBudget(-cost);
    contractMap[p.id] = { end: newEnd, wage: Math.max(c.wage, renewWage(p)) };
    addNews('contract', p.name + ' predĺžil zmluvu o ' + years + ' ' + (years === 1 ? 'rok' : years < 5 ? 'roky' : 'rokov') +
      ' (do ' + seasonLabel(newEnd) + '), plat ' + money(contractMap[p.id].wage) + '/rok, bonus ' + money(cost) + '.');
    toast(p.name + ' podpísal do ' + seasonLabel(newEnd) + '.');
    scheduleAutoSave();
    refreshParentUi();
    drawBox(true);
  };

  // Nákup hráča z prestupového trhu (nahrádza funkciu z index.html)
  window.buyPlayer = function (id) {
    if (!hasState()) return;
    syncClub();
    const p = state.players.find(function (x) { return String(x.id) === String(id); });
    if (!p || p.club === state.club) return;
    const free = p.club === FREE_CLUB;
    if (!isWindowOpen()) { toast('Prestupové okno je zatvorené – ' + windowHint() + '.'); return; }
    if (!free && num(p.ovr) >= 90) { toast('Tento hráč nie je na predaj.'); return; }
    if (myRoster().length >= MAX_SQUAD) { toast('Káder je plný (max ' + MAX_SQUAD + ' hráčov). Niekoho najprv predaj.'); return; }
    if (!free) {
      const left = getClubRoster(p.club).filter(function (x) { return x.club === p.club; }).length;
      if (left <= 16) { toast(p.club + ' ti hráča nepredá – má už len ' + left + ' hráčov.'); return; }
    }
    const wage = wageFor(p);
    const cost = free ? Math.round((wage * 0.5) / 5000) * 5000 : num(p.price);
    if (getBudgetVal() < cost) { toast('Nemáš dostatočný rozpočet (' + money(cost) + ').'); return; }

    const oldClub = p.club;
    fin.signings += -changeBudget(-cost);
    p.club = state.club;
    p.transferStatus = 'none';
    contractMap[p.id] = { end: seasonNo + 2, wage: wage };
    invalidateCaches();
    addNews('transfer', p.name + ' (' + p.ovr + ') prišiel z ' + oldClub + ' za ' + money(cost) +
      ', zmluva do ' + seasonLabel(seasonNo + 2) + ', plat ' + money(wage) + '/rok.');
    toast(p.name + ' prestúpil z ' + oldClub + ' do ' + state.club + '.');
    scheduleAutoSave();
    renderAll();
    drawBox(true);
  };

  // Tréning z karty „Tréning" – nastaví zameranie a dá hráčom formu
  window.doTraining = function () {
    if (!hasState()) return;
    syncClub();
    const sel = document.getElementById('training-type');
    const type = sel ? sel.value : 'tactics';
    const map = { attack: 'attack', defence: 'defense', fitness: 'fitness', tactics: 'balanced', recovery: 'recovery' };
    const labels = { attack: 'Útočný tréning', defence: 'Defenzívny tréning', fitness: 'Kondičný tréning', tactics: 'Taktický tréning', recovery: 'Regenerácia' };
    const out = document.getElementById('training-result');
    if (trainedDay === dayNum) {
      if (out) out.textContent = 'Dnes už tréning prebehol. Ďalší môžeš spustiť v nasledujúci deň.';
      return;
    }
    trainedDay = dayNum;
    trainingFocus = map[type] || 'balanced';
    const myClub = getCurrentClub();
    myRoster().forEach(function (p) {
      p.form = Math.min(99, (num(p.form) || 75) + (type === 'recovery' ? 5 : 2));
      setFatigue(p.id, getFatigue(p.id) + (type === 'recovery' ? -6 : type === 'fitness' ? 1 : 3));
    });
    if (type === 'tactics') teamBonus[myClub] = Number(Math.min(3.5, (teamBonus[myClub] || 0) + 0.2).toFixed(1));
    state.trainingCount = num(state.trainingCount) + 1;
    if (out) out.textContent = labels[type] + ' dokončený. Forma hráčov sa zlepšila a zameranie tréningových dní je teraz: ' + labels[type] + '.';
    scheduleAutoSave();
    drawBox(true);
  };


  // ---------- PREHĽAD NAJBLIŽŠÍCH UDALOSTÍ ----------

  function upcomingEvents(limit) {
    const out = [];
    if (seasonEndPending || !schedule.length) return out;
    const me = getCurrentClub();
    let r = roundIdx;
    let c = cupIdx;
    let week = Math.floor((dayNum - 1) / DAY_CYCLE.length);
    if (!(getDayType(dayNum) === 'Zápas' && !m.logged)) week += 1;
    const alive = !!cup && !cup.out;
    let guard = 0;
    while (out.length < limit && guard++ < 90) {
      let t = null;
      if (cup && c < cup.total && r >= cup.after[c]) t = 'cup';
      else if (r < schedule.length) t = 'league';
      else if (cup && c < cup.total) t = 'cup';
      else break;

      if (t === 'cup') {
        if (!alive) { c += 1; continue; }
        const tie = c === cupIdx ? myCupTie(c) : null;
        if (c === cupIdx && !tie) { c += 1; continue; }
        out.push({
          week: week, comp: 'Pohár', name: cupRoundName(c),
          opp: tie ? (tie.a === me ? tie.b : tie.a) : '', venue: tie ? (tie.a === me ? 'D' : 'V') : '',
          maybe: c !== cupIdx
        });
        c += 1;
        week += 1;
      } else {
        const fx = (schedule[r] || []).find(function (f) { return f[0] === me || f[1] === me; });
        out.push({
          week: week, comp: 'Liga', name: (r + 1) + '. kolo',
          opp: fx ? (fx[0] === me ? fx[1] : fx[0]) : '', venue: fx ? (fx[0] === me ? 'D' : 'V') : '',
          maybe: false
        });
        r += 1;
        week += 1;
      }
    }
    return out;
  }

  function getUpcomingOpponents(limit) {
    return upcomingEvents(limit);
  }

  // ---------- VYKRESĽOVANIE ----------

  function formChips(arr) {
    if (!arr || !arr.length) return '<span class="u5-dim">zatiaľ bez zápasov</span>';
    return arr.map(function (r) {
      return '<span class="u5-chip ' + (r === 'W' ? 'w' : r === 'L' ? 'l' : 'd') + '">' + (r === 'W' ? 'V' : r === 'L' ? 'P' : 'R') + '</span>';
    }).join('');
  }

  function resultsHtml() {
    if (!lastResults.length) return '';
    const myClub = getCurrentClub();
    return (
      '<div class="u5-sec"><b>Výsledky ' + lastRoundNo + '. kola:</b>' +
        lastResults.map(function (r) {
          const mine = r.home === myClub || r.away === myClub;
          return '<div class="u5-row' + (mine ? ' mine' : '') + '">' + esc(r.home) + ' <b>' + r.hg + ':' + r.ag + '</b> ' + esc(r.away) + '</div>';
        }).join('') +
      '</div>'
    );
  }

  function statusList() {
    const roster = myRoster();
    const inj = roster.filter(function (p) { return isInjured(p.id); });
    const ban = roster.filter(function (p) { return isBanned(p.id); });
    const parts = [];
    if (inj.length) parts.push('<div>🤕 <b>Zranení:</b> ' + inj.map(function (p) { return esc(p.name) + ' (' + leftInjured(p.id) + ')'; }).join(', ') + '</div>');
    if (ban.length) parts.push('<div>🟥 <b>Tresty:</b> ' + ban.map(function (p) { return esc(p.name) + ' (' + leftBan(p.id) + ')'; }).join(', ') + '</div>');
    return parts.join('');
  }

  function renderHubView() {
    const myClub = getCurrentClub();
    const myLeague = getCurrentLeague();
    const upcoming = upcomingEvents(4);
    const sorted = sortedTable();
    const myRow = findRow(myClub);
    const myPos = sorted.findIndex(function (r) { return r.club === myClub; }) + 1;
    const goalLocked = roundIdx > 0 && !seasonEndPending;
    const expiring = myRoster().filter(function (p) { return ensureContract(p).end <= seasonNo; });
    const dt = dayDate(dayNum, seasonNo);
    const warn = typeof window.u4NextDay === 'function' || typeof window.u3NextDay === 'function'
      ? '<div class="u5-warn">POZOR: v index.html je stále načítaný starší upgrade (upgrade3.js alebo upgrade4.js). Nechaj len upgrade.js, upgrade2.js, upgrade5.js.</div>'
      : '';

    return (
      warn +
      '<div class="u5-card">' +
        '<div class="u5-big">' + esc(myClub) + '</div>' +
        '<div class="u5-dim">' + esc(myLeague) + ' • Sezóna ' + seasonLabel(seasonNo) + ' • ' + fmtDate(dt) + '</div>' +
        '<div class="u5-grid">' +
          '<div><span class="u5-dim">Poradie</span><b>' + (myRow ? myPos + '. (' + myRow.pts + ' b.)' : '—') + '</b></div>' +
          '<div><span class="u5-dim">Rozpočet</span><b>' + esc(money(getBudgetVal())) + '</b></div>' +
          '<div><span class="u5-dim">Dôvera vedenia</span><b>' + boardTrust + '%</b></div>' +
          '<div><span class="u5-dim">Prestupové okno</span><b class="' + (isWindowOpen() ? 'u5-ok' : 'u5-bad') + '">' + esc(windowText()) + '</b></div>' +
        '</div>' +
        '<div class="u5-line"><b>Forma:</b> ' + formChips(teamForm[myClub]) + '</div>' +
      '</div>' +
      (seasonEndPending ? '<div class="u5-warn">Sezóna skončila. Teraz vybav zmluvy (karta Zmluvy) a prestupy, potom klikni na „Ďalší deň".</div>' : '') +
      '<div class="u5-line"><b>Cieľ vedenia:</b> ' +
        '<select onchange="u5SetSeasonGoal(this.value)"' + (goalLocked ? ' disabled' : '') + '>' +
          '<option value="top_half"' + (seasonGoal === 'top_half' ? ' selected' : '') + '>Horná polovica tabuľky</option>' +
          '<option value="europe"' + (seasonGoal === 'europe' ? ' selected' : '') + '>Pohárové priečky (Top 4)</option>' +
          '<option value="title"' + (seasonGoal === 'title' ? ' selected' : '') + '>Titul (1. miesto)</option>' +
        '</select> ' + (goalLocked ? '<span class="u5-dim">(zamknuté do konca sezóny)</span>' : '') +
        '<div class="u5-dim">Splnený cieľ: bonus ' + esc(money(goalReward(seasonGoal))) + ' • nesplnený: pokuta a pokles dôvery.</div>' +
      '</div>' +
      '<div class="u5-line"><b>Zameranie tréningu:</b> ' +
        '<select onchange="u5SetTrainingFocus(this.value)">' +
          '<option value="balanced"' + (trainingFocus === 'balanced' ? ' selected' : '') + '>Vyvážený</option>' +
          '<option value="attack"' + (trainingFocus === 'attack' ? ' selected' : '') + '>Útok (rast útočníkov)</option>' +
          '<option value="defense"' + (trainingFocus === 'defense' ? ' selected' : '') + '>Defenzíva (rast obrancov a GK)</option>' +
          '<option value="fitness"' + (trainingFocus === 'fitness' ? ' selected' : '') + '>Kondícia (menšia únava)</option>' +
          '<option value="recovery"' + (trainingFocus === 'recovery' ? ' selected' : '') + '>Regenerácia (-12% únava)</option>' +
          '<option value="tactics"' + (trainingFocus === 'tactics' ? ' selected' : '') + '>Taktika (zohratosť tímu)</option>' +
        '</select>' +
      '</div>' +
      '<div class="u5-sec"><b>Najbližšie udalosti:</b>' +
        (upcoming.length
          ? upcoming.map(function (u) {
              return '<div class="u5-row">' + esc(fmtDate(weekDate(u.week, seasonNo))) + ' • <b>' + esc(u.comp) + '</b> ' + esc(u.name) +
                (u.opp ? ': ' + esc(u.opp) + ' (' + u.venue + ')' : (u.maybe ? ' <span class="u5-dim">(ak postúpiš)</span>' : '')) + '</div>';
            }).join('')
          : '<div class="u5-dim">Koniec rozpisu sezóny.</div>') +
      '</div>' +
      (statusList() ? '<div class="u5-sec">' + statusList() + '</div>' : '') +
      (expiring.length
        ? '<div class="u5-sec">📄 Končí zmluva (' + seasonLabel(seasonNo) + '): ' + expiring.slice(0, 6).map(function (p) { return esc(p.name); }).join(', ') +
            (expiring.length > 6 ? ' +' + (expiring.length - 6) : '') + ' <button type="button" class="u5-btn" onclick="u5GoScreen(\'contracts\')">Zmluvy</button></div>'
        : '') +
      '<div class="u5-actions">' +
        '<button type="button" class="u5-btn primary" onclick="u5NextDay()">Ďalší deň →</button>' +
        '<button type="button" class="u5-btn" onclick="u5GoScreen(\'match\')">Zápas</button>' +
        '<button type="button" class="u5-btn" onclick="u5GoScreen(\'table\')">Tabuľka</button>' +
        '<button type="button" class="u5-btn warn" onclick="u5ResetProgress()">' + (resetArmed ? 'Potvrdiť: liga odznova' : 'Liga odznova') + '</button>' +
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
      if (p && !m.sentOff[p.id] && getFatigue(p.id) > tiredVal) { tiredVal = getFatigue(p.id); tiredIdx = i; }
    });
    const mostTired = tiredIdx >= 0 ? slots[tiredIdx] : null;
    const isMatchDay = getDayType(dayNum) === 'Zápas';

    if (m.bye) {
      return (
        '<div class="u5-card"><b>' + esc(myClub) + '</b> (' + esc(getCurrentLeague()) + ')</div>' +
        '<div class="u5-sec">' + (seasonEndPending ? 'Sezóna skončila.' : 'V tomto kole tvoj tím nehrá.') + '</div>' +
        '<div class="u5-actions">' +
          '<button type="button" class="u5-btn primary" onclick="u5NextDay()">Ďalší deň →</button>' +
          '<button type="button" class="u5-btn" onclick="u5GoScreen(\'table\')">Ukázať tabuľku</button>' +
        '</div>'
      );
    }

    const limit = HALF_SEC + m.extra;
    const canPlay = isMatchDay && !m.done;
    const h1Btn = (canPlay && m.half === 1 && m.sec === 0 && !m.running)
      ? '<button type="button" class="u5-btn primary" onclick="u5StartHalf(1)">Štart 1. polčas (60s)</button>' : '';
    const h2Btn = (canPlay && m.ht)
      ? '<button type="button" class="u5-btn primary" onclick="u5StartHalf(2)">Štart 2. polčas (60s)</button>' : '';
    const quickBtn = (canPlay && m.half === 1 && m.sec === 0 && !m.running)
      ? '<button type="button" class="u5-btn" onclick="u5QuickSim()">⚡ Rýchla simulácia celého zápasu</button>' : '';
    const pauseBtn = (canPlay && !m.ht && m.sec > 0)
      ? '<button type="button" class="u5-btn" onclick="u5PauseToggle()">' + (m.running ? 'Pauza' : 'Pokračovať') + '</button>' : '';

    const activeMent = effectiveMentality(myClub);
    const mentLbl = activeMent === 'attacking' ? 'Útočná' : activeMent === 'defensive' ? 'Defenzívna' : 'Vyvážená';
    const subsLeft = MAX_SUBS - subsUsed;
    const live = m.sec > 0 && !m.done;
    const comp = m.kind === 'cup' ? 'Pohár – ' + cupRoundName(m.cupRound) : 'Liga • kolo ' + (m.logged ? lastRoundNo : roundIdx + 1) + '/' + schedule.length;

    return (
      '<div class="u5-card">' +
        '<div class="u5-dim">' + esc(comp) + (isMatchDay ? '' : ' • dnes nie je zápasový deň') + '</div>' +
        '<div class="u5-score">' + esc(m.home) + ' <span class="u5-dim">(' + m.homeStr + ')</span> <b>' + m.hg + ' : ' + m.ag + '</b> ' + esc(m.away) + ' <span class="u5-dim">(' + m.awayStr + ')</span></div>' +
        '<div class="u5-dim">Polčas ' + m.half + ' • ' + esc(minLabel()) + '\' • ' + Math.min(limit, m.sec) + '/' + limit + 's • Striedania ' + subsUsed + '/' + MAX_SUBS +
          ((m.reds.home || m.reds.away) ? ' • 🟥 vylúčení: ' + (m.reds.home + m.reds.away) : '') + '</div>' +
        (m.pen ? '<div class="u5-line">Penalty: <b>' + m.pen.a + ':' + m.pen.b + '</b> – postupuje ' + esc(m.pen.w) + '</div>' : '') +
      '</div>' +
      '<div class="u5-line"><b>Mentalita:</b> ' +
        '<button type="button" class="u5-btn' + (matchMentality === 'defensive' ? ' on' : '') + '" onclick="u5SetMentality(\'defensive\')">Defenzívne</button>' +
        '<button type="button" class="u5-btn' + (matchMentality === 'balanced' ? ' on' : '') + '" onclick="u5SetMentality(\'balanced\')">Vyvážené</button>' +
        '<button type="button" class="u5-btn' + (matchMentality === 'attacking' ? ' on' : '') + '" onclick="u5SetMentality(\'attacking\')">Útočné</button>' +
        '<button type="button" class="u5-btn" onclick="u5ToggleAutoPush()">Tlak 70\'+: ' + (autoPushLate ? 'ZAP' : 'VYP') + '</button>' +
        (activeMent !== matchMentality ? ' <span class="u5-bad">Teraz hráš: ' + mentLbl + '</span>' : '') +
      '</div>' +
      '<div class="u5-actions">' +
        h1Btn + quickBtn + h2Btn + pauseBtn +
        '<button type="button" class="u5-btn" onclick="u5NextDay()">Ďalší deň →</button>' +
        '<button type="button" class="u5-btn" onclick="u5GoScreen(\'table\')">Tabuľka</button>' +
      '</div>' +
      (m.done ? resultsHtml() : '') +
      '<div class="u5-mt">' + [['events', 'Udalosti'], ['xi', 'Zostava'], ['subs', 'Striedania']].map(function (t) { return '<button type="button" class="u5-btn' + (matchPanelTab === t[0] ? ' on' : '') + '" onclick="u5MatchTab(\'' + t[0] + '\')">' + t[1] + '</button>'; }).join('') + '</div>' +
      (matchPanelTab === 'subs' ? (
      (mostTired && bench.length && !m.done
        ? '<div class="u5-sec">' +
            '<b>Striedanie' + (live ? ' (zostáva ' + subsLeft + ')' : ' (pred zápasom bez limitu)') + ':</b><br>' +
            '<select id="u5-out">' + slots.map(function (p, i) {
              if (!p) return '';
              return '<option value="' + esc(p.id) + '">' + esc(roles[i] || '') + ': ' + esc(p.name) + ' (' + esc(p.pos) + ', únava ' + Math.round(getFatigue(p.id)) + '%)' + (m.sentOff[p.id] ? ' VYLÚČENÝ' : '') + '</option>';
            }).join('') + '</select>' +
            ' → ' +
            '<select id="u5-in">' + bench.map(function (p) {
              const un = isUnavailable(p.id);
              return '<option value="' + esc(p.id) + '"' + (un ? ' disabled' : '') + '>' + esc(p.name) + ' (' + esc(p.pos) + ', OVR ' + esc(p.ovr) + ', únava ' + Math.round(getFatigue(p.id)) + '%' + (un ? ', ' + unavailableReason(p.id) : '') + ')</option>';
            }).join('') + '</select>' +
            ' <button type="button" class="u5-btn" onclick="u5Sub(document.getElementById(\'u5-out\').value, document.getElementById(\'u5-in\').value)">Vystriedať</button>' +
            ' <button type="button" class="u5-btn" onclick="u5QuickSubTired()">Najunavenejší (' + esc(mostTired.name) + ' ' + Math.round(getFatigue(mostTired.id)) + '%)</button>' +
          '</div>'
        : '')
        || '<div class="u5-sec u5-dim">Teraz nie je možné striedať.</div>') : '') +
      (matchPanelTab === 'xi' ? (
      '<div data-keep="xi" class="u5-scroll" style="max-height:120px;">' +
        '<b>Zostava na ihrisku (' + slots.filter(Boolean).length + '):</b><br>' +
        slots.map(function (p, i) {
          const role = roles[i] || 'CM';
          if (!p) return '<div>• ' + esc(role) + ': voľné miesto</div>';
          const pen = fitPenalty(p, role);
          const oop = pen > 0 ? ' [mimo post, -' + pen + ']' : '';
          const tiredTag = mostTired && String(mostTired.id) === String(p.id) ? ' [NAJUNAVENEJŠÍ]' : '';
          const yc = num(yellowMap[p.id]);
          return '<div>• ' + esc(role) + ': ' + esc(p.name) + ' (' + esc(p.pos) + ', OVR ' + esc(p.ovr) + esc(oop) + ') — únava ' + Math.round(getFatigue(p.id)) + '%' +
            esc(tiredTag) + (yc ? ' 🟨' + yc : '') + (m.sentOff[p.id] ? ' 🟥' : '') + ' | góly: ' + num(p.goals) + '</div>';
        }).join('') +
      '</div>'
      ) : '') +
      (matchPanelTab === 'events' ? (
      '<div data-keep="log" class="u5-scroll" style="max-height:130px;">' +
        '<b>Udalosti zápasu:</b><br>' + m.events.map(function (ev) { return '<div>' + esc(ev) + '</div>'; }).join('') +
      '</div>'
      ) : '')
    );
  }

  function renderTableView() {
    const myClub = getCurrentClub();
    const sorted = sortedTable();
    const total = sorted.length;
    const topScorers = leaguePlayers()
      .filter(function (p) { return num(p.goals) > 0; })
      .sort(function (a, b) { return num(b.goals) - num(a.goals); })
      .slice(0, 8);
    const topAssists = leaguePlayers()
      .filter(function (p) { return num(p.assists) > 0; })
      .sort(function (a, b) { return num(b.assists) - num(a.assists); })
      .slice(0, 5);

    return (
      '<div><b>Tabuľka — ' + esc(getCurrentLeague()) + '</b> • ' + seasonLabel(seasonNo) + ' • odohrané kolá: ' + Math.min(roundIdx, schedule.length) + '/' + schedule.length + '</div>' +
      '<table class="u5-table">' +
        '<tr><th>#</th><th>Tím</th><th>Sila</th><th>Z</th><th>V</th><th>R</th><th>P</th><th>Góly</th><th>B</th></tr>' +
        sorted.map(function (r, i) {
          const mine = r.club === myClub;
          let zone = i === 0 ? 'z1' : i < Math.min(4, total) ? 'z2' : '';
          try { const zz = runExt('tableZones', i, total)[0]; if (zz) zone = String(zz); } catch (e) {}
          return '<tr class="' + zone + (mine ? ' mine' : '') + '">' +
            '<td>' + (i + 1) + '</td><td>' + esc(r.club) + '</td><td>' + getClubStrength(r.club) + '</td>' +
            '<td>' + r.p + '</td><td>' + r.w + '</td><td>' + r.d + '</td><td>' + r.l + '</td>' +
            '<td>' + r.gf + ':' + r.ga + '</td><td><b>' + r.pts + '</b></td></tr>';
        }).join('') +
      '</table>' +
      '<div class="u5-dim">' + (runExt('tableLegend')[0] || 'Zelená: titul / Top 4 • tvoj tím je zvýraznený') + '</div>' +
      resultsHtml() +
      (topScorers.length
        ? '<div class="u5-sec"><b>Najlepší strelci:</b> ' + topScorers.map(function (p) { return esc(p.name) + ' (' + esc(p.club) + ': ' + num(p.goals) + ')'; }).join(', ') + '</div>'
        : '') +
      (topAssists.length
        ? '<div class="u5-sec"><b>Najviac asistencií:</b> ' + topAssists.map(function (p) { return esc(p.name) + ' (' + num(p.assists) + ')'; }).join(', ') + '</div>'
        : '') +
      '<div class="u5-actions">' +
        '<button type="button" class="u5-btn" onclick="u5GoScreen(\'hub\')">Prehľad</button>' +
        '<button type="button" class="u5-btn" onclick="u5GoScreen(\'match\')">Zápas</button>' +
        '<button type="button" class="u5-btn primary" onclick="u5NextDay()">Ďalší deň →</button>' +
      '</div>'
    );
  }

  function renderCupView() {
    const me = getCurrentClub();
    if (!cup) return '<div class="u5-sec">Pohár sa v tejto sezóne nehrá (málo klubov v lige).</div>';
    let html = '<div><b>Pohár — ' + esc(getCurrentLeague()) + '</b> • ' + seasonLabel(seasonNo) + '</div>';
    html += '<div class="u5-dim">Jeden zápas, pri remíze rozhodujú penalty. Najlepšie nasadené kluby môžu mať voľný žreb. Prémia za postup: ' +
      esc(money(cupPrize(0))) + ' a viac podľa kola, víťaz +' + esc(money(3000000)) + '.</div>';
    if (cup.winner) html += '<div class="u5-card">🏆 Víťaz pohára: <b>' + esc(cup.winner) + '</b>' + (cup.winner === me ? ' – to si ty!' : '') + '</div>';
    else if (cup.out) html += '<div class="u5-warn">Tvoj tím z pohára vypadol (' + esc(cupRoundName(cup.exitRound)) + ').</div>';
    else html += '<div class="u5-line">Tvoj tím je stále v hre.</div>';

    cup.rounds.forEach(function (round, k) {
      const current = k === cupIdx && !cup.winner;
      html += '<div class="u5-sec"><b>' + esc(cupRoundName(k)) + '</b>' + (current ? ' <span class="u5-ok">← prebieha</span>' : '') + (k < cup.after.length ? ' <span class="u5-dim">(po ' + cup.after[k] + '. kole ligy)</span>' : '');
      round.ties.forEach(function (t) {
        const mine = t.a === me || t.b === me;
        html += '<div class="u5-row' + (mine ? ' mine' : '') + '">' + esc(t.a) + ' <b>' + (t.hg === null ? '–' : t.hg + ':' + t.ag) + '</b> ' + esc(t.b) +
          (t.pen ? ' <span class="u5-dim">(pen. ' + t.pen.a + ':' + t.pen.b + ')</span>' : '') +
          (t.w ? ' <span class="u5-dim">→ ' + esc(t.w) + '</span>' : '') + '</div>';
      });
      if (round.byes && round.byes.length) {
        html += '<div class="u5-dim">Voľný žreb: ' + round.byes.map(function (c) { return c === me ? '<b>' + esc(c) + '</b>' : esc(c); }).join(', ') + '</div>';
      }
      html += '</div>';
    });
    html += '<div class="u5-actions"><button type="button" class="u5-btn" onclick="u5GoScreen(\'hub\')">Prehľad</button>' +
      '<button type="button" class="u5-btn primary" onclick="u5NextDay()">Ďalší deň →</button></div>';
    return html;
  }

  function renderCalendarView() {
    const upcoming = upcomingEvents(12);
    const dt = dayDate(dayNum, seasonNo);
    let html = '<div class="u5-card"><div class="u5-big">' + fmtDate(dt) + '</div>' +
      '<div class="u5-dim">Deň ' + dayNum + ' • ' + esc(getDayType(dayNum)) + ' • sezóna ' + seasonLabel(seasonNo) + '</div>' +
      '<div class="u5-line">Prestupové okno: <b class="' + (isWindowOpen() ? 'u5-ok' : 'u5-bad') + '">' + esc(windowText()) + '</b></div></div>';
    html += '<div class="u5-sec"><b>Týždenný cyklus:</b> Zápas (sobota) → Tréning → Voľný deň → Tréning.</div>';
    html += '<div class="u5-sec"><b>Plán zápasov:</b>';
    if (!upcoming.length) html += '<div class="u5-dim">' + (seasonEndPending ? 'Sezóna skončila – letná prestávka.' : 'Žiadne ďalšie zápasy.') + '</div>';
    upcoming.forEach(function (u) {
      html += '<div class="u5-row">' + esc(fmtDate(weekDate(u.week, seasonNo))) + ' • <b>' + esc(u.comp) + '</b> ' + esc(u.name) +
        (u.opp ? ' – ' + esc(u.opp) + ' (' + u.venue + ')' : (u.maybe ? ' <span class="u5-dim">(ak postúpiš)</span>' : '')) + '</div>';
    });
    html += '</div>';
    html += '<div class="u5-sec"><b>Okná:</b> leto (8. aug – 2. sep a po skončení sezóny) a január.</div>';
    html += '<div class="u5-actions"><button type="button" class="u5-btn primary" onclick="u5NextDay()">Ďalší deň →</button></div>';
    return html;
  }

  function statusBadge(p) {
    if (isInjured(p.id)) return '<span class="u5-bad">🤕 ' + leftInjured(p.id) + ' z.</span>';
    if (isBanned(p.id)) return '<span class="u5-bad">🟥 ' + leftBan(p.id) + ' z.</span>';
    return '';
  }

  function renderContractsView() {
    const roster = myRoster().slice().sort(function (a, b) {
      return (ensureContract(a).end - ensureContract(b).end) || (num(b.ovr) - num(a.ovr));
    });
    const bill = wageBill();
    let html = '<div class="u5-card"><b>Financie</b>' +
      '<div class="u5-grid">' +
        '<div><span class="u5-dim">Rozpočet</span><b>' + esc(money(getBudgetVal())) + '</b></div>' +
        '<div><span class="u5-dim">Platy / rok</span><b>' + esc(money(bill)) + '</b></div>' +
        '<div><span class="u5-dim">Platy / týždeň</span><b>' + esc(money(Math.round(bill / weeksInSeason()))) + '</b></div>' +
        '<div><span class="u5-dim">Káder</span><b>' + roster.length + ' / ' + MAX_SQUAD + '</b></div>' +
      '</div>' +
      '<div class="u5-dim">Táto sezóna: platy −' + esc(money(fin.wages)) + ' • vstupenky +' + esc(money(fin.income)) + ' • odmeny +' + esc(money(fin.prizes)) +
        ' • bonusy/pokuty ' + esc(money(fin.bonuses)) + ' • podpisy −' + esc(money(fin.signings)) + '</div></div>';
    html += '<div class="u5-dim">Hráč s koncom zmluvy ' + esc(seasonLabel(seasonNo)) + ' po sezóne odíde, ak mu zmluvu nepredĺžiš. Cena predĺženia = podpisový bonus.</div>';
    html += '<table class="u5-table"><tr><th>Hráč</th><th>OVR</th><th>Plat/rok</th><th>Zmluva</th><th>Predĺžiť</th></tr>';
    roster.forEach(function (p) {
      const c = ensureContract(p);
      const exp = c.end <= seasonNo;
      html += '<tr class="' + (exp ? 'exp' : '') + '"><td>' + esc(p.name) + ' <span class="u5-dim">' + esc(p.pos) + (num(p.age) ? ', ' + p.age + ' r.' : '') + '</span> ' + statusBadge(p) + '</td>' +
        '<td>' + esc(p.ovr) + '</td><td>' + esc(money(c.wage)) + '</td><td>' + esc(seasonLabel(c.end)) + '</td><td>' +
        [1, 2, 3].map(function (y) {
          return '<button type="button" class="u5-btn tiny" title="Bonus ' + esc(money(renewCost(p, y))) + '" onclick="u5Renew(\'' + esc(p.id) + '\',' + y + ')">+' + y + 'r</button>';
        }).join('') + '</td></tr>';
    });
    html += '</table>';
    html += '<div class="u5-actions"><button type="button" class="u5-btn" onclick="u5GoScreen(\'hub\')">Prehľad</button></div>';
    return html;
  }

  const NEWS_TYPES = [
    ['all', 'Všetko'], ['match', 'Zápasy'], ['cup', 'Pohár'], ['transfer', 'Prestupy'], ['contract', 'Zmluvy'],
    ['injury', 'Zranenia'], ['discipline', 'Disciplína'], ['finance', 'Financie'], ['board', 'Vedenie'], ['info', 'Ostatné']
  ];

  function renderNewsView() {
    const list = news.filter(function (n) { return newsFilter === 'all' || n.t === newsFilter; });
    return (
      '<div class="u5-line">' + NEWS_TYPES.map(function (f) {
        return '<button type="button" class="u5-btn tiny' + (newsFilter === f[0] ? ' on' : '') + '" onclick="u5SetNewsFilter(\'' + f[0] + '\')">' + f[1] + '</button>';
      }).join('') + '</div>' +
      '<div data-keep="news" class="u5-scroll" style="max-height:44vh;">' +
        (list.length
          ? list.slice(0, 80).map(function (n) {
              return '<div class="u5-row"><span class="u5-dim">' + esc(seasonLabel(n.s)) + ' d.' + n.d + '</span> ' + esc(n.x) + '</div>';
            }).join('')
          : '<div class="u5-dim">Zatiaľ žiadne správy.</div>') +
      '</div>'
    );
  }

  function renderHistoryView() {
    if (!history.length) {
      return '<div class="u5-sec">História sezón sa zaplní po prvej odohranej sezóne.</div>';
    }
    let html = '<table class="u5-table"><tr><th>Sezóna</th><th>Miesto</th><th>Body</th><th>Cieľ</th><th>Pohár</th><th>Šampión</th></tr>';
    history.forEach(function (h) {
      html += '<tr><td>' + esc(h.label) + '</td><td>' + h.pos + '/' + h.total + '</td><td>' + h.pts + '</td>' +
        '<td>' + (h.ok ? '✔' : '✘') + ' ' + esc(goalLabel(h.goal)) + '</td><td>' + esc(h.cup) + '</td><td>' + esc(h.champion) + '</td></tr>';
    });
    html += '</table>';
    html += '<div class="u5-sec">' + history.map(function (h) {
      return '<div class="u5-row"><b>' + esc(h.label) + ':</b> ' + h.w + 'V-' + h.d + 'R-' + h.l + 'P, góly ' + h.gf + ':' + h.ga +
        ' • strelec ligy: ' + esc(h.topScorer) + ' • príjmy ' + esc(money(h.income + h.prizes + h.bonuses)) + ', platy ' + esc(money(h.wages)) +
        ' • rozpočet na konci ' + esc(money(h.budget)) + '</div>';
    }).join('') + '</div>';
    return html;
  }

  // ---------- OKNO A TLAČIDLO ----------

  function ensureStyle() {
    if (document.getElementById('u5-style')) return;
    const st = document.createElement('style');
    st.id = 'u5-style';
    st.textContent = `
      #u5-box{display:none;position:fixed;right:14px;bottom:72px;width:500px;max-width:calc(100vw - 28px);max-height:78vh;overflow:auto;background:#0f1722;color:#e6edf3;border:1px solid #2b3a4f;border-radius:14px;padding:12px;z-index:9999;font-family:system-ui,sans-serif;font-size:13px;box-shadow:0 12px 34px rgba(0,0,0,.55);}
      #u5-icon-btn{display:none;position:fixed;right:14px;bottom:14px;z-index:9999;padding:11px 15px;background:#1b8f55;color:#fff;border:2px solid #fff;border-radius:12px;font-weight:700;font-size:13px;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.4);}
      #u5-box .u5-head{display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;border-bottom:1px solid #2b3a4f;padding-bottom:8px;margin-bottom:8px;}
      #u5-box .u5-nav{display:flex;gap:4px;flex-wrap:wrap;margin-bottom:8px;}
      #u5-box button.u5-btn{background:#1d2a3d;color:#e6edf3;border:1px solid #33455f;border-radius:8px;padding:7px 10px;margin:2px;font-size:12px;cursor:pointer;width:auto;}
      #u5-box button.u5-btn.primary{background:#1b8f55;border-color:#2fb06f;color:#fff;font-weight:700;}
      #u5-box button.u5-btn.on{background:#2a5db0;border-color:#5b8def;}
      #u5-box button.u5-btn.warn{background:#3a2020;border-color:#7a3333;}
      #u5-box button.u5-btn.tiny{padding:3px 7px;font-size:11px;}
      #u5-box button.u5-btn.nav{padding:6px 8px;}
      #u5-box button.u5-btn.nav.on{background:#2a5db0;}
      #u5-box select{background:#162133;color:#e6edf3;border:1px solid #33455f;border-radius:6px;padding:5px;max-width:100%;font-size:12px;}
      #u5-box .u5-card{background:#162133;border:1px solid #2b3a4f;border-radius:10px;padding:10px;margin:6px 0;}
      #u5-box .u5-big{font-size:17px;font-weight:800;}
      #u5-box .u5-score{font-size:15px;margin:4px 0;}
      #u5-box .u5-dim{color:#8b9bb3;font-size:12px;}
      #u5-box .u5-ok{color:#4ee08a;}
      #u5-box .u5-bad{color:#ff8a80;}
      #u5-box .u5-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:8px 0;}
      #u5-box .u5-grid div{background:#0f1722;border-radius:8px;padding:6px;}
      #u5-box .u5-grid span{display:block;font-size:11px;}
      #u5-box .u5-line{margin:8px 0;font-size:12px;}
      #u5-box .u5-sec{margin:8px 0;padding:8px;background:#0b111a;border-radius:8px;font-size:12px;}
      #u5-box .u5-row{padding:2px 0;}
      #u5-box .u5-row.mine,#u5-box tr.mine{color:#7dffb5;font-weight:700;}
      #u5-box .u5-warn{margin:6px 0;padding:8px;border:1px solid #d29922;background:#2a2210;color:#ffd166;border-radius:8px;font-size:12px;}
      #u5-box .u5-note{margin:6px 0;padding:8px;background:#0b111a;border-radius:8px;font-size:12px;}
      #u5-box .u5-actions{display:flex;flex-wrap:wrap;gap:2px;margin-top:8px;}
      #u5-box .u5-scroll{overflow:auto;border:1px solid #2b3a4f;border-radius:8px;padding:6px;margin:6px 0;font-size:12px;}
      #u5-box .u5-table{display:table;width:100%;border-collapse:collapse;margin:6px 0;font-size:12px;overflow:visible;}
      #u5-box .u5-table th,#u5-box .u5-table td{padding:4px 3px;border-bottom:1px solid #222f42;text-align:left;}
      #u5-box .u5-table tr.z1{background:#103322;}
      #u5-box .u5-table tr.z2{background:#0e2419;}
      #u5-box .u5-mt{display:flex;gap:6px;margin:8px 0;} #u5-box .u5-mt .u5-btn{flex:1;margin:0;} #u5-box .u5-mt .u5-btn.on{background:#1b8f55;color:#fff;}
      #u5-box .u5-table tr.zcl{background:#102a4a;}
      #u5-box .u5-table tr.zel{background:#3a2810;}
      #u5-box .u5-table tr.zecl{background:#0f3a2c;}
      #u5-box .u5-table tr.zup{background:#123a1a;}
      #u5-box .u5-table tr.zpo{background:#2c3a12;}
      #u5-box .u5-table tr.zdn{background:#4a1616;}
      #u5-box .u5-table tr.exp{background:#2a2210;}
      #u5-box .u5-chip{display:inline-block;min-width:18px;text-align:center;border-radius:5px;padding:1px 5px;margin-right:3px;font-size:11px;font-weight:700;color:#06120b;}
      #u5-box .u5-chip.w{background:#4ee08a;} #u5-box .u5-chip.d{background:#c9d1d9;} #u5-box .u5-chip.l{background:#ff8a80;}
      .u5-toast{position:fixed;left:50%;top:14px;transform:translate(-50%,-140%);background:#1b8f55;color:#fff;padding:10px 16px;border-radius:10px;font-size:13px;font-weight:600;z-index:100000;max-width:92vw;text-align:center;transition:transform .25s;box-shadow:0 8px 24px rgba(0,0,0,.5);}
      .u5-toast.show{transform:translate(-50%,0);}
      .u5-market-info{margin:8px 0;padding:8px;border-radius:8px;background:#1a2638;font-size:12px;}
      @media(max-width:600px){#u5-box{left:8px;right:8px;width:auto;max-width:none;bottom:68px;max-height:78vh;}#u5-icon-btn{right:8px;bottom:8px;font-size:12px;}}
    `;
    document.head.appendChild(st);
  }

  function ensureBox() {
    let box = document.getElementById('u5-box');
    if (box) return box;
    box = document.createElement('div');
    box.id = 'u5-box';
    document.body.appendChild(box);
    return box;
  }

  function ensureIconBtn() {
    let btn = document.getElementById('u5-icon-btn');
    if (btn) return btn;
    btn = document.createElement('button');
    btn.id = 'u5-icon-btn';
    btn.type = 'button';
    btn.onclick = function () { window.u5ToggleOpen(); };
    document.body.appendChild(btn);
    return btn;
  }

  const SCREENS = [
    ['hub', 'Prehľad'], ['match', 'Zápas'], ['table', 'Tabuľka'], ['cup', 'Pohár'],
    ['calendar', 'Kalendár'], ['contracts', 'Zmluvy'], ['news', 'Správy'], ['history', 'História']
  ];

  function drawBox(force) {
    if (!document.body) return;
    ensureStyle();
    const ready = syncClub();
    const btn = ensureIconBtn();
    const box = ensureBox();

    btn.style.display = ready ? 'block' : 'none';
    if (ready) btn.textContent = '⚽ Liga • Deň ' + dayNum + ' (' + getDayType(dayNum) + ')';

    if (!ready || !isOpen) {
      box.style.display = 'none';
      return;
    }

    const ae = document.activeElement;
    if (!force && ae && (ae.id === 'u5-out' || ae.id === 'u5-in')) return;

    const snap = { box: box.scrollTop, out: null, inn: null, keep: {} };
    const oldOut = document.getElementById('u5-out');
    const oldIn = document.getElementById('u5-in');
    if (oldOut) snap.out = oldOut.value;
    if (oldIn) snap.inn = oldIn.value;
    box.querySelectorAll('[data-keep]').forEach(function (el) {
      snap.keep[el.getAttribute('data-keep')] = el.scrollTop;
    });

    box.style.display = 'block';

    const header =
      '<div class="u5-head"><div><b>FM 26/27 • Update 6</b><div class="u5-dim">' + esc(seasonLabel(seasonNo)) + ' • ' + esc(fmtDate(dayDate(dayNum, seasonNo))) + ' • Deň ' + dayNum + ' (' + esc(getDayType(dayNum)) + ')</div></div>' +
        '<button type="button" class="u5-btn" onclick="u5ToggleOpen()">Skryť</button></div>' +
      '<div class="u5-nav">' + SCREENS.map(function (s) {
        return '<button type="button" class="u5-btn nav' + (screen === s[0] ? ' on' : '') + '" onclick="u5GoScreen(\'' + s[0] + '\')">' + s[1] + '</button>';
      }).join('') + '</div>';

    let body;
    if (screen === 'match') body = renderMatchView();
    else if (screen === 'table') body = renderTableView();
    else if (screen === 'cup') body = renderCupView();
    else if (screen === 'calendar') body = renderCalendarView();
    else if (screen === 'contracts') body = renderContractsView();
    else if (screen === 'news') body = renderNewsView();
    else if (screen === 'history') body = renderHistoryView();
    else body = renderHubView();

    box.innerHTML = header + '<div class="u5-note">' + esc(dayNote) + '</div>' + body;

    const newOut = document.getElementById('u5-out');
    const newIn = document.getElementById('u5-in');
    if (newOut && snap.out !== null) newOut.value = snap.out;
    if (newIn && snap.inn !== null) newIn.value = snap.inn;
    box.querySelectorAll('[data-keep]').forEach(function (el) {
      const k = el.getAttribute('data-keep');
      if (snap.keep[k] !== undefined) el.scrollTop = snap.keep[k];
    });
    box.scrollTop = snap.box;
  }

  // ---------- NAPOJENIE NA HRU (kalendár, prestupy) ----------

  function playerInfo(p) {
    if (!hasState() || !p || p.club !== getCurrentClub()) return '';
    const c = ensureContract(p);
    const parts = ['zmluva ' + contractLabel(c) + ' (' + money(c.wage) + '/rok)'];
    if (isInjured(p.id)) parts.push('zranený ' + leftInjured(p.id) + ' z.');
    if (isBanned(p.id)) parts.push('trest ' + leftBan(p.id) + ' z.');
    if (num(yellowMap[p.id])) parts.push('ŽK ' + yellowMap[p.id]);
    return parts.join(' • ');
  }

  function installGameHooks() {
    // Kalendár v hlavnej hre ukazuje skutočný rozpis
    window.renderCalendar = function () {
      const list = document.getElementById('calendar-list');
      if (!list) return;
      if (!hasState()) { list.innerHTML = ''; return; }
      syncClub();
      const dt = dayDate(dayNum, seasonNo);
      let html = '<div class="player"><small>Dnes • ' + esc(fmtDate(dt)) + '</small><br><b>Deň ' + dayNum + ': ' + esc(getDayType(dayNum)) + '</b>' +
        '<br><small>Prestupové okno: ' + esc(windowText()) + '</small></div>';
      const up = upcomingEvents(7);
      if (seasonEndPending) html += '<div class="player"><b>Sezóna skončila.</b><br><small>Letná prestávka – vybav zmluvy a prestupy, potom otvor okno Ligy a klikni na „Ďalší deň".</small></div>';
      up.forEach(function (u) {
        html += '<div class="player"><small>' + esc(fmtDate(weekDate(u.week, seasonNo))) + ' • ' + esc(u.comp) + '</small><br><b>' + esc(u.name) +
          (u.opp ? ': ' + esc(u.opp) + ' (' + (u.venue === 'D' ? 'doma' : 'vonku') + ')' : '') + '</b>' + (u.maybe ? ' <small>(ak postúpiš)</small>' : '') + '</div>';
      });
      list.innerHTML = html;
    };

    // Prestupový trh: okno, platy, voľní hráči
    window.renderMarket = function () {
      if (!hasState()) return;
      syncClub();
      const byId = function (id) { return document.getElementById(id); };
      const sel = byId('filter-club');
      if (sel && !Array.prototype.some.call(sel.options, function (o) { return o.value === FREE_CLUB; })) {
        const opt = document.createElement('option');
        opt.value = FREE_CLUB;
        opt.textContent = FREE_CLUB;
        sel.insertBefore(opt, sel.options[1] || null);
      }
      const tab = byId('tab-market');
      if (tab) {
        let info = byId('u5-market-info');
        if (!info) {
          info = document.createElement('div');
          info.id = 'u5-market-info';
          info.className = 'u5-market-info';
          const wrap = tab.querySelector('.table-wrap');
          tab.insertBefore(info, wrap || null);
        }
        info.innerHTML = 'Prestupové okno: <b style="color:' + (isWindowOpen() ? '#4ee08a' : '#ff8a80') + '">' + esc(windowText()) + '</b> • Rozpočet: <b>' +
          esc(money(getBudgetVal())) + '</b> • Káder: ' + myRoster().length + '/' + MAX_SQUAD + ' • Voľní hráči sa podpisujú len za podpisový bonus.';
      }
      const q = (byId('search-player').value || '').toLowerCase();
      const league = byId('filter-league').value;
      const club = byId('filter-club').value;
      const open = isWindowOpen();
      const list = state.players.filter(function (p) {
        return p.club !== state.club && String(p.name).toLowerCase().includes(q) &&
          (!league || p.league === league) && (!club || p.club === club);
      }).sort(function (a, b) { return b.ovr - a.ovr; }).slice(0, 100);
      byId('market-table').innerHTML = list.map(function (p) {
        const free = p.club === FREE_CLUB;
        const protectedPlayer = !free && p.ovr >= 90;
        const wage = wageFor(p);
        const priceTxt = free ? 'zadarmo<br><small>bonus ' + esc(money(Math.round(wage * 0.5 / 5000) * 5000)) + '</small>' : esc(money(p.price));
        const action = protectedPlayer ? 'Nie je na predaj'
          : (open ? '<button onclick="buyPlayer(\'' + esc(p.id) + '\')">' + (free ? 'Podpísať' : 'Kúpiť') + '</button>' : '<small>Okno zatvorené</small>');
        return '<tr><td>' + esc(p.name) + '<br><small>plat ' + esc(money(wage)) + '/rok</small></td><td>' + esc(p.club) + '</td>' +
          '<td class="rating">' + p.ovr + '</td><td>' + (p.age || '—') + '</td><td>' + priceTxt + '</td><td>' + action + '</td></tr>';
      }).join('') || '<tr><td colspan="6">Nenašli sa žiadni hráči.</td></tr>';
    };
  }

  // ---------- VEREJNÉ API (pre upgrade2.js) ----------

  const core = {
    num: num, clamp: clamp, esc: esc, money: money, hashId: hashId,
    hasState: hasState, sync: syncClub, me: getCurrentClub, league: getCurrentLeague,
    pool: getPlayersPool, myRoster: myRoster, clubRoster: getClubRoster, find: findPlayer,
    season: function () { return seasonNo; }, day: function () { return dayNum; },
    dayAbs: function () { return (seasonNo - 1) * 400 + dayNum; },
    roundIdx: function () { return roundIdx; }, scheduleLen: function () { return schedule.length; },
    seasonEndPending: function () { return seasonEndPending; },
    table: function () { try { return sortedTable(); } catch (e) { return []; } },
    standingsClubs: function () { return leagueStandings.map(function (r) { return r.club; }); },
    cup: function () { return cup; }, cupRoundName: cupRoundName,
    windowOpen: isWindowOpen, windowHint: windowHint, windowText: windowText,
    budget: getBudgetVal, change: changeBudget,
    news: addNews, toast: toast, redraw: function () { drawBox(true); }, save: scheduleAutoSave,
    refreshUi: refreshParentUi, invalidate: invalidateCaches,
    wageFor: wageFor, contract: ensureContract, setContract: function (id, c) { contractMap[id] = { end: num(c.end), wage: num(c.wage) }; },
    delContract: function (id) { delete contractMap[id]; }, contractLabel: contractLabel, seasonLabel: seasonLabel,
    fatigue: getFatigue, setFatigue: setFatigue,
    injured: isInjured, banned: isBanned, unavailable: isUnavailable, leftInjured: leftInjured, leftBan: leftBan,
    setInjury: function (id, games) { injuredMap[id] = Math.max(num(injuredMap[id]), games); },
    injuryGames: injuryGames,
    yellows: function (id) { return num(yellowMap[id]); }, reds: function (id) { return num(redMap[id]); },
    cleanSheets: function (id) { return num(cleanSheetsMap[id]); },
    normPos: normPos, posGroup: posGroup, strength: getClubStrength,
    trust: function () { return boardTrust; }, addTrust: function (d) { boardTrust = clamp(boardTrust + num(d), 0, 100); },
    finAdd: function (key, amount) { fin[key] = num(fin[key]) + num(amount); },
    fin: function () { return fin; },
    goal: function () { return seasonGoal; },
    focus: function () { return trainingFocus; }, setFocus: function (f) { trainingFocus = f; },
    xi: getXI, slots: getLineupSlots, fixLineup: fixLineup,
    playOther: playOther, roles: getRoles, FREE: FREE_CLUB, MAX: MAX_SQUAD, MIN: MIN_SQUAD,
    matchLive: function () { return !!(m && !m.logged && !m.bye && m.sec > 0); },
    teamBonus: function (c, d) { teamBonus[c] = Number(clamp((teamBonus[c] || 0) + d, -3, 3.5).toFixed(2)); },
    userKey: getUserKey, dayNote: function (t) { dayNote = String(t); },
    renewCost: renewCost,
    nextFixture: function () { return m && m.home ? { home: m.home, away: m.away, kind: m.kind || 'league', bye: !!m.bye, logged: !!m.logged, cupRound: m.cupRound } : null; },
    scheduleDone: function () { return roundIdx; },
    weeksInSeason: weeksInSeason,
    wageBill: wageBill,
    healInjury: function (id, n) { const left = num(injuredMap[id]) - num(n); if (left > 0) injuredMap[id] = left; else delete injuredMap[id]; },
    resetLeagues: function () { clubLeagueCache = null; invalidateCaches(); }
  };

  window.FM5 = {
    version: VERSION,
    core: core,
    registerExt: function (ext) {
      if (!ext || !ext.name) return;
      const i = exts.findIndex(function (e) { return e.name === ext.name; });
      if (i >= 0) exts[i] = ext; else exts.push(ext);
    },
    setFitHook: function (fn) { fitHook = typeof fn === 'function' ? fn : null; },
    setTrainingHandler: function (fn) { trainingHandler = typeof fn === 'function' ? fn : null; },
    getSnapshot: getSnapshot,
    applySnapshot: applySnapshot,
    windowOpen: isWindowOpen,
    getRound: function () { try { return num(state.round); } catch (e) { return 0; } },
    playerInfo: playerInfo,
    open: function () { isOpen = true; drawBox(true); }
  };

  function init() {
    installGameHooks();
    drawBox();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  setInterval(function () {
    if (!m.running) drawBox();
  }, 1500);
})();
