/* FOOTBALL MANAGER 2026/27 – UPDATE 6 (upgrade6.js, s háčikmi pre Update 7)
   V index.html nechaj (v tomto poradí):  upgrade.js, upgrade2.js, upgrade5.js, upgrade6.js

   NOVÉ:  súpiska s triedením a kartou hráča • 34 reálnych formácií • alternatívne pozície a preškoľovanie pri tréningu •
          rokovania o prestupoch ako vo FIFE (klub + hráč) • predaj s rokovaním • hosťovanie s opciou na odkúpenie •
          nový tréning (XP, intenzita, individuálne plány) • mládežnícka akadémia • skauting • morálka • kapitán •
          taktické pokyny a štandardky (aj penalty) • Európsky pohár • ciele vedenia navyše • starnutie hráčov.
*/
(function () {
  'use strict';

  if (!window.FM5 || !window.FM5.core || typeof window.FM5.registerExt !== 'function') {
    console.error('upgrade6.js: najprv musí byť načítaný upgrade5.js (nová verzia).');
    return;
  }

  const C = window.FM5.core;
  const num = C.num, clamp = C.clamp, esc = C.esc, money = C.money;

  // ---------- STAV UPDATU 6 (ukladá sa do savu cez FM5) ----------

  function freshState() {
    return {
      v: 1,
      posOv: {},            // id -> { pos, alt }   zmeny pozícií
      retrain: {},          // id -> { to, prog, need }
      xp: {},               // id -> body skúseností k ďalšiemu +1 OVR
      phys: {},             // id -> tréningové dni zamerané na kondíciu (sezóna)
      plan: {},             // id -> individuálny plán
      attrOff: {},          // id -> { pac, sho, pas, dri, def, phy } drobné úpravy atribútov
      ratings: {},          // id -> posledné hodnotenia
      mins: {},             // id -> odohrané zápasy v základe (sezóna)
      motm: {},             // id -> hráč zápasu (sezóna)
      morale: {},           // id -> morálka 0..100
      talkDay: {},          // id -> deň posledného rozhovoru
      played: {},           // id -> posledných 6 zápasov (bity)
      careers: {},          // id -> [{ s, apps, goals, assists, avg }]
      owned: {},            // id -> [ovr, vek, potenciál] hráči, ktorých mám/mal som
      created: {},          // id -> celý objekt hráča (akadémia)
      intensity: 'normal',
      lastTrain: null,
      startOvr: {},         // id -> OVR na začiatku sezóny
      captain: '',
      tactics: { press: 'mid', line: 'normal', width: 'normal', tempo: 'normal', style: 'balanced' },
      setp: { pen: '', fk: '', corner: '' },
      fam: {},              // formácia -> zohratosť 0..100
      neg: {},              // id -> rokovanie o prestupe
      locks: {},            // id -> deň (absolútny), do ktorého sa nerokuje
      loans: {},            // id -> hosťovanie k nám
      outLoans: {},         // id -> hosťovanie od nás (opcia)
      askCount: {},         // id ponuky -> počet požiadaviek
      scout: { level: 1, tasks: [], known: {}, shortlist: [], log: [] },
      academy: { level: 1, list: [], promoted: 0, intake: 0 },
      obj: { picks: [], locked: false, season: 0, results: [], streak: 0, bestStreak: 0, startBudget: 0, reds: 0 },
      euro: { season: 0, built: false, qualified: false, comp: null, idx: 0, log: [], nextQual: null },
      lastApproach: -1,
      worldSeason: 1
    };
  }

  let S = freshState();

  // napojenie na Update 7 (ak je načítaný): prestupový rozpočet, mzdový limit, zárobky z predaja
  function fm7() { return window.FM7 || null; }
  function spendGuard(cost, kind, info) {
    const f = fm7();
    if (!f || typeof f.guard !== 'function') return '';
    try { return f.guard(cost, kind, info || {}) || ''; } catch (e) { return ''; }
  }
  function spendDone(cost, kind) {
    const f = fm7();
    if (f && typeof f.spent === 'function') { try { f.spent(cost, kind); } catch (e) {} }
  }
  function earnedHook(amount, kind, p) {
    const f = fm7();
    if (f && typeof f.earned === 'function') { try { f.earned(amount, kind, p); } catch (e) {} }
  }
  function trainMult() {
    const f = fm7();
    if (f && typeof f.trainMult === 'function') { try { return Number(f.trainMult()) || 1; } catch (e) {} }
    return 1;
  }

  function ms(v) { return Math.round(num(v)); }

  // ---------- POMOCNÉ ----------

  function hash(str) {
    let h = 2166136261;
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  // deterministický „náhodný“ generátor 0..1 podľa textu (aby sa rokovania nedali opakovať do vyhratia)
  function rnd(seed) {
    let a = hash(seed) + 0x6D2B79F5;
    a = Math.imul(a ^ (a >>> 15), a | 1);
    a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
    return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
  }

  function pick(arr, seed) {
    return arr[Math.floor(rnd(seed) * arr.length) % arr.length];
  }

  function st() { try { return state; } catch (e) { return null; } }
  function pool() { return C.pool(); }
  function me() { return C.me(); }
  function myRoster() { return C.myRoster(); }
  function find(id) { return C.find(id); }
  function pid(p) { return String(p.id); }
  function rosterOf(clubName) { return C.clubRoster(clubName).filter(function (p) { return p.club === clubName; }); }

  const ACAD_CLUB = 'Akadémia';

  function toast(t) { C.toast(t); }
  function news(type, text) { C.news(type, text); }
  function redraw() { C.redraw(); }
  function save() { C.save(); }

  function ordinal(n) { return n + '.'; }

  // ---------- POZÍCIE ----------

  const POS = ['GK', 'CB', 'LB', 'RB', 'LWB', 'RWB', 'CDM', 'CM', 'LM', 'RM', 'CAM', 'LW', 'RW', 'CF', 'ST'];
  const POS_SK = {
    GK: 'Brankár', CB: 'Stredný obranca', LB: 'Ľavý obranca', RB: 'Pravý obranca', LWB: 'Ľavý krídelný obranca', RWB: 'Pravý krídelný obranca',
    CDM: 'Defenzívny stredopoliar', CM: 'Stredopoliar', LM: 'Ľavý stredopoliar', RM: 'Pravý stredopoliar', CAM: 'Ofenzívny stredopoliar',
    LW: 'Ľavé krídlo', RW: 'Pravé krídlo', CF: 'Druhý útočník', ST: 'Hrot útoku'
  };
  const COORD = {
    GK: [0, 0], CB: [1, 0], LB: [1.6, -1], RB: [1.6, 1], LWB: [2.3, -1.2], RWB: [2.3, 1.2], CDM: [2.6, 0],
    CM: [3.6, 0], LM: [3.6, -1.2], RM: [3.6, 1.2], CAM: [4.6, 0], LW: [5, -1.3], RW: [5, 1.3], CF: [5.4, 0], ST: [6, 0]
  };

  function np(pos) {
    const k = String(pos || '').trim().toUpperCase().replace(/[_-]+/g, ' ');
    const map = {
      'GOALKEEPER': 'GK', 'LCB': 'CB', 'RCB': 'CB', 'SW': 'CB', 'FW': 'ST', 'STRIKER': 'ST', 'LF': 'LW', 'RF': 'RW',
      'LS': 'ST', 'RS': 'ST', 'DM': 'CDM', 'AM': 'CAM', 'LAM': 'CAM', 'RAM': 'CAM', 'LCM': 'CM', 'RCM': 'CM', 'LDM': 'CDM', 'RDM': 'CDM'
    };
    const r = map[k] || k;
    return POS.indexOf(r) >= 0 ? r : (r ? 'CM' : '');
  }

  function altList(p) {
    const main = np(p.pos);
    const out = [];
    String(p.alt || '').split(/[,;/|]+/).forEach(function (x) {
      const n = np(x);
      if (n && n !== main && out.indexOf(n) < 0) out.push(n);
    });
    return out;
  }

  function setAlt(p, list) {
    const main = np(p.pos);
    const out = [];
    list.forEach(function (x) { if (x && x !== main && out.indexOf(x) < 0) out.push(x); });
    p.alt = out.join(', ');
  }

  function rawPen(a, b) {
    if (a === b) return 0;
    if (a === 'GK' || b === 'GK') return 28;
    const A = COORD[a], B = COORD[b];
    if (!A || !B) return 12;
    const dd = A[0] - B[0], dl = (A[1] - B[1]) * 0.75;
    let pen = Math.round(2.6 * Math.sqrt(dd * dd + dl * dl));
    if ((a === 'LB' && b === 'LWB') || (a === 'LWB' && b === 'LB') || (a === 'RB' && b === 'RWB') || (a === 'RWB' && b === 'RB') || (a === 'ST' && b === 'CF') || (a === 'CF' && b === 'ST')) pen = 1;
    if (A[1] * B[1] < 0) pen += 2;
    return clamp(pen, 1, 18);
  }

  function dist(a, b) {
    if (a === b) return 0;
    const A = COORD[a], B = COORD[b];
    const dd = A[0] - B[0], dl = (A[1] - B[1]) * 0.75;
    return Math.sqrt(dd * dd + dl * dl) + (A[1] * B[1] < 0 ? 0.8 : 0);
  }

  // Penalizácia hráča, keď nastúpi na danom poste
  function fitPen(p, role) {
    if (!p) return 0;
    const r = np(role);
    const main = np(p.pos);
    if (r === main) return 0;
    const alts = altList(p);
    if (alts.indexOf(r) >= 0) return 0;
    if (r === 'GK' || main === 'GK') return 28;
    let best = rawPen(main, r);
    alts.forEach(function (a) { best = Math.min(best, rawPen(a, r) + 1); });
    const rt = S.retrain[pid(p)];
    if (rt && rt.to === r && rt.need > 0) best = best * (1 - 0.5 * clamp(rt.prog / rt.need, 0, 1));
    return Number(best.toFixed(1));
  }

  window.FM5.setFitHook(fitPen);

  function fitOvr(p, role) { return Math.max(1, num(p.ovr) - fitPen(p, role)); }

  function isNatural(p, role) { return fitPen(p, role) === 0; }

  // preškoľovanie
  function retrainOptions(p) {
    const main = np(p.pos);
    if (main === 'GK') return [];
    const have = [main].concat(altList(p));
    return POS.filter(function (x) { return x !== 'GK' && have.indexOf(x) < 0 && Math.min.apply(null, have.map(function (h) { return dist(h, x); })) <= 3.4; })
      .sort(function (a, b) {
        const da = Math.min.apply(null, have.map(function (h) { return dist(h, a); }));
        const db = Math.min.apply(null, have.map(function (h) { return dist(h, b); }));
        return da - db;
      });
  }

  function retrainNeed(p, to) {
    const have = [np(p.pos)].concat(altList(p));
    const d = Math.min.apply(null, have.map(function (h) { return dist(h, to); }));
    return clamp(Math.round(10 + 12 * d), 16, 90);
  }

  const MAX_RETRAIN = 3;
  function retrainCount() { return Object.keys(S.retrain).length; }

  function startRetrain(id, to) {
    const p = find(id);
    if (!p || p.club !== me()) return;
    to = np(to);
    if (np(p.pos) === 'GK' || to === 'GK') { toast('Brankár sa na hráča z poľa preškoliť nedá (a naopak).'); return; }
    if (S.retrain[id]) { toast('Tento hráč sa už preškoľuje.'); return; }
    if (retrainCount() >= MAX_RETRAIN) { toast('Tréneri zvládnu preškoľovať naraz najviac ' + MAX_RETRAIN + ' hráčov.'); return; }
    if (retrainOptions(p).indexOf(to) < 0) { toast('Na tento post sa hráč preškoliť nedá.'); return; }
    S.retrain[id] = { to: to, prog: 0, need: retrainNeed(p, to) };
    news('training', p.name + ' začal tréning na pozícii ' + to + ' (potrvá asi ' + S.retrain[id].need + ' tréningových dní).');
    save();
    refreshAll();
  }

  function cancelRetrain(id) {
    if (S.retrain[id]) {
      delete S.retrain[id];
      save();
      refreshAll();
    }
  }

  function setPrimary(id, to) {
    const p = find(id);
    if (!p || p.club !== me()) return;
    to = np(to);
    const alts = altList(p);
    if (alts.indexOf(to) < 0) return;
    const old = np(p.pos);
    p.pos = to;
    setAlt(p, [old].concat(alts.filter(function (x) { return x !== to; })));
    recordPos(p);
    news('training', p.name + ' má novú hlavnú pozíciu: ' + to + '.');
    save();
    refreshAll();
  }

  function recordPos(p) {
    S.posOv[pid(p)] = { pos: p.pos, alt: p.alt || '' };
  }

  function progressRetrain(intensityMul, focusMul) {
    const done = [];
    Object.keys(S.retrain).forEach(function (id) {
      const p = find(id);
      const rt = S.retrain[id];
      if (!p || p.club !== me()) { delete S.retrain[id]; return; }
      const age = num(p.age) || 25;
      const ageF = age <= 23 ? 1.25 : age <= 28 ? 1.0 : age <= 31 ? 0.8 : 0.6;
      const planF = S.plan[id] === 'tactics' ? 1.3 : 1;
      let inc = ageF * planF * intensityMul * focusMul;
      if (C.injured(p.id)) inc *= 0.5;
      rt.prog += inc;
      if (rt.prog >= rt.need) {
        const alts = altList(p);
        alts.push(rt.to);
        setAlt(p, alts.slice(-4));
        recordPos(p);
        delete S.retrain[id];
        done.push(p.name + ' (' + rt.to + ')');
        news('training', p.name + ' sa naučil hrať na pozícii ' + rt.to + ' – je to jeho nová alternatívna pozícia.');
      }
    });
    return done;
  }

  // ---------- FORMÁCIE ----------

  const OLD_ROWS = {
    '4-3-3': [1, 4, 3, 3], '4-2-3-1': [1, 4, 2, 3, 1], '4-4-2': [1, 4, 4, 2], '4-1-4-1': [1, 4, 1, 4, 1],
    '4-3-2-1': [1, 4, 3, 2, 1], '4-2-2-2': [1, 4, 2, 2, 2], '4-5-1': [1, 4, 5, 1], '4-1-2-1-2': [1, 4, 1, 2, 1, 2],
    '3-4-3': [1, 3, 4, 3], '3-5-2': [1, 3, 5, 2], '5-3-2': [1, 5, 3, 2], '5-2-3': [1, 5, 2, 3]
  };

  // nové formácie: riadky od obrany po útok, zľava doprava (brankár je vždy prvý)
  const NEW_FORMS = {
    '4-4-1-1': 'LB CB CB RB / LM CM CM RM / CF / ST',
    '4-3-3 Flat': 'LB CB CB RB / CM CM CM / LW ST RW',
    '4-3-3 Holding': 'LB CB CB RB / CM CDM CM / LW ST RW',
    '4-3-3 Attack': 'LB CB CB RB / CM CM CAM / LW ST RW',
    '4-3-3 False 9': 'LB CB CB RB / CDM CM CM / LW CF RW',
    '4-2-3-1 Wide': 'LB CB CB RB / CDM CDM / LM CAM RM / ST',
    '4-5-1 Attack': 'LB CB CB RB / LM CM CAM CM RM / ST',
    '4-2-4': 'LB CB CB RB / CM CM / LW ST ST RW',
    '4-3-1-2': 'LB CB CB RB / CM CM CM / CAM / ST ST',
    '4-1-3-2': 'LB CB CB RB / CDM / LM CAM RM / ST ST',
    '4-2-1-3': 'LB CB CB RB / CDM CDM / CAM / LW ST RW',
    '4-1-2-3': 'LB CB CB RB / CDM / CM CM / LW ST RW',
    '3-4-3 Wingbacks': 'CB CB CB / LWB CM CM RWB / LW ST RW',
    '3-4-1-2': 'CB CB CB / LWB CM CM RWB / CAM / ST ST',
    '3-4-2-1': 'CB CB CB / LWB CM CM RWB / CAM CAM / ST',
    '3-1-4-2': 'CB CB CB / CDM / LM CM CM RM / ST ST',
    '3-3-4': 'CB CB CB / CM CM CM / LW ST ST RW',
    '3-2-4-1': 'CB CB CB / CDM CDM / LM CAM CAM RM / ST',
    '5-3-2 Wingbacks': 'LWB CB CB CB RWB / CM CM CM / ST ST',
    '5-4-1': 'LB CB CB CB RB / LM CM CM RM / ST',
    '5-2-1-2': 'LWB CB CB CB RWB / CM CM / CAM / ST ST'
  };

  const FORM_ROWS = {};
  const FORM_ATK = {};

  function latOf(role) {
    const c = COORD[np(role)];
    return c ? c[1] : 0;
  }

  function registerFormations() {
    if (typeof FORMATIONS === 'undefined') return;
    Object.keys(NEW_FORMS).forEach(function (name) {
      if (FORMATIONS[name]) return;
      const roles = ['GK'];
      NEW_FORMS[name].split('/').forEach(function (r) {
        r.trim().split(/\s+/).forEach(function (x) { roles.push(x); });
      });
      if (roles.length === 11) FORMATIONS[name] = roles;
    });
    Object.keys(FORMATIONS).forEach(function (name) {
      if (FORM_ROWS[name]) return;
      const roles = FORMATIONS[name];
      let rows = [];
      if (OLD_ROWS[name]) {
        let at = 0;
        OLD_ROWS[name].forEach(function (cnt) {
          const idxs = [];
          for (let i = 0; i < cnt; i++) idxs.push(at++);
          rows.push(idxs);
        });
      } else if (NEW_FORMS[name]) {
        let at = 1;
        rows.push([0]);
        NEW_FORMS[name].split('/').forEach(function (r) {
          const idxs = [];
          r.trim().split(/\s+/).forEach(function () { idxs.push(at++); });
          rows.push(idxs);
        });
      } else {
        let prev = null;
        roles.forEach(function (r, i) {
          const g = C.posGroup(r);
          if (g !== prev) { rows.push([i]); prev = g; } else rows[rows.length - 1].push(i);
        });
      }
      rows = rows.map(function (row) {
        return row.slice().sort(function (a, b) { return latOf(roles[a]) - latOf(roles[b]); });
      });
      FORM_ROWS[name] = rows;
      let sc = 0;
      roles.forEach(function (r) {
        const x = np(r);
        sc += ({ ST: 1, CF: 1, LW: 1, RW: 1, CAM: 0.6, LM: 0.3, RM: 0.3, CM: 0, CDM: -0.4, LWB: -0.2, RWB: -0.2, LB: -0.35, RB: -0.35, CB: -0.6, GK: 0 })[x] || 0;
      });
      FORM_ATK[name] = sc;
    });
  }

  function formBias(name) {
    registerFormations();
    const base = FORM_ATK['4-4-2'] !== undefined ? FORM_ATK['4-4-2'] : 0;
    const sc = FORM_ATK[name] !== undefined ? FORM_ATK[name] : base;
    return clamp((sc - base) * 0.012, -0.05, 0.05);
  }

  function formGroup(name) {
    const n = parseInt(String(name).charAt(0), 10);
    return n === 3 ? 'Trojica obrancov' : n === 5 ? 'Päťka obrancov' : 'Štvorka obrancov';
  }

  function rebuildFormationSelect() {
    const sel = document.getElementById('formation');
    const s = st();
    if (!sel || typeof FORMATIONS === 'undefined') return;
    const names = Object.keys(FORMATIONS);
    const key = names.join('|');
    if (sel.getAttribute('data-u6') !== key) {
      const groups = {};
      names.forEach(function (n) {
        const g = formGroup(n);
        (groups[g] = groups[g] || []).push(n);
      });
      sel.innerHTML = ['Štvorka obrancov', 'Trojica obrancov', 'Päťka obrancov'].filter(function (g) { return groups[g]; }).map(function (g) {
        return '<optgroup label="' + g + '">' + groups[g].map(function (n) { return '<option value="' + esc(n) + '">' + esc(n) + '</option>'; }).join('') + '</optgroup>';
      }).join('');
      sel.setAttribute('data-u6', key);
    }
    if (s && s.formation) sel.value = s.formation;
  }

  // ---------- ZOSTAVA ----------

  function slotScore(p, role) {
    return num(p.ovr) - fitPen(p, role) - C.fatigue(p.id) * 0.08 - (C.unavailable(p.id) ? 60 : 0);
  }

  function rolesNow() {
    const s = st();
    const F = typeof FORMATIONS !== 'undefined' ? FORMATIONS : {};
    return ((s && F[s.formation]) || F['4-3-3'] || ['GK', 'LB', 'CB', 'CB', 'RB', 'CDM', 'CM', 'CM', 'LW', 'ST', 'RW']).slice(0, 11);
  }

  // najlepšie priradenie hráčov na posty (greedy + výmeny)
  function assignRoles(players, roles) {
    const n = roles.length;
    const left = players.slice();
    const out = new Array(n).fill(null);
    const order = roles.map(function (r, i) { return i; }).sort(function (a, b) {
      const ga = roles[a] === 'GK' ? -1 : 0, gb = roles[b] === 'GK' ? -1 : 0;
      if (ga !== gb) return ga - gb;
      const ca = left.filter(function (p) { return fitPen(p, roles[a]) <= 2; }).length;
      const cb = left.filter(function (p) { return fitPen(p, roles[b]) <= 2; }).length;
      return ca - cb;
    });
    order.forEach(function (i) {
      if (!left.length) return;
      let bi = 0, bs = -1e9;
      left.forEach(function (p, k) {
        const sc = slotScore(p, roles[i]);
        if (sc > bs) { bs = sc; bi = k; }
      });
      out[i] = left.splice(bi, 1)[0];
    });
    let improved = true, guard = 0;
    while (improved && guard++ < 30) {
      improved = false;
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          if (!out[i] || !out[j]) continue;
          const cur = slotScore(out[i], roles[i]) + slotScore(out[j], roles[j]);
          const alt = slotScore(out[j], roles[i]) + slotScore(out[i], roles[j]);
          if (alt > cur + 0.01) {
            const t = out[i]; out[i] = out[j]; out[j] = t;
            improved = true;
          }
        }
      }
    }
    return out;
  }

  function ensureOrder() {
    const s = st();
    if (!s) return [];
    if (!Array.isArray(s.lineup)) s.lineup = [];
    const set = new Set(s.lineup.filter(function (x) { return x !== null && x !== undefined; }).map(String));
    const ros = myRoster();
    const ids = new Set(ros.map(pid));
    const poolIds = ros.filter(function (p) { return !set.has(pid(p)); })
      .sort(function (a, b) { return num(b.ovr) - num(a.ovr); }).map(function (p) { return p.id; });
    if (!Array.isArray(s.squadOrder)) {
      s.squadOrder = poolIds;
    } else {
      const kept = s.squadOrder.filter(function (id) { return !set.has(String(id)) && ids.has(String(id)); });
      const keptSet = new Set(kept.map(String));
      s.squadOrder = kept.concat(poolIds.filter(function (id) { return !keptSet.has(String(id)); }));
    }
    return s.squadOrder;
  }

  let picked = null;

  function autoLineup() {
    const s = st();
    if (!s) return;
    const roles = rolesNow();
    let cand = myRoster();
    const avail = cand.filter(function (p) { return !C.unavailable(p.id); });
    if (avail.length >= 11) cand = avail;
    const res = assignRoles(cand, roles);
    s.lineup = res.map(function (p) { return p ? p.id : null; });
    s.squadOrder = null;
    ensureOrder();
    s.squadOrder = (s.squadOrder || []).map(find).filter(Boolean).sort(function (a, b) { return num(b.ovr) - num(a.ovr); }).map(function (p) { return p.id; });
    picked = null;
  }

  window.resetLineup = function () {
    if (!st() || !st().players) return;
    registerFormations();
    autoLineup();
    try { if (typeof selectedSlot !== 'undefined') selectedSlot = null; } catch (e) {}
  };

  function msg(t) {
    const el = document.getElementById('swap-message');
    if (el) el.textContent = t;
  }

  window.changeFormation = function () {
    const s = st();
    const sel = document.getElementById('formation');
    if (!s || !sel) return;
    registerFormations();
    s.formation = sel.value;
    const roles = rolesNow();
    const ros = myRoster();
    const cur = (s.lineup || []).map(function (id) {
      return id === null || id === undefined ? null : ros.find(function (p) { return pid(p) === String(id); }) || null;
    }).filter(Boolean);
    const res = assignRoles(cur, roles);
    const rest = ros.filter(function (p) { return !res.some(function (x) { return x && x.id === p.id; }); });
    for (let i = 0; i < roles.length; i++) {
      if (!res[i]) {
        let bi = -1, bs = -1e9;
        rest.forEach(function (p, k) { const sc = slotScore(p, roles[i]); if (sc > bs) { bs = sc; bi = k; } });
        if (bi >= 0) res[i] = rest.splice(bi, 1)[0];
      }
    }
    s.lineup = res.map(function (p) { return p ? p.id : null; });
    s.squadOrder = null;
    picked = null;
    ensureOrder();
    if (S.fam[s.formation] === undefined) S.fam[s.formation] = 35;
    window.renderTeam();
    msg('Formácia ' + s.formation + ': hráči boli automaticky preusporiadaní na nové posty. Zohratosť formácie: ' + Math.round(S.fam[s.formation]) + '%.');
    save();
  };

  window.pickSwap = function (zone, idx) {
    const s = st();
    if (!s) return;
    const order = ensureOrder();
    const i = Number(idx);
    if (!picked) {
      picked = { zone: zone, idx: i };
      window.renderTeam();
      return;
    }
    if (picked.zone === zone && picked.idx === i) {
      picked = null;
      window.renderTeam();
      return;
    }
    const read = function (it) { return it.zone === 'lineup' ? s.lineup[it.idx] : order[it.idx]; };
    const write = function (it, v) { if (it.zone === 'lineup') s.lineup[it.idx] = v; else order[it.idx] = v; };
    const a = read(picked), b = read({ zone: zone, idx: i });
    write(picked, b);
    write({ zone: zone, idx: i }, a);
    s.squadOrder = order.filter(function (x) { return x !== null && x !== undefined; });
    picked = null;
    window.renderTeam();
    msg('Výmena hotová.');
    save();
  };

  window.swapPlayer = function (id) {
    const s = st();
    if (!s) return;
    const sid = String(id || '');
    const li = (s.lineup || []).findIndex(function (x) { return String(x) === sid; });
    if (li >= 0) return window.pickSwap('lineup', li);
    const order = ensureOrder();
    const oi = order.findIndex(function (x) { return String(x) === sid; });
    if (oi >= 0) return window.pickSwap(oi < 7 ? 'bench' : 'reserves', oi);
  };

  window.u6AutoLineup = function () {
    autoLineup();
    window.renderTeam();
    msg('Zostava bola automaticky zostavená podľa formy, únavy a pozícií.');
    save();
  };

  function shortName(name) {
    const parts = String(name || '').trim().split(/\s+/);
    const last = parts[parts.length - 1] || '';
    return last.length <= 10 ? last : last.slice(0, 9) + '…';
  }

  function statusIcons(p) {
    let t = '';
    if (C.injured(p.id)) t += '🩹';
    if (C.banned(p.id)) t += '🟥';
    if (C.yellows(p.id) % 5 === 4) t += '🟨';
    if (S.retrain[p.id]) t += '🔄';
    if (S.captain === pid(p)) t += '©';
    return t;
  }

  function fatClass(p) {
    const f = C.fatigue(p.id);
    return f >= 70 ? 'bad' : f >= 45 ? 'mid' : 'ok';
  }

  function benchRow(p, zone, idx) {
    const isSel = picked && picked.zone === zone && picked.idx === idx;
    let fitTxt = '';
    if (picked && picked.zone === 'lineup') {
      const role = rolesNow()[picked.idx];
      const pen = fitPen(p, role);
      fitTxt = '<span class="u6-fit ' + (pen === 0 ? 'ok' : pen <= 4 ? 'mid' : 'bad') + '">' + esc(role) + ' ' + Math.round(num(p.ovr) - pen) + '</span>';
    }
    return '<div class="u6-prow' + (isSel ? ' sel' : '') + '">' +
      '<span class="u6-ovr">' + esc(p.ovr) + '</span>' +
      '<span class="u6-pos">' + esc(np(p.pos)) + '</span>' +
      '<span class="u6-pname" onclick="u6OpenPlayer(\'' + esc(p.id) + '\')">' + esc(p.name) + ' <small>' + esc(statusIcons(p)) + '</small>' +
        '<small class="u6-sub">' + (p.age ? esc(p.age) + ' r. • ' : '') + 'únava <b class="' + fatClass(p) + '">' + Math.round(C.fatigue(p.id)) + '%</b>' +
        (altList(p).length ? ' • ' + esc(altList(p).join('/')) : '') + '</small></span>' +
      fitTxt +
      '<button type="button" class="u6-mini" onclick="pickSwap(\'' + zone + '\',' + idx + ')">' + (isSel ? 'Zrušiť' : 'Vymeniť') + '</button>' +
    '</div>';
  }

  window.playerButton = function (p) {
    const order = ensureOrder();
    const idx = Math.max(0, order.findIndex(function (id) { return String(id) === String(p.id); }));
    return benchRow(p, idx < 7 ? 'bench' : 'reserves', idx);
  };

  window.renderTeam = function () {
    const s = st();
    if (!s || !Array.isArray(s.players)) return;
    registerFormations();
    rebuildFormationSelect();
    const pitch = document.getElementById('pitch-players');
    const benchEl = document.getElementById('bench');
    const resEl = document.getElementById('reserves');
    if (!pitch || !benchEl || !resEl) return;
    const roles = rolesNow();
    if (!Array.isArray(s.lineup)) s.lineup = [];
    const rows = FORM_ROWS[s.formation] || FORM_ROWS['4-3-3'] || [[0], [1, 2, 3, 4], [5, 6, 7], [8, 9, 10]];
    const order = ensureOrder();
    const byId = new Map(myRoster().map(function (p) { return [pid(p), p]; }));

    let html = '';
    rows.slice().reverse().forEach(function (row) {
      html += '<div class="u6-pitch-row">';
      row.forEach(function (slot) {
        const id = s.lineup[slot];
        const p = id === null || id === undefined ? null : byId.get(String(id));
        const role = roles[slot] || 'CM';
        const pen = p ? fitPen(p, role) : 0;
        const isSel = picked && picked.zone === 'lineup' && picked.idx === slot;
        const unav = p && C.unavailable(p.id);
        const sub = isSel ? 'VYBRANÝ' : unav ? (C.injured(p.id) ? '🩹 zranený' : '🟥 trest') : pen > 0 ? '! ' + np(p.pos) : p ? (statusIcons(p) || (p.age ? p.age + ' r.' : '—')) : '—';
        html += '<div class="u6-slot' + (isSel ? ' sel' : '') + (pen > 0 ? ' warn' : '') + (unav ? ' out' : '') + '" onclick="pickSwap(\'lineup\',' + slot + ')">' +
          '<div class="u6-st"><span class="r">' + esc(role) + '</span><span class="o' + (pen > 0 ? ' w' : '') + '">' + (p ? Math.round(num(p.ovr) - pen) : '-') + '</span></div>' +
          '<div class="u6-sn">' + (p ? esc(shortName(p.name)) : 'Voľné') + '</div>' +
          '<div class="u6-ss' + (pen > 0 || unav || isSel ? ' w' : '') + '">' + esc(sub) + '</div>' +
          (p ? '<div class="u6-sf"><i class="' + fatClass(p) + '" style="width:' + clamp(100 - C.fatigue(p.id), 4, 100) + '%"></i></div>' : '') +
        '</div>';
      });
      html += '</div>';
    });
    pitch.innerHTML = html;

    const bl = [], rl = [];
    order.forEach(function (id, i) {
      const p = byId.get(String(id));
      if (!p) return;
      if (i < 7) bl.push(benchRow(p, 'bench', i)); else rl.push(benchRow(p, 'reserves', i));
    });
    benchEl.innerHTML = bl.join('') || "<p class='muted'>Striedačka je prázdna.</p>";
    resEl.innerHTML = rl.join('') || "<p class='muted'>Rezervný tím je prázdny.</p>";
    renderTeamExtra(roles);
  };

  // ---------- MENÁ (regeni, akadémia) ----------

  const FIRST = ['Luca', 'Marco', 'Mateo', 'Hugo', 'Leo', 'Noah', 'Jan', 'Pablo', 'Diego', 'Rafael', 'Thomas', 'Ethan', 'Samuel', 'Adam', 'Kevin', 'Yusuf', 'Omar', 'Ibrahim', 'Karim', 'Mehdi', 'Lucas', 'Gabriel', 'Felipe', 'Andrés', 'Jonas', 'Felix', 'Moritz', 'Jakub', 'Marek', 'Tomáš', 'Luka', 'Nikola', 'Matej', 'Dario', 'Enzo', 'Lorenzo', 'Nico', 'Théo', 'Antoine', 'Romain', 'Jules', 'Ousmane', 'Kofi', 'Emil', 'Oskar', 'Sven', 'Callum', 'Jack', 'Harvey', 'Declan'];
  const LAST = ['Rossi', 'Moretti', 'Garcia', 'Fernandez', 'Lopez', 'Silva', 'Santos', 'Costa', 'Pereira', 'Martin', 'Dubois', 'Laurent', 'Moreau', 'Bernard', 'Muller', 'Schneider', 'Weber', 'Wagner', 'Becker', 'Hoffmann', 'Novak', 'Kovac', 'Horvat', 'Petrovic', 'Ivanov', 'Smith', 'Taylor', 'Walker', 'Wright', 'Hughes', 'Carter', 'Bailey', 'Diallo', 'Traore', 'Camara', 'Keita', 'Mensah', 'Boateng', 'Okafor', 'Ndiaye', 'Alves', 'Ribeiro', 'Gomes', 'Mendes', 'Torres', 'Navarro', 'Ramos', 'Ortega', 'Bianchi', 'Conti', 'Greco', 'Ferrari', 'Esposito', 'Marino', 'Bruno', 'Vidal', 'Roca', 'Soler', 'Lindgren', 'Berg', 'Holm', 'Nilsen', 'Jensen', 'Visser', 'Jansen', 'de Vries', 'Bakker', 'Peeters', 'Maes', 'Hrubý', 'Kratochvíl', 'Baláž', 'Mazúr', 'Tóth', 'Varga', 'Nagy', 'Demir', 'Yilmaz', 'Kaya', 'Arslan'];

  function genName(seed) {
    return pick(FIRST, seed + '|f') + ' ' + pick(LAST, seed + '|l');
  }

  // ---------- ZÁKLAD HRÁČOV A STARNUTIE SVETA ----------

  const RETIRED = 'Ukončili kariéru';

  function captureBase(p) {
    if (!p || p.u6b || !p._h) return;
    p.u6b = [num(p.ovr), num(p.age), num(p.potential) || num(p.ovr), p.name, p.pos, p.alt || ''];
  }

  function captureAll() {
    pool().forEach(captureBase);
  }

  function reprice(p) {
    if (typeof window.estimateValue === 'function') {
      const v = window.estimateValue(p);
      if (v) p.price = v;
    }
  }

  // jeden ročný krok vývoja pre hráča mimo môjho tímu (deterministický)
  function aiStep(t, id, k, seedName) {
    let ovr = t[0], pot = t[1], age = t[2], name = t[3];
    const r = rnd('ai|' + id + '|' + k);
    const gap = Math.max(0, pot - ovr);
    let d;
    if (age <= 21) d = gap * 0.30 + (r - 0.5) * 2.2;
    else if (age <= 24) d = gap * 0.22 + (r - 0.5) * 1.8;
    else if (age <= 27) d = gap * 0.15 + (r - 0.5) * 1.4;
    else if (age <= 29) d = (r - 0.6) * 1.4;
    else if (age <= 31) d = -0.5 - r * 0.9;
    else if (age <= 34) d = -1.0 - r * 1.4;
    else d = -1.8 - r * 1.6;
    ovr = clamp(ovr + Math.round(d), 40, 99);
    age += 1;
    pot = age >= 28 ? ovr : Math.max(ovr, pot);
    if (age >= 36) {
      // „regen“: legenda skončí a na jej mieste vyrastie mladý hráč
      const rr = rnd('regen|' + id + '|' + k);
      const oldOvr = ovr;
      age = 17 + Math.floor(rnd('regenage|' + id + '|' + k) * 3);
      ovr = clamp(Math.round(46 + (oldOvr - 60) * 0.3 + rr * 8), 42, 66);
      pot = clamp(Math.round(60 + (oldOvr - 60) * 0.55 + rnd('regenpot|' + id + '|' + k) * 16), ovr + 4, 90);
      name = genName('regen|' + id + '|' + k);
    }
    return [ovr, pot, age, name];
  }

  function ownedSet() { return S.owned; }

  function worldTo(targetSeason) {
    // prepočíta všetkých hráčov (okrem tých, ktorých sledujem sám) z ich základu po (targetSeason-1) krokov
    pool().forEach(function (p) {
      if (!p || !p.u6b || S.owned[pid(p)] || S.created[pid(p)]) return;
      const b = p.u6b;
      let t = [b[0], b[2], b[1], b[3]];
      for (let k = 1; k < targetSeason; k++) t = aiStep(t, p.id, k);
      p.ovr = t[0]; p.potential = t[1]; p.age = t[2]; p.name = t[3];
      if (targetSeason === 1) { p.pos = b[4]; p.alt = b[5]; }
      reprice(p);
    });
    S.worldSeason = targetSeason;
  }

  function recordOwned() {
    myRoster().forEach(function (p) {
      S.owned[pid(p)] = [num(p.ovr), num(p.age), num(p.potential) || num(p.ovr), p.name];
    });
    Object.keys(S.owned).forEach(function (id) {
      const p = find(id);
      if (p) S.owned[id] = [num(p.ovr), num(p.age), num(p.potential) || num(p.ovr), p.name];
    });
  }

  function markOwned(p) {
    if (p && !S.owned[pid(p)]) S.owned[pid(p)] = [num(p.ovr), num(p.age), num(p.potential) || num(p.ovr), p.name];
  }

  // ---------- ATRIBÚTY (odvodené od OVR a pozície) ----------

  const ATTR_KEYS = ['pac', 'sho', 'pas', 'dri', 'def', 'phy'];
  const ATTR_NAMES = { pac: 'Rýchlosť', sho: 'Streľba', pas: 'Prihrávky', dri: 'Dribling', def: 'Obrana', phy: 'Fyzička' };
  const GK_KEYS = ['div', 'han', 'kic', 'ref', 'spd', 'pos'];
  const GK_NAMES = { div: 'Robinzonáda', han: 'Chytanie', kic: 'Výkopy', ref: 'Reflexy', spd: 'Rýchlosť', pos: 'Postavenie' };
  const PROFILE = {
    FWD: { pac: 2, sho: 4, pas: -6, dri: 2, def: -34, phy: -3 },
    WING: { pac: 5, sho: -5, pas: -3, dri: 4, def: -30, phy: -10 },
    ATT: { pac: -3, sho: 0, pas: 2, dri: 3, def: -28, phy: -10 },
    CM: { pac: -6, sho: -10, pas: 2, dri: -2, def: -10, phy: -3 },
    CDM: { pac: -8, sho: -15, pas: -2, dri: -8, def: 2, phy: 2 },
    FB: { pac: 3, sho: -22, pas: -8, dri: -6, def: -2, phy: -3 },
    CB: { pac: -6, sho: -30, pas: -12, dri: -17, def: 4, phy: 3 }
  };

  function profileOf(pos) {
    const x = np(pos);
    if (x === 'ST' || x === 'CF') return PROFILE.FWD;
    if (x === 'LW' || x === 'RW' || x === 'LM' || x === 'RM') return PROFILE.WING;
    if (x === 'CAM') return PROFILE.ATT;
    if (x === 'CM') return PROFILE.CM;
    if (x === 'CDM') return PROFILE.CDM;
    if (x === 'CB') return PROFILE.CB;
    return PROFILE.FB;
  }

  function attrsOf(p) {
    const id = pid(p);
    const ovr = num(p.ovr);
    const off = S.attrOff[id] || {};
    if (np(p.pos) === 'GK') {
      const gk = { div: 0, han: -1, kic: -4, ref: 1, spd: -25, pos: 0 };
      return GK_KEYS.map(function (k) {
        return { k: k, name: GK_NAMES[k], v: clamp(Math.round(ovr + gk[k] + (rnd(id + k) - 0.5) * 6 + num(off[k])), 20, 99) };
      });
    }
    const prof = profileOf(p.pos);
    const age = num(p.age) || 25;
    return ATTR_KEYS.map(function (k) {
      let v = ovr + prof[k] + (rnd(id + k) - 0.5) * 9 + num(off[k]);
      if (k === 'pac' && age > 29) v -= (age - 29) * 1.3;
      if (k === 'phy' && age > 29) v -= (age - 29) * 0.4;
      if (k === 'phy' && age < 21) v -= (21 - age) * 1.5;
      return { k: k, name: ATTR_NAMES[k], v: clamp(Math.round(v), 20, 99) };
    });
  }

  function leadership(p) {
    const age = num(p.age) || 25;
    return clamp(Math.round(35 + (age - 22) * 2.2 + (num(p.ovr) - 70) * 0.6 + (rnd('lead|' + p.id) - 0.5) * 20), 15, 97);
  }

  // ---------- TRÉNING ----------

  const INTENSITY = {
    light: { label: 'Ľahká', xp: 0.55, fat: -2, inj: 0.0004, desc: 'Menej únavy a zranení, pomalší rast.' },
    normal: { label: 'Normálna', xp: 1, fat: 0, inj: 0.0010, desc: 'Vyvážená záťaž.' },
    hard: { label: 'Ťažká', xp: 1.35, fat: 4, inj: 0.0025, desc: 'Rýchlejší rast, viac únavy a rizika zranenia.' },
    max: { label: 'Maximálna', xp: 1.7, fat: 8, inj: 0.0050, desc: 'Najrýchlejší rast, ale veľká únava a vysoké riziko zranení.' }
  };

  const PLANS = {
    auto: 'Automaticky (podľa pozície)',
    attack: 'Útok a streľba',
    defence: 'Obrana',
    physical: 'Kondícia a sila',
    technique: 'Technika a prihrávky',
    tactics: 'Taktika a nové posty',
    gk: 'Brankárske tréningy'
  };

  const FOCUS_LABEL = { balanced: 'Vyvážený', attack: 'Útok', defense: 'Defenzíva', fitness: 'Kondícia', recovery: 'Regenerácia', tactics: 'Taktika' };

  function bestPlan(p) {
    const x = np(p.pos);
    if (x === 'GK') return 'gk';
    const g = C.posGroup(x);
    if (g === 'DEF') return 'defence';
    if (g === 'FWD') return 'attack';
    return 'technique';
  }

  function planOf(p) { return S.plan[pid(p)] || 'auto'; }

  function planMul(p) {
    const plan = planOf(p);
    if (plan === 'auto') return 1.0;
    const isGk = np(p.pos) === 'GK';
    if (plan === 'gk') return isGk ? 1.2 : 0.4;
    if (isGk && plan !== 'physical') return 0.5;
    if (plan === bestPlan(p)) return 1.18;
    if (plan === 'physical' || plan === 'tactics') return 1.02;
    return 0.85;
  }

  function ageFactor(age) {
    if (age <= 19) return 1;
    if (age <= 21) return 0.9;
    if (age <= 23) return 0.75;
    if (age <= 25) return 0.55;
    if (age <= 27) return 0.35;
    if (age <= 29) return 0.15;
    return 0;
  }

  function xpNeed(p) { return 36 + Math.max(0, num(p.ovr) - 65) * 1.2; }

  function playShare(id) {
    let b = num(S.played[id]), c = 0;
    for (let i = 0; i < 6; i++) { if (b & (1 << i)) c++; }
    return c / 6;
  }

  function focusMul(focus, p) {
    const g = C.posGroup(np(p.pos));
    if (focus === 'attack') return (g === 'FWD' || np(p.pos) === 'CAM') ? 1.2 : 0.9;
    if (focus === 'defense') return (g === 'DEF' || g === 'GK') ? 1.2 : 0.9;
    if (focus === 'fitness') return 0.85;
    if (focus === 'recovery') return 0.3;
    if (focus === 'tactics') return 0.9;
    return 1;
  }

  function dailyXp(p, focus) {
    const id = pid(p);
    const gap = num(p.potential) - num(p.ovr);
    if (gap <= 0) return 0;
    const I = INTENSITY[S.intensity] || INTENSITY.normal;
    const fat = C.fatigue(p.id);
    const fatMul = fat > 80 ? 0.5 : fat > 65 ? 0.75 : fat > 50 ? 0.9 : 1;
    const ptMul = 0.85 + 0.35 * playShare(id);
    const formMul = 1 + (clamp(num(p.form) || 75, 40, 99) - 75) / 250;
    let v = 2.25 * ageFactor(num(p.age) || 25) * clamp(gap / 16, 0, 1.1) * I.xp * focusMul(focus, p) * planMul(p) * fatMul * ptMul * formMul;
    if (C.injured(p.id)) v *= 0.3;
    return v * trainMult();
  }

  function growPlayer(p) {
    p.ovr = Math.min(99, num(p.ovr) + 1);
    if (num(p.potential) < p.ovr) p.potential = p.ovr;
    reprice(p);
    const id = pid(p);
    const plan = planOf(p) === 'auto' ? bestPlan(p) : planOf(p);
    const key = plan === 'attack' ? 'sho' : plan === 'defence' ? 'def' : plan === 'physical' ? 'phy' : plan === 'technique' ? 'pas' : plan === 'gk' ? 'ref' : 'dri';
    const off = S.attrOff[id] || (S.attrOff[id] = {});
    let k = key;
    if (np(p.pos) === 'GK') k = GK_KEYS.indexOf(key) >= 0 ? key : 'ref';
    off[k] = num(off[k]) + 1;
    const c = C.contract(p);
    if (c && num(c.wage) < C.wageFor(p)) C.setContract(p.id, { end: c.end, wage: c.wage });
  }

  function trainingHandler(ctx) {
    const focus = ctx.focus;
    const I = INTENSITY[S.intensity] || INTENSITY.normal;
    const roster = myRoster();
    const fatBase = { fitness: 2, recovery: -12, balanced: 5, tactics: 4, attack: 6, defense: 6 }[focus];
    const fatDelta = (fatBase === undefined ? 5 : fatBase) + I.fat;
    const grown = [], hurt = [];
    const gains = [];
    roster.forEach(function (p) {
      markOwned(p);
      const id = pid(p);
      const plan = planOf(p);
      C.setFatigue(p.id, C.fatigue(p.id) + fatDelta + (plan === 'physical' ? -1 : plan === 'auto' ? 0 : 1));
      if (focus === 'fitness' || focus === 'recovery' || plan === 'physical') S.phys[id] = num(S.phys[id]) + 1;
      const xp = dailyXp(p, focus);
      if (xp > 0) {
        S.xp[id] = num(S.xp[id]) + xp;
        gains.push([id, xp]);
        let guard = 0;
        while (S.xp[id] >= xpNeed(p) && num(p.ovr) < num(p.potential) && guard++ < 3) {
          S.xp[id] -= xpNeed(p);
          growPlayer(p);
          grown.push(p.name + ' (' + p.ovr + ')');
        }
        if (num(p.ovr) >= num(p.potential)) S.xp[id] = 0;
      }
      // zranenie na tréningu
      const age = num(p.age) || 25;
      const fat = C.fatigue(p.id);
      let risk = I.inj * (1 + Math.max(0, fat - 60) / 40) * (age >= 31 ? 1.3 : 1);
      if (focus === 'recovery') risk *= 0.2;
      if (!C.injured(p.id) && Math.random() < risk) {
        const games = C.injuryGames();
        C.setInjury(p.id, games);
        hurt.push(p.name + ' (' + games + ' z.)');
        news('injury', p.name + ' sa zranil na tréningu, vynechá ' + games + ' ' + (games === 1 ? 'zápas' : games < 5 ? 'zápasy' : 'zápasov') + '.');
      }
    });
    if (focus === 'tactics' && S.intensity !== 'light') C.teamBonus(me(), 0.08);
    const rtDone = progressRetrain(I.xp, focus === 'tactics' ? 1.15 : 1);
    if (grown.length) news('training', 'Rast OVR: ' + grown.slice(0, 6).join(', ') + (grown.length > 6 ? ' a ďalší' : '') + '.');
    gains.sort(function (a, b) { return b[1] - a[1]; });
    S.lastTrain = {
      s: C.season(), d: C.day(), focus: focus, intensity: S.intensity,
      grown: grown, hurt: hurt, retrained: rtDone,
      top: gains.slice(0, 5).map(function (g) { const pl = find(g[0]); return { name: pl ? pl.name : g[0], xp: Number(g[1].toFixed(2)) }; })
    };
    const label = FOCUS_LABEL[focus] || focus;
    return 'Tréning (' + label + ', ' + I.label.toLowerCase() + ', únava ' + (fatDelta >= 0 ? '+' : '') + fatDelta + '%)' +
      (grown.length ? ' • Rast OVR: ' + grown.slice(0, 3).join(', ') + (grown.length > 3 ? '…' : '') : '') +
      (hurt.length ? ' • Zranenie: ' + hurt.join(', ') : '') +
      (rtDone.length ? ' • Nová pozícia: ' + rtDone.join(', ') : '') + '.';
  }

  window.FM5.setTrainingHandler(trainingHandler);

  // ---------- MORÁLKA, KAPITÁN ----------

  function morale(id) { return S.morale[id] === undefined ? 70 : S.morale[id]; }
  function setMorale(id, v) { S.morale[id] = clamp(Math.round(v * 10) / 10, 10, 100); }

  function moraleLabel(v) {
    if (v >= 85) return 'Nadšený';
    if (v >= 70) return 'Spokojný';
    if (v >= 50) return 'Priemerný';
    if (v >= 35) return 'Nespokojný';
    return 'Veľmi nespokojný';
  }

  function xiPlayers(club) {
    try { return C.xi(club || me()) || []; } catch (e) { return []; }
  }

  function teamMorale() {
    const xi = xiPlayers();
    if (!xi.length) return 70;
    return xi.reduce(function (s, p) { return s + morale(p.id); }, 0) / xi.length;
  }

  function captainPlayer() {
    const c = S.captain ? find(S.captain) : null;
    return c && c.club === me() ? c : null;
  }

  function autoCaptain(silent) {
    const ros = myRoster();
    if (!ros.length) return null;
    const best = ros.slice().sort(function (a, b) { return leadership(b) + num(b.ovr) * 0.3 - leadership(a) - num(a.ovr) * 0.3; })[0];
    S.captain = pid(best);
    if (!silent) news('club', best.name + ' je novým kapitánom tímu.');
    return best;
  }

  function ensureCaptain() {
    if (!captainPlayer() && myRoster().length) autoCaptain(S.captainSet === undefined);
  }

  // ---------- TAKTIKA ----------

  const TACTIC_OPTS = {
    press: { label: 'Pressing', opts: [['low', 'Nízky'], ['mid', 'Stredný'], ['high', 'Vysoký']] },
    line: { label: 'Obranná línia', opts: [['deep', 'Hlboká'], ['normal', 'Štandardná'], ['high', 'Vysoká']] },
    width: { label: 'Šírka hry', opts: [['narrow', 'Úzka'], ['normal', 'Štandardná'], ['wide', 'Široká']] },
    tempo: { label: 'Tempo', opts: [['slow', 'Pomalé'], ['normal', 'Normálne'], ['fast', 'Rýchle']] },
    style: { label: 'Štýl', opts: [['possession', 'Držanie lopty'], ['balanced', 'Vyvážený'], ['counter', 'Protiútoky'], ['direct', 'Priamy futbal']] }
  };

  function tacticMods(myStr, oppStr) {
    const t = S.tactics;
    const out = { fat: 1, shift: 0, goal: 1 };
    const avgFat = xiPlayers().reduce(function (s, p) { return s + C.fatigue(p.id); }, 0) / Math.max(1, xiPlayers().length);
    const stronger = oppStr > myStr + 2, weaker = oppStr < myStr - 2;
    if (t.press === 'low') { out.fat *= 0.92; out.shift -= 0.01; out.goal *= 0.97; }
    if (t.press === 'high') { out.fat *= 1.22; out.goal *= 1.05; out.shift += avgFat < 45 ? 0.015 : -0.015; }
    if (t.line === 'deep') { out.goal *= 0.93; out.shift += stronger ? 0.012 : -0.012; }
    if (t.line === 'high') { out.goal *= 1.04; out.shift += myStr >= oppStr ? 0.012 : -0.02; }
    if (t.width === 'narrow') out.goal *= 0.97;
    if (t.width === 'wide') { out.goal *= 1.04; out.fat *= 1.04; }
    if (t.tempo === 'slow') { out.fat *= 0.92; out.goal *= 0.92; }
    if (t.tempo === 'fast') { out.fat *= 1.12; out.goal *= 1.1; }
    if (t.style === 'possession') out.shift += weaker || Math.abs(myStr - oppStr) <= 2 ? 0.01 : -0.01;
    if (t.style === 'counter') out.shift += stronger ? 0.02 : -0.01;
    if (t.style === 'direct') out.goal *= 1.03;
    return out;
  }

  function tacticAdvice(oppStr, myStr) {
    const stronger = oppStr > myStr + 2, weaker = oppStr < myStr - 2;
    if (stronger) return 'Súper je silnejší: hlboká línia a protiútoky zvyšujú šance, vysoký pressing ťa vyčerpá.';
    if (weaker) return 'Súper je slabší: držanie lopty a vysoká línia fungujú, pozor na únavu pri vysokom pressingu.';
    return 'Vyrovnaný súper: vyvážený štýl, tempo podľa kondície hráčov.';
  }

  // ---------- ŠTANDARDKY ----------

  function autoTaker(kind, xi) {
    let best = null, bs = -1;
    xi.forEach(function (p) {
      const x = np(p.pos);
      if (x === 'GK') return;
      let w = num(p.ovr) + (rnd(kind + '|' + p.id) - 0.5) * 6;
      if (kind === 'pen' && (x === 'ST' || x === 'CF' || x === 'CAM')) w += 3;
      if (kind === 'fk' && (x === 'CAM' || x === 'CM' || x === 'LW' || x === 'RW' || x === 'LM' || x === 'RM')) w += 3;
      if (kind === 'corner' && (x === 'CM' || x === 'CAM' || x === 'LM' || x === 'RM' || x === 'LW' || x === 'RW' || x === 'LB' || x === 'RB')) w += 4;
      if (w > bs) { bs = w; best = p; }
    });
    return best;
  }

  function takerOf(kind, xi) {
    const id = S.setp[kind];
    if (id) {
      const p = xi.find(function (x) { return pid(x) === String(id); });
      if (p) return p;
    }
    return autoTaker(kind, xi);
  }

  function setPieceHook(club) {
    if (club !== me()) return null;
    const xi = xiPlayers().filter(function (p) { return !C.injured(p.id); });
    if (xi.length < 8) return null;
    const fk = takerOf('fk', xi), co = takerOf('corner', xi);
    const q = ((fk ? num(fk.ovr) : 70) + (co ? num(co.ovr) : 70)) / 2;
    if (Math.random() > 0.17 + (q - 75) * 0.003) return null;
    if (Math.random() < 0.35 && fk) return { scorer: fk, assister: null, kind: 'priamy kop' };
    if (!co) return null;
    const cands = xi.filter(function (p) { return pid(p) !== pid(co) && np(p.pos) !== 'GK'; });
    if (!cands.length) return null;
    const w = cands.map(function (p) { const x = np(p.pos); return (x === 'CB' ? 2.2 : x === 'ST' || x === 'CF' ? 2 : x === 'CDM' ? 1 : x === 'CAM' ? 0.7 : 0.6); });
    let r = Math.random() * w.reduce(function (a, b) { return a + b; }, 0), scorer = cands[cands.length - 1];
    for (let i = 0; i < cands.length; i++) { r -= w[i]; if (r <= 0) { scorer = cands[i]; break; } }
    return { scorer: scorer, assister: co, kind: 'rožok' };
  }

  function penaltyTakerHook(club) {
    if (club !== me()) return null;
    return takerOf('pen', xiPlayers());
  }

  // ---------- SILA TÍMU (rozšírenia) ----------

  function famOf(name) {
    if (S.fam[name] !== undefined) return S.fam[name];
    return name === '4-3-3' ? 85 : 40;
  }

  function strengthModHook(club) {
    if (club !== me()) return 0;
    let v = 0;
    v += clamp((teamMorale() - 68) * 0.025, -1.4, 1.0);
    const cap = captainPlayer();
    if (cap && xiPlayers().some(function (p) { return p.id === cap.id; })) v += (leadership(cap) - 50) / 50 * 0.5;
    const s = st();
    if (s && s.formation) v -= (1 - famOf(s.formation) / 100) * 1.0;
    return clamp(v, -2.2, 1.6);
  }

  function matchModsHook(club, opp, myStr, oppStr) {
    if (club !== me()) return null;
    const t = tacticMods(myStr, oppStr);
    const s = st();
    const fb = s ? formBias(s.formation) : 0;
    return { fat: t.fat, shift: t.shift + fb, goal: t.goal * (1 + fb * 1.2) };
  }

  // ---------- MODÁLNE OKNO ----------

  let modalRender = null;

  function ensureModal() {
    let el = document.getElementById('u6-modal');
    if (!el) {
      el = document.createElement('div');
      el.id = 'u6-modal';
      el.innerHTML = '<div class="u6-mbox"><div class="u6-mbody" id="u6-mbody"></div></div>';
      el.addEventListener('click', function (ev) { if (ev.target === el) window.u6CloseModal(); });
      document.body.appendChild(el);
    }
    return el;
  }

  function openModal(renderFn) {
    modalRender = renderFn;
    const el = ensureModal();
    const body = document.getElementById('u6-mbody');
    const keep = body ? body.scrollTop : 0;
    body.innerHTML = renderFn();
    el.style.display = 'flex';
    body.scrollTop = keep;
    document.body.classList.add('u6-noscroll');
  }

  window.u6CloseModal = function () {
    modalRender = null;
    const el = document.getElementById('u6-modal');
    if (el) el.style.display = 'none';
    document.body.classList.remove('u6-noscroll');
  };

  function rerenderModal() {
    if (modalRender) {
      const body = document.getElementById('u6-mbody');
      const keep = body ? body.scrollTop : 0;
      const fn = modalRender;
      try { body.innerHTML = fn(); } catch (e) { console.error(e); }
      body.scrollTop = keep;
    }
  }

  // ---------- FORMA, POTENCIÁL, HODNOTY ----------

  function lastRatings(id, n) {
    const a = S.ratings[id] || [];
    return a.slice(-n);
  }

  function formScore(p) {
    const a = lastRatings(pid(p), 5);
    if (a.length >= 3) return a.reduce(function (s, x) { return s + x; }, 0) / a.length;
    return 6.7 + (clamp(num(p.form) || 75, 40, 99) - 75) / 25;
  }

  function formLabel(p) {
    const f = formScore(p);
    if (f >= 7.5) return ['Výborná', 'great'];
    if (f >= 7.0) return ['Dobrá', 'good'];
    if (f >= 6.5) return ['Priemerná', 'mid'];
    if (f >= 6.0) return ['Slabá', 'bad'];
    return ['Zlá', 'awful'];
  }

  function potKnown(p) {
    return p.club === me() || p.club === ACAD_CLUB || !!S.scout.known[pid(p)];
  }

  function potText(p) {
    const pot = num(p.potential) || num(p.ovr);
    if (potKnown(p)) return String(pot);
    if (num(p.age) >= 29) return String(pot);
    const e = Math.max(1, 6 - 2 * S.scout.level);
    const sh = Math.round((rnd('potv|' + p.id) - 0.5) * e);
    const lo = Math.max(num(p.ovr), pot - e + sh), hi = Math.min(99, pot + e + sh);
    return lo + '–' + hi;
  }

  function playerValue(p) {
    if (typeof window.estimateValue === 'function') return window.estimateValue(p) || num(p.price);
    return num(p.price);
  }

  function seasonAvg(p) {
    return num(p.apps) > 0 && num(p.ratingSum) > 0 ? num(p.ratingSum) / num(p.apps) : 0;
  }

  function leagueOf(p) { return p.league || ''; }

  // ---------- SÚPISKA ----------

  const SQ = { q: '', pos: 'ALL', sort: 'ovr', dir: -1, view: 'stats' };

  const SORTS = [
    ['name', 'Meno'], ['ovr', 'OVR'], ['pot', 'Potenciál'], ['price', 'Hodnota'], ['age', 'Vek'], ['pos', 'Pozícia'],
    ['apps', 'Zápasy'], ['goals', 'Góly'], ['assists', 'Asistencie'], ['avg', 'Priem. hodnotenie'], ['form', 'Forma'],
    ['wage', 'Plat'], ['contract', 'Zmluva do'], ['fatigue', 'Únava'], ['morale', 'Morálka']
  ];

  function sortValue(p, key) {
    switch (key) {
      case 'name': return String(p.name).toLowerCase();
      case 'ovr': return num(p.ovr);
      case 'pot': return num(p.potential);
      case 'price': return num(p.price);
      case 'age': return num(p.age);
      case 'pos': return POS.indexOf(np(p.pos));
      case 'apps': return num(p.apps);
      case 'goals': return num(p.goals);
      case 'assists': return num(p.assists);
      case 'avg': return seasonAvg(p);
      case 'form': return formScore(p);
      case 'wage': return num(C.contract(p).wage);
      case 'contract': return num(C.contract(p).end);
      case 'fatigue': return C.fatigue(p.id);
      case 'morale': return morale(p.id);
      default: return 0;
    }
  }

  function posGroupOf(p) {
    const g = C.posGroup(np(p.pos));
    return g === 'FWD' ? 'ATT' : g;
  }

  function squadList() {
    let list = myRoster().slice();
    if (SQ.q) {
      const q = SQ.q.toLowerCase();
      list = list.filter(function (p) { return String(p.name).toLowerCase().indexOf(q) >= 0; });
    }
    if (SQ.pos !== 'ALL') list = list.filter(function (p) { return posGroupOf(p) === SQ.pos; });
    const key = SQ.sort, dir = SQ.dir;
    list.sort(function (a, b) {
      const x = sortValue(a, key), y = sortValue(b, key);
      if (x === y) return num(b.ovr) - num(a.ovr);
      return (x < y ? -1 : 1) * dir;
    });
    return list;
  }

  function statusBadge(p) {
    if (C.injured(p.id)) return '<span class="u6-tag bad">🩹 ' + C.leftInjured(p.id) + ' z.</span>';
    if (C.banned(p.id)) return '<span class="u6-tag bad">🟥 ' + C.leftBan(p.id) + ' z.</span>';
    if (S.retrain[p.id]) return '<span class="u6-tag mid">🔄 ' + Math.round(100 * S.retrain[p.id].prog / S.retrain[p.id].need) + '%</span>';
    if (p.transferStatus === 'listed') return '<span class="u6-tag mid">na predaj</span>';
    if (p.transferStatus === 'loan') return '<span class="u6-tag mid">hosťovanie</span>';
    return '<span class="u6-tag ok">OK</span>';
  }

  function renderSquadU6() {
    const tab = document.getElementById('tab-squad');
    if (!tab || !st() || !st().players) return;
    let box = document.getElementById('u6-squad');
    if (!box) {
      box = document.createElement('div');
      box.id = 'u6-squad';
      tab.appendChild(box);
      tab.classList.add('u6-has');
    }
    const all = myRoster();
    const list = squadList();
    const posBtns = [['ALL', 'Všetci'], ['GK', 'GK'], ['DEF', 'Obrana'], ['MID', 'Stred'], ['ATT', 'Útok']];
    let html =
      '<div class="u6-bar">' +
        '<input type="search" placeholder="Hľadať hráča…" value="' + esc(SQ.q) + '" oninput="u6SqSet(\'q\',this.value,true)">' +
      '</div>' +
      '<div class="u6-chips">' + posBtns.map(function (b) {
        return '<button type="button" class="u6-chip' + (SQ.pos === b[0] ? ' on' : '') + '" onclick="u6SqSet(\'pos\',\'' + b[0] + '\')">' + b[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="u6-bar two">' +
        '<select onchange="u6SqSet(\'sort\',this.value)">' + SORTS.map(function (s) {
          return '<option value="' + s[0] + '"' + (SQ.sort === s[0] ? ' selected' : '') + '>Zoradiť: ' + s[1] + '</option>';
        }).join('') + '</select>' +
        '<button type="button" class="u6-chip" onclick="u6SqSet(\'dir\',' + (-SQ.dir) + ')">' + (SQ.dir < 0 ? '↓ zostupne' : '↑ vzostupne') + '</button>' +
      '</div>' +
      '<div class="u6-chips">' + [['stats', 'Štatistiky'], ['cond', 'Kondícia'], ['money', 'Zmluvy']].map(function (b) {
        return '<button type="button" class="u6-chip' + (SQ.view === b[0] ? ' on' : '') + '" onclick="u6SqSet(\'view\',\'' + b[0] + '\')">' + b[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="u6-dim">Hráčov: ' + list.length + ' / ' + all.length + ' • ťukni na hráča pre kartu</div>';

    let head, rowFn;
    if (SQ.view === 'cond') {
      head = ['Hráč', 'Poz', 'Vek', 'OVR', 'Únava', 'Morálka', 'Stav', 'ŽK'];
      rowFn = function (p) {
        const f = C.fatigue(p.id);
        return '<td>' + Math.round(f) + '%</td><td>' + Math.round(morale(p.id)) + '</td><td>' + statusBadge(p) + '</td><td>' + C.yellows(p.id) + '</td>';
      };
    } else if (SQ.view === 'money') {
      head = ['Hráč', 'Poz', 'Vek', 'OVR', 'Plat/rok', 'Zmluva', 'Hodnota'];
      rowFn = function (p) {
        const c = C.contract(p);
        return '<td>' + esc(money(c.wage)) + '</td><td class="' + (c.end <= C.season() ? 'u6-red' : '') + '">' + esc(C.seasonLabel(c.end)) + '</td><td>' + esc(money(p.price)) + '</td>';
      };
    } else {
      head = ['Hráč', 'Poz', 'Vek', 'OVR', 'POT', 'Z', 'Min', 'G', 'A', 'Ø', 'Posl. 5', 'Forma', 'Hodnota', 'Zmena'];
      rowFn = function (p) {
        const fl = formLabel(p);
        const avg = seasonAvg(p);
        const f8 = window.FM8 && window.FM8.squadExtra ? window.FM8.squadExtra(p) : { min: num(p.apps) * 85, last5: '', val: money(p.price), chg: '' };
        return '<td>' + esc(p.potential || '—') + '</td><td>' + num(p.apps) + '</td><td>' + f8.min + '</td><td>' + num(p.goals) + '</td><td>' + num(p.assists) + '</td><td>' +
          (avg ? avg.toFixed(2) : '—') + '</td><td>' + f8.last5 + '</td><td><span class="u6-form ' + fl[1] + '">' + fl[0] + '</span></td><td>' + f8.val + '</td><td>' + f8.chg + '</td>';
      };
    }
    html += '<div class="u6-scroll"><table class="u6-table"><thead><tr>' + head.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' +
      list.map(function (p) {
        return '<tr onclick="u6OpenPlayer(\'' + esc(p.id) + '\')">' +
          '<td class="nm">' + esc(p.name) + ' <small>' + esc(statusIcons(p)) + '</small></td>' +
          '<td><span class="u6-pos">' + esc(np(p.pos)) + '</span></td><td>' + (p.age || '—') + '</td><td class="u6-ovrc">' + esc(p.ovr) + '</td>' +
          rowFn(p) + '</tr>';
      }).join('') + '</tbody></table></div>';
    const keepQ = document.activeElement && document.activeElement.type === 'search';
    const sel = keepQ ? [document.activeElement.selectionStart, document.activeElement.selectionEnd] : null;
    box.innerHTML = html;
    if (keepQ) {
      const inp = box.querySelector('input[type=search]');
      if (inp) { inp.focus(); try { inp.setSelectionRange(sel[0], sel[1]); } catch (e) {} }
    }
  }

  window.u6SqSet = function (k, v, keepFocus) {
    SQ[k] = k === 'dir' ? Number(v) : v;
    renderSquadU6();
  };

  // ---------- KARTA HRÁČA ----------

  function bar(label, v, max, cls) {
    const w = clamp(v / (max || 100) * 100, 0, 100);
    return '<div class="u6-bar-row"><span>' + esc(label) + '</span><div class="u6-meter"><i class="' + (cls || '') + '" style="width:' + w + '%"></i></div><b>' + (Number.isFinite(v) ? Math.round(v) : v) + '</b></div>';
  }

  function ratingChips(id) {
    const a = lastRatings(id, 8);
    if (!a.length) return '<span class="u6-dim">zatiaľ bez zápasov</span>';
    return a.map(function (r) {
      const c = r >= 7.5 ? 'great' : r >= 6.8 ? 'good' : r >= 6.2 ? 'mid' : 'bad';
      return '<span class="u6-rc ' + c + '">' + r.toFixed(1) + '</span>';
    }).join('');
  }

  function playerCardHtml(p) {
    const id = pid(p);
    const mine = p.club === me();
    const fl = formLabel(p);
    const alts = altList(p);
    const attrs = attrsOf(p);
    const val = playerValue(p);
    const pot = potText(p);
    const contract = mine ? C.contract(p) : null;
    const rt = S.retrain[id];
    let html = '<div class="u6-ch">' +
      '<div><div class="u6-cname">' + esc(p.name) + ' ' + (S.captain === id && mine ? '<span class="u6-cap">©</span>' : '') + '</div>' +
      '<div class="u6-dim">' + esc(p.club) + (leagueOf(p) ? ' • ' + esc(leagueOf(p)) : '') + ' • ' + (p.age ? esc(p.age) + ' r.' : 'vek ?') + '</div>' +
      '<div class="u6-posrow"><span class="u6-pos main">' + esc(np(p.pos)) + '</span>' + alts.map(function (a) { return '<span class="u6-pos">' + esc(a) + '</span>'; }).join('') +
      '<small class="u6-dim"> ' + esc(POS_SK[np(p.pos)] || '') + '</small></div></div>' +
      '<div class="u6-circ"><div><b>' + esc(p.ovr) + '</b><small>OVR</small></div><div class="pot"><b>' + esc(pot) + '</b><small>POT</small></div></div>' +
      '<button type="button" class="u6-x" onclick="u6CloseModal()">✕</button></div>';

    html += '<div class="u6-sec"><div class="u6-h">Forma <span class="u6-form ' + fl[1] + '">' + fl[0] + '</span></div>' +
      '<div class="u6-rcs">' + ratingChips(id) + '</div>' +
      '<div class="u6-dim">Posledné hodnotenia • forma ' + Math.round(num(p.form) || 75) + '/99</div></div>';

    // stav
    if (mine) {
      const st1 = C.injured(p.id) ? '🩹 Zranený – ešte ' + C.leftInjured(p.id) + ' zápasov' : C.banned(p.id) ? '🟥 Trest – ešte ' + C.leftBan(p.id) + ' zápasov' : 'Fit na zápas';
      html += '<div class="u6-sec"><div class="u6-h">Stav</div><div>' + st1 + '</div>' +
        bar('Únava', C.fatigue(p.id), 100, C.fatigue(p.id) >= 70 ? 'bad' : C.fatigue(p.id) >= 45 ? 'mid' : 'ok') +
        bar('Morálka (' + moraleLabel(morale(id)) + ')', morale(id), 100, morale(id) >= 60 ? 'ok' : morale(id) >= 40 ? 'mid' : 'bad') +
        '<div class="u6-dim">Vodcovstvo: ' + leadership(p) + ' • Žlté karty: ' + C.yellows(id) + ' • Červené: ' + C.reds(id) + '</div></div>';
    }

    // sezónne štatistiky
    const apps = num(p.apps), goals = num(p.goals), as = num(p.assists), avg = seasonAvg(p);
    html += '<div class="u6-sec"><div class="u6-h">Sezónne štatistiky</div><div class="u6-grid">' +
      '<div><b>' + apps + '</b><small>Zápasy</small></div><div><b>' + goals + '</b><small>Góly</small></div><div><b>' + as + '</b><small>Asistencie</small></div>' +
      '<div><b>' + (avg ? avg.toFixed(2) : '—') + '</b><small>Priem. hodnotenie</small></div>' +
      '<div><b>' + (apps ? (goals / apps).toFixed(2) : '—') + '</b><small>Gólov/zápas</small></div>' +
      '<div><b>' + num(S.motm[id]) + '</b><small>Hráč zápasu</small></div>' +
      '<div><b>' + C.yellows(id) + '</b><small>Žlté</small></div><div><b>' + C.reds(id) + '</b><small>Červené</small></div>' +
      '<div><b>' + C.cleanSheets(id) + '</b><small>Čisté konto</small></div></div></div>';

    // atribúty
    html += '<div class="u6-sec"><div class="u6-h">Atribúty</div>' + attrs.map(function (a) { return bar(a.name, a.v, 99, a.v >= 80 ? 'ok' : a.v >= 60 ? 'mid' : 'bad'); }).join('') + '</div>';

    // hodnota a zmluva
    html += (window.FM8 && window.FM8.valueChart ? window.FM8.valueChart(id) : '') + (window.FM8 && window.FM8.agentHtml ? window.FM8.agentHtml(p) : '');
    html += '<div class="u6-sec"><div class="u6-h">Hodnota a zmluva</div><div class="u6-grid">' +
      '<div><b>' + esc(money(val)) + '</b><small>Trhová hodnota</small></div>' +
      (mine ? '<div><b>' + esc(money(contract.wage)) + '</b><small>Plat / rok</small></div><div><b>' + esc(C.seasonLabel(contract.end)) + '</b><small>Zmluva do</small></div>'
            : '<div><b>' + esc(money(C.wageFor(p))) + '</b><small>Odhad platu</small></div><div><b>' + esc(p.club === C.FREE ? 'voľný' : '—') + '</b><small>Stav</small></div>') +
      '</div></div>';

    // vývoj a tréning
    if (mine) {
      const need = xpNeed(p);
      const gap = num(p.potential) - num(p.ovr);
      const growth = num(p.ovr) - num(S.startOvr[id] === undefined ? p.ovr : S.startOvr[id]);
      html += '<div class="u6-sec"><div class="u6-h">Vývoj a tréning</div>' +
        bar('Skúsenosti k +1 OVR', num(S.xp[id]), need, 'ok') +
        '<div class="u6-dim">Rast v tejto sezóne: ' + (growth > 0 ? '+' : '') + growth + ' OVR • medzera k potenciálu: ' + Math.max(0, gap) + '</div>' +
        '<label class="u6-lab">Individuálny plán</label>' +
        '<select onchange="u6SetPlan(\'' + esc(id) + '\',this.value)">' + Object.keys(PLANS).filter(function (k) { return k !== 'gk' || np(p.pos) === 'GK'; }).map(function (k) {
          return '<option value="' + k + '"' + (planOf(p) === k ? ' selected' : '') + '>' + PLANS[k] + '</option>';
        }).join('') + '</select></div>';

      // pozície
      let posHtml = '<div class="u6-sec"><div class="u6-h">Pozície</div>';
      if (np(p.pos) === 'GK') {
        posHtml += '<div class="u6-dim">Brankár sa na hráča z poľa nepreškoľuje.</div>';
      } else {
        if (rt) {
          posHtml += bar('Preškoľovanie na ' + rt.to, rt.prog, rt.need, 'ok') +
            '<div class="u6-dim">Hotové o ~' + Math.max(1, Math.ceil(rt.need - rt.prog)) + ' tréningových dní. Rozpracovaný post sa už počíta čiastočne.</div>' +
            '<button type="button" class="u6-btn dark" onclick="u6CancelRetrain(\'' + esc(id) + '\')">Zrušiť preškoľovanie</button>';
        } else {
          const opts = retrainOptions(p);
          posHtml += opts.length
            ? '<select id="u6-rt-sel">' + opts.map(function (o) { return '<option value="' + o + '">' + o + ' – ' + esc(POS_SK[o]) + ' (~' + retrainNeed(p, o) + ' dní)</option>'; }).join('') + '</select>' +
              '<button type="button" class="u6-btn" onclick="u6StartRetrain(\'' + esc(id) + '\')">Začať preškoľovanie</button>' +
              '<div class="u6-dim">Preškoľovanie prebieha počas tréningových dní (' + retrainCount() + '/' + MAX_RETRAIN + ' obsadených miest).</div>'
            : '<div class="u6-dim">Nie je žiadna vhodná pozícia na preškolenie.</div>';
        }
        if (alts.length) {
          posHtml += '<div class="u6-dim" style="margin-top:6px">Nastaviť ako hlavnú pozíciu:</div><div class="u6-chips">' +
            alts.map(function (a) { return '<button type="button" class="u6-chip" onclick="u6SetPrimary(\'' + esc(id) + '\',\'' + a + '\')">' + a + '</button>'; }).join('') + '</div>';
        }
      }
      html += posHtml + '</div>';

      const cr = S.careers[id] || [];
      if (cr.length) {
        html += '<div class="u6-sec"><div class="u6-h">Kariéra v klube</div><div class="u6-scroll"><table class="u6-table"><thead><tr><th>Sezóna</th><th>Z</th><th>G</th><th>A</th><th>Ø</th></tr></thead><tbody>' +
          cr.slice().reverse().map(function (r) { return '<tr><td>' + esc(C.seasonLabel(r.s)) + '</td><td>' + r.apps + '</td><td>' + r.goals + '</td><td>' + r.assists + '</td><td>' + (r.avg ? r.avg.toFixed(2) : '—') + '</td></tr>'; }).join('') +
          '</tbody></table></div></div>';
      }

      // akcie
      html += '<div class="u6-sec"><div class="u6-h">Akcie</div><div class="u6-acts">' +
        '<button type="button" class="u6-btn dark" onclick="u6MakeCaptain(\'' + esc(id) + '\')">© Kapitán</button>' +
        '<button type="button" class="u6-btn dark" onclick="u6Talk(\'' + esc(id) + '\')">💬 Rozhovor</button>' +
        '<button type="button" class="u6-btn dark" onclick="u6OpenRenew(\'' + esc(id) + '\')">📄 Predĺžiť zmluvu</button>' +
        '<button type="button" class="u6-btn dark" onclick="u6SetStatus(\'' + esc(id) + '\',\'' + (p.transferStatus === 'listed' ? 'none' : 'listed') + '\')">' + (p.transferStatus === 'listed' ? 'Stiahnuť z predaja' : '💰 Dať na predaj') + '</button>' +
        '<button type="button" class="u6-btn dark" onclick="u6SetStatus(\'' + esc(id) + '\',\'' + (p.transferStatus === 'loan' ? 'none' : 'loan') + '\')">' + (p.transferStatus === 'loan' ? 'Stiahnuť z hosťovania' : '🔁 Ponúknuť na hosťovanie') + '</button>' +
        '</div></div>';
    } else {
      html += '<div class="u6-sec"><div class="u6-h">Akcie</div><div class="u6-acts">' +
        '<button type="button" class="u6-btn" onclick="u6OpenNego(\'' + esc(id) + '\')">🤝 Rokovať o prestupe</button>' +
        (p.club !== C.FREE ? '<button type="button" class="u6-btn dark" onclick="u6OpenLoanIn(\'' + esc(id) + '\')">🔁 Hosťovanie</button>' : '') +
        (!potKnown(p) ? '<button type="button" class="u6-btn dark" onclick="u6ScoutPlayer(\'' + esc(id) + '\')">🔍 Poslať skauta</button>' : '') +
        '</div></div>';
    }
    return html;
  }

  window.u6OpenPlayer = function (id) {
    const p = find(id);
    if (!p) return;
    openModal(function () {
      const q = find(id);
      return q ? playerCardHtml(q) : '<div class="u6-sec">Hráč už nie je dostupný.</div><button class="u6-btn" onclick="u6CloseModal()">Zavrieť</button>';
    });
  };

  window.u6SetPlan = function (id, plan) {
    if (PLANS[plan]) S.plan[id] = plan;
    save();
    refreshAll();
  };
  window.u6StartRetrain = function (id) {
    const sel = document.getElementById('u6-rt-sel');
    if (sel) startRetrain(id, sel.value);
  };
  window.u6CancelRetrain = cancelRetrain;
  window.u6SetPrimary = setPrimary;
  window.u6MakeCaptain = function (id) {
    const p = find(id);
    if (!p || p.club !== me()) return;
    S.captain = id;
    S.captainSet = true;
    news('club', p.name + ' je novým kapitánom tímu.');
    toast(p.name + ' je kapitán.');
    save();
    refreshAll();
  };
  window.u6Talk = function (id) {
    const p = find(id);
    if (!p || p.club !== me()) return;
    const now = C.dayAbs();
    if (S.talkDay[id] !== undefined && now - S.talkDay[id] < 10) {
      toast('S hráčom si sa nedávno rozprával. Skús o ' + (10 - (now - S.talkDay[id])) + ' dní.');
      return;
    }
    S.talkDay[id] = now;
    const m0 = morale(id);
    const gain = m0 < 50 ? 8 : m0 < 70 ? 5 : 2;
    setMorale(id, m0 + gain);
    toast(p.name + ': rozhovor pomohol (morálka +' + gain + ').');
    save();
    refreshAll();
  };
  window.u6SetStatus = function (id, status) {
    if (typeof window.u2SetStatus === 'function') {
      window.u2SetStatus(id, status);
    } else {
      const p = find(id);
      if (p) p.transferStatus = status;
    }
    save();
    refreshAll();
  };

  // ---------- ROKOVANIA O PRESTUPOCH (ako vo FIFE) ----------

  const MAX_CLUB_TRIES = 4;
  const MAX_PLAYER_TRIES = 3;
  const PREST = { 'Premier League': 1.0, 'La Liga': 0.97, 'Bundesliga': 0.95, 'Serie A': 0.94, 'Ligue 1': 0.9 };

  function mil(v) { return Math.round(num(v) * 1000000); }
  function r50(v) { return Math.round(num(v) / 50000) * 50000; }
  function r5(v) { return Math.round(num(v) / 5000) * 5000; }
  function toM(v) { return Number((num(v) / 1000000).toFixed(2)); }

  function sellerRank(p) {
    const ros = rosterOf(p.club).slice().sort(function (a, b) { return num(b.ovr) - num(a.ovr); });
    const i = ros.findIndex(function (x) { return x.id === p.id; });
    return i < 0 ? 99 : i;
  }

  function clubTerms(p, season) {
    const V = playerValue(p);
    const rank = sellerRank(p);
    let mult = 1;
    if (rank <= 1) mult *= 1.22; else if (rank <= 9) mult *= 1.05; else if (rank >= 16) mult *= 0.85;
    const age = num(p.age);
    if (age >= 33) mult *= 0.7; else if (age >= 31) mult *= 0.85;
    if (age && age <= 21 && num(p.potential) - num(p.ovr) >= 8) mult *= 1.12;
    if (hash(p.id) % 6 === 0) mult *= 0.7; // blížiaca sa koniec zmluvy
    if (num(p.ovr) >= 90) mult *= 2.6;     // „klauzula“ pri hviezdach
    const ask = r50(Math.max(150000, V * mult * (1.06 + 0.1 * rnd('ask|' + p.id + '|' + season))));
    const floor = r50(Math.max(100000, V * mult * 0.82));
    return { V: V, ask: Math.max(ask, floor), floor: floor, rank: rank };
  }

  function lockedUntil(id) { return num(S.locks[id]); }
  function isLocked(id) { return lockedUntil(id) > C.dayAbs(); }
  function lockFor(id, days) { S.locks[id] = C.dayAbs() + days; }

  function neverAvailable(p) {
    // vráti text, keď hráč nie je vôbec dostupný
    if (p.club === me()) return 'Hráč je už v tvojom klube.';
    if (p.club === ACAD_CLUB) return 'Hráč je v akadémii.';
    if (!C.windowOpen()) return 'Prestupové okno je zatvorené – ' + C.windowHint() + '.';
    if (myRoster().length >= C.MAX) return 'Káder je plný (max ' + C.MAX + ' hráčov). Niekoho najprv predaj.';
    if (isLocked(p.id)) return 'Rokovania sú prerušené ešte ' + (lockedUntil(p.id) - C.dayAbs()) + ' dní.';
    if (p.club !== C.FREE) {
      const left = rosterOf(p.club).length;
      if (left <= 16) return p.club + ' ti hráča nepredá – má už len ' + left + ' hráčov.';
    }
    return '';
  }

  function sellerRefusal(p) {
    if (p.club === C.FREE) return '';
    const rank = sellerRank(p);
    if (rank === 0 && num(p.ovr) >= 84 && rnd('key|' + p.id + '|' + C.season()) < 0.35) return p.club + ' odmietol rokovať: ' + p.name + ' je pre nich kľúčový hráč a nie je na predaj.';
    if (num(p.age) >= 28 && rank <= 6 && rnd('loyal|' + p.id) < 0.07) return p.name + ' nechce opustiť svoj klub – rokovať sa s ním nedá.';
    return '';
  }

  function ensureNeg(p, mode) {
    const key = (mode === 'renew' ? 'R' : '') + pid(p);
    let n = S.neg[key];
    if (!n) {
      n = { id: pid(p), mode: mode || 'buy', stage: mode === 'renew' || p.club === C.FREE ? 'player' : 'club', season: C.season(), tries: 0, pTries: 0, fee: 0, ask: 0, floor: 0, log: [], pd: null, last: null };
      if (n.stage === 'club') {
        const t = clubTerms(p, n.season);
        n.ask = t.ask; n.floor = t.floor;
      }
      S.neg[key] = n;
    }
    return n;
  }

  function negKey(p, mode) { return (mode === 'renew' ? 'R' : '') + pid(p); }

  function respondClub(p, n, offer) {
    n.tries += 1;
    const ask = n.ask;
    const r = rnd('cr|' + p.id + '|' + n.season + '|' + n.tries + '|' + Math.round(offer / 10000));
    if (offer >= ask * 0.97) {
      n.fee = Math.min(offer, ask);
      n.stage = 'player';
      n.log.push(['club', p.club + ': Dohodnuté! Súhlasíme s prestupom za ' + money(n.fee) + '. Teraz sa dohodni s hráčom.']);
      return 'accept';
    }
    const ratio = offer / ask;
    if (ratio < 0.55) {
      n.ask = r50(ask * (1.02 + 0.04 * r));
      n.log.push(['club', p.club + ': To je urážka! Za takú sumu ho nepredáme. Cena práve stúpla na ' + money(n.ask) + '.']);
    } else {
      const c = ratio >= 0.9 ? 0.55 : ratio >= 0.8 ? 0.35 : ratio >= 0.65 ? 0.15 : 0;
      const na = Math.max(n.floor, r50(ask - (ask - offer) * c));
      if (c === 0) {
        n.log.push(['club', p.club + ': Táto ponuka je ďaleko od našej predstavy. Stále žiadame ' + money(n.ask) + '.']);
      } else {
        n.ask = Math.max(na, r50(offer + 50000));
        n.log.push(['club', p.club + ': Nepostačuje to. Protiponuka: ' + money(n.ask) + '.']);
      }
    }
    if (n.tries >= MAX_CLUB_TRIES) {
      n.stage = 'fail';
      n.log.push(['club', p.club + ': Končíme rokovania. Možno sa k téme vrátime neskôr.']);
      lockFor(p.id, 12);
      return 'break';
    }
    return 'counter';
  }

  function roleFor(p) {
    const g = C.posGroup(np(p.pos));
    const spots = { GK: 1, DEF: 4, MID: 4, FWD: 3 }[g] || 3;
    const better = myRoster().filter(function (x) { return x.id !== p.id && C.posGroup(np(x.pos)) === g && num(x.ovr) >= num(p.ovr) && !C.injured(x.id); }).length;
    if (better < spots) return 'starter';
    if (better < spots + 2) return 'rotation';
    return 'bench';
  }

  function playerDemand(p, mode) {
    const free = p.club === C.FREE;
    const renew = mode === 'renew';
    const base = C.wageFor(p);
    const role = renew ? 'starter' : roleFor(p);
    let wmul = role === 'starter' ? 1.0 : role === 'rotation' ? 1.1 : 1.28;
    const myStr = C.strength(me());
    const his = renew || free ? myStr : C.strength(p.club);
    const diff = myStr - his;
    wmul *= 1 - clamp(diff, -8, 8) * 0.012;
    const mine = PREST[C.league()] || 0.93;
    const theirs = PREST[leagueOf(p)] || 0.9;
    if (!renew) wmul *= 1 + clamp(theirs - mine, -0.1, 0.1) * 1.2;
    const age = num(p.age);
    if (age && age <= 21) wmul *= 1.1;
    const ag8 = window.FM8 && window.FM8.agent ? window.FM8.agent(p) : null;
    if (ag8) wmul *= ag8.wage;
    if (renew) { wmul *= age && age <= 24 ? 1.15 : 1.05; if (morale(p.id) < 45) wmul *= 1.15; }
    const wage = r5(base * wmul);
    const bonus = r5((renew ? wage * 0.2 : free ? wage * 0.5 : wage * 0.25) * (ag8 ? ag8.fee : 1));
    const years = age <= 23 ? 4 : age <= 29 ? 3 : age <= 32 ? 2 : 1;
    let refuse = '';
    if (renew) {
      if (morale(p.id) < 30) refuse = p.name + ' je veľmi nespokojný a zmluvu predĺžiť nechce.';
    } else {
      if (!free && diff < -9 && num(p.ovr) >= 82) refuse = p.name + ' nechce prestúpiť do výrazne slabšieho klubu.';
      else if (role === 'bench' && num(p.ovr) >= 78 && !free) refuse = p.name + ' nechce byť v tvojom tíme náhradník.';
    }
    return { wage: wage, bonus: bonus, years: years, role: role, refuse: refuse, diff: diff };
  }

  function playerScore(d, o) {
    const wr = o.wage / Math.max(1, d.wage);
    const br = Math.min(o.bonus / Math.max(1, d.bonus), 1.6);
    const yf = clamp(1 - 0.2 * Math.abs(o.years - d.years), 0.4, 1);
    const rb = d.role === 'starter' ? 1 : d.role === 'rotation' ? 0.6 : 0.2;
    return { wr: wr, score: 0.72 * wr + 0.12 * br + 0.10 * yf + 0.06 * rb };
  }

  const ROLE_SK = { starter: 'základná jedenástka', rotation: 'rotácia', bench: 'náhradník' };

  function respondPlayer(p, n, o) {
    n.pTries += 1;
    const renew = n.mode === 'renew';
    const d = n.pd || (n.pd = playerDemand(p, n.mode));
    if (d.refuse) {
      n.stage = 'fail';
      n.log.push(['player', p.name + ': ' + d.refuse.replace(p.name + ' ', '')]);
      lockFor(renew ? 'R' + p.id : p.id, 20);
      return 'refuse';
    }
    const sc = playerScore(d, o);
    if (sc.score >= 0.96) {
      n.stage = 'done';
      n.final = o;
      n.log.push(['player', p.name + ': Súhlasím! Podpíšem ' + o.years + '-ročnú zmluvu s platom ' + money(o.wage) + ' ročne.']);
      return 'accept';
    }
    let line;
    if (sc.wr < 0.7) {
      line = p.name + ': To je pre mňa urážlivé. Chcem plat aspoň ' + money(d.wage) + ' ročne.';
      d.wage = r5(d.wage * 1.03);
    } else {
      const target = Math.max(r5(d.wage * 0.94), r5(o.wage + (d.wage - o.wage) * 0.5));
      d.wage = Math.min(d.wage, target);
      line = p.name + ': Blížime sa, ale chcem plat ' + money(d.wage) + ', ' + d.years + (d.years === 1 ? ' rok' : d.years < 5 ? ' roky' : ' rokov') + ' a podpisový bonus ' + money(d.bonus) + '.';
    }
    n.log.push(['player', line]);
    if (n.pTries >= MAX_PLAYER_TRIES) {
      n.stage = 'fail';
      n.log.push(['player', p.name + ': Ďalej sa nebavím. Hľadaj si niekoho iného.']);
      lockFor(renew ? 'R' + p.id : p.id, 15);
      return 'break';
    }
    return 'counter';
  }

  function finishSigning(p, n) {
    const o = n.final;
    const fee = num(n.fee);
    const cost = fee + o.bonus;
    const guardMsg = spendGuard(cost, 'sign', { wage: o.wage, player: p, free: p.club === C.FREE });
    if (guardMsg) {
      n.stage = 'player';
      n.log.push(['sys', guardMsg]);
      return false;
    }
    if (C.budget() < cost) {
      n.stage = 'player';
      n.log.push(['sys', 'Na zaplatenie ' + money(cost) + ' (odstupné ' + money(fee) + ' + bonus ' + money(o.bonus) + ') nemáš dosť peňazí. Zníž ponuku alebo uvoľni rozpočet.']);
      return false;
    }
    if (myRoster().length >= C.MAX && p.club !== me()) {
      n.stage = 'player';
      n.log.push(['sys', 'Káder je plný (max ' + C.MAX + ').']);
      return false;
    }
    const from = p.club;
    const paid = -C.change(-cost);
    C.finAdd('signings', paid);
    spendDone(paid, 'sign');
    p.club = me();
    p.transferStatus = 'none';
    C.setContract(p.id, { end: C.season() + o.years, wage: o.wage });
    setMorale(p.id, 75);
    S.xp[pid(p)] = 0;
    markOwned(p);
    S.startOvr[pid(p)] = num(p.ovr);
    C.invalidate();
    news('transfer', p.name + ' (' + p.ovr + ') prišiel z ' + (from === C.FREE ? 'voľných hráčov' : from) + (fee ? ' za ' + money(fee) : '') + ', bonus ' + money(o.bonus) + ', zmluva do ' + C.seasonLabel(C.season() + o.years) + ', plat ' + money(o.wage) + '/rok.');
    n.log.push(['sys', '✅ ' + p.name + ' je tvoj hráč. Zaplatil si ' + money(cost) + '.']);
    n.stage = 'closed';
    save();
    refreshAll();
    C.redraw();
    return true;
  }

  function finishRenewal(p, n) {
    const o = n.final;
    if (C.budget() < o.bonus) {
      n.stage = 'player';
      n.log.push(['sys', 'Na podpisový bonus ' + money(o.bonus) + ' nemáš dosť peňazí.']);
      return false;
    }
    const c = C.contract(p);
    const paid = -C.change(-o.bonus);
    C.finAdd('signings', paid);
    const newEnd = Math.max(c.end, C.season() + o.years);
    C.setContract(p.id, { end: newEnd, wage: o.wage });
    setMorale(p.id, morale(p.id) + 6);
    news('contract', p.name + ' predĺžil zmluvu (do ' + C.seasonLabel(newEnd) + '), plat ' + money(o.wage) + '/rok, bonus ' + money(o.bonus) + '.');
    n.log.push(['sys', '✅ Zmluva s hráčom ' + p.name + ' je podpísaná do ' + C.seasonLabel(newEnd) + '.']);
    n.stage = 'closed';
    save();
    refreshAll();
    C.redraw();
    return true;
  }

  function readNum(id) {
    const el = document.getElementById(id);
    return el ? Number(String(el.value).replace(',', '.')) : NaN;
  }

  function negoHtml(p, mode) {
    const key = negKey(p, mode);
    const n = S.neg[key];
    const renew = mode === 'renew';
    if (!n) return '<div class="u6-sec">Rokovanie sa nenašlo.</div><button class="u6-btn" onclick="u6CloseModal()">Zavrieť</button>';
    const V = playerValue(p);
    let html = '<div class="u6-ch"><div><div class="u6-cname">' + (renew ? '📄 Zmluva: ' : '🤝 Rokovanie: ') + esc(p.name) + '</div>' +
      '<div class="u6-dim">' + esc(p.club) + ' • ' + esc(np(p.pos)) + ' • OVR ' + esc(p.ovr) + ' • ' + (p.age ? esc(p.age) + ' r.' : '') + '</div></div>' +
      '<button type="button" class="u6-x" onclick="u6CloseModal()">✕</button></div>';
    html += '<div class="u6-grid"><div><b>' + esc(money(V)) + '</b><small>Trhová hodnota</small></div><div><b>' + esc(money(C.budget())) + '</b><small>' + (fm7() && fm7().shortLabel ? esc(fm7().shortLabel()) : 'Tvoj rozpočet') + '</small></div>' +
      '<div><b>' + (n.stage === 'club' ? (MAX_CLUB_TRIES - n.tries) : n.stage === 'player' ? (MAX_PLAYER_TRIES - n.pTries) : '—') + '</b><small>Zostáva pokusov</small></div></div>';
    html += '<div class="u6-chat">' + n.log.map(function (l) { return '<div class="u6-msg ' + l[0] + '">' + esc(l[1]) + '</div>'; }).join('') +
      (n.log.length ? '' : '<div class="u6-dim">' + (n.stage === 'club' ? 'Pošli klubu prvú ponuku.' : 'Navrhni hráčovi zmluvu.') + '</div>') + '</div>';

    if (n.stage === 'club') {
      const lastOffer = n.last ? n.last : r50(V * 0.95);
      html += '<div class="u6-sec"><div class="u6-h">Ponuka klubu ' + esc(p.club) + '</div>' +
        '<label class="u6-lab">Odstupné (mil. €)</label><input type="number" id="u6-fee" step="0.05" min="0" value="' + toM(lastOffer) + '">' +
        '<div class="u6-chips">' +
          '<button type="button" class="u6-chip" onclick="u6FeeSet(' + toM(V) + ')">Trhová hodnota</button>' +
          '<button type="button" class="u6-chip" onclick="u6FeeAdd(0.95)">−5 %</button>' +
          '<button type="button" class="u6-chip" onclick="u6FeeAdd(1.05)">+5 %</button>' +
          '<button type="button" class="u6-chip" onclick="u6FeeAdd(1.15)">+15 %</button></div>' +
        '<button type="button" class="u6-btn" onclick="u6NegoClub(\'' + esc(p.id) + '\')">Poslať ponuku</button></div>';
    } else if (n.stage === 'player') {
      const d = n.pd || (n.pd = playerDemand(p, n.mode));
      const last = n.lastP || { wage: d.wage, years: d.years, bonus: d.bonus };
      html += '<div class="u6-sec"><div class="u6-h">' + (renew ? 'Nová zmluva' : 'Zmluva s hráčom') + '</div>' +
        (n.fee ? '<div class="u6-dim">Dohodnuté odstupné pre klub: ' + esc(money(n.fee)) + '</div>' : '') +
        '<div class="u6-dim">Jeho rola v tíme: ' + esc(ROLE_SK[d.role]) + '</div>' +
        '<label class="u6-lab">Ročný plat (mil. €)</label><input type="number" id="u6-wage" step="0.05" min="0" value="' + toM(last.wage) + '">' +
        '<label class="u6-lab">Dĺžka zmluvy</label><select id="u6-years">' + [1, 2, 3, 4, 5].map(function (y) { return '<option value="' + y + '"' + (last.years === y ? ' selected' : '') + '>' + y + (y === 1 ? ' rok' : y < 5 ? ' roky' : ' rokov') + '</option>'; }).join('') + '</select>' +
        '<label class="u6-lab">Podpisový bonus (mil. €)</label><input type="number" id="u6-bonus" step="0.05" min="0" value="' + toM(last.bonus) + '">' +
        '<div class="u6-dim">Odhad férového platu: ' + esc(money(C.wageFor(p))) + ' / rok.</div>' +
        '<button type="button" class="u6-btn" onclick="u6NegoPlayer(\'' + esc(p.id) + '\',\'' + (renew ? 'renew' : 'buy') + '\')">Navrhnúť zmluvu</button></div>';
    } else if (n.stage === 'fail') {
      html += '<div class="u6-warn">Rokovania zlyhali. ' + (isLocked(renew ? 'R' + p.id : p.id) ? 'Skús to znova o ' + (lockedUntil(renew ? 'R' + p.id : p.id) - C.dayAbs()) + ' dní.' : '') + '</div>' +
        '<button type="button" class="u6-btn dark" onclick="u6CloseModal()">Zavrieť</button>';
    } else if (n.stage === 'closed') {
      html += '<button type="button" class="u6-btn" onclick="u6CloseModal()">Hotovo</button>';
    }
    return html;
  }

  window.u6FeeSet = function (m) { const el = document.getElementById('u6-fee'); if (el) el.value = m; };
  window.u6FeeAdd = function (mul) {
    const el = document.getElementById('u6-fee');
    const n = S.neg[currentNegKey];
    if (!el) return;
    const base = n && n.ask && n.tries > 0 ? toM(n.ask) : Number(el.value) || 0;
    el.value = Number((base * mul).toFixed(2));
  };

  let currentNegKey = '';

  window.u6OpenNego = function (id) {
    const p = find(id);
    if (!p) return;
    const bad = neverAvailable(p);
    if (bad) { toast(bad); return; }
    const existing = S.neg[pid(p)];
    if (!existing || existing.stage === 'fail' || existing.stage === 'closed') {
      delete S.neg[pid(p)];
      const ref = p.club !== C.FREE ? sellerRefusal(p) : '';
      if (ref) { lockFor(p.id, 90); toast(ref); news('transfer', ref); return; }
    }
    const n = ensureNeg(p, 'buy');
    currentNegKey = negKey(p, 'buy');
    openModal(function () { const q = find(id); return q ? negoHtml(q, 'buy') : ''; });
  };

  window.u6OpenRenew = function (id) {
    const p = find(id);
    if (!p || p.club !== me()) return;
    if (isLocked('R' + p.id)) { toast('S hráčom sa o zmluve nerokuje ešte ' + (lockedUntil('R' + p.id) - C.dayAbs()) + ' dní.'); return; }
    const ex = S.neg['R' + pid(p)];
    if (ex && (ex.stage === 'fail' || ex.stage === 'closed')) delete S.neg['R' + pid(p)];
    ensureNeg(p, 'renew');
    openModal(function () { const q = find(id); return q ? negoHtml(q, 'renew') : ''; });
  };

  window.u6NegoClub = function (id) {
    const p = find(id);
    const n = p && S.neg[pid(p)];
    if (!p || !n || n.stage !== 'club') return;
    const bad = neverAvailable(p);
    if (bad && !/Rokovania sú prerušené/.test(bad)) { toast(bad); return; }
    const offer = mil(readNum('u6-fee'));
    if (!(offer > 0)) { toast('Zadaj sumu odstupného.'); return; }
    if (offer > C.budget()) { toast('Takú sumu nemáš v rozpočte (' + money(C.budget()) + ').'); return; }
    const gmsg = spendGuard(offer, 'offer', { player: p });
    if (gmsg) { toast(gmsg); return; }
    n.last = offer;
    n.log.push(['me', 'Ty: Ponúkam ' + money(offer) + '.']);
    respondClub(p, n, offer);
    save();
    rerenderModal();
  };

  window.u6NegoPlayer = function (id, mode) {
    const p = find(id);
    const key = (mode === 'renew' ? 'R' : '') + String(id);
    const n = S.neg[key];
    if (!p || !n || n.stage !== 'player') return;
    const o = { wage: mil(readNum('u6-wage')), years: clamp(Math.round(readNum('u6-years')) || 1, 1, 5), bonus: mil(readNum('u6-bonus')) };
    if (!(o.wage > 0)) { toast('Zadaj ročný plat.'); return; }
    if (!(o.bonus >= 0)) o.bonus = 0;
    n.lastP = o;
    n.log.push(['me', 'Ty: Plat ' + money(o.wage) + ' ročne, ' + o.years + ' r., bonus ' + money(o.bonus) + '.']);
    const res = respondPlayer(p, n, o);
    if (res === 'accept') {
      if (mode === 'renew') finishRenewal(p, n); else finishSigning(p, n);
    }
    save();
    rerenderModal();
  };

  // ---------- HOSŤOVANIE K NÁM ----------

  function loanTerms(p) {
    const V = playerValue(p);
    const wage = C.wageFor(p);
    const fee = r50(Math.max(100000, V * 0.10 * (1 + 0.3 * rnd('loanfee|' + p.id + '|' + C.season()))));
    const option = r50(V * (1.10 + 0.15 * rnd('loanopt|' + p.id + '|' + C.season())));
    return { V: V, wage: wage, fee: fee, option: option };
  }

  function loanRefusal(p) {
    if (p.club === me() || p.club === C.FREE || p.club === ACAD_CLUB) return 'Tento hráč sa nedá vypožičať.';
    const bad = neverAvailable(p);
    if (bad) return bad;
    const rank = sellerRank(p);
    const young = num(p.age) && num(p.age) <= 22;
    if (rank <= 3 && !(young && rank >= 3)) return p.club + ' hráča nepožičia – je pre nich príliš dôležitý.';
    if (rnd('loanref|' + p.id + '|' + C.season()) < 0.1) return p.club + ' hosťovanie neschválil.';
    return '';
  }

  function loanHtml(p) {
    const t = loanTerms(p);
    const why = loanRefusal(p);
    let html = '<div class="u6-ch"><div><div class="u6-cname">🔁 Hosťovanie: ' + esc(p.name) + '</div><div class="u6-dim">' + esc(p.club) + ' • ' + esc(np(p.pos)) + ' • OVR ' + esc(p.ovr) + '</div></div>' +
      '<button type="button" class="u6-x" onclick="u6CloseModal()">✕</button></div>';
    if (why) return html + '<div class="u6-warn">' + esc(why) + '</div><button class="u6-btn dark" onclick="u6CloseModal()">Zavrieť</button>';
    html += '<div class="u6-dim">Hosťovanie trvá do konca sezóny. Plat platíš ty.</div>' +
      '<div class="u6-grid"><div><b>' + esc(money(t.wage)) + '</b><small>Plat / rok</small></div><div><b>' + esc(money(t.fee)) + '</b><small>Poplatok (s opciou)</small></div><div><b>' + esc(money(t.option)) + '</b><small>Cena opcie</small></div></div>' +
      '<div class="u6-acts"><button type="button" class="u6-btn" onclick="u6DoLoanIn(\'' + esc(p.id) + '\',1)">Hosťovanie s opciou (' + esc(money(t.fee)) + ')</button>' +
      '<button type="button" class="u6-btn dark" onclick="u6DoLoanIn(\'' + esc(p.id) + '\',0)">Bez opcie (' + esc(money(r50(t.fee * 0.75))) + ')</button></div>';
    return html;
  }

  window.u6OpenLoanIn = function (id) {
    const p = find(id);
    if (!p) return;
    openModal(function () { const q = find(id); return q ? loanHtml(q) : ''; });
  };

  window.u6DoLoanIn = function (id, withOption) {
    const p = find(id);
    if (!p || loanRefusal(p)) return;
    const t = loanTerms(p);
    const fee = withOption ? t.fee : r50(t.fee * 0.75);
    if (C.budget() < fee) { toast('Na poplatok ' + money(fee) + ' nemáš dosť peňazí.'); return; }
    const gmsg = spendGuard(fee, 'loan', { wage: t.wage, player: p });
    if (gmsg) { toast(gmsg); return; }
    const from = p.club;
    spendDone(fee, 'loan');
    C.finAdd('signings', -C.change(-fee));
    S.loans[pid(p)] = { from: from, fee: fee, option: withOption ? t.option : 0, season: C.season() };
    p.loanedFrom = from;
    p.loanedTo = me();
    p.club = me();
    p.transferStatus = 'none';
    C.setContract(p.id, { end: C.season(), wage: t.wage });
    setMorale(p.id, 72);
    markOwned(p);
    S.startOvr[pid(p)] = num(p.ovr);
    C.invalidate();
    news('transfer', p.name + ' (' + p.ovr + ') prišiel na hosťovanie z ' + from + ' (poplatok ' + money(fee) + (withOption ? ', opcia ' + money(t.option) : ', bez opcie') + ').');
    toast(p.name + ' je u teba na hosťovaní.');
    save();
    window.u6CloseModal();
    refreshAll();
    C.redraw();
  };

  window.u6ExerciseOption = function (id) {
    const p = find(id);
    const L = S.loans[id];
    if (!p || !L || !L.option || p.club !== me()) return;
    if (!C.windowOpen()) { toast('Opciu možno využiť len v prestupovom okne – ' + C.windowHint() + '.'); return; }
    if (C.budget() < L.option) { toast('Na opciu ' + money(L.option) + ' nemáš dosť peňazí.'); return; }
    const gmsg = spendGuard(L.option, 'option', { player: p });
    if (gmsg) { toast(gmsg); return; }
    spendDone(L.option, 'option');
    C.finAdd('signings', -C.change(-L.option));
    const wage = Math.max(C.wageFor(p), num(C.contract(p).wage));
    C.setContract(p.id, { end: C.season() + 3, wage: r5(wage * 1.05) });
    delete p.loanedFrom; delete p.loanedTo;
    delete S.loans[id];
    news('transfer', 'Využil si opciu: ' + p.name + ' je tvoj natrvalo (cena ' + money(L.option) + ').');
    toast(p.name + ' prestúpil natrvalo.');
    save();
    refreshAll();
    C.redraw();
  };

  // ---------- PREDAJ: ROKOVANIE O PONUKÁCH ----------

  function pendingOffers() {
    const s = st();
    return s && Array.isArray(s.inboxOffers) ? s.inboxOffers.filter(function (o) { return o.status === 'pending'; }) : [];
  }

  function offerMax(o) {
    const p = find(o.playerId);
    const V = p ? playerValue(p) : num(o.amount);
    const base = num(o.amount);
    const mx = base * (1.04 + 0.28 * rnd('offmax|' + o.id));
    return r50(Math.min(mx, Math.max(base, V * 1.45)));
  }

  window.u6CounterOffer = function (offerId, pct) {
    const s = st();
    const o = s && s.inboxOffers.find(function (x) { return x.id === offerId; });
    if (!o || o.status !== 'pending') return;
    const cnt = num(S.askCount[offerId]);
    if (cnt >= 2) { toast('Klub už viac nepridá – rozhodni sa: prijať alebo odmietnuť.'); return; }
    const ask = r50(num(o.amount) * (1 + pct / 100));
    const mx = offerMax(o);
    S.askCount[offerId] = cnt + 1;
    if (ask <= mx * 0.98) {
      o.amount = ask;
      toast(o.club + ' súhlasí s vyššou sumou ' + money(ask) + '. Teraz ponuku prijmi.');
      news('transfer', o.club + ' zvýšil ponuku na ' + o.playerName + ' na ' + money(ask) + '.');
    } else if (ask <= mx * 1.12 && mx > num(o.amount) * 1.01) {
      o.amount = mx;
      toast(o.club + ' pridá len na ' + money(mx) + '.');
      news('transfer', o.club + ' sa dohodol na ' + money(mx) + ' za ' + o.playerName + ' (viac nepridá).');
      S.askCount[offerId] = 2;
    } else {
      o.status = 'rejected';
      const p = find(o.playerId);
      if (p && p.transferStatus === 'none') p.transferStatus = 'none';
      toast(o.club + ' ponuku stiahol – žiadaš príliš veľa.');
      news('transfer', o.club + ' stiahol ponuku na ' + o.playerName + ', lebo si žiadal príliš veľa.');
    }
    save();
    refreshAll();
    C.redraw();
  };

  window.u6AcceptOffer = function (offerId) {
    if (typeof window.u2DecideOffer === 'function') window.u2DecideOffer(offerId, true);
    refreshAll();
    C.redraw();
  };
  window.u6RejectOffer = function (offerId) {
    if (typeof window.u2DecideOffer === 'function') window.u2DecideOffer(offerId, false);
    refreshAll();
    C.redraw();
  };

  // po prijatí ponuky (z ľubovoľného miesta): správy, opcia na hosťovanie, kapitán
  function postAccept(o) {
    const p = find(o.playerId);
    if (!p) return;
    if (o.type === 'transfer') {
      news('transfer', p.name + ' odišiel do ' + o.club + ' za ' + money(o.amount) + '.');
      earnedHook(o.amount, 'sale', p);
      C.delContract(p.id);
      delete S.retrain[pid(p)];
      if (S.captain === pid(p)) { S.captain = ''; autoCaptain(false); }
    } else if (o.type === 'loan') {
      earnedHook(o.amount, 'loanfee', p);
      S.outLoans[pid(p)] = { club: o.club, option: r50(playerValue(p) * (1.1 + 0.2 * rnd('lo|' + o.id))), season: C.season() };
      news('transfer', p.name + ' odišiel na hosťovanie do ' + o.club + ' (opcia na odkúpenie ' + money(S.outLoans[pid(p)].option) + ').');
    }
    C.invalidate();
    save();
  }

  function installDecideWrap() {
    const prev = window.u2DecideOffer;
    if (typeof prev !== 'function' || prev.__u6) return;
    const w = function (offerId, accept) {
      const s = st();
      const o = s && Array.isArray(s.inboxOffers) ? s.inboxOffers.find(function (x) { return x.id === offerId; }) : null;
      const was = o ? o.status : '';
      const r = prev.apply(this, arguments);
      try { if (accept && o && was === 'pending' && o.status === 'accepted') postAccept(o); } catch (e) { console.error(e); }
      try { refreshAll(); } catch (e) {}
      return r;
    };
    w.__u6 = true;
    window.u2DecideOffer = w;
  }

  // ---------- PRESTUPOVÝ TRH ----------

  const MK = { pos: 'ALL', mode: 'all', priceMax: 0, priceMin: 0, sort: 'ovr', dir: -1, ovrMin: 0, ovrMax: 99, ageMin: 0, ageMax: 99, exact: '', alt: 0 };

  function inShortlist(id) { return S.scout.shortlist.indexOf(String(id)) >= 0; }

  window.u6MkSet = function (k, v) { MK[k] = v; window.renderMarket(); };
  window.u6MkReset = function () { Object.assign(MK, { pos: 'ALL', mode: 'all', priceMax: 0, priceMin: 0, sort: 'ovr', dir: -1, ovrMin: 0, ovrMax: 99, ageMin: 0, ageMax: 99, exact: '', alt: 0 }); const a = document.getElementById('filter-league'), c = document.getElementById('filter-club'); if (a) a.value = ''; if (c) c.value = ''; window.renderMarket(); };

  window.u6Watch = function (id) {
    const i = S.scout.shortlist.indexOf(String(id));
    if (i >= 0) S.scout.shortlist.splice(i, 1); else if (S.scout.shortlist.length < 60) S.scout.shortlist.push(String(id));
    save();
    window.renderMarket();
  };

  window.renderMarket = function () {
    const s = st();
    if (!s || !s.players) return;
    try { C.sync(); } catch (e) {}
    const tab = document.getElementById('tab-market');
    if (!tab) return;
    const sel = document.getElementById('filter-club');
    if (sel && !Array.prototype.some.call(sel.options, function (o) { return o.value === C.FREE; })) {
      const opt = document.createElement('option');
      opt.value = C.FREE; opt.textContent = C.FREE;
      sel.insertBefore(opt, sel.options[1] || null);
    }
    let box = document.getElementById('u6-market');
    if (!box) {
      box = document.createElement('div');
      box.id = 'u6-market';
      tab.appendChild(box);
      tab.classList.add('u6-has');
    }
    const q = ((document.getElementById('search-player') || {}).value || '').toLowerCase();
    const league = (document.getElementById('filter-league') || {}).value || '';
    const club = (document.getElementById('filter-club') || {}).value || '';
    const open = C.windowOpen();
    let list = s.players.filter(function (p) {
      if (p.club === me() || p.club === ACAD_CLUB || p.club === RETIRED) return false;
      if (q && String(p.name).toLowerCase().indexOf(q) < 0) return false;
      if (league && p.league !== league) return false;
      if (club && p.club !== club) return false;
      if (MK.pos !== 'ALL' && posGroupOf(p) !== MK.pos) return false;
      if (MK.mode === 'free' && p.club !== C.FREE) return false;
      if (MK.mode === 'watch' && !inShortlist(p.id)) return false;
      if (MK.mode === 'young' && !(num(p.age) && num(p.age) <= 21)) return false;
      if (MK.priceMax && num(p.price) > MK.priceMax) return false;
      if (MK.priceMin && num(p.price) < MK.priceMin) return false;
      if (num(p.ovr) < MK.ovrMin || num(p.ovr) > MK.ovrMax) return false;
      if (MK.ageMin && num(p.age) < MK.ageMin) return false;
      if (MK.ageMax < 99 && num(p.age) > MK.ageMax) return false;
      if (MK.exact) {
        const ps = [np(p.pos)];
        if (MK.alt) String(p.alt || '').split(/[ ,\/]+/).filter(Boolean).forEach(function (a) { ps.push(np(a)); });
        if (ps.indexOf(MK.exact) < 0) return false;
      }
      return true;
    });
    list.sort(function (a, b) {
      const key = function (p) {
        if (MK.sort === 'price') return num(p.price);
        if (MK.sort === 'age') return num(p.age);
        if (MK.sort === 'pot') return num(p.potential);
        if (MK.sort === 'form') return num(p.form);
        if (MK.sort === 'avg') return num(p.apps) > 0 ? num(p.ratingSum) / num(p.apps) : 0;
        return num(p.ovr);
      };
      const d = key(a) - key(b);
      if (d === 0) return num(b.ovr) - num(a.ovr);
      return d * (MK.dir < 0 ? -1 : 1);
    });
    const total = list.length;
    list = list.slice(0, 80);
    let html = '<div class="u6-mk-info">Prestupové okno: <b style="color:' + (open ? '#4ee08a' : '#ff8a80') + '">' + esc(C.windowText()) + '</b> • Rozpočet: <b>' + esc(money(C.budget())) + '</b>' + (fm7() && fm7().label ? ' • ' + esc(fm7().label()) : '') + ' • Káder: ' + myRoster().length + '/' + C.MAX + '</div>' +
      '<div class="u6-chips">' + [['all', 'Všetci'], ['free', 'Voľní'], ['watch', '★ Sledovaní'], ['young', 'Talenty ≤21']].map(function (b) {
        return '<button type="button" class="u6-chip' + (MK.mode === b[0] ? ' on' : '') + '" onclick="u6MkSet(\'mode\',\'' + b[0] + '\')">' + b[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="u6-chips">' + [['ALL', 'Všetky posty'], ['GK', 'GK'], ['DEF', 'Obrana'], ['MID', 'Stred'], ['ATT', 'Útok']].map(function (b) {
        return '<button type="button" class="u6-chip' + (MK.pos === b[0] ? ' on' : '') + '" onclick="u6MkSet(\'pos\',\'' + b[0] + '\')">' + b[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="u6-mkf">' +
        '<label>OVR od–do<span><input type="number" min="0" max="99" value="' + MK.ovrMin + '" onchange="u6MkSet(\'ovrMin\',Number(this.value)||0)"><input type="number" min="0" max="99" value="' + MK.ovrMax + '" onchange="u6MkSet(\'ovrMax\',Number(this.value)||99)"></span></label>' +
        '<label>Vek od–do<span><input type="number" min="0" max="99" value="' + MK.ageMin + '" onchange="u6MkSet(\'ageMin\',Number(this.value)||0)"><input type="number" min="0" max="99" value="' + MK.ageMax + '" onchange="u6MkSet(\'ageMax\',Number(this.value)||99)"></span></label>' +
        '<label>Cena od–do (mil. €)<span><input type="number" min="0" value="' + (MK.priceMin ? MK.priceMin / 1e6 : 0) + '" onchange="u6MkSet(\'priceMin\',Math.max(0,Number(this.value)||0)*1e6)"><input type="number" min="0" value="' + (MK.priceMax ? MK.priceMax / 1e6 : 0) + '" onchange="u6MkSet(\'priceMax\',Math.max(0,Number(this.value)||0)*1e6)"></span></label>' +
        '<label>Presná pozícia<select onchange="u6MkSet(\'exact\',this.value)"><option value="">Všetky</option>' + ['GK', 'CB', 'LB', 'RB', 'LWB', 'RWB', 'CDM', 'CM', 'CAM', 'LM', 'RM', 'LW', 'RW', 'CF', 'ST'].map(function (x) { return '<option' + (MK.exact === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label>' +
        '<label class="chk"><input type="checkbox"' + (MK.alt ? ' checked' : '') + ' onchange="u6MkSet(\'alt\',this.checked?1:0)"> aj alternatívne pozície</label>' +
      '</div>' +
      '<div class="u6-bar two">' +
        '<select onchange="u6MkSet(\'sort\',this.value)">' + [['ovr', 'Zoradiť: OVR'], ['pot', 'Zoradiť: Potenciál'], ['price', 'Zoradiť: Cena'], ['age', 'Zoradiť: Vek'], ['form', 'Zoradiť: Forma'], ['avg', 'Zoradiť: Hodnotenie']].map(function (o) {
          return '<option value="' + o[0] + '"' + (MK.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
        }).join('') + '</select>' +
        '<button type="button" class="u6-chip" onclick="u6MkSet(\'dir\',' + (-MK.dir) + ')">' + (MK.dir < 0 ? '↓ zostupne' : '↑ vzostupne') + '</button></div>' +
      '<button type="button" class="u6-chip" onclick="u6MkReset()">Zrušiť filtre</button>' +
      '<div class="u6-dim">Nájdených: ' + total + (total > 80 ? ' (zobrazených 80)' : '') + ' • ťukni na hráča pre kartu. Kúpa prebieha rokovaním s klubom a potom s hráčom.</div>' +
      '<div class="u6-scroll"><table class="u6-table"><thead><tr><th></th><th>Hráč</th><th>Klub</th><th>Poz</th><th>OVR</th><th>POT</th><th>Vek</th><th>Forma</th><th>Cena</th><th></th></tr></thead><tbody>' +
      list.map(function (p) {
        const free = p.club === C.FREE;
        return '<tr onclick="u6OpenPlayer(\'' + esc(p.id) + '\')"><td onclick="event.stopPropagation();u6Watch(\'' + esc(p.id) + '\')" class="star">' + (inShortlist(p.id) ? '★' : '☆') + '</td>' +
          '<td class="nm">' + esc(p.name) + '</td><td>' + esc(p.club) + '</td><td><span class="u6-pos">' + esc(np(p.pos)) + '</span></td><td class="u6-ovrc">' + esc(p.ovr) + '</td>' +
          '<td>' + esc(potText(p)) + '</td><td>' + (p.age || '—') + '</td><td>' + Math.round(num(p.form) || 75) + '</td><td>' + (free ? 'voľný' : esc(money(p.price))) + '</td>' +
          '<td onclick="event.stopPropagation()">' + (open ? '<button type="button" class="u6-mini" onclick="u6OpenNego(\'' + esc(p.id) + '\')">Rokovať</button>' : '<small>zatvorené</small>') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    box.innerHTML = html;
  };

  window.buyPlayer = function (id) { window.u6OpenNego(id); };

  window.FM6 = {
    academyLevel: function () { return S.academy.level; },
    academyCount: function () { return youthList().length; },
    admit: function (p) {
      const s = st();
      if (!s || !p || find(p.id) || youthList().length >= 14) return false;
      p.club = ACAD_CLUB; p.league = ''; p.origClub = ACAD_CLUB; p.u6y = 1; p._h = 1;
      p.u6b = [num(p.ovr), num(p.age), num(p.potential), p.name, p.pos, p.alt || ''];
      p.price = typeof window.estimateValue === 'function' ? window.estimateValue(p) : 200000;
      s.players.push(p);
      S.created[pid(p)] = true;
      S.academy.list.push(pid(p));
      return true;
    }
  };

  // ---------- SKAUTING ----------

  const SCOUT_UP = { 2: 2000000, 3: 5000000 };

  function scoutCapacity() { return S.scout.level; }

  window.u6ScoutPlayer = function (id) {
    const p = find(id);
    if (!p) return;
    if (S.scout.known[id]) { toast('Tohto hráča už skaut poznáš.'); return; }
    if (S.scout.tasks.some(function (t) { return t.type === 'player' && t.id === id; })) { toast('Skaut už na hráčovi pracuje.'); return; }
    if (S.scout.tasks.length >= scoutCapacity()) { toast('Všetci skauti sú vyťažení (' + scoutCapacity() + ').'); return; }
    const cost = 40000;
    if (C.budget() < cost) { toast('Nemáš dosť peňazí na skauta.'); return; }
    C.finAdd('signings', -C.change(-cost));
    S.scout.tasks.push({ type: 'player', id: String(id), left: 2 });
    toast('Skaut sleduje hráča ' + p.name + ' (2 dni).');
    save(); refreshAll(); C.redraw();
  };

  window.u6ScoutSearch = function () {
    const f = {
      pos: (document.getElementById('u6-sc-pos') || {}).value || 'ALL',
      ageMax: Number((document.getElementById('u6-sc-age') || {}).value) || 99,
      priceMax: Number((document.getElementById('u6-sc-price') || {}).value) || 0,
      league: (document.getElementById('u6-sc-league') || {}).value || ''
    };
    if (S.scout.tasks.length >= scoutCapacity()) { toast('Všetci skauti sú vyťažení.'); return; }
    const cost = 150000;
    if (C.budget() < cost) { toast('Nemáš dosť peňazí na misiu (' + money(cost) + ').'); return; }
    C.finAdd('signings', -C.change(-cost));
    S.scout.tasks.push({ type: 'search', f: f, left: 5 });
    toast('Skaut vyrazil hľadať talenty (5 dní).');
    save(); refreshAll(); C.redraw();
  };

  window.u6ScoutUpgrade = function () {
    const next = S.scout.level + 1;
    if (!SCOUT_UP[next]) return;
    if (C.budget() < SCOUT_UP[next]) { toast('Najatie ďalšieho skauta stojí ' + money(SCOUT_UP[next]) + '.'); return; }
    C.finAdd('signings', -C.change(-SCOUT_UP[next]));
    S.scout.level = next;
    news('club', 'Najal si ďalšieho skauta (spolu ' + next + ').');
    save(); refreshAll(); C.redraw();
  };

  function completeSearch(t) {
    const f = t.f;
    const season = C.season();
    const cand = pool().filter(function (p) {
      if (!p || p.club === me() || p.club === ACAD_CLUB || p.club === RETIRED) return false;
      if (f.pos !== 'ALL' && posGroupOf(p) !== f.pos) return false;
      if (num(p.age) > f.ageMax) return false;
      if (f.priceMax && num(p.price) > f.priceMax) return false;
      if (f.league && p.league !== f.league) return false;
      return num(p.ovr) >= 55;
    });
    cand.forEach(function (p) {
      p._sc = (num(p.potential) - num(p.ovr)) * 1.4 + num(p.ovr) * 0.7 + rnd('sc|' + p.id + '|' + season + '|' + C.day()) * 6;
    });
    cand.sort(function (a, b) { return b._sc - a._sc; });
    const top = cand.slice(0, 5);
    top.forEach(function (p) {
      S.scout.known[pid(p)] = 1;
      if (S.scout.shortlist.indexOf(pid(p)) < 0) S.scout.shortlist.unshift(pid(p));
      delete p._sc;
    });
    cand.slice(5).forEach(function (p) { delete p._sc; });
    S.scout.shortlist.length = Math.min(S.scout.shortlist.length, 60);
    const txt = top.length ? 'Skaut našiel: ' + top.map(function (p) { return p.name + ' (' + p.ovr + '/' + p.potential + ')'; }).join(', ') + '.' : 'Skaut nenašiel nikoho vhodného.';
    S.scout.log.unshift({ s: season, d: C.day(), t: txt });
    S.scout.log.length = Math.min(S.scout.log.length, 12);
    news('scout', txt);
  }

  function scoutTick() {
    const done = [];
    S.scout.tasks.forEach(function (t) { t.left -= 1; });
    S.scout.tasks = S.scout.tasks.filter(function (t) {
      if (t.left > 0) return true;
      if (t.type === 'player') {
        const p = find(t.id);
        S.scout.known[t.id] = 1;
        if (p) {
          const txt = 'Skaut: ' + p.name + ' (' + p.club + ') – OVR ' + p.ovr + ', potenciál ' + p.potential + ', vek ' + p.age + '.';
          S.scout.log.unshift({ s: C.season(), d: C.day(), t: txt });
          S.scout.log.length = Math.min(S.scout.log.length, 12);
          news('scout', txt);
          done.push(p.name);
        }
      } else completeSearch(t);
      return false;
    });
    return done;
  }

  // ---------- AKADÉMIA ----------

  const ACAD_UP = { 2: 3000000, 3: 6000000, 4: 10000000, 5: 15000000 };

  function youthList() {
    return S.academy.list.map(find).filter(function (p) { return p && p.club === ACAD_CLUB; });
  }

  function makeYouth(season, i) {
    const lvl = S.academy.level;
    const key = 'acad|' + season + '|' + i + '|' + lvl;
    const r = function (k) { return rnd(key + '|' + k); };
    const posPool = ['GK', 'CB', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CM', 'CAM', 'LM', 'RM', 'LW', 'RW', 'ST', 'ST'];
    const pos = posPool[Math.floor(r('pos') * posPool.length)];
    const ovr = clamp(Math.round(44 + r('o') * 10 + lvl * 1.5), 40, 66);
    const pot = clamp(Math.round(62 + r('p') * 18 + lvl * 3 + (r('w') < 0.06 ? 8 : 0)), ovr + 8, 93);
    const age = 16 + Math.floor(r('a') * 3);
    const near = POS.filter(function (x) { return x !== pos && x !== 'GK' && pos !== 'GK' && dist(pos, x) <= 2.2; });
    const alt = near.length ? [near[Math.floor(r('alt') * near.length)]] : [];
    const id = 'u6y-' + season + '-' + i;
    const p = {
      id: id, name: genName(key), club: ACAD_CLUB, league: '', pos: pos, alt: alt.join(', '), age: age, ovr: ovr, potential: pot,
      form: 75, goals: 0, assists: 0, appearances: 0, apps: 0, ratingSum: 0, avgRating: 6.7, transferStatus: 'none', _h: 1, origClub: ACAD_CLUB, u6y: 1
    };
    p.u6b = [ovr, age, pot, p.name, pos, p.alt];
    p.price = typeof window.estimateValue === 'function' ? window.estimateValue(p) : 200000;
    return p;
  }

  function academyIntake() {
    const s = st();
    if (!s) return;
    const season = C.season();
    const n = Math.min(5, 2 + S.academy.level);
    const names = [];
    for (let i = 0; i < n; i++) {
      const p = makeYouth(season, i);
      if (find(p.id)) continue;
      s.players.push(p);
      S.created[pid(p)] = true;
      S.academy.list.push(pid(p));
      names.push(p.name + ' (' + p.pos + ', ' + p.ovr + '/' + p.potential + ')');
    }
    S.academy.intake = season;
    if (names.length) news('academy', 'Do akadémie prišli nové talenty: ' + names.join(', ') + '.');
  }

  function academyYearEnd() {
    const lvl = S.academy.level;
    const leave = [];
    youthList().forEach(function (p) {
      const gap = Math.max(0, num(p.potential) - num(p.ovr));
      const d = Math.round(gap * (0.30 + 0.04 * lvl) + (rnd('yg|' + p.id + '|' + C.season()) - 0.4) * 2);
      p.ovr = clamp(num(p.ovr) + Math.max(0, d), 35, 99);
      p.age = num(p.age) + 1;
      if (num(p.potential) < p.ovr) p.potential = p.ovr;
      reprice(p);
      if (p.age >= 19) {
        // musí do A-tímu, inak odchádza
        p.club = C.FREE;
        p.u6y = 0;
        leave.push(p.name);
      }
    });
    S.academy.list = S.academy.list.filter(function (id) { const p = find(id); return p && p.club === ACAD_CLUB; });
    if (leave.length) news('academy', 'Z akadémie odišli (dovŕšili 19 rokov bez povýšenia): ' + leave.join(', ') + '.');
  }

  window.u6Promote = function (id) {
    const p = find(id);
    if (!p || p.club !== ACAD_CLUB) return;
    if (myRoster().length >= C.MAX) { toast('Káder je plný (max ' + C.MAX + ').'); return; }
    p.club = me();
    p.u6y = 2;
    C.setContract(p.id, { end: C.season() + 3, wage: Math.max(60000, C.wageFor(p)) });
    setMorale(p.id, 85);
    markOwned(p);
    S.startOvr[pid(p)] = num(p.ovr);
    S.academy.list = S.academy.list.filter(function (x) { return x !== String(id); });
    S.academy.promoted += 1;
    S.obj.promoted = num(S.obj.promoted) + 1;
    C.invalidate();
    news('academy', p.name + ' (' + p.ovr + '/' + p.potential + ') bol povýšený z akadémie do A-tímu.');
    toast(p.name + ' je v A-tíme.');
    save(); refreshAll(); C.redraw();
  };

  window.u6ReleaseYouth = function (id) {
    const p = find(id);
    if (!p || p.club !== ACAD_CLUB) return;
    p.club = C.FREE;
    p.u6y = 0;
    S.academy.list = S.academy.list.filter(function (x) { return x !== String(id); });
    news('academy', p.name + ' bol prepustený z akadémie.');
    save(); refreshAll(); C.redraw();
  };

  window.u6AcademyUpgrade = function () {
    const next = S.academy.level + 1;
    if (!ACAD_UP[next]) return;
    if (C.budget() < ACAD_UP[next]) { toast('Vylepšenie akadémie stojí ' + money(ACAD_UP[next]) + '.'); return; }
    C.finAdd('signings', -C.change(-ACAD_UP[next]));
    S.academy.level = next;
    news('academy', 'Akadémia vylepšená na úroveň ' + next + '.');
    save(); refreshAll(); C.redraw();
  };

  // ---------- KARTA TRÉNING ----------

  const FOCUS_INFO = {
    balanced: 'Všetci rastú rovnomerne.',
    attack: 'Útočníci a ofenzívni stredopoliari rastú rýchlejšie, ostatní pomalšie.',
    defense: 'Obrancovia a brankári rastú rýchlejšie.',
    fitness: 'Nižšia únava, menej zranení po zápasoch, pomalší rast.',
    recovery: 'Veľké zníženie únavy, takmer žiadny rast.',
    tactics: 'Rastie zohratosť tímu a rýchlejšie sa učia nové pozície.'
  };

  const TR = { filter: 'all' };

  function nextTrainingText() {
    const cyc = ['Zápas', 'Tréning', 'Voľný deň', 'Tréning'];
    let d = C.day();
    for (let i = 1; i <= 4; i++) {
      if (cyc[(d - 1 + i) % 4] === 'Tréning') return i === 1 ? 'zajtra' : 'o ' + i + ' dni';
    }
    return '—';
  }

  window.u6SetFocus = function (f) { C.setFocus(f); save(); refreshAll(); C.redraw(); };
  window.u6SetIntensity = function (k) { if (INTENSITY[k]) { S.intensity = k; save(); refreshAll(); } };
  window.u6TrSet = function (v) { TR.filter = v; renderTrainingU6(); };

  function renderTrainingU6() {
    const tab = document.getElementById('tab-training');
    const s = st();
    if (!tab || !s || !s.players) return;
    let box = document.getElementById('u6-training');
    if (!box) {
      box = document.createElement('div');
      box.id = 'u6-training';
      tab.appendChild(box);
      tab.classList.add('u6-has');
    }
    const focus = C.focus();
    const I = INTENSITY[S.intensity] || INTENSITY.normal;
    let list = myRoster().slice().sort(function (a, b) { return num(b.potential) - num(b.ovr) - (num(a.potential) - num(a.ovr)) || num(b.ovr) - num(a.ovr); });
    if (TR.filter === 'young') list = list.filter(function (p) { return num(p.age) && num(p.age) <= 23; });
    if (TR.filter === 'vet') list = list.filter(function (p) { return num(p.age) >= 30; });
    if (TR.filter === 'retrain') list = list.filter(function (p) { return S.retrain[pid(p)]; });
    let html = '<div class="u6-sec"><div class="u6-h">Tímové zameranie</div><div class="u6-chips">' +
      Object.keys(FOCUS_LABEL).map(function (k) {
        return '<button type="button" class="u6-chip' + (focus === k ? ' on' : '') + '" onclick="u6SetFocus(\'' + k + '\')">' + FOCUS_LABEL[k] + '</button>';
      }).join('') + '</div><div class="u6-dim">' + esc(FOCUS_INFO[focus] || '') + '</div></div>' +
      '<div class="u6-sec"><div class="u6-h">Intenzita tréningu</div><div class="u6-chips">' +
      Object.keys(INTENSITY).map(function (k) {
        return '<button type="button" class="u6-chip' + (S.intensity === k ? ' on' : '') + '" onclick="u6SetIntensity(\'' + k + '\')">' + INTENSITY[k].label + '</button>';
      }).join('') + '</div><div class="u6-dim">' + esc(I.desc) + ' Rast ×' + I.xp + ' • únava ' + (I.fat >= 0 ? '+' : '') + I.fat + '% • riziko zranenia ' + (I.inj * 100).toFixed(2) + '% / hráč / deň.</div>' +
      '<div class="u6-dim">Tréningové dni sú 2 týždenne • najbližší: <b>' + nextTrainingText() + '</b>. Tréning sa spúšťa pri klikaní na „Ďalší deň“ v okne Liga.</div></div>';

    const rts = Object.keys(S.retrain);
    html += '<div class="u6-sec"><div class="u6-h">Preškoľovanie pozícií (' + rts.length + '/' + MAX_RETRAIN + ')</div>' +
      (rts.length ? rts.map(function (id) {
        const p = find(id), rt = S.retrain[id];
        return p ? bar(p.name + ' → ' + rt.to, rt.prog, rt.need, 'ok') : '';
      }).join('') : '<div class="u6-dim">Nikto sa nepreškoľuje. Pozíciu nastavíš na karte hráča (Súpiska).</div>') + '</div>';

    if (S.lastTrain) {
      const L = S.lastTrain;
      html += '<div class="u6-sec"><div class="u6-h">Posledný tréning (deň ' + L.d + ')</div>' +
        '<div class="u6-dim">' + esc(FOCUS_LABEL[L.focus] || L.focus) + ' • ' + esc((INTENSITY[L.intensity] || INTENSITY.normal).label) + '</div>' +
        (L.top && L.top.length ? '<div>Najviac skúseností: ' + L.top.map(function (t) { return esc(t.name) + ' (+' + t.xp + ')'; }).join(', ') + '</div>' : '') +
        (L.grown && L.grown.length ? '<div class="u6-ok">⬆ Rast OVR: ' + esc(L.grown.join(', ')) + '</div>' : '') +
        (L.hurt && L.hurt.length ? '<div class="u6-red">🩹 Zranenia: ' + esc(L.hurt.join(', ')) + '</div>' : '') +
        (L.retrained && L.retrained.length ? '<div class="u6-ok">🔄 Nová pozícia: ' + esc(L.retrained.join(', ')) + '</div>' : '') + '</div>';
    }

    html += '<div class="u6-sec"><div class="u6-h">Rozvoj hráčov</div><div class="u6-chips">' +
      [['all', 'Všetci'], ['young', 'Talenty ≤23'], ['vet', 'Veteráni 30+'], ['retrain', 'Preškoľovaní']].map(function (b) {
        return '<button type="button" class="u6-chip' + (TR.filter === b[0] ? ' on' : '') + '" onclick="u6TrSet(\'' + b[0] + '\')">' + b[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="u6-scroll"><table class="u6-table"><thead><tr><th>Hráč</th><th>Vek</th><th>OVR</th><th>POT</th><th>XP</th><th>Sezóna</th><th>Plán</th></tr></thead><tbody>' +
      list.map(function (p) {
        const id = pid(p);
        const growth = num(p.ovr) - num(S.startOvr[id] === undefined ? p.ovr : S.startOvr[id]);
        const xpPct = Math.round(100 * num(S.xp[id]) / xpNeed(p));
        return '<tr><td class="nm" onclick="u6OpenPlayer(\'' + esc(id) + '\')">' + esc(p.name) + ' <small>' + esc(np(p.pos)) + '</small></td><td>' + (p.age || '—') + '</td><td class="u6-ovrc">' + esc(p.ovr) + '</td><td>' + esc(p.potential) + '</td>' +
          '<td>' + (num(p.potential) > num(p.ovr) ? xpPct + '%' : '—') + '</td><td class="' + (growth > 0 ? 'u6-ok' : growth < 0 ? 'u6-red' : '') + '">' + (growth > 0 ? '+' : '') + growth + '</td>' +
          '<td><select class="u6-selmini" onchange="u6SetPlan(\'' + esc(id) + '\',this.value)">' + Object.keys(PLANS).map(function (k) {
            return '<option value="' + k + '"' + (planOf(p) === k ? ' selected' : '') + '>' + PLANS[k].split(' ')[0] + '</option>';
          }).join('') + '</select></td></tr>';
      }).join('') + '</tbody></table></div></div>';
    box.innerHTML = html;
  }

  // ---------- EURÓPSKY POHÁR ----------

  const EURO_ROUNDS = ['Kvalifikácia', 'Osemfinále', 'Štvrťfinále', 'Semifinále', 'Finále'];
  const EURO_PRIZE = [500000, 1500000, 2500000, 4000000, 9000000];
  const EURO_NAME = 'Európsky pohár';

  function clubsByLeague() {
    const map = {};
    pool().forEach(function (p) {
      if (!p || !p.club || !p.league || p.club === C.FREE || p.club === ACAD_CLUB || p.club === RETIRED) return;
      (map[p.league] = map[p.league] || {})[p.club] = 1;
    });
    return map;
  }

  function quickSim(a, b) {
    const diff = C.strength(a) - C.strength(b) + 0.6;
    const lh = clamp(1.35 * Math.exp(0.05 * diff), 0.2, 3.5), la = clamp(1.1 * Math.exp(-0.05 * diff), 0.2, 3.5);
    const pois = function (l) { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L && k < 10); return k - 1; };
    return { hg: pois(lh), ag: pois(la) };
  }

  function fm8on() { try { return !!(window.FM8 && window.FM8.on && window.FM8.on()); } catch (e) { return false; } }

  function euroSeeds() {
    return S.euro.comp ? S.euro.comp.seeds : [];
  }

  function buildEuro() {
    const E = S.euro;
    const season = C.season();
    if (E.built && E.season === season) return;
    if (fm8on()) { E.built = true; E.season = season; E.comp = null; E.qualified = !!window.FM8.mineQualified(); return; }
    const lg = C.league();
    const map = clubsByLeague();
    const mine = me();
    const teams = [];
    Object.keys(map).forEach(function (L) {
      let clubs = Object.keys(map[L]);
      let top;
      if (L === lg) {
        const prev = E.prevTop && E.prevTop.length ? E.prevTop.filter(function (c) { return clubs.indexOf(c) >= 0; }) : null;
        if (prev && prev.length >= 4) top = prev.slice(0, 4);
        else top = clubs.slice().sort(function (a, b) { return C.strength(b) - C.strength(a); }).slice(0, 4);
      } else {
        top = clubs.map(function (c) { return [c, C.strength(c) + (rnd('eu|' + c + '|' + season) - 0.5) * 6]; })
          .sort(function (a, b) { return b[1] - a[1]; }).slice(0, 4).map(function (x) { return x[0]; });
      }
      top.forEach(function (c) { teams.push(c); });
    });
    // môj klub: účasť podľa minulej sezóny (v 1. sezóne podľa sily)
    let qualified;
    if (E.nextQual === null || E.nextQual === undefined) {
      const clubs = Object.keys(map[lg] || {});
      const rank = clubs.sort(function (a, b) { return C.strength(b) - C.strength(a); }).indexOf(mine);
      qualified = rank >= 0 && rank < 4;
    } else qualified = !!E.nextQual;
    let list = teams.filter(function (c) { return c !== mine; });
    if (qualified) {
      // vypadne najslabší z mojej ligy, aby ostalo 20 tímov
      if (teams.indexOf(mine) < 0) {
        const ownLeagueQ = list.filter(function (c) { return (map[lg] || {})[c]; });
        if (ownLeagueQ.length) {
          const drop = ownLeagueQ.sort(function (a, b) { return C.strength(a) - C.strength(b); })[0];
          list = list.filter(function (c) { return c !== drop; });
        }
      }
      list.push(mine);
    } else {
      list = list.filter(function (c) { return c !== mine; });
    }
    const seeds = list.map(function (c) { return [c, C.strength(c) + (c === mine ? 0.01 : 0)]; }).sort(function (a, b) { return b[1] - a[1]; }).map(function (x) { return x[0]; });
    const L = Math.max(1, C.scheduleLen());
    const fr = [0.12, 0.28, 0.45, 0.64, 0.84];
    const after = [];
    fr.forEach(function (f, k) { after.push(Math.max(k === 0 ? 1 : after[k - 1] + 1, Math.floor(L * f))); });
    E.season = season;
    E.built = true;
    E.qualified = qualified;
    E.idx = 0;
    E.comp = { seeds: seeds, alive: seeds.slice(), rounds: [], after: after, total: 5, winner: '', out: !qualified, exitRound: -1, prize: 0 };
    if (qualified) {
      const fee = 1500000;
      C.finAdd('prizes', C.change(fee));
      news('euro', 'Tvoj klub hrá Európsky pohár ' + C.seasonLabel(season) + ' (' + seeds.length + ' klubov). Účastnícky bonus ' + money(fee) + '.');
    }
  }

  function euroPairs(alive, k) {
    // k = 0: kvalifikácia – hrá len 8 najslabších; ostatní majú voľno do osemfinále
    const sorted = alive.slice();
    let playing = sorted, byes = [];
    if (k === 0) {
      byes = sorted.slice(0, Math.max(0, sorted.length - 8));
      playing = sorted.slice(sorted.length - 8);
    }
    const ties = [];
    for (let i = 0; i < Math.floor(playing.length / 2); i++) {
      ties.push({ a: playing[i], b: playing[playing.length - 1 - i], w: '', hg: 0, ag: 0, pen: null });
    }
    return { ties: ties, byes: byes };
  }

  function playEuroRound(k) {
    const E = S.euro;
    const comp = E.comp;
    const mine = me();
    const rd = euroPairs(comp.alive, k);
    let myTie = null;
    rd.ties.forEach(function (t) {
      const involvesMe = t.a === mine || t.b === mine;
      const r = involvesMe ? C.playOther(t.a, t.b) : quickSim(t.a, t.b);
      t.hg = r.hg; t.ag = r.ag;
      if (r.hg > r.ag) t.w = t.a; else if (r.ag > r.hg) t.w = t.b;
      else {
        const pa = clamp(0.5 + (C.strength(t.a) - C.strength(t.b)) * 0.012, 0.2, 0.8);
        const winA = Math.random() < pa;
        t.w = winA ? t.a : t.b;
        const w = 3 + Math.floor(Math.random() * 3), l = Math.max(0, w - 1 - Math.floor(Math.random() * 2));
        t.pen = winA ? { a: w, b: l } : { a: l, b: w };
      }
      if (involvesMe) myTie = t;
    });
    comp.rounds.push(rd);
    comp.alive = rd.byes.concat(rd.ties.map(function (t) { return t.w; })).sort(function (a, b) { return comp.seeds.indexOf(a) - comp.seeds.indexOf(b); });
    E.idx = k + 1;
    let note = '';
    if (myTie) {
      const lost = myTie.w !== mine;
      const xi = C.xi(mine);
      xi.forEach(function (p) { C.setFatigue(p.id, C.fatigue(p.id) + 12); });
      const label = myTie.a + ' ' + myTie.hg + ':' + myTie.ag + ' ' + myTie.b + (myTie.pen ? ' (pen. ' + myTie.pen.a + ':' + myTie.pen.b + ')' : '');
      if (lost) {
        comp.out = true;
        comp.exitRound = k;
        note = 'Európsky pohár – ' + EURO_ROUNDS[k] + ': ' + label + ' – vypadol si.';
        news('euro', note);
      } else {
        const pr = EURO_PRIZE[k];
        C.finAdd('prizes', C.change(pr));
        comp.prize += pr;
        note = 'Európsky pohár – ' + EURO_ROUNDS[k] + ': ' + label + ' – postupuješ! (+' + money(pr) + ')';
        news('euro', note);
      }
      myTie.mine = true;
    } else if (!comp.out && comp.alive.indexOf(mine) >= 0 && rd.byes.indexOf(mine) >= 0) {
      note = 'Európsky pohár – ' + EURO_ROUNDS[k] + ': tvoj klub má voľný žreb.';
    }
    if (k === 4) {
      comp.winner = comp.alive[0] || '';
      news('euro', 'Európsky pohár ' + C.seasonLabel(E.season) + ' vyhral ' + comp.winner + '.');
      if (comp.winner === mine) {
        C.finAdd('prizes', C.change(5000000));
        comp.prize += 5000000;
        note += ' ' + 'ZÍSKAL SI EURÓPSKY POHÁR! Bonus 5 mil. €.';
      }
    }
    return note;
  }

  function euroDay() {
    if (fm8on()) return '';
    const E = S.euro;
    if (!E.built || E.season !== C.season() || !E.comp || E.idx >= E.comp.total) return '';
    const ri = C.roundIdx();
    if (ri >= E.comp.after[E.idx] && !C.seasonEndPending()) {
      return playEuroRound(E.idx);
    }
    return '';
  }

  function euroFinishSilently() {
    if (fm8on()) return;
    const E = S.euro;
    if (!E.built || E.season !== C.season() || !E.comp) return;
    let guard = 0;
    while (E.idx < E.comp.total && guard++ < 6) playEuroRound(E.idx);
  }

  function euroResultText() {
    if (fm8on()) return window.FM8.mineText();
    const E = S.euro;
    if (!E.comp || !E.qualified) return '';
    const mine = me();
    if (E.comp.winner === mine) return 'Európsky pohár: VÍŤAZ!';
    if (E.comp.out) return 'Európsky pohár: vypadol (' + (E.comp.exitRound >= 0 ? EURO_ROUNDS[E.comp.exitRound] : '—') + ').';
    return 'Európsky pohár: ' + (E.idx >= E.comp.total ? 'finalista' : 'prebieha') + '.';
  }

  // ---------- CIELE VEDENIA NAVYŠE ----------

  const OBJ = {
    cup_sf: { label: 'Dostať sa do semifinále pohára', w: 1.0, trust: 4 },
    cup_win: { label: 'Vyhrať domáci pohár', w: 1.8, trust: 7 },
    euro_qf: { label: 'Európsky pohár: aspoň štvrťfinále', w: 1.3, trust: 5, needs: 'euro' },
    euro_win: { label: 'Vyhrať Európsky pohár', w: 2.4, trust: 9, needs: 'euro' },
    youth: { label: 'Povýšiť 2 hráčov z akadémie', w: 0.8, trust: 3 },
    finance: { label: 'Skončiť sezónu s vyšším rozpočtom než na začiatku', w: 1.0, trust: 4 },
    unbeaten: { label: 'Séria 8 zápasov bez prehry', w: 1.1, trust: 4 },
    goals: { label: 'Strelecká sezóna (viac ako 1,6 gólu na zápas)', w: 1.2, trust: 4 },
    defence: { label: 'Pevná obrana (menej ako 1 gól na zápas)', w: 1.2, trust: 4 },
    discipline: { label: 'Fair-play (najviac 4 červené karty)', w: 0.7, trust: 3 }
  };

  function objAvailable(k) {
    if (OBJ[k].needs === 'euro') return !!(S.euro.qualified);
    return true;
  }

  function objBase() { return clamp(num(S.obj.startBudget) * 0.03, 1000000, 6000000); }

  function objProgress(k) {
    const row = (function () { try { return C.table().find(function (r) { return r.club === me(); }); } catch (e) { return null; } })();
    const played = row ? num(row.w) + num(row.d) + num(row.l) : 0;
    const cup = C.cup();
    const mine = me();
    const E = S.euro;
    switch (k) {
      case 'cup_win': return { ok: !!cup && cup.winner === mine, txt: cup ? (cup.winner === mine ? 'Vyhrané' : cup.out ? 'Vypadol' : 'Prebieha') : '—' };
      case 'euro_qf': if (fm8on()) return window.FM8.reached('qf'); return { ok: !!E.comp && euroReached(2), txt: E.comp ? (E.comp.out ? 'Vypadol (' + (E.comp.exitRound >= 0 ? EURO_ROUNDS[E.comp.exitRound] : '—') + ')' : 'Prebieha') : '—' };
      case 'euro_win': if (fm8on()) return window.FM8.reached('win'); return { ok: !!E.comp && E.comp.winner === mine, txt: E.comp ? (E.comp.out ? 'Vypadol' : 'Prebieha') : '—' };
      case 'youth': return { ok: num(S.obj.promoted) >= 2, txt: num(S.obj.promoted) + ' / 2 povýšení' };
      case 'finance': return { ok: C.budget() >= num(S.obj.startBudget), txt: money(C.budget()) + ' / ' + money(S.obj.startBudget) };
      case 'unbeaten': return { ok: num(S.obj.bestStreak) >= 8, txt: 'najlepšia séria ' + num(S.obj.bestStreak) + ' / 8' };
      case 'goals': return { ok: played > 0 && num(row.gf) / played > 1.6, txt: played ? (num(row.gf) / played).toFixed(2) + ' gólu/zápas' : '—' };
      case 'defence': return { ok: played > 0 && num(row.ga) / played < 1, txt: played ? (num(row.ga) / played).toFixed(2) + ' gólu/zápas' : '—' };
      case 'discipline': return { ok: num(S.obj.reds) <= 4, txt: num(S.obj.reds) + ' červených' };
    }
    return { ok: false, txt: '' };
  }

  function euroReached(k) {
    const E = S.euro;
    if (!E.comp) return false;
    if (E.comp.winner === me()) return true;
    if (E.comp.out) return E.comp.exitRound >= k;
    return E.idx > k;
  }

  function objectiveCheck(k) {
    if (k === 'cup_sf') {
      const cup = C.cup();
      const mine = me();
      if (!cup) return { ok: false, txt: '—' };
      if (cup.winner === mine) return { ok: true, txt: 'Víťaz' };
      if (cup.out) return { ok: num(cup.exitRound) >= cup.total - 2, txt: 'Vypadol: ' + C.cupRoundName(cup.exitRound) };
      return { ok: false, txt: 'Prebieha' };
    }
    return objProgress(k);
  }

  function pickObjectives() {
    const clubs = C.standingsClubs();
    const sorted = clubs.slice().sort(function (a, b) { return C.strength(b) - C.strength(a); });
    const rank = Math.max(0, sorted.indexOf(me()));
    let picks;
    if (rank <= 3) picks = [S.euro.qualified ? 'euro_qf' : 'cup_win', 'unbeaten'];
    else if (rank <= 9) picks = ['cup_sf', 'youth'];
    else picks = ['finance', 'defence'];
    return picks.filter(objAvailable);
  }

  function startObjectives() {
    const season = C.season();
    S.obj.season = season;
    S.obj.picks = pickObjectives();
    S.obj.locked = false;
    S.obj.streak = 0;
    S.obj.bestStreak = 0;
    S.obj.reds = 0;
    S.obj.promoted = 0;
    S.obj.startBudget = C.budget();
  }

  window.u6SetObjective = function (slot, key) {
    if (S.obj.locked) { toast('Ciele sa dajú meniť len do 3. kola.'); return; }
    if (key && !OBJ[key]) return;
    const picks = S.obj.picks.slice();
    if (key && picks.indexOf(key) >= 0) { toast('Tento cieľ už máš vybraný.'); return; }
    if (key) picks[slot] = key; else picks.splice(slot, 1);
    S.obj.picks = picks.filter(Boolean).slice(0, 2);
    save(); refreshAll();
  };

  function evaluateObjectives() {
    const out = [];
    const base = objBase();
    S.obj.picks.forEach(function (k) {
      const def = OBJ[k];
      if (!def) return;
      const r = objectiveCheck(k);
      const bonus = r50(base * def.w);
      if (r.ok) {
        C.finAdd('bonuses', C.change(bonus));
        C.addTrust(def.trust);
        out.push('✔ ' + def.label + ' (+' + money(bonus) + ')');
      } else {
        C.addTrust(-Math.ceil(def.trust * 0.6));
        out.push('✘ ' + def.label);
      }
    });
    if (out.length) {
      S.obj.results.unshift({ s: C.season(), t: out });
      S.obj.results.length = Math.min(S.obj.results.length, 8);
      news('board', 'Ďalšie ciele vedenia: ' + out.join('; ') + '.');
      return 'Ďalšie ciele vedenia: ' + out.join('; ') + '.';
    }
    return '';
  }

  // ---------- KARTA TÍM: TAKTIKA, ŠTANDARDKY, KAPITÁN ----------

  function playerOptions(list, selId, autoLabel) {
    return '<option value="">' + autoLabel + '</option>' + list.map(function (p) {
      return '<option value="' + esc(p.id) + '"' + (String(selId) === pid(p) ? ' selected' : '') + '>' + esc(p.name) + ' (' + np(p.pos) + ' ' + p.ovr + ')</option>';
    }).join('');
  }

  function renderTeamExtra(roles) {
    const tab = document.getElementById('tab-team');
    const s = st();
    if (!tab || !s) return;
    let box = document.getElementById('u6-team-extra');
    if (!box) {
      box = document.createElement('div');
      box.id = 'u6-team-extra';
      tab.appendChild(box);
    }
    const fam = famOf(s.formation);
    const bias = formBias(s.formation);
    const ros = myRoster().slice().sort(function (a, b) { return num(b.ovr) - num(a.ovr); });
    const cap = captainPlayer();
    let html = '<div class="u6-sec"><div class="u6-h">Formácia ' + esc(s.formation) + '</div>' +
      bar('Zohratosť formácie', fam, 100, fam >= 70 ? 'ok' : fam >= 45 ? 'mid' : 'bad') +
      '<div class="u6-dim">' + (bias > 0.01 ? 'Ofenzívnejšie rozloženie (viac gólov na oboch stranách).' : bias < -0.01 ? 'Defenzívnejšie rozloženie (menej gólov).' : 'Vyvážené rozloženie.') +
      ' Zohratosť rastie s každým zápasom, v ktorom formáciu použiješ. Pri nízkej zohratosti tím hrá slabšie.</div>' +
      '<button type="button" class="u6-btn dark" onclick="u6AutoLineup()">⚙ Auto zostava (podľa pozícií, formy a únavy)</button></div>';

    html += '<div class="u6-sec"><div class="u6-h">Taktické pokyny</div><div class="u6-tgrid">' +
      Object.keys(TACTIC_OPTS).map(function (k) {
        const d = TACTIC_OPTS[k];
        return '<label>' + d.label + '<select onchange="u6SetTactic(\'' + k + '\',this.value)">' + d.opts.map(function (o) {
          return '<option value="' + o[0] + '"' + (S.tactics[k] === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
        }).join('') + '</select></label>';
      }).join('') + '</div>' +
      '<div class="u6-dim">' + esc(tacticAdvice(70, 70)) + ' Pokyny menia únavu, počet gólov aj šance tímu podľa sily súpera.</div></div>';

    html += '<div class="u6-sec"><div class="u6-h">Štandardky a kapitán</div><div class="u6-tgrid">' +
      '<label>Kapitán<select onchange="u6SetCaptainSel(this.value)">' + playerOptions(ros, S.captain, 'Automaticky') + '</select></label>' +
      '<label>Pokutové kopy<select onchange="u6SetSetPiece(\'pen\',this.value)">' + playerOptions(ros.filter(function (p) { return np(p.pos) !== 'GK'; }), S.setp.pen, 'Automaticky') + '</select></label>' +
      '<label>Priame kopy<select onchange="u6SetSetPiece(\'fk\',this.value)">' + playerOptions(ros.filter(function (p) { return np(p.pos) !== 'GK'; }), S.setp.fk, 'Automaticky') + '</select></label>' +
      '<label>Rohové kopy<select onchange="u6SetSetPiece(\'corner\',this.value)">' + playerOptions(ros.filter(function (p) { return np(p.pos) !== 'GK'; }), S.setp.corner, 'Automaticky') + '</select></label>' +
      '</div><div class="u6-dim">' + (cap ? 'Kapitán: ' + esc(cap.name) + ' (vodcovstvo ' + leadership(cap) + ')' : '') + ' • Morálka tímu: ' + Math.round(teamMorale()) + '/100. Exekútori musia byť v základnej jedenástke.</div></div>';
    box.innerHTML = html;
  }

  window.u6SetTactic = function (k, v) { S.tactics[k] = v; save(); };
  window.u6SetSetPiece = function (k, v) { S.setp[k] = v; save(); };
  window.u6SetCaptainSel = function (v) {
    if (!v) { S.captain = ''; autoCaptain(false); }
    else { S.captain = v; S.captainSet = true; const p = find(v); if (p) news('club', p.name + ' je novým kapitánom tímu.'); }
    save(); refreshAll();
  };

  // ---------- PANEL „KLUB“ ----------

  let panelOpen = false;
  let panelTab = 'home';
  const PANEL_TABS = [['home', 'Prehľad'], ['offers', 'Ponuky'], ['deals', 'Rokovania'], ['scout', 'Skauting'], ['academy', 'Akadémia'], ['morale', 'Morálka'], ['euro', 'Európa'], ['board', 'Vedenie']];

  function ensurePanel() {
    let p = document.getElementById('u6-panel');
    if (!p) {
      p = document.createElement('div');
      p.id = 'u6-panel';
      document.body.appendChild(p);
    }
    let b = document.getElementById('u6-icon-btn');
    if (!b) {
      b = document.createElement('button');
      b.id = 'u6-icon-btn';
      b.type = 'button';
      b.textContent = '🏟 Klub';
      b.onclick = function () { window.u6TogglePanel(); };
      document.body.appendChild(b);
    }
    return p;
  }

  window.u6TogglePanel = function () {
    panelOpen = !panelOpen;
    drawPanel();
  };
  window.u6PanelTab = function (t) { panelTab = t; drawPanel(); };

  function pendingNegos() {
    return Object.keys(S.neg).filter(function (k) { const n = S.neg[k]; return n && (n.stage === 'club' || n.stage === 'player'); });
  }

  function panelHome() {
    const E = S.euro;
    const offers = pendingOffers().length;
    const negos = pendingNegos().length;
    const youth = youthList().length;
    const picks = S.obj.picks;
    const mor = Math.round(teamMorale());
    const cap = captainPlayer();
    return '<div class="u6-grid">' +
      '<div><b>' + offers + '</b><small>Ponuky na hráčov</small></div><div><b>' + negos + '</b><small>Rozohrané rokovania</small></div>' +
      '<div><b>' + mor + '</b><small>Morálka tímu</small></div><div><b>' + youth + '</b><small>Hráči v akadémii</small></div>' +
      '<div><b>' + S.scout.tasks.length + '/' + S.scout.level + '</b><small>Skauti v akcii</small></div><div><b>' + Object.keys(S.loans).length + '</b><small>Hosťujú u nás</small></div></div>' +
      '<div class="u6-sec"><div class="u6-h">Prestupové okno</div><div>' + esc(C.windowText()) + '</div></div>' +
      '<div class="u6-sec"><div class="u6-h">Kapitán</div><div>' + (cap ? esc(cap.name) + ' (vodcovstvo ' + leadership(cap) + ')' : '—') + '</div></div>' +
      '<div class="u6-sec"><div class="u6-h">Ciele vedenia navyše</div>' + (picks.length ? picks.map(function (k) {
        const r = objectiveCheck(k);
        return '<div class="u6-li"><span>' + (r.ok ? '✔' : '•') + ' ' + esc(OBJ[k].label) + '</span><small>' + esc(r.txt) + '</small></div>';
      }).join('') : '<div class="u6-dim">Žiadne – vyber si v časti Vedenie.</div>') + '</div>' +
      '<div class="u6-sec"><div class="u6-h">Európsky pohár</div><div>' + (E.comp ? (E.qualified ? esc(euroResultText() || 'Prebieha') : 'Tento rok sa nehráš.') : 'Ešte sa nezačal.') + '</div></div>';
  }

  function panelOffers() {
    const offers = pendingOffers();
    const open = C.windowOpen();
    let html = '<div class="u6-dim">Okno: <b style="color:' + (open ? '#4ee08a' : '#ff8a80') + '">' + esc(C.windowText()) + '</b>. Ponuku môžeš prijať, odmietnuť alebo si pýtať viac (max. 2×).</div>';
    html += offers.length ? offers.map(function (o) {
      const p = find(o.playerId);
      const V = p ? playerValue(p) : 0;
      const pct = V ? Math.round(100 * num(o.amount) / V) : 0;
      const cnt = num(S.askCount[o.id]);
      return '<div class="u6-card"><div class="u6-li"><b>' + esc(o.playerName) + '</b><span>' + (o.type === 'loan' ? '🔁 hosťovanie' : '💰 prestup') + '</span></div>' +
        '<div class="u6-dim">' + esc(o.club) + ' • ' + esc(o.pos || '') + ' • OVR ' + esc(o.ovr) + (p ? ' • ' + esc(p.age) + ' r.' : '') + '</div>' +
        '<div class="u6-grid"><div><b>' + esc(money(o.amount)) + '</b><small>Ponuka</small></div><div><b>' + esc(money(V)) + '</b><small>Hodnota</small></div><div><b>' + pct + ' %</b><small>z hodnoty</small></div></div>' +
        '<div class="u6-acts"><button type="button" class="u6-btn" onclick="u6AcceptOffer(\'' + esc(o.id) + '\')">Prijať</button>' +
        '<button type="button" class="u6-btn dark" onclick="u6RejectOffer(\'' + esc(o.id) + '\')">Odmietnuť</button>' +
        (cnt < 2 ? [10, 20, 30].map(function (x) { return '<button type="button" class="u6-btn dark" onclick="u6CounterOffer(\'' + esc(o.id) + '\',' + x + ')">Žiadať +' + x + ' %</button>'; }).join('') : '<small class="u6-dim">Klub už viac nepridá.</small>') +
        '</div></div>';
    }).join('') : '<div class="u6-dim" style="margin:8px 0">Žiadne ponuky. Daj hráča na predaj na jeho karte (Súpiska) – kluby sa ozvú.</div>';
    const listed = myRoster().filter(function (p) { return p.transferStatus === 'listed' || p.transferStatus === 'loan'; });
    if (listed.length) {
      html += '<div class="u6-sec"><div class="u6-h">Na predaj / hosťovanie</div>' + listed.map(function (p) {
        return '<div class="u6-li"><span>' + esc(p.name) + ' <small>' + (p.transferStatus === 'loan' ? 'hosťovanie' : 'predaj') + '</small></span><button class="u6-mini" onclick="u6SetStatus(\'' + esc(p.id) + '\',\'none\')">Stiahnuť</button></div>';
      }).join('') + '</div>';
    }
    const out = Object.keys(S.outLoans);
    if (out.length) {
      html += '<div class="u6-sec"><div class="u6-h">Hosťujú inde</div>' + out.map(function (id) {
        const p = find(id), L = S.outLoans[id];
        return p ? '<div class="u6-li"><span>' + esc(p.name) + ' → ' + esc(L.club) + '</span><small>opcia ' + esc(money(L.option)) + '</small></div>' : '';
      }).join('') + '<div class="u6-dim">Na konci sezóny môže klub opciu využiť (podľa výkonov) – dostaneš dohodnutú sumu.</div></div>';
    }
    return html;
  }

  window.u6ResumeNego = function (key) {
    const isRenew = key.charAt(0) === 'R';
    const id = isRenew ? key.slice(1) : key;
    window.u6TogglePanel();
    if (isRenew) window.u6OpenRenew(id); else window.u6OpenNego(id);
  };

  window.u6DropNego = function (key) {
    delete S.neg[key];
    save(); drawPanel();
  };

  function panelDeals() {
    const negos = pendingNegos();
    let html = '<div class="u6-h">Rozohrané rokovania</div>' + (negos.length ? negos.map(function (k) {
      const n = S.neg[k];
      const p = find(n.id);
      return p ? '<div class="u6-li"><span>' + esc(p.name) + ' <small>' + (n.mode === 'renew' ? 'zmluva' : n.stage === 'club' ? 'rokovanie s klubom' : 'rokovanie s hráčom') + '</small></span>' +
        '<span><button class="u6-mini" onclick="u6ResumeNego(\'' + esc(k) + '\')">Pokračovať</button> <button class="u6-mini" onclick="u6DropNego(\'' + esc(k) + '\')">✕</button></span></div>' : '';
    }).join('') : '<div class="u6-dim">Žiadne. Rokovanie začneš na karte hráča alebo v Prestupoch.</div>');
    const loans = Object.keys(S.loans);
    html += '<div class="u6-h" style="margin-top:12px">Hosťovania k nám</div>' + (loans.length ? loans.map(function (id) {
      const p = find(id), L = S.loans[id];
      if (!p) return '';
      return '<div class="u6-card"><div class="u6-li"><b>' + esc(p.name) + '</b><small>z ' + esc(L.from) + '</small></div>' +
        '<div class="u6-dim">OVR ' + esc(p.ovr) + ' • hosťovanie končí so sezónou' + (L.option ? ' • opcia ' + esc(money(L.option)) : ' • bez opcie') + '</div>' +
        (L.option ? '<button type="button" class="u6-btn" onclick="u6ExerciseOption(\'' + esc(id) + '\')">Využiť opciu (' + esc(money(L.option)) + ')</button>' : '') + '</div>';
    }).join('') : '<div class="u6-dim">Nikto u teba nehosťuje.</div>');
    const locked = Object.keys(S.locks).filter(function (k) { return lockedUntil(k) > C.dayAbs(); });
    if (locked.length) {
      html += '<div class="u6-h" style="margin-top:12px">Prerušené rokovania</div>' + locked.map(function (k) {
        const id = k.charAt(0) === 'R' ? k.slice(1) : k;
        const p = find(id);
        return p ? '<div class="u6-li"><span>' + esc(p.name) + '</span><small>ešte ' + (lockedUntil(k) - C.dayAbs()) + ' dní</small></div>' : '';
      }).join('');
    }
    return html;
  }

  function panelScout() {
    const sc = S.scout;
    const busy = sc.tasks.length;
    let html = '<div class="u6-grid"><div><b>' + sc.level + '</b><small>Skauti</small></div><div><b>' + busy + '/' + sc.level + '</b><small>Vyťažení</small></div><div><b>' + Object.keys(sc.known).length + '</b><small>Poznáš hráčov</small></div></div>' +
      '<div class="u6-dim">Skaut odhalí presný potenciál hráča. Bez skautingu vidíš len odhad v rozpätí.</div>';
    if (SCOUT_UP[sc.level + 1]) html += '<button type="button" class="u6-btn dark" onclick="u6ScoutUpgrade()">Najať skauta (' + esc(money(SCOUT_UP[sc.level + 1])) + ')</button>';
    html += '<div class="u6-sec"><div class="u6-h">Hľadať talenty (150 tis. €, 5 dní)</div>' +
      '<div class="u6-tgrid"><label>Post<select id="u6-sc-pos"><option value="ALL">Všetky</option><option value="GK">Brankári</option><option value="DEF">Obrana</option><option value="MID">Stred</option><option value="ATT">Útok</option></select></label>' +
      '<label>Maximálny vek<select id="u6-sc-age"><option value="99">Bez limitu</option><option value="21">21</option><option value="23">23</option><option value="26">26</option><option value="30">30</option></select></label>' +
      '<label>Maximálna cena<select id="u6-sc-price"><option value="0">Bez limitu</option><option value="5000000">5 mil. €</option><option value="20000000">20 mil. €</option><option value="50000000">50 mil. €</option></select></label>' +
      '<label>Liga<select id="u6-sc-league"><option value="">Všetky</option><option>Premier League</option><option>La Liga</option><option>Serie A</option><option>Bundesliga</option><option>Ligue 1</option></select></label></div>' +
      '<button type="button" class="u6-btn" onclick="u6ScoutSearch()">Vyslať skauta</button></div>';
    if (sc.tasks.length) {
      html += '<div class="u6-sec"><div class="u6-h">Aktuálne úlohy</div>' + sc.tasks.map(function (t) {
        const p = t.type === 'player' ? find(t.id) : null;
        return '<div class="u6-li"><span>' + (t.type === 'player' ? '🔍 ' + esc(p ? p.name : t.id) : '🌍 Hľadanie talentov') + '</span><small>ešte ' + t.left + ' dní</small></div>';
      }).join('') + '</div>';
    }
    if (sc.log.length) {
      html += '<div class="u6-sec"><div class="u6-h">Správy skautov</div>' + sc.log.slice(0, 6).map(function (l) { return '<div class="u6-dim" style="margin:4px 0">' + esc(l.t) + '</div>'; }).join('') + '</div>';
    }
    const sl = sc.shortlist.map(find).filter(Boolean).slice(0, 20);
    html += '<div class="u6-sec"><div class="u6-h">Sledovaní hráči (' + sl.length + ')</div>' + (sl.length ? sl.map(function (p) {
      return '<div class="u6-li" onclick="u6OpenPlayer(\'' + esc(p.id) + '\')"><span>' + esc(p.name) + ' <small>' + esc(np(p.pos)) + ' • ' + esc(p.club) + '</small></span><small>' + esc(p.ovr) + '/' + esc(potText(p)) + ' • ' + esc(money(p.price)) + '</small></div>';
    }).join('') : '<div class="u6-dim">Zoznam je prázdny. Hviezdičkou v Prestupoch pridáš hráča.</div>') + '</div>';
    return html;
  }

  function panelAcademy() {
    const a = S.academy;
    const list = youthList();
    let html = '<div class="u6-grid"><div><b>' + a.level + '/5</b><small>Úroveň akadémie</small></div><div><b>' + Math.min(5, 2 + a.level) + '</b><small>Nových talentov / rok</small></div><div><b>' + a.promoted + '</b><small>Povýšení spolu</small></div></div>' +
      '<div class="u6-dim">Nové talenty prichádzajú na začiatku sezóny. Mladík musí do 19. narodenín do A-tímu, inak odíde.</div>';
    if (ACAD_UP[a.level + 1]) html += '<button type="button" class="u6-btn dark" onclick="u6AcademyUpgrade()">Vylepšiť akadémiu (' + esc(money(ACAD_UP[a.level + 1])) + ')</button>';
    html += list.length ? list.map(function (p) {
      return '<div class="u6-card"><div class="u6-li" onclick="u6OpenPlayer(\'' + esc(p.id) + '\')"><b>' + esc(p.name) + '</b><span><span class="u6-pos">' + esc(np(p.pos)) + '</span> ' + esc(p.age) + ' r.</span></div>' +
        '<div class="u6-dim">OVR ' + esc(p.ovr) + ' • potenciál ' + esc(p.potential) + '</div>' +
        '<div class="u6-acts"><button type="button" class="u6-btn" onclick="u6Promote(\'' + esc(p.id) + '\')">Povýšiť do A-tímu</button><button type="button" class="u6-btn dark" onclick="u6ReleaseYouth(\'' + esc(p.id) + '\')">Prepustiť</button></div></div>';
    }).join('') : '<div class="u6-dim" style="margin:8px 0">V akadémii nikto nie je. Prvé talenty prídu s novou sezónou.</div>';
    return html;
  }

  function panelMorale() {
    const ros = myRoster().slice().sort(function (a, b) { return morale(a.id) - morale(b.id); });
    const cap = captainPlayer();
    let html = '<div class="u6-grid"><div><b>' + Math.round(teamMorale()) + '</b><small>Morálka základnej 11</small></div><div><b>' + (cap ? esc(shortName(cap.name)) : '—') + '</b><small>Kapitán</small></div>' +
      '<div><b>' + ros.filter(function (p) { return morale(p.id) < 40; }).length + '</b><small>Nespokojní</small></div></div>' +
      '<div class="u6-dim">Hráči, ktorí nehrajú, strácajú morálku. Víťazstvá ju zvyšujú. Nespokojný tím hrá slabšie. Rozhovor pomôže (raz za 10 dní).</div>';
    html += ros.map(function (p) {
      const v = morale(p.id);
      return '<div class="u6-li"><span onclick="u6OpenPlayer(\'' + esc(p.id) + '\')">' + esc(p.name) + ' <small>' + np(p.pos) + ' ' + p.ovr + '</small></span>' +
        '<span><small class="' + (v >= 60 ? 'u6-ok' : v >= 40 ? '' : 'u6-red') + '">' + Math.round(v) + ' ' + moraleLabel(v) + '</small> <button class="u6-mini" onclick="u6Talk(\'' + esc(p.id) + '\')">💬</button></span></div>';
    }).join('');
    return html;
  }

  function panelEuro() {
    if (fm8on()) return window.FM8.panelHtml();
    const E = S.euro;
    if (!E.built || E.season !== C.season()) {
      try { buildEuro(); } catch (e) { console.error(e); }
    }
    if (!E.comp) return '<div class="u6-dim">Súťaž sa ešte nezačala.</div>';
    const comp = E.comp;
    let html = '<div class="u6-dim">20 najlepších klubov z piatich líg (po 4 z každej). Jedno kolo = jeden zápas. Hrá sa vždy na „voľný deň“ po vybraných kolách ligy.</div>' +
      '<div class="u6-sec"><div class="u6-h">' + (E.qualified ? 'Tvoj klub hrá Európsky pohár' : 'Tvoj klub sa tento rok nekvalifikoval') + '</div><div>' + esc(euroResultText() || (E.qualified ? 'Čaká sa na prvé kolo.' : '')) + '</div></div>';
    html += '<div class="u6-sec"><div class="u6-h">Rozpis</div>' + EURO_ROUNDS.map(function (r, k) {
      const done = k < E.idx;
      return '<div class="u6-li"><span>' + (done ? '✔ ' : '• ') + r + '</span><small>' + (done ? 'odohrané' : 'po ' + comp.after[k] + '. kole ligy') + '</small></div>';
    }).join('') + '</div>';
    comp.rounds.forEach(function (rd, k) {
      html += '<div class="u6-sec"><div class="u6-h">' + EURO_ROUNDS[k] + '</div>' + rd.ties.map(function (t) {
        const mine = t.a === me() || t.b === me();
        return '<div class="u6-li' + (mine ? ' mine' : '') + '"><span>' + esc(t.a) + ' ' + t.hg + ':' + t.ag + ' ' + esc(t.b) + '</span><small>' + (t.pen ? 'pen. ' + t.pen.a + ':' + t.pen.b : '') + '</small></div>';
      }).join('') + (rd.byes.length ? '<div class="u6-dim">Voľný žreb: ' + rd.byes.map(esc).join(', ') + '</div>' : '') + '</div>';
    });
    if (!comp.rounds.length) html += '<div class="u6-sec"><div class="u6-h">Účastníci</div><div class="u6-dim">' + comp.seeds.map(esc).join(', ') + '</div></div>';
    if (comp.winner) html += '<div class="u6-sec"><b>Víťaz: ' + esc(comp.winner) + '</b></div>';
    return html;
  }

  const MAIN_GOALS = { top_half: 'Horná polovica tabuľky', europe: 'Top 4', title: 'Titul' };

  function panelBoard() {
    if (S.obj.season !== C.season()) startObjectives();
    const picks = S.obj.picks;
    let html = '<div class="u6-grid"><div><b>' + C.trust() + ' %</b><small>Dôvera vedenia</small></div><div><b>' + esc(MAIN_GOALS[C.goal()] || C.goal()) + '</b><small>Hlavný cieľ</small></div><div><b>' + esc(money(objBase())) + '</b><small>Základný bonus</small></div></div>' +
      '<div class="u6-dim">Okrem hlavného cieľa (karta Liga) si môžeš vybrať až 2 ďalšie ciele. Splnený cieľ = bonus a vyššia dôvera, nesplnený = nižšia dôvera. Dajú sa meniť do 3. kola' + (S.obj.locked ? ' (zamknuté)' : '') + '.</div>';
    for (let slot = 0; slot < 2; slot++) {
      const cur = picks[slot] || '';
      html += '<div class="u6-sec"><div class="u6-h">Cieľ ' + (slot + 1) + '</div><select ' + (S.obj.locked ? 'disabled' : '') + ' onchange="u6SetObjective(' + slot + ',this.value)"><option value="">— žiadny —</option>' +
        Object.keys(OBJ).filter(function (k) { return objAvailable(k) && (k === cur || picks.indexOf(k) < 0); }).map(function (k) {
          return '<option value="' + k + '"' + (cur === k ? ' selected' : '') + '>' + esc(OBJ[k].label) + ' (bonus ' + esc(money(r50(objBase() * OBJ[k].w))) + ')</option>';
        }).join('') + '</select>' +
        (cur ? (function () { const r = objectiveCheck(cur); return '<div class="u6-dim">Stav: ' + (r.ok ? '✔ ' : '') + esc(r.txt) + '</div>'; })() : '') + '</div>';
    }
    if (S.obj.results.length) {
      html += '<div class="u6-sec"><div class="u6-h">Minulé sezóny</div>' + S.obj.results.slice(0, 4).map(function (r) {
        return '<div class="u6-dim" style="margin:4px 0"><b>' + esc(C.seasonLabel(r.s)) + ':</b> ' + r.t.map(esc).join('; ') + '</div>';
      }).join('') + '</div>';
    }
    return html;
  }

  function drawPanel() {
    const s = st();
    const p = ensurePanel();
    const b = document.getElementById('u6-icon-btn');
    const ready = !!(s && s.players && C.hasState());
    b.style.display = ready ? 'block' : 'none';
    if (!ready || !panelOpen) { p.style.display = 'none'; return; }
    try { C.sync(); } catch (e) {}
    let body = '';
    try {
      if (panelTab === 'offers') body = panelOffers();
      else if (panelTab === 'deals') body = panelDeals();
      else if (panelTab === 'scout') body = panelScout();
      else if (panelTab === 'academy') body = panelAcademy();
      else if (panelTab === 'morale') body = panelMorale();
      else if (panelTab === 'euro') body = panelEuro();
      else if (panelTab === 'board') body = panelBoard();
      else body = panelHome();
    } catch (e) { body = '<div class="u6-warn">Chyba pri vykresľovaní: ' + esc(e.message) + '</div>'; console.error(e); }
    const keep = p.scrollTop;
    p.style.display = 'block';
    p.innerHTML = '<div class="u6-phead"><b>🏟 Klub – ' + esc(me()) + '</b><button type="button" class="u6-x" onclick="u6TogglePanel()">✕</button></div>' +
      '<div class="u6-ptabs">' + PANEL_TABS.map(function (t) {
        const badge = t[0] === 'offers' && pendingOffers().length ? ' <i>' + pendingOffers().length + '</i>' : '';
        return '<button type="button" class="u6-chip' + (panelTab === t[0] ? ' on' : '') + '" onclick="u6PanelTab(\'' + t[0] + '\')">' + t[1] + badge + '</button>';
      }).join('') + '</div><div class="u6-pbody">' + body + '</div>';
    p.scrollTop = keep;
  }

  function refreshAll() {
    try { rerenderModal(); } catch (e) {}
    try { if (document.getElementById('u6-squad')) renderSquadU6(); } catch (e) { console.error(e); }
    try { window.renderTeam(); } catch (e) { console.error(e); }
    try { if (document.getElementById('u6-training')) renderTrainingU6(); } catch (e) { console.error(e); }
    try { if (document.getElementById('u6-market')) window.renderMarket(); } catch (e) { console.error(e); }
    try { drawPanel(); } catch (e) { console.error(e); }
    try {
      const hud = document.getElementById('hud-budget');
      if (hud) hud.textContent = money(C.budget());
    } catch (e) {}
  }

  // ---------- PONUKY OD KLUBOV BEZ ZÁSLUHY ----------

  const RICH = ['Real Madrid', 'Atlético Madrid', 'Arsenal', 'Borussia Dortmund', 'Inter', 'Milan', 'Napoli', 'Aston Villa', 'Leverkusen', 'Marseille', 'Barcelona', 'Manchester City', 'Liverpool', 'Chelsea', 'Juventus', 'Roma'];

  function maybeApproach() {
    const s = st();
    if (!s || !Array.isArray(s.inboxOffers) || !C.windowOpen()) return;
    const key = C.season() * 1000 + C.roundIdx();
    if (S.lastApproach === key) return;
    S.lastApproach = key;
    if (rnd('appr|' + key) > 0.08) return;
    const all = {};
    Object.keys(clubsByLeague()).forEach(function (L) { Object.keys(clubsByLeague()[L]).forEach(function (c) { all[c] = 1; }); });
    const clubs = RICH.filter(function (c) { return all[c] && c !== me(); });
    if (!clubs.length) return;
    const top = myRoster().filter(function (p) { return !S.loans[pid(p)]; }).sort(function (a, b) { return num(b.price) - num(a.price); }).slice(0, 10);
    const p = top[Math.floor(rnd('apprp|' + key) * top.length)];
    if (!p || pendingOffers().some(function (o) { return String(o.playerId) === pid(p); })) return;
    const club = clubs[Math.floor(rnd('apprc|' + key) * clubs.length)];
    const V = playerValue(p);
    s.inboxOffers.unshift({
      id: 'off_u6_' + key, playerId: p.id, playerName: p.name, pos: p.pos, ovr: p.ovr, club: club, status: 'pending',
      round: Number(s.round) || 0, type: 'transfer', amount: Math.max(200000, r50(V * (0.9 + 0.4 * rnd('appra|' + key))))
    });
    news('transfer', club + ' má záujem o ' + p.name + ' – pozri si ponuky v paneli Klub.');
  }

  // ---------- HÁČIKY DO upgrade5.js ----------

  function onPlayerMatch(p, r, ctx) {
    const id = pid(p);
    const a = S.ratings[id] || (S.ratings[id] = []);
    a.push(Number(r.toFixed(1)));
    if (a.length > 10) a.shift();
    S.mins[id] = num(S.mins[id]) + 1;
    if (ctx && ctx.sentOff) S.obj.reds = num(S.obj.reds) + 1;
  }

  function onMatchEnd(ctx) {
    const ros = myRoster();
    const topIds = new Set(ros.slice().sort(function (a, b) { return num(b.ovr) - num(a.ovr); }).slice(0, 14).map(pid));
    const cap = captainPlayer();
    const capF = cap ? 1 - 0.25 * leadership(cap) / 100 : 1;
    ros.forEach(function (p) {
      const id = pid(p);
      const played = !!(ctx.played && ctx.played[id]);
      let d = 0;
      if (played) {
        d += ctx.res === 'W' ? 2.5 : ctx.res === 'D' ? 0.5 : -2;
        const lr = lastRatings(id, 1)[0];
        if (lr) d += clamp((lr - 6.7) * 1.2, -3, 3);
      } else if (!C.unavailable(p.id)) {
        d += topIds.has(id) ? -1.4 : -0.4;
      }
      d += (70 - morale(id)) * 0.03;
      if (d < 0) d *= capF;
      const before = morale(id);
      setMorale(id, before + d);
      S.played[id] = ((num(S.played[id]) << 1) | (played ? 1 : 0)) & 63;
      if (before >= 35 && morale(id) < 35 && topIds.has(id)) {
        news('morale', p.name + ' je nespokojný (morálka ' + Math.round(morale(id)) + ') – chce viac minút. Porozprávaj sa s ním.');
      }
    });
    if (ctx.best) S.motm[ctx.best.id] = num(S.motm[ctx.best.id]) + 1;
    const f = ctx.formation;
    if (f) S.fam[f] = Math.min(100, famOf(f) + 4);
    if (ctx.res === 'L') S.obj.streak = 0; else S.obj.streak = num(S.obj.streak) + 1;
    S.obj.bestStreak = Math.max(num(S.obj.bestStreak), S.obj.streak);
    if (ctx.res === 'W' && cap && ctx.played && ctx.played[pid(cap)]) { /* kapitán vedie tím k víťazstvu */ }
    try { maybeApproach(); } catch (e) { console.error(e); }
  }

  function lazyInit() {
    if (!C.hasState()) return;
    if (S.obj.season !== C.season()) startObjectives();
    if (C.roundIdx() >= 3) S.obj.locked = true;
    ensureCaptain();
    if (!S.euro.built || S.euro.season !== C.season()) { try { buildEuro(); } catch (e) { console.error(e); } }
    // začiatok sezóny OVR
    myRoster().forEach(function (p) { if (S.startOvr[pid(p)] === undefined) S.startOvr[pid(p)] = num(p.ovr); });
    if (S.worldSeason === undefined) S.worldSeason = C.season();
  }

  function onDay(ctx) {
    lazyInit();
    const notes = [];
    const done = scoutTick();
    if (done.length) notes.push('Skaut dokončil správu: ' + done.join(', ') + '.');
    if (ctx.kind === 'Voľný deň') {
      const e = euroDay();
      if (e) notes.push(e);
    }
    if (C.roundIdx() >= 3) S.obj.locked = true;
    return notes.join(' ');
  }

  function onSeasonEnd(ctx) {
    lazyInit();
    euroFinishSilently();
    const parts = [];
    const eu = euroResultText();
    if (eu) parts.push(eu);
    S.euro.nextQual = ctx.pos > 0 && ctx.pos <= 4;
    S.euro.prevTop = C.table().slice(0, 4).map(function (r) { return r.club; });
    const ob = evaluateObjectives();
    if (ob) parts.push(ob);
    return parts.join(' ');
  }

  function beforeRollover() {
    const season = C.season();
    const mineNow = me();
    // štatistiky sezóny do kariéry
    myRoster().forEach(function (p) {
      const id = pid(p);
      if (num(p.apps) > 0 || num(p.goals) > 0) {
        (S.careers[id] = S.careers[id] || []).push({ s: season, apps: num(p.apps), goals: num(p.goals), assists: num(p.assists), avg: Number(seasonAvg(p).toFixed(2)) });
        if (S.careers[id].length > 15) S.careers[id].shift();
      }
    });
    // hosťovania k nám sa končia
    Object.keys(S.loans).forEach(function (id) {
      const p = find(id), L = S.loans[id];
      if (p && p.club === mineNow) {
        p.club = L.from;
        delete p.loanedFrom; delete p.loanedTo;
        C.delContract(p.id);
        news('transfer', p.name + ' sa vrátil z hosťovania do ' + L.from + '.');
      }
      delete S.loans[id];
    });
    // opcie na naše hosťujúce hráčov
    Object.keys(S.outLoans).forEach(function (id) {
      const p = find(id), L = S.outLoans[id];
      if (p && p.loanedFrom === mineNow && p.club !== mineNow) {
        const chance = clamp(0.25 + (seasonAvg(p) - 6.5) * 0.5, 0.05, 0.85);
        if (rnd('opt|' + id + '|' + season) < chance) {
          C.finAdd('prizes', C.change(L.option));
          earnedHook(L.option, 'sale', p);
          p.club = L.club;
          delete p.loanedFrom; delete p.loanedTo;
          p.transferStatus = 'none';
          C.delContract(p.id);
          news('transfer', L.club + ' využil opciu na ' + p.name + ' – dostávaš ' + money(L.option) + '.');
        } else {
          news('transfer', L.club + ' opciu na ' + p.name + ' nevyužil, hráč sa vráti.');
        }
      }
      delete S.outLoans[id];
    });
    Object.keys(S.retrain).forEach(function (id) { const p = find(id); if (!p || p.club !== mineNow) delete S.retrain[id]; });
  }

  function myStep(p, season) {
    const id = pid(p);
    const age2 = num(p.age) + 1;
    p.age = age2;
    let dec = 0;
    if (age2 >= 30) {
      const base = 0.5 + 0.45 * (age2 - 30);
      dec = Math.floor(base) + (rnd('dec|' + id + '|' + season) < base - Math.floor(base) ? 1 : 0);
      if (num(S.phys[id]) >= 20) dec = Math.max(0, dec - 1);
    }
    p.ovr = Math.max(40, num(p.ovr) - dec);
    p.potential = age2 >= 28 ? p.ovr : Math.max(p.ovr, num(p.potential));
    reprice(p);
    if (dec > 0) news('aging', p.name + ' (' + age2 + ') starne: OVR -' + dec + '.');
    if (age2 >= 38 && num(p.ovr) < 70) {
      p.club = RETIRED;
      C.delContract(p.id);
      if (S.captain === id) S.captain = '';
      news('club', p.name + ' ukončil kariéru.');
    }
  }

  // po odchodoch do dôchodku doplní káder z voľných hráčov (min. 18, min. 2 brankári)
  function fillSquad() {
    const mineNow = me();
    const free = (st().players || []).filter(function (p) { return p.club === C.FREE; }).sort(function (a, b) { return num(b.ovr) - num(a.ovr); });
    const added = [];
    function take(pred) {
      const i = free.findIndex(pred);
      if (i < 0) return false;
      const p = free.splice(i, 1)[0];
      p.club = mineNow;
      p.transferStatus = 'none';
      C.setContract(p.id, { end: C.season() + 1, wage: C.wageFor(p) });
      added.push(p.name + ' (' + np(p.pos) + ' ' + p.ovr + ')');
      return true;
    }
    let guard = 0;
    while (myRoster().filter(function (p) { return np(p.pos) === 'GK'; }).length < 2 && guard++ < 3) {
      if (!take(function (p) { return np(p.pos) === 'GK'; })) break;
    }
    while (myRoster().length < C.MIN && guard++ < 40) {
      if (!take(function (p) { return np(p.pos) !== 'GK'; })) break;
    }
    if (added.length) news('contract', 'Po odchodoch do dôchodku vedenie doplnilo káder o voľných hráčov (1-ročné zmluvy): ' + added.join(', ') + '.');
    C.invalidate();
  }

  function onRollover() {
    const season = C.season(); // už nová sezóna
    const old = season - 1;
    captureAll();
    const mineNow = me();
    // tvoji hráči (posun veku a starnutie)
    myRoster().forEach(function (p) { markOwned(p); myStep(p, old); });
    // hráči, ktorých som mal (ale už nie sú moji)
    Object.keys(S.owned).forEach(function (id) {
      const p = find(id);
      if (!p || p.club === mineNow || p.club === ACAD_CLUB) return;
      const t = S.owned[id];
      const nt = aiStep([t[0], t[2], t[1], t[3]], id, old);
      p.ovr = nt[0]; p.potential = nt[1]; p.age = nt[2]; p.name = nt[3];
      reprice(p);
    });
    // ostatní hráči sveta
    recordOwned();
    worldTo(season);
    // akadémia
    academyYearEnd();
    academyIntake();
    // nová sezóna: štatistiky, morálka, ciele, pohár
    S.mins = {}; S.motm = {}; S.phys = {};
    myRoster().forEach(function (p) {
      S.startOvr[pid(p)] = num(p.ovr);
      setMorale(p.id, morale(p.id) + (70 - morale(p.id)) * 0.4);
    });
    S.euro.built = false;
    S.euro.comp = null;
    S.euro.idx = 0;
    startObjectives();
    S.worldSeason = season;
    ensureCaptain();
    recordOwned();
    try { buildEuro(); } catch (e) { console.error(e); }
    fillSquad();
    C.invalidate();
    news('club', 'Nová sezóna: hráči sú o rok starší, mladí rastú a veteráni strácajú tempo.');
  }

  // ---------- SNAPSHOT ----------

  function serializePlayer(p) {
    const o = {};
    Object.keys(p).forEach(function (k) {
      const v = p[k];
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' || Array.isArray(v)) o[k] = v;
    });
    return o;
  }

  function getExt() {
    try { recordOwned(); } catch (e) {}
    Object.keys(S.created).forEach(function (id) {
      const p = find(id);
      if (p) S.created[id] = serializePlayer(p);
    });
    return JSON.parse(JSON.stringify(S));
  }

  function mergeInto(target, src) {
    Object.keys(src || {}).forEach(function (k) {
      if (target[k] && typeof target[k] === 'object' && !Array.isArray(target[k]) && src[k] && typeof src[k] === 'object' && !Array.isArray(src[k])) {
        // vnorené objekty: map-y (id -> hodnota) sa preberú celé, štruktúrované sa zlúčia
        if (['scout', 'academy', 'obj', 'euro', 'tactics', 'setp'].indexOf(k) >= 0) mergeInto(target[k], src[k]);
        else target[k] = src[k];
      } else {
        target[k] = src[k];
      }
    });
  }

  function restoreWorld() {
    const s = st();
    if (!s || !Array.isArray(s.players)) return;
    // vytvorení hráči (akadémia)
    Object.keys(S.created).forEach(function (id) {
      const data = S.created[id];
      if (!data || typeof data !== 'object') return;
      const ex = find(id);
      if (ex) {
        Object.keys(data).forEach(function (k) { ex[k] = data[k]; });
      } else {
        s.players.push(Object.assign({}, data));
      }
    });
    captureAll();
    Object.keys(S.owned).forEach(function (id) {
      const p = find(id), t = S.owned[id];
      if (p && Array.isArray(t)) {
        p.ovr = t[0]; p.age = t[1]; p.potential = t[2];
        if (t[3]) p.name = t[3];
        reprice(p);
      }
    });
    worldTo(C.season());
    Object.keys(S.posOv).forEach(function (id) {
      const p = find(id);
      if (p && S.posOv[id]) { p.pos = S.posOv[id].pos; p.alt = S.posOv[id].alt; }
    });
    C.invalidate();
  }

  function setExt(d) {
    S = freshState();
    if (d && typeof d === 'object') mergeInto(S, d);
    if (!S.tactics) S.tactics = freshState().tactics;
    try { restoreWorld(); } catch (e) { console.error('u6 restore', e); }
  }

  function resetExt() {
    const s = st();
    if (s && Array.isArray(s.players)) {
      for (let i = s.players.length - 1; i >= 0; i--) {
        const p = s.players[i];
        if (S.created[pid(p)] || p.u6y !== undefined) s.players.splice(i, 1);
      }
      s.players.forEach(function (p) {
        if (p.u6b) {
          const b = p.u6b;
          p.ovr = b[0]; p.age = b[1]; p.potential = b[2]; p.name = b[3]; p.pos = b[4]; p.alt = b[5];
          reprice(p);
        }
      });
      try { C.invalidate(); } catch (e) {}
    }
    S = freshState();
    picked = null;
  }

  window.FM5.registerExt({
    name: 'u6',
    get: getExt,
    set: setExt,
    reset: resetExt,
    strengthMod: strengthModHook,
    matchMods: matchModsHook,
    setPiece: setPieceHook,
    penaltyTaker: penaltyTakerHook,
    onPlayerMatch: onPlayerMatch,
    onMatchEnd: onMatchEnd,
    onDay: onDay,
    onSeasonEnd: onSeasonEnd,
    beforeRollover: beforeRollover,
    onRollover: onRollover
  });

  // ---------- ŠTÝLY ----------

  function ensureStyle() {
    if (document.getElementById('u6-style')) return;
    const st1 = document.createElement('style');
    st1.id = 'u6-style';
    st1.textContent = `
      #tab-squad.u6-has > h2, #tab-squad.u6-has > label, #tab-squad.u6-has > select, #tab-squad.u6-has > .table-wrap,
      #tab-training.u6-has > select, #tab-training.u6-has > button, #tab-training.u6-has > #training-result,
      #tab-market.u6-has > .table-wrap, #tab-market.u6-has > .notice, #tab-market.u6-has > .u5-market-info { display:none !important; }
      .u6-dim{color:#8b9bb3;font-size:12px;margin:4px 0;} .u6-ok{color:#4ee08a;} .u6-red{color:#ff8a80;}
      .u6-mkf{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:6px 0;} .u6-mkf label{font-size:11px;color:#a5b1c5;display:flex;flex-direction:column;gap:3px;} .u6-mkf label span{display:flex;gap:4px;} .u6-mkf input[type=number]{width:100%;min-width:0;margin:0;padding:6px;} .u6-mkf select{margin:0;padding:6px;} .u6-mkf label.chk{flex-direction:row;align-items:center;}
      .u6-bar{display:flex;gap:6px;margin:6px 0;} .u6-bar input,.u6-bar select{margin:0;} .u6-bar.two>*{flex:1;}
      .u6-chips{display:flex;flex-wrap:wrap;gap:5px;margin:6px 0;}
      button.u6-chip{width:auto;margin:0;padding:6px 10px;font-size:12px;background:#26344a;color:#e6edf3;border:1px solid #35435a;border-radius:16px;font-weight:600;}
      button.u6-chip.on{background:#40d98a;color:#082516;border-color:#40d98a;}
      button.u6-chip i{font-style:normal;background:#ff5a5a;color:#fff;border-radius:9px;padding:0 6px;margin-left:4px;font-size:11px;}
      button.u6-btn{width:auto;margin:5px 5px 0 0;padding:9px 14px;font-size:13px;border-radius:9px;background:#40d98a;color:#082516;border:0;font-weight:700;}
      button.u6-btn.dark{background:#26344a;color:#fff;border:1px solid #35435a;}
      button.u6-mini{width:auto;margin:0;padding:4px 9px;font-size:11px;border-radius:7px;background:#26344a;color:#fff;border:1px solid #3d547a;font-weight:600;}
      .u6-scroll{overflow-x:auto;margin:8px 0;} table.u6-table{border-collapse:collapse;width:100%;font-size:12px;white-space:nowrap;}
      .u6-table th{color:#8b9bb3;font-weight:600;padding:6px 5px;text-align:left;border-bottom:1px solid #35435a;position:sticky;top:0;background:#1b2435;}
      .u6-table td{padding:7px 5px;border-bottom:1px solid #26344a;} .u6-table tbody tr{cursor:pointer;} .u6-table tbody tr:hover{background:#223049;}
      .u6-table td.nm{font-weight:700;max-width:150px;overflow:hidden;text-overflow:ellipsis;} .u6-table td.star{font-size:16px;color:#ffd166;}
      .u6-ovrc{font-weight:800;color:#40d98a;} .u6-pos{display:inline-block;background:#0e1520;border-radius:5px;padding:1px 6px;font-size:11px;font-weight:700;color:#8ef2be;margin-right:3px;}
      .u6-pos.main{background:#40d98a;color:#082516;}
      .u6-tag{padding:1px 6px;border-radius:5px;font-size:11px;font-weight:700;} .u6-tag.ok{background:#173e30;color:#c5ffe0;} .u6-tag.bad{background:#512630;color:#ffe1e5;} .u6-tag.mid{background:#4a3a14;color:#ffe9a8;}
      .u6-form{padding:1px 7px;border-radius:5px;font-size:11px;font-weight:700;} .u6-form.great{background:#1b8f55;color:#fff;} .u6-form.good{background:#2f7d4a;color:#fff;} .u6-form.mid{background:#4a4a55;color:#fff;} .u6-form.bad{background:#8a5a1c;color:#fff;} .u6-form.awful{background:#8a2a2a;color:#fff;}
      #u6-modal{display:none;position:fixed;inset:0;background:rgba(5,9,16,.78);z-index:100001;align-items:flex-start;justify-content:center;padding:10px;overflow:auto;}
      .u6-mbox{background:#141d2d;border:1px solid #35435a;border-radius:14px;width:100%;max-width:560px;margin:auto;}
      .u6-mbody{padding:14px;max-height:92vh;overflow:auto;}
      body.u6-noscroll{overflow:hidden;}
      .u6-ch{display:flex;gap:10px;align-items:flex-start;justify-content:space-between;margin-bottom:8px;} .u6-cname{font-size:19px;font-weight:800;}
      .u6-cap{background:#ffd166;color:#222;border-radius:50%;padding:0 6px;font-size:13px;}
      .u6-circ{display:flex;gap:6px;} .u6-circ div{background:#0e1520;border-radius:10px;padding:6px 10px;text-align:center;min-width:52px;} .u6-circ b{display:block;font-size:20px;color:#40d98a;} .u6-circ .pot b{color:#55b8ff;} .u6-circ small{color:#8b9bb3;font-size:10px;}
      .u6-x{width:34px!important;height:34px;padding:0!important;margin:0!important;background:#26344a!important;color:#fff!important;border:1px solid #35435a!important;border-radius:50%;font-size:14px;flex:none;}
      .u6-sec{background:#1b2435;border:1px solid #26344a;border-radius:11px;padding:10px;margin:9px 0;} .u6-h{font-weight:800;margin-bottom:6px;font-size:13px;}
      .u6-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:6px 0;} .u6-grid>div{background:#0e1520;border-radius:8px;padding:7px;text-align:center;} .u6-grid b{display:block;font-size:15px;} .u6-grid small{color:#8b9bb3;font-size:10px;}
      .u6-bar-row{display:flex;align-items:center;gap:8px;margin:5px 0;font-size:12px;} .u6-bar-row>span{width:140px;flex:none;color:#c8d3e6;} .u6-bar-row b{width:34px;text-align:right;}
      .u6-meter{flex:1;height:8px;background:#0e1520;border-radius:5px;overflow:hidden;} .u6-meter i{display:block;height:100%;background:#40d98a;border-radius:5px;} .u6-meter i.mid{background:#e0a030;} .u6-meter i.bad{background:#e05555;} .u6-meter i.ok{background:#40d98a;}
      .u6-rcs{display:flex;gap:4px;flex-wrap:wrap;} .u6-rc{padding:3px 7px;border-radius:6px;font-size:12px;font-weight:800;color:#fff;} .u6-rc.great{background:#1b8f55;} .u6-rc.good{background:#2f7d4a;} .u6-rc.mid{background:#4a4a55;} .u6-rc.bad{background:#8a3a3a;}
      .u6-lab{display:block;font-size:12px;color:#a5b1c5;margin-top:6px;} .u6-acts{display:flex;flex-wrap:wrap;gap:2px;}
      .u6-chat{background:#0e1520;border-radius:10px;padding:8px;margin:8px 0;max-height:240px;overflow:auto;} .u6-msg{padding:6px 9px;border-radius:9px;margin:5px 0;font-size:13px;}
      .u6-msg.club{background:#2a2f45;} .u6-msg.player{background:#2c3a2a;} .u6-msg.me{background:#1d3a55;text-align:right;} .u6-msg.sys{background:#3a3320;}
      .u6-warn{background:#4a3a14;border:1px solid #8a6a1c;color:#ffe9a8;padding:9px;border-radius:9px;margin:8px 0;font-size:13px;}
      .u6-tgrid{display:grid;grid-template-columns:1fr 1fr;gap:6px;} .u6-tgrid label{font-size:12px;color:#a5b1c5;} .u6-tgrid select{margin:3px 0 0;}
      .u6-selmini{width:auto!important;padding:4px!important;font-size:11px!important;margin:0!important;}
      .u6-mk-info{background:#1a2638;border-radius:8px;padding:8px;font-size:12px;margin:6px 0;}
      .u6-pitch-row{display:flex;justify-content:center;gap:6px;margin:9px 0;}
      .u6-slot{flex:0 0 66px;width:66px;min-height:70px;background:#0f1b29;border:1px solid rgba(155,231,190,.4);border-radius:9px;padding:4px;cursor:pointer;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden;position:relative;}
      .u6-slot.sel{border:2px solid #ffd166;background:#2b2716;} .u6-slot.warn{border-color:#ffb703;} .u6-slot.out{opacity:.65;border-color:#e05555;}
      .u6-st{display:flex;justify-content:space-between;font-size:9px;font-weight:800;} .u6-st .r{color:#8ef2be;} .u6-st .o{color:#38d989;font-size:11px;} .u6-st .o.w{color:#ffd166;}
      .u6-sn{text-align:center;font-size:10px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;} .u6-ss{text-align:center;font-size:8.5px;color:#9fb2c8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;} .u6-ss.w{color:#ffd166;font-weight:700;}
      .u6-sf{height:3px;background:#0a121c;border-radius:2px;margin-top:2px;} .u6-sf i{display:block;height:100%;border-radius:2px;background:#40d98a;} .u6-sf i.mid{background:#e0a030;} .u6-sf i.bad{background:#e05555;}
      .u6-prow{display:flex;align-items:center;gap:6px;background:#192334;border:1px solid #2b3a54;border-radius:8px;padding:5px 8px;margin:4px 0;} .u6-prow.sel{border-color:#ffd166;background:#2c2816;}
      .u6-prow .u6-ovr{font-weight:800;color:#38d989;font-size:12px;width:24px;} .u6-pname{flex:1;min-width:0;font-size:12.5px;font-weight:700;cursor:pointer;} .u6-pname small{display:block;font-weight:400;color:#8b9bb3;font-size:10.5px;} .u6-pname small.u6-sub b.ok{color:#4ee08a;} .u6-pname small.u6-sub b.mid{color:#e0a030;} .u6-pname small.u6-sub b.bad{color:#ff8a80;}
      .u6-fit{font-size:11px;font-weight:700;padding:2px 6px;border-radius:5px;background:#0e1520;} .u6-fit.ok{color:#4ee08a;} .u6-fit.mid{color:#ffd166;} .u6-fit.bad{color:#ff8a80;}
      #u6-icon-btn{display:none;position:fixed;right:14px;bottom:62px;z-index:9998;padding:10px 14px;background:#2a5db0;color:#fff;border:2px solid #fff;border-radius:12px;font-weight:700;font-size:13px;width:auto;margin:0;}
      #u6-panel{display:none;position:fixed;left:8px;right:8px;top:8px;bottom:8px;max-width:640px;margin:auto;background:#0f1722;color:#e6edf3;border:1px solid #2b3a4f;border-radius:14px;z-index:99998;overflow:auto;padding:12px;}
      .u6-phead{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;} .u6-ptabs{display:flex;gap:5px;overflow-x:auto;padding-bottom:6px;} .u6-ptabs .u6-chip{flex:none;}
      .u6-pbody{padding-bottom:20px;} .u6-li{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid #1d2a3d;font-size:13px;cursor:default;} .u6-li.mine{color:#7dffb5;font-weight:700;}
      .u6-card{background:#162133;border:1px solid #2b3a4f;border-radius:10px;padding:10px;margin:8px 0;}
      @media(max-width:520px){.u6-slot{flex:0 0 58px;width:58px;}.u6-bar-row>span{width:110px;}}
    `;
    document.head.appendChild(st1);
  }

  // ---------- NAPOJENIE NA HRU ----------

  const myRenderMarket = window.renderMarket;
  const myBuy = window.buyPlayer;

  function install() {
    ensureStyle();
    registerFormations();
    installDecideWrap();
    // najskôr pôvodné funkcie, potom naše
    window.renderMarket = myRenderMarket;
    window.buyPlayer = myBuy;

    const prevSquad = window.renderSquad;
    if (typeof prevSquad === 'function' && !prevSquad.__u6) {
      const w = function () {
        try { prevSquad.apply(this, arguments); } catch (e) {}
        try { renderSquadU6(); } catch (e) { console.error(e); }
      };
      w.__u6 = true;
      window.renderSquad = w;
    }

    const prevTab = window.showTab;
    if (typeof prevTab === 'function' && !prevTab.__u6) {
      const w2 = function (tab) {
        const r = prevTab.apply(this, arguments);
        try {
          lazyInit();
          if (tab === 'training') renderTrainingU6();
          if (tab === 'team') window.renderTeam();
        } catch (e) { console.error(e); }
        return r;
      };
      w2.__u6 = true;
      window.showTab = w2;
    }

    const prevCal = window.renderCalendar;
    if (typeof prevCal === 'function' && !prevCal.__u6) {
      const w3 = function () {
        try { prevCal.apply(this, arguments); } catch (e) {}
        try {
          const list = document.getElementById('calendar-list');
          const E = S.euro;
          if (list && C.hasState() && E.comp && E.qualified && !E.comp.out && E.idx < E.comp.total) {
            const d = document.createElement('div');
            d.className = 'player';
            d.innerHTML = '<small>Európsky pohár</small><br><b>' + esc(EURO_ROUNDS[E.idx]) + '</b> – po ' + E.comp.after[E.idx] + '. kole ligy (voľný deň)';
            list.appendChild(d);
          }
        } catch (e) {}
      };
      w3.__u6 = true;
      window.renderCalendar = w3;
    }

    window.renderTeam = window.renderTeam;
    drawPanel();
  }

  window.u6Refresh = refreshAll;
  window.u6Debug = { S: function () { return S; }, fitPen: fitPen, np: np, assign: assignRoles, FORM_ROWS: FORM_ROWS, rnd: rnd };

  function boot() {
    install();
    setInterval(function () { try { drawPanel(); } catch (e) {} }, 2500);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
