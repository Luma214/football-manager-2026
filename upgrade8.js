/* FOOTBALL MANAGER 2026/27 – UPDATE 8, ETAPA A (upgrade8.js)
   V index.html nechaj (v tomto poradí):  upgrade.js, upgrade2.js, upgrade5.js, upgrade6.js, upgrade7.js, upgrade8.js

   NOVÉ:  reálne 1. ligy (20/20/20/18/18 klubov) • druhé ligy so skutočným postupom a zostupom (3 hore, 3 dole) •
          domáce poháre pre všetky krajiny (1. aj 2. liga) so skutočným pavúkom • Liga majstrov, Európska liga a Konferenčná
          liga (ligová fáza + vyraďovačka) • kvalifikačné zóny v tabuľke • ocenenia ako v reálnom futbale • noviny so súťažami.
*/
(function () {
  'use strict';

  if (!window.FM5 || !window.FM5.core || typeof window.FM5.registerExt !== 'function') {
    console.error('upgrade8.js: najprv musí byť načítaný upgrade5.js (nová verzia).');
    return;
  }

  const C = window.FM5.core;
  const num = C.num, clamp = C.clamp, esc = C.esc, money = C.money;

  // ---------- KRAJINY A SÚŤAŽE ----------

  const COUNTRIES = {
    ENG: { name: 'Anglicko', d1: 'Premier League', d2: 'Championship', cup: 'FA Cup', sup: 'Community Shield', n1: 20, n2: 24, cl: 4, el: 2, ecl: 1 },
    ESP: { name: 'Španielsko', d1: 'La Liga', d2: 'La Liga 2', cup: 'Copa del Rey', sup: 'Supercopa de España', n1: 20, n2: 22, cl: 4, el: 2, ecl: 1 },
    ITA: { name: 'Taliansko', d1: 'Serie A', d2: 'Serie B', cup: 'Coppa Italia', sup: 'Supercoppa italiana', n1: 20, n2: 20, cl: 4, el: 2, ecl: 1 },
    GER: { name: 'Nemecko', d1: 'Bundesliga', d2: 'Bundesliga 2', cup: 'DFB-Pokal', sup: 'DFL-Supercup', n1: 18, n2: 18, cl: 4, el: 2, ecl: 1 },
    FRA: { name: 'Francúzsko', d1: 'Ligue 1', d2: 'Ligue 2', cup: 'Coupe de France', sup: 'Trophée des Champions', n1: 18, n2: 18, cl: 3, el: 2, ecl: 1 }
  };
  const CKEYS = Object.keys(COUNTRIES);
  const LEAGUE_INFO = {};
  CKEYS.forEach(function (k) {
    const c = COUNTRIES[k];
    LEAGUE_INFO[c.d1] = { key: k, tier: 1, n: c.n1 };
    LEAGUE_INFO[c.d2] = { key: k, tier: 2, n: c.n2 };
  });
  const ALL_LEAGUES = Object.keys(LEAGUE_INFO);
  const PROMO = 3;

  function countryOf(league) { return LEAGUE_INFO[league] ? LEAGUE_INFO[league].key : ''; }
  function tierOf(league) { return LEAGUE_INFO[league] ? LEAGUE_INFO[league].tier : 0; }

  // zahraničné kluby (bez hráčov) pre európske súťaže: názov, sila
  const FOREIGN = [
    ['Benfica', 80], ['FC Porto', 80], ['Sporting CP', 80], ['SC Braga', 74], ['Vitória SC', 68],
    ['PSV Eindhoven', 79], ['Feyenoord', 77], ['Ajax', 77], ['AZ Alkmaar', 72], ['FC Twente', 70],
    ['Club Brugge', 75], ['Union Saint-Gilloise', 72], ['RSC Anderlecht', 72], ['KRC Genk', 71], ['KAA Gent', 69],
    ['Celtic', 74], ['Rangers', 72], ['Heart of Midlothian', 66], ['Aberdeen', 65],
    ['Galatasaray', 76], ['Fenerbahçe', 76], ['Beşiktaş', 72], ['Trabzonspor', 68], ['İstanbul Başakşehir', 66],
    ['Olympiacos', 72], ['Panathinaikos', 70], ['AEK Athens', 70], ['PAOK', 70],
    ['Red Bull Salzburg', 72], ['Sturm Graz', 68], ['LASK', 66], ['Rapid Wien', 65],
    ['BSC Young Boys', 68], ['FC Basel', 68], ['Servette FC', 63], ['FC Lugano', 63],
    ['Slavia Praha', 70], ['Sparta Praha', 70], ['Viktoria Plzeň', 66],
    ['Dinamo Zagreb', 68], ['Hajduk Split', 64], ['HNK Rijeka', 62],
    ['Crvena zvezda', 68], ['Partizan', 63],
    ['FC København', 68], ['FC Midtjylland', 67], ['Brøndby IF', 64],
    ['Bodø/Glimt', 68], ['Molde FK', 64], ['SK Brann', 63],
    ['Malmö FF', 65], ['Djurgårdens IF', 62],
    ['Legia Warszawa', 64], ['Lech Poznań', 65], ['Jagiellonia Białystok', 62],
    ['Shakhtar Donetsk', 70], ['Dynamo Kyiv', 68],
    ['Maccabi Tel Aviv', 63], ['Hapoel Be\'er Sheva', 62],
    ['Omonia Nicosia', 60], ['APOEL', 60],
    ['FCSB', 64], ['CFR Cluj', 62], ['Universitatea Craiova', 60],
    ['Ferencváros', 65], ['Ludogorets', 64], ['Slovan Bratislava', 62], ['Spartak Trnava', 58], ['NK Celje', 58],
    ['Qarabağ', 64], ['FC Astana', 58], ['HJK Helsinki', 58], ['Shamrock Rovers', 56], ['Víkingur Reykjavík', 54],
    ['The New Saints', 52], ['Linfield', 52], ['FK Žalgiris', 52], ['RFS Riga', 52], ['FC Flora Tallinn', 50],
    ['Sheriff Tiraspol', 54], ['Zrinjski Mostar', 54], ['FC Noah', 52], ['FC Dinamo Batumi', 54], ['F91 Dudelange', 48]
  ];

  const EURO_COMPS = {
    CL: { name: 'Liga majstrov', short: 'LM', size: 36, md: 8, color: '#2d6cdf', prize: { app: 12e6, w: 1.8e6, d: 0.6e6, po: 1.0e6, r16: 10e6, qf: 11e6, sf: 12.5e6, fin: 15e6, win: 20e6 } },
    EL: { name: 'Európska liga', short: 'EL', size: 36, md: 8, color: '#e08a1e', prize: { app: 4.3e6, w: 0.45e6, d: 0.15e6, po: 0.3e6, r16: 2.2e6, qf: 3.5e6, sf: 5e6, fin: 8e6, win: 10e6 } },
    ECL: { name: 'Konferenčná liga', short: 'KL', size: 36, md: 6, color: '#2fae66', prize: { app: 3e6, w: 0.4e6, d: 0.13e6, po: 0.2e6, r16: 1.1e6, qf: 1.7e6, sf: 2.4e6, fin: 3.5e6, win: 4.5e6 } }
  };
  const EKEYS = ['CL', 'EL', 'ECL'];

  // ---------- REGISTER HÁČIKOV A PANELOVÝCH KARIET ----------

  const H = {};
  function hook(name, fn) { (H[name] = H[name] || []).push(fn); }
  function runH(name, args) {
    const out = [];
    (H[name] || []).forEach(function (fn) {
      try { const r = fn.apply(null, args || []); if (r !== undefined && r !== null && r !== '' && r !== false) out.push(r); }
      catch (e) { try { console.error('u8 ' + name, e); } catch (x) {} }
    });
    return out;
  }
  const PANEL_TABS = [];
  const PANEL_FN = {};
  function addTab(id, label, fn, order, panel) {
    PANEL_TABS.push([id, label, order || 50, panel || 'comp']);
    PANEL_TABS.sort(function (a, b) { return a[2] - b[2]; });
    PANEL_FN[id] = fn;
  }
  const API = {};
  const CSS = [];

  // ---------- STAV ----------

  function fresh() {
    return {
      v: 1,
      init: false,
      season: 0,
      clubLeague: {},        // klub -> liga (iba zmeny voči základu)
      world: { season: 0, leagues: {}, cups: {} },
      euro: { season: 0, comps: {}, qual: {}, foreignStr: {} },
      prev: {},              // liga -> zoradené kluby z minulej sezóny
      results: {},           // sezóna -> prehľad (víťazi súťaží)
      moves: [],             // postupy/zostupy z poslednej sezóny
      ps: {},                // hráčske štatistiky európskych súťaží
      cs: {},                // čisté konto hráčov (svet)
      awards: {},            // sezóna -> ocenenia
      club: { camp: [], up: {}, build: [], ivs: [], ivp: null, ivShow: -1, stad: null, cl: {}, ach: {}, ch: null, cltrig: 0 },
      vh: {},                // hodnota hráča v čase (môj tím)
      vround: 0,
      pr: {},                // posledné hodnotenia
      mn: {},                // minúty
      seq: 1
    };
  }

  let S = fresh();

  // ---------- POMOCNÉ ----------

  function hash(str) {
    let h = 2166136261;
    const s = String(str);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rnd(seed) {
    let a = hash(seed) + 0x6D2B79F5;
    a = Math.imul(a ^ (a >>> 15), a | 1);
    a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
    return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
  }
  function seeded(seed) {
    let n = 0;
    return function () { n += 1; return rnd(seed + '#' + n); };
  }
  function shuffleSeeded(arr, seed) {
    const a = arr.slice();
    const r = seeded(seed);
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function st() { try { return state; } catch (e) { return null; } }
  function me() { return C.me(); }
  function pool() { return C.pool(); }
  function pid(p) { return String(p.id); }
  function save() { C.save(); }
  function fm(v) { return money(Math.round(num(v))); }
  function dayAbs() { return C.dayAbs(); }
  function u7() { return window.FM7 || null; }

  function story(kind, head, body, weight, club, mine) {
    if (kind === 'cup' && /Liga majstrov|Európska liga|Konferenčná|UEFA|^(LM|EL|KL) /.test(String(head))) kind = 'euro';
    const f = u7();
    if (f && typeof f.story === 'function') f.story(kind, head, body, weight, club, mine);
  }

  // ---------- REGISTER KLUBOV ----------

  let regCache = null;
  function invalidateReg() { regCache = null; }

  function registry() {
    if (regCache && regCache.n === pool().length) return regCache;
    const cnt = {};
    pool().forEach(function (p) {
      if (!p || !p.club || !p.league || p.club === C.FREE || p.club === 'Akadémia' || p.club === 'Ukončili kariéru') return;
      (cnt[p.club] = cnt[p.club] || {})[p.league] = (cnt[p.club][p.league] || 0) + 1;
    });
    const league = {};
    const byLeague = {};
    Object.keys(cnt).forEach(function (c) {
      let best = '', bn = 0;
      Object.keys(cnt[c]).forEach(function (l) { if (cnt[c][l] > bn) { bn = cnt[c][l]; best = l; } });
      if (S.init && S.clubLeague && S.clubLeague[c]) best = S.clubLeague[c];
      league[c] = best;
      (byLeague[best] = byLeague[best] || []).push(c);
    });
    Object.keys(byLeague).forEach(function (l) { byLeague[l].sort(function (a, b) { return a.localeCompare(b); }); });
    regCache = { n: pool().length, league: league, byLeague: byLeague };
    return regCache;
  }

  function leagueOfClub(c) { return registry().league[c] || ''; }
  function clubsOf(league) { return (registry().byLeague[league] || []).slice(); }

  // ---------- SILA KLUBU ----------

  function foreignStrength(c) {
    const f = S.euro.foreignStr[c];
    if (f !== undefined) return f;
    const row = FOREIGN.find(function (x) { return x[0] === c; });
    return row ? row[1] : 60;
  }
  function isForeign(c) { return !leagueOfClub(c) && FOREIGN.some(function (x) { return x[0] === c; }); }
  function strengthOf(c) {
    if (isForeign(c)) return foreignStrength(c);
    return num(C.strength(c));
  }

  // ---------- SIMULÁCIA ZÁPASU ----------

  function pois(l, seed) {
    const L = Math.exp(-l);
    let k = 0, p = 1, i = 0;
    do { k++; p *= rnd(seed + '|' + (i++)); } while (p > L && k < 12);
    return k - 1;
  }

  function simScore(a, b, seed, o) {
    o = o || {};
    const sa = strengthOf(a), sb = strengthOf(b);
    const diff = sa - sb + (o.neutral ? 0 : 0.6);
    const sc = o.scale || 1;
    const lh = clamp(1.35 * Math.exp(0.05 * diff), 0.2, 3.6) * sc;
    const la = clamp(1.1 * Math.exp(-0.05 * diff), 0.2, 3.6) * sc;
    return { hg: pois(lh, seed + 'h'), ag: pois(la, seed + 'a') };
  }

  function shootoutW(a, b, seed) {
    const pa = clamp(0.5 + (strengthOf(a) - strengthOf(b)) * 0.008, 0.35, 0.65);
    const aWins = rnd(seed + 'so') < pa;
    const ws = 3 + Math.floor(rnd(seed + 'w') * 3);
    const ls = Math.max(0, ws - 1 - Math.floor(rnd(seed + 'l') * 2));
    return aWins ? { a: ws, b: ls, w: a } : { a: ls, b: ws, w: b };
  }

  // ---------- ŠTATISTIKY HRÁČOV V SIMULOVANÝCH ZÁPASOCH ----------

  const GOAL_W = { ST: 1.0, CF: 0.95, LW: 0.62, RW: 0.62, CAM: 0.5, LM: 0.4, RM: 0.4, CM: 0.25, CDM: 0.1, LWB: 0.12, RWB: 0.12, CB: 0.07, LB: 0.09, RB: 0.09, GK: 0 };
  const ASSIST_W = { CAM: 0.9, LW: 0.85, RW: 0.85, LM: 0.8, RM: 0.8, CM: 0.7, ST: 0.4, CF: 0.6, CDM: 0.3, LWB: 0.5, RWB: 0.5, LB: 0.4, RB: 0.4, CB: 0.12, GK: 0.01 };
  const NP = { GK: 'GK', CB: 'CB', LB: 'LB', RB: 'RB', LWB: 'LWB', RWB: 'RWB', CDM: 'CDM', CM: 'CM', LM: 'LM', RM: 'RM', CAM: 'CAM', LW: 'LW', RW: 'RW', CF: 'CF', ST: 'ST' };
  function normPos(p) { const k = String(p.pos || '').toUpperCase(); return NP[k] || (k === 'LS' || k === 'RS' ? 'ST' : k === 'LF' ? 'LW' : k === 'RF' ? 'RW' : 'CM'); }

  const rosterCache = {};
  let rosterStamp = -1;
  function clubPlayers(c) {
    const stamp = dayAbs() * 10 + pool().length;
    if (stamp !== rosterStamp) { Object.keys(rosterCache).forEach(function (k) { delete rosterCache[k]; }); rosterStamp = stamp; }
    if (rosterCache[c]) return rosterCache[c];
    const ros = C.clubRoster(c).filter(function (p) { return p.club === c; }).sort(function (a, b) { return num(b.ovr) - num(a.ovr); });
    rosterCache[c] = ros;
    return ros;
  }

  function xiOf(c) {
    const ros = clubPlayers(c);
    const gk = ros.find(function (p) { return normPos(p) === 'GK'; });
    const out = ros.filter(function (p) { return normPos(p) !== 'GK'; }).slice(0, gk ? 10 : 11);
    if (gk) out.unshift(gk);
    return out;
  }

  function pickWeighted(list, wf, r) {
    let tot = 0;
    const ws = list.map(function (x) { const w = Math.max(0, wf(x)); tot += w; return w; });
    if (tot <= 0) return null;
    let v = r * tot;
    for (let i = 0; i < list.length; i++) { v -= ws[i]; if (v <= 0) return list[i]; }
    return list[list.length - 1];
  }

  // pripíše góly, asistencie, zápasy a hodnotenia hráčom klubu (iba pre kluby s hráčmi)
  function credit(club, goals, conceded, res, seed, target) {
    const xi = xiOf(club);
    if (!xi.length) return;
    const gl = {}, as = {};
    for (let g = 0; g < goals; g++) {
      const s = pickWeighted(xi, function (p) { return (GOAL_W[normPos(p)] || 0.1) * Math.pow(Math.max(1, num(p.ovr) - 50), 1.5); }, rnd(seed + 'g' + g));
      if (!s) continue;
      gl[pid(s)] = (gl[pid(s)] || 0) + 1;
      if (rnd(seed + 'ha' + g) < 0.72) {
        const rest = xi.filter(function (p) { return p !== s; });
        const a = pickWeighted(rest, function (p) { return (ASSIST_W[normPos(p)] || 0.2) * Math.pow(Math.max(1, num(p.ovr) - 50), 1.2); }, rnd(seed + 'a' + g));
        if (a) as[pid(a)] = (as[pid(a)] || 0) + 1;
      }
    }
    xi.forEach(function (p, i) {
      const id = pid(p);
      const g = gl[id] || 0, a = as[id] || 0;
      let r = 6.35 + (num(p.ovr) - 70) * 0.011 + g * 0.85 + a * 0.45 + (res === 'W' ? 0.3 : res === 'L' ? -0.25 : 0) + (rnd(seed + 'r' + i) - 0.5) * 0.9;
      if (normPos(p) === 'GK' && conceded === 0) { r += 0.6; S.cs[id] = (S.cs[id] || 0) + 1; }
      else if ((normPos(p) === 'CB' || normPos(p) === 'LB' || normPos(p) === 'RB') && conceded === 0) r += 0.25;
      r = clamp(r, 4.5, 10);
      if (target === 'global') {
        p.goals = num(p.goals) + g; p.assists = num(p.assists) + a;
        p.apps = num(p.apps) + 1; p.appearances = num(p.appearances) + 1;
        p.ratingSum = num(p.ratingSum) + r;
        p.avgRating = Number((p.ratingSum / p.apps).toFixed(2));
        p.form = clamp(Math.round((num(p.form) || 75) + (r - 6.7) * 2.5), 40, 99);
      } else {
        const o = S.ps[target] || (S.ps[target] = {});
        const e = o[id] || (o[id] = [0, 0, 0, 0]);
        e[0] += g; e[1] += a; e[2] += 1; e[3] += r;
      }
    });
  }

  // ---------- LIGOVÉ SVETY (ostatné ligy, ktoré nehrá používateľ) ----------

  function buildFixtures(order) {
    const teams = order.slice();
    if (teams.length % 2) teams.push(null);
    const n = teams.length;
    const rounds = [];
    for (let r = 0; r < n - 1; r++) {
      const round = [];
      for (let i = 0; i < n / 2; i++) {
        const a = teams[i], b = teams[n - 1 - i];
        if (a && b) round.push((r + i) % 2 === 0 ? [a, b] : [b, a]);
      }
      rounds.push(round);
      teams.splice(1, 0, teams.pop());
    }
    return rounds.concat(rounds.map(function (rd) { return rd.map(function (f) { return [f[1], f[0]]; }); }));
  }

  function newRow(c) { return { club: c, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }; }

  function sortRows(rows) {
    return rows.slice().sort(function (a, b) { return (b.pts - a.pts) || ((b.gf - b.ga) - (a.gf - a.ga)) || (b.gf - a.gf) || a.club.localeCompare(b.club); });
  }

  function ensureWorldSeason() {
    const W = S.world;
    if (W.season !== C.season()) { W.season = C.season(); W.leagues = {}; W.cups = {}; W.done = {}; }
    return W;
  }

  function worldLeague(name) {
    const W = ensureWorldSeason();
    if (W.leagues[name]) return W.leagues[name];
    const clubs = clubsOf(name);
    if (clubs.length < 4) return null;
    const order = shuffleSeeded(clubs, 'ord|' + name + '|' + C.season());
    const L = { name: name, order: order, rows: {}, r: 0, len: (order.length % 2 ? order.length : order.length - 1) * 2 };
    clubs.forEach(function (c) { L.rows[c] = newRow(c); });
    W.leagues[name] = L;
    return L;
  }

  function playRound(L, credits) {
    const fx = buildFixtures(L.order);
    const rd = fx[L.r];
    if (!rd) { L.r = L.len; return; }
    rd.forEach(function (f, i) {
      const seed = 'lm|' + L.name + '|' + C.season() + '|' + L.r + '|' + i;
      const s = simScore(f[0], f[1], seed);
      const A = L.rows[f[0]], B = L.rows[f[1]];
      if (!A || !B) return;
      A.p++; B.p++; A.gf += s.hg; A.ga += s.ag; B.gf += s.ag; B.ga += s.hg;
      if (s.hg > s.ag) { A.w++; A.pts += 3; B.l++; }
      else if (s.hg < s.ag) { B.w++; B.pts += 3; A.l++; }
      else { A.d++; B.d++; A.pts++; B.pts++; }
      if (credits) {
        credit(f[0], s.hg, s.ag, s.hg > s.ag ? 'W' : s.hg < s.ag ? 'L' : 'D', seed + 'c1', 'global');
        credit(f[1], s.ag, s.hg, s.ag > s.hg ? 'W' : s.ag < s.hg ? 'L' : 'D', seed + 'c2', 'global');
      }
    });
    L.r += 1;
  }

  function advanceLeagues(frac, force) {
    const mine = C.league();
    ALL_LEAGUES.forEach(function (name) {
      if (name === mine) return;
      const L = worldLeague(name);
      if (!L) return;
      const target = force ? L.len : Math.min(L.len, Math.floor(frac * L.len + 1e-9));
      let g = 0;
      while (L.r < target && g++ < 80) playRound(L, tierOf(name) === 1);
    });
  }

  // ---------- DOMÁCE POHÁRE (ostatné krajiny) ----------

  function cupClubsFor(key) {
    const c = COUNTRIES[key];
    return clubsOf(c.d1).concat(clubsOf(c.d2));
  }

  function worldCup(key) {
    const W = ensureWorldSeason();
    if (W.cups[key]) return W.cups[key];
    const clubs = cupClubsFor(key);
    if (clubs.length < 8) return null;
    let size = 4;
    while (size < clubs.length) size *= 2;
    const total = Math.round(Math.log(size) / Math.LN2);
    const seeds = clubs.slice().sort(function (a, b) { return strengthOf(b) - strengthOf(a); });
    const byes = size - clubs.length;
    const cup = { key: key, size: size, total: total, idx: 0, rounds: [], winner: '', byes0: seeds.slice(0, byes) };
    const rest = shuffleSeeded(seeds.slice(byes), 'cup|' + key + '|' + C.season());
    cup.rounds.push(makeRound(rest, cup.byes0));
    W.cups[key] = cup;
    return cup;
  }

  function makeRound(list, byes) {
    const ties = [];
    for (let i = 0; i + 1 < list.length; i += 2) ties.push({ a: list[i], b: list[i + 1], hg: null, ag: null, w: '', pen: null });
    return { ties: ties, byes: byes || [] };
  }

  function playTie(t, seed) {
    const s = simScore(t.a, t.b, seed);
    t.hg = s.hg; t.ag = s.ag; t.pen = null;
    if (s.hg > s.ag) t.w = t.a;
    else if (s.hg < s.ag) t.w = t.b;
    else { const p = shootoutW(t.a, t.b, seed); t.pen = p; t.w = p.w; }
  }

  function advanceCup(cup, frac, force) {
    let g = 0;
    while (cup.idx < cup.total && g++ < 10) {
      const need = (cup.idx + 1) / (cup.total + 1);
      if (!force && frac + 1e-9 < need) break;
      const rd = cup.rounds[cup.idx];
      rd.ties.forEach(function (t, i) { if (!t.w) playTie(t, 'cp|' + cup.key + '|' + C.season() + '|' + cup.idx + '|' + i); });
      cup.idx += 1;
      const win = rd.ties.map(function (t) { return t.w; }).concat(rd.byes);
      if (win.length === 1) { cup.winner = win[0]; break; }
      cup.rounds.push(makeRound(shuffleSeeded(win, 'cr|' + cup.key + '|' + C.season() + '|' + cup.idx), []));
      onCupRoundDone(cup, cup.idx - 1);
    }
    if (cup.winner) onCupRoundDone(cup, cup.total - 1);
  }

  function onCupRoundDone(cup, k) {
    const key = cup.key + '|' + C.season() + '|' + k;
    const dn = ensureWorldSeason().done || (S.world.done = {});
    if (dn[key]) return;
    dn[key] = 1;
    const rd = cup.rounds[k];
    if (!rd) return;
    const name = COUNTRIES[cup.key].cup;
    if (k === cup.total - 1 && rd.ties[0]) {
      const t = rd.ties[0];
      story('cup', t.w + ' vyhral ' + name + '!', 'Vo finále porazil ' + (t.w === t.a ? t.b : t.a) + ' (' + t.hg + ':' + t.ag + (t.pen ? ', pen. ' + t.pen.a + ':' + t.pen.b : '') + ').', 6.5, t.w, false);
    } else {
      // prekvapenie kola
      rd.ties.forEach(function (t) {
        if (!t.w) return;
        const lo = t.w === t.a ? t.b : t.a;
        if (strengthOf(lo) - strengthOf(t.w) >= 6) story('cup', name + ': ' + t.w + ' vyradil ' + lo, t.a + ' ' + t.hg + ':' + t.ag + ' ' + t.b + '.', 3.4, t.w, false);
      });
    }
  }

  function cupWinnerOf(key) {
    if (C.league() && countryOf(C.league()) === key) {
      const cup = C.cup();
      return cup && cup.winner ? cup.winner : '';
    }
    const w = S.world.cups[key];
    return w && w.winner ? w.winner : '';
  }

  // ---------- EURÓPSKE SÚŤAŽE ----------

  const EV_FRAC = {
    CL: [0.10, 0.17, 0.26, 0.33, 0.45, 0.53, 0.63, 0.70],
    EL: [0.115, 0.185, 0.275, 0.345, 0.465, 0.545, 0.645, 0.715],
    ECL: [0.12, 0.22, 0.34, 0.46, 0.58, 0.68]
  };
  const KO_FRAC = { po1: 0.76, po2: 0.80, r16_1: 0.84, r16_2: 0.87, qf1: 0.90, qf2: 0.92, sf1: 0.94, sf2: 0.96, fin: 0.985 };
  const STAGES = { po: 'Play-off', r16: 'Osemfinále', qf: 'Štvrťfinále', sf: 'Semifinále', fin: 'Finále' };

  function tableOfLeague(name) {
    if (name === C.league()) return C.table();
    const L = S.world.leagues[name];
    return L ? sortRows(Object.keys(L.rows).map(function (c) { return L.rows[c]; })) : [];
  }

  function finalOrder(name) {
    const prev = S.prev[name];
    if (prev && prev.length) return prev.slice();
    return clubsOf(name).sort(function (a, b) { return strengthOf(b) - strengthOf(a); });
  }

  // kvalifikácia do európskych súťaží z predošlej sezóny
  function computeQualifiers() {
    const q = { CL: [], EL: [], ECL: [] };
    const used = {};
    CKEYS.forEach(function (k) {
      const c = COUNTRIES[k];
      const ord = finalOrder(c.d1);
      let i = 0;
      const take = function (n, to) {
        let got = 0;
        while (got < n && i < ord.length) {
          const cl = ord[i++];
          if (used[cl]) continue;
          used[cl] = 1; q[to].push(cl); got++;
        }
      };
      take(c.cl, 'CL');
      const cw = (S.results[C.season() - 1] && S.results[C.season() - 1].cups && S.results[C.season() - 1].cups[k]) || '';
      if (cw && !used[cw] && leagueOfClub(cw)) { used[cw] = 1; q.EL.push(cw); take(c.el - 1, 'EL'); }
      else take(c.el, 'EL');
      take(c.ecl, 'ECL');
    });
    const fs = FOREIGN.map(function (f) { return { c: f[0], s: foreignStrength(f[0]) + (rnd('fq|' + f[0] + '|' + C.season()) - 0.5) * 6 }; }).sort(function (a, b) { return b.s - a.s; });
    let fi = 0;
    EKEYS.forEach(function (id) {
      while (q[id].length < EURO_COMPS[id].size && fi < fs.length) q[id].push(fs[fi++].c);
    });
    return q;
  }

  function buildSwiss(teams, md, seed) {
    const played = {};
    const home = {};
    teams.forEach(function (t) { played[t] = {}; home[t] = 0; });
    const out = [];
    for (let m = 0; m < md; m++) {
      let best = null;
      for (let attempt = 0; attempt < 60 && !best; attempt++) {
        const order = shuffleSeeded(teams, seed + '|' + m + '|' + attempt);
        const pairs = [];
        const used = {};
        let ok = true;
        order.forEach(function (a) {
          if (used[a]) return;
          const b = order.find(function (x) { return x !== a && !used[x] && !played[a][x]; });
          if (!b) { ok = false; return; }
          used[a] = used[b] = 1;
          pairs.push([a, b]);
        });
        if (ok) best = pairs;
      }
      if (!best) {
        const order = shuffleSeeded(teams, seed + '|fb|' + m);
        best = [];
        for (let i = 0; i + 1 < order.length; i += 2) best.push([order[i], order[i + 1]]);
      }
      best = best.map(function (p, i) {
        const a = p[0], b = p[1];
        const ah = home[a] - home[b] < 0 || (home[a] === home[b] && rnd(seed + '|h|' + m + '|' + i) < 0.5);
        const f = ah ? [a, b] : [b, a];
        home[f[0]]++; home[f[1]]--;
        played[a][b] = played[b][a] = 1;
        return f;
      });
      out.push(best);
    }
    return out;
  }

  function buildEuro() {
    const E = S.euro;
    if (E.season === C.season() && Object.keys(E.comps).length) return;
    E.season = C.season();
    E.comps = {};
    E.qual = computeQualifiers();
    S.ps = {};
    EKEYS.forEach(function (id) {
      const def = EURO_COMPS[id];
      const teams = E.qual[id].slice(0, def.size);
      if (teams.length < 8) return;
      const rows = {};
      teams.forEach(function (c) { rows[c] = newRow(c); });
      const md = Math.min(def.md, teams.length - 1);
      E.comps[id] = {
        id: id, teams: teams, rows: rows, md: buildSwiss(teams, md, 'sw|' + id + '|' + C.season()), mdIdx: 0, mdTotal: md,
        phase: 'league', ko: { po: [], r16: [], qf: [], sf: [], fin: [] }, koLeg: 0, winner: '', ev: 0, mine: { out: false, stage: 'Ligová fáza', pos: 0 }, log: []
      };
      if (E.comps[id].teams.indexOf(me()) >= 0) {
        story('cup', 'Tvoj klub hrá ' + def.name, me() + ' sa kvalifikoval do súťaže ' + def.name + '. Účastnícky bonus ' + fm(def.prize.app) + '.', 4, me(), true);
        pay(def.prize.app);
      }
    });
  }

  function pay(a) {
    const got = C.change(a);
    C.finAdd('prizes', got);
    const f = u7();
    if (f && f.bonus) f.bonus(got);
  }

  function myComp() {
    const E = S.euro;
    return EKEYS.map(function (id) { return E.comps[id]; }).find(function (c) { return c && c.teams.indexOf(me()) >= 0; }) || null;
  }

  function tieAgg(t) {
    const a = num(t.l1 && t.l1[0]) + num(t.l2 && t.l2[1]) + num(t.etA);
    const b = num(t.l1 && t.l1[1]) + num(t.l2 && t.l2[0]) + num(t.etB);
    return [a, b];
  }

  function playLeagueMd(comp, k) {
    const def = EURO_COMPS[comp.id];
    const fx = comp.md[k] || [];
    fx.forEach(function (f, i) {
      const seed = 'em|' + comp.id + '|' + C.season() + '|' + k + '|' + i;
      const s = simScore(f[0], f[1], seed);
      const A = comp.rows[f[0]], B = comp.rows[f[1]];
      A.p++; B.p++; A.gf += s.hg; A.ga += s.ag; B.gf += s.ag; B.ga += s.hg;
      if (s.hg > s.ag) { A.w++; A.pts += 3; B.l++; }
      else if (s.hg < s.ag) { B.w++; B.pts += 3; A.l++; }
      else { A.d++; B.d++; A.pts++; B.pts++; }
      credit(f[0], s.hg, s.ag, s.hg > s.ag ? 'W' : s.hg < s.ag ? 'L' : 'D', seed + 'c1', comp.id);
      credit(f[1], s.ag, s.hg, s.ag > s.hg ? 'W' : s.ag < s.hg ? 'L' : 'D', seed + 'c2', comp.id);
      if (f[0] === me() || f[1] === me()) {
        const my = f[0] === me() ? s.hg : s.ag, op = f[0] === me() ? s.ag : s.hg;
        pay(my > op ? def.prize.w : my === op ? def.prize.d : 0);
        story('cup', def.short + ' – ' + (k + 1) + '. kolo ligovej fázy: ' + f[0] + ' ' + s.hg + ':' + s.ag + ' ' + f[1], 'Tvoj tím je v ' + def.name + ' na ' + (rankInComp(comp, me())) + '. mieste.', 2.2, me(), true);
      } else if (Math.abs(s.hg - s.ag) >= 4) story('cup', def.short + ': ' + (s.hg > s.ag ? f[0] : f[1]) + ' deklasoval ' + (s.hg > s.ag ? f[1] : f[0]) + ' ' + Math.max(s.hg, s.ag) + ':' + Math.min(s.hg, s.ag), '', 3.2, f[0], false);
    });
  }

  function compTable(comp) { return sortRows(comp.teams.map(function (c) { return comp.rows[c]; })); }
  function rankInComp(comp, club) { const t = compTable(comp); return t.findIndex(function (r) { return r.club === club; }) + 1; }

  function endLeaguePhase(comp) {
    const def = EURO_COMPS[comp.id];
    const t = compTable(comp).map(function (r) { return r.club; });
    comp.seedList = t;
    const top8 = t.slice(0, 8), mid = t.slice(8, 24);
    comp.direct = top8;
    comp.ko.po = [];
    for (let i = 0; i < 8; i++) comp.ko.po.push({ a: mid[i] || '', b: mid[15 - i] || '', l1: null, l2: null, w: '' });
    comp.ko.po = comp.ko.po.filter(function (x) { return x.a && x.b; });
    comp.phase = 'po';
    if (t.indexOf(me()) >= 0) {
      const r = t.indexOf(me()) + 1;
      comp.mine.pos = r;
      if (r <= 8) { comp.mine.stage = 'Osemfinále (priamy postup)'; story('cup', me() + ' postúpil priamo do osemfinále ' + def.short, 'Skončil na ' + r + '. mieste ligovej fázy.', 4.5, me(), true); pay(def.prize.po); }
      else if (r <= 24) { comp.mine.stage = 'Play-off'; story('cup', me() + ' ide do play-off ' + def.short, 'Ligovú fázu skončil na ' + r + '. mieste.', 3.5, me(), true); }
      else { comp.mine.out = true; comp.mine.stage = 'Vypadol v ligovej fáze'; story('cup', me() + ' skončil v ' + def.short + ' ligovej fáze', 'Obsadil ' + r + '. miesto.', 3, me(), true); }
    }
  }

  function playTwoLegs(comp, list, leg, stageKey, label) {
    const def = EURO_COMPS[comp.id];
    list.forEach(function (t, i) {
      if (!t.a || !t.b) return;
      const seed = 'ek|' + comp.id + '|' + C.season() + '|' + stageKey + '|' + leg + '|' + i;
      if (leg === 1) {
        const s = simScore(t.a, t.b, seed);
        t.l1 = [s.hg, s.ag];
        credit(t.a, s.hg, s.ag, s.hg > s.ag ? 'W' : s.hg < s.ag ? 'L' : 'D', seed + 'c1', comp.id);
        credit(t.b, s.ag, s.hg, s.ag > s.hg ? 'W' : s.ag < s.hg ? 'L' : 'D', seed + 'c2', comp.id);
      } else {
        const s = simScore(t.b, t.a, seed);
        t.l2 = [s.hg, s.ag];
        credit(t.b, s.hg, s.ag, s.hg > s.ag ? 'W' : s.hg < s.ag ? 'L' : 'D', seed + 'c1', comp.id);
        credit(t.a, s.ag, s.hg, s.ag > s.hg ? 'W' : s.ag < s.hg ? 'L' : 'D', seed + 'c2', comp.id);
        let ag = tieAgg(t);
        if (ag[0] === ag[1]) {
          const et = simScore(t.a, t.b, seed + 'et', { neutral: true, scale: 0.33 });
          t.etA = et.hg; t.etB = et.ag;
          ag = tieAgg(t);
        }
        if (ag[0] > ag[1]) t.w = t.a;
        else if (ag[0] < ag[1]) t.w = t.b;
        else { t.pen = shootoutW(t.a, t.b, seed); t.w = t.pen.w; }
        if (t.a === me() || t.b === me()) {
          const won = t.w === me();
          story('cup', def.short + ' – ' + label + ': ' + t.a + ' ' + ag[0] + ':' + ag[1] + ' ' + t.b + (t.pen ? ' (pen. ' + t.pen.a + ':' + t.pen.b + ')' : ''), won ? 'Postupuješ ďalej!' : 'Tvoj tím vypadol.', won ? 4 : 3.5, me(), true);
          if (!won) { comp.mine.out = true; comp.mine.stage = 'Vypadol: ' + label; }
          else {
            const nextKey = { po: 'r16', r16: 'qf', qf: 'sf', sf: 'fin' }[stageKey];
            comp.mine.stage = nextKey ? 'Postúpil do: ' + (STAGES[nextKey]) : comp.mine.stage;
            pay(def.prize[stageKey === 'po' ? 'r16' : stageKey === 'r16' ? 'qf' : stageKey === 'qf' ? 'sf' : 'fin']);
          }
        } else if (stageKey !== 'po') {
          const lo = t.w === t.a ? t.b : t.a;
          if (strengthOf(lo) - strengthOf(t.w) >= 4 || stageKey === 'sf') story('cup', def.short + ' – ' + label + ': ' + t.w + ' vyradil ' + lo, t.a + ' ' + ag[0] + ':' + ag[1] + ' ' + t.b + '.', 3.8, t.w, false);
        }
      }
    });
  }

  function koPhaseNext(comp, from) {
    const winners = function (arr) { return arr.map(function (t) { return t.w; }); };
    const pair = function (list, seed) {
      const sh = shuffleSeeded(list, seed);
      const out = [];
      for (let i = 0; i + 1 < sh.length; i += 2) out.push({ a: sh[i], b: sh[i + 1], l1: null, l2: null, w: '' });
      return out;
    };
    if (from === 'po') {
      const w = winners(comp.ko.po);
      const d = comp.direct.slice();
      const out = [];
      // nasadené kluby (top 8) proti víťazom play-off
      const shW = shuffleSeeded(w, 'r16|' + comp.id + '|' + C.season());
      for (let i = 0; i < d.length; i++) if (shW[i]) out.push({ a: shW[i], b: d[i], l1: null, l2: null, w: '' });
      comp.ko.r16 = out;
    } else if (from === 'r16') comp.ko.qf = pair(winners(comp.ko.r16), 'qf|' + comp.id + '|' + C.season());
    else if (from === 'qf') comp.ko.sf = pair(winners(comp.ko.qf), 'sf|' + comp.id + '|' + C.season());
    else if (from === 'sf') comp.ko.fin = pair(winners(comp.ko.sf), 'fin|' + comp.id + '|' + C.season());
  }

  function playFinal(comp) {
    const def = EURO_COMPS[comp.id];
    const t = comp.ko.fin[0];
    if (!t) return;
    const seed = 'ef|' + comp.id + '|' + C.season();
    const s = simScore(t.a, t.b, seed, { neutral: true });
    t.l1 = [s.hg, s.ag]; t.l2 = null;
    credit(t.a, s.hg, s.ag, s.hg > s.ag ? 'W' : s.hg < s.ag ? 'L' : 'D', seed + 'c1', comp.id);
    credit(t.b, s.ag, s.hg, s.ag > s.hg ? 'W' : s.ag < s.hg ? 'L' : 'D', seed + 'c2', comp.id);
    if (s.hg > s.ag) t.w = t.a; else if (s.hg < s.ag) t.w = t.b;
    else {
      const et = simScore(t.a, t.b, seed + 'et', { neutral: true, scale: 0.33 });
      t.etA = et.hg; t.etB = et.ag;
      if (s.hg + et.hg > s.ag + et.ag) t.w = t.a; else if (s.hg + et.hg < s.ag + et.ag) t.w = t.b;
      else { t.pen = shootoutW(t.a, t.b, seed); t.w = t.pen.w; }
    }
    comp.winner = t.w; comp.phase = 'done';
    const lo = t.w === t.a ? t.b : t.a;
    const sc = (s.hg + num(t.etA)) + ':' + (s.ag + num(t.etB));
    story('cup', t.w + ' vyhral ' + def.name + '!', 'Vo finále porazil ' + lo + ' ' + sc + (t.pen ? ' (pen. ' + t.pen.a + ':' + t.pen.b + ')' : '') + '.', 9, t.w, t.w === me());
    if (t.a === me() || t.b === me()) {
      comp.mine.out = true;
      if (t.w === me()) { comp.mine.stage = 'Víťaz'; pay(def.prize.win); story('cup', me() + ' vyhral ' + def.name + '!', 'Obrovský úspech klubu.', 10, me(), true); }
      else { comp.mine.stage = 'Finalista'; }
    }
    if (EURO_COMPS[comp.id] && FOREIGN.some(function (x) { return x[0] === t.w; })) S.euro.foreignStr[t.w] = Math.min(86, foreignStrength(t.w) + 1);
  }

  function runEvent(comp, ev) {
    if (ev.kind === 'md') playLeagueMd(comp, ev.k);
    else if (ev.kind === 'endlp') endLeaguePhase(comp);
    else if (ev.kind === 'po1') playTwoLegs(comp, comp.ko.po, 1, 'po', 'Play-off');
    else if (ev.kind === 'po2') { playTwoLegs(comp, comp.ko.po, 2, 'po', 'Play-off'); koPhaseNext(comp, 'po'); comp.phase = 'r16'; }
    else if (ev.kind === 'r16_1') playTwoLegs(comp, comp.ko.r16, 1, 'r16', 'Osemfinále');
    else if (ev.kind === 'r16_2') { playTwoLegs(comp, comp.ko.r16, 2, 'r16', 'Osemfinále'); koPhaseNext(comp, 'r16'); comp.phase = 'qf'; }
    else if (ev.kind === 'qf1') playTwoLegs(comp, comp.ko.qf, 1, 'qf', 'Štvrťfinále');
    else if (ev.kind === 'qf2') { playTwoLegs(comp, comp.ko.qf, 2, 'qf', 'Štvrťfinále'); koPhaseNext(comp, 'qf'); comp.phase = 'sf'; }
    else if (ev.kind === 'sf1') playTwoLegs(comp, comp.ko.sf, 1, 'sf', 'Semifinále');
    else if (ev.kind === 'sf2') { playTwoLegs(comp, comp.ko.sf, 2, 'sf', 'Semifinále'); koPhaseNext(comp, 'sf'); comp.phase = 'fin'; }
    else if (ev.kind === 'fin') playFinal(comp);
  }

  function eventList(comp) {
    const fr = EV_FRAC[comp.id] || EV_FRAC.CL;
    const list = [];
    for (let k = 0; k < comp.mdTotal; k++) list.push({ kind: 'md', k: k, due: fr[Math.min(k, fr.length - 1)] });
    list.push({ kind: 'endlp', due: fr[fr.length - 1] + 0.01 });
    Object.keys(KO_FRAC).forEach(function (k) { list.push({ kind: k, due: KO_FRAC[k] }); });
    list.sort(function (a, b) { return a.due - b.due; });
    return list;
  }

  function advanceEuro(frac, force) {
    buildEuro();
    EKEYS.forEach(function (id) {
      const comp = S.euro.comps[id];
      if (!comp || comp.phase === 'done') return;
      const evs = eventList(comp);
      let g = 0;
      while (comp.ev < evs.length && g++ < 40) {
        const ev = evs[comp.ev];
        if (!force && frac + 1e-9 < ev.due) break;
        runEvent(comp, ev);
        comp.ev += 1;
      }
    });
  }

  function euroSummary() {
    const E = S.euro;
    const out = {};
    EKEYS.forEach(function (id) { if (E.comps[id]) out[id] = E.comps[id].winner || ''; });
    return out;
  }

  // ---------- DÁTA: rozdelenie líg a doplnenie ----------

  function clubStrengthRaw(list) {
    const v = list.map(function (p) { return num(p.ovr); }).sort(function (a, b) { return b - a; }).slice(0, 11);
    return v.length ? v.reduce(function (s, x) { return s + x; }, 0) / v.length : 0;
  }

  // premenuje ligu klubov, ak má 1. liga viac klubov než je v reálnej súťaži (rozdelí podľa sily)
  function augment(db) {
    if (!Array.isArray(db)) return db;
    CKEYS.forEach(function (k) {
      const c = COUNTRIES[k];
      const by = {};
      db.forEach(function (p) { if (p && p.league === c.d1) (by[p.club] = by[p.club] || []).push(p); });
      const clubs = Object.keys(by);
      if (clubs.length > c.n1) {
        const rank = clubs.map(function (x) { return [x, clubStrengthRaw(by[x]) + (by[x].length >= 11 ? 0 : -50)]; }).sort(function (a, b) { return b[1] - a[1] || a[0].localeCompare(b[0]); });
        rank.slice(c.n1).forEach(function (r) { by[r[0]].forEach(function (p) { p.league = c.d2; }); });
      }
    });
    return db;
  }

  // ---------- INICIALIZÁCIA A UKLADANIE ----------

  function lazyInit() {
    if (!C.hasState()) return false;
    if (!S.init) {
      invalidateReg();
      const base = {};
      const r = registry();
      Object.keys(r.league).forEach(function (c) { if (LEAGUE_INFO[r.league[c]]) base[c] = r.league[c]; });
      S.clubLeague = base;
      S.init = true;
      S.season = C.season();
      invalidateReg();
    }
    return true;
  }

  function setClubLeague(club, league) {
    S.clubLeague[club] = league;
    pool().forEach(function (p) { if (p && (p.club === club || p.origClub === club) && p.league !== league) p.league = league; });
    invalidateReg();
  }

  function applyMap() {
    const map = S.clubLeague || {};
    const keys = Object.keys(map);
    if (!keys.length) return;
    pool().forEach(function (p) {
      if (!p) return;
      const c = p.origClub || p.club;
      if (c && map[c] && p.league !== map[c]) p.league = map[c];
    });
    invalidateReg();
  }

  function alignLeagues() {
    const reg = registry();
    let ch = 0;
    pool().forEach(function (p) {
      if (!p || !p.club || p.club === C.FREE) return;
      const l = reg.league[p.club];
      if (l && LEAGUE_INFO[l] && p.league !== l) { p.league = l; ch++; }
    });
    if (ch) { invalidateReg(); C.resetLeagues(); }
  }

  function getExt() { return JSON.parse(JSON.stringify(S)); }
  function setExt(d) {
    S = fresh();
    if (d && typeof d === 'object') {
      Object.keys(d).forEach(function (k) { S[k] = d[k]; });
      ['clubLeague', 'prev', 'results', 'ps', 'cs', 'awards'].forEach(function (k) { if (!S[k] || typeof S[k] !== 'object') S[k] = {}; });
      if (!S.world || typeof S.world !== 'object') S.world = { season: 0, leagues: {}, cups: {}, done: {} };
      if (!S.euro || typeof S.euro !== 'object') S.euro = { season: 0, comps: {}, qual: {}, foreignStr: {} };
      S.euro.comps = S.euro.comps || {}; S.euro.foreignStr = S.euro.foreignStr || {};
      if (!Array.isArray(S.moves)) S.moves = [];
      S.club = Object.assign({ camp: [], up: {}, build: [], ivs: [], ivp: null, ivShow: -1, stad: null, cl: {}, ach: {}, ch: null, cltrig: 0 }, S.club || {});
      ['vh', 'pr', 'mn'].forEach(function (k) { if (!S[k] || typeof S[k] !== 'object') S[k] = {}; });
    }
    invalidateReg();
    try { applyMap(); alignLeagues(); C.resetLeagues(); } catch (e) {}
  }
  function resetExt() { S = fresh(); invalidateReg(); }

  // ---------- NASTAVENIE REGISTRA PODĽA ULOŽENÉHO STAVU ----------
  // (registry() používa S.clubLeague, ak existuje)

  // ---------- KONIEC SEZÓNY ----------

  function isMyLeagueClub(c) { return leagueOfClub(c) === C.league(); }

  function finalTable(league) {
    if (league === C.league()) return C.table().map(function (r) { return r.club; });
    const L = S.world.leagues[league];
    if (!L) return [];
    return sortRows(Object.keys(L.rows).map(function (c) { return L.rows[c]; })).map(function (r) { return r.club; });
  }

  function scoreOf(p, eu) {
    const apps = num(p.apps);
    const id = pid(p);
    let g = num(p.goals), a = num(p.assists), rs = num(p.ratingSum), ap = apps;
    if (eu) {
      EKEYS.forEach(function (k) { const e = S.ps[k] && S.ps[k][id]; if (e) { g += e[0]; a += e[1]; rs += e[3]; ap += e[2]; } });
    }
    if (ap < 6) return -1;
    const avg = ap ? rs / ap : 6.6;
    let sc = g * 1.1 + a * 0.7 + (avg - 6.6) * 14 + num(p.ovr) * 0.15;
    if (normPos(p) === 'GK') sc += (num(S.cs[id]) + (p.club && p.league === C.league() ? C.cleanSheets(p.id) : 0)) * 0.8;
    return sc;
  }

  function awardEntry(key, label, p, detail) {
    return { k: key, l: label, n: p ? p.name : '—', c: p ? p.club : '', d: detail || '' };
  }

  function pickTeam(list) {
    const grp = { GK: [], DEF: [], MID: [], ATT: [] };
    list.forEach(function (x) {
      const pp = normPos(x.p);
      const g = pp === 'GK' ? 'GK' : /^(CB|LB|RB|LWB|RWB)$/.test(pp) ? 'DEF' : /^(CM|CDM|CAM|LM|RM)$/.test(pp) ? 'MID' : 'ATT';
      grp[g].push(x);
    });
    const need = { GK: 1, DEF: 4, MID: 3, ATT: 3 };
    let out = [];
    Object.keys(need).forEach(function (g) {
      grp[g].sort(function (a, b) { return b.s - a.s; });
      out = out.concat(grp[g].slice(0, need[g]).map(function (x) { return x.p; }));
    });
    return out;
  }

  function computeAwards(season, champs, cupWin, euroWin) {
    const A = { g: [], lg: {}, eu: [] };
    const d1 = CKEYS.map(function (k) { return COUNTRIES[k].d1; });
    const all = [];
    pool().forEach(function (p) {
      if (!p || !p.club || p.club === C.FREE) return;
      const lg = leagueOfClub(p.club);
      if (d1.indexOf(lg) < 0) return;
      const s = scoreOf(p, true);
      if (s < 0) return;
      let bonus = 0;
      if (champs[lg] === p.club) bonus += 3;
      if (euroWin.CL === p.club) bonus += 6; else if (euroWin.EL === p.club) bonus += 2.5; else if (euroWin.ECL === p.club) bonus += 1.5;
      if (cupWin[countryOf(lg)] === p.club) bonus += 1.2;
      all.push({ p: p, s: s + bonus, lg: lg, raw: s });
    });
    all.sort(function (a, b) { return b.s - a.s; });
    const gl = function (p) { let g = num(p.goals); EKEYS.forEach(function (k) { const e = S.ps[k] && S.ps[k][pid(p)]; if (e) g += e[0]; }); return g; };
    const asx = function (p) { let g = num(p.assists); EKEYS.forEach(function (k) { const e = S.ps[k] && S.ps[k][pid(p)]; if (e) g += e[1]; }); return g; };
    if (all.length) {
      const bo = all[0];
      A.g.push(awardEntry('bd', 'Zlatá lopta (Ballon d\'Or)', bo.p, gl(bo.p) + ' gólov, ' + asx(bo.p) + ' asistencií'));
      const second = all[1] ? all[1].p : null;
      if (second) A.g.push(awardEntry('bd2', 'Zlatá lopta – 2. miesto', second, ''));
      const young = all.filter(function (x) { return num(x.p.age) <= 21; })[0];
      if (young) A.g.push(awardEntry('kopa', 'Kopa Trophy (najlepší hráč do 21 rokov)', young.p, ''));
      const gk = all.filter(function (x) { return normPos(x.p) === 'GK'; })[0];
      if (gk) A.g.push(awardEntry('yashin', 'Yashin Trophy (brankár roka)', gk.p, ''));
      const byG = all.slice().sort(function (a, b) { return gl(b.p) - gl(a.p) || b.s - a.s; })[0];
      if (byG) A.g.push(awardEntry('muller', 'Gerd Müller Trophy (najlepší strelec roka)', byG.p, gl(byG.p) + ' gólov vo všetkých súťažiach'));
      const lgScorers = all.slice().sort(function (a, b) { return num(b.p.goals) - num(a.p.goals); })[0];
      if (lgScorers) A.g.push(awardEntry('boot', 'Zlatá kopačka (liga)', lgScorers.p, num(lgScorers.p.goals) + ' ligových gólov'));
      const pool10 = all.filter(function (x) { return gl(x.p) >= 6; });
      if (pool10.length) {
        const pk = pool10[Math.floor(rnd('pus|' + season) * Math.min(pool10.length, 25))];
        A.g.push(awardEntry('puskas', 'Puskásova cena (gól roka)', pk.p, 'Nezabudnuteľný gól sezóny'));
      }
      const fb = all.slice(0, 5);
      const fifa = fb[Math.floor(rnd('fifa|' + season) * Math.min(3, fb.length))];
      A.g.push(awardEntry('fifa', 'FIFA The Best (hráč)', fifa.p, ''));
      const pp = fb[Math.floor(rnd('pp|' + season) * Math.min(4, fb.length))];
      A.g.push(awardEntry('pp', 'Cena hráčov (Players\' Player)', pp.p, ''));
      const toy = pickTeam(all.slice(0, 120));
      A.g.push({ k: 'toy', l: 'Tím roka', team: toy.map(function (p) { return { n: p.name, c: p.club, pos: normPos(p) }; }) });
    }
    // klub a tréner roka
    let club = euroWin.CL || '';
    if (!club) { const w = Object.keys(champs).map(function (l) { return champs[l]; }).sort(function (a, b) { return strengthOf(b) - strengthOf(a); })[0]; club = w || ''; }
    if (club) {
      A.g.push({ k: 'club', l: 'Klub roka', n: club, c: '', d: euroWin.CL === club ? 'Víťaz Ligy majstrov' : 'Najlepšia sezóna' });
      A.g.push({ k: 'coach', l: 'Tréner roka', n: 'Tréner klubu ' + club, c: club, d: '' });
    }
    // ligové ocenenia
    d1.forEach(function (lg) {
      const k = countryOf(lg);
      const cl = clubsOf(lg);
      const xs = all.filter(function (x) { return x.lg === lg; });
      const E = [];
      if (xs.length) {
        const pl = xs.slice().sort(function (a, b) { return b.raw - a.raw; });
        E.push(awardEntry('mvp', 'Hráč sezóny', pl[0].p, ''));
        const yy = pl.filter(function (x) { return num(x.p.age) <= 21; })[0];
        if (yy) E.push(awardEntry('young', 'Mladý hráč sezóny', yy.p, ''));
        const sc = xs.slice().sort(function (a, b) { return num(b.p.goals) - num(a.p.goals); })[0];
        E.push(awardEntry('scorer', 'Najlepší strelec', sc.p, num(sc.p.goals) + ' gólov'));
        const as = xs.slice().sort(function (a, b) { return num(b.p.assists) - num(a.p.assists); })[0];
        E.push(awardEntry('assist', 'Najviac asistencií', as.p, num(as.p.assists) + ' asistencií'));
        const g2 = xs.filter(function (x) { return normPos(x.p) === 'GK'; }).sort(function (a, b) {
          const ca = num(S.cs[pid(a.p)]) + (lg === C.league() ? C.cleanSheets(a.p.id) : 0), cb = num(S.cs[pid(b.p)]) + (lg === C.league() ? C.cleanSheets(b.p.id) : 0);
          return cb - ca;
        })[0];
        if (g2) E.push(awardEntry('glove', 'Zlaté rukavice', g2.p, ((num(S.cs[pid(g2.p)]) + (lg === C.league() ? C.cleanSheets(g2.p.id) : 0))) + ' čistých kont'));
        const tos = pickTeam(xs.map(function (x) { return { p: x.p, s: x.raw }; }));
        E.push({ k: 'tos', l: 'Tím sezóny', team: tos.map(function (p) { return { n: p.name, c: p.club, pos: normPos(p) }; }) });
      }
      if (champs[lg]) E.push({ k: 'mgr', l: 'Tréner sezóny', n: 'Tréner klubu ' + champs[lg], c: champs[lg], d: 'Majster ligy' });
      const fair = cl.slice().sort(function (a, b) { return rnd('fp|' + lg + a + season) - rnd('fp|' + lg + b + season); })[0];
      if (fair) E.push({ k: 'fair', l: 'Fair-play cena', n: fair, c: fair, d: '' });
      A.lg[lg] = E;
    });
    // európske ocenenia
    EKEYS.forEach(function (id) {
      const ps = S.ps || {};
      const o = ps[id] || {};
      const ids = Object.keys(o);
      if (!ids.length) return;
      const byId = {};
      pool().forEach(function (p) { if (p) byId[pid(p)] = p; });
      const top = ids.slice().sort(function (a, b) { return o[b][0] - o[a][0] || o[b][1] - o[a][1]; })[0];
      if (top && byId[top]) A.eu.push(awardEntry(id + 'sc', EURO_COMPS[id].name + ' – najlepší strelec', byId[top], o[top][0] + ' gólov'));
      const best = ids.filter(function (x) { return o[x][2] >= 4; }).sort(function (a, b) { return (o[b][3] / o[b][2] + o[b][0] * 0.3) - (o[a][3] / o[a][2] + o[a][0] * 0.3); })[0];
      if (best && byId[best]) A.eu.push(awardEntry(id + 'mvp', EURO_COMPS[id].name + ' – hráč súťaže', byId[best], ''));
    });
    return A;
  }

  function finishSeason() {
    if (!lazyInit()) return;
    const season = C.season();
    if (S.doneSeason === season) return;
    ensureWorldSeason();
    advanceLeagues(1, true);
    CKEYS.forEach(function (k) {
      if (countryOf(C.league()) === k) return;
      const cup = worldCup(k);
      if (cup && !cup.winner) advanceCup(cup, 1, true);
    });
    advanceEuro(1, true);
    const champs = {}, moves = [];
    ALL_LEAGUES.forEach(function (lg) {
      const t = finalTable(lg);
      if (t.length) { S.prev[lg] = t; champs[lg] = t[0]; }
    });
    const cupWin = {};
    CKEYS.forEach(function (k) { const w = cupWinnerOf(k); if (w) cupWin[k] = w; });
    const ew = euroSummary();
    CKEYS.forEach(function (k) {
      const c = COUNTRIES[k];
      const t1 = S.prev[c.d1] || [], t2 = S.prev[c.d2] || [];
      const n = Math.min(PROMO, Math.floor(t1.length / 4), Math.floor(t2.length / 4));
      if (n < 1 || t1.length < 8) return;
      const down = t1.slice(t1.length - n), up = t2.slice(0, n);
      down.forEach(function (x) { moves.push({ club: x, from: c.d1, to: c.d2 }); });
      up.forEach(function (x) { moves.push({ club: x, from: c.d2, to: c.d1 }); });
    });
    S.moves = moves;
    S.awards[season] = computeAwards(season, champs, cupWin, ew);
    S.results[season] = { champs: champs, cups: cupWin, euro: ew, moves: moves.map(function (m) { return [m.club, m.from, m.to]; }), sup: {} };
    // správy
    ALL_LEAGUES.forEach(function (lg) {
      if (!champs[lg]) return;
      if (tierOf(lg) === 1 && lg !== C.league()) story('league', champs[lg] + ' vyhral ' + lg, 'Majster ligy ' + lg + ' pre sezónu ' + C.seasonLabel(season) + '.', lg === C.league() ? 7 : 5, champs[lg], champs[lg] === me());
    });
    moves.forEach(function (m) {
      if (m.to === COUNTRIES[countryOf(m.to)].d1 && tierOf(m.to) === 1) story('league', m.club + ' postupuje do ' + m.to, 'Po sezóne sa vracia medzi elitu.', m.club === me() ? 8 : 3.2, m.club, m.club === me());
      else story('league', m.club + ' zostupuje do ' + m.to, 'Po sezóne klub spadol z ' + m.from + '.', m.club === me() ? 8 : 3.4, m.club, m.club === me());
    });
    const A = S.awards[season];
    (A.g || []).forEach(function (a) {
      if (a.k === 'bd') story('award', a.n + ' získal Zlatú loptu!', a.c + ' • ' + a.d, 9, a.c, a.c === me());
      else if (a.k === 'kopa' || a.k === 'yashin' || a.k === 'muller' || a.k === 'fifa') story('award', a.l + ': ' + a.n, a.c, 5, a.c, a.c === me());
    });
    const myL = A.lg && A.lg[C.league()];
    (myL || []).forEach(function (a) {
      if (a.k === 'mvp' || a.k === 'scorer' || a.k === 'young' || a.k === 'glove') story('award', C.league() + ' – ' + a.l + ': ' + a.n, (a.c || '') + (a.d ? ' • ' + a.d : ''), 4, a.c, a.c === me());
    });
    S.doneSeason = season;
    S.cs = {};
    C.save();
  }

  function resetSeasonStats() {
    const keep = ALL_LEAGUES;
    pool().forEach(function (p) {
      if (!p || !p.club || p.club === C.FREE) return;
      if (keep.indexOf(leagueOfClub(p.club)) < 0) return;
      p.goals = 0; p.assists = 0; p.appearances = 0; p.apps = 0; p.ratingSum = 0; p.avgRating = 6.7;
    });
  }

  function applyMoves() {
    const ms = S.moves || [];
    const mine = me();
    ms.forEach(function (m) { setClubLeague(m.club, m.to); });
    if (ms.some(function (m) { return m.club === mine; })) {
      const mv = ms.find(function (m) { return m.club === mine; });
      try { state.league = mv.to; } catch (e) {}
    }
    S.moves = [];
    invalidateReg();
    C.resetLeagues();
  }

  function superCups() {
    const prevSeason = C.season() - 1;
    const R = S.results[prevSeason];
    if (!R || R.supDone) return;
    R.supDone = 1;
    CKEYS.forEach(function (k) {
      const c = COUNTRIES[k];
      const champ = R.champs[c.d1];
      let cw = R.cups[k] || '';
      if (!champ) return;
      let other = cw && cw !== champ ? cw : ((S.prev[c.d1] || [])[1] || '');
      if (!other || other === champ || !leagueOfClub(other)) return;
      const t = { a: champ, b: other };
      playTie(t, 'sup|' + k + '|' + prevSeason);
      R.sup[k] = t.w;
      story('cup', t.w + ' vyhral ' + c.sup, t.a + ' ' + t.hg + ':' + t.ag + ' ' + t.b + (t.pen ? ' (pen. ' + t.pen.a + ':' + t.pen.b + ')' : ''), 4.2, t.w, t.w === me() || t.a === me() || t.b === me());
      if (t.w === me()) { pay(1500000); }
    });
    if (R.euro.CL && R.euro.EL && R.euro.CL !== R.euro.EL) {
      const t = { a: R.euro.CL, b: R.euro.EL };
      playTie(t, 'usc|' + prevSeason);
      R.sup.UEFA = t.w;
      story('cup', t.w + ' vyhral Superpohár UEFA', t.a + ' ' + t.hg + ':' + t.ag + ' ' + t.b + (t.pen ? ' (pen. ' + t.pen.a + ':' + t.pen.b + ')' : ''), 5, t.w, t.w === me());
      if (t.w === me()) pay(3000000);
    }
  }

  // ---------- HÁČIKY ----------

  function tick() {
    if (!lazyInit()) return;
    const len = C.scheduleLen();
    const frac = len ? clamp(C.roundIdx() / len, 0, 1) : 0;
    ensureWorldSeason();
    advanceLeagues(frac, false);
    CKEYS.forEach(function (k) {
      if (countryOf(C.league()) === k) return;
      const cup = worldCup(k);
      if (cup && !cup.winner) advanceCup(cup, frac, false);
    });
    advanceEuro(frac, false);
  }

  function zoneOf(i, total) {
    const lg = C.league();
    const inf = LEAGUE_INFO[lg];
    if (!inf) return '';
    const c = COUNTRIES[inf.key];
    const canMove = clubsOf(inf.tier === 1 ? c.d2 : c.d1).length >= 8;
    if (inf.tier === 1) {
      if (i < c.cl) return 'zcl';
      if (i < c.cl + c.el) return 'zel';
      if (i < c.cl + c.el + c.ecl) return 'zecl';
      if (canMove && i >= total - PROMO) return 'zdn';
      return '';
    }
    if (canMove && i < PROMO) return 'zup';
    if (i >= total - PROMO) return 'zdn';
    return '';
  }

  function legend() {
    const inf = LEAGUE_INFO[C.league()];
    if (!inf) return '';
    if (inf.tier === 1) return 'Modrá: Liga majstrov • Oranžová: Európska liga • Zelená: Konferenčná liga • Červená: zostup do ' + COUNTRIES[inf.key].d2;
    return 'Zelená: postup do ' + COUNTRIES[inf.key].d1 + ' • Červená: zostup';
  }

  function cupClubsHook() {
    const k = countryOf(C.league());
    if (!k) return null;
    const list = cupClubsFor(k);
    return list.length >= 8 ? list : null;
  }

  // ---------- ROZHRANIE PRE u6 ----------

  function mineQualified() { if (!lazyInit()) return false; buildEuro(); return !!myComp(); }
  function mineText() {
    if (!lazyInit()) return '';
    buildEuro();
    const c = myComp();
    if (!c) return '';
    const n = EURO_COMPS[c.id].name;
    if (c.winner === me()) return n + ': VÍŤAZ!';
    return n + ': ' + c.mine.stage + '.';
  }
  function reached(what) {
    if (!lazyInit()) return { ok: false, txt: '—' };
    buildEuro();
    const c = myComp();
    if (!c) return { ok: false, txt: '—' };
    if (what === 'win') return { ok: c.winner === me(), txt: c.winner === me() ? 'Víťaz' : c.mine.out ? 'Vypadol' : 'Prebieha' };
    const inQf = (c.ko.qf || []).some(function (t) { return t.a === me() || t.b === me(); }) || c.winner === me();
    return { ok: inQf, txt: c.mine.stage };
  }

  // =====================================================================
  //  ETAPA B: DYNAMICKÁ HODNOTA HRÁČOV, ŠTATISTIKY KÁDRA
  // =====================================================================

  const origEstimate = typeof window.estimateValue === 'function' ? window.estimateValue : null;
  const AGE_CURVE = [[16, 1.9], [19, 1.75], [21, 1.55], [23, 1.35], [25, 1.15], [27, 1.0], [29, 0.82], [31, 0.62], [33, 0.42], [36, 0.25], [40, 0.15]];

  function ageFactor(age) {
    if (age <= AGE_CURVE[0][0]) return AGE_CURVE[0][1];
    for (let i = 1; i < AGE_CURVE.length; i++) {
      if (age <= AGE_CURVE[i][0]) {
        const a = AGE_CURVE[i - 1], b = AGE_CURVE[i];
        return a[1] + (b[1] - a[1]) * (age - a[0]) / (b[0] - a[0]);
      }
    }
    return AGE_CURVE[AGE_CURVE.length - 1][1];
  }

  function dynValue(p) {
    const ovr = num(p.ovr);
    if (!ovr) return origEstimate ? origEstimate(p) : 100000;
    const age = num(p.age) || 26;
    const pot = Math.max(ovr, num(p.potential) || ovr);
    let v = Math.pow(Math.max(1, ovr - 45), 3) * 1200 * ageFactor(age);
    if (age <= 26 && pot > ovr) v *= 1 + Math.min(0.5, (pot - ovr) * 0.012 * clamp((27 - age) / 6, 0, 1.2));
    v *= 1 + (clamp(num(p.form) || 75, 40, 99) - 75) * 0.004;
    const apps = num(p.apps);
    if (apps >= 5 && num(p.ratingSum) > 0) v *= clamp(1 + (num(p.ratingSum) / apps - 6.7) * 0.1, 0.85, 1.15);
    const pos = String(p.pos || '').toUpperCase();
    if (pos === 'GK') v *= 0.85; else if (/^(ST|CF|LW|RW)$/.test(pos)) v *= 1.07;
    return Math.max(100000, Math.round(v / 100000) * 100000);
  }

  window.estimateValue = function (p) { return dynValue(p); };

  function updatePrices() {
    const rid = C.season() * 1000 + C.roundIdx();
    if (S.vround === rid) return;
    S.vround = rid;
    const mine = me();
    pool().forEach(function (p) {
      if (!p || !p.club || p.club === 'Ukončili kariéru' || p.club === 'Akadémia') return;
      const v = dynValue(p);
      const old = num(p.price) || v;
      p.price = Math.max(100000, Math.round((old * 0.65 + v * 0.35) / 100000) * 100000);
      if (p.club === mine) {
        const h = S.vh[pid(p)] || (S.vh[pid(p)] = []);
        h.push([rid, p.price]);
        if (h.length > 48) h.shift();
      }
    });
  }

  hook('onRound', function () { if (lazyInit()) updatePrices(); });
  hook('onPlayerMatch', function (p, r) {
    if (!p) return;
    const id = pid(p);
    const a = S.pr[id] || (S.pr[id] = []);
    a.push(Number(Number(r).toFixed(1)));
    if (a.length > 10) a.shift();
    S.mn[id] = num(S.mn[id]) + 85;
  });
  hook('onRollover', function () { S.mn = {}; S.pr = {}; });

  function chgOf(id) {
    const h = S.vh[id];
    if (!h || h.length < 2) return 0;
    const a = h[Math.max(0, h.length - 6)][1], b = h[h.length - 1][1];
    return a ? (b - a) / a : 0;
  }

  API.squadExtra = function (p) {
    const id = pid(p);
    const last = (S.pr[id] || []).slice(-5);
    const chips = last.length ? last.map(function (r) { const c = r >= 7.5 ? 'great' : r >= 6.8 ? 'good' : r >= 6.2 ? 'mid' : 'bad'; return '<span class="u6-rc ' + c + '">' + r.toFixed(1) + '</span>'; }).join('') : '—';
    const ch = chgOf(id);
    const chTxt = Math.abs(ch) < 0.005 ? '<small>0 %</small>' : '<span style="color:' + (ch > 0 ? '#4ee08a' : '#ff8a80') + '">' + (ch > 0 ? '▲ +' : '▼ ') + (ch * 100).toFixed(0) + ' %</span>';
    return { min: num(S.mn[id]) || 0, last5: chips, val: esc(fm(p.price)), chg: chTxt };
  };

  API.valueChart = function (id) {
    const h = S.vh[String(id)];
    if (!h || h.length < 2) return '<div class="u6-sec"><div class="u6-h">Vývoj hodnoty</div><div class="u6-dim">Graf sa vytvorí po niekoľkých kolách.</div></div>';
    const vs = h.map(function (x) { return x[1]; });
    const mn = Math.min.apply(null, vs), mx = Math.max.apply(null, vs);
    const W = 300, Hh = 80, rng = Math.max(1, mx - mn);
    const pts = vs.map(function (v, i) { return (4 + i * (W - 8) / (vs.length - 1)).toFixed(1) + ',' + (Hh - 8 - (v - mn) / rng * (Hh - 16)).toFixed(1); }).join(' ');
    const last = vs[vs.length - 1], first = vs[0];
    return '<div class="u6-sec"><div class="u6-h">Vývoj hodnoty</div><svg viewBox="0 0 ' + W + ' ' + Hh + '" style="width:100%;background:#0e1520;border-radius:8px"><polyline fill="none" stroke="' + (last >= first ? '#4ee08a' : '#ff8a80') + '" stroke-width="2" points="' + pts + '"/></svg>' +
      '<div class="u6-dim">Min ' + esc(fm(mn)) + ' • Max ' + esc(fm(mx)) + ' • Teraz ' + esc(fm(last)) + ' (' + (last >= first ? '+' : '') + Math.round((last - first) / Math.max(1, first) * 100) + ' % od začiatku)</div></div>';
  };

  // =====================================================================
  //  ETAPA C: MÔJ KLUB (marketing, vylepšenia, médiá), ROZHOVORY
  // =====================================================================

  const UP = {
    fan: { n: 'Fanzóna', max: 3, cost: [3e6, 7e6, 14e6], time: [30, 45, 60], d: 'Týždenný príjem z občerstvenia a suvenírov, rastie obľúbenosť klubu.' },
    museum: { n: 'Múzeum klubu', max: 1, cost: [6e6], time: [60], d: 'Vstupné a suveníry, malý nárast obľúbenosti.' },
    vip: { n: 'VIP boxy', max: 3, cost: [5e6, 10e6, 18e6], time: [40, 60, 80], d: 'Vyššie príjmy zo vstupeniek na domácich zápasoch.' },
    park: { n: 'Parkovisko', max: 2, cost: [2e6, 5e6], time: [25, 40], d: 'Viac divákov a príjem z parkovania.' },
    fit: { n: 'Fitness centrum', max: 3, cost: [4e6, 9e6, 16e6], time: [35, 50, 70], d: 'Menej zranení a pomalšie rastúca únava hráčov.' },
    ana: { n: 'Analytické oddelenie', max: 3, cost: [3e6, 8e6, 15e6], time: [30, 45, 60], d: 'Mierne zvyšuje silu tímu a presnosť skautských správ.' },
    scout: { n: 'Skautská sieť', max: 3, cost: [4e6, 9e6, 16e6], time: [30, 45, 60], d: 'Lepší skauti a viac nájdených talentov.' },
    youth: { n: 'Mládežnícke zariadenie', max: 3, cost: [5e6, 11e6, 20e6], time: [40, 60, 80], d: 'Kvalitnejšie talenty v akadémii a rýchlejší rast mladých.' }
  };
  const UP_KEYS = ['fan', 'museum', 'vip', 'park', 'fit', 'ana', 'scout', 'youth'];

  const CAMPS = {
    media: { n: 'Mediálna kampaň', cost: 1.5e6, rounds: 6, d: 'Obľúbenosť klubu rastie každé kolo.' },
    merch: { n: 'Predaj dresov', cost: 2e6, rounds: 8, d: 'Týždenný príjem z predaja dresov a suvenírov.' },
    fans: { n: 'Deň s fanúšikmi', cost: 0.8e6, rounds: 1, d: 'Jednorazový skok obľúbenosti.' },
    tour: { n: 'Medzinárodné turné', cost: 5e6, rounds: 10, d: 'Dlhodobý rast obľúbenosti a nové príjmy zo zahraničia.' },
    kids: { n: 'Futbal pre deti', cost: 1e6, rounds: 6, d: 'Nová generácia fanúšikov; pomaly rastie obľúbenosť.' }
  };

  function f7() { const f = u7(); return f && f.state ? f.state() : null; }
  function upLvl(k) { return num(S.club.up[k]); }
  function addPop(d) { const x = f7(); if (x) x.pop = clamp(num(x.pop) + d, 0, 100); }

  function spendClub(cost, label) {
    if (C.budget() < cost) { C.toast('Nemáš dosť peňazí (' + fm(cost) + ').'); return false; }
    C.finAdd('signings', -C.change(-cost));
    return true;
  }

  window.u8Upgrade = function (k) {
    const d = UP[k];
    if (!d || !lazyInit()) return;
    const lvl = upLvl(k);
    const busy = S.club.build.some(function (b) { return b.k === k; });
    if (busy) { C.toast('Táto stavba už prebieha.'); return; }
    if (lvl >= d.max) { C.toast('Najvyššia úroveň.'); return; }
    if (!spendClub(d.cost[lvl], d.n)) return;
    S.club.build.push({ k: k, to: lvl + 1, done: dayAbs() + d.time[lvl] });
    story('club', 'Začala stavba: ' + d.n + ' (úroveň ' + (lvl + 1) + ')', 'Hotovo o ' + d.time[lvl] + ' dní. Investícia ' + fm(d.cost[lvl]) + '.', 2.5, me(), true);
    save(); draw();
  };

  window.u8Camp = function (k) {
    const d = CAMPS[k];
    if (!d || !lazyInit()) return;
    if (S.club.camp.some(function (c) { return c.k === k; })) { C.toast('Kampaň už beží.'); return; }
    if (!spendClub(d.cost, d.n)) return;
    if (k === 'fans') { addPop(2.5); story('club', 'Deň s fanúšikmi sa vydaril', 'Obľúbenosť klubu rastie.', 2, me(), true); }
    else S.club.camp.push({ k: k, left: d.rounds });
    save(); draw();
  };

  window.u8Stadium = function () {
    if (!lazyInit()) return;
    if (S.club.stad) { C.toast('Projekt už beží alebo je dokončený.'); return; }
    const cost = 120e6;
    if (!spendClub(cost, 'Nový štadión')) return;
    S.club.stad = { start: dayAbs(), done: dayAbs() + 220, fin: 0 };
    story('club', 'Klub spustil projekt nového štadióna', 'Investícia ' + fm(cost) + '. Kapacita sa zvýši o 35 %.', 5, me(), true);
    save(); draw();
  };

  function clubDay() {
    const now = dayAbs();
    S.club.build = S.club.build.filter(function (b) {
      if (now < b.done) return true;
      S.club.up[b.k] = b.to;
      story('club', 'Dokončené: ' + UP[b.k].n + ' (úroveň ' + b.to + ')', '', 3, me(), true);
      if (b.k === 'fan' || b.k === 'museum') addPop(1.5);
      return false;
    });
    const sd = S.club.stad;
    if (sd && !sd.fin && now >= sd.done) {
      sd.fin = 1;
      const x = f7();
      if (x) x.cap = Math.round(num(x.cap) * 1.35);
      addPop(4);
      story('club', 'Nový štadión je dokončený!', 'Kapacita sa zvýšila na ' + (x ? Math.round(num(x.cap)).toLocaleString('sk-SK') : '—') + ' miest.', 7, me(), true);
    }
  }

  hook('onDay', function () { if (lazyInit()) clubDay(); return ''; });

  hook('onRound', function (ctx) {
    if (!lazyInit() || !ctx || ctx.kind !== 'league') return;
    S.club.camp = S.club.camp.filter(function (c) {
      if (c.k === 'media') addPop(0.35);
      else if (c.k === 'tour') addPop(0.3);
      else if (c.k === 'kids') addPop(0.2);
      else if (c.k === 'merch') { const g = C.change(110000 + 8000 * num((f7() || {}).pop) / 5); C.finAdd('income', g); }
      if (c.k === 'tour') { const g = C.change(180000); C.finAdd('income', g); }
      c.left -= 1;
      if (c.left <= 0) { story('club', 'Kampaň „' + CAMPS[c.k].n + '“ skončila', '', 1.5, me(), true); return false; }
      return true;
    });
  });

  hook('weekly', function (ctx) {
    if (!lazyInit() || !ctx || ctx.kind !== 'league') return;
    const inc = upLvl('fan') * 70000 + upLvl('museum') * 55000;
    if (inc > 0) { const g = C.change(inc); C.finAdd('income', g); }
    if (upLvl('fan') + upLvl('museum') > 0) addPop(0.05 * (upLvl('fan') + upLvl('museum')));
  });
  hook('gateAdj', function (kind, gate) {
    if (!lazyInit() || kind !== 'league' || !(gate > 0)) return 0;
    return gate * (0.07 * upLvl('vip') + 0.025 * upLvl('park'));
  });
  hook('injuryScale', function () { return lazyInit() ? 1 - 0.06 * upLvl('fit') : 1; });
  hook('matchMods', function (a) { return lazyInit() && upLvl('fit') ? { fat: 1 - 0.025 * upLvl('fit') } : null; });
  hook('strengthMod', function (club) { return lazyInit() && club === me() ? 0.12 * upLvl('ana') : 0; });

  API.upLevel = upLvl;

  // ---------- ROZHOVORY ----------

  const IV_Q = {
    W: ['Gratulujem k víťazstvu. Čo rozhodlo zápas?', 'Ako hodnotíte výkon tímu?', 'Čo vás čaká v ďalšom kole?'],
    D: ['Remíza – ste spokojný s bodom?', 'Čo vám dnes chýbalo na víťazstvo?', 'Ako sa pozeráte na ďalší zápas?'],
    L: ['Prehra. Čo sa stalo na ihrisku?', 'Ako motivujete tím po takomto výsledku?', 'Bude potrebné niečo zmeniť v zostave?']
  };
  const IV_A = {
    W: [
      ['Chlapci odviedli skvelú prácu, držali sme plán a využili šance.', 'Tímový výkon bol dnes kľúčový. Každý bojoval jeden za druhého.', 'Dokázali sme byť efektívni vo chvíľach, keď to bolo treba.'],
      ['Som spokojný, ale vždy sa dá zlepšiť. Budeme pracovať ďalej.', 'Výkon bol dobrý, hlavne v defenzíve sme boli disciplinovaní.', 'Vidieť, že tréning prináša ovocie, a to ma teší.'],
      ['Sústredíme sa na ďalší zápas. Nechceme pokaziť dobrú sériu.', 'Pripravíme sa poctivo, nič nepodceníme.', 'Ďalší súper bude náročný, ale veríme vo svoje schopnosti.']
    ],
    D: [
      ['Je to prijateľný výsledok, ale chceli sme viac.', 'Bod berieme, súper hral dobre. Mohli sme ale rozhodnúť.', 'Zápas bol vyrovnaný, remíza je asi spravodlivá.'],
      ['Chýbala nám posledná prihrávka a trochu šťastia.', 'V koncovke sme neboli dosť presní.', 'Mali sme viac držať loptu a nestratiť sústredenie.'],
      ['Okamžite sa pustíme do práce a pripravíme sa na ďalší súboj.', 'Musíme sa vrátiť k víťazstvám, je to o dennej práci.', 'Rozoberieme zápas a zlepšíme detaily.']
    ],
    L: [
      ['Bola to slabšia chvíľa, súper nás potrestal za chyby.', 'Neodviedli sme to, čo sme chceli. Beriem to na seba.', 'Dnes bol súper lepší, to treba uznať.'],
      ['Spolu sa z toho dostaneme, tím je pevný.', 'Bude to o práci a pokore. Hlavu hore a ideme ďalej.', 'Hráči vedia, že to nestačilo. Odpovedia na ihrisku.'],
      ['Rozhodnem sa podľa tréningov a kondície hráčov.', 'Možno zmeny prídu, uvidíme počas týždňa.', 'Verím mojim hráčom, ale nechávam si všetky možnosti.']
    ]
  };

  hook('onMatchEnd', function (ctx) {
    if (!lazyInit() || !ctx) return;
    S.club.ivp = null;
    if (ctx.kind !== 'league' && ctx.kind !== 'cup') return;
    if (rnd('iv|' + dayAbs() + '|' + C.season()) > 0.38) return;
    const best = ctx.best ? C.find(ctx.best.id) : null;
    S.club.ivp = { d: dayAbs(), res: ctx.res, mg: ctx.myGoals, og: ctx.oppGoals, opp: ctx.opp, best: best ? best.name : '' };
    drawIv();
  });

  function ivText(p) {
    const r = IV_Q[p.res] ? p.res : 'D';
    const out = [];
    for (let i = 0; i < 3; i++) {
      const a = IV_A[r][i][Math.floor(rnd('ivA|' + p.d + '|' + i) * IV_A[r][i].length)];
      let ans = a;
      if (i === 1 && p.best && r !== 'L') ans = a + ' Vyzdvihol by som ' + p.best + '.';
      out.push([IV_Q[r][i], ans]);
    }
    return out;
  }

  window.u8IvAccept = function () {
    const p = S.club.ivp;
    if (!p) return;
    const txt = ivText(p);
    S.club.ivs.unshift({ d: p.d, s: C.season(), opp: p.opp, sc: p.mg + ':' + p.og, res: p.res, qa: txt });
    if (S.club.ivs.length > 20) S.club.ivs.length = 20;
    S.club.ivShow = 0;
    S.club.ivp = null;
    story('my', 'Rozhovor po zápase s ' + p.opp, txt[0][1], 1.6, me(), true);
    save(); drawIv(); draw();
  };
  window.u8IvDecline = function () { S.club.ivp = null; S.club.ivShow = -1; save(); drawIv(); };
  window.u8IvClose = function () { S.club.ivShow = -1; drawIv(); };

  function drawIv() {
    let el = document.getElementById('u8-iv');
    if (!el) { el = document.createElement('div'); el.id = 'u8-iv'; document.body.appendChild(el); }
    const ready = !!(st() && st().players && C.hasState());
    if (!ready || !lazyInit()) { el.style.display = 'none'; return; }
    let html = '';
    const p = S.club.ivp;
    if (S.club.ivShow >= 0 && S.club.ivs[S.club.ivShow]) {
      const v = S.club.ivs[S.club.ivShow];
      html = '<div class="u8-ivh">🎤 Rozhovor po zápase proti ' + esc(v.opp) + ' (' + esc(v.sc) + ')</div>' + v.qa.map(function (q) { return '<div class="u8-q">' + esc(q[0]) + '</div><div class="u8-a">' + esc(q[1]) + '</div>'; }).join('') + '<div class="u8-ivb"><button type="button" class="u8-ivbtn" onclick="u8IvClose()">Zavrieť</button></div>';
    } else if (p) {
      html = '<div class="u8-ivh">🎤 Novinár žiada rozhovor</div><div>Po zápase proti ' + esc(p.opp) + ' (' + p.mg + ':' + p.og + ') sa ťa chce spýtať pár otázok. Rozhovor je dobrovoľný a nemá vplyv na povesť.</div><div class="u8-ivb"><button type="button" class="u8-ivbtn go" onclick="u8IvAccept()">Prijať</button><button type="button" class="u8-ivbtn" onclick="u8IvDecline()">Odmietnuť</button></div>';
    }
    el.innerHTML = html;
    el.style.display = html ? 'block' : 'none';
  }

  CSS.push(`
    #u8-iv{display:none;position:fixed;left:10px;right:10px;top:12px;max-width:520px;margin:auto;z-index:100000;background:#10202e;border:2px solid #6a3fb5;border-radius:14px;padding:12px;color:#e6edf3;font-size:13px;box-shadow:0 10px 30px rgba(0,0,0,.6);}
    #u8-iv .u8-ivh{font-weight:800;margin-bottom:6px;} #u8-iv .u8-q{color:#a5b1c5;margin-top:8px;font-size:12px;} #u8-iv .u8-a{margin:2px 0 4px;font-weight:600;}
    #u8-iv .u8-ivb{display:flex;gap:8px;margin-top:10px;} button.u8-ivbtn{flex:1;margin:0;padding:9px;border-radius:9px;background:#26344a;color:#fff;border:1px solid #35435a;font-weight:700;} button.u8-ivbtn.go{background:#6a3fb5;border-color:#8a63e0;}
    .u8-up{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid #1d2a3d;font-size:13px;} .u8-up small{color:#8b9bb3;display:block;}
    button.u8-go{width:auto;margin:0;padding:7px 12px;font-size:12px;border-radius:8px;background:#8a63e0;color:#fff;border:0;font-weight:700;} button.u8-go:disabled{opacity:.45;}
    .u8-lv i{display:inline-block;width:12px;height:8px;background:#26344a;margin-left:2px;border-radius:2px;} .u8-lv i.on{background:#8a63e0;}
    .u8-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:6px 0;} .u8-grid>div{background:#0e1520;border-radius:8px;padding:7px;text-align:center;} .u8-grid b{display:block;font-size:14px;} .u8-grid small{color:#8b9bb3;font-size:10px;}
  `);

  function lvDots(l, max) { let h = '<span class="u8-lv">'; for (let i = 1; i <= max; i++) h += '<i class="' + (i <= l ? 'on' : '') + '"></i>'; return h + '</span>'; }

  function clubOv() {
    const x = f7() || {};
    let html = '<div class="u8-grid"><div><b>' + Math.round(num(x.pop)) + ' / 100</b><small>Obľúbenosť</small></div><div><b>' + (x.cap ? Math.round(num(x.cap)).toLocaleString('sk-SK') : '—') + '</b><small>Kapacita</small></div><div><b>' + esc(fm(C.budget())) + '</b><small>Rozpočet</small></div></div>';
    html += '<div class="u8-sec"><div class="u8-h">Vylepšenia klubu</div>' + UP_KEYS.map(function (k) { const l = upLvl(k); return '<div class="u8-row"><span>' + esc(UP[k].n) + '</span>' + lvDots(l, UP[k].max) + '</div>'; }).join('') + '</div>';
    if (S.club.build.length) html += '<div class="u8-sec"><div class="u8-h">Prebiehajúce stavby</div>' + S.club.build.map(function (b) { return '<div class="u8-row"><span>' + esc(UP[b.k].n) + ' → ' + b.to + '</span><small>ešte ' + Math.max(0, b.done - dayAbs()) + ' dní</small></div>'; }).join('') + '</div>';
    if (S.club.camp.length) html += '<div class="u8-sec"><div class="u8-h">Beží kampaň</div>' + S.club.camp.map(function (c) { return '<div class="u8-row"><span>' + esc(CAMPS[c.k].n) + '</span><small>' + c.left + ' kôl</small></div>'; }).join('') + '</div>';
    if (S.club.stad) html += '<div class="u8-sec"><div class="u8-h">Nový štadión</div>' + (S.club.stad.fin ? 'Dokončený.' : 'Stavba – ešte ' + Math.max(0, S.club.stad.done - dayAbs()) + ' dní.') + '</div>';
    html += '<div class="u8-dim">Finančný prehľad, sponzori a banka sú v paneli 📰 Svet.</div>';
    return html;
  }

  function clubUp() {
    let html = '<div class="u8-dim">Rozpočet: ' + esc(fm(C.budget())) + '. Vylepšenia sa staviam niekoľko dní a platia sa hneď.</div>';
    html += UP_KEYS.map(function (k) {
      const d = UP[k], l = upLvl(k), busy = S.club.build.some(function (b) { return b.k === k; });
      const next = l < d.max ? d.cost[l] : 0;
      return '<div class="u8-up"><div><b>' + esc(d.n) + '</b> ' + lvDots(l, d.max) + '<small>' + esc(d.d) + '</small></div>' +
        (l >= d.max ? '<small>max.</small>' : '<button type="button" class="u8-go" ' + (busy ? 'disabled' : '') + ' onclick="u8Upgrade(\'' + k + '\')">' + (busy ? 'stavba…' : fm(next)) + '</button>') + '</div>';
    }).join('');
    html += '<div class="u8-up"><div><b>Nový štadión</b><small>Projekt na 220 dní, +35 % kapacity.</small></div>' + (S.club.stad ? '<small>' + (S.club.stad.fin ? 'hotovo' : 'prebieha') + '</small>' : '<button type="button" class="u8-go" onclick="u8Stadium()">' + fm(120e6) + '</button>') + '</div>';
    return html;
  }

  function clubMkt() {
    let html = '<div class="u8-dim">Kampane zvyšujú obľúbenosť klubu alebo prinášajú príjmy. Beh kampane sa počíta v kolách ligy.</div>';
    html += Object.keys(CAMPS).map(function (k) {
      const d = CAMPS[k], on = S.club.camp.find(function (c) { return c.k === k; });
      return '<div class="u8-up"><div><b>' + esc(d.n) + '</b><small>' + esc(d.d) + ' (' + d.rounds + (d.rounds === 1 ? ' deň' : ' kôl') + ')</small></div>' +
        (on ? '<small>beží (' + on.left + ')</small>' : '<button type="button" class="u8-go" onclick="u8Camp(\'' + k + '\')">' + fm(d.cost) + '</button>') + '</div>';
    }).join('');
    return html;
  }

  function clubMedia() {
    const list = S.club.ivs || [];
    if (!list.length) return '<div class="u8-dim">Zatiaľ žiadny rozhovor. Po zápase sa ti môže ozvať novinár – prijať ho nemusíš.</div>';
    return list.map(function (v) {
      return '<div class="u8-sec"><div class="u8-h">Rozhovor po zápase proti ' + esc(v.opp) + ' (' + esc(v.sc) + ')</div>' + v.qa.map(function (q) { return '<div class="u8-dim">' + esc(q[0]) + '</div><div>' + esc(q[1]) + '</div>'; }).join('') + '</div>';
    }).join('');
  }

  addTab('ov', 'Prehľad', clubOv, 10, 'club');
  addTab('mkt', 'Marketing', clubMkt, 11, 'club');
  addTab('upg', 'Vylepšenia', clubUp, 12, 'club');
  addTab('media', 'Médiá', clubMedia, 13, 'club');
  API.drawIv = drawIv;

  // =====================================================================
  //  ETAPA D: SKAUTING (50 KRAJÍN), AKADÉMIA, AGENTI, ZDRAVIE, DERBY, REPREZENTAČNÉ PRESTÁVKY, AI PRESTUPY
  // =====================================================================

  // 50 najlepších futbalových krajín (podľa rankingu) s typickými menami
  const NATIONS_RAW = [
    'ARG|Argentína|Lautaro Matías Nicolás Facundo Thiago Julián Franco Agustín Bruno Joaquín Santiago Tomás|Gómez Fernández Rodríguez Martínez Sosa Acosta Benítez Romero Álvarez Molina Ledesma Ibarra Paz Cabrera Ojeda Peralta Villalba Domínguez',
    'FRA|Francúzsko|Kylian Théo Lucas Hugo Antoine Mathis Enzo Rayan Maxime Nolan Yanis Lenny|Dubois Moreau Laurent Lefèvre Girard Bonnet Dupont Fontaine Rousseau Blanc Chevalier Morel Faure Mercier Lambert Perrin Colin Clément',
    'ESP|Španielsko|Pablo Álvaro Hugo Iker Adrián Marc Unai Aitor Sergio Dani Raúl Jon|Navarro Ortega Serrano Gil Castro Vega Iglesias Ramos Herrero Medina Cano Prieto Lozano Guerrero Soler Marín Crespo Pascual',
    'ENG|Anglicko|Jack Harry Oliver Charlie Jude Tyler Ben Callum Mason Reece Kobbie Declan|Walker Thompson Hughes Foster Palmer Bennett Barnes Fletcher Hartley Carter Mitchell Parker Collins Watson Brooks Cooper Hayes Dawson',
    'BRA|Brazília|Gabriel Matheus Vinícius Rodrygo Endrick Lucas Bruno Caio Pedro Rafael Wesley Igor|Silva Santos Oliveira Souza Pereira Costa Ribeiro Carvalho Almeida Barbosa Cardoso Teixeira Moreira Rocha Freitas Araújo Nascimento Lopes',
    'POR|Portugalsko|João Rúben Diogo Tiago Gonçalo Nuno Rafael Pedro Duarte Francisco Bernardo Vítor|Ferreira Gomes Pinto Mendes Carvalho Correia Teixeira Cardoso Lourenço Matos Ramalho Barros Tavares Monteiro Moura Antunes Borges Faria',
    'NED|Holandsko|Daan Sem Jesse Noah Luuk Bram Ryan Teun Xavi Mees Tijjani Stijn|de_Vries Bakker Jansen Visser Smit Mulder Bos Vos Peters Hendriks Dekker Brouwer Dijkstra Kuipers Veenstra Hoekstra Willems Maas',
    'BEL|Belgicko|Arthur Lars Jérémy Yannick Thibaut Dries Kevin Romeo Leandro Amadou Matteo Wout|Peeters Maes Janssens Claes Willems Jacobs Mertens Goossens Wouters Lambrecht Hermans Dumont Vandenberghe De_Smet Aerts Michiels Smets',
    'ITA|Taliansko|Lorenzo Matteo Alessandro Federico Giacomo Riccardo Nicolò Davide Samuele Tommaso Edoardo Marco|Rossi Ferrari Esposito Bianchi Romano Colombo Ricci Marino Greco Bruno Gallo Conti De_Luca Costa Giordano Mancini Rizzo Lombardi',
    'GER|Nemecko|Jamal Florian Leon Lukas Felix Niklas Jonas Tim Moritz Kai Noel Paul|Müller Schmidt Schneider Fischer Weber Wagner Becker Hoffmann Koch Richter Klein Wolf Neumann Schwarz Zimmermann Braun Krüger Hartmann',
    'CRO|Chorvátsko|Luka Ivan Josip Marko Mateo Dominik Petar Nikola Filip Duje Borna Karlo|Kovačić Horvat Babić Marić Jurić Novak Knežević Vidović Perišić Matić Tomić Pavlović Lovren Šimić Kramarić Bogdan Vuković Mikulić',
    'MAR|Maroko|Achraf Hakim Youssef Sofyan Bilal Ayoub Amine Zakaria Ilias Yassine Reda Soufiane|Benali El_Amrani Idrissi Bennani Tazi Alaoui Chraibi Berrada Lahlou Saidi Bouazza Haddadi Cherkaoui Ziani Mansouri Fassi Naciri',
    'COL|Kolumbia|Juan Luis Santiago Mateo Jhon Duván Yerry Kevin Andrés Davinson Jefferson Camilo|Rodríguez Gómez López Mosquera Valencia Córdoba Arias Cuesta Muñoz Torres Salazar Quintero Mejía Zapata Palacios Restrepo Ospina Londoño',
    'URU|Uruguaj|Federico Darwin Maximiliano Ronald Facundo Nicolás Rodrigo Agustín Matías Mathías Manuel Brian|Pereira Rodríguez Suárez Cáceres Giménez Núñez Bentancur Viña Olivera Piquerez Araújo Valverde Silva Cardozo Techera Ferreira Rivero Methol',
    'USA|USA|Christian Tyler Weston Gio Brenden Josh Yunus Ricardo Sergiño Jordan Malik Noah|Pulisic McKennie Adams Reyna Aaronson Sargent Musah Pepi Dest Carter Morgan Reynolds Turner Freeman Robinson Johnson Williams Moore',
    'JPN|Japonsko|Takefusa Kaoru Daichi Takumi Ritsu Junya Hiroki Ayase Kou Yuki Ao Shogo|Kubo Mitoma Kamada Minamino Doan Ito Sakai Ueda Itakura Tanaka Hayashi Matsuda Yamamoto Nakamura Kobayashi Suzuki Saito Okada',
    'MEX|Mexiko|Santiago Edson Hirving Julián Uriel Luis César Jorge Johan Erick Orbelín Alexis|Giménez Álvarez Lozano Quiñones Antuna Chávez Montes Sánchez Vásquez Gutiérrez Pineda Vega Romo Araujo Ramírez Herrera Mora Corona',
    'SEN|Senegal|Sadio Ismaïla Pape Idrissa Kalidou Nampalys Boulaye Abdou Cheikh Moussa Lamine Habib|Mané Sarr Diallo Gueye Koulibaly Mendy Dia Diouf Ndiaye Fall Sow Camara Cissé Niang Diatta Bamba Seck',
    'SUI|Švajčiarsko|Granit Manuel Remo Yann Fabian Noah Breel Denis Ricardo Silvan Dan Nico|Xhaka Akanji Freuler Sommer Schär Okafor Embolo Zakaria Rodriguez Widmer Ndoye Elvedi Vargas Steffen Amdouni Aebischer Müller Meier',
    'DEN|Dánsko|Rasmus Christian Mikkel Joakim Andreas Pierre Jonas Victor Mathias Kasper Yussuf Morten|Højlund Eriksen Damsgaard Maehle Christensen Skov Olsen Wind Poulsen Kjær Nielsen Hansen Jensen Pedersen Andersen Larsen Sørensen Madsen',
    'IRN|Irán|Mehdi Sardar Alireza Saman Omid Ehsan Majid Karim Milad Saeid Amir Hossein|Taremi Azmoun Jahanbakhsh Ghoddos Ebrahimi Hajsafi Hosseini Moharrami Cheshmi Rezaeian Beiranvand Mohammadi Ahmadi Karimi Rostami Jafari Sadeghi',
    'AUT|Rakúsko|David Marcel Konrad Christoph Patrick Xaver Florian Nicolas Michael Maximilian Kevin Philipp|Alaba Sabitzer Laimer Baumgartner Wimmer Schlager Grillitsch Seiwald Gregoritsch Lienhart Danso Posch Trauner Prass Mwene Bauer Gruber Huber',
    'KOR|Južná Kórea|Heung-min Min-jae Kang-in Hee-chan Jae-sung Woo-yeong Seung-ho Young-woo Hyun-seok Gue-sung Jin-su Tae-hwan|Son Kim Lee Hwang Park Jeong Cho Seo Yang Bae Oh Yoon Kwon Han Song Moon Jung Choi',
    'AUS|Austrália|Mathew Harry Jackson Aaron Craig Ajdin Martin Riley Cameron Connor Garang Nestory|Ryan Souttar Irvine Mooy Goodwin Hrustic Boyle McGree Devlin Metcalfe Kuol Irankunda Burgess Atkinson Circati Wright Hayes Taylor',
    'UKR|Ukrajina|Mykhailo Oleksandr Artem Viktor Heorhiy Vitaliy Illya Serhiy Anatoliy Roman Taras Denys|Mudryk Zinchenko Dovbyk Tsygankov Sudakov Mykolenko Malinovskyi Yarmolenko Trubin Bondar Shaparenko Konoplya Lunin Bushchan Matviyenko Sydorchuk Kovalenko Karavaev',
    'TUR|Turecko|Arda Hakan Kenan Orkun Ferdi Barış Cenk Zeki Yusuf Kerem Can Mert|Güler Çalhanoğlu Yıldız Kökçü Kadıoğlu Yılmaz Tosun Çelik Akgün Aktürkoğlu Uzun Müldür Demiral Bardakcı Yazıcı Kahveci Ayhan Özcan',
    'ECU|Ekvádor|Moisés Piero Kendry Gonzalo Willian Enner Jeremy Pervis Alan Ángelo Félix John|Caicedo Hincapié Páez Plata Pacho Valencia Sarmiento Estupiñán Franco Preciado Torres Mina Ibarra Arboleda Cifuentes Realpe Domínguez Rodríguez',
    'SWE|Švédsko|Alexander Dejan Viktor Emil Jesper Anthony Hugo Isak Lucas Mattias Gabriel Ken|Isak Kulusevski Gyökeres Forsberg Karlström Elanga Larsson Lindelöf Olsson Svanberg Claesson Nilsson Johansson Karlsson Eriksson Lindgren Berg Holm',
    'POL|Poľsko|Robert Piotr Jakub Nicola Sebastian Krzysztof Kacper Przemysław Michał Karol Filip Jan|Lewandowski Zieliński Moder Zalewski Szymański Bednarek Urbański Frankowski Kowalski Nowak Wiśniewski Wójcik Kamiński Lewicki Mazur Krawczyk Piątek Milik',
    'SRB|Srbsko|Dušan Aleksandar Sergej Filip Nemanja Strahinja Andrija Lazar Veljko Luka Mihailo Stefan|Vlahović Mitrović Milinković Kostić Gudelj Pavlović Živković Samardžić Birmančević Jović Ilić Tadić Nikolić Marković Petrović Đurić Radonjić Lukić',
    'HUN|Maďarsko|Dominik Willi Roland Milos Attila Barnabás Márton Péter Ádám Zsolt Bendegúz Kevin|Szoboszlai Orbán Sallai Kerkez Szalai Varga Dárdai Gulácsi Nagy Kovács Tóth Horváth Szabó Varga Lukács Balogh Csoboth Schäfer',
    'ALG|Alžírsko|Riyad Ismaël Youcef Aïssa Ramy Said Houssem Rayan Amine Mohamed Nabil Djamel|Mahrez Bennacer Atal Mandi Bensebaini Benrahma Aouar Aït-Nouri Gouiri Amoura Bentaleb Slimani Belaïli Zerrouki Boudaoui Bounedjah Chaïbi Hadjam',
    'EGY|Egypt|Mohamed Omar Mostafa Ahmed Mahmoud Trezeguet Emam Ramadan Karim Hamdi Zizo Marwan|Salah Marmoush Mohamy Hegazi Elneny Fathy Ashour Sobhi Hassan Ibrahim Ali Abdelmonem Attia Gaber Lasheen Kahraba Hamed Fathi',
    'NGA|Nigéria|Victor Ademola Wilfred Samuel Alex Calvin Kelechi Moses Taiwo Ola Chidera Frank|Osimhen Lookman Ndidi Chukwueze Iwobi Bassey Iheanacho Simon Awoniyi Aina Ejuke Onyeka Aribo Sanusi Omeruo Dessers Okoye Tella',
    'SCO|Škótsko|Andy Scott John Kieran Billy Lewis Ryan Che Lyndon Callum Stuart Jack|Robertson McTominay McGinn Tierney Gilmour Ferguson Christie Adams Dykes McGregor Armstrong Hendry Shankland Souttar Patterson Gunn Campbell Cooper',
    'NOR|Nórsko|Erling Martin Alexander Sander Oscar Kristian Julian Leo Fredrik Mohamed Ola Jørgen|Haaland Ødegaard Sørloth Berge Bobb Thorstvedt Ryerson Østigård Aursnes Elyounoussi Solbakken Strand Larsen Nusa Ajer Hauge Bjørkan Heggem Meling',
    'PER|Perú|Gianluca Renato Edison Luis Alexander Miguel Marcos Christian Piero Raúl Bryan Sergio|Lapadula Tapia Flores Advíncula Callens Trauco López Cueva Quispe Ruidíaz Reyna Peña Carrillo Abram Zambrano Polo Gonzáles Cartagena',
    'CAN|Kanada|Alphonso Jonathan Stephen Tajon Cyle Ismaël Moïse Richie Alistair Liam Derek Jacob|Davies David Eustáquio Buchanan Larin Koné Bombito Laryea Johnston Millar Cornelius Shaffelburg Osorio Piette Cavallini Hoilett Adekugbe Ugbo',
    'CMR|Kamerun|André Vincent Bryan Eric Nicolas Karl Jean-Charles Martin Collins Christopher Georges Samuel|Onana Aboubakar Mbeumo Choupo-Moting Nkoulou Toko-Ekambi Castelletto Hongla Fai Wooh Ngamaleu Gouet Bassogog Anguissa Oyongo Zambo Tchamba Mbekeli',
    'CZE|Česko|Patrik Tomáš Vladimír Adam Ladislav Jan Lukáš Antonín Matěj Václav David Ondřej|Schick Souček Coufal Hložek Krejčí Barák Provod Vydra Černý Jurásek Kuchta Doležal Zima Chytil Hranáč Čvančara Sadílek Lingr',
    'SVK|Slovensko|Milan Ondrej Stanislav Peter Denis Róbert Dávid Juraj Lukáš Tomáš Marek Martin|Škriniar Duda Lobotka Pekarík Vavro Mak Haraslín Hancko Strelec Bénes Schranz Kucka Weiss Rigo Bero Suslov Šatka Hrošovský',
    'ROU|Rumunsko|Nicolae Răzvan Ianis Denis Florin George Radu Andrei Valentin Dennis Alexandru Cristian|Stanciu Marin Hagi Drăguș Tănase Puşcaş Drăgușin Burcă Mihăilă Man Chiricheș Ratiu Moldovan Cicâldău Alibec Coman Pintilii Ţîru',
    'CIV|Pobrežie Slonoviny|Sébastien Franck Simon Wilfried Nicolas Max Seko Evan Odilon Ibrahim Serge Willy|Haller Kessié Adingra Zaha Pépé Gradel Fofana Ndicka Kossounou Sangaré Aurier Boly Diakité Bailly Konan Gbamin Bamba Diomandé',
    'GRE|Grécko|Kostas Giorgos Dimitris Anastasios Vangelis Panagiotis Christos Konstantinos Lazaros Manolis Tasos Petros|Tsimikas Masouras Pelkas Bakasetas Mavropanos Giakoumakis Koulierakis Hatzidiakos Siopis Retsos Zafeiris Svarnas Kourbelis Limnios Ioannidis Tzolis Bouchalakis Pavlidis',
    'PAR|Paraguaj|Miguel Julio Antonio Gustavo Omar Kaku Braian Matías Ramón Fabián Diego Mauricio|Almirón Enciso Sanabria Gómez Alderete Romero Samudio Galarza Villasanti Espínola Balbuena Bareiro Cardozo Arzamendia Ávalos Cubas Benítez Ramírez',
    'CHI|Čile|Alexis Ben Gary Mauricio Guillermo Erick Darío Diego Nicolás Marcelino Eduardo Felipe|Sánchez Brereton Medel Isla Maripán Pulgar Osorio Valdés Castillo Núñez Vargas Mora Suazo Dávila Aránguiz Fernandes Zavala Cortés',
    'GHA|Ghana|Mohammed Thomas Inaki Antoine Jordan Tariq Kamaldeen Joseph Alexander Daniel Abdul Gideon|Kudus Partey Williams Semenyo Ayew Lamptey Sulemana Paintsil Djiku Amartey Salisu Mensah Baba Rahman Asamoah Wollacott Issahaku Fatawu Owusu',
    'TUN|Tunézia|Wahbi Ellyes Youssef Hannibal Ali Aïssa Mohamed Montassar Ferjani Seifeddine Anis Naïm|Khazri Skhiri Msakni Mejbri Abdi Laïdouni Drager Talbi Sassi Jaziri Ben_Slimane Sliti Ben_Romdhane Bronn Maaloul Ghandri Meriah Haddadi',
    'MLI|Mali|Yves Amadou Moussa Cheick Kalifa Lassana Adama Hamari Diadie Nene Sékou Boubacar|Bissouma Haidara Djenepo Doucouré Coulibaly Traoré Samassékou Dorgeles Sinayoko Kouyaté Camara Diarra Sissoko Konaté Diakité Fofana Ndiaye Koita',
    'SVN|Slovinsko|Jan Benjamin Adam Petar Jaka Timi Žan Erik Sandi David Andraž Domen|Oblak Šeško Gnezda Stojanović Bijol Max Elsnik Vipotnik Lovrić Brekalo Šporar Horvat Mlakar Balkovec Karničnik Celar Kurtić Verbič',
    'WAL|Wales|Aaron Brennan Ethan Harry Neco Daniel Joe Kieffer Ben Connor Rubin Sorba|Ramsey Johnson Ampadu Wilson Williams James Morrell Moore Davies Roberts Colwill Thomas Allen Rodon Brooks Norrington-Davies Cabango Broadhead'
  ];

  const NATIONS = NATIONS_RAW.map(function (l, i) {
    const p = l.split('|');
    return { code: p[0], name: p[1], rank: i + 1, first: p[2].split(' '), last: p[3].split(' ').map(function (x) { return x.replace(/_/g, ' '); }) };
  });
  const NAT_BY = {};
  NATIONS.forEach(function (n) { NAT_BY[n.code] = n; });

  function genPersonName(code, seed) {
    const n = NAT_BY[code] || NATIONS[0];
    S.d.used = S.d.used || {};
    const first = n.first[Math.floor(rnd(seed + 'f') * n.first.length)];
    let last = '';
    const order = shuffleSeeded(n.last, seed + 'l');
    for (let i = 0; i < order.length; i++) { if (!S.d.used[order[i]]) { last = order[i]; break; } }
    if (!last) {
      const a = order[0], b = order[1 + Math.floor(rnd(seed + 'b') * (order.length - 1))];
      last = a + '-' + b;
      let k = 0;
      while (S.d.used[last] && k++ < 40) last = order[Math.floor(rnd(seed + 'c' + k) * order.length)] + '-' + order[Math.floor(rnd(seed + 'd' + k) * order.length)];
    }
    S.d.used[last] = 1;
    return first + ' ' + last;
  }

  // ---------- STAV D ----------

  function dState() {
    if (!S.d) S.d = {};
    const d = S.d;
    if (!d.scouts) d.scouts = [{ n: '', stars: 1, mis: null }, { n: '', stars: 1, mis: null }, { n: '', stars: 1, mis: null }];
    if (!d.pros) d.pros = [];
    if (!d.plan) d.plan = {};
    if (!d.used) d.used = {};
    if (!d.rehab) d.rehab = {};
    if (!d.seq) d.seq = 1;
    if (!d.intl) d.intl = {};
    if (!d.derby) d.derby = {};
    d.scouts.forEach(function (s, i) { if (!s.n) s.n = genPersonName(['ESP', 'ITA', 'ENG'][i % 3], 'scout|' + i); });
    return d;
  }

  const STAR_COST = [0, 0, 1.2e6, 3e6, 7e6, 15e6];
  function maxStars() { return clamp(3 + upLvl('scout'), 3, 5); }

  window.u8ScoutUp = function (i) {
    const d = dState();
    const s = d.scouts[i];
    if (!s) return;
    if (s.stars >= maxStars()) { C.toast('Vyššie hodnotenie skauta vyžaduje lepšiu skautskú sieť (panel Vylepšenia).'); return; }
    const cost = STAR_COST[s.stars + 1];
    if (!spendClub(cost, 'Skaut')) return;
    s.stars += 1;
    story('club', 'Skaut ' + s.n + ' sa zlepšil na ' + s.stars + ' ★', '', 1.8, me(), true);
    save(); draw();
  };

  window.u8Mission = function (i) {
    const d = dState();
    const s = d.scouts[i];
    if (!s || s.mis) return;
    const code = (document.getElementById('u8-sc-c') || {}).value || 'ESP';
    const pos = (document.getElementById('u8-sc-p') || {}).value || 'ANY';
    const cost = Math.round(60000 * s.stars * (1 + (NAT_BY[code] ? NAT_BY[code].rank : 25) / 60));
    if (!spendClub(cost, 'Misia skauta')) return;
    s.mis = { code: code, pos: pos, left: Math.max(2, 6 - s.stars), cost: cost };
    C.toast(s.n + ' vyrazil do krajiny: ' + (NAT_BY[code] || {}).name + '.');
    save(); draw();
  };

  const POS_POOL = ['GK', 'CB', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CM', 'CAM', 'LM', 'RM', 'LW', 'RW', 'ST', 'ST'];
  const POS_NEAR = { CB: ['CDM'], LB: ['LWB', 'LM'], RB: ['RWB', 'RM'], CDM: ['CM', 'CB'], CM: ['CDM', 'CAM'], CAM: ['CM', 'LW'], LM: ['LW', 'LB'], RM: ['RW', 'RB'], LW: ['LM', 'ST'], RW: ['RM', 'ST'], ST: ['CF', 'LW'], GK: [] };

  function academyLvl() { return window.FM6 ? num(window.FM6.academyLevel()) : 1; }

  function genProspect(sc, mis, k) {
    const d = dState();
    const n = NAT_BY[mis.code] || NATIONS[0];
    const seed = 'pr|' + d.seq + '|' + mis.code + '|' + k;
    d.seq += 1;
    const pos = mis.pos === 'ANY' ? POS_POOL[Math.floor(rnd(seed + 'pos') * POS_POOL.length)] : mis.pos;
    const age = 15 + Math.floor(rnd(seed + 'age') * 5);
    const L = academyLvl(), y = upLvl('youth');
    const ovr = clamp(Math.round(36 + (age - 15) * 3.4 + rnd(seed + 'o') * 9 + L * 1.2 + y * 1.0), 34, 68);
    const pot = clamp(Math.round(58 + sc.stars * 2.6 + (51 - n.rank) / 50 * 9 + L * 2 + y * 2.2 + rnd(seed + 'p') * 15 + (rnd(seed + 'w') < 0.05 ? 7 : 0)), ovr + 6, 94);
    const alts = (POS_NEAR[pos] || []).filter(function (x, i) { return rnd(seed + 'alt' + i) < 0.5; }).slice(0, 1);
    const fuzz = Math.max(0, Math.round(7 - sc.stars * 1.2 - upLvl('ana') * 0.8));
    return { id: 'u8y-' + d.seq, name: genPersonName(mis.code, seed), code: mis.code, pos: pos, alt: alts.join(', '), age: age, ovr: ovr, pot: pot, fuzz: fuzz, season: C.season(), sc: sc.n };
  }

  function scoutDay() {
    const d = dState();
    d.scouts.forEach(function (s, i) {
      if (!s.mis) return;
      s.mis.left -= 1;
      if (s.mis.left > 0) return;
      const n = 3 + Math.floor(s.stars / 2);
      const found = [];
      for (let k = 0; k < n; k++) found.push(genProspect(s, s.mis, k));
      d.pros = found.concat(d.pros).slice(0, 36);
      story('club', 'Skaut ' + s.n + ' sa vrátil z krajiny ' + (NAT_BY[s.mis.code] || {}).name, 'Našiel ' + found.length + ' talentov. Pozri panel Môj klub → Skauting.', 2.2, me(), true);
      s.mis = null;
    });
  }

  window.u8Take = function (id) {
    const d = dState();
    const i = d.pros.findIndex(function (p) { return p.id === id; });
    if (i < 0) return;
    if (!window.FM6) { C.toast('Akadémia nie je dostupná.'); return; }
    if (window.FM6.academyCount() >= 14) { C.toast('Akadémia je plná (max 14).'); return; }
    const p = d.pros[i];
    const fee = 60000 + p.pot * 2500;
    if (!spendClub(fee, 'Talent')) return;
    const obj = { id: p.id, name: p.name, club: 'Akadémia', league: '', pos: p.pos, alt: p.alt, age: p.age, ovr: p.ovr, potential: p.pot, form: 75, goals: 0, assists: 0, appearances: 0, apps: 0, ratingSum: 0, avgRating: 6.7, transferStatus: 'none', _h: 1, nation: p.code };
    if (window.FM6.admit(obj)) {
      d.pros.splice(i, 1);
      story('club', p.name + ' (' + (NAT_BY[p.code] || {}).name + ') vstúpil do akadémie', p.pos + ', ' + p.age + ' r.', 2, me(), true);
      C.invalidate();
    } else C.toast('Hráča sa nepodarilo prijať do akadémie.');
    save(); draw();
  };
  window.u8Drop = function (id) { const d = dState(); d.pros = d.pros.filter(function (p) { return p.id !== id; }); draw(); };

  window.u8Plan = function (id, v) { dState().plan[id] = v; save(); };

  const PLANS8 = { balanced: 'Vyvážený', technical: 'Technický (útok/stred)', physical: 'Fyzický (obrana/brankári)', mental: 'Mentálny (rýchly rast, nižší strop)' };

  hook('beforeRollover', function () {
    const d = dState();
    const y = upLvl('youth');
    pool().forEach(function (p) {
      if (!p || p.club !== 'Akadémia') return;
      const plan = d.plan[pid(p)] || 'balanced';
      const g = C.posGroup(normPos(p));
      let b = 0.4;
      if (plan === 'technical') b = (g === 'MID' || g === 'FWD' || g === 'ATT') ? 1.1 : 0.2;
      else if (plan === 'physical') b = (g === 'DEF' || g === 'GK') ? 1.1 : 0.2;
      else if (plan === 'mental') b = 0.9;
      b *= 1 + 0.25 * y;
      if (plan === 'mental') p.potential = Math.max(num(p.ovr) + 1, num(p.potential) - 1);
      if (num(p.ovr) < num(p.potential)) p.ovr = Math.min(num(p.potential), num(p.ovr) + Math.round(b + rnd('acp|' + pid(p) + '|' + C.season()) * 0.8));
    });
  });

  // ---------- AGENTI ----------

  const AGENTS = [
    { k: 'hard', n: 'Tvrdý vyjednávač', wage: 1.12, fee: 1.3 },
    { k: 'std', n: 'Štandardný agent', wage: 1.0, fee: 1.0 },
    { k: 'loyal', n: 'Lojálny agent', wage: 0.95, fee: 0.8 },
    { k: 'super', n: 'Superagent', wage: 1.2, fee: 1.6 }
  ];
  function agentOf(p) {
    const id = pid(p);
    const r = rnd('agent|' + id);
    const hi = num(p.ovr) >= 82;
    const k = hi ? (r < 0.3 ? 3 : r < 0.6 ? 0 : r < 0.85 ? 1 : 2) : (r < 0.1 ? 3 : r < 0.3 ? 0 : r < 0.7 ? 1 : 2);
    const nat = NATIONS[Math.floor(rnd('agn|' + id) * 12)].code;
    return Object.assign({ name: genPersonNameStatic(nat, 'agent|' + id) }, AGENTS[k]);
  }
  function genPersonNameStatic(code, seed) {
    const n = NAT_BY[code] || NATIONS[0];
    return n.first[Math.floor(rnd(seed + 'f') * n.first.length)] + ' ' + n.last[Math.floor(rnd(seed + 'l') * n.last.length)];
  }
  API.agent = function (p) { return p ? agentOf(p) : null; };
  API.agentHtml = function (p) {
    const a = agentOf(p);
    return '<div class="u6-sec"><div class="u6-h">Agent</div><div>' + esc(a.name) + ' <small class="u6-dim">(' + esc(a.n) + ')</small></div><div class="u6-dim">Vplyv na plat: ' + (a.wage >= 1 ? '+' : '') + Math.round((a.wage - 1) * 100) + ' % • provízia/bonus: ' + (a.fee >= 1 ? '+' : '') + Math.round((a.fee - 1) * 100) + ' %</div></div>';
  };

  // ---------- ZDRAVIE A REHABILITÁCIA ----------

  window.u8Rehab = function (id) {
    const d = dState();
    if (d.rehab[id] === C.season() * 1000 + 1) { C.toast('Rehabilitácia už bola použitá.'); return; }
    const left = C.leftInjured(id);
    if (!(left >= 4)) { C.toast('Rehabilitácia sa oplatí pri zranení dlhšom ako 3 zápasy.'); return; }
    const cost = 120000 * left;
    if (!spendClub(cost, 'Rehabilitácia')) return;
    const cut = Math.max(2, Math.round(left * (0.25 + 0.05 * upLvl('fit'))));
    C.healInjury(id, cut);
    d.rehab[id] = C.season() * 1000 + 1;
    story('club', 'Intenzívna rehabilitácia: ' + (C.find(id) || {}).name, 'Návrat sa skracuje o ' + cut + ' zápasov.', 1.8, me(), true);
    save(); draw();
  };

  function clubHealth() {
    const inj = C.myRoster().filter(function (p) { return C.injured(p.id); }).sort(function (a, b) { return C.leftInjured(b.id) - C.leftInjured(a.id); });
    let html = '<div class="u8-dim">Fitness centrum: úroveň ' + upLvl('fit') + ' • Zdravotný úsek (u7): úroveň ' + (f7() && f7().fac ? f7().fac.med : 1) + '. Dlhé zranenia (10+ zápasov) sa objavujú zriedka.</div>';
    if (!inj.length) return html + '<div class="u8-sec">Žiadny zranený hráč.</div>';
    const d = dState();
    html += '<div class="u8-sec"><div class="u8-h">Zranení hráči</div>' + inj.map(function (p) {
      const left = C.leftInjured(p.id);
      const used = d.rehab[pid(p)] === C.season() * 1000 + 1;
      return '<div class="u8-up"><div><b>' + esc(p.name) + '</b> <small>' + esc(p.pos) + ' • OVR ' + esc(p.ovr) + '</small><small>Ešte ' + left + ' zápasov' + (left >= 10 ? ' (dlhodobé zranenie)' : '') + '</small></div>' +
        (left >= 4 && !used ? '<button type="button" class="u8-go" onclick="u8Rehab(\'' + esc(p.id) + '\')">Rehabilitácia ' + fm(120000 * left) + '</button>' : used ? '<small>rehabilitované</small>' : '') + '</div>';
    }).join('') + '</div>';
    return html;
  }

  // ---------- DERBY A RIVALITY ----------

  const DERBIES = [
    ['arsenal', 'tottenham'], ['liverpool', 'everton'], ['manchester united', 'manchester city'], ['chelsea', 'tottenham'], ['liverpool', 'manchester united'], ['west ham', 'tottenham'], ['newcastle', 'sunderland'], ['aston villa', 'birmingham'],
    ['real madrid', 'barcelona'], ['real madrid', 'atl'], ['sevilla', 'betis'], ['athletic', 'sociedad'], ['valencia', 'villarreal'], ['barcelona', 'espanyol'],
    ['inter', 'milan'], ['roma', 'lazio'], ['juventus', 'torino'], ['juventus', 'inter'], ['napoli', 'roma'], ['genoa', 'sampdoria'],
    ['dortmund', 'schalke'], ['bayern', 'dortmund'], ['bayern', '1860'], ['hamburg', 'werder'], ['köln', 'gladbach'], ['frankfurt', 'mainz'],
    ['paris', 'marseille'], ['lyon', 'saint-étienne'], ['lille', 'lens'], ['nice', 'monaco'], ['paris', 'lyon']
  ];
  function isDerby(a, b) {
    const x = String(a).toLowerCase(), y = String(b).toLowerCase();
    return DERBIES.some(function (d) { return (x.indexOf(d[0]) >= 0 && y.indexOf(d[1]) >= 0) || (x.indexOf(d[1]) >= 0 && y.indexOf(d[0]) >= 0); });
  }
  API.isDerby = isDerby;

  function curDerby() {
    const f = C.nextFixture && C.nextFixture();
    if (!f || f.bye) return null;
    const opp = f.home === me() ? f.away : f.home;
    return isDerby(me(), opp) ? { opp: opp, f: f } : null;
  }

  hook('onDay', function (ctx) {
    if (!lazyInit() || !ctx || ctx.kind !== 'Zápas') return '';
    const dv = curDerby();
    if (!dv) return '';
    const d = dState();
    const key = C.season() + '|' + C.roundIdx();
    if (d.derby.k !== key) {
      d.derby.k = key;
      story('my', 'DERBY: ' + dv.f.home + ' – ' + dv.f.away, 'Zápas plný emócií. Tribúny sú vypredané a hráči budú vystavení väčšiemu tlaku.', 5, me(), true);
    }
    return '';
  });
  hook('matchMods', function () { return lazyInit() && curDerby() ? { fat: 1.06, shift: 0 } : null; });
  hook('gateAdj', function (kind, gate) { return lazyInit() && kind === 'league' && gate > 0 && curDerby() ? gate * 0.22 : 0; });
  hook('onMatchEnd', function (ctx) {
    if (!lazyInit() || !ctx || !ctx.opp || !isDerby(me(), ctx.opp)) return;
    addPop(ctx.res === 'W' ? 1.8 : ctx.res === 'L' ? -1.2 : 0);
    story('my', 'Derby: ' + (ctx.res === 'W' ? 'výhra nad ' : ctx.res === 'L' ? 'prehra s ' : 'remíza s ') + ctx.opp + ' ' + ctx.myGoals + ':' + ctx.oppGoals, ctx.res === 'W' ? 'Fanúšikovia oslavujú!' : ctx.res === 'L' ? 'Fanúšikovia sú sklamaní.' : 'Derby bez víťaza.', 4.5, me(), true);
  });

  // ---------- REPREZENTAČNÉ PRESTÁVKY ----------

  hook('onRound', function (ctx) {
    if (!lazyInit() || !ctx || ctx.kind !== 'league') return;
    const len = C.scheduleLen();
    if (len < 8) return;
    const d = dState();
    const marks = [0.22, 0.45, 0.68, 0.85];
    const frac = C.roundIdx() / len;
    marks.forEach(function (mk, i) {
      const key = C.season() + '|' + i;
      if (frac + 1e-9 < mk || d.intl[key]) return;
      d.intl[key] = 1;
      const called = C.myRoster().filter(function (p) { return num(p.ovr) >= 76; }).sort(function (a, b) { return num(b.ovr) - num(a.ovr); }).slice(0, 4);
      const hurt = [];
      called.forEach(function (p, j) {
        if (rnd('intl|' + key + '|' + pid(p)) < 0.06 && !C.injured(p.id)) { C.setInjury(p.id, 2 + Math.floor(rnd('intlg|' + key + '|' + j) * 4)); hurt.push(p.name); }
        else C.setFatigue(p.id, C.fatigue(p.id) + 6);
      });
      C.myRoster().forEach(function (p) { if (called.indexOf(p) < 0) C.setFatigue(p.id, Math.max(0, C.fatigue(p.id) - 10)); });
      story('my', 'Reprezentačná prestávka', called.length ? 'Do reprezentácií odcestovali: ' + called.map(function (p) { return p.name; }).join(', ') + '. Ostatní hráči sa oddýchli.' + (hurt.length ? ' Zranili sa: ' + hurt.join(', ') + '.' : '') : 'Tvoj klub nemá reprezentantov.', hurt.length ? 4 : 2.2, me(), true);
    });
  });

  // ---------- REALISTICKÉ AI PRESTUPY ----------

  function grpOf(p) { const g = C.posGroup(normPos(p)); return g === 'FWD' ? 'ATT' : g; }
  API.aiOk = function (p, from, to, rosterTo) {
    const lg = leagueOfClub(to);
    const tier = tierOf(lg) || 1;
    const fromTier = tierOf(leagueOfClub(from)) || 1;
    const ovr = num(p.ovr), age = num(p.age) || 25;
    if (tier === 2 && ovr >= 76) return false;
    if (tier === 2 && fromTier === 1 && age <= 22 && num(p.potential) >= 80) return false;
    if (fromTier === 2 && tier === 1 && ovr < 62 && rnd('t|' + pid(p)) < 0.8) return false;
    const str = num(C.strength(to));
    if (age >= 32 && str > ovr + 8) return false;
    const cap = 1.5e6 * Math.pow(Math.max(1, str - 55), 1.55) * (tier === 2 ? 0.35 : 1);
    if (ovr - str > 8) return false;
    if (num(p.price) > cap * 0.4) return false;
    const g = grpOf(p);
    const mine = (rosterTo || []).filter(function (x) { return grpOf(x) === g; });
    const need = { GK: 2, DEF: 7, MID: 7, ATT: 5 }[g] || 5;
    if (mine.length >= need + 3) return false;
    if (mine.length >= need && !mine.some(function (x) { return num(x.ovr) + 1 < ovr; })) return false;
    return true;
  };
  API.aiNeed = function (p, rosterTo) {
    const g = grpOf(p);
    const mine = (rosterTo || []).filter(function (x) { return grpOf(x) === g; });
    const need = { GK: 2, DEF: 7, MID: 7, ATT: 5 }[g] || 5;
    return (need - mine.length) * 1.2;
  };

  // ---------- KARTY PANELA ----------

  function nationOptions(cur) { return NATIONS.map(function (n) { return '<option value="' + n.code + '"' + (n.code === cur ? ' selected' : '') + '>' + n.rank + '. ' + esc(n.name) + '</option>'; }).join(''); }
  let lastNat = 'ESP', lastPos = 'ANY';
  window.u8SelNat = function (v) { lastNat = v; };
  window.u8SelPos = function (v) { lastPos = v; };

  function scoutHtml() {
    const d = dState();
    let html = '<div class="u8-dim">Skauti hľadajú talenty v ktorejkoľvek krajine a kedykoľvek. Kvalita závisí od hviezdičiek skauta, krajiny, úrovne akadémie (' + academyLvl() + ') a vylepšení klubu. Maximum hviezdičiek: ' + maxStars() + ' ★ (skautská sieť).</div>';
    html += '<div class="u8-sec"><div class="u8-h">Zadanie misie</div><div class="u8-tg"><label>Krajina (top 50)<select id="u8-sc-c" onchange="u8SelNat(this.value)">' + nationOptions(lastNat) + '</select></label>' +
      '<label>Pozícia<select id="u8-sc-p" onchange="u8SelPos(this.value)"><option value="ANY">Ľubovoľná</option>' + ['GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LM', 'RM', 'LW', 'RW', 'ST'].map(function (x) { return '<option' + (x === lastPos ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label></div></div>';
    html += d.scouts.map(function (s, i) {
      return '<div class="u8-up"><div><b>' + esc(s.n) + '</b> <span style="color:#ffd166">' + '★'.repeat(s.stars) + '<span style="color:#35435a">' + '★'.repeat(5 - s.stars) + '</span></span>' +
        '<small>' + (s.mis ? 'Na misii: ' + esc((NAT_BY[s.mis.code] || {}).name) + ' (ešte ' + s.mis.left + ' dní)' : 'Voľný') + '</small></div><div>' +
        (s.mis ? '' : '<button type="button" class="u8-go" onclick="u8Mission(' + i + ')">Vyslať</button> ') +
        (s.stars < 5 ? '<button type="button" class="u8-go" style="background:#35435a" onclick="u8ScoutUp(' + i + ')">' + (s.stars + 1) + '★ ' + fm(STAR_COST[s.stars + 1]) + '</button>' : '') + '</div></div>';
    }).join('');
    html += '<div class="u8-sec"><div class="u8-h">Nájdené talenty (' + d.pros.length + ')</div>' + (d.pros.length ? d.pros.map(function (p) {
      const rng = function (v) { return p.fuzz ? Math.max(1, v - p.fuzz) + '–' + (v + p.fuzz) : String(v); };
      return '<div class="u8-up"><div><b>' + esc(p.name) + '</b> <small>' + esc((NAT_BY[p.code] || {}).name || '') + ' • ' + esc(p.pos) + ' • ' + p.age + ' r.</small><small>OVR ' + rng(p.ovr) + ' • POT ' + rng(p.pot) + ' • skaut ' + esc(p.sc) + '</small></div><div><button type="button" class="u8-go" onclick="u8Take(\'' + esc(p.id) + '\')">Do akadémie</button> <button type="button" class="u8-go" style="background:#35435a" onclick="u8Drop(\'' + esc(p.id) + '\')">✕</button></div></div>';
    }).join('') : '<div class="u8-dim">Zatiaľ nikto. Vyšli skauta na misiu.</div>') + '</div>';
    return html;
  }

  function academyHtml() {
    const list = pool().filter(function (p) { return p && p.club === 'Akadémia'; }).sort(function (a, b) { return num(b.potential) - num(a.potential); });
    const d = dState();
    let html = '<div class="u8-dim">Akadémia úroveň ' + academyLvl() + ' • hráčov ' + list.length + '/14 • mládežnícke zariadenie ' + upLvl('youth') + '. Hráči rastú raz ročne podľa tréningového plánu; po dovŕšení 19 rokov musia do A-tímu.</div>';
    html += '<button type="button" class="u8-go" onclick="if(window.u6AcademyUpgrade)u6AcademyUpgrade();setTimeout(function(){u8Tab(\'acad\',\'club\')},50)">Vylepšiť akadémiu</button>';
    if (!list.length) return html + '<div class="u8-sec">Akadémia je prázdna. Pošli skautov hľadať talenty.</div>';
    html += list.map(function (p) {
      const plan = d.plan[pid(p)] || 'balanced';
      return '<div class="u8-up"><div><b>' + esc(p.name) + '</b> <small>' + esc(p.pos) + ' • ' + p.age + ' r. • OVR ' + p.ovr + ' / POT ' + p.potential + '</small>' +
        '<select onchange="u8Plan(\'' + esc(p.id) + '\',this.value)">' + Object.keys(PLANS8).map(function (k) { return '<option value="' + k + '"' + (plan === k ? ' selected' : '') + '>' + PLANS8[k] + '</option>'; }).join('') + '</select></div>' +
        '<div><button type="button" class="u8-go" onclick="u6Promote(\'' + esc(p.id) + '\');setTimeout(function(){u8Tab(\'acad\',\'club\')},50)">Do A-tímu</button></div></div>';
    }).join('');
    return html;
  }

  addTab('scout', 'Skauting', scoutHtml, 14, 'club');
  addTab('acad', 'Akadémia', academyHtml, 15, 'club');
  addTab('health', 'Zdravie', clubHealth, 16, 'club');

  hook('onDay', function () { if (lazyInit()) { dState(); scoutDay(); } return ''; });
  CSS.push('.u8-tg{display:grid;grid-template-columns:1fr 1fr;gap:6px;} .u8-tg label{font-size:12px;color:#a5b1c5;} .u8-tg select,.u8-up select{width:100%;margin:3px 0 0;padding:6px;}');

  // ---------- ODSTUPNÉ KLAUZULY ----------

  function clauseOf(p) {
    const v = S.club.cl[pid(p)];
    if (v) return v;
    return Math.max(2e6, Math.round(num(p.price) * 2.5 / 1e6) * 1e6);
  }
  window.u8ClauseUp = function (id) {
    const p = C.find(id);
    if (!p || p.club !== me()) return;
    const cost = Math.round(num(p.price) * 0.05);
    if (!spendClub(cost, 'Klauzula')) return;
    S.club.cl[id] = Math.round(clauseOf(p) * 1.4 / 1e6) * 1e6;
    story('club', 'Nová odstupná klauzula: ' + p.name, 'Klauzula stúpla na ' + fm(S.club.cl[id]) + '.', 1.6, me(), true);
    save(); draw();
  };

  hook('onRound', function (ctx) {
    if (!lazyInit() || !ctx || ctx.kind !== 'league') return;
    if (num(S.club.cltrig) >= 2 || !C.windowOpen()) return;
    const ros = C.myRoster();
    if (ros.length <= 20) return;
    const cand = ros.filter(function (p) { return num(p.ovr) >= 74 && num(p.age) <= 31 && num(p.age) > 0; });
    cand.forEach(function (p) {
      if (num(S.club.cltrig) >= 2 || C.myRoster().length <= 20) return;
      if (rnd('clause|' + pid(p) + '|' + dayAbs()) > 0.012) return;
      const cl = clauseOf(p);
      const buyers = Object.keys(registry().league).filter(function (c) {
        const lg = registry().league[c];
        if (c === me() || tierOf(lg) !== 1) return false;
        const str = num(C.strength(c));
        return cl <= 1.5e6 * Math.pow(Math.max(1, str - 55), 1.55) * 0.6 && num(p.ovr) <= str + 8 && clubPlayers(c).length < 31;
      }).sort(function (a, b) { return strengthOf(b) - strengthOf(a); });
      if (!buyers.length) return;
      const buyer = buyers[Math.floor(rnd('clb|' + pid(p) + '|' + dayAbs()) * Math.min(4, buyers.length))];
      const got = C.change(cl);
      C.finAdd('prizes', got);
      const f = u7();
      if (f && f.earned) { try { f.earned(cl, 'sale', p); } catch (e) {} }
      p.club = buyer; p.league = leagueOfClub(buyer); p.transferStatus = 'none';
      try { C.delContract(p.id); } catch (e) {}
      S.club.cltrig = num(S.club.cltrig) + 1;
      C.invalidate();
      story('transfer', 'KLAUZULA: ' + p.name + ' (' + p.ovr + ') odchádza do ' + buyer, buyer + ' aktivoval odstupnú klauzulu ' + fm(cl) + '.', 7, buyer, true);
    });
  });
  hook('onRollover', function () { S.club.cltrig = 0; });

  function clauseHtml() {
    const ros = C.myRoster().slice().sort(function (a, b) { return num(b.ovr) - num(a.ovr); }).slice(0, 14);
    let html = '<div class="u8-dim">Klauzulu môže aktivovať ktorýkoľvek bohatý klub počas prestupového okna (max. 2 za sezónu). Zvýšenie klauzuly stojí 5 % hodnoty hráča.</div>';
    html += ros.map(function (p) {
      const cl = clauseOf(p);
      return '<div class="u8-up"><div><b>' + esc(p.name) + '</b> <small>OVR ' + esc(p.ovr) + ' • ' + esc(p.pos) + ' • ' + (p.age || '—') + ' r.</small><small>Klauzula ' + fm(cl) + ' • hodnota ' + fm(p.price) + '</small></div><div><button type="button" class="u8-go" onclick="u8ClauseUp(\'' + esc(p.id) + '\')">+40 %</button></div></div>';
    }).join('');
    return html;
  }
  addTab('clause', 'Klauzuly', clauseHtml, 17, 'club');

  // ---------- ÚSPECHY, VÝZVY, KARIÉRA ----------

  const ACH = [
    ['title', 'Majster ligy', 'Vyhraj ligový titul.', 2e6, function () { return Object.keys(S.results).some(function (s) { const c = S.results[s].champs; return Object.keys(c).some(function (l) { return c[l] === me(); }); }); }],
    ['cup', 'Pohárový víťaz', 'Vyhraj národný pohár.', 1e6, function () { return Object.keys(S.results).some(function (s) { const c = S.results[s].cups; return Object.keys(c).some(function (k) { return c[k] === me(); }); }); }],
    ['euro', 'Európan', 'Zahraj si európsku súťaž.', 0.8e6, function () { return !!myComp() || Object.keys(S.results).some(function (s) { return false; }); }],
    ['eurowin', 'Kráľ Európy', 'Vyhraj Ligu majstrov, Európsku alebo Konferenčnú ligu.', 5e6, function () { return Object.keys(S.results).some(function (s) { const e = S.results[s].euro; return Object.keys(e).some(function (k) { return e[k] === me(); }); }); }],
    ['promo', 'Postup', 'Postúp z 2. ligy.', 1.5e6, function () { return Object.keys(S.results).some(function (s) { return (S.results[s].moves || []).some(function (m) { return m[0] === me() && tierOf(m[2]) === 1; }); }); }],
    ['streak', 'Séria víťazstiev', 'Vyhraj 8 zápasov v rade.', 1e6, function () { const x = f7(); return !!(x && x.streak && x.streak[me()] && num(x.streak[me()].w) >= 8); }],
    ['rich', 'Bohatý klub', 'Maj na účte 500 mil. €.', 1e6, function () { return C.budget() >= 500e6; }],
    ['pop90', 'Miláčik fanúšikov', 'Obľúbenosť klubu aspoň 90.', 0.8e6, function () { const x = f7(); return !!(x && num(x.pop) >= 90); }],
    ['stad', 'Veľký štadión', 'Kapacita aspoň 60 000.', 1e6, function () { const x = f7(); return !!(x && num(x.cap) >= 60000); }],
    ['upg', 'Moderný klub', 'Maj 10 úrovní vylepšení klubu.', 1.5e6, function () { return UP_KEYS.reduce(function (s, k) { return s + upLvl(k); }, 0) >= 10; }],
    ['acad', 'Vychovávateľ', 'Povýš 3 hráčov z akadémie.', 1e6, function () { try { return num(window.u6Debug.S().academy.promoted) >= 3; } catch (e) { return false; } }],
    ['bd', 'Zlatá lopta', 'Tvoj hráč vyhrá Zlatú loptu.', 3e6, function () { return Object.keys(S.awards).some(function (s) { return (S.awards[s].g || []).some(function (a) { return a.k === 'bd' && a.c === me(); }); }); }],
    ['derby', 'Hrdina derby', 'Vyhraj 3 derby.', 1e6, function () { return num((S.d || {}).dw) >= 3; }],
    ['seasons', 'Veterán', 'Odohraj 5 sezón.', 1e6, function () { return Object.keys(S.results).length >= 5; }]
  ];

  function checkAch() {
    ACH.forEach(function (a) {
      if (S.club.ach[a[0]]) return;
      let ok = false;
      try { ok = a[4](); } catch (e) {}
      if (!ok) return;
      S.club.ach[a[0]] = C.season();
      const g = C.change(a[3]);
      C.finAdd('bonuses', g);
      story('club', 'Úspech odomknutý: ' + a[1], a[2] + ' Odmena ' + fm(a[3]) + '.', 4, me(), true);
    });
  }
  hook('onRound', function () { if (lazyInit()) checkAch(); });
  hook('onSeasonEnd', function () { if (lazyInit()) checkAch(); return ''; });
  hook('onMatchEnd', function (ctx) { if (ctx && ctx.opp && isDerby(me(), ctx.opp) && ctx.res === 'W') { dState(); S.d.dw = num(S.d.dw) + 1; } });

  const CH = {
    pos: { l: 'Skončiť na %t. mieste alebo lepšie', r: 2e6 },
    goals: { l: 'Dať aspoň %t gólov v lige', r: 1.2e6 },
    clean: { l: 'Aspoň %t čistých kont', r: 1.2e6 },
    cup: { l: 'Dostať sa do semifinále pohára', r: 1.5e6 }
  };

  function ensureChallenges() {
    if (S.club.ch && S.club.ch.season === C.season()) return;
    const len = C.scheduleLen() || 38;
    const ranked = C.table().map(function (r) { return r.club; }).sort(function (a, b) { return num(C.strength(b)) - num(C.strength(a)); });
    const rank = Math.max(1, ranked.indexOf(me()) + 1);
    S.club.ch = {
      season: C.season(), list: [
        { k: 'pos', t: Math.max(1, rank - 2), done: false },
        { k: 'goals', t: Math.round(len * (rank <= 4 ? 1.9 : rank <= 10 ? 1.4 : 1.1)), done: false },
        { k: rank <= 6 ? 'clean' : 'cup', t: rank <= 6 ? Math.round(len * 0.3) : 0, done: false }
      ]
    };
  }

  function chProgress(c) {
    const row = C.table().find(function (r) { return r.club === me(); }) || { gf: 0 };
    if (c.k === 'pos') { const p = C.table().findIndex(function (r) { return r.club === me(); }) + 1; return { cur: p, ok: p > 0 && p <= c.t, txt: 'teraz ' + p + '. miesto' }; }
    if (c.k === 'goals') return { cur: row.gf, ok: row.gf >= c.t, txt: row.gf + ' / ' + c.t };
    if (c.k === 'clean') { const cs = C.myRoster().filter(function (p) { return normPos(p) === 'GK'; }).reduce(function (s, p) { return s + C.cleanSheets(p.id); }, 0); return { cur: cs, ok: cs >= c.t, txt: cs + ' / ' + c.t }; }
    const cup = C.cup();
    if (!cup) return { ok: false, txt: '—' };
    if (cup.winner === me()) return { ok: true, txt: 'víťaz' };
    const reached = cup.out ? num(cup.exitRound) >= cup.total - 2 : false;
    return { ok: reached, txt: cup.out ? 'vypadol' : 'prebieha' };
  }

  hook('onSeasonEnd', function () {
    if (!lazyInit()) return '';
    ensureChallenges();
    const notes = [];
    S.club.ch.list.forEach(function (c) {
      if (c.paid) return;
      const pr = chProgress(c);
      if (pr.ok) {
        c.paid = 1; c.done = true;
        const g = C.change(CH[c.k].r); C.finAdd('bonuses', g);
        notes.push('Výzva splnená: ' + CH[c.k].l.replace('%t', c.t) + ' (+' + fm(CH[c.k].r) + ')');
      }
    });
    return notes.join(' ');
  });
  hook('onRollover', function () { S.club.ch = null; if (lazyInit()) ensureChallenges(); });

  function careerHtml() {
    ensureChallenges();
    let html = '<div class="u8-sec"><div class="u8-h">Výzvy sezóny</div>' + S.club.ch.list.map(function (c) {
      const pr = chProgress(c);
      return '<div class="u8-row"><span>' + esc(CH[c.k].l.replace('%t', c.t)) + '<br><small>' + esc(pr.txt) + ' • odmena ' + fm(CH[c.k].r) + '</small></span><b style="color:' + (c.paid || pr.ok ? '#4ee08a' : '#8b9bb3') + '">' + (c.paid ? '✔' : pr.ok ? 'splnené' : '…') + '</b></div>';
    }).join('') + '<div class="u8-dim">Odmena sa vypláca na konci sezóny.</div></div>';
    html += '<div class="u8-sec"><div class="u8-h">Úspechy (' + Object.keys(S.club.ach).length + '/' + ACH.length + ')</div>' + ACH.map(function (a) {
      const got = S.club.ach[a[0]];
      return '<div class="u8-row"><span>' + (got ? '🏆 ' : '🔒 ') + esc(a[1]) + '<br><small>' + esc(a[2]) + '</small></span><small>' + (got ? esc(C.seasonLabel(got)) : fm(a[3])) + '</small></div>';
    }).join('') + '</div>';
    const rs = Object.keys(S.results).map(Number).sort(function (a, b) { return a - b; });
    let titles = 0, cups = 0, euros = 0;
    rs.forEach(function (s) { const R = S.results[s]; Object.keys(R.champs).forEach(function (l) { if (R.champs[l] === me()) titles++; }); Object.keys(R.cups).forEach(function (k) { if (R.cups[k] === me()) cups++; }); Object.keys(R.euro).forEach(function (k) { if (R.euro[k] === me()) euros++; }); });
    html += '<div class="u8-sec"><div class="u8-h">Kariéra</div><div class="u8-grid"><div><b>' + rs.length + '</b><small>Sezóny</small></div><div><b>' + titles + '</b><small>Tituly</small></div><div><b>' + cups + '</b><small>Poháre</small></div><div><b>' + euros + '</b><small>Európske trofeje</small></div><div><b>' + Object.keys(S.club.ach).length + '</b><small>Úspechy</small></div><div><b>' + (f7() ? Math.round(num(f7().pop)) : '—') + '</b><small>Obľúbenosť</small></div></div></div>';
    return html;
  }
  addTab('career', 'Úspechy', careerHtml, 18, 'club');

  // ---------- REGISTRÁCIA ----------

  function onSeasonEndMain(ctx) {
    try { finishSeason(); } catch (e) { console.error('u8 season', e); return ''; }
    const R = S.results[C.season()];
    if (!R) return '';
    const mv = (R.moves || []).find(function (m) { return m[0] === me(); });
    const out = [];
    if (mv) out.push(mv[2] === COUNTRIES[countryOf(mv[2])].d1 ? 'POSTUP do ' + mv[2] + '!' : 'Zostup do ' + mv[2] + '.');
    const t = mineText();
    if (t) out.push(t);
    return out.join(' ');
  }
  hook('onRound', function () { tick(); });
  hook('onDay', function () { tick(); return ''; });
  hook('onSeasonEnd', onSeasonEndMain);
  hook('beforeRollover', function () { finishSeason(); applyMoves(); alignLeagues(); resetSeasonStats(); S.cs = {}; });
  hook('onRollover', function () { lazyInit(); alignLeagues(); S.world = { season: 0, leagues: {}, cups: {}, done: {} }; buildEuro(); superCups(); });

  const EXT = {
    name: 'u8', get: getExt, set: setExt, reset: resetExt,
    cupClubs: cupClubsHook,
    tableZones: function (i, total) { return zoneOf(i, total); },
    tableLegend: legend,
    gateAdj: function (kind, gate) { return runH('gateAdj', [kind, gate]).reduce(function (s, x) { return s + num(x); }, 0); },
    injuryScale: function () { return runH('injuryScale').reduce(function (s, x) { return s * (num(x) > 0 ? num(x) : 1); }, 1); },
    strengthMod: function (club) { return runH('strengthMod', [club]).reduce(function (s, x) { return s + num(x); }, 0); },
    matchMods: function (a, b, sa, sb) {
      const o = { fat: 1, shift: 0, goal: 1 };
      runH('matchMods', [a, b, sa, sb]).forEach(function (r) { if (r && typeof r === 'object') { if (Number.isFinite(r.fat)) o.fat *= r.fat; if (Number.isFinite(r.shift)) o.shift += r.shift; if (Number.isFinite(r.goal)) o.goal *= r.goal; } });
      return o;
    }
  };
  ['onRound', 'beforeRollover', 'onRollover', 'onMatchEnd', 'onPlayerMatch', 'weekly'].forEach(function (n) { EXT[n] = function () { runH(n, Array.prototype.slice.call(arguments)); }; });
  ['onDay', 'onSeasonEnd'].forEach(function (n) { EXT[n] = function () { return runH(n, Array.prototype.slice.call(arguments)).join(' '); }; });

  // ---------- PANEL ----------

  const OPEN = {}, CURTAB = { comp: 'liga', club: 'ov' };
  const PANELS = { comp: { btn: '🏆 Súťaže', bottom: 158, title: 'Súťaže' }, club: { btn: '🏟 Môj klub', bottom: 206, title: 'Môj klub' } };
  let selLeague = '', selCountry = '', selEuro = 'CL', selSeason = 0;
  addTab('liga', 'Ligy', function () { return ligaHtml(); }, 10);
  addTab('pohar', 'Poháre', function () { return pohHtml(); }, 11);
  addTab('europa', 'Európa', function () { return euHtml(); }, 12);
  addTab('ocen', 'Ocenenia', function () { return ocenHtml(); }, 13);
  addTab('hist', 'História', function () { return histHtml(); }, 14);
  const TABS = PANEL_TABS;

  window.u8Toggle = function (pn) { pn = pn || 'comp'; OPEN[pn] = !OPEN[pn]; draw(); };
  window.u8Tab = function (t, pn) { pn = pn || 'comp'; CURTAB[pn] = t; draw(); };
  window.u8League = function (l) { selLeague = l; draw(); };
  window.u8Country = function (k) { selCountry = k; draw(); };
  window.u8Euro = function (k) { selEuro = k; draw(); };
  window.u8Season = function (s) { selSeason = num(s); draw(); };

  function chips(list, cur, fn) {
    return '<div class="u8-chips">' + list.map(function (x) { return '<button type="button" class="u8-chip' + (cur === x[0] ? ' on' : '') + '" onclick="' + fn + '(\'' + String(x[0]).replace(/'/g, "\\'") + '\')">' + esc(x[1]) + '</button>'; }).join('') + '</div>';
  }

  function tbl(rows, zf, lenTxt) {
    const mine = me();
    return '<div class="u8-scroll"><table class="u8-table"><tr><th>#</th><th>Tím</th><th>Z</th><th>V</th><th>R</th><th>P</th><th>Góly</th><th>B</th></tr>' +
      rows.map(function (r, i) {
        return '<tr class="' + zf(i, rows.length) + (r.club === mine ? ' mine' : '') + '"><td>' + (i + 1) + '</td><td>' + esc(r.club) + '</td><td>' + r.p + '</td><td>' + r.w + '</td><td>' + r.d + '</td><td>' + r.l + '</td><td>' + r.gf + ':' + r.ga + '</td><td><b>' + r.pts + '</b></td></tr>';
      }).join('') + '</table></div>' + (lenTxt ? '<div class="u8-dim">' + lenTxt + '</div>' : '');
  }

  function zoneFor(lg) {
    const inf = LEAGUE_INFO[lg];
    const c = COUNTRIES[inf.key];
    const canMove = clubsOf(inf.tier === 1 ? c.d2 : c.d1).length >= 8;
    return function (i, total) {
      if (inf.tier === 1) {
        if (i < c.cl) return 'zcl'; if (i < c.cl + c.el) return 'zel'; if (i < c.cl + c.el + c.ecl) return 'zecl';
        return canMove && i >= total - PROMO ? 'zdn' : '';
      }
      return canMove && i < PROMO ? 'zup' : i >= total - PROMO ? 'zdn' : '';
    };
  }

  function topPlayers(clubs, field, n) {
    const set = {};
    clubs.forEach(function (c) { set[c] = 1; });
    return pool().filter(function (p) { return p && set[p.club] && num(p[field]) > 0; }).sort(function (a, b) { return num(b[field]) - num(a[field]); }).slice(0, n);
  }

  function ligaHtml() {
    const mineL = C.league();
    if (!selLeague || ALL_LEAGUES.indexOf(selLeague) < 0) selLeague = mineL;
    let html = chips(ALL_LEAGUES.map(function (l) { return [l, (l === mineL ? '⭐ ' : '') + l]; }), selLeague, 'u8League');
    let rows, info = '';
    if (selLeague === mineL) { rows = C.table(); info = 'Odohrané kolá: ' + Math.min(C.roundIdx(), C.scheduleLen()) + '/' + C.scheduleLen(); }
    else { const L = worldLeague(selLeague); rows = L ? sortRows(Object.keys(L.rows).map(function (c) { return L.rows[c]; })) : []; info = L ? 'Odohrané kolá: ' + L.r + '/' + L.len : ''; }
    if (!rows.length) return html + '<div class="u8-dim">Táto liga sa v dátach nenašla.</div>';
    html += tbl(rows, zoneFor(selLeague), info);
    html += '<div class="u8-dim">' + (tierOf(selLeague) === 1 ? 'Modrá: LM • Oranžová: EL • Zelená: KL • Červená: zostup' : 'Zelená: postup • Červená: zostup') + '</div>';
    const clubs = rows.map(function (r) { return r.club; });
    const sc = topPlayers(clubs, 'goals', 5);
    if (sc.length) html += '<div class="u8-sec"><div class="u8-h">Strelci</div>' + sc.map(function (p) { return '<div class="u8-row"><span>' + esc(p.name) + ' <small>' + esc(p.club) + '</small></span><b>' + num(p.goals) + '</b></div>'; }).join('') + '</div>';
    const as = topPlayers(clubs, 'assists', 5);
    if (as.length) html += '<div class="u8-sec"><div class="u8-h">Asistencie</div>' + as.map(function (p) { return '<div class="u8-row"><span>' + esc(p.name) + ' <small>' + esc(p.club) + '</small></span><b>' + num(p.assists) + '</b></div>'; }).join('') + '</div>';
    return html;
  }

  function tieTxt(t) {
    if (t.hg !== undefined && t.hg !== null) return t.a + ' ' + t.hg + ':' + t.ag + ' ' + t.b + (t.pen ? ' (pen. ' + t.pen.a + ':' + t.pen.b + ')' : '');
    return t.a + ' – ' + t.b;
  }

  function bracketHtml(rounds, names, byesOf) {
    return rounds.map(function (rd, k) {
      if (!rd || !rd.ties) return '';
      return '<div class="u8-sec"><div class="u8-h">' + esc(names(k)) + '</div>' + rd.ties.map(function (t) {
        const mine = t.a === me() || t.b === me();
        return '<div class="u8-row' + (mine ? ' mine' : '') + '"><span>' + esc(tieTxt(t)) + '</span><small>' + (t.w ? '→ ' + esc(t.w) : '') + '</small></div>';
      }).join('') + (rd.byes && rd.byes.length ? '<div class="u8-dim">Voľný žreb: ' + rd.byes.map(esc).join(', ') + '</div>' : '') + '</div>';
    }).join('');
  }

  function pohHtml() {
    const mineK = countryOf(C.league());
    if (!selCountry) selCountry = mineK || 'ENG';
    let html = chips(CKEYS.map(function (k) { return [k, COUNTRIES[k].cup]; }), selCountry, 'u8Country');
    const c = COUNTRIES[selCountry];
    let cup;
    if (selCountry === mineK) cup = C.cup(); else cup = worldCup(selCountry);
    if (!cup) return html + '<div class="u8-dim">Pohár sa teraz nehrá.</div>';
    const total = cup.total;
    const nm = function (k) { const left = total - k; return left === 1 ? 'Finále' : left === 2 ? 'Semifinále' : left === 3 ? 'Štvrťfinále' : left === 4 ? 'Osemfinále' : (k + 1) + '. kolo'; };
    html += '<div class="u8-dim">' + esc(c.cup) + ' • klubov: ' + (cup.size) + ' (vrátane voľného žrebu)</div>';
    if (cup.winner) html += '<div class="u8-sec"><b>🏆 Víťaz: ' + esc(cup.winner) + '</b></div>';
    html += bracketHtml(cup.rounds, nm);
    const R = S.results[C.season() - 1];
    if (R && R.sup && R.sup[selCountry]) html += '<div class="u8-sec"><div class="u8-h">' + esc(c.sup) + ' (minulá sezóna)</div>' + esc(R.sup[selCountry]) + '</div>';
    return html;
  }

  function euHtml() {
    if (!lazyInit()) return '';
    buildEuro();
    let html = chips(EKEYS.map(function (k) { return [k, EURO_COMPS[k].name]; }), selEuro, 'u8Euro');
    const comp = S.euro.comps[selEuro];
    if (!comp) return html + '<div class="u8-dim">Súťaž sa nehrá.</div>';
    const my = comp.teams.indexOf(me()) >= 0;
    html += '<div class="u8-sec"><b>' + (my ? 'Tvoj klub hrá: ' + esc(comp.mine.stage) : 'Tvoj klub v tejto súťaži nehrá.') + '</b>' + (comp.winner ? '<div>🏆 Víťaz: ' + esc(comp.winner) + '</div>' : '') + '</div>';
    const rows = compTable(comp);
    const played = comp.rows[rows[0].club].p;
    html += '<div class="u8-h">Ligová fáza (' + played + '/' + comp.mdTotal + ')</div>' + tbl(rows, function (i) { return i < 8 ? 'zcl' : i < 24 ? 'zel' : 'zdn'; }, 'Modrá: priamy postup do osemfinále • Oranžová: play-off • Červená: koniec');
    const names = { po: 'Play-off', r16: 'Osemfinále', qf: 'Štvrťfinále', sf: 'Semifinále', fin: 'Finále' };
    ['po', 'r16', 'qf', 'sf', 'fin'].forEach(function (k) {
      const list = comp.ko[k] || [];
      if (!list.length) return;
      html += '<div class="u8-sec"><div class="u8-h">' + names[k] + '</div>' + list.map(function (t) {
        const mine = t.a === me() || t.b === me();
        let sc = '';
        if (t.l1) { const ag = tieAgg(t); sc = t.l2 || k === 'fin' ? (k === 'fin' ? t.l1[0] + num(t.etA) + ':' + (t.l1[1] + num(t.etB)) : ag[0] + ':' + ag[1]) : '1. zápas ' + t.l1[0] + ':' + t.l1[1]; }
        return '<div class="u8-row' + (mine ? ' mine' : '') + '"><span>' + esc(t.a) + ' <b>' + sc + '</b> ' + esc(t.b) + (t.pen ? ' <small>(pen. ' + t.pen.a + ':' + t.pen.b + ')</small>' : '') + '</span><small>' + (t.w ? '→ ' + esc(t.w) : '') + '</small></div>';
      }).join('') + '</div>';
    });
    return html;
  }

  function awardsBlock(list) {
    return list.map(function (a) {
      if (a.team) return '<div class="u8-sec"><div class="u8-h">' + esc(a.l) + '</div>' + a.team.map(function (x) { return '<div class="u8-row"><span>' + esc(x.n) + ' <small>' + esc(x.c) + '</small></span><small>' + esc(x.pos) + '</small></div>'; }).join('') + '</div>';
      return '<div class="u8-row"><span><small>' + esc(a.l) + '</small><br><b>' + esc(a.n) + '</b>' + (a.c && a.c !== a.n ? ' <small>' + esc(a.c) + '</small>' : '') + '</span><small>' + esc(a.d || '') + '</small></div>';
    }).join('');
  }

  function ocenHtml() {
    const seasons = Object.keys(S.awards).map(Number).sort(function (a, b) { return b - a; });
    if (!seasons.length) return '<div class="u8-dim">Ocenenia sa udeľujú po skončení sezóny.</div>';
    if (!selSeason || seasons.indexOf(selSeason) < 0) selSeason = seasons[0];
    const A = S.awards[selSeason];
    let html = chips(seasons.map(function (s) { return [s, C.seasonLabel(s)]; }), selSeason, 'u8Season');
    html += '<div class="u8-sec"><div class="u8-h">Svetové ocenenia</div>' + awardsBlock(A.g || []) + '</div>';
    if ((A.eu || []).length) html += '<div class="u8-sec"><div class="u8-h">Európske súťaže</div>' + awardsBlock(A.eu) + '</div>';
    Object.keys(A.lg || {}).forEach(function (lg) { html += '<div class="u8-sec"><div class="u8-h">' + esc(lg) + '</div>' + awardsBlock(A.lg[lg]) + '</div>'; });
    return html;
  }

  function histHtml() {
    const seasons = Object.keys(S.results).map(Number).sort(function (a, b) { return b - a; });
    if (!seasons.length) return '<div class="u8-dim">História sa vytvára po prvej odohranej sezóne.</div>';
    return seasons.map(function (s) {
      const R = S.results[s];
      let h = '<div class="u8-sec"><div class="u8-h">' + esc(C.seasonLabel(s)) + '</div>';
      Object.keys(R.champs).forEach(function (l) { if (tierOf(l) === 1) h += '<div class="u8-row"><span>' + esc(l) + '</span><b>' + esc(R.champs[l]) + '</b></div>'; });
      CKEYS.forEach(function (k) { if (R.cups[k]) h += '<div class="u8-row"><span>' + esc(COUNTRIES[k].cup) + '</span><b>' + esc(R.cups[k]) + '</b></div>'; });
      EKEYS.forEach(function (k) { if (R.euro[k]) h += '<div class="u8-row"><span>' + esc(EURO_COMPS[k].name) + '</span><b>' + esc(R.euro[k]) + '</b></div>'; });
      if ((R.moves || []).length) h += '<div class="u8-dim">' + R.moves.map(function (m) { return esc(m[0]) + ' → ' + esc(m[2]); }).join(' • ') + '</div>';
      return h + '</div>';
    }).join('');
  }

  function panelHtml() {
    if (!lazyInit()) return '';
    buildEuro();
    const c = myComp();
    if (!c) return '<div class="u8-dim">Tvoj klub sa v tejto sezóne nekvalifikoval do európskych súťaží. Do tabuľky sa pozri v paneli Súťaže → Európa.</div>';
    return '<div class="u8-dim">' + esc(EURO_COMPS[c.id].name) + ' – ' + esc(c.mine.stage) + '. Podrobnosti: panel 🏆 Súťaže → Európa.</div>';
  }

  function drawOne(pn) {
    const s = st();
    const cfg = PANELS[pn];
    let p = document.getElementById('u8-panel-' + pn);
    if (!p) { p = document.createElement('div'); p.id = 'u8-panel-' + pn; p.className = 'u8-panel'; document.body.appendChild(p); }
    let b = document.getElementById('u8-btn-' + pn);
    if (!b) { b = document.createElement('button'); b.id = 'u8-btn-' + pn; b.className = 'u8-btn'; b.type = 'button'; b.textContent = cfg.btn; b.style.bottom = cfg.bottom + 'px'; b.onclick = function () { window.u8Toggle(pn); }; document.body.appendChild(b); }
    const ready = !!(s && s.players && C.hasState());
    b.style.display = ready ? 'block' : 'none';
    if (!ready || !OPEN[pn]) { p.style.display = 'none'; return; }
    try { C.sync(); lazyInit(); } catch (e) {}
    const tabs = PANEL_TABS.filter(function (t) { return (t[3] || 'comp') === pn; });
    let tab = CURTAB[pn];
    if (!tabs.some(function (t) { return t[0] === tab; }) && tabs.length) tab = CURTAB[pn] = tabs[0][0];
    let body = '';
    try { body = PANEL_FN[tab](); } catch (e) { body = '<div class="u8-warn">Chyba: ' + esc(e.message) + '</div>'; console.error(e); }
    const keep = p.scrollTop;
    p.style.display = 'block';
    p.innerHTML = '<div class="u8-phead"><b>' + cfg.btn.split(' ')[0] + ' ' + cfg.title + ' – ' + esc(me()) + '</b><button type="button" class="u8-x" onclick="u8Toggle(\'' + pn + '\')">✕</button></div>' +
      '<div class="u8-chips">' + tabs.map(function (t) { return '<button type="button" class="u8-chip' + (tab === t[0] ? ' on' : '') + '" onclick="u8Tab(\'' + t[0] + '\',\'' + pn + '\')">' + t[1] + '</button>'; }).join('') + '</div><div class="u8-body">' + body + '</div>';
    p.scrollTop = keep;
  }

  function draw() { Object.keys(PANELS).forEach(function (pn) { try { drawOne(pn); } catch (e) { console.error(e); } }); }

  function style() {
    if (document.getElementById('u8-style')) return;
    const el = document.createElement('style');
    el.id = 'u8-style';
    el.textContent = `
      .u8-btn{display:none;position:fixed;right:14px;z-index:9998;padding:10px 14px;background:#6a3fb5;color:#fff;border:2px solid #fff;border-radius:12px;font-weight:700;font-size:13px;width:auto;margin:0;}
      .u8-panel{display:none;position:fixed;left:8px;right:8px;top:8px;bottom:8px;max-width:680px;margin:auto;background:#0f1722;color:#e6edf3;border:1px solid #2b3a4f;border-radius:14px;z-index:99999;overflow:auto;padding:12px;}
      .u8-phead{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;}
      .u8-chips{display:flex;gap:5px;overflow-x:auto;padding-bottom:6px;margin:4px 0;}
      button.u8-chip{flex:none;width:auto;margin:0;padding:6px 10px;font-size:12px;background:#26344a;color:#e6edf3;border:1px solid #35435a;border-radius:16px;font-weight:600;} button.u8-chip.on{background:#8a63e0;color:#fff;border-color:#8a63e0;}
      .u8-x{width:34px!important;height:34px;padding:0!important;margin:0!important;background:#26344a!important;color:#fff!important;border:1px solid #35435a!important;border-radius:50%;font-size:14px;flex:none;}
      .u8-dim{color:#8b9bb3;font-size:12px;margin:4px 0;} .u8-warn{background:#4a3a14;border:1px solid #8a6a1c;color:#ffe9a8;padding:9px;border-radius:9px;}
      .u8-sec{background:#1b2435;border:1px solid #26344a;border-radius:11px;padding:10px;margin:9px 0;} .u8-h{font-weight:800;margin-bottom:6px;font-size:13px;}
      .u8-row{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid #1d2a3d;font-size:13px;} .u8-row small{color:#8b9bb3;} .u8-row.mine{background:#2a2350;border-radius:6px;padding-left:5px;}
      .u8-scroll{overflow-x:auto;} table.u8-table{border-collapse:collapse;width:100%;font-size:12px;white-space:nowrap;} .u8-table th{color:#8b9bb3;text-align:left;padding:6px 5px;border-bottom:1px solid #35435a;} .u8-table td{padding:5px;border-bottom:1px solid #26344a;}
      .u8-table tr.zcl{background:#102a4a;} .u8-table tr.zel{background:#3a2810;} .u8-table tr.zecl{background:#0f3a2c;} .u8-table tr.zup{background:#123a1a;} .u8-table tr.zdn{background:#4a1616;} .u8-table tr.mine td{font-weight:800;color:#ffe08a;}
    `;
    el.textContent += CSS.join('\n');
    document.head.appendChild(el);
  }

  Object.assign(API, {
    version: 1,
    on: function () { try { return C.hasState(); } catch (e) { return false; } },
    augment: augment,
    mineQualified: mineQualified, mineText: mineText, reached: reached, panelHtml: panelHtml,
    state: function () { return S; }
  });
  window.u8Debug = { S: function () { return S; }, tick: tick, finishSeason: finishSeason, lazyInit: lazyInit, registry: registry, buildEuro: buildEuro, advanceLeagues: advanceLeagues, advanceEuro: advanceEuro, worldCup: worldCup, computeQualifiers: computeQualifiers };


  // ---------- ZÁVER ----------

  window.FM8 = API;
  window.FM5.registerExt(EXT);

  function boot() {
    style();
    draw();
    setInterval(function () {
      try {
        draw();
        drawIv();
        const sel = document.getElementById('filter-league');
        if (sel) ALL_LEAGUES.forEach(function (l) { if (!Array.prototype.some.call(sel.options, function (o) { return o.value === l || o.text === l; })) { const o = document.createElement('option'); o.textContent = l; sel.appendChild(o); } });
      } catch (e) {}
    }, 3000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
