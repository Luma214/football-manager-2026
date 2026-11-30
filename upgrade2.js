/* FOOTBALL MANAGER 2026/27 – UPDATE 2 (upgrade2.js) – verzia pre Update 5
   - Opravy: okno updatu 5 sa už neskrýva, ponuky chodia každé kolo, save slot obsahuje aj ligu/zmluvy/pohár, ponuky rešpektujú prestupové okno

   - Jasný stav načítania databázy + ukážkový tím pri výpadku
   - Rýchly výber klubu a formácie + stručná nápoveda na striedanie a lavičku
   - Spätná väzba pri akciách (výmena, tréning, savy, prestupy) + mobilná čitateľnosť
   - Prihlásenie/registrácia, 3 savy, ALT pozície, POT, AST, AVG, Predaj/Hosťovanie, Správy
*/
(function () {
  'use strict';

  const USERS_KEY = 'fm26_u2_users_v1';
  const SAVES_KEY = 'fm26_u2_saves_v1';
  const PATCH_FIELDS = ['club', 'goals', 'assists', 'apps', 'ratingSum', 'avgRating', 'transferStatus', 'loanedTo', 'loanedFrom', 'form'];

  let currentUser = null;
  let activeView = null;
  let lastActionFeedback = '';
  let dbStatusText = 'Kontrolujem databázu (zvyčajne do 2–5 s)...';
  let dbFailed = false;

  function esc(v) {
    return String(v ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function setFeedback(msg) {
    lastActionFeedback = String(msg || '');
    const bar = document.getElementById('u2-feedback-bar');
    if (bar && lastActionFeedback) {
      bar.textContent = lastActionFeedback;
      bar.style.display = 'block';
    }
  }

  function normKey(username) {
    return String(username || '').trim().toLowerCase();
  }

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed ?? fallback;
    } catch (e) {
      return fallback;
    }
  }

  function saveJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch (e) {
      return false;
    }
  }

  function getUsersMap() {
    const m = loadJson(USERS_KEY, {});
    return m && typeof m === 'object' ? m : {};
  }

  function setUsersMap(m) {
    return saveJson(USERS_KEY, m);
  }

  function getSavesMap() {
    const m = loadJson(SAVES_KEY, {});
    return m && typeof m === 'object' ? m : {};
  }

  function setSavesMap(m) {
    return saveJson(SAVES_KEY, m);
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
    return map[k] || k;
  }

  const ALT_POS_MAP = {
    'GK': [],
    'CB': ['CDM', 'LB', 'RB'],
    'LB': ['LM', 'LW', 'CB'],
    'RB': ['RM', 'RW', 'CB'],
    'CDM': ['CM', 'CB'],
    'CM': ['CDM', 'CAM', 'LM', 'RM'],
    'CAM': ['CM', 'LW', 'RW', 'ST'],
    'LM': ['LW', 'CM', 'LB'],
    'RM': ['RW', 'CM', 'RB'],
    'LW': ['ST', 'RW', 'CAM', 'LM'],
    'RW': ['ST', 'LW', 'CAM', 'RM'],
    'ST': ['LW', 'RW', 'CAM']
  };

  function calcPotential(p) {
    const ovr = Math.max(45, Math.min(99, Number(p.ovr) || 65));
    const age = Math.max(15, Math.min(45, Number(p.age) || 24));
    let gain = 0;
    if (age <= 18) gain = ovr < 75 ? 12 : ovr < 84 ? 8 : 5;
    else if (age <= 21) gain = ovr < 76 ? 9 : ovr < 85 ? 6 : 4;
    else if (age <= 24) gain = ovr < 78 ? 6 : ovr < 86 ? 4 : 2;
    else if (age <= 27) gain = ovr < 82 ? 3 : 1;
    else if (age <= 30) gain = 1;
    else gain = 0;

    const seed = String(p.id || p.name || '0')
      .split('')
      .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const jitter = (seed % 3) - 1;
    return Math.min(99, Math.max(ovr, ovr + gain + jitter));
  }

  function hydratePlayer(p) {
    if (!p || typeof p !== 'object') return p;
    if (p._h) return p;
    p._h = 1;

    if (!p.origClub) p.origClub = p.club;

    const main = normPos(p.pos || 'CM');
    p.pos = main;

    const existingAlt = String(p.alt || '')
      .split(/[,;/|]+/)
      .map(normPos)
      .filter(x => x && x !== main);

    const suggested = (ALT_POS_MAP[main] || []).filter(x => x !== main);
    if (!existingAlt.length && suggested.length) {
      const seed = String(p.id || p.name || '0')
        .split('')
        .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
      const count = Math.min(suggested.length, (seed % 2) + 2);
      const picked = [];
      for (let i = 0; i < count; i++) {
        picked.push(suggested[(seed + i) % suggested.length]);
      }
      p.alt = picked.join(', ');
    } else if (existingAlt.length) {
      p.alt = existingAlt.join(', ');
    }

    const pot = Number(p.potential);
    if (!Number.isFinite(pot) || pot < (Number(p.ovr) || 0)) {
      p.potential = calcPotential(p);
    }

    if (!Number.isFinite(Number(p.assists))) p.assists = 0;
    if (!Number.isFinite(Number(p.goals))) p.goals = 0;
    if (!Number.isFinite(Number(p.apps))) p.apps = 0;
    if (!Number.isFinite(Number(p.ratingSum))) p.ratingSum = 0;
    if (!Number.isFinite(Number(p.avgRating))) {
      p.avgRating = p.apps > 0 ? Number((p.ratingSum / p.apps).toFixed(2)) : 6.7;
    }
    if (!p.transferStatus) p.transferStatus = 'none';
    return p;
  }

  function createDemoPlayers() {
    const sample = [
      ['d1', 'Matej Kováč', 'GK', 25, 76],
      ['d2', 'Lukáš Horváth', 'CB', 23, 75],
      ['d3', 'Tomáš Šimko', 'CB', 27, 77],
      ['d4', 'Filip Baláž', 'LB', 21, 74],
      ['d5', 'Martin Kráľ', 'RB', 24, 76],
      ['d6', 'Jakub Novotný', 'CDM', 22, 75],
      ['d7', 'Samuel Tóth', 'CM', 25, 78],
      ['d8', 'Patrik Varga', 'CAM', 20, 76],
      ['d9', 'Dominik Urban', 'LW', 21, 77],
      ['d10', 'Michal Hruška', 'RW', 23, 76],
      ['d11', 'Adam Kováčik', 'ST', 24, 79],
      ['d12', 'Róbert Polák', 'GK', 29, 71],
      ['d13', 'Peter Gašpar', 'CB', 19, 72],
      ['d14', 'Ondrej Bielik', 'CM', 20, 73],
      ['d15', 'Marek Štefánik', 'LW', 26, 74],
      ['d16', 'Erik Malík', 'ST', 18, 71],
      ['d17', 'Dávid Cibula', 'RB', 28, 72],
      ['d18', 'Juraj Farkaš', 'CDM', 26, 73]
    ];
    const club = (typeof state !== 'undefined' && state && state.club) ? state.club : 'Ukážkový klub';
    return sample.map(([id, name, pos, age, ovr]) => hydratePlayer({
      id,
      name,
      pos,
      age,
      ovr,
      club,
      price: 2500000
    }));
  }

  function ensureDemoFallbackIfEmpty() {
    if (typeof state === 'undefined' || !state) return;
    if (!Array.isArray(state.players) || state.players.length === 0) {
      if (!state.club) state.club = 'Ukážkový klub';
      if (!state.formation) state.formation = '4-3-3';
      state.players = createDemoPlayers();
      state.lineup = state.players.slice(0, 11).map(p => p.id);
      state.squadOrder = state.players.slice(11).map(p => p.id);
      dbStatusText = 'Databáza sa nepodarila pripojiť — načítaný ukážkový tím pre okamžité hranie.';
    }
  }

  function hydrateState() {
    if (typeof state === 'undefined' || !state) return;
    ensureDemoFallbackIfEmpty();
    if (Array.isArray(state.players)) state.players.forEach(hydratePlayer);
    if (!Array.isArray(state.inboxOffers)) state.inboxOffers = [];
    if (!Number.isFinite(Number(state.lastOfferRound))) state.lastOfferRound = -1;
  }

  function startDemoCareer() {
    if (typeof state !== 'undefined' && state) return;
    state = {
      coach: 'Ukážkový tréner',
      league: 'Premier League',
      club: 'Ukážkový klub',
      budget: 5000000,
      players: [],
      formation: '4-3-3',
      lineup: [],
      trainingCount: 0
    };
    state.players = createDemoPlayers();

    const byId = id => document.getElementById(id);
    ['loading', 'setup'].forEach(id => { const el = byId(id); if (el) el.classList.add('hidden'); });
    const game = byId('game');
    if (game) game.classList.remove('hidden');

    const fsel = byId('formation');
    if (fsel && typeof FORMATIONS !== 'undefined') {
      fsel.innerHTML = Object.keys(FORMATIONS).map(f => '<option value="' + f + '">' + f + '</option>').join('');
    }

    if (typeof window.resetLineup === 'function') window.resetLineup();
    if (typeof window.renderAll === 'function') {
      try { window.renderAll(); } catch (e) {}
    }
    if (typeof window.showTab === 'function') {
      try { window.showTab('team'); } catch (e) {}
    }
    setFeedback('Databáza nie je dostupná, hráš s ukážkovým tímom.');
  }

  function updateDbLabel() {
    const el = document.querySelector('.u2-auth-db');
    if (el) el.textContent = dbStatusText;
  }

  function startDbWatch() {
    let tries = 0;
    const timer = setInterval(() => {
      tries++;
      const dbOk = typeof database !== 'undefined' && Array.isArray(database) && database.length > 0;
      const st = document.getElementById('status');
      const failed = !!(st && /Chyba načítania/i.test(st.textContent || ''));

      if (dbOk) {
        dbStatusText = 'Databáza je pripravená (' + database.length + ' hráčov).';
        updateDbLabel();
        clearInterval(timer);
      } else if (failed) {
        dbFailed = true;
        dbStatusText = 'Databáza sa nepodarila pripojiť — po prihlásení sa načíta ukážkový tím.';
        updateDbLabel();
        clearInterval(timer);
        if (currentUser) startDemoCareer();
      } else if (tries > 120) {
        clearInterval(timer);
      }
    }, 500);
  }

  function afterLogin(msg) {
    hydrateState();
    if (dbFailed && (typeof state === 'undefined' || !state)) startDemoCareer();
    setFeedback(msg);
    if (typeof window.renderAll === 'function' && typeof state !== 'undefined' && state) {
      try { window.renderAll(); } catch (e) {}
    }
  }

  function getBudget() {
    if (typeof state === 'undefined' || !state) return 0;
    const keys = ['budget', 'money', 'transferBudget', 'clubBudget', 'balance', 'funds'];
    for (const k of keys) {
      if (state[k] !== undefined && state[k] !== null && Number.isFinite(Number(state[k]))) {
        return Number(state[k]);
      }
    }
    return 0;
  }

  function setBudget(amount) {
    if (typeof state === 'undefined' || !state) return;
    const val = Math.max(0, Number(amount) || 0);
    const keys = ['budget', 'money', 'transferBudget', 'clubBudget', 'balance', 'funds'];
    let hit = false;
    keys.forEach(k => {
      if (state[k] !== undefined && state[k] !== null && Number.isFinite(Number(state[k]))) {
        state[k] = val;
        hit = true;
      }
    });
    if (!hit) state.budget = val;

    const hudBudget = document.getElementById('hud-budget');
    if (hudBudget) {
      hudBudget.textContent = formatMoney(val);
    }
  }

  function formatMoney(v) {
    const n = Number(v) || 0;
    if (typeof window.money === 'function') {
      try { return window.money(n); } catch (e) {}
    }
    if (Math.abs(n) >= 1000000) return (n / 1000000).toFixed(1) + 'M €';
    if (Math.abs(n) >= 1000) return Math.round(n / 1000) + 'k €';
    return n + ' €';
  }

  function getMyPlayers() {
    hydrateState();
    if (typeof state === 'undefined' || !state || !Array.isArray(state.players)) return [];
    return state.players.filter(p => p.club === state.club);
  }

  function removeFromSquad(playerId) {
    if (typeof state === 'undefined' || !state) return;
    const sid = String(playerId);
    const removed = state.players.find(p => String(p.id) === sid);

    if (Array.isArray(state.squadOrder)) {
      state.squadOrder = state.squadOrder.filter(id => String(id) !== sid);
    }
    if (Array.isArray(state.lineup)) {
      const i = state.lineup.findIndex(id => String(id) === sid);
      if (i >= 0) {
        const used = new Set(state.lineup.map(String));
        const cands = getMyPlayers()
          .filter(p => String(p.id) !== sid && !used.has(String(p.id)))
          .sort((a, b) => {
            const sa = removed && a.pos === removed.pos ? 1 : 0;
            const sb = removed && b.pos === removed.pos ? 1 : 0;
            return (sb - sa) || ((Number(b.ovr) || 0) - (Number(a.ovr) || 0));
          });
        state.lineup[i] = cands.length ? cands[0].id : null;
      }
    }
  }

  function isChanged(p) {
    return p.club !== p.origClub ||
      (Number(p.apps) || 0) > 0 ||
      (Number(p.goals) || 0) > 0 ||
      (Number(p.assists) || 0) > 0 ||
      (p.transferStatus && p.transferStatus !== 'none') ||
      (p.form !== undefined && p.form !== 75);
  }

  function resetPlayer(p) {
    if (p.origClub) p.club = p.origClub;
    p.transferStatus = 'none';
    delete p.loanedTo;
    delete p.loanedFrom;
    p.goals = 0;
    p.assists = 0;
    p.apps = 0;
    p.ratingSum = 0;
    p.avgRating = 6.7;
    p.form = 75;
  }

  function buildSaveSnapshot() {
    if (typeof state === 'undefined' || !state) return null;
    hydrateState();
    const all = Array.isArray(state.players) ? state.players : [];
    const full = all.length <= 500;
    let saved;
    if (full) {
      saved = all.map(p => ({ ...p }));
    } else {
      saved = all.filter(isChanged).map(p => {
        const o = { id: p.id };
        PATCH_FIELDS.forEach(k => { if (p[k] !== undefined) o[k] = p[k]; });
        return o;
      });
    }
    return {
      savedAt: new Date().toLocaleString('sk-SK'),
      club: state.club || 'Klub',
      coach: state.coach || '',
      league: state.league || '',
      budget: getBudget(),
      formation: state.formation || '4-3-3',
      lineup: Array.isArray(state.lineup) ? state.lineup.slice() : [],
      squadOrder: Array.isArray(state.squadOrder) ? state.squadOrder.slice() : [],
      inboxOffers: Array.isArray(state.inboxOffers) ? state.inboxOffers.map(o => ({ ...o })) : [],
      lastOfferRound: Number.isFinite(Number(state.lastOfferRound)) ? Number(state.lastOfferRound) : -1,
      round: currentRound(),
      u5: (window.FM5 && typeof window.FM5.getSnapshot === 'function') ? window.FM5.getSnapshot() : null,
      full,
      players: saved
    };
  }

  function applySaveSnapshot(snap) {
    if (!snap || typeof state === 'undefined' || !state) return false;
    hydrateState();
    if (snap.club) state.club = snap.club;
    if (snap.coach !== undefined) state.coach = snap.coach;
    if (snap.league) state.league = snap.league;
    if (snap.formation) state.formation = snap.formation;
    if (Array.isArray(snap.lineup)) state.lineup = snap.lineup.slice();
    if (Array.isArray(snap.squadOrder)) state.squadOrder = snap.squadOrder.slice();
    if (Array.isArray(snap.inboxOffers)) state.inboxOffers = snap.inboxOffers.map(o => ({ ...o }));
    if (snap.lastOfferRound !== undefined) state.lastOfferRound = Number(snap.lastOfferRound);
    if (snap.round !== undefined) state.round = Number(snap.round) || 0;

    if (Array.isArray(snap.players)) {
      if (snap.full) {
        state.players = snap.players.map(p => hydratePlayer({ ...p }));
      } else {
        const byId = new Map(state.players.map(p => [String(p.id), p]));
        state.players.forEach(resetPlayer);
        snap.players.forEach(o => {
          const p = byId.get(String(o.id));
          if (!p) return;
          PATCH_FIELDS.forEach(k => { if (o[k] !== undefined) p[k] = o[k]; });
        });
      }
    }

    setBudget(snap.budget ?? getBudget());

    // postup ligy, zmluvy, pohár a história z Updatu 5 (staré savy bez týchto dát začnú ligu odznova)
    try {
      if (window.FM5 && typeof window.FM5.applySnapshot === 'function') window.FM5.applySnapshot(snap.u5 || null);
    } catch (e) {}

    const fsel = document.getElementById('formation');
    if (fsel && state.formation) fsel.value = state.formation;

    if (typeof window.renderAll === 'function') {
      try { window.renderAll(); } catch (e) {}
    } else {
      if (typeof window.renderTeam === 'function') try { window.renderTeam(); } catch (e) {}
      if (typeof window.renderSquad === 'function') try { window.renderSquad(); } catch (e) {}
    }
    return true;
  }

  window.u2SaveSlot = function (slotIdx) {
    if (!currentUser || !(slotIdx >= 0 && slotIdx <= 2)) return;
    const savesMap = getSavesMap();
    const userKey = normKey(currentUser);
    if (!savesMap[userKey]) savesMap[userKey] = [null, null, null, null];
    const snap = buildSaveSnapshot();
    if (!snap) {
      setFeedback('Najprv začni kariéru, potom ju môžeš uložiť.');
      return;
    }
    savesMap[userKey][slotIdx] = snap;
    if (setSavesMap(savesMap)) {
      setFeedback('Kariéra uložená do slotu Save ' + (slotIdx + 1) + '.');
    } else {
      setFeedback('Uloženie zlyhalo: v prehliadači nie je dosť miesta. Vymaž iný slot.');
    }
    renderPanelContent();
  };

  window.u2LoadSlot = function (slotIdx) {
    if (!currentUser) return;
    const savesMap = getSavesMap();
    const userKey = normKey(currentUser);
    const snap = savesMap[userKey] && savesMap[userKey][slotIdx];
    if (!snap) return;
    if (typeof state === 'undefined' || !state) {
      setFeedback('Najprv začni kariéru, potom môžeš načítať save.');
      return;
    }
    applySaveSnapshot(snap);
    setFeedback('Načítaný slot Save ' + (slotIdx + 1) + ' (' + (snap.club || 'Klub') + ').');
    window.u2ClosePanel();
  };

  // Automatický save (4. slot účtu) – zapisuje ho Update 5 po každom kole
  window.u2AutoSave = function () {
    if (!currentUser) return false;
    const snap = buildSaveSnapshot();
    if (!snap) return false;
    const savesMap = getSavesMap();
    const userKey = normKey(currentUser);
    if (!Array.isArray(savesMap[userKey])) savesMap[userKey] = [null, null, null, null];
    while (savesMap[userKey].length < 4) savesMap[userKey].push(null);
    savesMap[userKey][3] = snap;
    return setSavesMap(savesMap);
  };

  function getAutoSnap() {
    if (!currentUser) return null;
    const arr = getSavesMap()[normKey(currentUser)];
    return Array.isArray(arr) && arr[3] ? arr[3] : null;
  }

  // Pokračovať v poslednej hre: vytvorí kariéru za uložený klub a načíta automatický save
  window.u2ContinueAuto = function () {
    const snap = getAutoSnap();
    if (!snap) { setFeedback('Automatický save nebol nájdený.'); return; }
    if (typeof state !== 'undefined' && state) {
      applySaveSnapshot(snap);
      setFeedback('Načítaný automatický save (' + (snap.club || 'Klub') + ').');
      window.u2ClosePanel();
      return;
    }
    const byId = id => document.getElementById(id);
    const parts = String(snap.coach || 'Tréner').trim().split(/\s+/);
    if (byId('coach')) byId('coach').value = parts[0] || 'Tréner';
    if (byId('surname')) byId('surname').value = parts.slice(1).join(' ') || 'Manažér';
    const lg = byId('league');
    if (lg) {
      lg.value = snap.league;
      if (typeof window.updateClubs === 'function') { try { window.updateClubs(); } catch (e) {} }
    }
    const cl = byId('club');
    if (cl) cl.value = snap.club;
    if (typeof window.startCareer === 'function') window.startCareer();
    if (typeof state === 'undefined' || !state) {
      setFeedback('Kariéru sa nepodarilo spustiť – klub z uloženej hry nie je v databáze.');
      return;
    }
    applySaveSnapshot(snap);
    setFeedback('Načítaný automatický save (' + (snap.club || 'Klub') + ').');
  };

  function refreshContinueButton() {
    const setup = document.getElementById('setup');
    let btn = document.getElementById('u2-continue-btn');
    const snap = getAutoSnap();
    const visible = setup && !setup.classList.contains('hidden') && snap && (typeof state === 'undefined' || !state);
    if (!visible) {
      if (btn) btn.style.display = 'none';
      return;
    }
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'u2-continue-btn';
      btn.type = 'button';
      btn.style.cssText = 'width:100%;padding:12px;margin:8px 0;background:#2a5db0;color:#fff;font-weight:800;font-size:15px;border:none;border-radius:10px;cursor:pointer;';
      btn.addEventListener('click', () => window.u2ContinueAuto());
      setup.insertBefore(btn, setup.firstChild);
    }
    btn.textContent = '▶ Pokračovať v poslednej hre: ' + (snap.club || 'Klub') + ' (' + (snap.savedAt || '') + ')';
    btn.style.display = 'block';
  }
  setInterval(refreshContinueButton, 1200);

  window.u2DeleteSlot = function (slotIdx) {
    if (!currentUser) return;
    const savesMap = getSavesMap();
    const userKey = normKey(currentUser);
    if (!savesMap[userKey]) return;
    savesMap[userKey][slotIdx] = null;
    setSavesMap(savesMap);
    setFeedback('Slot Save ' + (slotIdx + 1) + ' bol vymazaný.');
    renderPanelContent();
  };

  function makeOffer(pick, round) {
    const exists = state.inboxOffers.some(o => String(o.playerId) === String(pick.id) && o.status === 'pending');
    if (exists) return false;

    const clubs = ['Real Madrid', 'Atlético Madrid', 'Arsenal', 'Borussia Dortmund', 'Inter', 'Milan', 'Napoli', 'Aston Villa', 'Leverkusen', 'Marseille']
      .filter(c => c !== state.club);
    const club = clubs[Math.floor(Math.random() * clubs.length)] || 'FC Porto';
    const basePrice = Number(pick.price) || (typeof window.estimateValue === 'function' ? window.estimateValue(pick) : 5000000);

    const offer = {
      id: 'off_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      playerId: pick.id,
      playerName: pick.name,
      pos: pick.pos,
      ovr: pick.ovr,
      club,
      status: 'pending',
      round: Number(round) || 0
    };

    if (pick.transferStatus === 'loan') {
      offer.type = 'loan';
      offer.amount = Math.max(100000, Math.round((basePrice * 0.12) / 50000) * 50000);
    } else {
      offer.type = 'transfer';
      offer.amount = Math.max(200000, Math.round((basePrice * (0.85 + Math.random() * 0.35)) / 100000) * 100000);
    }

    state.inboxOffers.unshift(offer);
    return true;
  }

  function currentRound() {
    if (typeof state === 'undefined' || !state) return 0;
    return Number(state.round ?? state.matchday ?? state.week ?? 0) || 0;
  }

  function windowOpenNow() {
    try {
      if (window.FM5 && typeof window.FM5.windowOpen === 'function') return !!window.FM5.windowOpen();
    } catch (e) {}
    return true;
  }

  // Staré ponuky po 3 kolách vypršia
  function expireOffers(round) {
    if (!Array.isArray(state.inboxOffers)) return;
    state.inboxOffers.forEach(o => {
      if (o.status === 'pending' && Number.isFinite(Number(o.round)) && round - Number(o.round) > 3) {
        o.status = 'expired';
      }
    });
    if (state.inboxOffers.length > 40) state.inboxOffers.length = 40;
  }

  function generateOffersIfNeeded(forcePlayer) {
    hydrateState();
    if (typeof state === 'undefined' || !state) return;
    const round = currentRound();

    if (forcePlayer) {
      if (windowOpenNow() && (forcePlayer.transferStatus === 'listed' || forcePlayer.transferStatus === 'loan')) {
        makeOffer(forcePlayer, round);
      }
      return;
    }

    expireOffers(round);
    if (Number(state.lastOfferRound) === round) return;
    state.lastOfferRound = round;
    if (!windowOpenNow()) return;

    const eligible = getMyPlayers().filter(p => p.transferStatus === 'listed' || p.transferStatus === 'loan');
    if (!eligible.length) return;

    // každé kolo je šanca na novú ponuku (nie viac ako 1 naraz)
    if (Math.random() < 0.55) {
      const pick = eligible[Math.floor(Math.random() * eligible.length)];
      makeOffer(pick, round);
    }
  }

  window.u2GenerateOffers = function () {
    try { generateOffersIfNeeded(); } catch (e) {}
    if (activeView === 'inbox') renderPanelContent();
  };

  window.u2CurrentUser = function () { return currentUser; };

  window.u2SetStatus = function (playerId, status) {
    hydrateState();
    if (typeof state === 'undefined' || !state) return;
    const p = state.players.find(x => String(x.id) === String(playerId));
    if (!p) return;
    p.transferStatus = status;
    if (status === 'listed' || status === 'loan') {
      generateOffersIfNeeded(p);
    }
    const label = status === 'listed' ? 'prestupovú listinu' : status === 'loan' ? 'hosťovanie' : 'základný káder';
    setFeedback('Hráč ' + p.name + ' presunutý na: ' + label + '.');
    renderPanelContent();
  };

  window.u2DecideOffer = function (offerId, accept) {
    hydrateState();
    if (typeof state === 'undefined' || !state) return;
    const offer = state.inboxOffers.find(o => o.id === offerId);
    if (!offer || offer.status !== 'pending') return;

    const player = state.players.find(x => String(x.id) === String(offer.playerId));

    if (accept && !windowOpenNow()) {
      setFeedback('Prestupové okno je zatvorené – ponuku môžeš prijať, až keď sa otvorí (leto / január).');
      renderPanelContent();
      return;
    }
    if (accept && player && String(player.club) !== String(state.club)) {
      offer.status = 'expired';
      setFeedback('Hráč ' + offer.playerName + ' už nie je v tvojom klube – ponuka vypršala.');
      renderPanelContent();
      return;
    }

    if (accept) {
      offer.status = 'accepted';
      setBudget(getBudget() + (Number(offer.amount) || 0));

      if (offer.type === 'transfer') {
        if (player) {
          player.club = offer.club;
          player.transferStatus = 'none';
        }
        removeFromSquad(offer.playerId);
        setFeedback('Ponuka prijatá: ' + offer.playerName + ' prestúpil do ' + offer.club + '.');
      } else if (offer.type === 'loan') {
        if (player) {
          player.loanedFrom = player.club;
          player.loanedTo = offer.club;
          player.club = offer.club;
          player.transferStatus = 'loaned_out';
        }
        removeFromSquad(offer.playerId);
        setFeedback('Ponuka prijatá: ' + offer.playerName + ' odchádza na hosťovanie do ' + offer.club + '.');
      }

      if (typeof window.renderAll === 'function') {
        try { window.renderAll(); } catch (e) {}
      }
    } else {
      offer.status = 'rejected';
      if (player && player.transferStatus !== 'none') player.transferStatus = 'none';
      setFeedback('Ponuka klubu ' + offer.club + ' na hráča ' + offer.playerName + ' bola zamietnutá.');
    }

    renderPanelContent();
  };

  function setBaseGameHidden(hidden) {
    const panel = document.getElementById('u2-panel');
    const topBar = document.getElementById('u2-topbar');
    const fbBar = document.getElementById('u2-feedback-bar');
    document.body.querySelectorAll(':scope > *').forEach(el => {
      if (
        el === panel ||
        el === topBar ||
        el === fbBar ||
        el.id === 'u2-auth-overlay' ||
        (el.id && el.id.indexOf('u5-') === 0) ||
        (el.id && el.id.indexOf('u6-') === 0) ||
        (el.id && el.id.indexOf('u7-') === 0) ||
        (el.id && el.id.indexOf('u8-') === 0) ||
        el.tagName === 'SCRIPT' ||
        el.tagName === 'STYLE'
      ) {
        return;
      }
      if (hidden) {
        if (el.dataset.u2OrigDisp === undefined) {
          el.dataset.u2OrigDisp = el.style.display || '';
        }
        el.style.display = 'none';
      } else if (el.dataset.u2OrigDisp !== undefined) {
        el.style.display = el.dataset.u2OrigDisp;
        delete el.dataset.u2OrigDisp;
      }
    });
  }

  window.u2ClosePanel = function () {
    activeView = null;
    const panel = document.getElementById('u2-panel');
    if (panel) {
      panel.style.display = 'none';
      panel.innerHTML = '';
    }
    setBaseGameHidden(false);
    document.querySelectorAll('.u2-top-btn').forEach(b => b.classList.remove('active'));
    if (typeof window.renderAll === 'function' && typeof state !== 'undefined' && state) {
      try { window.renderAll(); } catch (e) {}
    }
  };

  window.u2OpenView = function (viewName) {
    if (!currentUser) {
      showAuthOverlay();
      return;
    }
    if (activeView === viewName) {
      window.u2ClosePanel();
      return;
    }
    activeView = viewName;
    if (viewName === 'inbox') generateOffersIfNeeded();

    document.querySelectorAll('.u2-top-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.view === viewName);
    });

    setBaseGameHidden(true);
    const panel = document.getElementById('u2-panel');
    if (panel) panel.style.display = 'block';
    renderPanelContent();
  };

  window.u2Logout = function () {
    currentUser = null;
    window.u2ClosePanel();
    showAuthOverlay();
  };

  function renderPanelContent() {
    const panel = document.getElementById('u2-panel');
    if (!panel || !activeView) return;

    const backHeader =
      '<div class="u2-panel-top">' +
        '<button type="button" class="u2-back-btn" onclick="u2ClosePanel()">← Späť do hry</button>' +
        '<span class="u2-budget-pill">Rozpočet: ' + esc(formatMoney(getBudget())) + '</span>' +
      '</div>';

    if (activeView === 'sale') {
      const mine = getMyPlayers().sort((a, b) => (Number(b.ovr) || 0) - (Number(a.ovr) || 0));
      panel.innerHTML =
        '<div class="u2-box">' +
          backHeader +
          '<h3>🏷️ Predaj, listina a hosťovanie</h3>' +
          '<p class="u2-hint">Tip: Klikni na Prestup alebo Hosťovanie. Ak príde ponuka, nájdeš ju v Správach.</p>' +
          mine.map(p => {
            const st = p.transferStatus || 'none';
            const statusText =
              st === 'listed' ? 'Na prestupovej listine' :
              st === 'loan' ? 'Ponúknutý na hosťovanie' :
              st === 'loaned_out' ? 'Na hosťovaní v ' + esc(p.loanedTo || 'klube') :
              'V kádri';

            return (
              '<div class="u2-item">' +
                '<div class="u2-item-main">' +
                  '<b>' + esc(p.name) + '</b> ' +
                  '<span class="u2-chip">' + esc(p.pos) + (p.alt ? ' / ' + esc(p.alt) : '') + '</span> ' +
                  '<span class="u2-pot">OVR ' + esc(p.ovr) + ' • POT ' + esc(p.potential) + '</span>' +
                  '<div class="u2-sub">' + statusText + (p.age ? ' • ' + esc(p.age) + ' r.' : '') + ' • Odhad ' + esc(formatMoney(p.price)) + '</div>' +
                '</div>' +
                '<div class="u2-item-btns">' +
                  '<button type="button" class="u2-act' + (st === 'listed' ? ' on' : '') + '" onclick="u2SetStatus(\'' + esc(p.id) + '\',\'listed\')">Prestup</button>' +
                  '<button type="button" class="u2-act' + (st === 'loan' ? ' on' : '') + '" onclick="u2SetStatus(\'' + esc(p.id) + '\',\'loan\')">Hosťovanie</button>' +
                  '<button type="button" class="u2-act ghost" onclick="u2SetStatus(\'' + esc(p.id) + '\',\'none\')">Zrušiť</button>' +
                '</div>' +
              '</div>'
            );
          }).join('') +
        '</div>';
    } else if (activeView === 'inbox') {
      const offers = (typeof state !== 'undefined' && state && Array.isArray(state.inboxOffers)) ? state.inboxOffers : [];
      panel.innerHTML =
        '<div class="u2-box">' +
          backHeader +
          '<h3>✉️ Správy a ponuky</h3>' +
          (offers.length
            ? offers.map(o => {
                const typeText = o.type === 'loan' ? 'Ponuka na hosťovanie' : 'Ponuka na prestup';
                const stBadge =
                  o.status === 'accepted' ? '<span class="st-ok">Odsúhlasené</span>' :
                  o.status === 'rejected' ? '<span class="st-no">Neodsúhlasené</span>' :
                  '<span class="st-wait">Čaká na rozhodnutie</span>';

                return (
                  '<div class="u2-item">' +
                    '<div class="u2-item-main">' +
                      '<b>' + esc(o.club) + '</b> → <b>' + esc(o.playerName) + '</b> <span class="u2-chip">' + esc(o.pos) + ' • OVR ' + esc(o.ovr) + '</span>' +
                      '<div class="u2-sub">' + typeText + ': <b>' + esc(formatMoney(o.amount)) + '</b> • ' + stBadge + '</div>' +
                    '</div>' +
                    '<div class="u2-item-btns">' +
                      (o.status === 'pending'
                        ? '<button type="button" class="u2-act ok" onclick="u2DecideOffer(\'' + esc(o.id) + '\',true)">Odsúhlasiť</button>' +
                          '<button type="button" class="u2-act no" onclick="u2DecideOffer(\'' + esc(o.id) + '\',false)">Neodsúhlasiť</button>'
                        : '') +
                    '</div>' +
                  '</div>'
                );
              }).join('')
            : '<p class="u2-hint">Zatiaľ nemáš žiadne ponuky. Zarad hráča na prestup alebo hosťovanie v sekcii Predaj.</p>') +
        '</div>';
    } else if (activeView === 'saves') {
      const savesMap = getSavesMap();
      const slots = savesMap[normKey(currentUser)] || [null, null, null];
      panel.innerHTML =
        '<div class="u2-box">' +
          backHeader +
          '<h3>💾 Savy účtu: ' + esc(currentUser) + '</h3>' +
          '<p class="u2-hint">3 sloty na ukladanie, načítanie alebo vymazanie kariéry.</p>' +
          [0, 1, 2].map(idx => {
            const s = slots[idx];
            return (
              '<div class="u2-item">' +
                '<div class="u2-item-main">' +
                  '<b>Save ' + (idx + 1) + '</b> ' +
                  (s
                    ? '<span class="u2-pot">' + esc(s.club) + '</span>' +
                      '<div class="u2-sub">Uložené: ' + esc(s.savedAt) + ' • Rozpočet: ' + esc(formatMoney(s.budget)) + '</div>'
                    : '<div class="u2-sub">Prázdny slot</div>') +
                '</div>' +
                '<div class="u2-item-btns">' +
                  '<button type="button" class="u2-act ok" onclick="u2SaveSlot(' + idx + ')">Uložiť</button>' +
                  (s ? '<button type="button" class="u2-act on" onclick="u2LoadSlot(' + idx + ')">Načítať</button>' : '') +
                  (s ? '<button type="button" class="u2-act no" onclick="u2DeleteSlot(' + idx + ')">Vymazať</button>' : '') +
                '</div>' +
              '</div>'
            );
          }).join('') +
          (slots[3]
            ? '<div class="u2-item"><div class="u2-item-main"><b>Auto save</b> <span class="u2-pot">' + esc(slots[3].club) + '</span>' +
                '<div class="u2-sub">Uložené: ' + esc(slots[3].savedAt) + ' • Rozpočet: ' + esc(formatMoney(slots[3].budget)) + ' (ukladá sa po každom kole)</div></div>' +
                '<div class="u2-item-btns"><button type="button" class="u2-act on" onclick="u2LoadSlot(3)">Načítať</button></div></div>'
            : '') +
        '</div>';
    }
  }

  function showAuthOverlay() {
    ensureDemoFallbackIfEmpty();
    let overlay = document.getElementById('u2-auth-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'u2-auth-overlay';
      document.body.appendChild(overlay);
    }

    overlay.style.display = 'flex';
    overlay.innerHTML =
      '<div class="u2-auth-card">' +
        '<h2>Football Manager 2026/27</h2>' +
        '<p class="u2-auth-db">' + esc(dbStatusText) + '</p>' +
        '<p class="u2-auth-sub">Prihlás sa alebo sa zaregistruj. Každý účet má 3 vlastné savy.</p>' +
        '<div class="u2-auth-tabs">' +
          '<button type="button" id="u2-mode-login" class="u2-mode-btn active">Prihlásiť sa</button>' +
          '<button type="button" id="u2-mode-reg" class="u2-mode-btn">Registrovať sa</button>' +
        '</div>' +
        '<label class="u2-lbl">Používateľské meno</label>' +
        '<input type="text" id="u2-auth-user" class="u2-inp" placeholder="Napr. luma1" autocomplete="username">' +
        '<label class="u2-lbl">Heslo</label>' +
        '<input type="password" id="u2-auth-pass" class="u2-inp" placeholder="Zadaj heslo" autocomplete="current-password">' +
        '<div id="u2-auth-msg" class="u2-auth-msg"></div>' +
        '<button type="button" id="u2-auth-submit" class="u2-auth-submit">Prihlásiť sa</button>' +
      '</div>';

    let mode = 'login';
    const btnLogin = document.getElementById('u2-mode-login');
    const btnReg = document.getElementById('u2-mode-reg');
    const btnSubmit = document.getElementById('u2-auth-submit');
    const inpUser = document.getElementById('u2-auth-user');
    const inpPass = document.getElementById('u2-auth-pass');
    const msgBox = document.getElementById('u2-auth-msg');

    function setMode(nextMode) {
      mode = nextMode;
      btnLogin.classList.toggle('active', mode === 'login');
      btnReg.classList.toggle('active', mode === 'reg');
      btnSubmit.textContent = mode === 'login' ? 'Prihlásiť sa' : 'Vytvoriť účet';
      msgBox.textContent = '';
    }

    btnLogin.addEventListener('click', () => setMode('login'));
    btnReg.addEventListener('click', () => setMode('reg'));

    btnSubmit.addEventListener('click', () => {
      const rawUser = String(inpUser.value || '').trim();
      const pass = String(inpPass.value || '');
      const key = normKey(rawUser);

      if (!rawUser) {
        msgBox.textContent = 'Zadaj používateľské meno.';
        return;
      }

      const users = getUsersMap();

      if (mode === 'reg') {
        if (users[key]) {
          msgBox.textContent = 'Tento používateľ už existuje.';
          return;
        }
        users[key] = { username: rawUser, password: pass };
        setUsersMap(users);
        currentUser = rawUser;
        overlay.style.display = 'none';
        afterLogin('Účet ' + rawUser + ' bol vytvorený. Vyber klub a formáciu a môžeš hrať.');
      } else {
        const account = users[key];
        if (!account) {
          msgBox.textContent = 'Používateľ neexistuje. Najprv sa zaregistruj.';
          return;
        }
        if (account.password !== pass) {
          msgBox.textContent = 'Nesprávne heslo.';
          return;
        }
        currentUser = account.username || rawUser;
        overlay.style.display = 'none';
        afterLogin('Prihlásený ako ' + currentUser + '. Kliknutím na hráčov ich vymeníš medzi ihriskom, lavičkou a rezervou.');
      }
    });
  }

  function ensureQuickStartAndHelp() {
    const teamTab = document.getElementById('tab-team') || document.getElementById('team');
    if (!teamTab || teamTab.querySelector('.u2-quickstart-box')) return;

    const clubSelect = document.querySelector('#tab-team select[id*="club"], select[id*="club"]');
    const formSelect = document.querySelector('#tab-team select[id*="form"], select[id*="form"]');

    const box = document.createElement('div');
    box.className = 'u2-quickstart-box';
    box.innerHTML =
      '<div class="u2-qs-title">Rýchly štart a nápoveda</div>' +
      '<div class="u2-qs-help">Vyber klub a formáciu, skontroluj zostavu a kliknutím na dvoch hráčov ich prehoď medzi základnou zostavou, striedačkou a rezervným tímom.</div>' +
      (clubSelect || formSelect ? '<div class="u2-qs-note">Rýchly výber klubu a formácie je dostupný priamo pri tíme nižšie.</div>' : '');

    teamTab.insertBefore(box, teamTab.firstChild);
  }

  function ensureTopBar() {
    if (document.getElementById('u2-topbar')) return;

    const bar = document.createElement('div');
    bar.id = 'u2-topbar';
    bar.className = 'u2-topbar';
    bar.innerHTML =
      '<button type="button" class="u2-top-btn" data-view="sale" onclick="u2OpenView(\'sale\')">🏷️ Predaj / Hosťovanie</button>' +
      '<button type="button" class="u2-top-btn" data-view="inbox" onclick="u2OpenView(\'inbox\')">✉️ Správy</button>' +
      '<button type="button" class="u2-top-btn" data-view="saves" onclick="u2OpenView(\'saves\')">💾 Savy (3)</button>' +
      '<button type="button" class="u2-top-btn out" onclick="u2Logout()">Odhlásiť</button>';

    document.body.insertBefore(bar, document.body.firstChild);

    const fb = document.createElement('div');
    fb.id = 'u2-feedback-bar';
    fb.className = 'u2-feedback-bar';
    fb.style.display = 'none';
    bar.insertAdjacentElement('afterend', fb);

    const panel = document.createElement('div');
    panel.id = 'u2-panel';
    panel.style.display = 'none';
    fb.insertAdjacentElement('afterend', panel);

    document.addEventListener('click', ev => {
      if (!activeView) return;
      const path = typeof ev.composedPath === 'function' ? ev.composedPath() : [];
      const inside = path.some(n => n && n.id && (n.id === 'u2-topbar' || n.id === 'u2-panel' || n.id === 'u2-auth-overlay'));
      if (inside) return;
      const btn = ev.target.closest && ev.target.closest('button, a, [role="tab"]');
      if (!btn) return;
      window.u2ClosePanel();
    });
  }

  function enhanceSquadDisplay() {
    hydrateState();
    const squadRoot = document.getElementById('tab-squad') || document.getElementById('squad');
    if (!squadRoot) return;

    const myPlayers = getMyPlayers();
    squadRoot.querySelectorAll('table tr, .squad-row, .player-row').forEach(tr => {
      if (tr.querySelector('th')) return;
      if (tr.dataset.u2SquadReady === '1') return;
      const firstCell = tr.querySelector('td');
      const nm = firstCell ? firstCell.textContent.trim() : '';
      const cells = tr.querySelectorAll('td');
      let cands = myPlayers.filter(pl => pl.name === nm);
      if (cands.length > 1 && cells.length >= 4) {
        const byPos = cands.filter(pl => String(pl.pos) === cells[1].textContent.trim() && String(pl.ovr) === cells[3].textContent.trim());
        if (byPos.length) cands = byPos;
      }
      const p = cands[0];
      if (!p) return;

      tr.dataset.u2SquadReady = '1';
      const badge = document.createElement('span');
      badge.className = 'u2-squad-stats';
      badge.textContent =
        'POT ' + p.potential +
        ' • ALT: ' + (p.alt || '—') +
        ' • AST ' + p.assists +
        ' • AVG ' + Number(p.avgRating || 6.7).toFixed(1);
      try {
        if (window.FM5 && typeof window.FM5.playerInfo === 'function') {
          const extra = window.FM5.playerInfo(p);
          if (extra) badge.textContent += ' • ' + extra;
        }
      } catch (e) {}

      const cell = tr.querySelector('td:last-child') || tr;
      cell.appendChild(badge);
    });
  }

  const style = document.createElement('style');
  style.textContent = `
    * { max-width: 100%; box-sizing: border-box; }
    html, body { overflow-x: hidden; }
    table { display: block; width: 100%; overflow-x: auto; }
    #u2-auth-overlay {
      position: fixed;
      inset: 0;
      z-index: 99999;
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
      background: rgba(7, 11, 18, 0.96);
    }
    .u2-auth-card {
      width: 100%;
      max-width: 380px;
      background: #141e2e;
      border: 1px solid #2f4566;
      border-radius: 14px;
      padding: 18px;
      color: #f2f6fc;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5);
    }
    .u2-auth-card h2 { margin: 0 0 6px; font-size: 18px; }
    .u2-auth-db {
      margin: 0 0 8px;
      padding: 6px 8px;
      border-radius: 7px;
      background: rgba(56, 217, 137, 0.12);
      color: #8df0be;
      font-size: 11.5px;
    }
    .u2-auth-sub { margin: 0 0 12px; font-size: 12px; color: #9cb0c9; }
    .u2-auth-tabs { display: flex; gap: 6px; margin-bottom: 12px; }
    .u2-mode-btn {
      flex: 1; padding: 8px; border-radius: 8px; border: 1px solid #3c5378;
      background: #1a273b; color: #dce7f7; font-weight: 700; font-size: 12px; cursor: pointer;
    }
    .u2-mode-btn.active { background: #227c51; border-color: #46d392; color: #fff; }
    .u2-lbl { display: block; font-size: 12px; margin: 8px 0 4px; color: #c7d6eb; }
    .u2-inp {
      width: 100%; padding: 9px 10px; border-radius: 8px; border: 1px solid #3c5378;
      background: #0d1420; color: #fff; font-size: 13px;
    }
    .u2-auth-msg { min-height: 18px; margin-top: 8px; font-size: 12px; font-weight: 700; color: #ff8596; }
    .u2-auth-submit {
      width: 100%; margin-top: 8px; padding: 10px; border-radius: 9px; border: none;
      background: #27a368; color: #07170f; font-weight: 800; font-size: 14px; cursor: pointer;
    }
    .u2-topbar {
      display: flex; gap: 6px; padding: 8px 10px; flex-wrap: wrap;
      background: rgba(11, 17, 27, 0.92); border-bottom: 1px solid #263752;
    }
    .u2-top-btn {
      flex: 1 1 110px; padding: 7px 9px; border-radius: 8px; border: 1px solid #394f73;
      background: #192538; color: #f0f5fc; font-size: 11.5px; font-weight: 700; cursor: pointer;
    }
    .u2-top-btn.active { background: #227c51; border-color: #46d392; }
    .u2-top-btn.out { flex: 0 0 auto; background: #2d1b22; border-color: #693442; color: #ff9aa8; }
    .u2-feedback-bar {
      margin: 6px 10px 0; padding: 7px 10px; border-radius: 8px;
      background: rgba(56, 217, 137, 0.14); border: 1px solid rgba(56, 217, 137, 0.35);
      color: #b7f5d6; font-size: 12px; font-weight: 600;
    }
    .u2-quickstart-box {
      margin: 8px 0; padding: 10px 12px; border-radius: 10px;
      background: #152033; border: 1px solid #2d4263; color: #e8f0fa;
    }
    .u2-qs-title { font-size: 13px; font-weight: 800; margin-bottom: 4px; color: #6ae8a8; }
    .u2-qs-help { font-size: 12px; color: #b8c8de; line-height: 1.4; }
    .u2-qs-note { font-size: 11px; color: #8fa4c2; margin-top: 4px; }
    #u2-panel { padding: 10px; }
    .u2-panel-top {
      display: flex; justify-content: space-between; align-items: center; gap: 8px;
      margin-bottom: 10px; padding-bottom: 8px; border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }
    .u2-back-btn {
      padding: 6px 11px; border-radius: 8px; border: 1px solid #4d6b9c;
      background: #223452; color: #fff; font-size: 12px; font-weight: 700; cursor: pointer;
    }
    .u2-budget-pill {
      padding: 4px 8px; border-radius: 7px; background: rgba(56, 217, 137, 0.16);
      color: #5ce8a0; font-size: 11.5px; font-weight: 700;
    }
    .u2-box {
      background: #141e2e; border: 1px solid #2b3d59; border-radius: 12px;
      padding: 12px; color: #f2f6fc;
    }
    .u2-box h3 { margin: 0 0 4px; font-size: 15px; }
    .u2-hint { margin: 0 0 10px; font-size: 12px; color: #9cb0c9; }
    .u2-item {
      display: flex; justify-content: space-between; align-items: center; gap: 8px;
      flex-wrap: wrap; padding: 8px; margin: 6px 0; border-radius: 9px;
      background: #1b283d; border: 1px solid #2d4161;
    }
    .u2-item-main { flex: 1; min-width: 160px; }
    .u2-chip {
      font-size: 10px; padding: 2px 6px; border-radius: 5px;
      background: #0d1420; color: #bfd0e8;
    }
    .u2-pot { font-size: 11px; font-weight: 700; color: #5ce8a0; }
    .u2-sub { font-size: 11px; color: #a4b6cf; margin-top: 3px; }
    .u2-item-btns { display: flex; gap: 5px; flex-wrap: wrap; }
    .u2-act {
      padding: 6px 9px; border-radius: 7px; border: 1px solid #48628c;
      background: #273854; color: #fff; font-size: 11px; font-weight: 700; cursor: pointer;
    }
    .u2-act.on { background: #237e53; border-color: #46d392; }
    .u2-act.ghost { background: transparent; }
    .u2-act.ok { background: #1e784b; border-color: #3cd084; }
    .u2-act.no { background: #782632; border-color: #d45567; }
    .st-ok { color: #5ce8a0; font-weight: 700; }
    .st-no { color: #ff7b8e; font-weight: 700; }
    .st-wait { color: #ffd166; font-weight: 700; }
    .u2-squad-stats {
      display: inline-block; margin-left: 6px; padding: 2px 6px; border-radius: 6px;
      font-size: 10px; font-weight: 700; background: rgba(92, 232, 160, 0.14); color: #9bf2c6;
    }
  `;
  document.head.appendChild(style);

  const prevConvert = window.convertPlayers;
  if (typeof prevConvert === 'function') {
    window.convertPlayers = function (rows) {
      const players = prevConvert(rows);
      if (Array.isArray(players)) players.forEach(hydratePlayer);
      return players;
    };
  }

  const prevRenderTeam = window.renderTeam;
  if (typeof prevRenderTeam === 'function') {
    window.renderTeam = function (...args) {
      hydrateState();
      ensureQuickStartAndHelp();
      return prevRenderTeam.apply(this, args);
    };
  }

  const prevRenderSquad = window.renderSquad;
  if (typeof prevRenderSquad === 'function') {
    window.renderSquad = function () {
      hydrateState();
      prevRenderSquad();
      enhanceSquadDisplay();
    };
  }

  const prevSwap = window.swapPlayer;
  if (typeof prevSwap === 'function') {
    window.swapPlayer = function (...args) {
      const res = prevSwap.apply(this, args);
      setFeedback('Zmena v zostave bola vykonaná.');
      return res;
    };
  }

  const prevSimMatch = window.simulateMatch || window.playMatch;
  if (typeof prevSimMatch === 'function') {
    const fnName = window.simulateMatch ? 'simulateMatch' : 'playMatch';
    window[fnName] = function (...args) {
      hydrateState();
      const res = prevSimMatch.apply(this, args);
      const lineupIds = Array.isArray(state.lineup) ? state.lineup.map(String) : [];
      lineupIds.forEach(pid => {
        const pl = state.players.find(x => String(x.id) === pid);
        if (!pl) return;
        pl.apps = (Number(pl.apps) || 0) + 1;
        if (Math.random() < 0.14) {
          pl.assists = (Number(pl.assists) || 0) + 1;
        }
        const grade = Number((6.2 + Math.random() * 2.3).toFixed(1));
        pl.ratingSum = (Number(pl.ratingSum) || 0) + grade;
        pl.avgRating = Number((pl.ratingSum / pl.apps).toFixed(2));
      });
      generateOffersIfNeeded();
      setFeedback('Zápas bol odohraný a štatistiky hráčov boli aktualizované.');
      return res;
    };
  }

  function boot() {
    ensureTopBar();
    hydrateState();
    ensureQuickStartAndHelp();
    enhanceSquadDisplay();
    showAuthOverlay();
    startDbWatch();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
